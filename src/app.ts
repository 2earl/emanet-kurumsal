import { loginSignOutUrl, readAccountLocale, saveAccountLocale } from './account-locale';
import { Hono } from 'hono';
import { attachmentResponse, dropAttachments, storeAttachments } from './attachments';
import { routePath } from 'hono/route';
import { createApi } from './api';
import {
  SESSION_ABSOLUTE_SECONDS,
  SIGNIN_TTL_SECONDS,
  SignInError,
  clientId,
  clientMetadata,
  createWebSession,
  currentSession,
  endSessionsByOidc,
  endWebSession,
  finishSignIn,
  hasFreshSecondFactor,
  startSignIn,
} from './auth';
import { verifyLogoutToken } from './oidc-jwt';
import {
  CASE_STATUSES,
  type CaseView,
  authz,
  type Permission,
  core,
  orgs,
  provisioning,
  type CaseInput,
  type CaseStatus,
  type FieldDefinition,
  type PlaceKind,
  type Province,
  PLACE_KINDS,
} from './core';
import { MAX_BYTES, parseCases, parseDate, referencesFrom, templateCsv, typedValue } from './csv';
import {
  CAPTCHA_CSP,
  SECURITY_HEADERS,
  SESSION_COOKIE,
  SIGNIN_COOKIE,
  isSameOrigin,
  readCookie,
  safeReturnTo,
  setCookie,
  underRateLimit,
  type AppContext,
  type AppEnv,
} from './http';
import {
  DEFAULT_LOCALE,
  LOCALE_COOKIE,
  LOCALE_COOKIE_MAX_AGE,
  currentLocale,
  isLocale,
  localizeHtml,
  pickLocale,
  withLocale,
} from './i18n';
import {
  API_SCOPES,
  credentialFromForm,
  networksFromForm,
  serviceAccounts,
  type Actor,
} from './keys';
import { registerOnboarding } from './onboarding';
import {
  caseExtras,
  invoiceDetail,
  invoiceLinesCsv,
  invoiceList,
  invoicesCsv,
  reportCsv,
  reportPage,
  supportList,
  supportNew,
  answerTimeLine,
  supportThread,
} from './partner-pages';
import { apiDocs } from './api-docs';
import { openapi, toYaml } from './openapi';
import * as pages from './pages';
import * as requestPages from './request-pages';
import { isPreview, withPreviewNote } from './preview';
import { TOKEN_FIELD, captchaSiteKey, verifyCaptcha } from './captcha';
import {
  WebhookError,
  createWebhook,
  deleteWebhook,
  enableWebhook,
  listWebhooks,
  rollSecret,
  sendTest,
  recentDeliveries,
  resendDeliveries,
} from './webhooks';

/** Emanet Kurumsal: the creditors' web app and API (docs/DESIGN.md §5). */

const text = (value: unknown) => (typeof value === 'string' ? value : '');
const list = (value: unknown): string[] =>
  Array.isArray(value)
    ? value.filter((v): v is string => typeof v === 'string')
    : typeof value === 'string'
      ? [value]
      : [];

/** What a person reads for each core error code. */
const ERROR_TEXT: Record<string, string> = {
  too_many_files: 'Attach at most three files.',
  file_too_large: 'A file is larger than 10 MB.',
  file_type: 'Attach photos (JPEG, PNG, WebP, HEIC) or PDF files only.',
  invalid_file: 'A file couldn’t be read. Choose it again.',
  invalid_subject: 'Give your message a title of at least 3 characters.',
  invalid_message: 'Write your message first.',
  invalid_category: 'Choose what your message is about.',
  too_many_open: 'You have five open messages. Wait for an answer or close one first.',
  closed_long: 'This message was closed a while ago. Write a new one.',
  invalid_plate: 'The plate isn’t a Turkish plate (e.g. 34 ABC 123).',
  invalid_vin: 'The chassis number must be 17 letters and digits, without I, O or Q.',
  invalid_vehicle: 'Enter the make and model.',
  invalid_year: 'The year isn’t valid.',
  invalid_icra_file: 'Enter the enforcement office and the file number.',
  invalid_serh_date: 'The seizure order date isn’t valid.',
  invalid_place: 'Each place needs an address, a district and a city.',
  'invalid_place:address': 'Each place needs an address.',
  'invalid_place:city': 'The city must be one of Turkey’s 81 provinces.',
  'invalid_place:district': 'That district isn’t in the chosen province. Pick it from the list.',
  invalid_external_ref: 'Enter your reference.',
  duplicate_case: 'You already have an open case for this vehicle under another reference.',
  case_closed: 'This case is closed.',
  standing_ack_needed:
    'A case without expiry needs your promise to withdraw it within 24 hours when the debt is settled or the order lifted. Tick the box.',
  invalid_standing: 'Choose whether the case expires.',
  vin_mismatch: 'This reference was created with another chassis number.',
  conflict_retry: 'Someone changed this vehicle at the same moment. Send it again.',
  delivery_in_review:
    'This vehicle has been reported as delivered to a custodian car park, and Emanet is checking it. The case can’t be changed or withdrawn until that is decided.',
  no_price_list: 'Your organization has no price list yet. Ask Emanet to set it up.',
  partner_not_active: 'Your organization isn’t active in Emanet.',
  invalid_field: 'A field has a value that isn’t allowed.',
  unknown_field: 'A field isn’t known for your organization.',
};
const errorText = (error: string, detail?: string) => {
  // A text for the error with this detail says it all; otherwise the detail follows.
  const exact = detail ? ERROR_TEXT[`${error}:${detail}`] : undefined;
  if (exact) return exact;
  return `${ERROR_TEXT[error] ?? 'That didn’t work.'}${detail ? ` (${detail})` : ''}`;
};

/** What a page says after cases were confirmed from it. */
function confirmedText(value: string | undefined): string | null {
  const confirmed = Number(value);
  if (!Number.isInteger(confirmed) || confirmed <= 0) return null;
  return confirmed === 1 ? 'Confirmed one case.' : `Confirmed ${String(confirmed)} cases.`;
}

export function createApp(now: () => number) {
  const app = new Hono<AppEnv>();

  // One line per request for Cloudflare's logs: the route's pattern (never the address itself,
  // which carries IDs), the status and how long it took.
  app.use('*', async (c: AppContext, next) => {
    const started = Date.now();
    await next();
    console.log(
      JSON.stringify({
        level: c.res.status >= 500 ? 'error' : 'info',
        event: 'request',
        route: `${c.req.method} ${routePath(c)}`,
        status: c.res.status,
        ms: Date.now() - started,
      }),
    );
  });

  // Anything unexpected: the person gets a page that says so, and the core is told the route and
  // the error's name (for the System page in Emanet Merkez and the alert email). Never the data.
  app.onError(async (error, c) => {
    const route = `${c.req.method} ${routePath(c)}`;
    const name = error instanceof Error ? error.name : 'error';
    console.error(JSON.stringify({ level: 'error', event: 'request.failed', route, error: name }));
    try {
      await core(c.env).reportError(route, name);
    } catch {
      // The core itself may be what failed; the log line above stands.
    }
    return c.html(
      pages.problem(
        { signedIn: false },
        'Something went wrong',
        'That didn’t work, and we’ve been told. Try again in a moment.',
      ),
      500,
    );
  });

  // The API has its own authentication, headers and errors; none of the page middleware.
  app.route('/api/v1', createApi(now) as unknown as Hono<AppEnv>);

  // Language: ?lang= (remembered), then, signed in, the 2earl account's language (shared by every
  // 2earl app, login DESIGN §4.31), then the cookie, then the browser's. Pages are written in
  // English and translated after the route rendered them.
  app.use('*', async (c: AppContext, next) => {
    c.set('now', now());
    const session = await currentSession(
      c.env,
      c.get('now'),
      readCookie(c.req.header('Cookie'), SESSION_COOKIE),
    );
    c.set('session', session);
    const chosen = c.req.query('lang');
    const remembered = readCookie(c.req.header('Cookie'), LOCALE_COOKIE);
    const reading = c.req.method === 'GET' || c.req.method === 'HEAD';
    const account =
      session && reading && !isLocale(chosen)
        ? await readAccountLocale(c.env.AUTH_SERVER, session.uid)
        : null;
    const locale = pickLocale({
      query: chosen,
      account,
      cookie: remembered,
      acceptLanguage: c.req.header('Accept-Language'),
    });
    c.set('locale', locale);
    if (session && isLocale(chosen) && c.req.method === 'GET') {
      c.executionCtx.waitUntil(saveAccountLocale(c.env.AUTH_SERVER, session.uid, chosen));
    }
    await withLocale({ locale, url: new URL(c.req.url) }, () => next());
    const keep = isLocale(chosen) ? chosen : account && account !== remembered ? account : null;
    if (keep && c.req.method === 'GET') {
      setCookie(c, LOCALE_COOKIE, keep, LOCALE_COOKIE_MAX_AGE);
    }
    c.header('Content-Language', locale);
    c.header('Vary', 'Accept-Language, Cookie', { append: true });
    if (locale === DEFAULT_LOCALE) return;
    if (!(c.res.headers.get('Content-Type') ?? '').startsWith('text/html')) return;
    const page = await c.res.text();
    const headers = new Headers(c.res.headers);
    headers.delete('Content-Length');
    c.res = new Response(
      localizeHtml(page, locale).replace('<html lang="en">', `<html lang="${locale}">`),
      {
        status: c.res.status,
        headers,
      },
    );
  });

  app.use('*', async (c: AppContext, next) => {
    // `now` and `session` are set by the language step above.
    if (c.req.method === 'POST' && c.req.path !== '/oauth/backchannel-logout' && !isSameOrigin(c)) {
      return c.html(
        pages.problem(
          { signedIn: false },
          'Not allowed',
          'This form must be sent from Emanet Kurumsal.',
        ),
        403,
      );
    }
    await next();
    c.res = new Response(c.res.body, c.res);
    // A route may tighten the policy (a stored file gets `sandbox` too); it never loosens it.
    const extra = c.res.headers.get('Content-Security-Policy');
    for (const [name, value] of Object.entries(SECURITY_HEADERS)) c.res.headers.set(name, value);
    if (extra === 'sandbox') {
      c.res.headers.set(
        'Content-Security-Policy',
        `${SECURITY_HEADERS['Content-Security-Policy'] ?? ''}; sandbox`,
      );
    } else if (c.req.path === '/request') {
      c.res.headers.set('Content-Security-Policy', CAPTCHA_CSP);
    }
    if (!c.res.headers.has('Cache-Control')) c.res.headers.set('Cache-Control', 'no-store');
  });

  // Preview (emanet-core docs/DESIGN.md §23): every page says Emanet isn't serving yet. Added
  // before the page is translated, so the note is in the reader's language.
  app.use('*', async (c: AppContext, next) => {
    await next();
    if (!(c.res.headers.get('Content-Type') ?? '').startsWith('text/html')) return;
    if (!(await isPreview(c.env))) return;
    const page = await c.res.text();
    const headers = new Headers(c.res.headers);
    headers.delete('Content-Length');
    c.res = new Response(withPreviewNote(page), { status: c.res.status, headers });
  });

  const nav = (c: AppContext): pages.Nav => {
    const org = c.get('org') as AppEnv['Variables']['org'] | undefined;
    return org
      ? {
          signedIn: true,
          org: { id: org.orgId, name: org.name, role: org.role },
          answers: org.answers,
        }
      : { signedIn: c.get('session') !== null };
  };

  // ---- Public ---------------------------------------------------------------------------------

  /** The account's organizations that 2earl has set up as partners. */
  const partnersOf = async (c: AppContext, uid: string) => {
    const memberships = await orgs(c.env).membershipsOf(uid);
    const partners = [];
    for (const m of memberships) {
      const partner = await core(c.env).partner(m.orgId);
      if (partner.ok && partner.value.status !== 'suspended') partners.push(m);
    }
    return partners;
  };
  const isJoining = async (c: AppContext, uid: string) => {
    const joining = await core(c.env).myOnboardings(uid);
    return joining.ok && joining.value.some((o) => o.status !== 'approved');
  };

  app.get('/', async (c) => {
    const session = c.get('session');
    if (!session) return c.html(pages.home());
    const partners = await partnersOf(c, session.uid);
    const only = partners[0];
    if (partners.length === 1 && only) return c.redirect(`/o/${only.orgId}`, 302);
    if (partners.length > 0) return c.html(pages.orgPicker(partners));
    // Someone still joining Emanet continues where they left off.
    if (await isJoining(c, session.uid)) return c.redirect('/onboarding', 302);
    const latest = await core(c.env).myInvitationRequest(session.uid);
    return c.html(
      requestPages.noOrganization(
        latest.ok ? latest.value : null,
        c.req.query('requested') === '1' ? 'Request sent. We emailed you a copy.' : null,
      ),
    );
  });

  /**
   * emanet.dev's one sign-in lands here (emanet.dev/giris → /giris): after signing in, each person
   * goes where their account has a place. 2earl staff to Merkez, a partner's people here, agents
   * to Saha; more than one, they choose; none, they can ask for an invitation or apply as an agent.
   * The other apps sign them in again on their own, silently while login's session lasts.
   */
  app.get('/giris', async (c) => {
    const session = c.get('session');
    if (!session) return c.redirect('/signin?return=%2Fgiris', 302);
    const [granted, partners, joining, agent] = await Promise.all([
      authz(c.env)
        .permissionsOf({ subject: { type: 'user', id: session.uid } })
        .catch(() => ({ permissions: [] as string[] })),
      partnersOf(c, session.uid),
      isJoining(c, session.uid),
      core(c.env).isAgent(session.uid),
    ]);
    const places: pages.Destination[] = [];
    if (granted.permissions.includes('emanet:control.review')) places.push('merkez');
    if (partners.length > 0 || joining) places.push('kurumsal');
    if (agent.ok && agent.value) places.push('saha');
    const only = places[0];
    if (places.length === 1 && only) return c.redirect(pages.destinationHref(only), 302);
    if (places.length > 1) return c.html(pages.whereTo(nav(c), places));
    return c.redirect('/', 302);
  });

  // ---- Asking for an invitation (no organization yet) -----------------------------------------

  const captcha = (c: AppContext) => {
    const siteKey = captchaSiteKey(c.env);
    return siteKey ? { siteKey, locale: currentLocale() } : null;
  };

  /** Where someone who shouldn't see the form goes instead, or null to show it. */
  const requestElsewhere = async (c: AppContext, uid: string): Promise<string | null> => {
    if ((await partnersOf(c, uid)).length > 0) return '/';
    if (await isJoining(c, uid)) return '/onboarding';
    const latest = await core(c.env).myInvitationRequest(uid);
    if (latest.ok && latest.value && latest.value.status !== 'declined') return '/';
    return null;
  };

  /** Not while Emanet is a preview, except while staff test in development mode. */
  const takingRequests = async (c: AppContext): Promise<boolean> => {
    const status = await core(c.env).status();
    return status.ok && (!status.value.preview || status.value.testing);
  };

  app.get('/request', async (c) => {
    const session = c.get('session');
    if (!session) return c.redirect('/signin?return=%2Frequest', 302);
    const elsewhere = await requestElsewhere(c, session.uid);
    if (elsewhere) return c.redirect(elsewhere, 302);
    if (!(await takingRequests(c))) return c.html(requestPages.requestsClosed(nav(c)));
    return c.html(requestPages.requestForm({}, null, captcha(c)));
  });

  app.post('/request', async (c) => {
    const session = c.get('session');
    if (!session) return c.redirect('/signin?return=%2Frequest', 302);
    if (!(await underRateLimit(c, 'request'))) {
      return c.html(
        pages.problem(nav(c), 'Too many attempts', 'Wait a minute and try again.'),
        429,
      );
    }
    const elsewhere = await requestElsewhere(c, session.uid);
    if (elsewhere) return c.redirect(elsewhere, 303);
    if (!(await takingRequests(c))) return c.html(requestPages.requestsClosed(nav(c)), 403);
    const form = await c.req.parseBody();
    const values: Record<string, string> = {};
    for (const key of [
      'company',
      'kind',
      'contactName',
      'contactEmail',
      'phone',
      'jobTitle',
      'volume',
      'message',
    ]) {
      const value = form[key];
      values[key] = typeof value === 'string' ? value : '';
    }
    const again = (error: string, status: 400 | 503 = 400) =>
      c.html(
        requestPages.requestForm(
          values,
          requestPages.REQUEST_ERROR[error] ?? 'The request couldn’t be sent. Try again.',
          captcha(c),
        ),
        status,
      );
    // The challenge first: nothing else is looked at, or sent anywhere, without it.
    const check = await verifyCaptcha(
      c.env,
      form[TOKEN_FIELD],
      c.req.header('CF-Connecting-IP') ?? null,
    );
    if (check === 'unavailable') return again('captcha_unavailable', 503);
    if (check !== 'ok') return again(check === 'missing' ? 'captcha_missing' : 'captcha_failed');
    const email = values.contactEmail?.trim() ?? '';
    // The invitation goes to this address and only an account holding it can take it.
    if (email && !(await provisioning(c.env).hasAddress(session.uid, email))) {
      return again('not_your_address');
    }
    const sent = await core(c.env).requestInvitation(session.uid, {
      company: values.company ?? '',
      kind: values.kind ?? '',
      contactName: values.contactName ?? '',
      contactEmail: email,
      phone: values.phone ?? '',
      jobTitle: values.jobTitle ?? '',
      volume: values.volume ?? '',
      message: values.message ?? '',
      locale: currentLocale(),
    });
    if (!sent.ok) return again(sent.error);
    return c.redirect('/?requested=1', 303);
  });

  app.get('/docs/api', (c) =>
    c.html(apiDocs(nav(c), c.env.SITE_ORIGIN, c.env.AUTHORIZATION_SERVER)),
  );

  // The same reference for machines: import it into Postman, Insomnia or a code generator.
  // Public and readable from other origins, like the page; it describes the API, not anyone's data.
  app.get('/docs/openapi.json', (c) => {
    const response = c.json(openapi(c.env.SITE_ORIGIN, c.env.AUTHORIZATION_SERVER));
    response.headers.set('Cache-Control', 'public, max-age=300');
    response.headers.set('Access-Control-Allow-Origin', '*');
    return response;
  });
  app.get('/docs/openapi.yaml', (c) => {
    const response = c.text(toYaml(openapi(c.env.SITE_ORIGIN, c.env.AUTHORIZATION_SERVER)));
    response.headers.set('Content-Type', 'application/yaml; charset=utf-8');
    response.headers.set('Cache-Control', 'public, max-age=300');
    response.headers.set('Access-Control-Allow-Origin', '*');
    return response;
  });

  app.get('/oauth/client.json', (c) => {
    const response = c.json(clientMetadata(c.env));
    response.headers.set('Cache-Control', 'public, max-age=300');
    return response;
  });

  app.get('/robots.txt', (c) => c.text('User-agent: *\nDisallow: /\n'));

  // ---- Sign-in --------------------------------------------------------------------------------

  app.get('/signin', async (c) => {
    if (!(await underRateLimit(c, 'signin'))) {
      return c.html(
        pages.problem(nav(c), 'Too many attempts', 'Wait a minute and try again.'),
        429,
      );
    }
    const returnTo = safeReturnTo(c.req.query('return'));
    const secondFactor = c.req.query('second_factor') === '1';
    if (c.get('session') && !secondFactor) return c.redirect(returnTo ?? '/', 302);
    const { cookieValue, location } = await startSignIn(c.env, c.get('now'), returnTo, {
      secondFactor,
    });
    setCookie(c, SIGNIN_COOKIE, cookieValue, SIGNIN_TTL_SECONDS);
    return c.redirect(location, 302);
  });

  app.get('/callback', async (c) => {
    setCookie(c, SIGNIN_COOKIE, '', 0);
    if (c.req.query('error')) {
      return c.html(
        pages.problem(nav(c), 'Not signed in', 'Sign-in was cancelled or not allowed.'),
        400,
      );
    }
    try {
      const { uid, aal2At, returnTo, oidcSub, oidcSid } = await finishSignIn(c.env, c.get('now'), {
        cookieValue: readCookie(c.req.header('Cookie'), SIGNIN_COOKIE),
        state: c.req.query('state') ?? null,
        code: c.req.query('code') ?? null,
        iss: c.req.query('iss') ?? null,
      });
      const previous = c.get('session');
      if (previous) await endWebSession(c.env, previous);
      setCookie(
        c,
        SESSION_COOKIE,
        await createWebSession(c.env, c.get('now'), uid, aal2At, oidcSub, oidcSid),
        SESSION_ABSOLUTE_SECONDS,
      );
      return c.redirect(safeReturnTo(returnTo) ?? '/', 302);
    } catch (error) {
      if (!(error instanceof SignInError)) throw error;
      console.error('sign-in failed', error.message);
      return c.html(
        pages.problem(nav(c), 'Not signed in', 'Sign-in didn’t complete. Start again.'),
        400,
      );
    }
  });

  app.post('/oauth/backchannel-logout', async (c) => {
    const body = await c.req.parseBody();
    const token = typeof body.logout_token === 'string' ? body.logout_token : '';
    const claims = token
      ? await verifyLogoutToken(c.env, token, clientId(c.env), c.get('now'))
      : null;
    if (!claims) {
      c.header('Cache-Control', 'no-store');
      return c.json({ error: 'invalid_request' }, 400);
    }
    await endSessionsByOidc(c.env, claims);
    c.header('Cache-Control', 'no-store');
    return c.body(null, 200);
  });

  // Ends this site's session, then login's sign-out screen: only Emanet Kurumsal, every 2earl app in
  // this browser, or everywhere (login DESIGN §4.11). It comes back to the start page.
  app.post('/signout', async (c) => {
    const session = c.get('session');
    if (session) await endWebSession(c.env, session);
    setCookie(c, SESSION_COOKIE, '', 0);
    if (!session) return c.redirect('/', 303);
    return c.redirect(
      loginSignOutUrl(c.env.AUTHORIZATION_SERVER, clientId(c.env), `${c.env.SITE_ORIGIN}/`),
      303,
    );
  });

  // ---- An organization's pages ----------------------------------------------------------------

  const ORG_PERMISSIONS: readonly Permission[] = [
    'emanet:cases.read',
    'emanet:cases.write',
    'emanet:integrations.manage',
  ];

  /**
   * Every /o/:org page: a signed-in member of the login organization, which 2earl has set up as
   * an active partner. Read live on every request, so a removed member or IAM policy change loses
   * access at once.
   */
  const orgGate = async (c: AppContext, next: () => Promise<void>) => {
    const session = c.get('session');
    if (!session) return c.redirect(`/signin?return=${encodeURIComponent(c.req.path)}`, 302);
    const orgId = c.req.param('org') ?? '';
    const az = authz(c.env);
    const context = { aal2At: session.aal2At, ip: c.req.header('CF-Connecting-IP') ?? null };
    const [role, partner, memberships, granted, customer] = await Promise.all([
      orgs(c.env).roleOf(orgId, session.uid),
      core(c.env).partner(orgId),
      orgs(c.env).membershipsOf(session.uid),
      az.checkMany
        ? az
            .checkMany({
              subject: { type: 'user', id: session.uid },
              orgId,
              evaluations: ORG_PERMISSIONS.map((action) => ({ action })),
              context,
            })
            .then((decisions) => ({
              permissions: ORG_PERMISSIONS.filter((_, i) => decisions[i]?.decision === true),
            }))
        : az.permissionsOf({
            subject: { type: 'user', id: session.uid },
            orgId,
            context,
          }),
      az.customer({ orgId }),
    ]);
    if (!role || !partner.ok) {
      return c.html(
        pages.problem(
          { signedIn: true },
          'Not found',
          'This organization doesn’t exist or you aren’t a member.',
        ),
        404,
      );
    }
    if (partner.value.status !== 'active') {
      return c.html(
        pages.problem(
          { signedIn: true },
          'Not active yet',
          'This organization hasn’t been activated in Emanet yet.',
        ),
        403,
      );
    }
    // In login, Emanet is turned on per organization; without it nobody here holds anything.
    if (customer?.status !== 'active') {
      return c.html(
        pages.problem(
          { signedIn: true },
          customer ? 'Emanet is paused for this organization' : 'Emanet isn’t turned on yet',
          customer
            ? 'This organization’s use of Emanet is paused. Write to iletisim@emanet.dev if you think that’s a mistake.'
            : 'This organization is set up, but Emanet isn’t turned on for it yet. It happens once the agreement is in place; write to iletisim@emanet.dev if it takes long.',
        ),
        403,
      );
    }
    const name = memberships.find((m) => m.orgId === orgId)?.name ?? partner.value.legalName;
    const tickets = await core(c.env).myTickets(orgId);
    const answers = tickets.ok ? tickets.value.filter((t) => t.status === 'answered').length : 0;
    c.set('org', {
      orgId,
      name,
      role,
      partner: partner.value,
      permissions: new Set(granted.permissions),
      answers,
    });
    await next();
    return undefined;
  };
  app.use('/o/:org', orgGate);
  app.use('/o/:org/*', orgGate);

  const org = (c: AppContext) => c.get('org');
  /** Whether the person may do this here (login's authorization API, read in orgGate). */
  const may = (c: AppContext, permission: Permission) => org(c).permissions.has(permission);
  const uid = (c: AppContext) => c.get('session')?.uid ?? '';
  const forbidden = (c: AppContext) =>
    c.html(
      pages.problem(nav(c), 'Not allowed', 'Your role in this organization doesn’t allow this.'),
      403,
    );

  app.get('/o/:org', async (c) => {
    const soon = c.get('now') + 3 * 86_400;
    const apiCore = core(c.env);
    const [counts, recent, ending, unpaidInvoices, uninvoiced] = await Promise.all([
      apiCore.counts(org(c).orgId),
      apiCore.listCases(org(c).orgId, { limit: 10 }),
      // Open cases (with agents or waiting for staff) whose confirmation runs out soon.
      apiCore.listCases(org(c).orgId, { expiringBefore: soon, limit: 200 }),
      apiCore.invoices(org(c).orgId, 'unpaid').catch(() => ({ ok: false as const, error: 'err' })),
      apiCore.uninvoiced
        ? apiCore.uninvoiced(org(c).orgId).catch(() => ({ ok: false as const, error: 'err' }))
        : Promise.resolve({ ok: true as const, value: { count: 0, net_kurus: 0, cases: [] } }),
    ]);
    if (!counts.ok || !recent.ok || !ending.ok) throw new Error('core unavailable');
    const expiring = [...ending.value.cases]
      .sort((a, b) => (a.expires_at ?? Infinity) - (b.expires_at ?? Infinity))
      .slice(0, 50);
    let mailProblem: { address: string } | null = null;
    try {
      const found = await apiCore.mailProblem(org(c).orgId);
      if (found.ok) mailProblem = found.value;
    } catch {
      mailProblem = null;
    }
    const openInvoices = unpaidInvoices.ok ? unpaidInvoices.value : [];
    const uninvoicedData = uninvoiced.ok ? uninvoiced.value : { count: 0, net_kurus: 0, cases: [] };
    // Most recent first on the overview.
    return c.html(
      pages.dashboard(
        { ...nav(c), unpaidInvoices: openInvoices.length },
        counts.value,
        [...recent.value.cases].reverse(),
        expiring,
        may(c, 'emanet:cases.write'),
        confirmedText(c.req.query('confirmed')),
        mailProblem,
        {
          openInvoices,
          uninvoicedCount: uninvoicedData.count,
          uninvoicedNetKurus: uninvoicedData.net_kurus,
        },
      ),
    );
  });

  // Several cases confirmed at once, from the overview.
  app.post('/o/:org/cases/confirm', async (c) => {
    if (!may(c, 'emanet:cases.write')) return forbidden(c);
    const form = await c.req.parseBody({ all: true });
    const ids = list(form.case_ids).slice(0, 200);
    if (ids.length === 0) return c.redirect(`/o/${org(c).orgId}`, 303);
    const result = await core(c.env).confirmCases(org(c).orgId, uid(c), ids);
    if (!result.ok)
      return c.html(pages.problem(nav(c), 'Not confirmed', errorText(result.error)), 422);
    // Back to the list the cases were chosen on, if that is where they came from.
    const listPath = `/o/${org(c).orgId}/cases`;
    const back = typeof form.back === 'string' ? form.back : '';
    const to =
      back === listPath ||
      (back.startsWith(`${listPath}?`) && /^[\w=&%.+-]*$/.test(back.slice(listPath.length + 1)))
        ? `${back}${back.includes('?') ? '&' : '?'}confirmed=${String(result.value.confirmed)}`
        : `/o/${org(c).orgId}?confirmed=${String(result.value.confirmed)}`;
    return c.redirect(to, 303);
  });

  /** ?status= as the list and its CSV read it: a status, or expiring (open, ends within 7 days). */
  const caseFilter = (c: AppContext) => {
    const status = c.req.query('status');
    const filter: CaseStatus | 'expiring' | 'standing' | null =
      status === 'expiring' || status === 'standing'
        ? status
        : CASE_STATUSES.includes(status as CaseStatus)
          ? (status as CaseStatus)
          : null;
    const query =
      filter === 'expiring'
        ? { expiringBefore: c.get('now') + 7 * 86_400 }
        : filter === 'standing'
          ? { standing: true }
          : filter
            ? { status: filter }
            : {};
    return { filter, query };
  };

  app.get('/o/:org/cases', async (c) => {
    const { filter, query } = caseFilter(c);
    const cursor = c.req.query('cursor');
    const search = (c.req.query('q') ?? '').trim().slice(0, 60);
    const result = await core(c.env).listCases(org(c).orgId, {
      ...query,
      ...(cursor ? { cursor } : {}),
      ...(search ? { search } : {}),
      newest: true,
      limit: 50,
    });
    if (!result.ok)
      return c.html(pages.problem(nav(c), 'Not found', 'That page doesn’t exist.'), 404);
    return c.html(
      pages.caseList(
        { ...nav(c), search },
        result.value.cases,
        filter,
        result.value.next_cursor,
        search,
        c.get('now'),
        may(c, 'emanet:cases.write'),
        confirmedText(c.req.query('confirmed')),
      ),
    );
  });

  /** The cases list as a file: the same status filter and search, every page of it. */
  app.get('/o/:org/cases.csv', async (c) => {
    const { query } = caseFilter(c);
    const search = (c.req.query('q') ?? '').trim().slice(0, 60);
    const all: CaseView[] = [];
    let cursor: string | null = null;
    // 200 a page, 50 pages: ten thousand cases is more than a spreadsheet is read for.
    for (let page = 0; page < 50; page++) {
      const result = await core(c.env).listCases(org(c).orgId, {
        ...query,
        ...(search ? { search } : {}),
        ...(cursor ? { cursor } : {}),
        newest: true,
        limit: 200,
      });
      if (!result.ok) throw new Error(`core: ${result.error}`);
      all.push(...result.value.cases);
      cursor = result.value.next_cursor;
      if (!cursor) break;
    }
    return new Response(pages.casesCsv(all), {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="emanet-cases.csv"',
        'Cache-Control': 'private, no-store',
      },
    });
  });

  async function schemaOf(c: AppContext) {
    const [caseFields, vehicleFields, placeFields] = await Promise.all([
      core(c.env).schema(org(c).orgId, 'case'),
      core(c.env).schema(org(c).orgId, 'vehicle'),
      core(c.env).schema(org(c).orgId, 'place'),
    ]);
    return {
      case: caseFields.ok ? caseFields.value : [],
      vehicle: vehicleFields.ok ? vehicleFields.value : [],
      place: placeFields.ok ? placeFields.value : [],
    };
  }

  /** Core's list of provinces; null before core has it (the form then asks for text). */
  const provincesOf = async (c: AppContext): Promise<Province[] | null> => {
    try {
      const result = await core(c.env).provinces();
      return result.ok ? result.value : null;
    } catch {
      return null;
    }
  };

  app.get('/o/:org/cases/new', async (c) => {
    if (!may(c, 'emanet:cases.write')) return forbidden(c);
    return c.html(
      pages.caseForm(nav(c), await schemaOf(c), {}, null, c.get('locale'), await provincesOf(c)),
    );
  });

  app.post('/o/:org/cases/new', async (c) => {
    if (!may(c, 'emanet:cases.write')) return forbidden(c);
    const form = await c.req.parseBody();
    const values: Record<string, string> = {};
    for (const [key, value] of Object.entries(form)) values[key] = text(value);
    const fields = await schemaOf(c);
    const attrs = (prefix: 'case' | 'vehicle' | 'place', defs: FieldDefinition[]) => {
      const out: Record<string, unknown> = {};
      for (const field of defs) {
        const raw = values[`${prefix}.${field.key}`] ?? '';
        if (raw.trim() === '') continue;
        const value = typedValue(field, raw);
        if (!value.ok) return { error: field.key };
        out[field.key] = value.value;
      }
      return { value: out };
    };
    const caseAttrs = attrs('case', fields.case);
    const vehicleAttrs = attrs('vehicle', fields.vehicle);
    const placeAttrs = attrs('place', fields.place);
    const bad = [caseAttrs, vehicleAttrs, placeAttrs].find((a) => 'error' in a);
    const provinces = await provincesOf(c);
    const render = (error: string, status: 422 | 409 = 422) =>
      c.html(pages.caseForm(nav(c), fields, values, error, c.get('locale'), provinces), status);
    if (bad && 'error' in bad) return render(errorText('invalid_field', bad.error));
    // No expiry only with the 24-hour withdrawal promise ticked.
    if (values.standing === '1' && values.standing_ack !== '1') {
      return render(errorText('standing_ack_needed'));
    }
    const year = values.year?.trim() ? Number(values.year) : undefined;
    const input: CaseInput = {
      external_ref: values.external_ref ?? '',
      plate: values.plate ?? '',
      make: values.make ?? '',
      model: values.model ?? '',
      icra_office: values.icra_office ?? '',
      icra_file_no: values.icra_file_no ?? '',
      serh_date: parseDate(values.serh_date ?? '') ?? values.serh_date ?? '',
      legal_basis: values.legal_basis === 'haciz' ? 'haciz' : 'rehin',
      standing: values.standing === '1',
      ...(values.vin?.trim() ? { vin: values.vin } : {}),
      ...(year !== undefined ? { year } : {}),
      ...(values.colour?.trim() ? { colour: values.colour } : {}),
      ...('value' in caseAttrs && Object.keys(caseAttrs.value).length
        ? { attributes: caseAttrs.value }
        : {}),
      ...('value' in vehicleAttrs && Object.keys(vehicleAttrs.value).length
        ? { vehicle_attributes: vehicleAttrs.value }
        : {}),
    };
    if (values.address?.trim() || values.district?.trim() || values.city?.trim()) {
      const kind = PLACE_KINDS.includes(values.place_kind as PlaceKind)
        ? (values.place_kind as PlaceKind)
        : 'owner_home';
      input.places = [
        {
          kind,
          address: values.address ?? '',
          district: values.district ?? '',
          city: values.city ?? '',
          ...('value' in placeAttrs && Object.keys(placeAttrs.value).length
            ? { attributes: placeAttrs.value }
            : {}),
        },
      ];
    }
    const result = await core(c.env).upsertCase(org(c).orgId, uid(c), input);
    if (!result.ok)
      return render(
        errorText(result.error, result.detail),
        result.error === 'duplicate_case' ? 409 : 422,
      );
    return c.redirect(`/o/${org(c).orgId}/cases/${result.value.id}?saved=1`, 303);
  });

  // ---- Many cases at once, by their references ----------------------------------------------

  const bulkAction = (value: unknown): 'confirm' | 'withdraw' =>
    value === 'withdraw' ? 'withdraw' : 'confirm';

  app.get('/o/:org/cases/bulk', (c) => {
    if (!may(c, 'emanet:cases.write')) return forbidden(c);
    return c.html(
      pages.bulkCases(nav(c), {
        step: 'form',
        error: null,
        refs: '',
        action: 'confirm',
        reason: '',
      }),
    );
  });

  // The check: which references are this partner's open cases. Nothing changes yet.
  app.post('/o/:org/cases/bulk', async (c) => {
    if (!may(c, 'emanet:cases.write')) return forbidden(c);
    const form = await c.req.parseBody();
    const action = bulkAction(form.action);
    const reason = text(form.reason).slice(0, 200);
    const pasted = text(form.refs).slice(0, 200_000);
    const again = (error: string) =>
      c.html(pages.bulkCases(nav(c), { step: 'form', error, refs: pasted, action, reason }), 422);
    if (action === 'withdraw' && !reason) return again('Give a reason for withdrawing.');
    const file = form.file;
    if (file instanceof File && file.size > MAX_BYTES)
      return again('The file is larger than 2 MB. Split it.');
    const source =
      file instanceof File && file.size > 0 ? `${await file.text()}\n${pasted}` : pasted;
    const { refs, error } = referencesFrom(source);
    if (error) return again(error);
    if (refs.length === 0) return again('Paste at least one reference, or choose a file.');
    const found = await core(c.env).casesByRefs(org(c).orgId, refs);
    if (!found.ok) return again(errorText(found.error));
    const byRef = new Map(found.value.map((x) => [x.external_ref, x]));
    const isOpen = (status: CaseStatus) => status === 'active' || status === 'pending_identity';
    return c.html(
      pages.bulkCases(nav(c), {
        step: 'check',
        action,
        reason,
        open: found.value.filter((x) => isOpen(x.status)),
        closed: found.value.filter((x) => !isOpen(x.status)),
        missing: refs.filter((r) => !byRef.has(r)),
        limit: pages.BULK_WITHDRAW_LIMIT,
      }),
    );
  });

  // Doing it. The core acts only on this partner's open cases, whatever the form says.
  app.post('/o/:org/cases/bulk/apply', async (c) => {
    if (!may(c, 'emanet:cases.write')) return forbidden(c);
    const form = await c.req.parseBody({ all: true });
    const action = bulkAction(form.action);
    const reason = text(form.reason).slice(0, 200);
    const ids = list(form.case_ids).slice(0, 2000);
    const refs = list(form.case_refs);
    const refOf = (i: number) => refs[i] ?? ids[i] ?? '';
    if (ids.length === 0) return c.redirect(`/o/${org(c).orgId}/cases/bulk`, 303);
    const failed: { ref: string; error: string }[] = [];
    let done = 0;
    if (action === 'confirm') {
      for (let i = 0; i < ids.length; i += 1000) {
        const result = await core(c.env).confirmCases(org(c).orgId, uid(c), ids.slice(i, i + 1000));
        if (result.ok) done += result.value.confirmed;
        else
          failed.push({
            ref: `${String(ids.slice(i, i + 1000).length)} cases`,
            error: errorText(result.error),
          });
      }
    } else {
      if (!reason) return c.redirect(`/o/${org(c).orgId}/cases/bulk`, 303);
      const chosen = ids.slice(0, pages.BULK_WITHDRAW_LIMIT);
      // A few at a time: each is its own change in the core, with its own record.
      for (let i = 0; i < chosen.length; i += 10) {
        const results = await Promise.all(
          chosen
            .slice(i, i + 10)
            .map((id) => core(c.env).withdrawCase(org(c).orgId, uid(c), id, reason)),
        );
        results.forEach((result, j) => {
          if (result.ok) done++;
          else failed.push({ ref: refOf(i + j), error: errorText(result.error) });
        });
      }
    }
    return c.html(pages.bulkCases(nav(c), { step: 'done', action, done, failed }));
  });

  app.get('/o/:org/cases/:id', async (c) => {
    const result = await core(c.env).getCase(org(c).orgId, c.req.param('id'));
    if (!result.ok)
      return c.html(pages.problem(nav(c), 'Not found', 'This case doesn’t exist.'), 404);
    const notice =
      c.req.query('saved') === '1'
        ? 'Saved.'
        : c.req.query('withdrawn') === '1'
          ? 'Withdrawn. Agents no longer look for this vehicle.'
          : c.req.query('confirmed') === '1'
            ? 'Confirmed. The case stays searchable for another period.'
            : c.req.query('standing') === '1'
              ? 'This case has no expiry now. Withdraw it as soon as the order no longer stands.'
              : null;
    const fields = await schemaOf(c);
    const labels = Object.fromEntries(
      [...fields.case, ...fields.vehicle].map((f) => [
        f.key,
        c.get('locale') === 'tr' ? f.labelTr : f.labelEn,
      ]),
    );
    const [events, documents] = await Promise.all([
      core(c.env).caseTimeline(org(c).orgId, result.value.id),
      result.value.status === 'delivered'
        ? core(c.env).caseDocuments(org(c).orgId, result.value.id)
        : Promise.resolve({ ok: true as const, value: [] }),
    ]);
    return c.html(
      pages.caseDetail(
        nav(c),
        result.value,
        may(c, 'emanet:cases.write'),
        notice,
        labels,
        caseExtras(
          org(c).orgId,
          result.value.id,
          events.ok ? events.value : [],
          documents.ok ? documents.value : [],
          may(c, 'emanet:cases.write'),
          result.value.external_ref,
        ),
      ),
    );
  });

  // A custody document of a delivered case, streamed from R2; the core records the look.
  app.get('/o/:org/cases/:id/documents/:document', async (c) => {
    const found = await core(c.env).caseDocument(
      org(c).orgId,
      uid(c),
      c.req.param('id'),
      c.req.param('document'),
    );
    if (!found.ok)
      return c.html(pages.problem(nav(c), 'Not found', 'This document doesn’t exist.'), 404);
    const object = await c.env.EVIDENCE.get(found.value.file_ref);
    if (!object)
      return c.html(pages.problem(nav(c), 'Not found', 'This document doesn’t exist.'), 404);
    const type = object.httpMetadata?.contentType ?? '';
    const image = /^image\/(jpeg|png|webp|heic|heif)$/.test(type);
    return new Response(object.body, {
      headers: {
        'Content-Type': image ? type : 'application/octet-stream',
        'Content-Disposition': image
          ? 'inline'
          : `attachment; filename="${c.req.param('document').replace(/[^A-Za-z0-9-]/g, '')}"`,
        'Cache-Control': 'private, no-store',
      },
    });
  });

  /** Parses a lira input such as "12000", "12.000,50", or "12000.50" into kuruş. */
  const parseLiraInput = (raw: string): number | null => {
    const s = raw.trim().replace(/\s+/g, '').replace(/^₺/, '');
    if (!s) return null;
    const normalized =
      s.includes(',') && s.includes('.')
        ? s.replace(/\./g, '').replace(',', '.')
        : s.includes(',')
          ? s.replace(',', '.')
          : s;
    if (!/^\d+(?:\.\d{1,2})?$/.test(normalized)) return null;
    const kurus = Math.round(Number(normalized) * 100);
    return Number.isSafeInteger(kurus) && kurus > 0 ? kurus : null;
  };

  const INVOICE_ERROR: Record<string, string> = {
    nothing_to_invoice: 'There are no delivered vehicles waiting to be invoiced.',
    invalid_invoice_number:
      'Enter a valid e-invoice number (3 to 32 letters, digits, or dashes, e.g. GIB2026000000001).',
    duplicate_invoice_number: 'This e-invoice number is already recorded on another invoice.',
    invoice_already_paid: 'This invoice is already marked Paid.',
    invoice_not_open: 'Only open invoices can be updated.',
    invoice_not_delivered:
      'Payment notices can only be sent for invoices whose vehicles are in custody.',
    invalid_bank_ref: 'Enter the bank payment reference (at least 3 characters).',
    invalid_amount: 'Enter a valid amount in Turkish lira (for example 12000 or 12000,50).',
    invalid_value_date: 'Choose a valid payment date (YYYY-MM-DD).',
    invalid_note: 'Keep the note under 300 characters.',
  };

  app.get('/o/:org/invoices', async (c) => {
    const apiCore = core(c.env);
    const [result, uninvoicedResult] = await Promise.all([
      apiCore.invoices(org(c).orgId),
      apiCore.uninvoiced
        ? apiCore.uninvoiced(org(c).orgId)
        : Promise.resolve({ ok: true as const, value: { count: 0, net_kurus: 0, cases: [] } }),
    ]);
    if (!result.ok) throw new Error(`core: ${result.error}`);
    const uninvoiced = uninvoicedResult.ok ? uninvoicedResult.value : null;
    const statusParam = c.req.query('status') ?? 'all';
    const filter =
      statusParam === 'unpaid' || statusParam === 'notified' || statusParam === 'paid'
        ? statusParam
        : 'all';
    const errCode = c.req.query('error') ?? '';
    return c.html(
      invoiceList(nav(c), result.value, {
        uninvoiced,
        filter,
        canWrite: may(c, 'emanet:cases.write'),
        error: INVOICE_ERROR[errCode] ?? null,
      }),
    );
  });

  app.post('/o/:org/invoices', async (c) => {
    if (!may(c, 'emanet:cases.write')) return c.text('Forbidden', 403);
    const body = await c.req.parseBody();
    const number = typeof body.number === 'string' ? body.number.trim() : '';
    const result = await core(c.env).createInvoice?.(org(c).orgId, `user:${uid(c)}`, {
      ...(number ? { number } : {}),
    });
    if (!result) return c.redirect(`/o/${org(c).orgId}/invoices?error=nothing_to_invoice`, 303);
    if (!result.ok) {
      return c.redirect(
        `/o/${org(c).orgId}/invoices?error=${encodeURIComponent(result.error)}`,
        303,
      );
    }
    return c.redirect(`/o/${org(c).orgId}/invoices/${result.value.id}?done=invoice_created`, 303);
  });

  app.get('/o/:org/invoices/:id', async (c) => {
    const result = await core(c.env).invoice(org(c).orgId, c.req.param('id'));
    if (!result.ok)
      return c.html(pages.problem(nav(c), 'Not found', 'This invoice doesn’t exist.'), 404);
    const doneCode = c.req.query('done') ?? '';
    const errCode = c.req.query('error') ?? '';
    return c.html(
      invoiceDetail(nav(c), result.value, {
        canWrite: may(c, 'emanet:cases.write'),
        now: c.get('now'),
        buyer: org(c).partner.legalName,
        done: doneCode || null,
        error: INVOICE_ERROR[errCode] ?? null,
      }),
    );
  });

  app.post('/o/:org/invoices/:id/number', async (c) => {
    if (!may(c, 'emanet:cases.write')) return c.text('Forbidden', 403);
    const id = c.req.param('id');
    const body = await c.req.parseBody();
    const number = typeof body.number === 'string' ? body.number.trim() : '';
    const result = await core(c.env).setInvoiceNumber?.(org(c).orgId, `user:${uid(c)}`, id, {
      number,
    });
    if (!result) return c.redirect(`/o/${org(c).orgId}/invoices/${id}`, 303);
    if (!result.ok) {
      return c.redirect(
        `/o/${org(c).orgId}/invoices/${id}?error=${encodeURIComponent(result.error)}`,
        303,
      );
    }
    return c.redirect(`/o/${org(c).orgId}/invoices/${id}?done=number_saved`, 303);
  });

  app.post('/o/:org/invoices/:id/payment-notice', async (c) => {
    if (!may(c, 'emanet:cases.write')) return c.text('Forbidden', 403);
    const id = c.req.param('id');
    const body = await c.req.parseBody();
    const bankRef = typeof body.bank_ref === 'string' ? body.bank_ref.trim() : '';
    const amountRaw = typeof body.amount === 'string' ? body.amount.trim() : '';
    const valueDate = typeof body.value_date === 'string' ? body.value_date.trim() : '';
    const note = typeof body.note === 'string' ? body.note.trim() : '';
    let amountKurus: number | null = null;
    if (amountRaw) {
      amountKurus = parseLiraInput(amountRaw);
      if (amountKurus === null) {
        return c.redirect(`/o/${org(c).orgId}/invoices/${id}?error=invalid_amount`, 303);
      }
    }
    const result = await core(c.env).notifyInvoicePayment?.(org(c).orgId, `user:${uid(c)}`, id, {
      bank_ref: bankRef,
      amount_kurus: amountKurus,
      value_date: valueDate || null,
      note: note || null,
    });
    if (!result) return c.redirect(`/o/${org(c).orgId}/invoices/${id}`, 303);
    if (!result.ok) {
      return c.redirect(
        `/o/${org(c).orgId}/invoices/${id}?error=${encodeURIComponent(result.error)}`,
        303,
      );
    }
    return c.redirect(`/o/${org(c).orgId}/invoices/${id}?done=payment_notified`, 303);
  });

  const csvResponse = (body: string, name: string) =>
    new Response(body, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${name}"`,
        'Cache-Control': 'private, no-store',
      },
    });

  app.get('/o/:org/invoices.csv', async (c) => {
    const result = await core(c.env).invoices(org(c).orgId);
    if (!result.ok) throw new Error(`core: ${result.error}`);
    return csvResponse(invoicesCsv(result.value), 'emanet-invoices.csv');
  });

  app.get('/o/:org/invoices/:id/lines.csv', async (c) => {
    const result = await core(c.env).invoice(org(c).orgId, c.req.param('id'));
    if (!result.ok) {
      return c.html(pages.problem(nav(c), 'Not found', 'This invoice doesn’t exist.'), 404);
    }
    return csvResponse(invoiceLinesCsv(result.value), 'emanet-invoice-vehicles.csv');
  });

  // ---- Support ----------------------------------------------------------------------------------

  /** Whoever may change cases may write to 2earl; auditors read. */
  const canAsk = (c: AppContext) => may(c, 'emanet:cases.write');
  const SUPPORT_DONE: Record<string, string> = {
    ticket_sent: 'Sent. We answer here and email you when we do.',
    ticket_replied: 'Sent.',
    ticket_closed: 'Closed.',
    ticket_rated: 'Thank you. It helps us answer better.',
  };
  const supportDone = (c: AppContext) => SUPPORT_DONE[c.req.query('done') ?? ''] ?? null;

  app.get('/o/:org/support', async (c) => {
    const result = await core(c.env).myTickets(org(c).orgId);
    if (!result.ok) throw new Error(`core: ${result.error}`);
    return c.html(supportList(nav(c), result.value, canAsk(c), supportDone(c)));
  });

  /** The answer-time line; empty before core has it, or if it fails. */
  const answerTime = async (c: AppContext) => {
    try {
      const result = await core(c.env).supportAnswerTime();
      return result.ok ? answerTimeLine(result.value.p75, result.value.days) : '';
    } catch {
      return '';
    }
  };

  app.get('/o/:org/support/new', async (c) => {
    if (!canAsk(c)) return forbidden(c);
    // `about` is what the question is about (an invoice number, a case): it starts the subject.
    const about = (c.req.query('about') ?? '').trim().slice(0, 80);
    return c.html(
      supportNew(
        nav(c),
        { category: c.req.query('category') ?? 'other', subject: about },
        null,
        await answerTime(c),
      ),
    );
  });

  /** A support form: its text fields, and the files chosen in it (several under `files`). */
  const supportForm = async (c: AppContext) => {
    const form = await c.req.parseBody({ all: true });
    const values: Record<string, string> = {};
    for (const [key, value] of Object.entries(form)) {
      const first: unknown = Array.isArray(value) ? value[0] : value;
      if (typeof first === 'string') values[key] = first.trim();
    }
    const raw: unknown = form.files;
    const files: unknown[] = Array.isArray(raw) ? raw : raw === undefined ? [] : [raw];
    return { values, files };
  };

  app.get('/o/:org/support/:id/files/:file', async (c) => {
    const found = await core(c.env).ticketAttachment(
      org(c).orgId,
      c.req.param('id'),
      c.req.param('file'),
    );
    const notFound = () =>
      c.html(pages.problem(nav(c), 'Not found', 'This file doesn’t exist.'), 404);
    if (!found.ok) return notFound();
    return (await attachmentResponse(c.env.EVIDENCE, found.value)) ?? notFound();
  });

  app.post('/o/:org/support/new', async (c) => {
    if (!canAsk(c)) return forbidden(c);
    const { values, files } = await supportForm(c);
    const stored = await storeAttachments(c.env.EVIDENCE, files, `partner:${org(c).orgId}`);
    if (!stored.ok)
      return c.html(supportNew(nav(c), values, errorText(stored.error), await answerTime(c)), 422);
    const result = await core(c.env).openTicket(org(c).orgId, uid(c), {
      subject: values.subject ?? '',
      category: values.category ?? '',
      message: values.message ?? '',
      ...(stored.value.length ? { attachments: stored.value } : {}),
    });
    if (!result.ok) {
      await dropAttachments(c.env.EVIDENCE, stored.value);
      return c.html(supportNew(nav(c), values, errorText(result.error), await answerTime(c)), 422);
    }
    return c.redirect(`/o/${org(c).orgId}/support/${result.value.id}?done=ticket_sent`, 303);
  });

  const showTicket = async (c: AppContext, error: string | null, status: 200 | 422 = 200) => {
    const found = await core(c.env).myTicket(org(c).orgId, c.req.param('id') ?? '');
    if (!found.ok) {
      return c.html(pages.problem(nav(c), 'Not found', 'This message doesn’t exist.'), 404);
    }
    return c.html(supportThread(nav(c), found.value, canAsk(c), error, supportDone(c)), status);
  };

  app.get('/o/:org/support/:id', (c) => showTicket(c, null));

  app.post('/o/:org/support/:id/reply', async (c) => {
    if (!canAsk(c)) return forbidden(c);
    const { values, files } = await supportForm(c);
    const stored = await storeAttachments(c.env.EVIDENCE, files, `partner:${org(c).orgId}`);
    if (!stored.ok) return showTicket(c, errorText(stored.error), 422);
    const result = await core(c.env).replyTicket(
      org(c).orgId,
      uid(c),
      c.req.param('id'),
      values.message ?? '',
      stored.value,
    );
    if (!result.ok) {
      await dropAttachments(c.env.EVIDENCE, stored.value);
      return result.error === 'not_found'
        ? c.html(pages.problem(nav(c), 'Not found', 'This message doesn’t exist.'), 404)
        : showTicket(c, errorText(result.error), 422);
    }
    return c.redirect(`/o/${org(c).orgId}/support/${c.req.param('id')}?done=ticket_replied`, 303);
  });

  app.post('/o/:org/support/:id/close', async (c) => {
    if (!canAsk(c)) return forbidden(c);
    const result = await core(c.env).closeTicket(org(c).orgId, uid(c), c.req.param('id'));
    if (!result.ok) {
      return c.html(pages.problem(nav(c), 'Not found', 'This message doesn’t exist.'), 404);
    }
    return c.redirect(`/o/${org(c).orgId}/support?done=ticket_closed`, 303);
  });

  app.post('/o/:org/support/:id/rate', async (c) => {
    if (!canAsk(c)) return forbidden(c);
    const id = c.req.param('id');
    const form = await c.req.parseBody();
    try {
      const result = await core(c.env).rateTicket(org(c).orgId, uid(c), id, form.helped === '1');
      if (!result.ok) {
        return c.html(pages.problem(nav(c), 'Not found', 'This message doesn’t exist.'), 404);
      }
    } catch {
      // Before core can take a mark: the page simply stays as it was.
      return c.redirect(`/o/${org(c).orgId}/support/${id}`, 303);
    }
    return c.redirect(`/o/${org(c).orgId}/support/${id}?done=ticket_rated`, 303);
  });

  app.get('/o/:org/reports', async (c) => {
    const result = await core(c.env).report(org(c).orgId);
    if (!result.ok) throw new Error(`core: ${result.error}`);
    return c.html(reportPage(nav(c), result.value));
  });

  app.get('/o/:org/reports.csv', async (c) => {
    const result = await core(c.env).report(org(c).orgId);
    if (!result.ok) throw new Error(`core: ${result.error}`);
    return new Response(reportCsv(result.value), {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="emanet-report.csv"',
      },
    });
  });

  app.post('/o/:org/cases/:id/withdraw', async (c) => {
    if (!may(c, 'emanet:cases.write')) return forbidden(c);
    const form = await c.req.parseBody();
    const result = await core(c.env).withdrawCase(
      org(c).orgId,
      uid(c),
      c.req.param('id'),
      text(form.reason),
    );
    if (!result.ok)
      return c.html(pages.problem(nav(c), 'Not withdrawn', errorText(result.error)), 422);
    return c.redirect(`/o/${org(c).orgId}/cases/${c.req.param('id')}?withdrawn=1`, 303);
  });

  // No expiry, or back to a normal period. Turning it on takes the 24-hour withdrawal promise.
  app.post('/o/:org/cases/:id/standing', async (c) => {
    if (!may(c, 'emanet:cases.write')) return forbidden(c);
    const form = await c.req.parseBody();
    const standing = text(form.standing) === '1';
    if (standing && text(form.standing_ack) !== '1') {
      return c.html(pages.problem(nav(c), 'Not changed', errorText('standing_ack_needed')), 422);
    }
    const result = await core(c.env).setCaseStanding(
      org(c).orgId,
      uid(c),
      c.req.param('id'),
      standing,
    );
    if (!result.ok)
      return c.html(pages.problem(nav(c), 'Not changed', errorText(result.error)), 422);
    return c.redirect(
      `/o/${org(c).orgId}/cases/${c.req.param('id')}?${standing ? 'standing=1' : 'confirmed=1'}`,
      303,
    );
  });

  app.post('/o/:org/cases/:id/confirm', async (c) => {
    if (!may(c, 'emanet:cases.write')) return forbidden(c);
    await core(c.env).confirmCases(org(c).orgId, uid(c), [c.req.param('id')]);
    return c.redirect(`/o/${org(c).orgId}/cases/${c.req.param('id')}?confirmed=1`, 303);
  });

  // ---- CSV upload -----------------------------------------------------------------------------

  app.get('/o/:org/upload', (c) => {
    if (!may(c, 'emanet:cases.write')) return forbidden(c);
    return c.html(pages.upload(nav(c), null, null, null));
  });

  app.get('/o/:org/upload/template.csv', async (c) => {
    const body = templateCsv(await schemaOf(c));
    return c.body(body, 200, {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="emanet-template.csv"',
    });
  });

  app.post('/o/:org/upload', async (c) => {
    if (!may(c, 'emanet:cases.write')) return forbidden(c);
    const form = await c.req.parseBody();
    const file = form.file;
    if (!(file instanceof File) || file.size === 0) {
      return c.html(pages.upload(nav(c), null, null, 'Choose a CSV file.'), 422);
    }
    if (file.size > MAX_BYTES) {
      return c.html(
        pages.upload(nav(c), null, null, 'The file is larger than 2 MB. Split it.'),
        422,
      );
    }
    const parsed = parseCases(await file.text(), await schemaOf(c));
    if (parsed.errors.length > 0) {
      return c.html(
        pages.upload(nav(c), { uploadId: '', count: 0, errors: parsed.errors }, null, null),
        422,
      );
    }
    const uploadId = crypto.randomUUID();
    const at = c.get('now');
    // Expired uploads are deleted (and recorded) by the cron.
    await c.env.DB.prepare(
      'INSERT INTO uploads (id, org_id, uid, cases, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?)',
    )
      .bind(uploadId, org(c).orgId, uid(c), JSON.stringify(parsed.cases), at, at + 3600)
      .run();
    return c.html(
      pages.upload(nav(c), { uploadId, count: parsed.cases.length, errors: [] }, null, null),
    );
  });

  app.post('/o/:org/upload/:id', async (c) => {
    if (!may(c, 'emanet:cases.write')) return forbidden(c);
    // Used once: a second click can't import twice.
    const row = await c.env.DB.prepare(
      'DELETE FROM uploads WHERE id = ? AND org_id = ? AND uid = ? AND expires_at > ? RETURNING cases',
    )
      .bind(c.req.param('id'), org(c).orgId, uid(c), c.get('now'))
      .first<{ cases: string }>();
    if (!row)
      return c.html(
        pages.upload(nav(c), null, null, 'This upload expired. Check the file again.'),
        410,
      );
    const cases = JSON.parse(row.cases) as CaseInput[];
    let okCount = 0;
    const failed: { ref: string; error: string }[] = [];
    for (const input of cases) {
      const result = await core(c.env).upsertCase(org(c).orgId, uid(c), input);
      if (result.ok) okCount++;
      else
        failed.push({
          ref: input.external_ref,
          error: result.detail ? `${result.error}: ${result.detail}` : result.error,
        });
    }
    return c.html(pages.upload(nav(c), null, { ok: okCount, failed }, null));
  });

  // ---- API keys and webhooks (owners and admins, with a fresh second factor) --------------------

  const integrations = (c: AppContext) => may(c, 'emanet:integrations.manage');
  /**
   * Keys and webhooks act for the whole organization, so who made, revoked or deleted one goes to
   * the core's audit log. The change itself never waits on, or fails with, the record.
   */
  const recordIntegration = async (
    c: AppContext,
    action: Parameters<ReturnType<typeof core>['recordIntegration']>[2],
    what: string,
  ) => {
    try {
      await core(c.env).recordIntegration(org(c).orgId, uid(c), action, what);
    } catch (error) {
      console.error('audit record failed', error instanceof Error ? error.name : 'error');
    }
  };
  const fresh = (c: AppContext) => {
    const session = c.get('session');
    return session !== null && hasFreshSecondFactor(session, c.get('now'));
  };

  /** The person acting, for login: who, and when they last confirmed a second factor. */
  const actor = (c: AppContext): Actor => ({
    userId: uid(c),
    aal2At: c.get('session')?.aal2At ?? null,
  });
  /** The keys page, with what just happened. */
  const keysView = async (c: AppContext, outcome: pages.KeysOutcome | null, status = 200) => {
    const listed = await serviceAccounts(c.env).list({ orgId: org(c).orgId, actor: actor(c) });
    return c.html(
      pages.keysPage(nav(c), {
        keys: listed.ok ? listed.accounts : null,
        refusal: listed.ok ? null : listed.reason,
        fresh: fresh(c),
        tokenEndpoint: `${c.env.AUTHORIZATION_SERVER}/oauth/token`,
        resource: c.env.SITE_ORIGIN,
        outcome,
      }),
      status as 200,
    );
  };
  /** A change login refused: the page again, with why. */
  const refusedKeys = (c: AppContext, reason: string) =>
    keysView(c, { error: reason }, reason === 'login_unavailable' ? 503 : 422);

  app.get('/o/:org/keys', async (c) => {
    if (!integrations(c)) return forbidden(c);
    return keysView(c, null);
  });

  app.post('/o/:org/keys', async (c) => {
    if (!integrations(c)) return forbidden(c);
    if (!fresh(c)) return c.redirect(`/o/${org(c).orgId}/keys`, 303);
    const form = await c.req.parseBody({ all: true });
    const credential = credentialFromForm(form);
    if (!credential) return refusedKeys(c, 'invalid_credential');
    const scopes = API_SCOPES.filter((s) => list(form.scopes).includes(s));
    const created = await serviceAccounts(c.env).create({
      orgId: org(c).orgId,
      actor: actor(c),
      name: text(form.name).slice(0, 60),
      scopes,
      credential,
      networks: networksFromForm(form.networks),
    });
    if (!created.ok) return refusedKeys(c, created.reason);
    await recordIntegration(c, 'key_created', created.account.id);
    return keysView(c, {
      created: { clientId: created.account.clientId, secret: created.secret },
    });
  });

  app.post('/o/:org/keys/:id/credentials', async (c) => {
    if (!integrations(c)) return forbidden(c);
    if (!fresh(c)) return c.redirect(`/o/${org(c).orgId}/keys`, 303);
    const credential = credentialFromForm(await c.req.parseBody({ all: true }));
    if (!credential) return refusedKeys(c, 'invalid_credential');
    const added = await serviceAccounts(c.env).addCredential({
      orgId: org(c).orgId,
      actor: actor(c),
      accountId: c.req.param('id'),
      credential,
    });
    if (!added.ok) return refusedKeys(c, added.reason);
    await recordIntegration(c, 'key_changed', added.account.id);
    return keysView(c, {
      added: { clientId: added.account.clientId, secret: added.secret },
    });
  });

  app.post('/o/:org/keys/:id/credentials/:cred/remove', async (c) => {
    if (!integrations(c)) return forbidden(c);
    if (!fresh(c)) return c.redirect(`/o/${org(c).orgId}/keys`, 303);
    const removed = await serviceAccounts(c.env).removeCredential({
      orgId: org(c).orgId,
      actor: actor(c),
      accountId: c.req.param('id'),
      credentialId: c.req.param('cred'),
    });
    if (!removed.ok) return refusedKeys(c, removed.reason);
    await recordIntegration(c, 'key_changed', c.req.param('id'));
    return c.redirect(`/o/${org(c).orgId}/keys`, 303);
  });

  app.post('/o/:org/keys/:id/:action{disable|enable}', async (c) => {
    if (!integrations(c)) return forbidden(c);
    if (!fresh(c)) return c.redirect(`/o/${org(c).orgId}/keys`, 303);
    const updated = await serviceAccounts(c.env).update({
      orgId: org(c).orgId,
      actor: actor(c),
      accountId: c.req.param('id'),
      status: c.req.param('action') === 'disable' ? 'disabled' : 'active',
    });
    if (!updated.ok) return refusedKeys(c, updated.reason);
    await recordIntegration(c, 'key_changed', c.req.param('id'));
    return c.redirect(`/o/${org(c).orgId}/keys`, 303);
  });

  app.post('/o/:org/keys/:id/delete', async (c) => {
    if (!integrations(c)) return forbidden(c);
    if (!fresh(c)) return c.redirect(`/o/${org(c).orgId}/keys`, 303);
    const removed = await serviceAccounts(c.env).remove({
      orgId: org(c).orgId,
      actor: actor(c),
      accountId: c.req.param('id'),
    });
    if (!removed.ok) return refusedKeys(c, removed.reason);
    await recordIntegration(c, 'key_revoked', c.req.param('id'));
    return c.redirect(`/o/${org(c).orgId}/keys`, 303);
  });

  app.get('/o/:org/webhooks', async (c) => {
    if (!integrations(c)) return forbidden(c);
    const [hooks, deliveries] = await Promise.all([
      listWebhooks(c.env, org(c).orgId),
      recentDeliveries(c.env, org(c).orgId),
    ]);
    return c.html(
      pages.webhooksPage(nav(c), hooks, deliveries, null, null, fresh(c), c.get('now')),
    );
  });

  const showWebhooks = async (
    c: AppContext,
    outcome: Parameters<typeof pages.webhooksPage>[3],
    status: 200 | 404 = 200,
  ) => {
    const [hooks, deliveries] = await Promise.all([
      listWebhooks(c.env, org(c).orgId),
      recentDeliveries(c.env, org(c).orgId),
    ]);
    return c.html(
      pages.webhooksPage(nav(c), hooks, deliveries, outcome, null, fresh(c), c.get('now')),
      status,
    );
  };

  /** A new signing secret, shown once; the old one keeps signing for a day. */
  app.post('/o/:org/webhooks/:id/secret', async (c) => {
    if (!integrations(c)) return forbidden(c);
    if (!fresh(c)) return c.redirect(`/o/${org(c).orgId}/webhooks`, 303);
    const secret = await rollSecret(c.env, org(c).orgId, c.req.param('id'), c.get('now'));
    if (!secret) return showWebhooks(c, null, 404);
    await recordIntegration(c, 'webhook_secret_rolled', c.req.param('id'));
    return showWebhooks(c, { secret, rolled: true });
  });

  /** Deliveries sent again: one from the log, or every one a webhook gave up. */
  const resend = async (c: AppContext, target: { delivery: string } | { webhook: string }) => {
    if (!integrations(c)) return forbidden(c);
    const result = await resendDeliveries(c.env, org(c).orgId, target, c.get('now'));
    if (!result) return showWebhooks(c, null, 404);
    if (result.count > 0) {
      await recordIntegration(
        c,
        'webhook_resent',
        `${'delivery' in target ? target.delivery : target.webhook}: ${String(result.count)}`,
      );
    }
    return showWebhooks(c, { resent: result });
  };
  app.post('/o/:org/webhooks/deliveries/:id/resend', (c) =>
    resend(c, { delivery: c.req.param('id') }),
  );
  app.post('/o/:org/webhooks/:id/resend', (c) => resend(c, { webhook: c.req.param('id') }));

  /** One signed `webhook.test` event, sent now, to check the address and the signature check. */
  app.post('/o/:org/webhooks/:id/test', async (c) => {
    if (!integrations(c)) return forbidden(c);
    const result = await sendTest(c.env, org(c).orgId, c.req.param('id'), c.get('now'));
    if (!result) return showWebhooks(c, null, 404);
    return showWebhooks(c, { test: result });
  });

  app.post('/o/:org/webhooks', async (c) => {
    if (!integrations(c)) return forbidden(c);
    if (!fresh(c)) return c.redirect(`/o/${org(c).orgId}/webhooks`, 303);
    const form = await c.req.parseBody({ all: true });
    let created: { id: string; secret: string } | null = null;
    let error: string | null = null;
    try {
      created = await createWebhook(
        c.env,
        { orgId: org(c).orgId, url: text(form.url), events: list(form.events), uid: uid(c) },
        c.get('now'),
      );
    } catch (e) {
      if (!(e instanceof WebhookError)) throw e;
      error = e.message;
    }
    if (created) await recordIntegration(c, 'webhook_created', created.id);
    const [hooks, deliveries] = await Promise.all([
      listWebhooks(c.env, org(c).orgId),
      recentDeliveries(c.env, org(c).orgId),
    ]);
    return c.html(
      pages.webhooksPage(
        nav(c),
        hooks,
        deliveries,
        created ? { secret: created.secret } : null,
        error,
        true,
        c.get('now'),
      ),
      error ? 422 : 200,
    );
  });

  app.post('/o/:org/webhooks/:id/delete', async (c) => {
    if (!integrations(c)) return forbidden(c);
    if (await deleteWebhook(c.env, org(c).orgId, c.req.param('id'))) {
      await recordIntegration(c, 'webhook_deleted', c.req.param('id'));
    }
    return c.redirect(`/o/${org(c).orgId}/webhooks`, 303);
  });

  app.post('/o/:org/webhooks/:id/enable', async (c) => {
    if (!integrations(c)) return forbidden(c);
    // Switching on makes this person answer for where the data goes: a recent second factor,
    // as when adding a webhook.
    if (!fresh(c)) return c.redirect(`/o/${org(c).orgId}/webhooks`, 303);
    if (await enableWebhook(c.env, org(c).orgId, c.req.param('id'), uid(c))) {
      await recordIntegration(c, 'webhook_enabled', c.req.param('id'));
    }
    return c.redirect(`/o/${org(c).orgId}/webhooks`, 303);
  });

  registerOnboarding(app, nav);

  // Static files (styles, icon); anything else is not found.
  app.get('*', async (c) => {
    const asset = await c.env.ASSETS.fetch(c.req.raw);
    if (asset.status !== 404) return asset;
    return c.html(pages.problem(nav(c), 'Not found', 'This page doesn’t exist.'), 404);
  });

  return app;
}
