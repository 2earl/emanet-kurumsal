import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin';
import { defineConfig } from 'vitest/config';

/**
 * Tests run the Worker with stand-ins for its two neighbours:
 * - login: a token endpoint that checks PKCE, validateToken, and an OrganizationDirectory with
 *   fixed memberships. A code is "<uid>.<code_challenge>"; a uid ending "!aal2" signed in with a
 *   second factor a minute ago.
 * - emanet-core's PartnerApi: an in-memory version of the contract in src/core.ts, with one
 *   active partner (org-1), one invited (org-3), and a test hook to add events.
 */

const LOGIN = `
import { WorkerEntrypoint } from 'cloudflare:workers';
const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)))
  .replace(/\\+/g, '-').replace(/\\//g, '_').replace(/=+$/, '');
const MEMBERS = {
  'owner-1': [['org-1', 'Test Bankası', 'owner'], ['org-2', 'Not a partner', 'owner']],
  'member-1': [['org-1', 'Test Bankası', 'member']],
  'auditor-1': [['org-1', 'Test Bankası', 'auditor']],
  'invited-1': [['org-3', 'Yeni Varlık', 'owner']],
  'outsider': [],
  'asker-1': [],
  'asker-2': [],
  'asker-3': [],
  'asker-4': [],
  'asker-5': [],
};
const base = (uid) => uid.split('!')[0];
// Accounts joining Emanet, by the address they sign in with; organizations created for them.
const ADDRESSES = { 'joiner-1': 'ops@bank.example', 'joiner-2': 'ops2@bank.example', 'owner-1': 'owner@bank.example', 'asker-1': 'zeynep@firma.example', 'asker-2': 'ali@firma.example', 'asker-3': 'a3@firma.example', 'asker-4': 'a4@firma.example', 'asker-5': 'a5@firma.example' };
const created = [];
const members = (uid) => [...(MEMBERS[base(uid)] ?? []), ...created.filter(([u]) => u === base(uid)).map(([, o, n]) => [o, n, 'owner'])];
export class OrganizationDirectory extends WorkerEntrypoint {
  async membershipsOf(uid) {
    return members(uid).map(([orgId, name, role]) => ({ orgId, name, role }));
  }
  async roleOf(orgId, uid) {
    return members(uid).find(([o]) => o === orgId)?.[2] ?? null;
  }
}
export class OrganizationProvisioning extends WorkerEntrypoint {
  async hasAddress(uid, email) { return ADDRESSES[base(uid)] === email.toLowerCase(); }
  async create(r) {
    if (ADDRESSES[base(r.ownerId)] !== r.email) return { ok: false, reason: 'wrong_address' };
    if (r.invitedBy !== 'staff-1') return { ok: false, reason: 'not_staff' };
    if (!r.name.trim()) return { ok: false, reason: 'invalid_name' };
    const orgId = 'org_' + crypto.randomUUID().replace(/-/g, '').slice(0, 12);
    created.push([base(r.ownerId), orgId, r.name.trim()]);
    return { ok: true, orgId };
  }
}
// login's Authorization entrypoint: Emanet's defaults per role (login src/services.ts), plus
// extra permissions some tests give with the test hook.
const DEFAULTS = {
  owner: ['emanet:cases.read', 'emanet:cases.write', 'emanet:integrations.manage'],
  admin: ['emanet:cases.read', 'emanet:cases.write', 'emanet:integrations.manage'],
  member: ['emanet:cases.read', 'emanet:cases.write'],
  auditor: ['emanet:cases.read'],
};
const extra = new Map();
const denies = new Map();
export class Authorization extends WorkerEntrypoint {
  async permissionsOf({ subject, orgId }) {
    if (this.ctx.props?.service !== 'emanet') throw new Error('bind with props.service');
    // Without an organization: 2earl-wide permissions, as Merkez reads them.
    if (orgId === undefined) {
      const staff = subject.id.startsWith('staff-') || subject.id.startsWith('both-');
      return { permissions: staff ? ['emanet:control.review'] : [], roles: [], baseRole: null };
    }
    const role = members(subject.id).find(([o]) => o === orgId)?.[2] ?? null;
    const given = extra.get(base(subject.id) + '|' + orgId) ?? [];
    const permissions = role ? [...new Set([...DEFAULTS[role], ...given])].sort() : [];
    return { permissions, roles: [], baseRole: role };
  }
  async check({ subject, action, orgId }) {
    const denied = denies.get(subject.id + '|' + (orgId ?? '')) ?? [];
    if (denied.includes(action)) return { decision: false };
    const { permissions } = await this.permissionsOf({ subject, orgId });
    return { decision: permissions.includes(action) };
  }
  async checkMany({ subject, orgId, evaluations }) {
    return Promise.all(evaluations.map((e) => this.check({ subject, action: e.action, orgId })));
  }
  async checkIam({ subject, action, orgId }) {
    const denied = denies.get(subject.id + '|' + (orgId ?? '')) ?? [];
    if (denied.includes(action)) return { decision: 'deny', boundaryBlocked: false };
    return { decision: 'neutral', boundaryBlocked: false };
  }
  async testGive(uid, orgId, permissions) { extra.set(uid + '|' + orgId, permissions); }
  async testDeny(uid, orgId, actions) {
    if (actions.length === 0) denies.delete(uid + '|' + (orgId ?? ''));
    else denies.set(uid + '|' + (orgId ?? ''), actions);
  }
  // Every organization uses Emanet unless a test says otherwise (login's org_services).
  async customer({ orgId }) {
    const status = enrolment.has(orgId) ? enrolment.get(orgId) : 'active';
    return status ? { status, name: orgId, since: 0 } : null;
  }
  async testEnrol(orgId, status) { enrolment.set(orgId, status); }
}
const enrolment = new Map();
// login's ServiceAccounts (phase 14) for the API keys page: in memory, login's refusals.
const accounts = new Map();
const rid = (p) => p + crypto.randomUUID().replace(/-/g, '').slice(0, 16);
const SA_SCOPES = ['emanet:cases.read', 'emanet:cases.write', 'emanet:events.read', 'emanet:invoices.read'];
const view = (a) => ({ ...a, credentials: a.credentials.map((c) => ({ ...c })) });
function credentialOf(input) {
  const c = { id: rid('sac_'), kind: input.kind, label: input.label || input.kind, secretHint: null, kid: null,
    thumbprint: null, jwksUri: null, issuer: null, subject: null, audience: null, expiresAt: null,
    createdAt: Math.floor(Date.now() / 1000), lastUsedAt: null };
  if (input.kind === 'secret') {
    const secret = '2earl_sa_' + crypto.randomUUID().replace(/-/g, '');
    return { c: { ...c, secretHint: secret.slice(-4) }, secret };
  }
  if (input.kind === 'public_key') return input.key?.includes('PUBLIC KEY') ? { c: { ...c, kid: 'k1' }, secret: null } : null;
  if (input.kind === 'jwks_uri') return input.uri?.startsWith('https://') ? { c: { ...c, jwksUri: input.uri }, secret: null } : null;
  if (input.kind === 'federated') return input.issuer?.startsWith('https://') && input.subject
    ? { c: { ...c, issuer: input.issuer, subject: input.subject, audience: input.audience || 'https://login.2earl.com' }, secret: null } : null;
  return null;
}
export class ServiceAccounts extends WorkerEntrypoint {
  may(orgId, actor, change) {
    if (this.ctx.props?.service !== 'emanet') throw new Error('bind with props.service');
    const role = members(actor.userId).find(([o]) => o === orgId)?.[2];
    if (role !== 'owner' && role !== 'admin') return 'not_admin';
    if (change && (actor.aal2At === null || Date.now() / 1000 - actor.aal2At > 900)) return 'second_factor_required';
    return null;
  }
  mine(orgId, id) { const a = accounts.get(id); return a && a.orgId === orgId ? a : null; }
  async list({ orgId, actor }) {
    const r = this.may(orgId, actor, false); if (r) return { ok: false, reason: r };
    return { ok: true, accounts: [...accounts.values()].filter((a) => a.orgId === orgId).map(view), scopes: SA_SCOPES };
  }
  async create({ orgId, actor, name, scopes, credential, networks }) {
    const r = this.may(orgId, actor, true); if (r) return { ok: false, reason: r };
    if (!name) return { ok: false, reason: 'invalid_name' };
    if (!scopes.length || !scopes.every((s) => SA_SCOPES.includes(s))) return { ok: false, reason: 'invalid_scopes' };
    if (!(networks ?? []).every((n) => n.includes('/'))) return { ok: false, reason: 'invalid_networks' };
    const made = credentialOf(credential); if (!made) return { ok: false, reason: 'invalid_keys' };
    const id = rid('sa_');
    const a = { id, orgId, name, status: 'active', clientId: id, resource: 'https://kurumsal.emanet.dev',
      scopes: [...scopes].sort(), networks: networks ?? [], createdAt: Math.floor(Date.now() / 1000), lastUsedAt: null, credentials: [made.c] };
    accounts.set(id, a);
    return { ok: true, account: view(a), secret: made.secret };
  }
  async addCredential({ orgId, actor, accountId, credential }) {
    const r = this.may(orgId, actor, true); if (r) return { ok: false, reason: r };
    const a = this.mine(orgId, accountId); if (!a) return { ok: false, reason: 'not_found' };
    const made = credentialOf(credential); if (!made) return { ok: false, reason: 'invalid_keys' };
    if (credential.kind === 'secret' && a.credentials.filter((c) => c.kind === 'secret').length >= 2) return { ok: false, reason: 'too_many_secrets' };
    a.credentials.push(made.c);
    return { ok: true, account: view(a), secret: made.secret };
  }
  async removeCredential({ orgId, actor, accountId, credentialId }) {
    const r = this.may(orgId, actor, true); if (r) return { ok: false, reason: r };
    const a = this.mine(orgId, accountId);
    if (!a || !a.credentials.some((c) => c.id === credentialId)) return { ok: false, reason: 'not_found' };
    if (a.credentials.length === 1) return { ok: false, reason: 'last_credential' };
    a.credentials = a.credentials.filter((c) => c.id !== credentialId);
    return { ok: true };
  }
  async update({ orgId, actor, accountId, ...change }) {
    const r = this.may(orgId, actor, true); if (r) return { ok: false, reason: r };
    const a = this.mine(orgId, accountId); if (!a) return { ok: false, reason: 'not_found' };
    Object.assign(a, change);
    return { ok: true, account: view(a) };
  }
  async remove({ orgId, actor, accountId }) {
    const r = this.may(orgId, actor, true); if (r) return { ok: false, reason: r };
    if (!this.mine(orgId, accountId)) return { ok: false, reason: 'not_found' };
    accounts.delete(accountId);
    return { ok: true };
  }
}
const b64json = (obj) => b64(new TextEncoder().encode(JSON.stringify(obj)));
let kpPromise;
const getKeys = () => (kpPromise ??= crypto.subtle.generateKey(
  { name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']
));
async function signJwt(header, payload) {
  const { privateKey } = await getKeys();
  const body = b64json(header) + '.' + b64json(payload);
  const sig = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' }, privateKey, new TextEncoder().encode(body)
  );
  return body + '.' + b64(sig);
}
export default class extends WorkerEntrypoint {
  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === '/.well-known/jwks.json') {
      const { publicKey } = await getKeys();
      const jwk = await crypto.subtle.exportKey('jwk', publicKey);
      return Response.json({ keys: [{ ...jwk, kid: 'test-k1', use: 'sig', alg: 'ES256' }] });
    }
    if (url.pathname !== '/oauth/token') return new Response('no', { status: 404 });
    const form = await request.formData();
    const code = String(form.get('code'));
    const dot = code.lastIndexOf('.');
    const uid = code.slice(0, dot);
    const challenge = code.slice(dot + 1);
    const digest = await crypto.subtle.digest('SHA-256',
      new TextEncoder().encode(String(form.get('code_verifier'))));
    const ok = form.get('grant_type') === 'authorization_code'
      && form.get('resource') === 'https://kurumsal.emanet.dev'
      && form.get('client_id') === 'https://kurumsal.emanet.dev/oauth/client.json'
      && b64(digest) === challenge;
    if (!ok) return Response.json({ error: 'invalid_grant' }, { status: 400 });
    const now = Math.floor(Date.now() / 1000);
    const id_token = await signJwt(
      { alg: 'ES256', typ: 'JWT', kid: 'test-k1' },
      { iss: 'https://login.2earl.com', aud: 'https://kurumsal.emanet.dev/oauth/client.json', sub: 'pair-' + uid, sid: 'sid-' + uid, iat: now, exp: now + 300 },
    );
    return Response.json({ access_token: 'token-' + uid, token_type: 'Bearer', id_token });
  }
  // The account's language (login DESIGN §4.31), by account ID.
  async accountLocale(uid) {
    return (globalThis.locales ??= new Map()).get(uid) ?? null;
  }
  async setAccountLocale(uid, locale) {
    // Kept only for "lang-" accounts, so other tests' ?lang= choices don't follow them.
    if (uid.startsWith('lang-')) (globalThis.locales ??= new Map()).set(uid, locale);
    return true;
  }
  async validateToken(resource, token) {
    // A service account's token: "sa|<account>|<org>|<scope+scope>"; "sa|down…" plays login down.
    if (token.startsWith('sa|down')) throw new Error('login unavailable');
    if (token.startsWith('sa|')) {
      const [, uid, org, scopes] = token.split('|');
      return { audience: resource, scope: (scopes ?? '').split('+'), userId: uid,
        props: { uid, kind: 'service_account', org } };
    }
    if (token.startsWith('obo|')) {
      const [, uid, actSub, org, scopes] = token.split('|');
      return { audience: resource, scope: (scopes ?? '').split('+'), userId: uid,
        props: { uid, org, act: { sub: actSub } } };
    }
    if (!token.startsWith('token-')) return null;
    const uid = token.slice(6);
    return { audience: resource, scope: ['emanet:partner'],
      props: { uid: base(uid), aal2At: uid.endsWith('!aal2') ? Math.floor(Date.now() / 1000) - 60 : null } };
  }
  async testLogoutToken({ sub, sid, aud }) {
    const now = Math.floor(Date.now() / 1000);
    return signJwt(
      { alg: 'ES256', typ: 'logout+jwt', kid: 'test-k1' },
      { iss: 'https://login.2earl.com', aud, sub, sid, iat: now, jti: crypto.randomUUID(), events: { 'http://schemas.openid.net/event/backchannel-logout': {} } },
    );
  }
}
`;

const CORE = `
import { WorkerEntrypoint } from 'cloudflare:workers';
const PARTNERS = {
  'org-1': { id: 'p-1', orgId: 'org-1', kind: 'bank', legalName: 'Test Bankası A.Ş.', status: 'active', reconfirmDays: 14 },
  'org-3': { id: 'p-3', orgId: 'org-3', kind: 'vys', legalName: 'Yeni Varlık A.Ş.', status: 'invited', reconfirmDays: 14 },
};
const cases = new Map();
let destroyed = [];
const mailRefused = new Set();
const viewed = [];
const INVOICE_SEED = () => ({ id: 'inv-1', number: 'EMN2026000000001', issued_at: Math.floor(Date.now() / 1000) - 86400, net_kurus: 1000000,
  kdv_kurus: 200000, total_kurus: 1200000, paid_kurus: 0, status: 'issued', cases: 1,
  created_by: 'staff-1', payment_notice_at: null, payment_notice_ref: null,
  payment_notice_amount_kurus: null, payment_notice_value_date: null, payment_notice_note: null });
let invoiceListStore = [INVOICE_SEED()];
const events = [];
const integrations = [];
const ok = (value) => ({ ok: true, value });
const fail = (error, detail) => (detail === undefined ? { ok: false, error } : { ok: false, error, detail });
const now = () => Math.floor(Date.now() / 1000);
const FIELDS = { case: [{ key: 'portfolio', labelTr: 'Portföy', labelEn: 'Portfolio', type: 'enum',
  enumValues: ['A', 'B'], required: false, deprecated: false, entity: 'case' }], vehicle: [], place: [] };
export class PartnerApi extends WorkerEntrypoint {
  async partner(orgId) { return PARTNERS[orgId] ? ok(PARTNERS[orgId]) : fail('not_a_partner'); }
  async recordIntegration(orgId, actor, action, what) { integrations.push([orgId, actor, action, what]); return ok(null); }
  async testIntegrations() { return integrations; }
  async reportError() {}
  async limits() { return ok({ webhook_disable_after: 20, max_webhooks: 5 }); }
  async webhookDisabled(orgId, host) { integrations.push([orgId, 'system', 'webhook_disabled', host]); return ok({ emailed: true }); }
  async upsertCase(orgId, actor, input) {
    const p = PARTNERS[orgId];
    if (!p) return fail('not_a_partner');
    if (p.status !== 'active') return fail('partner_not_active');
    if (typeof input.plate !== 'string' || !/^\\d{2}[A-Z]{1,3}\\d{2,4}$/.test(input.plate.replace(/\\s/g, '').toUpperCase())) return fail('invalid_plate');
    for (const k of Object.keys(input.attributes ?? {})) if (k !== 'portfolio') return fail('unknown_field', k);
    for (const place of input.places ?? []) if (place.district === 'Merkez' && place.city === 'İstanbul') return fail('invalid_place', 'district');
    const key = orgId + '|' + input.external_ref;
    const existing = cases.get(key);
    const t = now();
    const view = {
      id: existing?.id ?? crypto.randomUUID(), external_ref: input.external_ref,
      status: input.vin ? 'active' : 'pending_identity',
      vehicle: { vin: input.vin ?? null, plate: input.plate.replace(/\\s/g, '').toUpperCase(), make: input.make,
        model: input.model, year: input.year ?? null, colour: input.colour ?? null, attributes: input.vehicle_attributes ?? {} },
      icra_office: input.icra_office, icra_file_no: input.icra_file_no, serh_date: input.serh_date,
      legal_basis: input.legal_basis, places: (input.places ?? []).map((p) => ({ id: crypto.randomUUID(), ...p })),
      attributes: input.attributes ?? {}, fee_kurus: 1000000, last_confirmed_at: t,
      standing: input.standing === undefined ? (existing?.standing ?? false) : input.standing === true,
      expires_at: (input.standing ?? existing?.standing) ? null : t + 14 * 86400,
      delivered_at: null, created_at: existing?.created_at ?? t, updated_at: t, actor,
    };
    cases.set(key, { orgId, ...view });
    return ok(view);
  }
  async getCase(orgId, id) {
    for (const c of cases.values()) if (c.orgId === orgId && c.id === id) return ok(c);
    return fail('not_found');
  }
  async listCases(orgId, query) {
    const q = (query.search ?? '').replace(/\\s/g, '').toUpperCase();
    const open = (c) => c.status === 'active' || c.status === 'pending_identity';
    const all = [...cases.values()].filter((c) => c.orgId === orgId && (!query.status || c.status === query.status)
      && (query.expiringBefore === undefined || (open(c) && !c.standing && c.expires_at <= query.expiringBefore))
      && (query.standing !== true || (open(c) && c.standing))
      && (!q || c.external_ref === query.search || c.vehicle.plate === q));
    return ok({ cases: all.slice(0, query.limit ?? 50), next_cursor: null });
  }
  async counts(orgId) {
    const counts = { pending_identity: 0, active: 0, delivered: 0, withdrawn: 0, expired: 0 };
    for (const c of cases.values()) if (c.orgId === orgId) counts[c.status]++;
    return ok(counts);
  }
  async casesByRefs(orgId, refs) {
    return ok([...cases.values()].filter((c) => c.orgId === orgId && refs.includes(c.external_ref))
      .map((c) => ({ id: c.id, external_ref: c.external_ref, status: c.status })));
  }
  async mailProblem(orgId) {
    return ok(mailRefused.has(orgId) ? { address: 'ops@bounce.example', code: 'E_RECIPIENT_SUPPRESSED', since: now() } : null);
  }
  async recordDestruction(kind, records) {
    destroyed.push([kind, records]);
    return ok(null);
  }
  async testDestroyed() { return destroyed; }
  async testMailRefused(orgId, on) { if (on) mailRefused.add(orgId); else mailRefused.delete(orgId); }
  async confirmCases(orgId, actor, ids) { return ok({ confirmed: ids.length }); }
  async setCaseStanding(orgId, actor, id, standing) {
    for (const c of cases.values()) if (c.orgId === orgId && c.id === id) {
      if (c.status !== 'active' && c.status !== 'pending_identity') return fail('case_closed');
      c.standing = standing; c.expires_at = standing ? null : now() + 14 * 86400; return ok(c);
    }
    return fail('not_found');
  }
  async withdrawCase(orgId, actor, id, reason) {
    for (const [k, c] of cases) if (c.orgId === orgId && c.id === id) {
      if (c.status === 'withdrawn') return fail('case_closed');
      c.status = 'withdrawn'; return ok(c);
    }
    return fail('not_found');
  }
  async schema(orgId, entity) { return PARTNERS[orgId] ? ok(FIELDS[entity]) : fail('not_a_partner'); }
  async events(orgId, cursor, limit = 100) {
    const mine = events.filter((e) => e.orgId === orgId);
    const start = cursor === null ? 0 : mine.findIndex((e) => e.cursor === cursor) + 1;
    const page = mine.slice(start, start + limit);
    const last = page[page.length - 1];
    return ok({ events: page.map(({ orgId, cursor, ...e }) => e), next_cursor: last ? last.cursor : cursor });
  }
  async testAddEvent(orgId, type, data) {
    const id = crypto.randomUUID();
    const created_at = now();
    events.push({ orgId, id, type, data, created_at, cursor: created_at + '.' + id });
    return id;
  }
  async testReset() { cases.clear(); events.length = 0; integrations.length = 0; tickets.clear(); destroyed = []; invoiceListStore = [INVOICE_SEED()]; }

  // Timelines, custody documents, invoices and the report.
  async testDeliver(orgId, caseId) {
    for (const c of cases.values()) if (c.orgId === orgId && c.id === caseId) {
      c.status = 'delivered'; c.delivered_at = now();
      c.documents = [{ id: 'doc-1', kind: 'yediemin_receipt', sha256: 'ab'.repeat(32), taken_at: now() - 3600, created_at: now() - 3000, file_ref: 'claims/cl-1/doc-1' }];
    }
  }
  async caseTimeline(orgId, caseId) {
    for (const c of cases.values()) if (c.orgId === orgId && c.id === caseId) {
      return ok([{ event: 'created', at: c.created_at }, ...(c.status === 'delivered' ? [{ event: 'delivered', at: c.delivered_at }] : [])]);
    }
    return fail('not_found');
  }
  async caseDocuments(orgId, caseId) {
    for (const c of cases.values()) if (c.orgId === orgId && c.id === caseId) return ok((c.documents ?? []).map(({ file_ref, ...d }) => d));
    return ok([]);
  }
  async caseDocument(orgId, actor, caseId, documentId) {
    for (const c of cases.values()) if (c.orgId === orgId && c.id === caseId) {
      const d = (c.documents ?? []).find((x) => x.id === documentId);
      if (d) { viewed.push([orgId, actor, caseId, documentId]); return ok({ file_ref: d.file_ref, kind: d.kind }); }
    }
    return fail('not_found');
  }
  async testViewed() { return viewed; }
  async invoices(orgId, status = null) {
    if (!PARTNERS[orgId]) return fail('not_a_partner');
    if (orgId !== 'org-1') return ok([]);
    const want = status === 'unpaid' ? 'issued' : status;
    return ok(want ? invoiceListStore.filter((i) => i.status === want) : [...invoiceListStore]);
  }
  async invoice(orgId, id) {
    if (orgId !== 'org-1') return fail('not_found');
    const found = invoiceListStore.find((i) => i.id === id);
    if (!found) return fail('not_found');
    return ok({ ...found, lines: [{ case_id: 'c-x', external_ref: 'K-9', plate: '34ABC123', delivered_at: now() - 86400, net_kurus: found.net_kurus, kdv_kurus: found.kdv_kurus }] });
  }
  async uninvoiced(orgId) {
    if (!PARTNERS[orgId]) return fail('not_a_partner');
    const delivered = [...cases.values()].filter((c) => c.orgId === orgId && c.status === 'delivered' && !c.invoiced);
    return ok({
      count: delivered.length,
      net_kurus: delivered.reduce((s, c) => s + c.fee_kurus, 0),
      cases: delivered.map((c) => ({ case_id: c.id, external_ref: c.external_ref, plate: c.vehicle.plate, delivered_at: c.delivered_at, fee_kurus: c.fee_kurus })),
    });
  }
  async createInvoice(orgId, actor, input = {}) {
    if (!PARTNERS[orgId]) return fail('not_a_partner');
    if (PARTNERS[orgId].status !== 'active') return fail('partner_not_active');
    const num = input?.number ? input.number.trim().toUpperCase() : null;
    if (num !== null && !/^[A-Z0-9-]{3,32}$/.test(num)) return fail('invalid_invoice_number');
    if (num !== null && invoiceListStore.some((i) => i.number === num)) return fail('duplicate_invoice_number');
    const delivered = [...cases.values()].filter((c) => c.orgId === orgId && c.status === 'delivered' && !c.invoiced
      && (!input?.case_ids?.length || input.case_ids.includes(c.id)));
    if (delivered.length === 0) return fail('nothing_to_invoice');
    for (const c of delivered) c.invoiced = true;
    const net = delivered.reduce((s, c) => s + c.fee_kurus, 0);
    const kdv = Math.round(net * 0.2);
    const total = net + kdv;
    const created = { id: 'inv-' + String(invoiceListStore.length + 1), number: num, issued_at: now(), net_kurus: net, kdv_kurus: kdv,
      total_kurus: total, paid_kurus: 0, status: 'issued', cases: delivered.length, created_by: 'partner:' + actor,
      payment_notice_at: null, payment_notice_ref: null, payment_notice_amount_kurus: null, payment_notice_value_date: null, payment_notice_note: null };
    invoiceListStore.unshift(created);
    return ok({ id: created.id, number: num, net_kurus: net, kdv_kurus: kdv, kdv_withholding_tenths: 0, kdv_withheld_kurus: 0, total_kurus: total, cases: delivered.map((c) => c.id) });
  }
  async setInvoiceNumber(orgId, actor, id, input) {
    if (orgId !== 'org-1') return fail('not_found');
    const found = invoiceListStore.find((i) => i.id === id);
    if (!found) return fail('not_found');
    if (found.status !== 'issued') return fail('invoice_not_open');
    const num = (input?.number ?? '').trim().toUpperCase();
    if (!/^[A-Z0-9-]{3,32}$/.test(num)) return fail('invalid_invoice_number');
    if (invoiceListStore.some((i) => i.id !== id && i.number === num)) return fail('duplicate_invoice_number');
    found.number = num;
    return ok(null);
  }
  async notifyInvoicePayment(orgId, actor, id, input) {
    if (orgId !== 'org-1') return fail('not_found');
    const found = invoiceListStore.find((i) => i.id === id);
    if (!found) return fail('not_found');
    if (found.status === 'paid') return fail('invoice_already_paid');
    if (found.status !== 'issued') return fail('invoice_not_open');
    const bankRef = (input?.bank_ref ?? '').trim();
    if (bankRef.length < 3 || bankRef.length > 100) return fail('invalid_bank_ref');
    const amount = input?.amount_kurus ?? (found.total_kurus - found.paid_kurus);
    if (!Number.isInteger(amount) || amount <= 0) return fail('invalid_amount');
    if (input?.value_date && !/^\\d{4}-\\d{2}-\\d{2}$/.test(input.value_date)) return fail('invalid_value_date');
    found.payment_notice_at = now();
    found.payment_notice_ref = bankRef;
    found.payment_notice_amount_kurus = amount;
    found.payment_notice_value_date = input?.value_date ?? null;
    found.payment_notice_note = input?.note ?? null;
    return ok({ id: found.id, status: 'issued', payment_notice_at: found.payment_notice_at, payment_notice_ref: bankRef,
      payment_notice_amount_kurus: amount, payment_notice_value_date: found.payment_notice_value_date, payment_notice_note: found.payment_notice_note });
  }
  async openTicket(orgId, userId, input) {
    if (!PARTNERS[orgId]) return fail('not_a_partner');
    if (input.subject.length < 3) return fail('invalid_subject');
    if (input.message.length < 3) return fail('invalid_message');
    if (!['case', 'invoice', 'integration', 'account', 'other'].includes(input.category)) return fail('invalid_category');
    const id = 'tk-' + String(tickets.size + 1);
    const files = (input.attachments ?? []).map((f, i) => ({ id: id + '-f' + String(i + 1), ...f }));
    tickets.set(id, { orgId, files, ticket: { id, subject: input.subject, category: input.category, status: 'open', rating: null,
      created_at: now(), updated_at: now(), closed_at: null },
      messages: [{ id: 'm1', author_kind: 'requester', body: input.message, created_at: now(),
        attachments: files.map(({ id: fid, name, content_type, size }) => ({ id: fid, name, content_type, size })) }] });
    return ok({ id });
  }
  async provinces() {
    return ok([
      { code: '06', name: 'Ankara', districts: ['Çankaya', 'Keçiören'] },
      { code: '34', name: 'İstanbul', districts: ['Beşiktaş', 'Kadıköy', 'Üsküdar'] },
      { code: '35', name: 'İzmir', districts: ['Bornova', 'Karşıyaka'] },
    ]);
  }
  async supportAnswerTime() {
    return ok({ p75: 50 * 3600, days: 30 });
  }
  async myTickets(orgId) {
    if (!PARTNERS[orgId]) return fail('not_a_partner');
    return ok([...tickets.values()].filter((t) => t.orgId === orgId).map((t) => t.ticket));
  }
  async myTicket(orgId, id) {
    const t = tickets.get(id);
    return t && t.orgId === orgId ? ok({ ticket: t.ticket, messages: t.messages }) : fail('not_found');
  }
  async ticketAttachment(orgId, tid, fid) {
    const t = tickets.get(tid);
    if (!t || t.orgId !== orgId) return fail('not_found');
    const f = (t.files ?? []).find((x) => x.id === fid);
    return f ? ok({ file_ref: f.file_ref, name: f.name, content_type: f.content_type }) : fail('not_found');
  }
  async replyTicket(orgId, userId, id, body) {
    const t = tickets.get(id);
    if (!t || t.orgId !== orgId) return fail('not_found');
    if (body.length < 2) return fail('invalid_message');
    t.messages.push({ id: 'm' + String(t.messages.length + 1), author_kind: 'requester', body, created_at: now() });
    t.ticket.status = 'open';
    return ok(null);
  }
  async rateTicket(orgId, userId, id, helped) {
    const t = tickets.get(id);
    if (!t || t.orgId !== orgId) return fail('not_found');
    t.ticket.rating = helped ? 'helped' : 'not_helped';
    return ok(null);
  }
  async closeTicket(orgId, userId, id) {
    const t = tickets.get(id);
    if (!t || t.orgId !== orgId) return fail('not_found');
    t.ticket.status = 'closed';
    return ok(null);
  }
  async testStaffReply(id, body) {
    const t = tickets.get(id);
    t.messages.push({ id: 'm' + String(t.messages.length + 1), author_kind: 'staff', body, created_at: now() });
    t.ticket.status = 'answered';
  }
  async report(orgId) {
    if (!PARTNERS[orgId]) return fail('not_a_partner');
    return ok({ open: 3, delivered_total: 1, recovery_rate: 0.5,
      months: [{ month: '2026-11', added: 4, delivered: 1, withdrawn: 1, expired: 0, fees_kurus: 1000000, days_to_custody: 2.5 },
               { month: '=cmd', added: 0, delivered: 0, withdrawn: 0, expired: 0, fees_kurus: 0, days_to_custody: null }],
      by_city: [{ city: 'İstanbul', open: 3, delivered: 1 }] });
  }

  // Onboarding, as src/core.ts describes it; a token is 43 characters.
  async testDraftOnly(value) { draftOnly = value; }
  async testHandleRequest(uid, status) {
    for (const r of invitationRequests.values()) if (r.user_id === uid && r.status === 'new') { r.status = status; r.handled_at = now(); }
  }
  async testInvite(email) {
    const token = (crypto.randomUUID() + crypto.randomUUID()).replace(/-/g, '').slice(0, 43);
    const id = crypto.randomUUID();
    onboardings.set(id, { id, token, kind: 'bank', company: 'Örnek Bank', contact_name: 'Ayşe Yılmaz',
      contact_email: email, locale: 'tr', price_list: { default_kurus: 1500000, rules: [{ make: 'Ford', fee_kurus: 2000000 }] },
      reconfirm_days: 14, status: 'invited', invited_by: 'staff-1', expires_at: now() + 14 * 86400,
      claimed_by: null, org_id: null, details: null, contract_version: null, contract_sha256: null,
      contract_text: null, signer_name: null, signer_title: null, signed_at: null, decision_reason: null,
      partner_id: null, documents: [] });
    return { id, token };
  }
  async onboardingInvitation(token) {
    const o = [...onboardings.values()].find((x) => x.token === token);
    if (!o || ['approved', 'rejected', 'cancelled', 'expired'].includes(o.status)) return fail('not_found');
    const { id, company, contact_name, contact_email, locale, invited_by, status, expires_at, claimed_by } = o;
    return ok({ id, company, contact_name, contact_email, locale, invited_by, status, expires_at, claimed_by });
  }
  async claimOnboarding(token, uid) {
    const o = [...onboardings.values()].find((x) => x.token === token);
    if (!o) return fail('not_found');
    if (o.claimed_by && o.claimed_by !== uid) return fail('claimed_by_another');
    o.claimed_by = uid; if (o.status === 'invited') o.status = 'in_progress';
    return ok({ id: o.id });
  }
  async status() { return ok({ preview, testing: false }); }
  async testPreview(on) { preview = on; }
  async requestInvitation(uid, input) {
    if (preview) return fail('preview');
    const mine = [...invitationRequests.values()].filter((r) => r.user_id === uid);
    if (mine.some((r) => r.status === 'new')) return fail('already_requested');
    if (!input.company || input.company.length < 2) return fail('missing_company');
    if (!['bank', 'vys', 'law_firm', 'leasing', 'other'].includes(input.kind)) return fail('invalid_kind');
    if (!input.contactName || input.contactName.length < 3) return fail('missing_contact');
    const id = crypto.randomUUID();
    invitationRequests.set(id, { id, user_id: uid, company: input.company, kind: input.kind,
      contact_name: input.contactName, contact_email: input.contactEmail.toLowerCase(),
      phone: input.phone || null, job_title: input.jobTitle || null, volume: input.volume || null,
      message: input.message || null, locale: input.locale, status: 'new', handled_at: null,
      onboarding_id: null, created_at: now() + invitationRequests.size });
    return ok({ id });
  }
  async isAgent(uid) { return ok(uid.startsWith('agent-') || uid.startsWith('both-')); }
  async myInvitationRequest(uid) {
    const mine = [...invitationRequests.values()].filter((r) => r.user_id === uid)
      .sort((a, b) => b.created_at - a.created_at);
    return ok(mine[0] ?? null);
  }
  async myOnboardings(uid) {
    return ok([...onboardings.values()].filter((o) => o.claimed_by === uid).map(({ token, ...o }) => withJourney(o)));
  }
  async onboarding(id, uid) {
    const o = onboardings.get(id);
    if (!o || o.claimed_by !== uid) return fail('not_found');
    const { token, ...rest } = o;
    return ok(withJourney(rest));
  }
  async linkOnboardingOrganization(id, uid, orgId) {
    const o = onboardings.get(id);
    if (!o || o.claimed_by !== uid) return fail('not_found');
    if (o.status !== 'in_progress') return fail('not_editable');
    if (PARTNERS[orgId]) return fail('partner_exists');
    if (o.org_id !== null) return fail('org_locked');
    o.org_id = orgId; return ok(null);
  }
  async saveOnboardingDetails(id, uid, d) {
    const o = onboardings.get(id);
    if (!o || o.claimed_by !== uid) return fail('not_found');
    if (o.status !== 'in_progress') return fail('not_editable');
    if (!/^\\d{10,11}$/.test(d.vkn)) return fail('invalid_details', 'vkn');
    o.details = { ...d, mersis: d.mersis || null, kep: d.kep || null }; return ok(o.details);
  }
  async addOnboardingDocument(id, uid, doc) {
    const o = onboardings.get(id);
    if (!o || o.claimed_by !== uid) return fail('not_found');
    if (!doc.file_ref.startsWith('onboarding/' + id + '/')) return fail('invalid_ref');
    const d = { id: crypto.randomUUID(), uploaded_at: now(), ...doc };
    o.documents.push(d); return ok({ id: d.id });
  }
  async onboardingContract(id, uid) {
    const o = onboardings.get(id);
    if (!o || o.claimed_by !== uid) return fail('not_found');
    if (!o.details) return fail('details_missing');
    const text = 'EMANET HİZMET SÖZLEŞMESİ\\n\\n' + o.details.legalName + ' ' + o.details.vkn;
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    const sha256 = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
    return ok({ version: '2026-11-27-draft', sha256, text, final: !draftOnly,
      sections: [{ title: 'EMANET HİZMET SÖZLEŞMESİ', paragraphs: [o.details.legalName + ' ' + o.details.vkn] }] });
  }
  async signOnboarding(id, uid, input) {
    const o = onboardings.get(id);
    if (!o || o.claimed_by !== uid) return fail('not_found');
    if (!o.org_id) return fail('org_missing');
    if (!input.authorised) return fail('not_authorised');
    const c = await this.onboardingContract(id, uid);
    if (!c.ok) return c;
    if (!c.value.final) return fail('provider_incomplete');
    if (input.version !== c.value.version || input.sha256 !== c.value.sha256) return fail('contract_changed');
    Object.assign(o, { status: 'signed', contract_version: c.value.version, contract_sha256: c.value.sha256,
      contract_text: c.value.text, signer_name: input.name, signer_title: input.title, signed_at: now(), signer_ip: input.ip });
    return ok(null);
  }
}
const tickets = new Map();
const onboardings = new Map();
const invitationRequests = new Map();
let preview = false;
let draftOnly = false;
/** As emanet-core's companyJourneyOf gives it. */
function withJourney(o) {
  const keys = ['invite', 'org', 'details', 'documents', 'agreement', 'approve'];
  const kinds = new Set(o.documents.map((d) => d.kind));
  const done = { invite: true, org: o.org_id !== null, details: o.details !== null,
    documents: ['signature_circular', 'tax_certificate'].every((k) => kinds.has(k)),
    agreement: o.signed_at !== null, approve: o.status === 'approved' };
  const closed = ['rejected', 'cancelled', 'expired'].includes(o.status);
  const active = o.status === 'approved';
  const current = closed || active ? null : keys.find((k) => !done[k]) ?? null;
  const phase = closed ? 'closed' : active ? 'active' : o.status === 'invited' ? 'open_link'
    : current === 'agreement' && draftOnly ? 'agreement_waits' : current ?? 'approve';
  return { ...o, journey: {
    steps: keys.map((key) => ({ key, owner: key === 'invite' || key === 'approve' ? 'staff' : 'company',
      state: active || done[key] ? 'done' : key === current ? 'now' : 'todo' })),
    phase,
    turn: closed || active ? null : ['approve', 'agreement_waits'].includes(phase) ? 'staff' : 'company',
  } };
}
export default { fetch() { return new Response(null, { status: 404 }); } };
`;

/**
 * Turnstile's siteverify: token "pass" passes for this site and form; "other-site" was solved on
 * another host, "other-form" for another action; anything else fails. A wrong secret fails.
 */
const INTERNET = `
export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (url.href !== 'https://challenges.cloudflare.com/turnstile/v0/siteverify' || request.method !== 'POST') {
      return new Response('not here', { status: 404 });
    }
    const form = new URLSearchParams(await request.text());
    const token = form.get('response');
    const right = form.get('secret') === 'test-turnstile-secret';
    const pass = right && ['pass', 'other-site', 'other-form'].includes(token);
    return Response.json({
      success: pass,
      hostname: token === 'other-site' ? 'evil.example' : 'kurumsal.emanet.dev',
      action: token === 'other-form' ? 'login' : 'invitation_request',
      'error-codes': pass ? [] : ['invalid-input-response'],
    });
  },
};
`;

export default defineConfig(async () => {
  const migrations = await readD1Migrations('./migrations');
  return {
    plugins: [
      cloudflareTest({
        wrangler: { configPath: './wrangler.jsonc' },
        miniflare: {
          bindings: {
            TEST_MIGRATIONS: migrations,
            SESSION_PEPPER: 'test-session-pepper',
            // 32 zero bytes, base64: test only.
            WEBHOOK_KEY: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=',
            // Turnstile's published test site key; the secret only the stand-in below knows.
            TURNSTILE_SITE_KEY: '1x00000000000000000000AA',
            TURNSTILE_SECRET: 'test-turnstile-secret',
          },
          // The Worker's own fetch() calls (only Turnstile's siteverify) go to a stand-in.
          outboundService: 'internet',
          workers: [
            { name: 'login', modules: true, compatibilityDate: '2026-11-01', script: LOGIN },
            { name: 'emanet-core', modules: true, compatibilityDate: '2026-11-01', script: CORE },
            { name: 'internet', modules: true, compatibilityDate: '2026-11-01', script: INTERNET },
          ],
        },
      }),
    ],
    test: { setupFiles: ['./test/apply-migrations.ts'] },
  };
});
