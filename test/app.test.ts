import { env } from 'cloudflare:workers';
import { beforeEach, describe, expect, it } from 'vitest';
import { ORIGIN, caseJson, coreHooks, post, request, signIn } from './helpers';

beforeEach(async () => {
  await coreHooks().testReset();
});

describe('signed out', () => {
  it('offers one way to sign in on the start page, and the rail’s elsewhere', async () => {
    const home = await (await request('/')).text();
    expect(home.match(/href="\/signin"/g)).toHaveLength(1);
    expect(home).toContain('class="shell');
    expect(home).toMatch(/<body class="shell[^"]* bare"/);
    const missing = await (await request('/no-such-page')).text();
    expect(missing.match(/href="\/signin"/g) ?? []).toHaveLength(
      missing.includes('class="account"') ? 1 : 0,
    );
  });
});

describe('pages', () => {
  it('shows the start page signed out, with strict headers and no indexing', async () => {
    const response = await request('/');
    expect(response.status).toBe(200);
    expect(await response.text()).toContain('Find vehicles that carry your seizure orders.');
    expect(response.headers.get('Content-Security-Policy')).toContain("default-src 'none'");
    expect(response.headers.get('X-Robots-Tag')).toBe('noindex, nofollow');
    expect(await (await request('/robots.txt')).text()).toContain('Disallow: /');
  });

  it('publishes its client metadata for login', async () => {
    const metadata = await (
      await request('/oauth/client.json')
    ).json<{ client_id: string; scope: string }>();
    expect(metadata).toMatchObject({
      client_id: `${ORIGIN}/oauth/client.json`,
      scope: 'emanet:partner',
    });
  });

  it('sends a member of one partner straight to its overview, others to a list', async () => {
    const member = await signIn('member-1');
    const home = await request('/', { headers: { Cookie: member } });
    expect(home.status).toBe(302);
    expect(home.headers.get('Location')).toBe('/o/org-1');

    // org-2 is not a partner: only org-1 is offered, so the owner goes straight there too.
    const owner = await signIn('owner-1');
    expect((await request('/', { headers: { Cookie: owner } })).headers.get('Location')).toBe(
      '/o/org-1',
    );

    const outsider = await signIn('outsider');
    expect(await (await request('/', { headers: { Cookie: outsider } })).text()).toContain(
      'No organization yet',
    );
  });

  it('tells the company when our emails to its contact don’t arrive', async () => {
    const member = await signIn('member-1');
    await coreHooks().testMailRefused('org-1', true);
    const page = await (await request('/o/org-1', { headers: { Cookie: member } })).text();
    expect(page).toContain('ops@bounce.example');
    expect(page).toContain('href="/o/org-1/support/new"');
    await coreHooks().testMailRefused('org-1', false);
    expect(await (await request('/o/org-1', { headers: { Cookie: member } })).text()).not.toContain(
      'ops@bounce.example',
    );
  });

  it('sends webhook deliveries again from the page, for people who manage integrations', async () => {
    const owner = await signIn('owner-1!aal2');
    await post('/o/org-1/webhooks', owner, {
      url: 'https://bank.example/hook',
      events: 'case.expired',
    });
    const hook = await env.DB.prepare('SELECT id FROM webhooks LIMIT 1').first<{ id: string }>();
    const id = crypto.randomUUID();
    await env.DB.prepare(
      `INSERT INTO deliveries (id, webhook_id, event_id, event_type, payload, status, attempts, last_status, next_attempt_at, created_at)
       VALUES (?, ?, 'e1', 'case.expired', '{}', 'failed', 8, 503, 0, ?)`,
    )
      .bind(id, hook?.id, Math.floor(Date.now() / 1000))
      .run();
    const page = await (await request('/o/org-1/webhooks', { headers: { Cookie: owner } })).text();
    expect(page).toContain(`action="/o/org-1/webhooks/deliveries/${id}/resend"`);
    expect(page).toMatch(/Send the given-up again <span class="count" translate="no">1</);
    const member = await signIn('member-1');
    expect((await post(`/o/org-1/webhooks/deliveries/${id}/resend`, member, {})).status).toBe(403);
    const sent = await (await post(`/o/org-1/webhooks/deliveries/${id}/resend`, owner, {})).text();
    expect(sent).toContain('Sending again: <strong translate="no">1</strong>.');
    const row = await env.DB.prepare('SELECT status, attempts FROM deliveries WHERE id = ?')
      .bind(id)
      .first();
    expect(row).toEqual({ status: 'pending', attempts: 0 });
    expect((await post('/o/org-1/webhooks/deliveries/nope/resend', owner, {})).status).toBe(404);
  });

  it('links to the organization’s team in login', async () => {
    const owner = await signIn('owner-1');
    const page = await (await request('/o/org-1', { headers: { Cookie: owner } })).text();
    expect(page).toContain('href="https://login.2earl.com/orgs/org-1#members-heading"');
    expect(page).toContain('Team and roles');
    const member = await signIn('member-1');
    const plain = await (await request('/o/org-1', { headers: { Cookie: member } })).text();
    expect(plain).toContain('>Team<');
  });

  it('keeps people out of organizations they are not in, or that are not active', async () => {
    const member = await signIn('member-1');
    expect((await request('/o/org-2', { headers: { Cookie: member } })).status).toBe(404);
    const invited = await signIn('invited-1');
    expect((await request('/o/org-3', { headers: { Cookie: invited } })).status).toBe(403);
    expect((await request('/o/org-1')).status).toBe(302);
  });

  it('adds a vehicle through the form, with a custom field and a Turkish date', async () => {
    const member = await signIn('member-1');
    const form = await request('/o/org-1/cases/new', { headers: { Cookie: member } });
    const page = await form.text();
    expect(page).toContain('name="case.portfolio"');
    // The city from core's list of provinces, the district offered from the districts.
    expect(page).toContain('<option value="İstanbul" translate="no">İstanbul</option>');
    // Both are searchable lists (the 2earl combobox): the districts grouped by province.
    expect(page).toContain('name="city" autocomplete="address-level1" data-combo');
    expect(page).toContain('data-combo-parent="city"');
    expect(page).toContain('<optgroup label="İstanbul" translate="no">');
    expect(page).toContain('<script src="/app.js" defer></script>');
    const saved = await post('/o/org-1/cases/new', member, {
      plate: '34 abc 123',
      vin: 'VF1RJA00061234567',
      make: 'Renault',
      model: 'Clio',
      year: '2021',
      external_ref: 'K-1',
      icra_office: 'İstanbul 5. İcra Dairesi',
      icra_file_no: '2026/1',
      serh_date: '01.10.2026',
      legal_basis: 'haciz',
      place_kind: 'work',
      address: 'İş Merkezi',
      district: 'Şişli',
      city: 'İstanbul',
      'case.portfolio': 'B',
    });
    expect(saved.status).toBe(303);
    const detail = await request(saved.headers.get('Location') ?? '', {
      headers: { Cookie: member },
    });
    const html = await detail.text();
    expect(html).toContain('34 ABC 123');
    expect(html).toContain('Attachment (haciz)');
    expect(html).toContain('2026-10-01');
    expect(html).toContain('İş Merkezi');
    // The custom field by its label, not its key.
    expect(html).toContain('Portfolio');
    const turkish = await (
      await request(`${saved.headers.get('Location') ?? ''}&lang=tr`, {
        headers: { Cookie: member },
      })
    ).text();
    expect(turkish).toContain('Portföy');
    expect(turkish).toContain('₺10.000,00');

    const bad = await post('/o/org-1/cases/new', member, {
      plate: 'nope',
      external_ref: 'K-2',
      make: 'a',
      model: 'b',
      icra_office: 'x',
      icra_file_no: 'y',
      serh_date: '2026-10-01',
      legal_basis: 'rehin',
    });
    expect(bad.status).toBe(422);
    expect(await bad.text()).toContain('isn’t a Turkish plate');

    const nowhere = await post('/o/org-1/cases/new', member, {
      plate: '34 abc 124',
      vin: 'VF1RJA00061234568',
      make: 'Renault',
      model: 'Clio',
      external_ref: 'K-3',
      icra_office: 'İstanbul 5. İcra Dairesi',
      icra_file_no: '2026/2',
      serh_date: '2026-10-01',
      legal_basis: 'rehin',
      place_kind: 'work',
      address: 'İş Merkezi',
      district: 'Merkez',
      city: 'İstanbul',
    });
    expect(nowhere.status).toBe(422);
    const again = await nowhere.text();
    expect(again).toContain('That district isn’t in the chosen province.');
    // The chosen city stays chosen; the district list keeps what was typed under its province, and
    // the script offers only that province's districts.
    expect(again).toContain('<option value="İstanbul" selected translate="no">');
    expect(again).toContain('<option value="Kadıköy">');
  });

  it('keeps a case without expiry only with the 24-hour withdrawal promise', async () => {
    const member = await signIn('member-1');
    const form = await (
      await request('/o/org-1/cases/new', { headers: { Cookie: member } })
    ).text();
    expect(form).toContain('name="standing" value="1"');
    const base = {
      plate: '34 abc 125',
      vin: 'VF1RJA00061234569',
      make: 'Renault',
      model: 'Clio',
      external_ref: 'K-ST',
      icra_office: 'İstanbul 5. İcra Dairesi',
      icra_file_no: '2026/9',
      serh_date: '2026-10-01',
      legal_basis: 'rehin',
      standing: '1',
    };
    const refused = await post('/o/org-1/cases/new', member, base);
    expect(refused.status).toBe(422);
    expect(await refused.text()).toContain('Tick the box');
    const saved = await post('/o/org-1/cases/new', member, { ...base, standing_ack: '1' });
    expect(saved.status).toBe(303);
    const where = saved.headers.get('Location') ?? '';
    const html = await (await request(where, { headers: { Cookie: member } })).text();
    expect(html).toContain('No expiry (until withdrawn)');
    expect(html).toContain('Let it expire unless confirmed');
    const list = await (
      await request('/o/org-1/cases?status=standing', { headers: { Cookie: member } })
    ).text();
    expect(list).toContain('K-ST');
    const id = where.split('/cases/')[1]?.split('?')[0] ?? '';
    const ended = await post(`/o/org-1/cases/${id}/standing`, member, { standing: '0' });
    expect(ended.headers.get('Location')).toContain('confirmed=1');
    expect((await post(`/o/org-1/cases/${id}/standing`, member, { standing: '1' })).status).toBe(
      422,
    );
    const back = await post(`/o/org-1/cases/${id}/standing`, member, {
      standing: '1',
      standing_ack: '1',
    });
    expect(back.headers.get('Location')).toContain('standing=1');
  });

  it('lets auditors read but not write', async () => {
    const auditor = await signIn('auditor-1');
    expect((await request('/o/org-1/cases', { headers: { Cookie: auditor } })).status).toBe(200);
    expect((await request('/o/org-1/cases/new', { headers: { Cookie: auditor } })).status).toBe(
      403,
    );
    expect((await request('/o/org-1/keys', { headers: { Cookie: auditor } })).status).toBe(403);
  });

  it('follows what login says the person may do, not the role alone', async () => {
    // An organization gave this auditor a role with integrations (login "Roles in apps").
    const authz = env.AUTHZ as unknown as {
      testGive(uid: string, orgId: string, permissions: string[]): Promise<void>;
    };
    await authz.testGive('auditor-1', 'org-1', ['emanet:integrations.manage']);
    const auditor = await signIn('auditor-1');
    expect((await request('/o/org-1/keys', { headers: { Cookie: auditor } })).status).toBe(200);
    expect((await request('/o/org-1/cases/new', { headers: { Cookie: auditor } })).status).toBe(
      403,
    );
    await authz.testGive('auditor-1', 'org-1', []);
    expect((await request('/o/org-1/keys', { headers: { Cookie: auditor } })).status).toBe(403);
  });

  it('says so when Emanet isn’t turned on, or is paused, for the organization in login', async () => {
    const authz = env.AUTHZ as unknown as {
      testEnrol(orgId: string, status: 'active' | 'suspended' | null): Promise<void>;
    };
    const owner = await signIn('owner-1');
    try {
      await authz.testEnrol('org-1', null);
      const off = await request('/o/org-1', { headers: { Cookie: owner } });
      expect(off.status).toBe(403);
      expect(await off.text()).toContain('isn’t turned on yet');
      await authz.testEnrol('org-1', 'suspended');
      expect(await (await request('/o/org-1', { headers: { Cookie: owner } })).text()).toContain(
        'paused',
      );
    } finally {
      await authz.testEnrol('org-1', 'active');
    }
    expect((await request('/o/org-1', { headers: { Cookie: owner } })).status).toBe(200);
  });

  it('refuses forms from other sites', async () => {
    const member = await signIn('member-1');
    const response = await request('/o/org-1/cases/new', {
      method: 'POST',
      headers: {
        Cookie: member,
        Origin: 'https://evil.example',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: 'plate=34ABC123',
    });
    expect(response.status).toBe(403);
  });

  it('checks a CSV, then imports it once', async () => {
    const member = await signIn('member-1');
    const csv = [
      'referans;plaka;sasi_no;marka;model;icra_dairesi;dosya_no;serh_tarihi;dayanak;yer_turu;adres;ilce;il;case.portfolio',
      'R-1;34 ABC 123;VF1RJA00061234567;Renault;Clio;İstanbul 1. İcra;2026/1;01.10.2026;rehin;ev;A Sk. 1;Kadıköy;İstanbul;A',
      'R-1;;;;;;;;;iş;B Cd. 2;Şişli;İstanbul;',
      'R-2;06 AB 1234;;Fiat;Egea;Ankara 2. İcra;2026/2;2026-09-15;haciz;;;;;',
    ].join('\n');
    const body = new FormData();
    body.append('file', new File([csv], 'cases.csv', { type: 'text/csv' }));
    const checked = await request('/o/org-1/upload', {
      method: 'POST',
      headers: { Cookie: member, Origin: ORIGIN },
      body,
    });
    const html = await checked.text();
    expect(checked.status).toBe(200);
    expect(html).toContain('The file is ready');
    const uploadId = /action="\/o\/org-1\/upload\/([0-9a-f-]{36})"/.exec(html)?.[1] ?? '';
    const imported = await post(`/o/org-1/upload/${uploadId}`, member, {});
    expect(await imported.text()).toContain('Imported <span translate="no">2</span> cases.');
    expect((await post(`/o/org-1/upload/${uploadId}`, member, {})).status).toBe(410);

    const list = await (await request('/o/org-1/cases', { headers: { Cookie: member } })).text();
    expect(list).toContain('34 ABC 123');
    expect(list).toContain('06 AB 1234');
    expect(list).toContain('Most recently changed first.');

    const found = await (
      await request('/o/org-1/cases?q=34%20abc%20123', { headers: { Cookie: member } })
    ).text();
    expect(found).toContain('34 ABC 123');
    expect(found).not.toContain('06 AB 1234');
    expect(found).toContain('value="34 abc 123"');
    const none = await (
      await request('/o/org-1/cases?q=nothing', { headers: { Cookie: member } })
    ).text();
    expect(none).toContain('No case matches.');
    const none2 = await (
      await request('/o/org-1/cases?status=withdrawn', { headers: { Cookie: member } })
    ).text();
    expect(none2).toContain('No cases with this status.');

    expect(list).toContain('href="/o/org-1/cases.csv"');
    expect(found).toContain('href="/o/org-1/cases.csv?q=34%20abc%20123"');
    const file = await request('/o/org-1/cases.csv?q=34%20abc%20123', {
      headers: { Cookie: member },
    });
    expect(file.headers.get('Content-Disposition')).toContain('emanet-cases.csv');
    const lines = (await file.text()).trim().split('\r\n');
    expect(lines[0]).toContain('your_reference,plate,chassis_number');
    expect(lines).toHaveLength(2);
    expect(lines[1]).toContain('R-1,34ABC123,VF1RJA00061234567,Renault,Clio');
    expect((await request('/o/org-1/cases.csv')).status).toBe(302);
  });

  it('confirms or withdraws many cases by reference, after showing what was found', async () => {
    const member = await signIn('member-1');
    const core = env.CORE as unknown as {
      upsertCase(o: string, a: string, i: unknown): Promise<{ ok: true; value: { id: string } }>;
      withdrawCase(o: string, a: string, id: string, r: string): Promise<unknown>;
    };
    for (const ref of ['B-1', 'B-2', 'B-3'])
      await core.upsertCase('org-1', 'x', caseJson({ external_ref: ref }));
    const closed = await core.upsertCase('org-1', 'x', caseJson({ external_ref: 'B-4' }));
    await core.withdrawCase('org-1', 'x', closed.value.id, 'Paid');

    const form = await (
      await request('/o/org-1/cases/bulk', { headers: { Cookie: member } })
    ).text();
    expect(form).toContain('name="refs"');
    expect(
      await (await post('/o/org-1/cases/bulk', member, { action: 'withdraw', refs: 'B-1' })).text(),
    ).toContain('Give a reason for withdrawing.');

    const body = new FormData();
    body.append('action', 'withdraw');
    body.append('reason', 'Debt paid');
    body.append('refs', 'B-3\nB-404');
    body.append(
      'file',
      new File(['referans;plaka\nB-1;34ABC123\nB-2;34ABC123\nB-4;x\nB-9;x\n'], 'r.csv'),
    );
    const check = await (
      await request('/o/org-1/cases/bulk', {
        method: 'POST',
        headers: { Cookie: member, Origin: ORIGIN },
        body,
      })
    ).text();
    expect(check).toContain('Withdraw these cases');
    expect(check).toMatch(/To withdraw<\/span>\s*<strong class="stat-value" translate="no">3</);
    expect(check).toMatch(/Not found[\s\S]*B-9[\s\S]*B-404/);
    expect(check).toMatch(/Already closed[\s\S]*B-4/);
    const ids = [...check.matchAll(/name="case_ids" value="([^"]+)"/g)].map((m) => m[1] ?? '');
    const refs = [...check.matchAll(/name="case_refs" value="([^"]+)"/g)].map((m) => m[1] ?? '');
    expect(refs.sort()).toEqual(['B-1', 'B-2', 'B-3']);

    // A viewer can't; a member can, and only open cases are withdrawn.
    expect(
      (
        await post('/o/org-1/cases/bulk/apply', await signIn('auditor-1'), {
          action: 'withdraw',
          reason: 'x',
          case_ids: ids,
        })
      ).status,
    ).toBe(403);
    const done = await (
      await post('/o/org-1/cases/bulk/apply', member, {
        action: 'withdraw',
        reason: 'Debt paid',
        case_ids: [...ids, ids[0] ?? ''],
        case_refs: [...refs, refs[0] ?? ''],
      })
    ).text();
    expect(done).toContain('Cases withdrawn: <strong translate="no">3</strong>');
    expect(done).toMatch(/Not done[\s\S]*B-1/);

    const confirmed = await (
      await post('/o/org-1/cases/bulk/apply', member, { action: 'confirm', case_ids: ids })
    ).text();
    expect(confirmed).toContain('Cases confirmed: <strong translate="no">3</strong>');
  });

  it('lists the open cases that run out within a week', async () => {
    const member = await signIn('member-1');
    const core = env.CORE as unknown as {
      upsertCase(o: string, a: string, i: unknown): Promise<unknown>;
    };
    await core.upsertCase('org-1', 'x', caseJson({ external_ref: 'SOON-1' }));
    const page = await (
      await request('/o/org-1/cases?status=expiring', { headers: { Cookie: member } })
    ).text();
    expect(page).toContain('Open cases whose confirmation runs out within seven days.');
    expect(page).toMatch(/href="\/o\/org-1\/cases\?status=expiring" aria-current="page"/);
    // The stub's cases run 14 days, so none is in this week.
    expect(page).toContain('No open case runs out within a week.');
    const file = await request('/o/org-1/cases.csv?status=expiring', {
      headers: { Cookie: member },
    });
    expect((await file.text()).trim().split('\r\n')).toHaveLength(1);
  });

  it('reports CSV problems by row and imports nothing', async () => {
    const member = await signIn('member-1');
    const body = new FormData();
    body.append(
      'file',
      new File(
        ['referans,plaka,serh_tarihi,dayanak,renkk\nR-9,34ABC123,yesterday,rehin,x\n'],
        'bad.csv',
      ),
    );
    const checked = await request('/o/org-1/upload', {
      method: 'POST',
      headers: { Cookie: member, Origin: ORIGIN },
      body,
    });
    expect(checked.status).toBe(422);
    expect(await checked.text()).toContain('Unknown column “renkk”');
  });
});

describe('API keys (login service accounts)', () => {
  it('needs an owner or admin with a fresh second factor, and shows a secret once', async () => {
    const owner = await signIn('owner-1');
    expect(await (await request('/o/org-1/keys', { headers: { Cookie: owner } })).text()).toContain(
      'Verify it now',
    );
    expect(
      (
        await post('/o/org-1/keys', owner, {
          name: 'x',
          scopes: 'emanet:cases.read',
          kind: 'secret',
        })
      ).status,
    ).toBe(303);

    const fresh = await signIn('owner-1!aal2');
    const created = await post('/o/org-1/keys', fresh, {
      name: 'Core banking',
      scopes: ['emanet:cases.read', 'emanet:cases.write'],
      kind: 'secret',
    });
    expect(created.status).toBe(200);
    const html = await created.text();
    const secret = /2earl_sa_[0-9a-f]{32}/.exec(html)?.[0] ?? '';
    const clientId = /sa_[0-9a-f]{16}/.exec(html)?.[0] ?? '';
    expect(secret).not.toBe('');
    expect(clientId).not.toBe('');
    // Who made it is in the core's audit log.
    expect((await coreHooks().testIntegrations()).at(-1)?.slice(0, 3)).toEqual([
      'org-1',
      'owner-1',
      'key_created',
    ]);
    const later = await (await request('/o/org-1/keys', { headers: { Cookie: fresh } })).text();
    expect(later).toContain(clientId);
    expect(later).toContain('Core banking');
    expect(later).not.toContain(secret);
  });

  it('takes a public key, rotates by adding and removing, switches off and deletes', async () => {
    const fresh = await signIn('owner-1!aal2');
    const made = await post('/o/org-1/keys', fresh, {
      name: 'ERP',
      scopes: 'emanet:cases.read',
      kind: 'public_key',
      key: '-----BEGIN PUBLIC KEY-----\nMFkw…\n-----END PUBLIC KEY-----',
      networks: '203.0.113.0/24',
    });
    const html = await made.text();
    expect(html).not.toContain('2earl_sa_');
    const id = /sa_[0-9a-f]{16}/.exec(html)?.[0] ?? '';
    expect(html).toContain('203.0.113.0/24');

    const added = await post(`/o/org-1/keys/${id}/credentials`, fresh, {
      kind: 'federated',
      issuer: 'https://token.actions.githubusercontent.com',
      subject: 'repo:bank/erp:ref:refs/heads/main',
    });
    expect(added.status).toBe(200);
    const page = await added.text();
    expect(page).toContain('repo:bank/erp:ref:refs/heads/main');
    const creds = [...page.matchAll(/credentials\/(sac_[0-9a-f]{16})\/remove/g)].map((m) => m[1]);
    expect(creds).toHaveLength(2);
    expect(
      (await post(`/o/org-1/keys/${id}/credentials/${creds[0] ?? ''}/remove`, fresh, {})).status,
    ).toBe(303);
    // The last way to sign in stays: login refuses, and the page says why.
    const last = await (await request('/o/org-1/keys', { headers: { Cookie: fresh } })).text();
    expect(last).not.toContain('/remove');

    expect((await post(`/o/org-1/keys/${id}/disable`, fresh, {})).status).toBe(303);
    expect(await (await request('/o/org-1/keys', { headers: { Cookie: fresh } })).text()).toContain(
      'Switch on',
    );
    expect((await post(`/o/org-1/keys/${id}/delete`, fresh, {})).status).toBe(303);
    expect(
      await (await request('/o/org-1/keys', { headers: { Cookie: fresh } })).text(),
    ).not.toContain(id);
    const actions = (await coreHooks().testIntegrations()).map((r) => r[2]);
    expect(actions).toEqual(expect.arrayContaining(['key_created', 'key_changed', 'key_revoked']));
  });

  it('shows login’s refusal in words', async () => {
    const fresh = await signIn('owner-1!aal2');
    const bad = await post('/o/org-1/keys', fresh, {
      name: 'x',
      scopes: 'emanet:cases.read',
      kind: 'public_key',
      key: 'not a key',
    });
    expect(bad.status).toBe(422);
    expect(await bad.text()).toContain('That isn’t a public key we can read.');
    const nets = await post('/o/org-1/keys', fresh, {
      name: 'x',
      scopes: 'emanet:cases.read',
      kind: 'secret',
      networks: 'everywhere',
    });
    expect(await nets.text()).toContain('Write networks as CIDR ranges');
  });

  it('tells a person login doesn’t let manage keys why the list is empty', async () => {
    // An auditor given integrations in Emanet, but not an owner or admin on login.
    const authz = env.AUTHZ as unknown as {
      testGive(uid: string, orgId: string, permissions: string[]): Promise<void>;
    };
    await authz.testGive('auditor-1', 'org-1', ['emanet:integrations.manage']);
    const auditor = await signIn('auditor-1');
    const page = await request('/o/org-1/keys', { headers: { Cookie: auditor } });
    expect(page.status).toBe(200);
    expect(await page.text()).toContain('Only an owner or admin of this organization');
    await authz.testGive('auditor-1', 'org-1', []);
  });
});

describe('one sign-in from emanet.dev', () => {
  const go = async (uid: string | null) =>
    request('/giris', uid ? { headers: { Cookie: await signIn(uid) } } : {});

  it('signs in first, then takes each person where their account has a place', async () => {
    expect((await go(null)).headers.get('Location')).toBe('/signin?return=%2Fgiris');
    expect((await go('member-1')).headers.get('Location')).toBe('/');
    expect((await go('staff-1')).headers.get('Location')).toBe('https://merkez.emanet.dev/');
    expect((await go('agent-1')).headers.get('Location')).toBe('https://saha.emanet.dev/');
    // Nowhere yet: the page to ask for an invitation, which also points to Emanet Saha.
    expect((await go('asker-1')).headers.get('Location')).toBe('/');
  });

  it('lets someone with more than one place choose', async () => {
    const page = await go('both-1');
    expect(page.status).toBe(200);
    const html = await page.text();
    expect(html).toContain('href="https://merkez.emanet.dev/"');
    expect(html).toContain('href="https://saha.emanet.dev/"');
    expect(html).not.toContain('Emanet Kurumsal</strong>');
  });
});

describe('OIDC Back-Channel Logout', () => {
  it('rejects invalid logout tokens and ends matching web sessions on a valid ES256 logout_token', async () => {
    const cookie = await signIn('member-1');
    expect((await request('/o/org-1', { headers: { Cookie: cookie } })).status).toBe(200);

    const bad = await request('/oauth/backchannel-logout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ logout_token: 'not.a.jwt' }),
    });
    expect(bad.status).toBe(400);

    const authServer = env.AUTH_SERVER as unknown as {
      testLogoutToken(args: { sub: string; sid: string; aud: string }): Promise<string>;
    };
    const logoutToken = await authServer.testLogoutToken({
      sub: 'pair-member-1',
      sid: 'sid-member-1',
      aud: `${ORIGIN}/oauth/client.json`,
    });
    const ok = await request('/oauth/backchannel-logout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ logout_token: logoutToken }),
    });
    expect(ok.status).toBe(200);
    expect(ok.headers.get('Cache-Control')).toBe('no-store');

    const after = await request('/o/org-1', { headers: { Cookie: cookie } });
    expect(after.status).toBe(302);
    expect(after.headers.get('Location')).toMatch(/^\/signin\?return=/);
  });
});

describe('one language and one sign-out screen for every 2earl app', () => {
  it('signs out, then opens login’s sign-out screen', async () => {
    const cookie = await signIn('member-1');
    const out = await post('/signout', cookie, {});
    expect(out.status).toBe(303);
    const next = new URL(out.headers.get('Location') ?? 'about:blank');
    expect(next.origin + next.pathname).toBe('https://login.2earl.com/oidc/logout');
    expect(next.searchParams.get('client_id')).toBe(`${ORIGIN}/oauth/client.json`);
    expect(next.searchParams.get('post_logout_redirect_uri')).toBe(`${ORIGIN}/`);
  });

  it('saves a language chosen here on the 2earl account, and follows it over the cookie', async () => {
    const cookie = await signIn('lang-1');
    await request('/?lang=tr', { headers: { Cookie: cookie } });
    // The helpers' requests carry `__Host-lang=en`: the account's Turkish wins.
    const next = await request('/', { headers: { Cookie: cookie } });
    expect(next.headers.get('Content-Language')).toBe('tr');
    expect(next.headers.getSetCookie().join()).toContain('__Host-lang=tr');
  });
});
