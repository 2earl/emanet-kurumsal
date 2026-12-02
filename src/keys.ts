/**
 * API keys are login.2earl.com service accounts (login DESIGN §4.33, phase 14). Kurumsal keeps
 * no keys of its own: an organization's systems get a 15-minute token from login and send it to
 * /api/v1. login checks the credential (a public key, a key set URL, a workload's own OIDC token,
 * or a secret), the network and the scopes; Kurumsal checks the token, that it belongs to a
 * service account, and that its organization is an active partner.
 *
 * The keys page manages the accounts through login's `ServiceAccounts` entrypoint (binding `SA`,
 * props `{ service: 'emanet' }`): login decides who may (an owner or admin of the organization)
 * and asks for a second factor in the last 15 minutes before any change.
 */

/** The API's scopes, as login issues them (login src/services.ts, Emanet). */
export const API_SCOPES = [
  'emanet:cases.read',
  'emanet:cases.write',
  'emanet:events.read',
  'emanet:invoices.read',
] as const;
export type ApiScope = (typeof API_SCOPES)[number];

/** Read-only: what a reporting integration needs. */
export const READ_SCOPES: readonly ApiScope[] = [
  'emanet:cases.read',
  'emanet:events.read',
  'emanet:invoices.read',
];

export type CredentialKind = 'public_key' | 'jwks_uri' | 'federated' | 'secret';
export const CREDENTIAL_KINDS: readonly CredentialKind[] = [
  'public_key',
  'jwks_uri',
  'federated',
  'secret',
];

/** Where a workload's own identity comes from (login src/machine-credentials.ts presets). */
export const FEDERATION_PRESETS = [
  {
    name: 'GitHub Actions',
    issuer: 'https://token.actions.githubusercontent.com',
    subject: 'repo:ORG/REPO:ref:refs/heads/main',
  },
  {
    name: 'GitLab CI/CD',
    issuer: 'https://gitlab.com',
    subject: 'project_path:GROUP/PROJECT:ref_type:branch:ref:main',
  },
  {
    name: 'Google Cloud',
    issuer: 'https://accounts.google.com',
    subject: '123456789012345678901',
  },
] as const;

export interface Credential {
  id: string;
  kind: CredentialKind;
  label: string;
  secretHint: string | null;
  kid: string | null;
  thumbprint: string | null;
  jwksUri: string | null;
  issuer: string | null;
  subject: string | null;
  audience: string | null;
  expiresAt: number | null;
  createdAt: number;
  lastUsedAt: number | null;
}

export interface Key {
  id: string;
  orgId: string;
  name: string;
  status: 'active' | 'disabled';
  clientId: string;
  resource: string;
  scopes: string[];
  networks: string[];
  createdAt: number;
  lastUsedAt: number | null;
  credentials: Credential[];
}

export type CredentialInput = { label?: string; expiresAt?: number | null } & (
  | { kind: 'secret' }
  | { kind: 'public_key'; key: string }
  | { kind: 'jwks_uri'; uri: string }
  | { kind: 'federated'; issuer: string; subject: string; audience?: string | null }
);

/** The person acting, as login wants it. */
export interface Actor {
  userId: string;
  aal2At: number | null;
}

type Refused = { ok: false; reason: string };
interface ServiceAccounts {
  list(q: {
    orgId: string;
    actor: Actor;
  }): Promise<{ ok: true; accounts: Key[]; scopes: string[] } | Refused>;
  create(q: {
    orgId: string;
    actor: Actor;
    name: string;
    scopes: string[];
    credential: CredentialInput;
    networks?: string[];
  }): Promise<{ ok: true; account: Key; secret: string | null } | Refused>;
  addCredential(q: {
    orgId: string;
    actor: Actor;
    accountId: string;
    credential: CredentialInput;
  }): Promise<{ ok: true; account: Key; secret: string | null } | Refused>;
  removeCredential(q: {
    orgId: string;
    actor: Actor;
    accountId: string;
    credentialId: string;
  }): Promise<{ ok: true } | Refused>;
  update(q: {
    orgId: string;
    actor: Actor;
    accountId: string;
    status?: 'active' | 'disabled';
    networks?: string[];
    scopes?: string[];
  }): Promise<{ ok: true; account: Key } | Refused>;
  remove(q: { orgId: string; actor: Actor; accountId: string }): Promise<{ ok: true } | Refused>;
}

/** login's ServiceAccounts; a refusal when login can't be reached, never a thrown error. */
export function serviceAccounts(env: Env): ServiceAccounts {
  const sa = env.SA as unknown as ServiceAccounts;
  const guard =
    <A extends unknown[], R>(f: (...args: A) => Promise<R>) =>
    async (...args: A): Promise<R | Refused> => {
      try {
        return await f(...args);
      } catch (error) {
        console.error('login unavailable', error instanceof Error ? error.name : 'error');
        return { ok: false, reason: 'login_unavailable' };
      }
    };
  return {
    list: guard((q) => sa.list(q)),
    create: guard((q) => sa.create(q)),
    addCredential: guard((q) => sa.addCredential(q)),
    removeCredential: guard((q) => sa.removeCredential(q)),
    update: guard((q) => sa.update(q)),
    remove: guard((q) => sa.remove(q)),
  };
}

/** A credential described by a form; null when the form doesn't describe one. */
export function credentialFromForm(
  form: Record<string, string | File | (string | File)[]>,
): CredentialInput | null {
  const str = (name: string) => {
    const v = form[name];
    return typeof v === 'string' ? v.trim().slice(0, 20_000) : '';
  };
  const label = str('label').slice(0, 60);
  const common = label ? { label } : {};
  switch (str('kind')) {
    case 'public_key':
      return str('key') ? { ...common, kind: 'public_key', key: str('key') } : null;
    case 'jwks_uri':
      return str('uri') ? { ...common, kind: 'jwks_uri', uri: str('uri') } : null;
    case 'federated':
      return str('issuer') && str('subject')
        ? {
            ...common,
            kind: 'federated',
            issuer: str('issuer'),
            subject: str('subject'),
            audience: str('audience') || null,
          }
        : null;
    case 'secret':
      return { ...common, kind: 'secret' };
    default:
      return null;
  }
}

/** CIDR ranges, one per line or separated by commas or spaces. */
export function networksFromForm(raw: unknown): string[] {
  return typeof raw === 'string'
    ? raw
        .split(/[\s,]+/)
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 20)
    : [];
}

/** What login's validateToken returns (2earl/login src/index.ts). */
interface Validated {
  audience: string | string[];
  scope: string[];
  userId: string;
  props: {
    uid: string;
    kind?: string;
    org?: string;
    aal2At?: number | null;
    act?: { sub: string; act?: unknown };
  };
}

export interface ApiPrincipal {
  principalType: 'service_account' | 'user';
  accountId: string;
  actorId: string;
  orgId: string;
  scopes: ApiScope[];
  aal2At: number | null;
  delegatedBy: string | null;
}

/**
 * The caller behind an `Authorization: Bearer …` header: either a login token issued directly
 * to a service account, or an RFC 8693 STS On-Behalf-Of (`act`) delegated token where a service
 * account acts for an organization member. Direct human tokens without `act` are rejected.
 * Throws when login can't be reached, so the caller answers 503, not 401.
 */
export async function authenticate(
  env: Env,
  header: string | undefined,
): Promise<ApiPrincipal | null> {
  const token = /^Bearer (\S{20,4096})$/.exec(header ?? '')?.[1];
  if (!token) return null;
  const login = env.AUTH_SERVER as unknown as {
    validateToken(resource: string, token: string): Promise<Validated | null>;
  };
  const validated = await login.validateToken(env.SITE_ORIGIN, token);
  if (!validated) return null;
  const audience = [validated.audience].flat();
  const { kind, org, uid, aal2At, act } = validated.props;
  if (!audience.includes(env.SITE_ORIGIN) || !org) return null;
  const delegatedBy = typeof act?.sub === 'string' && act.sub ? act.sub : null;
  if (kind !== 'service_account' && !delegatedBy) return null;
  return {
    principalType: kind === 'service_account' ? 'service_account' : 'user',
    accountId: uid,
    actorId: delegatedBy ?? uid,
    orgId: org,
    scopes: API_SCOPES.filter((s) => validated.scope.includes(s)),
    aal2At: aal2At ?? null,
    delegatedBy,
  };
}
