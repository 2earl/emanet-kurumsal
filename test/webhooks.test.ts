import { env } from 'cloudflare:workers';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  WebhookError,
  checkUrl,
  createWebhook,
  enqueueEvents,
  guardWebhooks,
  listWebhooks,
  resendDeliveries,
  rollSecret,
  sendDue,
  sendTest,
} from '../src/webhooks';
import { coreHooks } from './helpers';

const now = () => Math.floor(Date.now() / 1000);

beforeEach(async () => {
  await coreHooks().testReset();
  await env.DB.batch(
    ['deliveries', 'webhooks', 'event_cursors'].map((t) => env.DB.prepare(`DELETE FROM ${t}`)),
  );
});

async function hmacHex(secret: string, message: string) {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const mac = new Uint8Array(
    await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(message)),
  );
  return [...mac].map((b) => b.toString(16).padStart(2, '0')).join('');
}

describe('webhook addresses', () => {
  it('accepts only public https host names', () => {
    expect(checkUrl('https://bank.example/hooks/emanet#x')).toBe(
      'https://bank.example/hooks/emanet',
    );
    for (const bad of [
      'http://bank.example/x',
      'https://127.0.0.1/x',
      'https://localhost/x',
      'https://[::1]/x',
      'https://bank.example:8443/x',
      'https://u:p@bank.example/x',
      'https://intranet/x',
      'nonsense',
    ]) {
      expect(() => checkUrl(bad)).toThrow(WebhookError);
    }
  });
});

describe('delivery', () => {
  it('sends new events, signed, once; not the history before the webhook existed', async () => {
    await coreHooks().testAddEvent('org-1', 'case.delivered', { case_id: 'old' });
    const { secret } = await createWebhook(
      env,
      {
        orgId: 'org-1',
        url: 'https://bank.example/hook',
        events: ['case.delivered'],
        uid: 'owner-1',
      },
      now(),
    );
    const eventId = await coreHooks().testAddEvent('org-1', 'case.delivered', { case_id: 'c-1' });
    await coreHooks().testAddEvent('org-1', 'invoice.issued', { invoice_id: 'i-1' });

    expect(await enqueueEvents(env, now())).toBe(1);
    expect(await enqueueEvents(env, now())).toBe(0);

    const calls: { url: string; headers: Headers; body: string }[] = [];
    const fake = ((url: string, init: RequestInit) => {
      calls.push({ url, headers: new Headers(init.headers), body: init.body as string });
      return Promise.resolve(new Response('ok', { status: 200 }));
    }) as unknown as typeof fetch;
    expect(await sendDue(env, now(), fake)).toBe(1);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.url).toBe('https://bank.example/hook');
    expect(call?.headers.get('Emanet-Event-Id')).toBe(eventId);
    expect(JSON.parse(call?.body ?? '{}')).toMatchObject({
      type: 'case.delivered',
      data: { case_id: 'c-1' },
    });
    const [t, v1] = (call?.headers.get('Emanet-Signature') ?? '')
      .split(',')
      .map((p) => p.split('=')[1] ?? '');
    expect(v1).toBe(await hmacHex(secret, `${t ?? ''}.${call?.body ?? ''}`));
    expect(await sendDue(env, now(), fake)).toBe(0);
  });

  it('tells the partner when 2earl rejects a case it couldn’t identify', async () => {
    await createWebhook(
      env,
      {
        orgId: 'org-1',
        url: 'https://bank.example/rejections',
        events: ['case.rejected'],
        uid: 'owner-1',
      },
      now(),
    );
    await coreHooks().testAddEvent('org-1', 'case.rejected', {
      case_id: 'c-9',
      external_ref: 'K-9',
      reason: 'Wrong chassis number',
    });
    expect(await enqueueEvents(env, now())).toBe(1);
    const bodies: string[] = [];
    const fake = ((_url: string, init: RequestInit) => {
      bodies.push(init.body as string);
      return Promise.resolve(new Response('ok', { status: 200 }));
    }) as unknown as typeof fetch;
    expect(await sendDue(env, now(), fake)).toBe(1);
    expect(JSON.parse(bodies[0] ?? '{}')).toMatchObject({
      type: 'case.rejected',
      data: { external_ref: 'K-9', reason: 'Wrong chassis number' },
    });
  });

  it('retries with backoff, and switches a failing webhook off', async () => {
    await createWebhook(
      env,
      {
        orgId: 'org-1',
        url: 'https://bank.example/down',
        events: ['case.expired'],
        uid: 'owner-1',
      },
      now(),
    );
    for (let i = 0; i < 20; i++)
      await coreHooks().testAddEvent('org-1', 'case.expired', { case_id: `c-${String(i)}` });
    await enqueueEvents(env, now());
    const failing = (() =>
      Promise.resolve(new Response('no', { status: 503 }))) as unknown as typeof fetch;
    expect(await sendDue(env, now(), failing)).toBe(20);
    const delivery = await env.DB.prepare(
      'SELECT attempts, last_status, next_attempt_at FROM deliveries LIMIT 1',
    ).first<{ attempts: number; last_status: number; next_attempt_at: number }>();
    expect(delivery).toMatchObject({ attempts: 1, last_status: 503 });
    expect((delivery?.next_attempt_at ?? 0) - now()).toBeGreaterThanOrEqual(59);
    const hook = await env.DB.prepare('SELECT disabled_at FROM webhooks').first<{
      disabled_at: number | null;
    }>();
    expect(hook?.disabled_at).not.toBeNull();
    // Switched off: nothing more is sent, even when due.
    expect(await sendDue(env, now() + 10_000, failing)).toBe(0);
  });

  it('keeps the signing secret encrypted at rest', async () => {
    const { secret } = await createWebhook(
      env,
      {
        orgId: 'org-1',
        url: 'https://bank.example/hook',
        events: ['case.delivered'],
        uid: 'owner-1',
      },
      now(),
    );
    const row = await env.DB.prepare('SELECT secret_enc FROM webhooks').first<{
      secret_enc: string;
    }>();
    expect(row?.secret_enc).not.toContain(secret.slice(6));
  });
});

describe('the delivery log', () => {
  it('signs each request with the time it is sent, and forgets finished deliveries after 30 days', async () => {
    const { purgeDeliveries } = await import('../src/webhooks');
    const hook = await createWebhook(
      env,
      {
        orgId: 'org-1',
        url: 'https://bank.example/hooks',
        events: ['case.delivered'],
        uid: 'owner-1',
      },
      now(),
    );
    await coreHooks().testAddEvent('org-1', 'case.delivered', { case_id: 'c-1' });
    await coreHooks().testAddEvent('org-1', 'case.delivered', { case_id: 'c-2' });
    await enqueueEvents(env, now());
    const at = now();
    const signed: number[] = [];
    const realNow = Date.now;
    let clock = realNow();
    Date.now = () => clock;
    try {
      await sendDue(env, at, async (_url, init) => {
        const header = new Headers(init?.headers).get('Emanet-Signature') ?? '';
        const [, t = '', v1 = ''] = /^t=(\d+),v1=([0-9a-f]+)$/.exec(header) ?? [];
        signed.push(Number(t));
        expect(v1).toBe(
          await hmacHex(hook.secret, `${t}.${typeof init?.body === 'string' ? init.body : ''}`),
        );
        // A slow receiver: the next request is sent four minutes later.
        clock += 240_000;
        return new Response(null, { status: 204 });
      });
    } finally {
      Date.now = realNow;
    }
    expect(signed).toEqual([at, at + 240]);

    expect(await purgeDeliveries(env, at + 29 * 86_400)).toBe(0);
    expect(await purgeDeliveries(env, at + 31 * 86_400)).toBe(2);
    // Recorded in the core's register of destruction, counts only.
    expect(await coreHooks().testDestroyed()).toEqual([['webhook_deliveries', 2]]);
  });
});

describe('a webhook that keeps failing', () => {
  it('is switched off after twenty failures, and the company is told once', async () => {
    await createWebhook(
      env,
      {
        orgId: 'org-1',
        url: 'https://down.bank.example/hooks',
        events: ['case.expired'],
        uid: 'owner-1',
      },
      now(),
    );
    for (let i = 0; i < 21; i++) {
      await coreHooks().testAddEvent('org-1', 'case.expired', { case_id: `c-${String(i)}` });
    }
    await enqueueEvents(env, now());
    const failing: typeof fetch = () => Promise.resolve(new Response(null, { status: 500 }));
    await sendDue(env, now(), failing);
    const hook = await env.DB.prepare(
      'SELECT disabled_at, consecutive_failures FROM webhooks',
    ).first<{ disabled_at: number | null; consecutive_failures: number }>();
    expect(hook?.disabled_at).not.toBeNull();
    expect(hook?.consecutive_failures).toBe(20);
    const told = (await coreHooks().testIntegrations()).filter((i) => i[2] === 'webhook_disabled');
    expect(told).toEqual([['org-1', 'system', 'webhook_disabled', 'down.bank.example']]);
  });
});

describe('guard', () => {
  it('switches off a webhook whose creator left, or whose organization isn’t active', async () => {
    const authz = env.AUTHZ as unknown as {
      testGive(uid: string, orgId: string, permissions: string[]): Promise<void>;
    };
    await authz.testGive('auditor-1', 'org-1', ['emanet:integrations.manage']);
    const mine = await createWebhook(
      env,
      {
        orgId: 'org-1',
        url: 'https://hooks.example.com/a',
        events: ['case.delivered'],
        uid: 'auditor-1',
      },
      now(),
    );
    const owners = await createWebhook(
      env,
      {
        orgId: 'org-1',
        url: 'https://hooks.example.com/b',
        events: ['case.delivered'],
        uid: 'owner-1',
      },
      now(),
    );
    const inactive = await createWebhook(
      env,
      {
        orgId: 'org-3',
        url: 'https://hooks.example.com/c',
        events: ['case.delivered'],
        uid: 'invited-1',
      },
      now(),
    );
    expect(await guardWebhooks(env, now())).toBe(1);
    await authz.testGive('auditor-1', 'org-1', []);
    expect(await guardWebhooks(env, now())).toBe(1);
    const hooks = await listWebhooks(env, 'org-1');
    expect(hooks.find((h) => h.id === mine.id)).toMatchObject({ disabled_reason: 'owner_left' });
    expect(hooks.find((h) => h.id === owners.id)).toMatchObject({ disabled_at: null });
    expect((await listWebhooks(env, 'org-3')).find((h) => h.id === inactive.id)).toMatchObject({
      disabled_reason: 'partner_inactive',
    });
  });
});

describe('signing secrets', () => {
  const capture = () => {
    const calls: { headers: Headers; body: string }[] = [];
    const fetcher = ((_url: string, init: RequestInit) => {
      calls.push({ headers: new Headers(init.headers), body: init.body as string });
      return Promise.resolve(new Response(null, { status: 204 }));
    }) as unknown as typeof fetch;
    return { calls, fetcher };
  };
  const signatures = (header: string | null) => {
    const parts = (header ?? '').split(',').map((p) => p.split('='));
    return {
      t: parts.find(([k]) => k === 't')?.[1] ?? '',
      v1: parts.filter(([k]) => k === 'v1').map(([, v]) => v ?? ''),
    };
  };

  it('replaces a secret without missing events: both sign for a day', async () => {
    const at = now();
    const { id, secret: first } = await createWebhook(
      env,
      {
        orgId: 'org-1',
        url: 'https://bank.example/hook',
        events: ['case.delivered'],
        uid: 'owner-1',
      },
      at,
    );
    expect((await listWebhooks(env, 'org-1'))[0]).toMatchObject({
      secret_hint: first.slice(-4),
      previous_until: null,
    });
    const second = await rollSecret(env, 'org-1', id, at + 60);
    expect(second).toMatch(/^whsec_/);
    expect(second).not.toBe(first);
    expect(await rollSecret(env, 'org-2', id, at + 60)).toBeNull();
    expect((await listWebhooks(env, 'org-1'))[0]).toMatchObject({
      secret_hint: second?.slice(-4),
      previous_until: at + 60 + 24 * 3600,
    });

    await coreHooks().testAddEvent('org-1', 'case.delivered', { case_id: 'c-2' });
    await enqueueEvents(env, at + 120);
    const { calls, fetcher } = capture();
    expect(await sendDue(env, at + 120, fetcher)).toBe(1);
    const sig = signatures(calls[0]?.headers.get('Emanet-Signature') ?? null);
    const message = `${sig.t}.${calls[0]?.body ?? ''}`;
    expect(sig.v1).toEqual([await hmacHex(second ?? '', message), await hmacHex(first, message)]);

    // A day later only the new secret signs.
    await coreHooks().testAddEvent('org-1', 'case.delivered', { case_id: 'c-3' });
    const later = at + 60 + 24 * 3600 + 1;
    await enqueueEvents(env, later);
    const after = capture();
    expect(await sendDue(env, later, after.fetcher)).toBe(1);
    expect(signatures(after.calls[0]?.headers.get('Emanet-Signature') ?? null).v1).toHaveLength(1);
  });

  it('sends a signed test event now and records it, without counting against the webhook', async () => {
    const at = now();
    const { id, secret } = await createWebhook(
      env,
      {
        orgId: 'org-1',
        url: 'https://bank.example/hook',
        events: ['case.delivered'],
        uid: 'owner-1',
      },
      at,
    );
    const { calls, fetcher } = capture();
    expect(await sendTest(env, 'org-1', id, at, fetcher)).toMatchObject({ status: 204 });
    const body = JSON.parse(calls[0]?.body ?? '{}') as { type: string; id: string };
    expect(body.type).toBe('webhook.test');
    expect(calls[0]?.headers.get('Emanet-Event-Id')).toBe(body.id);
    const sig = signatures(calls[0]?.headers.get('Emanet-Signature') ?? null);
    expect(sig.v1).toEqual([await hmacHex(secret, `${sig.t}.${calls[0]?.body ?? ''}`)]);
    const failing = (() => Promise.reject(new Error('down'))) as unknown as typeof fetch;
    expect(await sendTest(env, 'org-1', id, at, failing)).toMatchObject({ status: 0 });
    expect((await listWebhooks(env, 'org-1'))[0]?.consecutive_failures).toBe(0);
    const logged = await env.DB.prepare(
      `SELECT status FROM deliveries WHERE webhook_id = ? AND event_type = 'webhook.test' ORDER BY created_at, status`,
    )
      .bind(id)
      .all<{ status: string }>();
    expect(logged.results.map((r) => r.status).sort()).toEqual(['delivered', 'failed']);
    expect(await sendTest(env, 'org-2', id, at, fetcher)).toBeNull();
  });
});

describe('sending again', () => {
  it('sends one delivery or every given-up one again, with the same event id, while the webhook is on', async () => {
    const hook = await createWebhook(
      env,
      {
        orgId: 'org-1',
        url: 'https://bank.example/hook',
        events: ['case.expired'],
        uid: 'owner-1',
      },
      now(),
    );
    for (let i = 0; i < 3; i++)
      await coreHooks().testAddEvent('org-1', 'case.expired', { case_id: `c-${String(i)}` });
    await enqueueEvents(env, now());
    // Two given up, one delivered.
    await env.DB.prepare(
      `UPDATE deliveries SET status = 'failed', attempts = 8, last_status = 500
       WHERE id IN (SELECT id FROM deliveries ORDER BY id LIMIT 2)`,
    ).run();
    await env.DB.prepare(
      `UPDATE deliveries SET status = 'delivered', attempts = 1, last_status = 200, delivered_at = ?
       WHERE status = 'pending'`,
    )
      .bind(now())
      .run();
    expect((await listWebhooks(env, 'org-1'))[0]?.failed).toBe(2);

    expect(await resendDeliveries(env, 'org-1', { webhook: hook.id }, now())).toEqual({
      count: 2,
      off: false,
    });
    expect((await listWebhooks(env, 'org-1'))[0]?.failed).toBe(0);
    const delivered = await env.DB.prepare(
      "SELECT id, event_id FROM deliveries WHERE status = 'delivered'",
    ).first<{ id: string; event_id: string }>();
    expect(await resendDeliveries(env, 'org-1', { delivery: delivered?.id ?? '' }, now())).toEqual({
      count: 1,
      off: false,
    });
    // Another organization's delivery isn't found.
    expect(
      await resendDeliveries(env, 'org-2', { delivery: delivered?.id ?? '' }, now()),
    ).toBeNull();

    const ids: string[] = [];
    const ok = ((_url: string, init: RequestInit) => {
      ids.push(new Headers(init.headers).get('Emanet-Event-Id') ?? '');
      return Promise.resolve(new Response(null, { status: 204 }));
    }) as unknown as typeof fetch;
    expect(await sendDue(env, now(), ok)).toBe(3);
    expect(ids).toContain(delivered?.event_id);

    // While the webhook is off, nothing is queued.
    await env.DB.prepare("UPDATE deliveries SET status = 'failed'").run();
    await env.DB.prepare('UPDATE webhooks SET disabled_at = ?').bind(now()).run();
    expect(await resendDeliveries(env, 'org-1', { webhook: hook.id }, now())).toEqual({
      count: 0,
      off: true,
    });
  });
});

describe('CSV uploads not confirmed', () => {
  it('are deleted by the cron after their hour, and recorded', async () => {
    const { purgeUploads } = await import('../src/webhooks');
    const at = now();
    await env.DB.prepare(
      `INSERT INTO uploads (id, org_id, uid, cases, created_at, expires_at) VALUES
       ('u-1', 'org-1', 'member-1', '[]', ?, ?), ('u-2', 'org-1', 'member-1', '[]', ?, ?)`,
    )
      .bind(at - 7200, at - 3600, at, at + 3600)
      .run();
    expect(await purgeUploads(env, at)).toBe(1);
    expect(await coreHooks().testDestroyed()).toEqual([['csv_uploads', 1]]);
    expect(await purgeUploads(env, at)).toBe(0);
    await env.DB.prepare('DELETE FROM uploads').run();
  });
});
