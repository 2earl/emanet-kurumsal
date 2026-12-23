import { Hono, type Context } from 'hono';
import { authz, CASE_STATUSES, core, type CaseStatus, type Permission, type Result } from './core';
import { authenticate, type ApiPrincipal, type ApiScope } from './keys';

/**
 * The creditors' API at /api/v1 (docs/API.md). Authenticated by a login.2earl.com token issued to
 * one of the organization's service accounts (or an RFC 8693 STS On-Behalf-Of delegation token);
 * every call acts for that organization only. JSON in and out; errors are `{ "error": code, "detail"?: text }`.
 * `external_ref` is the idempotency key: sending the same case again updates it.
 */

type ApiEnv = {
  Bindings: Env;
  Variables: {
    orgId: string;
    keyId: string;
    principal: ApiPrincipal;
    scopes: ApiScope[];
    now: number;
  };
};
type ApiContext = Context<ApiEnv>;

const MAX_BODY_BYTES = 1_000_000;

const SCOPE_PERMISSION: Record<ApiScope, Permission> = {
  'emanet:cases.read': 'emanet:cases.read',
  'emanet:cases.write': 'emanet:cases.write',
  'emanet:events.read': 'emanet:cases.read',
  'emanet:invoices.read': 'emanet:cases.read',
};

/** HTTP status for each core error code. */
function statusOf(error: string): 400 | 401 | 403 | 404 | 409 | 422 | 429 {
  if (error === 'not_found') return 404;
  if (error === 'not_a_partner' || error === 'partner_not_active') return 403;
  if (
    [
      'duplicate_case',
      'case_closed',
      'vin_mismatch',
      'conflict_retry',
      'delivery_in_review',
      'duplicate_invoice_number',
      'invoice_already_paid',
      'invoice_not_open',
      'invoice_not_delivered',
    ].includes(error)
  )
    return 409;
  if (error === 'invalid_json' || error === 'invalid_cursor') return 400;
  return 422;
}

function reply<T>(c: ApiContext, result: Result<T>) {
  if (result.ok) return c.json(result.value);
  const response = c.json(
    result.detail === undefined
      ? { error: result.error }
      : { error: result.error, detail: result.detail },
    statusOf(result.error),
  );
  if (result.error === 'conflict_retry') response.headers.set('Retry-After', '1');
  return response;
}

async function readJson(c: ApiContext): Promise<{ ok: true; value: unknown } | { ok: false }> {
  const length = Number(c.req.header('Content-Length') ?? '0');
  if (length > MAX_BODY_BYTES) return { ok: false };
  const text = await c.req.text();
  if (text.length > MAX_BODY_BYTES) return { ok: false };
  try {
    return { ok: true, value: JSON.parse(text) as unknown };
  } catch {
    return { ok: false };
  }
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export function createApi(now: () => number) {
  const api = new Hono<ApiEnv>();

  api.use('*', async (c, next) => {
    c.set('now', now());
    c.header('Cache-Control', 'no-store');
    c.header('X-Robots-Tag', 'noindex, nofollow');
    let key: Awaited<ReturnType<typeof authenticate>>;
    try {
      key = await authenticate(c.env, c.req.header('Authorization'));
    } catch (error) {
      console.error('token check failed', error instanceof Error ? error.name : 'error');
      c.header('Retry-After', '5');
      return c.json({ error: 'auth_unavailable' }, 503);
    }
    if (!key) {
      // Wrong tokens are counted per address (right ones per account, below), so an address trying
      // tokens is slowed without touching other integrations behind the same address.
      const ip = c.req.header('CF-Connecting-IP') ?? 'unknown';
      const attempts = await c.env.API_RATE_LIMITER.limit({ key: `badkey:${ip}` });
      if (!attempts.success) {
        c.header('Retry-After', '60');
        return c.json({ error: 'rate_limited' }, 429);
      }
      c.header('WWW-Authenticate', 'Bearer realm="emanet-kurumsal", error="invalid_token"');
      return c.json(
        {
          error: 'invalid_token',
          detail: 'Send an access token for one of your service accounts as a Bearer token.',
        },
        401,
      );
    }
    const { success } = await c.env.API_RATE_LIMITER.limit({ key: key.actorId });
    if (!success) {
      c.header('Retry-After', '60');
      return c.json({ error: 'rate_limited' }, 429);
    }
    // As on the pages: a key works only while its organization is an active partner. A suspended
    // company, or one whose organization was deleted, reads nothing more.
    const partner = await core(c.env).partner(key.orgId);
    if (!partner.ok || partner.value.status !== 'active') {
      return c.json(
        { error: 'partner_not_active', detail: 'This organization isn’t active in Emanet.' },
        403,
      );
    }
    c.set('orgId', key.orgId);
    c.set('keyId', key.accountId);
    c.set('principal', key);
    c.set('scopes', key.scopes);
    await next();
  });

  const allowed = async (c: ApiContext, scope: ApiScope) => {
    if (!c.get('scopes').includes(scope)) {
      return c.json({ error: 'insufficient_scope', detail: `This token lacks ${scope}.` }, 403);
    }
    const principal = c.get('principal');
    const action = SCOPE_PERMISSION[scope];
    const ip = c.req.header('CF-Connecting-IP') ?? null;
    const az = authz(c.env);
    if (principal.principalType === 'user') {
      const permitted = az.check
        ? (
            await az.check({
              subject: { type: 'user', id: principal.accountId },
              action,
              orgId: principal.orgId,
              context: { scopes: principal.scopes, aal2At: principal.aal2At, ip },
            })
          ).decision
        : (
            await az.permissionsOf({
              subject: { type: 'user', id: principal.accountId },
              orgId: principal.orgId,
              context: { scopes: principal.scopes, aal2At: principal.aal2At, ip },
            })
          ).permissions.includes(action);
      if (!permitted) {
        return c.json(
          { error: 'forbidden', detail: 'Your account or policy does not allow this action.' },
          403,
        );
      }
    } else if (az.checkIam) {
      const iam = await az.checkIam({
        subject: { type: 'service_account', id: principal.accountId },
        action,
        orgId: principal.orgId,
        context: { scopes: principal.scopes, ip },
      });
      if (iam.decision === 'deny' || iam.boundaryBlocked) {
        return c.json(
          { error: 'forbidden', detail: 'An organization policy denies this service account.' },
          403,
        );
      }
    }
    return null;
  };

  const actor = (c: ApiContext) => {
    const p = c.get('principal');
    return p.principalType === 'user' ? `user:${p.accountId}` : `service_account:${p.accountId}`;
  };

  api.get('/schema', async (c) => {
    const denied = await allowed(c, 'emanet:cases.read');
    if (denied) return denied;
    const [caseFields, vehicleFields, placeFields] = await Promise.all([
      core(c.env).schema(c.get('orgId'), 'case'),
      core(c.env).schema(c.get('orgId'), 'vehicle'),
      core(c.env).schema(c.get('orgId'), 'place'),
    ]);
    if (!caseFields.ok) return reply(c, caseFields);
    if (!vehicleFields.ok) return reply(c, vehicleFields);
    if (!placeFields.ok) return reply(c, placeFields);
    return c.json({
      case: caseFields.value,
      vehicle: vehicleFields.value,
      place: placeFields.value,
    });
  });

  api.post('/cases', async (c) => {
    const denied = await allowed(c, 'emanet:cases.write');
    if (denied) return denied;
    const body = await readJson(c);
    if (!body.ok || !isObject(body.value)) return c.json({ error: 'invalid_json' }, 400);
    const result = await core(c.env).upsertCase(
      c.get('orgId'),
      actor(c),
      body.value as unknown as Parameters<ReturnType<typeof core>['upsertCase']>[2],
    );
    return reply(c, result);
  });

  api.get('/cases', async (c) => {
    const denied = await allowed(c, 'emanet:cases.read');
    if (denied) return denied;
    const status = c.req.query('status');
    if (status !== undefined && !CASE_STATUSES.includes(status as CaseStatus)) {
      return c.json({ error: 'invalid_status' }, 400);
    }
    const since = c.req.query('updated_since');
    const limit = c.req.query('limit');
    const cursor = c.req.query('cursor');
    const standing = c.req.query('standing');
    return reply(
      c,
      await core(c.env).listCases(c.get('orgId'), {
        ...(standing === 'true' ? { standing: true } : {}),
        ...(status === undefined ? {} : { status: status as CaseStatus }),
        ...(since === undefined ? {} : { updatedSince: Number(since) || 0 }),
        ...(cursor === undefined ? {} : { cursor }),
        ...(limit === undefined ? {} : { limit: Number(limit) || 50 }),
      }),
    );
  });

  api.get('/cases/:id', async (c) => {
    const denied = await allowed(c, 'emanet:cases.read');
    if (denied) return denied;
    return reply(c, await core(c.env).getCase(c.get('orgId'), c.req.param('id')));
  });

  api.get('/cases/:id/timeline', async (c) => {
    const denied = await allowed(c, 'emanet:cases.read');
    if (denied) return denied;
    return reply(c, await core(c.env).caseTimeline(c.get('orgId'), c.req.param('id')));
  });

  const INVOICE_FILTERS = ['unpaid', 'issued', 'paid', 'cancelled'] as const;
  type InvoiceFilter = (typeof INVOICE_FILTERS)[number];

  api.get('/invoices', async (c) => {
    const denied = await allowed(c, 'emanet:invoices.read');
    if (denied) return denied;
    const status = c.req.query('status');
    if (status !== undefined && !INVOICE_FILTERS.includes(status as InvoiceFilter)) {
      return c.json(
        { error: 'invalid_status', detail: 'Use unpaid, issued, paid, or cancelled.' },
        400,
      );
    }
    return reply(
      c,
      await core(c.env).invoices(c.get('orgId'), (status as InvoiceFilter | undefined) ?? null),
    );
  });

  api.get('/invoices/uninvoiced', async (c) => {
    const denied = await allowed(c, 'emanet:invoices.read');
    if (denied) return denied;
    const result = await core(c.env).uninvoiced?.(c.get('orgId'));
    if (!result) return c.json({ count: 0, net_kurus: 0, cases: [] });
    return reply(c, result);
  });

  api.post('/invoices', async (c) => {
    const denied = await allowed(c, 'emanet:cases.write');
    if (denied) return denied;
    const rawText = await c.req.text();
    if (rawText.length > MAX_BODY_BYTES) return c.json({ error: 'invalid_json' }, 400);
    let parsed: Record<string, unknown> = {};
    if (rawText.trim() !== '') {
      try {
        const val = JSON.parse(rawText) as unknown;
        if (!isObject(val)) return c.json({ error: 'invalid_json' }, 400);
        parsed = val;
      } catch {
        return c.json({ error: 'invalid_json' }, 400);
      }
    }
    if (
      parsed.number !== undefined &&
      parsed.number !== null &&
      typeof parsed.number !== 'string'
    ) {
      return c.json({ error: 'invalid_invoice_number' }, 422);
    }
    if (parsed.uuid !== undefined && parsed.uuid !== null && typeof parsed.uuid !== 'string') {
      return c.json({ error: 'invalid_json', detail: 'uuid must be a string.' }, 400);
    }
    if (
      parsed.case_ids !== undefined &&
      (!Array.isArray(parsed.case_ids) || !parsed.case_ids.every((id) => typeof id === 'string'))
    ) {
      return c.json({ error: 'invalid_case_ids' }, 422);
    }
    const result = await core(c.env).createInvoice?.(c.get('orgId'), actor(c), {
      ...(typeof parsed.number === 'string' ? { number: parsed.number } : {}),
      ...(typeof parsed.uuid === 'string' ? { uuid: parsed.uuid } : {}),
      ...(Array.isArray(parsed.case_ids) ? { case_ids: parsed.case_ids } : {}),
    });
    if (!result) return c.json({ error: 'not_found' }, 404);
    if (result.ok) return c.json(result.value, 201);
    return reply(c, result);
  });

  api.get('/invoices/:id', async (c) => {
    const denied = await allowed(c, 'emanet:invoices.read');
    if (denied) return denied;
    return reply(c, await core(c.env).invoice(c.get('orgId'), c.req.param('id')));
  });

  api.post('/invoices/:id/number', async (c) => {
    const denied = await allowed(c, 'emanet:cases.write');
    if (denied) return denied;
    const body = await readJson(c);
    if (!body.ok || !isObject(body.value) || typeof body.value.number !== 'string') {
      return c.json({ error: 'invalid_json', detail: 'Send { "number": "…" }.' }, 400);
    }
    if (
      body.value.uuid !== undefined &&
      body.value.uuid !== null &&
      typeof body.value.uuid !== 'string'
    ) {
      return c.json({ error: 'invalid_json', detail: 'uuid must be a string.' }, 400);
    }
    const result = await core(c.env).setInvoiceNumber?.(
      c.get('orgId'),
      actor(c),
      c.req.param('id'),
      {
        number: body.value.number,
        uuid: typeof body.value.uuid === 'string' ? body.value.uuid : null,
      },
    );
    if (!result) return c.json({ error: 'not_found' }, 404);
    if (result.ok) {
      return c.json({
        id: c.req.param('id'),
        number: body.value.number.trim().toUpperCase(),
      });
    }
    return reply(c, result);
  });

  api.post('/invoices/:id/payment-notice', async (c) => {
    const denied = await allowed(c, 'emanet:cases.write');
    if (denied) return denied;
    const body = await readJson(c);
    if (!body.ok || !isObject(body.value) || typeof body.value.bank_ref !== 'string') {
      return c.json({ error: 'invalid_json', detail: 'Send { "bank_ref": "…" }.' }, 400);
    }
    if (
      body.value.amount_kurus !== undefined &&
      body.value.amount_kurus !== null &&
      typeof body.value.amount_kurus !== 'number'
    ) {
      return c.json({ error: 'invalid_amount' }, 422);
    }
    if (
      body.value.value_date !== undefined &&
      body.value.value_date !== null &&
      typeof body.value.value_date !== 'string'
    ) {
      return c.json({ error: 'invalid_value_date' }, 422);
    }
    if (
      body.value.note !== undefined &&
      body.value.note !== null &&
      typeof body.value.note !== 'string'
    ) {
      return c.json({ error: 'invalid_note' }, 422);
    }
    const result = await core(c.env).notifyInvoicePayment?.(
      c.get('orgId'),
      actor(c),
      c.req.param('id'),
      {
        bank_ref: body.value.bank_ref,
        amount_kurus: typeof body.value.amount_kurus === 'number' ? body.value.amount_kurus : null,
        value_date: typeof body.value.value_date === 'string' ? body.value.value_date : null,
        note: typeof body.value.note === 'string' ? body.value.note : null,
      },
    );
    if (!result) return c.json({ error: 'not_found' }, 404);
    return reply(c, result);
  });

  api.post('/cases/:id/withdraw', async (c) => {
    const denied = await allowed(c, 'emanet:cases.write');
    if (denied) return denied;
    const body = await readJson(c);
    if (!body.ok || !isObject(body.value) || typeof body.value.reason !== 'string') {
      return c.json({ error: 'invalid_json', detail: 'Send { "reason": "…" }.' }, 400);
    }
    return reply(
      c,
      await core(c.env).withdrawCase(
        c.get('orgId'),
        actor(c),
        c.req.param('id'),
        body.value.reason,
      ),
    );
  });

  // No expiry for a case, or back to a normal period: { "standing": true | false }.
  api.post('/cases/:id/standing', async (c) => {
    const denied = await allowed(c, 'emanet:cases.write');
    if (denied) return denied;
    const body = await readJson(c);
    if (!body.ok || !isObject(body.value) || typeof body.value.standing !== 'boolean') {
      return c.json({ error: 'invalid_json', detail: 'Send { "standing": true } or false.' }, 400);
    }
    return reply(
      c,
      await core(c.env).setCaseStanding(
        c.get('orgId'),
        actor(c),
        c.req.param('id'),
        body.value.standing,
      ),
    );
  });

  api.post('/cases/confirm', async (c) => {
    const denied = await allowed(c, 'emanet:cases.write');
    if (denied) return denied;
    const body = await readJson(c);
    const ids = body.ok && isObject(body.value) ? body.value.case_ids : undefined;
    if (!Array.isArray(ids) || !ids.every((id) => typeof id === 'string')) {
      return c.json({ error: 'invalid_json', detail: 'Send { "case_ids": ["…"] }.' }, 400);
    }
    return reply(c, await core(c.env).confirmCases(c.get('orgId'), actor(c), ids));
  });

  api.get('/events', async (c) => {
    const denied = await allowed(c, 'emanet:events.read');
    if (denied) return denied;
    const limit = Number(c.req.query('limit') ?? '100') || 100;
    return reply(c, await core(c.env).events(c.get('orgId'), c.req.query('cursor') ?? null, limit));
  });

  api.notFound((c) => c.json({ error: 'not_found' }, 404));
  return api;
}
