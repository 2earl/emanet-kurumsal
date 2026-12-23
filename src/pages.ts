import type {
  CaseStatus,
  CaseView,
  FieldDefinition,
  OrgRole,
  PartnerInvoice,
  Province,
} from './core';
import { picker } from './picker';
import { MAX_BYTES } from './csv';
import { PLACE_KINDS } from './core';
import { card, facts, pageHead, split, stat, stats, tabs, wrapTables } from './dash';
import { icon, scene, type IconName } from './icons';
import { currentLocale, languageSwitcher } from './i18n';
import { dateText, dateTimeText, isoTurkey } from './dates';
import { API_SCOPES, FEDERATION_PRESETS, READ_SCOPES, type Credential, type Key } from './keys';
import { EVENT_TYPES, type Delivery, type Webhook } from './webhooks';

/**
 * Server-rendered pages. Every dynamic value goes through `esc`, and data (plates, addresses,
 * names) is marked translate="no" so the language engine leaves it alone. No scripts (CSP).
 */

export function esc(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Text written in both languages where it is used; whatever shows it marks it translate="no". */
export const L = (en: string, tr: string) => (currentLocale() === 'tr' ? tr : en);

export const data = (value: string) => `<span translate="no">${esc(value)}</span>`;

/** One-click copy button (handled by public/app.js; hidden when printing). */
export const copyBtn = (value: string) =>
  `<button type="button" class="secondary copy-btn noprint" data-copy="${esc(value)}">Copy</button>`;

export const MARK =
  '<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">' +
  '<path fill="#F15A24" d="M0 0 50 50V100L0 50Z"/>' +
  '<path fill="#F7931E" d="M100 0 50 50V100L100 50Z"/>' +
  '<path fill="#ED1C24" d="M0 50 50 100H15A15 15 0 0 1 0 85Z"/>' +
  '<path fill="#FBB03B" d="M100 50V85A15 15 0 0 1 85 100H50Z"/>' +
  // Emanet: the 2earl hands holding something entrusted to them.
  '<path fill="#ED1C24" d="M50 7 66 23 50 39 34 23Z"/>' +
  '</svg>';

export interface Nav {
  signedIn: boolean;
  org?: { id: string; name: string; role: OrgRole };
  /** Support messages 2earl answered; announced on every page except the support pages. */
  answers?: number;
  /** Open unpaid invoices for the organization, shown as a badge on Invoices in the sidebar. */
  unpaidInvoices?: number;
  /** Current case search query, kept in sync with the topbar search field. */
  search?: string;
  current?:
    'dashboard' | 'cases' | 'new' | 'upload' | 'invoices' | 'reports' | 'integrations' | 'support';
}

/** 34ABC123 as it is read: 34 ABC 123. */
export function plateText(value: string): string {
  const m = /^(\d{2})([A-Z]{1,3})(\d{2,4})$/.exec(value);
  return m ? `${m[1] ?? ''} ${m[2] ?? ''} ${m[3] ?? ''}` : value;
}

export function plate(value: string, size: '' | 'large' = ''): string {
  const text = plateText(value);
  return `<span class="plate${size ? ` ${size}` : ''}" translate="no"><span>${esc(text)}</span></span>`;
}

const STATUS_LABEL: Record<CaseStatus, string> = {
  active: 'Searching',
  pending_identity: 'Waiting for review',
  delivered: 'In custody',
  withdrawn: 'Withdrawn',
  expired: 'Expired',
};

const STATUS_ICON: Record<CaseStatus, IconName> = {
  active: 'search',
  pending_identity: 'clock',
  delivered: 'check',
  withdrawn: 'undo',
  expired: 'alert',
};

export const status = (value: CaseStatus) =>
  `<span class="status ${value}">${STATUS_LABEL[value]}</span>`;

/** Turkish lira in the page's language: ₺10,000.00 in English, ₺10.000,00 in Turkish. */
export const lira = (kurus: number) =>
  `<span translate="no">₺${(kurus / 100).toLocaleString(currentLocale() === 'tr' ? 'tr-TR' : 'en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>`;

/** A date, and a date with its time, in Turkey's time and the page's language (src/dates.ts). */
export const day = (unix: number | null) =>
  unix === null
    ? '—'
    : `<time translate="no" datetime="${isoTurkey(unix)}">${dateText(unix)}</time>`;

export const moment = (unix: number) =>
  `<time translate="no" datetime="${isoTurkey(unix)}">${dateTimeText(unix)}</time>`;

const ROLE_NAME: Record<OrgRole, string> = {
  owner: 'Owner',
  admin: 'Admin',
  member: 'Member',
  auditor: 'Auditor',
};

/** Where the organization's people, roles and sign-in rules are managed (2earl/login). */
export const LOGIN_ORIGIN = 'https://login.2earl.com';
export const MERKEZ_ORIGIN = 'https://merkez.emanet.dev';
export const SAHA_ORIGIN = 'https://saha.emanet.dev';

/** Where one sign-in can take a person: the apps their account has a place in. */
export type Destination = 'kurumsal' | 'merkez' | 'saha';

const DESTINATION: Record<
  Destination,
  { title: string; text: string; href: string; glyph: IconName }
> = {
  kurumsal: {
    title: 'Emanet Kurumsal',
    text: 'Your organization’s vehicles, invoices and integrations.',
    href: '/',
    glyph: 'partners',
  },
  merkez: {
    title: 'Emanet Merkez',
    text: 'Emanet staff: reviews, partners, agents and payments.',
    href: `${MERKEZ_ORIGIN}/`,
    glyph: 'settings',
  },
  saha: {
    title: 'Emanet Saha',
    text: 'Field work: vehicles to look for, your work and your earnings.',
    href: `${SAHA_ORIGIN}/`,
    glyph: 'car',
  },
};

export const destinationHref = (d: Destination) => DESTINATION[d].href;

/** One sign-in, more than one place to go: the person picks. */
export function whereTo(nav: Nav, places: Destination[]): string {
  return layout(
    'Where to?',
    nav,
    `${pageHead({ title: 'Where to?', lede: 'Your account works in more than one Emanet app. Choose one; you can switch any time from emanet.dev.' })}
     <ul class="rows destinations">${places
       .map((d) => {
         const p = DESTINATION[d];
         return `<li><a class="row-link" href="${p.href}"><span class="row-icon">${icon(p.glyph)}</span><span class="row-text"><strong>${p.title}</strong><span>${p.text}</span></span><span class="row-end">${icon('arrow')}</span></a></li>`;
       })
       .join('')}</ul>`,
  );
}

const SECTION_NAME: Record<NonNullable<Nav['current']>, string> = {
  dashboard: 'Overview',
  cases: 'Cases',
  new: 'Add a vehicle',
  upload: 'Upload CSV',
  invoices: 'Invoices',
  reports: 'Reports',
  integrations: 'Integrations',
  support: 'Support',
};

/**
 * Every page (2earl dashboard layout): the organization and its sections in a rail on the left (a
 * menu on a phone), a top bar with where you are, the case search and the one quick action.
 * `sheet`, on the invoice page, is the document that prints in place of the page.
 */
export function layout(title: string, nav: Nav, body: string, sheet = ''): string {
  const org = nav.org;
  const writer = org ? org.role !== 'auditor' : false;
  const link = (key: NonNullable<Nav['current']>, href: string, glyph: IconName, extra = '') =>
    `<a href="${href}"${nav.current === key ? ' aria-current="page"' : ''}>${icon(glyph)}<span>${SECTION_NAME[key]}</span>${extra}</a>`;
  const group = (label: string) => `<span class="group">${label}</span>`;
  const orgNav = org
    ? `<a class="org" href="/" title="Switch organization"><span>Organization</span><strong translate="no">${esc(org.name)}</strong></a>
      <nav aria-label="Sections">
        ${group('Cases')}
        ${link('dashboard', `/o/${org.id}`, 'home')}
        ${link('cases', `/o/${org.id}/cases`, 'folder')}
        ${writer ? link('new', `/o/${org.id}/cases/new`, 'plus') : ''}
        ${writer ? link('upload', `/o/${org.id}/upload`, 'upload') : ''}
        ${group('Money')}
        ${link('invoices', `/o/${org.id}/invoices`, 'invoice', nav.unpaidInvoices ? ` <span class="count" translate="no">${String(nav.unpaidInvoices)}</span>` : '')}
        ${link('reports', `/o/${org.id}/reports`, 'chart')}
        ${group('Help')}
        ${link('support', `/o/${org.id}/support`, 'mail', nav.answers ? ` <span class="count" translate="no">${String(nav.answers)}</span>` : '')}
        ${org.role === 'owner' || org.role === 'admin' ? link('integrations', `/o/${org.id}/keys`, 'plug') : ''}
        <a href="/docs/api">${icon('code')}<span>API documentation</span></a>
        ${group('Organization')}
        <a href="${LOGIN_ORIGIN}/orgs/${esc(org.id)}#members-heading" target="_blank" rel="noopener" title="Opens your account settings in a new tab">${icon('agents')}<span>${org.role === 'owner' || org.role === 'admin' ? 'Team and roles' : 'Team'}</span>${icon('external')}</a>
      </nav>`
    : '';
  const account = nav.signedIn
    ? `<div class="account">${org ? `<span><span class="who-name" translate="no">${esc(org.name)}</span><span class="who-role">${ROLE_NAME[org.role]}</span></span>` : ''}
        <form method="post" action="/signout"><button class="link" type="submit">Sign out</button></form></div>`
    : // Signed out: one way to sign in per page. A page that offers it itself (the start page)
      // gets no second button in the rail; any other page keeps the rail's.
      body.includes('href="/signin"')
      ? ''
      : `<div class="account"><a class="button" href="/signin">Sign in</a></div>`;
  const topbar = org
    ? `<div class="topbar"><p class="where">${nav.current ? `<strong>${SECTION_NAME[nav.current]}</strong>` : ''}</p>
        <div class="tools">
          <form class="search" method="get" action="/o/${esc(org.id)}/cases" role="search"><label><span class="visually-hidden">Find a case</span>${icon('search')}<input name="q" type="search" maxlength="60" value="${esc(nav.search ?? '')}" placeholder="Plate, chassis number or reference" autocomplete="off" spellcheck="false"></label></form>
          ${writer && nav.current !== 'new' ? `<a class="button" href="/o/${esc(org.id)}/cases/new">${icon('plus')}<span>Add a vehicle</span></a>` : ''}
        </div></div>`
    : '';
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<meta name="color-scheme" content="light dark">
<meta name="theme-color" content="#f6f7f9" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#0d0e11" media="(prefers-color-scheme: dark)">
<title>${esc(title)} · Emanet Kurumsal</title>
<link rel="stylesheet" href="/app.css">${sheet ? '\n<link rel="stylesheet" href="/invoice-print.css" media="print">' : ''}
<link rel="icon" href="/icon.svg" type="image/svg+xml">
<script src="/app.js" defer></script>
</head>
<body class="shell${account ? '' : ' bare'}">
<a class="skip" href="#main">Skip to content</a>
<header class="rail">
  <a class="brand" href="/">${MARK}<span translate="no">Emanet Kurumsal</span></a>
  ${
    org
      ? `<details class="menu"><summary>${icon('menu')}<span>Menu</span></summary></details><div class="menu-body">${orgNav}${account}</div>`
      : account
  }
</header>
<div class="frame">
${topbar}
<main id="main">
${
  org && nav.answers && nav.current !== 'support'
    ? `<a class="ask-banner" href="/o/${esc(org.id)}/support">${icon('mail')}<span><strong>Emanet answered your message</strong> Read the answer</span></a>`
    : ''
}
${wrapTables(body)}
</main>
<footer>
  <span>Emanet is a private service, not a public authority.</span>
  <span><a href="https://emanet.dev/gizlilik">Privacy notice</a> · <a href="https://emanet.dev/kullanim-sartlari">Terms of use</a> · <a href="https://emanet.dev/cerezler">Cookies</a> · <a href="mailto:iletisim@emanet.dev">Contact</a> · <a href="/docs/api">API</a></span>
  ${languageSwitcher()}
</footer>
</div>
${sheet}
</body>
</html>`;
}

/** API keys and webhooks: one section, two pages. */
function integrationTabs(orgId: string, current: 'keys' | 'webhooks'): string {
  return tabs('Integrations', [
    { href: `/o/${esc(orgId)}/keys`, label: 'API keys', current: current === 'keys' },
    { href: `/o/${esc(orgId)}/webhooks`, label: 'Webhooks', current: current === 'webhooks' },
  ]);
}

/**
 * The breadcrumb (2earl design system): parents as links, then this page. Each item is HTML
 * already made safe by the caller. On a phone only the direct parent shows, as one step back.
 */
export function crumbs(items: string[]): string {
  const last = items.length - 1;
  return `<nav class="crumbs" aria-label="Breadcrumb"><ol>${items
    .map((item, i) =>
      i === last
        ? `<li><span aria-current="page">${item}</span></li>`
        : `<li${i === last - 1 ? ' class="back-to"' : ''}>${item}</li>`,
    )
    .join('')}</ol></nav>`;
}

/** Where a case is on its way to custody: done, now, still to come. Closed cases show none. */
function caseStages(statusNow: CaseStatus): string {
  if (statusNow === 'withdrawn' || statusNow === 'expired') return '';
  const now = statusNow === 'pending_identity' ? 1 : statusNow === 'active' ? 2 : 4;
  const names = ['Added', 'Emanet checks the vehicle', 'Agents are looking', 'In custody'];
  return `<ol class="progress stages" aria-label="Where this case is">${names
    .map(
      (name, i) =>
        `<li class="${i < now ? 'done' : i === now ? 'now' : ''}"><span${i === now ? ' aria-current="step"' : ''}>${name}</span></li>`,
    )
    .join('')}</ol>`;
}

export function problem(nav: Nav, title: string, text: string): string {
  return layout(
    title,
    nav,
    `<h1>${esc(title)}</h1><p class="lede">${esc(text)}</p><p><a href="/">Back to the start</a></p>`,
  );
}

export function home(): string {
  return layout(
    'Vehicle recovery for creditors',
    { signedIn: false },
    `<section class="auth-gate auth-split">
      <div class="auth-copy">
        <p class="auth-eyebrow">${icon('partners')}<span>Creditor portal</span></p>
        <h1>Find vehicles that carry your seizure orders.</h1>
        <p class="lede">Add the vehicles your enforcement files allow you to take. Verified field agents look for them, report them to the police, and follow them to a custodian car park. You see each step, and you pay only for vehicles that reach custody.</p>
        <ul class="auth-points">
          <li>
            <span class="auth-badge">${icon('plug')}</span>
            <div>
              <strong>Form, CSV or API</strong>
              <p>Upload by form, CSV or API. Get notified by webhook.</p>
            </div>
          </li>
          <li>
            <span class="auth-badge">${icon('privacy')}</span>
            <div>
              <strong>Zero debtor exposure</strong>
              <p>Agents never see a debtor’s name or debt.</p>
            </div>
          </li>
          <li>
            <span class="auth-badge">${icon('check')}</span>
            <div>
              <strong>Outcome-based billing</strong>
              <p>You pay only for vehicles confirmed in a custodian car park.</p>
            </div>
          </li>
        </ul>
      </div>
      <div class="auth-card">
        <div class="auth-card-head">
          <span class="auth-emblem">${icon('lock')}</span>
          <div>
            <h2>Sign in to your organization</h2>
            <p class="hint">Access only for organizations set up by Emanet.</p>
          </div>
        </div>
        <a class="button auth-cta" href="/signin"><span>Sign in</span>${icon('arrow')}</a>
        <p class="auth-trust">${icon('privacy')}<span>Single sign-on · Two-factor authentication supported</span></p>
        <div class="auth-divider"><span>New organization?</span></div>
        <a class="button secondary auth-secondary" href="/request">Ask for an invitation</a>
        <p class="auth-foot">New to Emanet? <a href="https://emanet.dev">See how it works</a> · <a href="mailto:iletisim@emanet.dev">iletisim@emanet.dev</a></p>
      </div>
    </section>`,
  );
}

export function orgPicker(choices: { orgId: string; name: string; role: OrgRole }[]): string {
  const body =
    choices.length === 0
      ? pageHead({
          title: 'No organization yet',
          lede: 'Your account isn’t part of an organization that uses Emanet. Ask your organization’s administrator for an invitation, or write to iletisim@emanet.dev.',
        })
      : `${pageHead({
          title: 'Choose an organization',
          lede: 'Pick the organization you want to work in.',
        })}
         <ul class="rows destinations">${choices
           .map(
             (o) =>
               `<li><a class="row-link" href="/o/${esc(o.orgId)}"><span class="row-icon">${icon('partners')}</span><span class="row-text"><strong>${data(o.name)}</strong><span>${ROLE_NAME[o.role]}</span></span><span class="row-end">${icon('arrow')}</span></a></li>`,
           )
           .join('')}</ul>`;
  return layout('Organizations', { signedIn: true }, body);
}

export interface DashboardBilling {
  openInvoices: PartnerInvoice[];
  uninvoicedCount: number;
  uninvoicedNetKurus: number;
}

export function dashboard(
  nav: Nav,
  counts: Record<CaseStatus, number>,
  recent: CaseView[],
  expiring: CaseView[],
  canWrite: boolean,
  notice: string | null,
  /** Emanet's emails to the company's operations or billing address are being refused. */
  mailProblem: { address: string } | null = null,
  billing: DashboardBilling | null = null,
): string {
  const org = nav.org;
  if (!org) throw new Error('dashboard needs an organization');
  const openInvoices = billing?.openInvoices ?? [];
  const openTotal = openInvoices.reduce(
    (sum, i) => sum + Math.max(0, i.total_kurus - i.paid_kurus),
    0,
  );
  const notifiedCount = openInvoices.filter((i) => i.payment_notice_at != null).length;
  const uninvoicedCount = billing?.uninvoicedCount ?? 0;
  const billingBanner =
    openInvoices.length > 0 || uninvoicedCount > 0
      ? card({
          title: `<span translate="no">${esc(L('Invoices & payments', 'Faturalar ve ödemeler'))}</span>`,
          body: `<div class="dash-billing" translate="no">
            <div class="dash-billing-summary">
              ${
                openInvoices.length > 0
                  ? `<p><strong>${esc(
                      L(
                        `${String(openInvoices.length)} unpaid invoice${openInvoices.length === 1 ? '' : 's'}`,
                        `${String(openInvoices.length)} ödenmemiş fatura`,
                      ),
                    )}</strong> · ${lira(openTotal)}${
                      notifiedCount > 0
                        ? ` <span class="status active">${esc(L(`${String(notifiedCount)} payment notified`, `${String(notifiedCount)} ödeme bildirildi`))}</span>`
                        : ''
                    }</p>`
                  : ''
              }
              ${
                uninvoicedCount > 0
                  ? `<p class="hint">${esc(
                      L(
                        `${String(uninvoicedCount)} delivered vehicle${uninvoicedCount === 1 ? '' : 's'} ready to invoice (${lira(billing?.uninvoicedNetKurus ?? 0)} net).`,
                        `Faturalandırılmayı bekleyen ${String(uninvoicedCount)} yediemin aracı var.`,
                      ),
                    )}</p>`
                  : ''
              }
            </div>
            <div class="actions">
              ${
                openInvoices.length === 1 && openInvoices[0] && canWrite
                  ? `<a class="button" href="/o/${esc(org.id)}/invoices/${esc(openInvoices[0].id)}#payment-notice">${icon('invoice')}<span>${esc(
                      openInvoices[0].payment_notice_at != null
                        ? L('View payment notice', 'Ödeme bildirimini gör')
                        : L('Notify payment', 'Ödeme bildir'),
                    )}</span></a>`
                  : ''
              }
              ${
                openInvoices.length > 0
                  ? `<a class="button secondary" href="/o/${esc(org.id)}/invoices?status=unpaid">${esc(L('See unpaid invoices', 'Ödenmemiş faturaları gör'))}</a>`
                  : ''
              }
              ${
                uninvoicedCount > 0 && canWrite
                  ? `<a class="button" href="/o/${esc(org.id)}/invoices#ready-to-invoice">${icon('plus')}<span>${esc(L('Create invoice', 'Fatura oluştur'))}</span></a>`
                  : ''
              }
            </div>
          </div>`,
        })
      : '';
  const tone: Record<CaseStatus, 'good' | 'wait' | 'info' | 'alert' | 'quiet'> = {
    active: 'good',
    pending_identity: 'wait',
    delivered: 'info',
    expired: 'alert',
    withdrawn: 'quiet',
  };
  const tiles = stats(
    (['active', 'pending_identity', 'delivered', 'expired', 'withdrawn'] as const).map((s) =>
      stat({
        label: STATUS_LABEL[s],
        value: String(counts[s]),
        tone: counts[s] === 0 ? 'quiet' : tone[s],
        href: `/o/${org.id}/cases?status=${s}`,
        icon: icon(STATUS_ICON[s]),
      }),
    ),
  );
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const actions = canWrite
    ? `<a class="button secondary" href="/o/${org.id}/upload">${icon('upload')}<span>Upload CSV</span></a><a class="button secondary" href="/docs/api">${icon('code')}<span>API</span></a>`
    : '';
  const soon = card({
    title: 'Expiring within three days',
    ...(expiring.length ? { count: String(expiring.length) } : {}),
    tools: `<a href="/o/${org.id}/cases?status=expiring">This week</a>`,
    flush: true,
    body: expiring.length
      ? canWrite
        ? `<form method="post" action="/o/${org.id}/cases/confirm">
             <ul class="rows">${expiring
               .map(
                 (c) =>
                   `<li><label class="row-check"><input type="checkbox" name="case_ids" value="${esc(c.id)}" checked aria-label="${esc(c.vehicle.plate)}"></label><span class="row-text"><a href="/o/${org.id}/cases/${c.id}">${plate(c.vehicle.plate)}</a><span translate="no">${esc(c.external_ref)}</span></span><span class="row-end">${day(c.expires_at)}</span></li>`,
               )
               .join('')}</ul>
             <div class="card-foot"><span>Agents stop looking when a case expires.</span><button type="submit">Confirm the chosen cases</button></div>
           </form>`
        : `<ul class="rows">${expiring
            .map(
              (c) =>
                `<li><span class="row-text"><a href="/o/${org.id}/cases/${c.id}">${plate(c.vehicle.plate)}</a><span translate="no">${esc(c.external_ref)}</span></span><span class="row-end">${day(c.expires_at)}</span></li>`,
            )
            .join('')}</ul>`
      : '<p>Nothing expires in the next three days.</p>',
  });
  const start = canWrite
    ? card({
        title: 'Send vehicles',
        flush: true,
        body: `<ul class="rows">
          <li><a class="row-link" href="/o/${org.id}/cases/new"><span class="row-icon">${icon('plus')}</span><span class="row-text"><strong>Add a vehicle</strong><span>One case, with the form</span></span></a></li>
          <li><a class="row-link" href="/o/${org.id}/upload"><span class="row-icon">${icon('upload')}</span><span class="row-text"><strong>Upload CSV</strong><span>Many cases at once</span></span></a></li>
          <li><a class="row-link" href="/docs/api"><span class="row-icon">${icon('code')}</span><span class="row-text"><strong>API</strong><span>Straight from your systems</span></span></a></li>
        </ul>`,
      })
    : '';
  return layout(
    'Overview',
    { ...nav, current: 'dashboard' },
    `${notice ? `<p class="notice">${esc(notice)}</p>` : ''}
     ${
       mailProblem
         ? `<p class="error" role="alert">Our emails to ${data(mailProblem.address)} don’t arrive: the mailbox refused them or marked them as spam. Your company misses notices of vehicles in custody, cases about to expire and invoices. <a href="/o/${esc(org.id)}/support/new">Tell us the right address</a>, or ask your IT to accept mail from emanet.dev.</p>`
         : ''
     }
     ${pageHead({
       title: 'Overview',
       lede: 'Cases stay searchable for as long as you confirm them. Confirm them again, or send them again, before they expire.',
       ...(actions ? { actions } : {}),
     })}
     ${tiles}
     ${billingBanner}
     ${
       total === 0
         ? `<div class="panel empty">${scene('plate')}<h2>No vehicles yet</h2><p>Add your first vehicle with the form, upload a CSV file, or connect your systems with the <a href="/docs/api">API</a>.</p>${
             canWrite
               ? `<div class="actions"><a class="button" href="/o/${org.id}/cases/new">${icon('plus')}<span>Add a vehicle</span></a><a class="button secondary" href="/o/${org.id}/upload">${icon('upload')}<span>Upload CSV</span></a></div>`
               : ''
           }</div>`
         : `${start ? `<div class="cols-2">${soon}${start}</div>` : soon}
           ${card({
             title: 'Recently changed',
             tools: `<a class="button secondary" href="/o/${org.id}/cases">See all cases</a>`,
             flush: true,
             body: `<div class="table-wrap">${caseTable(org.id, recent)}</div>`,
           })}`
     }`,
  );
}

/** Days until a case stops being searched; a warning from three days on. */
function expiry(c: CaseView, now: number | null): string {
  if (c.status !== 'active' && c.status !== 'pending_identity') return '—';
  if (c.standing || c.expires_at === null) return '<span class="status standing">No expiry</span>';
  if (now === null) return day(c.expires_at);
  const days = Math.ceil((c.expires_at - now) / 86_400);
  if (days > 3) return day(c.expires_at);
  const text = days <= 0 ? 'Today' : days === 1 ? 'Tomorrow' : `In ${String(days)} days`;
  return `${day(c.expires_at)} <span class="status expired">${text}</span>`;
}

function caseTable(
  orgId: string,
  cases: CaseView[],
  now: number | null = null,
  empty = 'No cases here yet.',
  /** A box on each open case, to confirm several at once. */
  selectable = false,
  emptyAction = '',
): string {
  if (cases.length === 0) {
    return `<div class="panel empty">${scene('inbox')}<p>${empty}</p>${emptyAction ? `<div class="actions">${emptyAction}</div>` : ''}</div>`;
  }
  const open = (c: CaseView) => c.status === 'active' || c.status === 'pending_identity';
  return `<table class="cases${selectable ? ' selectable' : ''}">
    <thead><tr>${selectable ? '<th class="pick"><span class="visually-hidden">Choose</span></th>' : ''}<th>Plate</th><th>Vehicle</th><th>Your reference</th><th>Status</th><th class="num">Fee</th><th>Expires</th></tr></thead>
    <tbody>${cases
      .map(
        (c) => `<tr>
          ${selectable ? `<td class="pick">${open(c) ? `<input type="checkbox" name="case_ids" value="${esc(c.id)}" aria-label="${esc(c.vehicle.plate)}" translate="no">` : ''}</td>` : ''}
          <td class="c-plate"><a href="/o/${orgId}/cases/${c.id}">${plate(c.vehicle.plate)}</a></td>
          <td class="c-vehicle">${data(`${c.vehicle.make} ${c.vehicle.model}${c.vehicle.year ? ` ${String(c.vehicle.year)}` : ''}`)}</td>
          <td class="c-ref">${data(c.external_ref)}</td>
          <td class="c-status">${status(c.status)}</td>
          <td class="num c-fee">${lira(c.fee_kurus)}</td>
          <td class="c-expires">${expiry(c, now)}</td>
        </tr>`,
      )
      .join('')}</tbody>
  </table>`;
}

/** The cases list for a spreadsheet: a cell that starts like a formula is made harmless. */
export function casesCsv(cases: CaseView[]): string {
  const cell = (v: string | number | null) => {
    const text = v === null ? '' : String(v);
    const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
    return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  };
  const date = (unix: number | null) =>
    unix === null ? '' : new Date((unix + 3 * 3600) * 1000).toISOString().slice(0, 10);
  const rows: (string | number | null)[][] = [
    [
      'your_reference',
      'plate',
      'chassis_number',
      'make',
      'model',
      'year',
      'status',
      'fee_try',
      'enforcement_office',
      'file_number',
      'last_confirmed',
      'expires',
      'standing',
      'in_custody',
    ],
    ...cases.map((c) => [
      c.external_ref,
      c.vehicle.plate,
      c.vehicle.vin,
      c.vehicle.make,
      c.vehicle.model,
      c.vehicle.year,
      c.status,
      (c.fee_kurus / 100).toFixed(2),
      c.icra_office,
      c.icra_file_no,
      date(c.last_confirmed_at),
      c.status === 'active' || c.status === 'pending_identity' ? date(c.expires_at) : '',
      c.standing ? 'yes' : 'no',
      date(c.delivered_at),
    ]),
  ];
  return `${rows.map((row) => row.map(cell).join(',')).join('\r\n')}\r\n`;
}

export function caseList(
  nav: Nav,
  cases: CaseView[],
  /** A status, 'expiring' (runs out within a week) or 'standing' (open, never expires). */
  filter: CaseStatus | 'expiring' | 'standing' | null,
  next: string | null,
  search = '',
  now: number | null = null,
  canWrite = false,
  noticeText: string | null = null,
): string {
  const org = nav.org;
  if (!org) throw new Error('caseList needs an organization');
  const keep = (extra: string) =>
    [filter ? `status=${filter}` : '', search ? `q=${encodeURIComponent(search)}` : '', extra]
      .filter(Boolean)
      .join('&amp;');
  const filters = tabs('Cases by status', [
    {
      href: `/o/${org.id}/cases${search ? `?q=${encodeURIComponent(search)}` : ''}`,
      label: 'All',
      current: filter === null,
    },
    {
      href: `/o/${org.id}/cases?status=expiring${search ? `&amp;q=${encodeURIComponent(search)}` : ''}`,
      label: 'Expiring this week',
      current: filter === 'expiring',
    },
    {
      href: `/o/${org.id}/cases?status=standing${search ? `&amp;q=${encodeURIComponent(search)}` : ''}`,
      label: 'No expiry',
      current: filter === 'standing',
    },
    ...(['active', 'pending_identity', 'delivered', 'expired', 'withdrawn'] as const).map((st) => ({
      href: `/o/${org.id}/cases?status=${st}${search ? `&amp;q=${encodeURIComponent(search)}` : ''}`,
      label: STATUS_LABEL[st],
      current: filter === st,
    })),
  ]);
  const more = next
    ? `<a class="button secondary" href="/o/${org.id}/cases?${keep(`cursor=${encodeURIComponent(next)}`)}">Next page</a>`
    : '';
  const searchForm = `<form method="get" action="/o/${org.id}/cases" role="search">
      ${filter ? `<input type="hidden" name="status" value="${esc(filter)}">` : ''}
      <label><span class="visually-hidden">Plate, chassis number or your reference</span><input name="q" type="search" maxlength="60" value="${esc(search)}" placeholder="Plate, chassis number or reference" autocomplete="off" spellcheck="false"></label>
      <button class="secondary" type="submit">Find</button>
      ${search ? `<a href="/o/${org.id}/cases${filter ? `?status=${filter}` : ''}">Clear</a>` : ''}
    </form>`;
  const empty = search
    ? 'No case matches. Check the plate or the reference; the search looks for an exact match.'
    : filter === 'expiring'
      ? 'No open case runs out within a week.'
      : filter
        ? 'No cases with this status.'
        : 'No cases here yet.';
  const emptyAction =
    search || filter
      ? `<a class="button secondary" href="/o/${org.id}/cases">Show all cases</a>`
      : canWrite
        ? `<a class="button" href="/o/${org.id}/cases/new">${icon('plus')}<span>Add a vehicle</span></a>`
        : '';
  const selectable =
    canWrite && cases.some((x) => x.status === 'active' || x.status === 'pending_identity');
  return layout(
    'Cases',
    { ...nav, current: 'cases' },
    `${noticeText ? `<p class="notice">${esc(noticeText)}</p>` : ''}${pageHead({
      title: 'Cases',
      lede:
        filter === 'expiring'
          ? 'Open cases whose confirmation runs out within seven days. Agents stop looking for a vehicle when it does; confirm the ones whose seizure order still stands.'
          : 'Most recently changed first.',
      ...(cases.length || canWrite
        ? {
            actions: `${canWrite ? `<a class="button secondary" href="/o/${org.id}/cases/bulk">${icon('upload')}<span>Confirm or withdraw many</span></a>` : ''}${cases.length ? `<a class="button secondary" href="/o/${org.id}/cases.csv${keep('') ? `?${keep('')}` : ''}">${icon('download')}<span>Download this list (CSV)</span></a>` : ''}`,
          }
        : {}),
    })}
     <section class="card flush">
       <div class="card-head"><h2>${cases.length ? `<span class="count" translate="no">${String(cases.length)}</span>` : ''}</h2><div class="card-tools">${searchForm}</div></div>
       ${filters}
       ${
         selectable
           ? `<form method="post" action="/o/${org.id}/cases/confirm">
               <input type="hidden" name="back" value="/o/${org.id}/cases${keep('') ? `?${keep('')}` : ''}">
               <div class="card-body"><div class="table-wrap">${caseTable(org.id, cases, now, empty, true, emptyAction)}</div></div>
               <div class="card-foot"><span>Confirm the cases whose seizure order still stands: they stay searchable for another period.</span><span class="foot-actions"><button type="submit">Confirm the chosen cases</button>${more}</span></div>
             </form>`
           : `<div class="card-body"><div class="table-wrap">${caseTable(org.id, cases, now, empty, false, emptyAction)}</div></div>
              ${more ? `<div class="card-foot"><span></span>${more}</div>` : ''}`
       }
     </section>`,
  );
}

export function caseDetail(
  nav: Nav,
  c: CaseView,
  canWrite: boolean,
  notice: string | null,
  labels: Record<string, string>,
  more: { main: string; ask: string } = { main: '', ask: '' },
): string {
  const org = nav.org;
  if (!org) throw new Error('caseDetail needs an organization');
  const open = c.status === 'active' || c.status === 'pending_identity';
  const places = c.places.length
    ? `<table><thead><tr><th>Kind</th><th>Address</th><th>District</th><th>City</th></tr></thead><tbody>${c.places
        .map(
          (p) =>
            `<tr><td>${PLACE_LABEL[p.kind]}</td><td>${data(p.address)}</td><td>${data(p.district)}</td><td>${data(p.city)}</td></tr>`,
        )
        .join('')}</tbody></table>`
    : '<p class="panel">No places. Agents can only look for this vehicle in traffic.</p>';
  const attrs = Object.entries({ ...c.attributes, ...c.vehicle.attributes });
  const keep =
    canWrite && open && c.standing
      ? `<p class="hint">This case has no expiry: agents look for this vehicle until you withdraw it. When the debt is settled or the order lifted, withdraw it within 24 hours.</p>
         <form method="post" action="/o/${org.id}/cases/${c.id}/standing">
           <input type="hidden" name="standing" value="0">
           <button class="secondary" type="submit">Let it expire unless confirmed</button>
         </form>`
      : canWrite && open
        ? `<p class="hint">Agents look for this vehicle until ${day(c.expires_at)}. Confirm that the seizure order still stands to keep it searchable.</p>
         <form method="post" action="/o/${org.id}/cases/${c.id}/confirm">
           <button type="submit">Confirm it is still enforceable</button>
         </form>
         <details class="standing"><summary>Keep it without expiry</summary>
           <form method="post" action="/o/${org.id}/cases/${c.id}/standing" class="stack">
             <input type="hidden" name="standing" value="1">
             <label class="check"><input type="checkbox" name="standing_ack" value="1" required> I will withdraw this case within 24 hours when the debt is settled or the order lifted. Until then agents keep looking, and my organization answers for a wrongful seizure.</label>
             <div><button type="submit">Keep without expiry</button></div>
           </form>
         </details>`
        : '';
  const withdraw =
    canWrite && open
      ? `<details class="withdraw"><summary>Withdraw this case</summary>
           <p class="hint">When the debt is paid, restructured or the order is lifted, withdraw the case at once: agents stop looking. This can’t be undone; to search again, send the case again.</p>
           <form method="post" action="/o/${org.id}/cases/${c.id}/withdraw" class="stack">
             <label>Reason <input name="reason" required maxlength="200"></label>
             <div><button class="danger" type="submit">Withdraw case</button></div>
           </form>
         </details>`
      : '';
  const vehicle = card({
    title: 'Vehicle and enforcement file',
    body: `<dl class="facts">
       <dt>Your reference</dt><dd class="copy-inline">${data(c.external_ref)}${copyBtn(c.external_ref)}</dd>
       <dt>Chassis number (VIN)</dt><dd>${c.vehicle.vin ? `<span class="copy-inline"><code translate="no">${esc(c.vehicle.vin)}</code>${copyBtn(c.vehicle.vin)}</span>` : '—'}</dd>
       <dt>Year and colour</dt><dd>${data([c.vehicle.year ? String(c.vehicle.year) : '', c.vehicle.colour ?? ''].filter(Boolean).join(', ') || '—')}</dd>
       <dt>Enforcement office</dt><dd>${data(c.icra_office)}</dd>
       <dt>File number</dt><dd class="copy-inline">${data(c.icra_file_no)}${copyBtn(c.icra_file_no)}</dd>
       <dt>Seizure order date</dt><dd>${data(c.serh_date)}</dd>
       <dt>Legal basis</dt><dd>${c.legal_basis === 'rehin' ? 'Pledge (rehin)' : 'Attachment (haciz)'}</dd>
       ${attrs.map(([k, v]) => `<dt>${data(labels[k] ?? k)}</dt><dd>${data(typeof v === 'boolean' ? (v ? '✓' : '✗') : String(v))}</dd>`).join('')}
     </dl>`,
  });
  const where = card({
    title: 'Where to look',
    flush: true,
    body: c.places.length ? `<div class="table-wrap">${places}</div>` : places,
  });
  const state = card({
    title: 'Status',
    body: `<p class="case-plate">${plate(c.vehicle.plate, 'large')}</p>
       ${caseStages(c.status)}
       ${c.status === 'pending_identity' ? '<p class="hint">Emanet staff are checking this vehicle’s identity (chassis number or plate). Agents don’t see it until then.</p>' : ''}
       ${facts([
         ['Fee', lira(c.fee_kurus)],
         ['Last confirmed', day(c.last_confirmed_at)],
         [
           open ? 'Expires' : 'Closed',
           open
             ? c.standing
               ? 'No expiry (until withdrawn)'
               : day(c.expires_at)
             : day(c.delivered_at ?? c.updated_at),
         ],
       ])}
       ${keep || more.ask ? `<div class="actions-stack">${keep}${more.ask}</div>` : ''}
       ${withdraw}`,
  });
  return layout(
    'Case',
    { ...nav, current: 'cases' },
    `${notice ? `<p class="notice">${esc(notice)}</p>` : ''}
     ${pageHead({
       above: crumbs([`<a href="/o/${org.id}/cases">Cases</a>`, data(c.vehicle.plate)]),
       title: data(`${c.vehicle.make} ${c.vehicle.model}`),
       badge: status(c.status),
       meta: `${plate(c.vehicle.plate)} · <span translate="no">${esc(c.external_ref)}</span>`,
       actions: `<button type="button" class="secondary noprint" data-print>${icon('file')}<span>Print</span></button>`,
     })}
     ${split(`${vehicle}${more.main}${where}`, state, true)}`,
  );
}

const PLACE_LABEL: Record<(typeof PLACE_KINDS)[number], string> = {
  owner_home: 'Home',
  work: 'Work',
  last_seen: 'Last seen',
  other: 'Other',
};

export interface CaseFormValues {
  [key: string]: string;
}

/**
 * City and district of a place: two searchable lists (public/app.js, the 2earl combobox). The
 * district list holds every province's districts under its province; with the script it shows
 * only the chosen province's, without it the grouped list still works. Core stores the official
 * spelling.
 */
function placeInputs(provinces: Province[] | null, city: string, district: string): string {
  if (provinces === null) {
    return `<label>District<input name="district" value="${esc(district)}" maxlength="60"></label>
         <label>City<input name="city" value="${esc(city)}" maxlength="60"></label>`;
  }
  const known = provinces.some((p) => p.name === city && p.districts.includes(district));
  return `<label>City<select name="city" autocomplete="address-level1" data-combo>
           <option value="">Choose a province</option>
           ${provinces.map((p) => `<option value="${esc(p.name)}"${p.name === city ? ' selected' : ''} translate="no">${esc(p.name)}</option>`).join('')}
         </select></label>
         <label>District<select name="district" autocomplete="address-level2" data-combo data-combo-parent="city">
           <option value="">Choose a district</option>
           ${provinces
             .map(
               (p) =>
                 `<optgroup label="${esc(p.name)}" translate="no">${p.districts
                   .map(
                     (d) =>
                       `<option value="${esc(d)}"${p.name === city && d === district ? ' selected' : ''}>${esc(d)}</option>`,
                   )
                   .join(
                     '',
                   )}${p.name === city && district && !known ? `<option value="${esc(district)}" selected>${esc(district)}</option>` : ''}</optgroup>`,
             )
             .join('')}
         </select></label>`;
}

export function caseForm(
  nav: Nav,
  fields: { case: FieldDefinition[]; vehicle: FieldDefinition[]; place: FieldDefinition[] },
  values: CaseFormValues,
  error: string | null,
  locale: 'en' | 'tr',
  /** Core's provinces and districts; null before core offers them (then both are typed). */
  provinces: Province[] | null = null,
): string {
  const org = nav.org;
  if (!org) throw new Error('caseForm needs an organization');
  const v = (key: string) => esc(values[key] ?? '');
  const input = (name: string, label: string, attrs = '', hint = '') =>
    `<label>${label}${hint ? ` <small>${hint}</small>` : ''}<input name="${name}" value="${v(name)}" ${attrs}></label>`;
  const custom = (prefix: string, list: FieldDefinition[]) =>
    list
      .filter((f) => !f.deprecated)
      .map((f) => {
        const label = `<span translate="no">${esc(locale === 'tr' ? f.labelTr : f.labelEn)}</span>`;
        const name = `${prefix}.${f.key}`;
        const required = f.required ? ' required' : '';
        if (f.type === 'enum') {
          return `<label>${label}<select name="${name}"${required}><option value=""></option>${(
            f.enumValues ?? []
          )
            .map(
              (o) =>
                `<option${values[name] === o ? ' selected' : ''} translate="no">${esc(o)}</option>`,
            )
            .join('')}</select></label>`;
        }
        if (f.type === 'bool') {
          return `<label>${label}<select name="${name}"${required}><option value=""></option><option value="true"${values[name] === 'true' ? ' selected' : ''}>Yes</option><option value="false"${values[name] === 'false' ? ' selected' : ''}>No</option></select></label>`;
        }
        const type = f.type === 'date' ? 'date' : f.type === 'number' ? 'number' : 'text';
        return `<label>${label}<input name="${name}" type="${type}" value="${v(name)}"${required}></label>`;
      })
      .join('');
  const customCase = custom('case', fields.case);
  const customVehicle = custom('vehicle', fields.vehicle);
  const customPlace = custom('place', fields.place);
  return layout(
    'Add a vehicle',
    { ...nav, current: 'new' },
    `${pageHead({
      above: crumbs([`<a href="/o/${org.id}/cases">Cases</a>`, 'Add a vehicle']),
      title: 'Add a vehicle',
      lede: 'Only vehicles with an active seizure order (yakalama şerhi) on your enforcement file. Sending the same reference again updates the case.',
    })}
     ${error ? `<div class="error form-alert" role="alert">${icon('alert')}<span>${esc(error)}</span></div>` : ''}
     <form method="post" class="stack case-form" data-validate-form>
       <section class="card form-section">
         <div class="card-head"><div class="form-section-head"><span class="form-section-icon">${icon('car')}</span><div><h2>Vehicle</h2><p>Plate, chassis number and registration details.</p></div></div></div>
         <fieldset class="card-body form-fieldset"><legend class="visually-hidden">Vehicle</legend><div class="grid2">
           ${input('plate', 'Plate', 'required maxlength="12" autocomplete="off"', 'e.g. 34 ABC 123')}
           ${input('vin', 'Chassis number (VIN)', 'maxlength="20" autocomplete="off"', '17 characters; without it, staff check the vehicle first')}
           ${input('make', 'Make', 'required maxlength="60"')}
           ${input('model', 'Model', 'required maxlength="60"')}
           ${input('year', 'Year', 'inputmode="numeric" maxlength="4"', 'optional')}
           ${input('colour', 'Colour', 'maxlength="40"', 'optional')}
           ${customVehicle}
         </div></fieldset>
       </section>
       <section class="card form-section">
         <div class="card-head"><div class="form-section-head"><span class="form-section-icon">${icon('scale')}</span><div><h2>Enforcement file</h2><p>Your reference and the active seizure order.</p></div></div></div>
         <fieldset class="card-body form-fieldset"><legend class="visually-hidden">Enforcement file</legend><div class="grid2">
           ${input('external_ref', 'Your reference', 'required maxlength="100"', 'unique in your organization')}
           ${input('icra_office', 'Enforcement office', 'required maxlength="120"', 'e.g. İstanbul 5. İcra Dairesi')}
           ${input('icra_file_no', 'File number', 'required maxlength="40"', 'format: 2026/12345')}
           ${input('serh_date', 'Seizure order date', 'type="date" required')}
           <label>Legal basis<select name="legal_basis" required>
             <option value="rehin"${values.legal_basis === 'haciz' ? '' : ' selected'}>Pledge (rehin)</option>
             <option value="haciz"${values.legal_basis === 'haciz' ? ' selected' : ''}>Attachment (haciz)</option>
           </select></label>
           ${customCase}
         </div></fieldset>
       </section>
       <section class="card form-section standing-section">
         <div class="card-head"><div class="form-section-head"><span class="form-section-icon">${icon('clock')}</span><div><h2>How long agents look</h2><p>Choose periodic confirmation or continuous search until withdrawn.</p></div></div></div>
         <fieldset class="card-body form-fieldset stack"><legend class="visually-hidden">How long agents look</legend>
           <label class="check-card"><input type="radio" name="standing" value="0"${values.standing === '1' ? '' : ' checked'}><span class="check-card-copy"><strong>Until I stop confirming it</strong><span>It expires unless confirmed every few days.</span></span></label>
           <label class="check-card"><input type="radio" name="standing" value="1"${values.standing === '1' ? ' checked' : ''}><span class="check-card-copy"><strong>No expiry</strong><span>Agents look until I withdraw it.</span></span></label>
           <label class="check-card standing-ack"><input type="checkbox" name="standing_ack" value="1"${values.standing_ack === '1' ? ' checked' : ''}><span class="check-card-copy"><strong>24-hour withdrawal promise</strong><span>For a case without expiry: I will withdraw it within 24 hours when the debt is settled or the order lifted, and my organization answers for a wrongful seizure.</span></span></label>
         </fieldset>
       </section>
       <section class="card form-section">
         <div class="card-head"><div class="form-section-head"><span class="form-section-icon">${icon('pin')}</span><div><h2>Where to look</h2><p>Agents see the street address only while they hold the vehicle, and never your customer’s name.</p></div></div></div>
         <fieldset class="card-body form-fieldset"><legend class="visually-hidden">Where to look</legend>
           <div class="grid2">
           <label>Kind<select name="place_kind">${PLACE_KINDS.map((k) => `<option value="${k}"${values.place_kind === k ? ' selected' : ''}>${PLACE_LABEL[k]}</option>`).join('')}</select></label>
           ${input('address', 'Address', 'maxlength="300"')}
           ${placeInputs(provinces, values.city ?? '', values.district ?? '')}
           ${customPlace}
         </div></fieldset>
       </section>
       <div class="form-actions-bar">
         <a class="button secondary" href="/o/${org.id}/cases">Cancel</a>
         <button type="submit">${icon('plus')}<span>Add vehicle</span></button>
       </div>
     </form>`,
  );
}

export function upload(
  nav: Nav,
  result: { uploadId: string; count: number; errors: { row: number; message: string }[] } | null,
  imported: { ok: number; failed: { ref: string; error: string }[] } | null,
  error: string | null,
): string {
  const org = nav.org;
  if (!org) throw new Error('upload needs an organization');
  const head = pageHead({
    above: crumbs([`<a href="/o/${org.id}/cases">Cases</a>`, 'Upload CSV']),
    title: 'Upload CSV',
    lede: 'One row per place; rows with the same reference are one case. Column names in English or Turkish, separated by semicolons or commas, saved as UTF-8. Dates as 2026-10-01 or 01.10.2026.',
    actions: `<a class="button secondary" href="/o/${org.id}/upload/template.csv">${icon('download')}<span>Download the template</span></a>`,
  });
  let statusBlock = '';
  if (error) statusBlock += `<p class="error" role="alert">${esc(error)}</p>`;
  if (imported) {
    statusBlock += `<p class="notice" role="status">Imported <span translate="no">${String(imported.ok)}</span> cases.</p>`;
    if (imported.failed.length) {
      statusBlock += card({
        title: 'Not imported',
        count: String(imported.failed.length),
        flush: true,
        body: `<div class="table-wrap"><table><thead><tr><th>Reference</th><th>Problem</th></tr></thead><tbody>${imported.failed
          .map((f) => `<tr><td>${data(f.ref)}</td><td translate="no">${esc(f.error)}</td></tr>`)
          .join('')}</tbody></table></div>`,
      });
    }
  }
  if (result) {
    if (result.errors.length) {
      statusBlock += card({
        title: 'Problems in the file',
        count: String(result.errors.length),
        flush: true,
        body: `<div class="table-wrap"><table><thead><tr><th>Row</th><th>Problem</th></tr></thead><tbody>${result.errors
          .map((e) => `<tr><td translate="no">${String(e.row)}</td><td>${esc(e.message)}</td></tr>`)
          .join('')}</tbody></table></div>`,
        foot: '<span>Fix these and upload again. Nothing was imported.</span>',
      });
    } else {
      statusBlock += card({
        title: 'Ready to import',
        body: `<p>The file is ready: <strong translate="no">${String(result.count)}</strong> cases.</p>
          <div class="actions">
            <form method="post" action="/o/${org.id}/upload/${esc(result.uploadId)}"><button type="submit">${icon('check')}<span>Import</span></button></form>
            <a class="button secondary" href="/o/${org.id}/upload">Cancel</a>
          </div>`,
      });
    }
  }
  const uploadCard = card({
    title: 'Check a file',
    body: `<form method="post" enctype="multipart/form-data" class="stack">
      ${picker({
        kind: 'file',
        id: 'pick-csv',
        name: 'file',
        label: 'CSV file',
        button: 'Choose the CSV file',
        accept: '.csv,text/csv',
        maxBytes: MAX_BYTES,
        hint: 'At most 2 MB and 2,000 rows. Nothing is imported until you have checked it.',
      })}
      <div><button type="submit" data-picker-submit>Check file</button></div>
    </form>`,
  });
  const guide = card({
    title: 'CSV format guide',
    body: `${facts([
      [
        'Required columns',
        '<code translate="no">external_ref</code>, <code translate="no">plate</code>, <code translate="no">make</code>, <code translate="no">model</code>, <code translate="no">icra_office</code>, <code translate="no">icra_file_no</code>, <code translate="no">serh_date</code>, <code translate="no">legal_basis</code>',
      ],
      [
        'Optional columns',
        '<code translate="no">vin</code>, <code translate="no">year</code>, <code translate="no">colour</code>, <code translate="no">place_kind</code>, <code translate="no">address</code>, <code translate="no">district</code>, <code translate="no">city</code>, <code translate="no">standing</code>',
      ],
      ['Delimiters', 'Semicolon (;), comma (,) or tab'],
      ['Limits', '2 MB · 2,000 rows · 500 cases per file'],
    ])}<p class="hint">Turkish column names (<code translate="no">referans</code>, <code translate="no">plaka</code>, <code translate="no">marka</code>, <code translate="no">icra_dairesi</code>, <code translate="no">dosya_no</code>, <code translate="no">şerh_tarihi</code>, <code translate="no">dayanak</code>) work too.</p>`,
  });
  return layout(
    'Upload CSV',
    { ...nav, current: 'upload' },
    `${head}${statusBlock}${split(uploadCard, guide)}`,
  );
}

/** What a keys page shows after a change: a client ID and a secret to copy, or why it failed. */
export type KeysOutcome =
  | { created: { clientId: string; secret: string | null } }
  | { added: { clientId: string; secret: string | null } }
  | { error: string };

/** login's refusals (src/keys.ts), in words. */
const KEY_ERRORS: Record<string, string> = {
  second_factor_required: 'Changing API keys needs a second factor in the last 15 minutes.',
  not_admin: 'Only an owner or admin of this organization can manage API keys.',
  login_unavailable: 'The sign-in service can’t be reached just now. Try again in a minute.',
  invalid_credential: 'Fill in the fields for the way you chose.',
  invalid_keys:
    'That isn’t a public key we can read. Paste a PEM public key, a certificate, a JWK or a JWK set.',
  invalid_uri: 'The key set address must be an https address.',
  invalid_issuer: 'The issuer must be an https address that publishes OpenID keys.',
  invalid_subject: 'Give the subject exactly as your platform puts it in its tokens.',
  invalid_audience: 'The audience must be up to 200 characters.',
  invalid_expiry: 'The expiry date must be in the future.',
  invalid_scopes: 'Choose at least one permission.',
  invalid_networks: 'Write networks as CIDR ranges, like 203.0.113.0/24.',
  invalid_name: 'Give the key a name of up to 60 characters.',
  too_many: 'This organization has as many keys as login allows. Delete one first.',
  too_many_secrets: 'A key holds at most two secrets. Remove the older one first.',
  last_credential:
    'A key needs at least one way to sign in. Add the new one before removing the last.',
  not_found: 'That key no longer exists.',
};

const KIND_NAMES: Record<Credential['kind'], string> = {
  public_key: 'Public key',
  jwks_uri: 'Key set address',
  federated: 'Workload identity',
  secret: 'Secret',
};

const SCOPE_NAMES: Record<string, string> = {
  'emanet:cases.read': 'Read cases',
  'emanet:cases.write': 'Send and change cases',
  'emanet:events.read': 'Read events',
  'emanet:invoices.read': 'Read invoices',
};

/** One credential, in a line: what it is and what identifies it. */
function credentialLine(orgId: string, key: Key, c: Credential, fresh: boolean): string {
  const what =
    c.kind === 'secret'
      ? `<code translate="no">…${esc(c.secretHint ?? '')}</code>`
      : c.kind === 'public_key'
        ? `<code translate="no">${esc((c.kid ?? c.thumbprint ?? '').slice(0, 24))}</code>`
        : c.kind === 'jwks_uri'
          ? data(c.jwksUri ?? '')
          : `${data(c.issuer ?? '')} · <code translate="no">${esc(c.subject ?? '')}</code>`;
  const remove =
    fresh && key.credentials.length > 1
      ? `<form method="post" action="/o/${esc(orgId)}/keys/${esc(key.id)}/credentials/${esc(c.id)}/remove"><button class="secondary" type="submit">Remove</button></form>`
      : '';
  return `<tr><td>${KIND_NAMES[c.kind]}${c.label && c.label !== c.kind ? `<br><span class="hint">${data(c.label)}</span>` : ''}</td>
    <td>${what}</td><td>${day(c.lastUsedAt)}</td><td>${c.expiresAt ? day(c.expiresAt) : '–'}</td><td class="actions">${remove}</td></tr>`;
}

/** The fields of one way to sign in; the shown set follows the choice (CSS `:has`). */
function credentialFields(): string {
  return `<label>How your system proves who it is <select name="kind" class="cred-kind">
      <option value="public_key">Public key (recommended)</option>
      <option value="jwks_uri">Key set address</option>
      <option value="federated">Workload identity (GitHub Actions, GitLab, Google Cloud)</option>
      <option value="secret">Secret</option>
    </select></label>
    <div class="cred cred-public_key"><label>Public key <textarea name="key" rows="5" spellcheck="false" translate="no" placeholder="-----BEGIN PUBLIC KEY-----"></textarea></label>
      <p class="hint">Your system signs a short token with its private key for each request (private_key_jwt). Emanet and login keep only the public key, so nothing secret can leak from us.</p></div>
    <div class="cred cred-jwks_uri"><label>Key set address <input name="uri" type="url" placeholder="https://bank.example/.well-known/jwks.json"></label>
      <p class="hint">login reads your public keys from this address, so you rotate them on your side.</p></div>
    <div class="cred cred-federated"><label>Issuer <select name="issuer">${FEDERATION_PRESETS.map(
      (p) => `<option value="${esc(p.issuer)}">${esc(p.name)}</option>`,
    ).join('')}</select></label>
      <label>Subject <input name="subject" translate="no" placeholder="repo:ORG/REPO:ref:refs/heads/main"></label>
      <label>Audience <input name="audience" translate="no" placeholder="https://login.2earl.com"></label>
      <p class="hint">Your pipeline or cloud workload exchanges the token its platform gives it for an Emanet token. No secret is stored anywhere.</p></div>
    <div class="cred cred-secret"><p class="hint">A secret is shown once. Prefer a public key: a secret can leak from wherever it is kept.</p></div>
    <label>Label <input name="label" maxlength="60" placeholder="Production server"></label>`;
}

export function keysPage(
  nav: Nav,
  view: {
    keys: Key[] | null;
    refusal: string | null;
    fresh: boolean;
    tokenEndpoint: string;
    resource: string;
    outcome: KeysOutcome | null;
  },
): string {
  const org = nav.org;
  if (!org) throw new Error('keysPage needs an organization');
  const base = `/o/${esc(org.id)}/keys`;
  const { fresh, keys } = view;
  const verify = `<a href="/signin?second_factor=1&amp;return=${encodeURIComponent(base)}">Verify it now</a>`;
  const reason = (r: string) =>
    KEY_ERRORS[r] ?? `The sign-in service refused the change (${esc(r)}).`;

  let notice = '';
  const out = view.outcome;
  if (out && 'error' in out) {
    notice = `<p class="error" role="alert">${reason(out.error)}${out.error === 'second_factor_required' ? ` ${verify}.` : ''}</p>`;
  } else if (out) {
    const made = 'created' in out ? out.created : out.added;
    notice = `<div class="notice" role="status"><p><strong>${'created' in out ? 'Key created.' : 'Credential added.'}</strong></p>
      <p>Client ID: <code translate="no">${esc(made.clientId)}</code> <button type="button" class="secondary copy-btn" data-copy="${esc(made.clientId)}">Copy</button></p>
      ${made.secret ? `<p><strong>Copy the secret now. It won’t be shown again.</strong></p><p class="copy-row"><code class="secret" translate="no">${esc(made.secret)}</code> <button type="button" class="secondary copy-btn" data-copy="${esc(made.secret)}">Copy</button></p>` : ''}</div>`;
  }

  const keyCard = (k: Key) => {
    const actions = fresh
      ? `<form method="post" action="${base}/${esc(k.id)}/${k.status === 'active' ? 'disable' : 'enable'}"><button class="secondary" type="submit">${k.status === 'active' ? 'Switch off' : 'Switch on'}</button></form>
         <form method="post" action="${base}/${esc(k.id)}/delete"><button class="secondary danger" type="submit">Delete</button></form>`
      : '';
    const add = fresh
      ? `<details class="add-credential"><summary>Add a way to sign in</summary>
          <form method="post" action="${base}/${esc(k.id)}/credentials" class="stack cred-form">${credentialFields()}
          <div><button type="submit">Add</button></div></form>
          <p class="hint">To rotate, add the new one, move your system to it, then remove the old one. The client ID stays the same.</p></details>`
      : '';
    return card({
      title: data(k.name),
      tools: `<span class="status ${k.status === 'active' ? 'active' : 'withdrawn'}">${k.status === 'active' ? 'On' : 'Off'}</span>${actions}`,
      body: `${facts([
        [
          'Client ID',
          `<span class="copy-inline"><code translate="no">${esc(k.clientId)}</code>${copyBtn(k.clientId)}</span>`,
        ],
        [
          'Permissions',
          k.scopes
            .map((s) => `${SCOPE_NAMES[s] ?? esc(s)} <code translate="no">${esc(s)}</code>`)
            .join('<br>'),
        ],
        [
          'Networks',
          k.networks.length
            ? `<code translate="no">${k.networks.map(esc).join(', ')}</code>`
            : 'Anywhere',
        ],
        ['Last used', day(k.lastUsedAt)],
      ])}
      <table><thead><tr><th>Signs in with</th><th>Identified by</th><th>Last used</th><th>Expires</th><th></th></tr></thead>
      <tbody>${k.credentials.map((c) => credentialLine(org.id, k, c, fresh)).join('')}</tbody></table>
      ${add}`,
    });
  };

  const list =
    keys === null
      ? `<p class="error" role="alert">${reason(view.refusal ?? 'login_unavailable')}</p>`
      : keys.length
        ? keys.map(keyCard).join('')
        : `<div class="panel empty">${scene('shield')}<p>No API keys yet.</p></div>`;

  const form = fresh
    ? `<form method="post" action="${base}" class="stack cred-form">
        <label>Name <input name="name" required maxlength="60" placeholder="Core banking"></label>
        <fieldset><legend>Permissions</legend><div class="checks">${API_SCOPES.map(
          (s) =>
            `<label><input type="checkbox" name="scopes" value="${s}"${READ_SCOPES.includes(s) || s === 'emanet:cases.write' ? ' checked' : ''}> ${SCOPE_NAMES[s] ?? s} <code translate="no">${s}</code></label>`,
        ).join('')}</div></fieldset>
        ${credentialFields()}
        <label>Networks (optional) <textarea name="networks" rows="2" translate="no" placeholder="203.0.113.0/24"></textarea></label>
        <p class="hint">Tokens are then given only to requests from these ranges. Leave empty to allow any address.</p>
        <div><button type="submit">Create key</button></div>
      </form>`
    : `<p class="panel">Creating or changing a key needs a recent second factor. ${verify}.</p>`;

  const token = view.tokenEndpoint;
  const quick = `# 1. A token for 15 minutes (public key: sign a JWT with iss = sub = the client ID,
#    aud = ${token}, a unique jti and exp at most 5 minutes ahead)
curl ${token} \\
  -d grant_type=client_credentials \\
  -d client_assertion_type=urn:ietf:params:oauth:client-assertion-type:jwt-bearer \\
  -d client_assertion=$SIGNED_JWT \\
  -d resource=${view.resource}

# With a secret instead:
curl ${token} -u $CLIENT_ID:$SECRET \\
  -d grant_type=client_credentials -d resource=${view.resource}

# 2. Call the API with it
curl ${view.resource}/api/v1/cases -H "Authorization: Bearer $ACCESS_TOKEN"`;

  return layout(
    'API keys',
    { ...nav, current: 'integrations' },
    `${integrationTabs(org.id, 'keys')}${pageHead({
      title: 'API keys',
      lede: 'Your systems call the Emanet API with a token that lasts 15 minutes. A key says which system may get one, and how it proves it: a public key, a key set address, your pipeline’s or cloud’s own identity, or a secret.',
      actions: `<a class="button secondary" href="/docs/api#auth">${icon('code')}<span>API reference</span></a>`,
    })}
     ${notice}
     ${list}
     ${card({ title: 'New key', body: form })}
     ${card({
       title: 'Get a token',
       body: `<figure class="code"><figcaption>curl</figcaption><pre translate="no">${esc(quick)}</pre></figure>
         <p class="hint">Every endpoint and how to sign the token: <a href="/docs/api#auth">API reference</a>.</p>`,
     })}`,
  );
}

const WEBHOOK_OFF: Record<NonNullable<Webhook['disabled_reason']>, string> = {
  failures: 'Switched off after repeated failures',
  owner_left: 'Switched off: the person who added it no longer manages integrations here',
  partner_inactive: 'Switched off while the organization wasn’t active',
};

export function webhooksPage(
  nav: Nav,
  hooks: Webhook[],
  deliveries: (Delivery & { url: string })[],
  /** What just happened: a secret to copy (new webhook or new secret), or a test's result. */
  outcome:
    | { secret: string; rolled?: boolean }
    | { test: { status: number; ms: number } }
    | { resent: { count: number; off: boolean } }
    | null,
  error: string | null,
  fresh: boolean,
  now = 0,
): string {
  const org = nav.org;
  if (!org) throw new Error('webhooksPage needs an organization');
  const secretCell = (h: Webhook) =>
    `<code translate="no">whsec_…${esc(h.secret_hint ?? '????')}</code>${
      h.secret_set_at ? `<br><span class="hint">Made ${day(h.secret_set_at)}</span>` : ''
    }${
      h.previous_until && h.previous_until > now
        ? `<br><span class="hint">The previous secret also signs until ${moment(h.previous_until)}</span>`
        : ''
    }`;
  const activeHooks = hooks.filter((h) => !h.disabled_at).length;
  const deliveredCount = deliveries.filter((d) => d.status === 'delivered').length;
  const pendingCount = deliveries.filter((d) => d.status === 'pending').length;
  const failedCount = deliveries.filter((d) => d.status === 'failed').length;
  const health =
    hooks.length || deliveries.length
      ? stats([
          stat({
            label: 'Active webhooks',
            value: String(activeHooks),
            tone: activeHooks > 0 ? 'good' : 'quiet',
            icon: icon('plug'),
          }),
          stat({
            label: 'Delivered',
            value: String(deliveredCount),
            tone: deliveredCount > 0 ? 'good' : 'quiet',
            icon: icon('check'),
          }),
          stat({
            label: 'Retrying',
            value: String(pendingCount),
            tone: pendingCount > 0 ? 'wait' : 'quiet',
            icon: icon('clock'),
          }),
          stat({
            label: 'Gave up',
            value: String(failedCount),
            tone: failedCount > 0 ? 'alert' : 'quiet',
            icon: icon('alert'),
          }),
        ])
      : '';
  const rows = hooks.length
    ? card({
        title: 'Webhooks',
        count: String(hooks.length),
        flush: true,
        body: `<div class="table-wrap"><table><thead><tr><th>Address</th><th>Events</th><th>Signing secret</th><th>State</th><th></th></tr></thead><tbody>${hooks
          .map(
            (
              h,
            ) => `<tr><td><span class="copy-inline">${data(h.url)}${copyBtn(h.url)}</span></td><td translate="no">${esc(h.events.join(', '))}</td>
            <td>${secretCell(h)}</td>
            <td>${
              h.disabled_at
                ? `<span class="status failed">${WEBHOOK_OFF[h.disabled_reason ?? 'failures']}</span>`
                : '<span class="status active">On</span>'
            }</td>
            <td class="actions">
            <form method="post" action="/o/${org.id}/webhooks/${h.id}/test"><button class="secondary" type="submit">Send a test</button></form>
            ${fresh ? `<form method="post" action="/o/${org.id}/webhooks/${h.id}/secret"><button class="secondary" type="submit">New secret</button></form>` : ''}
            ${h.disabled_at && fresh ? `<form method="post" action="/o/${org.id}/webhooks/${h.id}/enable"><button class="secondary" type="submit">Switch on</button></form>` : ''}
            ${h.failed > 0 && !h.disabled_at ? `<form method="post" action="/o/${org.id}/webhooks/${h.id}/resend"><button class="secondary" type="submit">Send the given-up again <span class="count" translate="no">${String(h.failed)}</span></button></form>` : ''}
            <form method="post" action="/o/${org.id}/webhooks/${h.id}/delete"><button class="secondary danger" type="submit">Delete</button></form></td></tr>`,
          )
          .join('')}</tbody></table></div>`,
      })
    : `<div class="panel empty">${scene('inbox')}<p>No webhooks yet.</p></div>`;
  const log = deliveries.length
    ? card({
        title: 'Recent deliveries',
        count: String(deliveries.length),
        flush: true,
        body: `<div class="table-wrap"><table><thead><tr><th>Time</th><th>Event</th><th>Address</th><th>Result</th><th></th></tr></thead><tbody>${deliveries
          .map(
            (
              d,
            ) => `<tr><td>${day(d.created_at)}</td><td translate="no">${esc(d.event_type)}</td><td>${data(d.url)}</td>
            <td><span class="status ${d.status === 'delivered' ? 'delivered' : d.status === 'failed' ? 'failed' : 'pending'}">${d.status === 'delivered' ? 'Delivered' : d.status === 'failed' ? 'Gave up' : 'Retrying'}</span>${d.last_status !== null ? ` <span class="hint" translate="no">(HTTP ${String(d.last_status)}, ×${String(d.attempts)})</span>` : ''}</td>
            <td>${d.status === 'pending' ? '' : `<form method="post" action="/o/${org.id}/webhooks/deliveries/${esc(d.id)}/resend"><button class="secondary" type="submit">Send again</button></form>`}</td></tr>`,
          )
          .join('')}</tbody></table></div>`,
        foot: '<span>The last 50 of the past 30 days. <strong>Send again</strong> repeats one with the same <code translate="no">Emanet-Event-Id</code>, so a receiver that ignores repeats is safe.</span>',
      })
    : card({
        title: 'Recent deliveries',
        body: '<p class="hint">Nothing sent yet.</p>',
      });
  const form = fresh
    ? `<form method="post" class="stack">
        <label>Address <input name="url" type="url" required placeholder="https://bank.example/emanet/events"></label>
        <fieldset><legend>Events</legend><div class="checks">${EVENT_TYPES.map(
          (e) =>
            `<label><input type="checkbox" name="events" value="${e}" checked> <code translate="no">${e}</code></label>`,
        ).join('')}</div></fieldset>
        <div><button type="submit">Add webhook</button></div>
      </form>`
    : `<p class="panel">Adding a webhook or making a new secret needs a recent second factor. <a href="/signin?second_factor=1&amp;return=${encodeURIComponent(`/o/${org.id}/webhooks`)}">Verify it now</a>.</p>`;
  let shown = '';
  if (outcome && 'secret' in outcome) {
    shown = `<div class="notice" role="status"><p><strong>Copy the signing secret now. It won’t be shown again.</strong></p>
      <p class="copy-row"><code class="secret" translate="no">${esc(outcome.secret)}</code> <button type="button" class="secondary copy-btn" data-copy="${esc(outcome.secret)}">Copy</button></p>
      <p>${
        outcome.rolled
          ? 'For the next 24 hours each request is signed with this secret and with the previous one, so your receiver can switch to it without missing an event.'
          : 'Keep it where your receiver can read it, like a password. Then send a test to check that your receiver accepts the signature.'
      }</p></div>`;
  } else if (outcome && 'resent' in outcome) {
    const { count, off } = outcome.resent;
    shown = off
      ? '<p class="error" role="alert">This webhook is off. Switch it on first; then send again.</p>'
      : count === 0
        ? '<p class="notice" role="status">Nothing to send again: it is already on its way.</p>'
        : `<p class="notice" role="status">Sending again: <strong translate="no">${String(count)}</strong>. They go out within a few minutes, with the same <code translate="no">Emanet-Event-Id</code>, and are retried as usual.</p>`;
  } else if (outcome && 'test' in outcome) {
    const { status, ms } = outcome.test;
    shown =
      status >= 200 && status < 300
        ? `<p class="notice" role="status">The test was delivered: your address answered <span translate="no">HTTP ${String(status)}</span> in <span translate="no">${String(ms)} ms</span>.</p>`
        : status === 0
          ? `<p class="error" role="alert">The test couldn’t reach your address (no answer within 10 seconds, or the connection was refused).</p>`
          : `<p class="error" role="alert">Your address answered <span translate="no">HTTP ${String(status)}</span>. Anything other than 2xx counts as a failure: check the signature check and the logs on your side.</p>`;
  }
  return layout(
    'Webhooks',
    { ...nav, current: 'integrations' },
    `${integrationTabs(org.id, 'webhooks')}${pageHead({
      title: 'Webhooks',
      lede: 'We call your address when a vehicle reaches custody, a case expires, Emanet rejects a case it couldn’t identify, or an invoice is issued. Each call is signed with the webhook’s own secret: we make it when you add the webhook and show it to you once. Check the <code translate="no">Emanet-Signature</code> header with it, as the <a href="/docs/api#webhooks">API documentation</a> shows.',
      actions: `<a class="button secondary" href="/docs/api#webhooks">${icon('code')}<span>API reference</span></a>`,
    })}
     ${error ? `<p class="error" role="alert">${esc(error)}</p>` : ''}
     ${shown}
     ${health}
     ${rows}
     ${card({ title: 'New webhook', body: form })}
     ${log}`,
  );
}

/** What the bulk page shows: the form, the check before acting, or what was done. */
export type BulkStep =
  | {
      step: 'form';
      error: string | null;
      refs: string;
      action: 'confirm' | 'withdraw';
      reason: string;
    }
  | {
      step: 'check';
      action: 'confirm' | 'withdraw';
      reason: string;
      open: { id: string; external_ref: string; status: CaseStatus }[];
      closed: { external_ref: string; status: CaseStatus }[];
      missing: string[];
      /** Withdrawals go one case at a time: more than this many wait for another round. */
      limit: number;
    }
  | {
      step: 'done';
      action: 'confirm' | 'withdraw';
      done: number;
      failed: { ref: string; error: string }[];
    };

/** Most withdrawals done in one round (each is its own change, with its own record). */
export const BULK_WITHDRAW_LIMIT = 200;

/**
 * Confirm or withdraw many cases at once, by their references: pasted, or a CSV (the cases list
 * downloaded from here works as it is). Nothing changes until the check shows which references
 * were found and which are already closed.
 */
export function bulkCases(nav: Nav, s: BulkStep): string {
  const org = nav.org;
  if (!org) throw new Error('bulkCases needs an organization');
  const back = crumbs([`<a href="/o/${org.id}/cases">Cases</a>`, 'Confirm or withdraw many']);
  const head = pageHead({
    above: back,
    title: 'Confirm or withdraw many cases',
    lede: 'Give the references of the cases, one per line or as a CSV file. You see what was found before anything changes.',
  });
  const refList = (refs: string[]) =>
    `<p class="ref-list">${refs
      .slice(0, 200)
      .map((r) => data(r))
      .join(
        ', ',
      )}${refs.length > 200 ? ` <span class="hint">and <span translate="no">${String(refs.length - 200)}</span> more</span>` : ''}</p>`;
  let body: string;
  if (s.step === 'form') {
    body = `${s.error ? `<p class="error" role="alert">${esc(s.error)}</p>` : ''}
      <form method="post" action="/o/${org.id}/cases/bulk" enctype="multipart/form-data" class="stack">
        <fieldset class="checks"><legend>What to do</legend>
          <label><input type="radio" name="action" value="confirm"${s.action === 'confirm' ? ' checked' : ''}> Confirm: the seizure orders still stand, keep agents looking</label>
          <label><input type="radio" name="action" value="withdraw"${s.action === 'withdraw' ? ' checked' : ''}> Withdraw: agents stop looking; this can’t be undone</label>
        </fieldset>
        <label>Reason for withdrawing <span class="hint">(when withdrawing; the same for every case)</span>
          <input name="reason" maxlength="200" value="${esc(s.reason)}" placeholder="Debt paid"></label>
        <label>References, one per line
          <textarea name="refs" rows="8" spellcheck="false" autocomplete="off">${esc(s.refs)}</textarea></label>
        ${picker({
          kind: 'file',
          id: 'pick-refs',
          name: 'file',
          label: 'Or a CSV file',
          button: 'Choose a CSV file',
          accept: '.csv,text/csv,text/plain',
          maxBytes: MAX_BYTES,
          required: false,
          hint: 'A column named external_ref, referans or your_reference, or the references in the first column. At most 2,000.',
        })}
        <div><button type="submit">Check the references</button></div>
      </form>`;
  } else if (s.step === 'check') {
    const acting = s.action === 'withdraw' ? s.open.slice(0, s.limit) : s.open;
    const later = s.open.length - acting.length;
    const n = (value: number) => `<span translate="no">${String(value)}</span>`;
    body = `${stats([
      stat({
        label: s.action === 'withdraw' ? 'To withdraw' : 'To confirm',
        value: String(acting.length),
        tone: acting.length ? 'good' : 'quiet',
      }),
      stat({
        label: 'Already closed',
        value: String(s.closed.length),
        tone: s.closed.length ? 'wait' : 'quiet',
      }),
      stat({
        label: 'Not found',
        value: String(s.missing.length),
        tone: s.missing.length ? 'alert' : 'quiet',
      }),
    ])}
      ${
        later > 0
          ? `<p class="notice">At most ${n(s.limit)} cases are withdrawn at once. Withdraw these, then check the same list again for the other ${n(later)}.</p>`
          : ''
      }
      ${s.missing.length ? `<h2>Not found</h2><p class="hint">No case of yours has these references. Check them for typos.</p>${refList(s.missing)}` : ''}
      ${s.closed.length ? `<h2>Already closed</h2><p class="hint">Delivered, withdrawn or expired: nothing to do.</p>${refList(s.closed.map((c) => c.external_ref))}` : ''}
      ${
        acting.length
          ? `<form method="post" action="/o/${org.id}/cases/bulk/apply" class="panel bulk-go">
              <h2>${s.action === 'withdraw' ? 'To withdraw' : 'To confirm'}</h2>
              ${refList(acting.map((c) => c.external_ref))}
              <input type="hidden" name="action" value="${s.action}">
              <input type="hidden" name="reason" value="${esc(s.reason)}">
              ${acting.map((c) => `<input type="hidden" name="case_ids" value="${esc(c.id)}"><input type="hidden" name="case_refs" value="${esc(c.external_ref)}">`).join('')}
              ${
                s.action === 'withdraw'
                  ? `<p>Agents stop looking for these vehicles at once. This can’t be undone; to search again, send a case again.</p><p>Reason: ${data(s.reason)}</p>`
                  : '<p>Agents keep looking for these vehicles for another period.</p>'
              }
              <div class="actions"><button type="submit"${s.action === 'withdraw' ? ' class="danger"' : ''}>${s.action === 'withdraw' ? 'Withdraw these cases' : 'Confirm these cases'}</button><a href="/o/${org.id}/cases/bulk">Start again</a></div>
            </form>`
          : `<p class="panel">Nothing to do with these references. <a href="/o/${org.id}/cases/bulk">Start again</a></p>`
      }`;
  } else {
    body = `<p class="notice" role="status">${s.action === 'withdraw' ? 'Cases withdrawn' : 'Cases confirmed'}: <strong translate="no">${String(s.done)}</strong></p>
      ${
        s.failed.length
          ? `<h2>Not done</h2><table><thead><tr><th>Case</th><th>Why</th></tr></thead><tbody>${s.failed
              .map((f) => `<tr><td>${data(f.ref)}</td><td>${esc(f.error)}</td></tr>`)
              .join('')}</tbody></table>`
          : ''
      }
      <p class="actions"><a class="button secondary" href="/o/${org.id}/cases">Back to cases</a><a href="/o/${org.id}/cases/bulk">Do more</a></p>`;
  }
  return layout('Confirm or withdraw many', { ...nav, current: 'cases' }, `${head}${body}`);
}
