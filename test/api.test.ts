import { beforeEach, describe, expect, it } from 'vitest';
import { caseJson, coreHooks, request } from './helpers';

/**
 * The API takes login tokens of the organization's service accounts (src/keys.ts). The login
 * stand-in (vitest.config.ts) reads a token "sa|<account>|<org>|<scope+scope>" as one.
 */
const token = (
  scopes: string[] = ['emanet:cases.read', 'emanet:cases.write', 'emanet:events.read'],
  orgId = 'org-1',
) => `sa|sa_test0000000001|${orgId}|${scopes.join('+')}`;

const api = (path: string, bearer: string, init: { method?: string; body?: unknown } = {}) =>
  request(`/api/v1${path}`, {
    method: init.method ?? 'GET',
    headers: { Authorization: `Bearer ${bearer}`, 'Content-Type': 'application/json' },
    ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }),
  });

beforeEach(async () => {
  await coreHooks().testReset();
});

describe('API', () => {
  it('refuses requests without a service account’s token, and a person’s token', async () => {
    const none = await request('/api/v1/cases');
    expect(none.status).toBe(401);
    expect(none.headers.get('WWW-Authenticate')).toContain('invalid_token');
    expect((await api('/cases', 'emk_AAAAAAAA_' + 'A'.repeat(43))).status).toBe(401);
    // A person signed in to Kurumsal has a login token for this site too: the API isn't for it.
    const person = await api('/cases', 'token-owner-1!aal2-padding');
    expect(person.status).toBe(401);
    expect(await person.json()).toMatchObject({ error: 'invalid_token' });
  });

  it('answers 503, not 401, when login can’t check the token', async () => {
    const response = await api('/cases', 'sa|down-for-maintenance-now');
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({ error: 'auth_unavailable' });
    expect(response.headers.get('Retry-After')).toBe('5');
  });

  it('works only while the token’s organization is an active partner', async () => {
    // org-3 is a partner 2earl hasn’t activated; org-9 isn’t a partner at all (deleted).
    for (const orgId of ['org-3', 'org-9']) {
      const response = await api('/cases', token(['emanet:cases.read'], orgId));
      expect(response.status).toBe(403);
      expect(await response.json()).toMatchObject({ error: 'partner_not_active' });
    }
  });

  it('adds, reads, lists and withdraws cases for the token’s organization', async () => {
    const k = token();
    const created = await api('/cases', k, {
      method: 'POST',
      body: caseJson({ external_ref: 'API-1' }),
    });
    expect(created.status).toBe(200);
    const view = await created.json<{ id: string; status: string }>();
    expect(view.status).toBe('active');
    expect((await api(`/cases/${view.id}`, k)).status).toBe(200);
    const list = await (await api('/cases?status=active', k)).json<{ cases: unknown[] }>();
    expect(list.cases).toHaveLength(1);
    // No expiry, by API.
    expect(
      (await api(`/cases/${view.id}/standing`, k, { method: 'POST', body: { standing: 'yes' } }))
        .status,
    ).toBe(400);
    const standing = await api(`/cases/${view.id}/standing`, k, {
      method: 'POST',
      body: { standing: true },
    });
    expect(await standing.json()).toMatchObject({ standing: true, expires_at: null });
    const kept = await (await api('/cases?standing=true', k)).json<{ cases: unknown[] }>();
    expect(kept.cases).toHaveLength(1);
    const withdrawn = await api(`/cases/${view.id}/withdraw`, k, {
      method: 'POST',
      body: { reason: 'Paid' },
    });
    expect(await withdrawn.json()).toMatchObject({ status: 'withdrawn' });
    expect(
      (await api(`/cases/${view.id}/withdraw`, k, { method: 'POST', body: { reason: 'Paid' } }))
        .status,
    ).toBe(409);
  });

  it('maps core errors to statuses and keeps detail', async () => {
    const k = token();
    const bad = await api('/cases', k, { method: 'POST', body: caseJson({ plate: 'xx' }) });
    expect(bad.status).toBe(422);
    expect(await bad.json()).toEqual({ error: 'invalid_plate' });
    const unknown = await api('/cases', k, {
      method: 'POST',
      body: caseJson({ attributes: { colourr: 1 } }),
    });
    expect(await unknown.json()).toEqual({ error: 'unknown_field', detail: 'colourr' });
    expect(
      (
        await request('/api/v1/cases', {
          method: 'POST',
          headers: { Authorization: `Bearer ${k}` },
          body: '{not json',
        })
      ).status,
    ).toBe(400);
    expect((await api('/cases?status=lost', k)).status).toBe(400);
    expect((await api('/cases/nope', k)).status).toBe(404);
  });

  it('enforces the token’s scopes', async () => {
    const readOnly = token(['emanet:cases.read']);
    const denied = await api('/cases', readOnly, { method: 'POST', body: caseJson() });
    expect(denied.status).toBe(403);
    expect(await denied.json()).toMatchObject({ error: 'insufficient_scope' });
    expect((await api('/events', readOnly)).status).toBe(403);
    expect((await api('/invoices', readOnly)).status).toBe(403);
    // A scope of another app in the token gives nothing here.
    expect((await api('/cases', token(['kyc:sessions.read']))).status).toBe(403);
  });

  it('serves the schema and events', async () => {
    const k = token();
    const schema = await (await api('/schema', k)).json<{ case: { key: string }[] }>();
    expect(schema.case.map((f) => f.key)).toEqual(['portfolio']);
    await coreHooks().testAddEvent('org-1', 'case.delivered', { case_id: 'c-1' });
    const events = await (
      await api('/events', k)
    ).json<{ events: { type: string }[]; next_cursor: string }>();
    expect(events.events.map((e) => e.type)).toEqual(['case.delivered']);
    const after = await (
      await api(`/events?cursor=${encodeURIComponent(events.next_cursor)}`, k)
    ).json<{ events: unknown[] }>();
    expect(after.events).toHaveLength(0);
  });

  it('accepts RFC 8693 STS on-behalf-of tokens and enforces live IAM allow/deny policies', async () => {
    const authz = (await import('cloudflare:workers')).env.AUTHZ as unknown as {
      testDeny(uid: string, orgId: string, actions: string[]): Promise<void>;
    };

    // An auditor delegated via a service account (obo|auditor-1|sa_test0000000001|org-1|...)
    // can read cases, but cannot write even if the token carries emanet:cases.write.
    const auditorObo = `obo|auditor-1|sa_test0000000001|org-1|emanet:cases.read+emanet:cases.write`;
    expect((await api('/cases', auditorObo)).status).toBe(200);
    const auditorWrite = await api('/cases', auditorObo, { method: 'POST', body: caseJson() });
    expect(auditorWrite.status).toBe(403);
    expect(await auditorWrite.json()).toMatchObject({ error: 'forbidden' });

    // A member delegated via OBO can write cases.
    const memberObo = `obo|member-1|sa_test0000000001|org-1|emanet:cases.read+emanet:cases.write`;
    expect((await api('/cases', memberObo, { method: 'POST', body: caseJson() })).status).toBe(200);

    // An explicit IAM Deny policy on the service account blocks writes immediately.
    const sa = token();
    await authz.testDeny('sa_test0000000001', 'org-1', ['emanet:cases.write']);
    try {
      const denied = await api('/cases', sa, { method: 'POST', body: caseJson() });
      expect(denied.status).toBe(403);
      expect(await denied.json()).toMatchObject({ error: 'forbidden' });
      expect((await api('/cases', sa)).status).toBe(200);
    } finally {
      await authz.testDeny('sa_test0000000001', 'org-1', []);
    }
  });

  it('lists unpaid invoices, creates an invoice with e-Fatura number, and submits payment notice without marking paid', async () => {
    const k = token(['emanet:cases.read', 'emanet:cases.write', 'emanet:invoices.read']);

    // Filter unpaid invoices.
    const unpaidRes = await api('/invoices?status=unpaid', k);
    expect(unpaidRes.status).toBe(200);
    const unpaid = await unpaidRes.json<{ id: string; status: string }[]>();
    expect(unpaid.every((i) => i.status === 'issued')).toBe(true);
    expect((await api('/invoices?status=bogus', k)).status).toBe(400);

    // Deliver a vehicle, inspect uninvoiced, and create an invoice with e-Fatura number.
    const added = await (
      await api('/cases', k, { method: 'POST', body: caseJson({ external_ref: 'INV-API-1' }) })
    ).json<{ id: string }>();
    await coreHooks().testDeliver('org-1', added.id);

    const uninv = await (
      await api('/invoices/uninvoiced', k)
    ).json<{ count: number; cases: { case_id: string }[] }>();
    expect(uninv.count).toBe(1);
    expect(uninv.cases[0]?.case_id).toBe(added.id);

    const createdRes = await api('/invoices', k, {
      method: 'POST',
      body: { number: 'GIB2026000000999' },
    });
    expect(createdRes.status).toBe(201);
    const created = await createdRes.json<{ id: string; number: string; total_kurus: number }>();
    expect(created.number).toBe('GIB2026000000999');

    // Update e-Fatura number.
    const updatedNo = await api(`/invoices/${created.id}/number`, k, {
      method: 'POST',
      body: { number: 'GIB2026000001000' },
    });
    expect(updatedNo.status).toBe(200);

    // Inform Emanet of payment — status MUST remain 'issued' (only Merkez marks paid).
    const noticeRes = await api(`/invoices/${created.id}/payment-notice`, k, {
      method: 'POST',
      body: {
        bank_ref: 'EFT-2026-554433',
        amount_kurus: created.total_kurus,
        value_date: '2026-12-23',
        note: 'API havale bildirimi',
      },
    });
    expect(noticeRes.status).toBe(200);
    const notice = await noticeRes.json<{ status: string; payment_notice_ref: string }>();
    expect(notice.status).toBe('issued');
    expect(notice.payment_notice_ref).toBe('EFT-2026-554433');
  });
});
