import { picker } from './picker';
import { MAX_DOCUMENT_BYTES } from './onboarding';
import {
  DOCUMENT_KINDS,
  REQUIRED_DOCUMENTS,
  type CompanyDetails,
  type DocumentKind,
  type InvitationView,
  type Onboarding,
  type OnboardingStatus,
  type RenderedContract,
  type CompanyJourney,
  type CompanyStepKey,
} from './core';
import { card, pageHead } from './dash';
import { icon } from './icons';
import { L, copyBtn, data, day, esc, layout, lira, type Nav } from './pages';

/**
 * The pages a company sees while it joins Emanet (docs/DESIGN.md §5, Onboarding): the invitation,
 * then four steps (organization, details, documents, agreement) and the wait for 2earl.
 */

export const DOCUMENT_LABEL: Record<DocumentKind, string> = {
  signature_circular: 'Signature circular',
  tax_certificate: 'Tax certificate',
  trade_registry: 'Trade Registry Gazette',
  signed_contract: 'Wet-signed agreement',
  other: 'Other document',
};

const DOCUMENT_LABEL_TR: Record<DocumentKind, string> = {
  signature_circular: 'İmza sirküleri',
  tax_certificate: 'Vergi levhası',
  trade_registry: 'Ticaret Sicil Gazetesi',
  signed_contract: 'Islak imzalı sözleşme',
  other: 'Diğer belge',
};

const STATUS_TEXT: Record<OnboardingStatus, string> = {
  invited: 'Invited',
  in_progress: 'In progress',
  signed: 'Waiting for Emanet',
  approved: 'Active',
  rejected: 'Not approved',
  cancelled: 'Cancelled',
  expired: 'Expired',
};

/** a•••@bank.com.tr: enough to recognise the address, not to harvest it from a forwarded link. */
export function maskEmail(email: string): string {
  const at = email.lastIndexOf('@');
  if (at < 1) return '•••';
  return `${email.slice(0, 1)}•••${email.slice(at)}`;
}

const notice = (text: string | null) => (text ? `<p class="notice">${esc(text)}</p>` : '');
const error = (text: string | null) => (text ? `<p class="error">${esc(text)}</p>` : '');

export function invitation(
  nav: Nav,
  i: InvitationView,
  state: 'signed_out' | 'wrong_address' | 'ready' | 'taken',
  token: string,
): string {
  const who = data(maskEmail(i.contact_email));
  const action = {
    signed_out: `<p>Sign in, or create an account, with the address the invitation went to: ${who}.</p>
      <p><a class="button" href="/signin?return=${encodeURIComponent(`/join/${token}`)}">Sign in</a></p>`,
    wrong_address: `<p class="error">You’re signed in with an account that doesn’t use ${who}. Sign out and sign in with that address, or add it in your <a href="https://login.2earl.com/account/security">account settings</a>.</p>
      <form method="post" action="/signout"><button class="secondary" type="submit">Sign out</button></form>`,
    ready: `<form method="post" class="actions"><button type="submit">Start</button></form>`,
    taken: `<p class="error">Another account has already started this invitation. Ask the person who did to finish it, or write to iletisim@emanet.dev.</p>`,
  }[state];
  return layout(
    'Invitation',
    nav,
    `<h1>${data(i.company)} is invited to Emanet</h1>
     <p class="lede">You’re invited to set up ${data(i.company)} on Emanet. It takes four steps: your organization, the company’s details, a few documents, and the agreement. We then check everything and activate your account.</p>
     <div class="panel"><dl class="facts">
       <dt>Invited</dt><dd>${data(i.contact_name)}</dd>
       <dt>Link valid until</dt><dd>${day(i.expires_at)}</dd>
     </dl></div>
     ${action}`,
  );
}

export function myOnboardings(nav: Nav, list: Onboarding[]): string {
  return layout(
    'Joining Emanet',
    nav,
    `${pageHead({ title: 'Joining Emanet' })}
     ${card({
       flush: true,
       body: `<div class="table-wrap"><table><thead><tr><th>Company</th><th>Status</th><th>Link valid until</th></tr></thead><tbody>${list
         .map(
           (o) =>
             `<tr><td><a href="/onboarding/${esc(o.id)}">${data(o.details?.legalName ?? o.company)}</a></td><td><span class="status ${o.status}">${STATUS_TEXT[o.status]}</span></td><td>${day(o.expires_at)}</td></tr>`,
         )
         .join('')}</tbody></table></div>`,
     })}`,
  );
}

type Step = 'org' | 'details' | 'documents' | 'agreement';

function stepsDone(o: Onboarding): Record<Step, boolean> {
  const kinds = new Set(o.documents.map((d) => d.kind));
  return {
    org: o.org_id !== null,
    details: o.details !== null,
    documents: REQUIRED_DOCUMENTS.every((k) => kinds.has(k)),
    agreement: o.signed_at !== null,
  };
}

function steps(o: Onboarding, current: Step | null): string {
  const done = stepsDone(o);
  const order: [Step, string][] = [
    ['org', 'Organization'],
    ['details', 'Company details'],
    ['documents', 'Documents'],
    ['agreement', 'Agreement'],
  ];
  const stepIndex = current ? order.findIndex(([k]) => k === current) + 1 : 0;
  const item = ([step, label]: [Step, string], idx: number) => {
    const isCurrent = current === step;
    const isDone = done[step];
    const cls = [isDone ? 'is-done' : '', isCurrent ? 'is-current' : ''].filter(Boolean).join(' ');
    const badge = isDone
      ? `<span class="step-num" aria-hidden="true">${icon('check')}</span>`
      : `<span class="step-num" aria-hidden="true">${String(idx + 1)}</span>`;
    const mark = isDone ? '<span class="done">Done</span>' : '<span class="todo">To do</span>';
    return `<li${cls ? ` class="${cls}"` : ''}${isCurrent ? ' aria-current="step"' : ''}><a href="/onboarding/${esc(o.id)}/${step}">${badge}<span class="step-meta"><span class="step-title">${label}</span>${mark}</span></a></li>`;
  };
  return `<div class="onboarding-nav">
    <div class="onboarding-nav-top">
      <a class="back-link" href="/onboarding/${esc(o.id)}">${icon('undo')}<span>Back to overview</span></a>
      ${stepIndex > 0 ? `<span class="step-counter" translate="no">${esc(L(`Step ${String(stepIndex)} of 4`, `Adım ${String(stepIndex)} / 4`))}</span>` : ''}
    </div>
    <nav aria-label="Onboarding steps">
      <ol class="steps">${order.map(item).join('')}</ol>
    </nav>
  </div>`;
}

const open = (o: Onboarding) => o.status === 'in_progress';

const COMPANY_STEP: Record<CompanyStepKey, [string, string]> = {
  invite: ['Invitation', 'Davet'],
  org: ['Your organization', 'Kuruluşunuz'],
  details: ['Company details', 'Şirket bilgileri'],
  documents: ['Documents', 'Belgeler'],
  agreement: ['The agreement', 'Sözleşme'],
  approve: ['Approval by Emanet', 'Emanet onayı'],
};

/** Whose move, in the company's words. */
function turnText(o: Onboarding): string {
  const texts: Partial<Record<CompanyJourney['phase'], [string, string]>> = {
    open_link: [
      'Your move: open the link in the invitation email.',
      'Sıra sizde: davet e-postasındaki bağlantıyı açın.',
    ],
    org: [
      'Your move: create the company’s organization.',
      'Sıra sizde: şirketin kuruluşunu oluşturun.',
    ],
    details: ['Your move: give the company’s details.', 'Sıra sizde: şirket bilgilerini girin.'],
    documents: ['Your move: upload the documents.', 'Sıra sizde: belgeleri yükleyin.'],
    agreement: [
      'Your move: read and accept the agreement.',
      'Sıra sizde: sözleşmeyi okuyup onaylayın.',
    ],
    agreement_waits: [
      'Emanet is completing its own details in the agreement. You can accept it once that’s done, usually within a working day.',
      'Emanet sözleşmedeki kendi bilgilerini tamamlıyor. Bu bittiğinde, genellikle bir iş günü içinde, onaylayabilirsiniz.',
    ],
    approve: [
      'Emanet is checking your details and documents. Another Emanet admin approves, and you get an email.',
      'Emanet bilgilerinizi ve belgelerinizi kontrol ediyor. Onayı başka bir Emanet yöneticisi verir; size e-posta gelir.',
    ],
  };
  const text = texts[o.journey.phase];
  return text ? esc(L(...text)) : '';
}

function companyStepBody(
  key: CompanyStepKey,
  state: 'done' | 'now' | 'todo',
  o: Onboarding,
): string {
  const kinds = new Set(o.documents.map((d) => d.kind));
  switch (key) {
    case 'invite':
      return `${esc(L('Sent to', 'Gönderildiği adres:'))} ${data(maskEmail(o.contact_email))}`;
    case 'org':
      return esc(
        state === 'done'
          ? L(
              'Created. Your colleagues sign in as its members.',
              'Oluşturuldu. Çalışma arkadaşlarınız onun üyesi olarak girer.',
            )
          : L(
              'A new organization for the company, with you as its owner.',
              'Şirket için, sahibi siz olan yeni bir kuruluş.',
            ),
      );
    case 'details':
      return o.details
        ? data(o.details.legalName)
        : esc(
            L(
              'Legal name, tax number, signatory, invoicing and operations contacts.',
              'Unvan, vergi numarası, imza yetkilisi, fatura ve operasyon iletişim bilgileri.',
            ),
          );
    case 'documents': {
      const missing = REQUIRED_DOCUMENTS.filter((k) => !kinds.has(k));
      return esc(
        missing.length === 0
          ? L('The required documents are uploaded.', 'Gerekli belgeler yüklendi.')
          : `${L('Still needed:', 'Henüz eksik:')} ${missing.map((k) => L(DOCUMENT_LABEL[k], DOCUMENT_LABEL_TR[k])).join(', ')}`,
      );
    }
    case 'agreement':
      return o.signed_at !== null
        ? `${esc(L('Accepted by', 'Onaylayan:'))} ${data(o.signer_name ?? '')} · ${day(o.signed_at)} · <a href="/onboarding/${esc(o.id)}/agreement.txt">${esc(L('Download', 'İndir'))}</a>`
        : esc(
            L(
              'With your fees in Annex 2, accepted electronically by an authorised signatory.',
              'Ücretleriniz Ek 2’de; yetkili imzacı tarafından elektronik olarak onaylanır.',
            ),
          );
    case 'approve':
      return esc(
        state === 'done'
          ? L('Approved. The company is active.', 'Onaylandı. Şirket etkin.')
          : L(
              'Another Emanet admin checks the details and documents and approves. You get an email.',
              'Başka bir Emanet yöneticisi bilgileri ve belgeleri kontrol edip onaylar. Size e-posta gelir.',
            ),
      );
  }
}

/** The six steps, the company's four linked to their forms while the application is open. */
function journeyList(o: Onboarding): string {
  const editable = o.status === 'in_progress';
  return `<ol class="journey" translate="no">${o.journey.steps
    .map((step) => {
      const title = esc(L(...COMPANY_STEP[step.key]));
      const heading =
        step.owner === 'company' && editable
          ? `<a href="/onboarding/${esc(o.id)}/${step.key}">${title}</a>`
          : title;
      const state =
        step.state === 'done'
          ? L('Done', 'Tamam')
          : step.state === 'now'
            ? L('Now', 'Şimdi')
            : L('Later', 'Sonra');
      const continueLink =
        step.state === 'now' && step.owner === 'company' && editable && o.journey.turn === 'company'
          ? `<p><a class="button" href="/onboarding/${esc(o.id)}/${step.key}">${esc(L('Continue', 'Devam et'))}</a></p>`
          : '';
      return `<li class="${step.state}"${step.state === 'now' ? ' aria-current="step"' : ''}>
        <div class="journey-head"><h3>${heading}</h3><span class="journey-owner${step.owner === 'company' ? ' yours' : ''}">${esc(step.owner === 'company' ? L('You', 'Siz') : 'Emanet')}</span><span class="visually-hidden">${esc(state)}</span></div>
        <div class="journey-body"><p>${companyStepBody(step.key, step.state, o)}</p>${continueLink}</div>
      </li>`;
    })
    .join('')}</ol>`;
}

export function overview(nav: Nav, o: Onboarding, message: string | null): string {
  const name = data(o.details?.legalName ?? o.company);
  const j = o.journey;
  const closing = {
    approved: `<p class="lede">${name} is active.</p><p><a class="button" href="/o/${esc(o.org_id ?? '')}">Go to ${name}</a></p>`,
    rejected: `<p class="error">Emanet couldn’t approve this application: ${data(o.decision_reason ?? '')}</p>`,
    cancelled: '<p class="error">Emanet cancelled this invitation.</p>',
    expired:
      '<p class="error">This invitation has expired. Ask Emanet for a new link at iletisim@emanet.dev.</p>',
  } as Partial<Record<OnboardingStatus, string>>;
  const returned =
    o.status === 'in_progress' && o.decision_reason
      ? `<p class="error">Emanet asked for a change: ${data(o.decision_reason)}</p>`
      : '';
  return layout(
    'Joining Emanet',
    nav,
    `${notice(message)}
     <h1>${name}</h1>
     ${closing[o.status] ?? ''}
     ${returned}
     ${
       j.turn === null
         ? ''
         : `<p class="journey-turn ${j.turn === 'company' ? 'yours' : 'theirs'}" translate="no">${icon(j.turn === 'company' ? 'arrow' : 'clock')}<span>${turnText(o)}</span></p>`
     }
     ${j.phase === 'closed' ? '' : journeyList(o)}
     ${o.status === 'in_progress' ? `<p class="hint">Complete the steps by ${day(o.expires_at)}.</p>` : ''}`,
  );
}

export function orgStep(
  nav: Nav,
  o: Onboarding,
  linkedName: string | null,
  message: string | null,
): string {
  return layout(
    'Organization',
    nav,
    `<div class="onboarding-shell">
      ${steps(o, 'org')}
      <header class="onboarding-head">
        <p class="onboarding-eyebrow">${data(o.details?.legalName ?? o.company)}</p>
        <h1>Your organization</h1>
        <p class="lede">Your colleagues sign in to Emanet as members of the company’s organization. You’ll be its owner and can invite them, give roles and require two-step sign-in, in your account settings.</p>
      </header>
      ${error(message)}
      ${
        o.org_id
          ? `<p class="notice">Created: ${linkedName ? data(linkedName) : 'the company’s organization'}. It belongs to this application and can’t be changed.</p>`
          : open(o)
            ? card({
                title: 'Create the company’s organization',
                body: `<p class="hint">Emanet always uses a new organization, made for the company now, with you as its only member. An organization you already have can’t be used: its members and settings weren’t part of this application.</p>
                <form method="post" class="stack" data-validate-form>
                  <label>Organization name <input name="name" required maxlength="100" value="${esc(o.details?.legalName ?? o.company)}"></label>
                  <div><button type="submit">Create organization</button></div>
                </form>`,
              })
            : ''
      }
    </div>`,
  );
}

export function detailsStep(
  nav: Nav,
  o: Onboarding,
  values: Partial<Record<keyof CompanyDetails, string | boolean | null>>,
  message: string | null,
  invalidField: string | null = null,
): string {
  const v = (key: keyof CompanyDetails) => {
    const value = values[key];
    return typeof value === 'string' ? esc(value) : '';
  };
  const field = (opts: {
    key: Exclude<keyof CompanyDetails, 'eInvoice'>;
    label: string;
    attrs?: string;
    hint?: string;
    optional?: boolean;
    span2?: boolean;
    textarea?: boolean;
  }) => {
    const id = `f-${opts.key}`;
    const hintId = `h-${opts.key}`;
    const errId = `err-${opts.key}`;
    const serverInvalid = invalidField === opts.key;
    const errText = FIELD_TEXT[opts.key];
    const describedBy = [opts.hint ? hintId : '', serverInvalid && errText ? errId : '']
      .filter(Boolean)
      .join(' ');
    const commonAttrs = [
      `id="${id}"`,
      `name="${opts.key}"`,
      describedBy ? `aria-describedby="${describedBy}"` : '',
      errText ? `data-error="${errId}"` : '',
      serverInvalid ? 'aria-invalid="true" class="is-server-invalid"' : '',
      opts.attrs ?? '',
    ]
      .filter(Boolean)
      .join(' ');
    const control = opts.textarea
      ? `<textarea ${commonAttrs}>${v(opts.key)}</textarea>`
      : `<input value="${v(opts.key)}" ${commonAttrs}>`;
    return `<div class="field${opts.span2 ? ' span-2' : ''}${serverInvalid ? ' has-server-error' : ''}">
      <div class="field-head">
        <label for="${id}">${opts.label}</label>
        ${opts.optional ? '<span class="field-badge">Optional</span>' : ''}
      </div>
      ${opts.hint ? `<p class="field-hint" id="${hintId}">${opts.hint}</p>` : ''}
      <div class="field-control">${control}${errText ? `<p class="field-error" id="${errId}">${icon('alert')}<span>${esc(errText)}</span></p>` : ''}</div>
    </div>`;
  };
  const editable = open(o);
  const readonly = editable ? '' : ' disabled';
  const companyName = data(o.details?.legalName ?? o.company);
  return layout(
    'Company details',
    nav,
    `<div class="onboarding-shell">
      ${steps(o, 'details')}
      <header class="onboarding-head">
        <p class="onboarding-eyebrow">${companyName}</p>
        <h1>Company details</h1>
        <p class="lede">As on your trade registry and tax records. They go into the agreement and onto Emanet’s invoices.</p>
      </header>
      ${!editable ? '<p class="notice">These details can no longer be edited.</p>' : ''}
      ${message ? `<div class="error form-alert" role="alert">${icon('alert')}<span>${esc(message)}</span></div>` : ''}
      <form method="post" class="onboarding-form" data-validate-form>
        <section class="card form-section">
          <div class="card-head">
            <div class="form-section-head">
              <span class="form-section-icon">${icon('partners')}</span>
              <div>
                <h2>Company</h2>
                <p>Trade registry, tax identity, and official address.</p>
              </div>
            </div>
          </div>
          <fieldset class="card-body form-fieldset"${readonly}>
            <legend class="visually-hidden">Company</legend>
            <div class="form-grid">
              ${field({
                key: 'legalName',
                label: 'Legal name',
                attrs: 'required maxlength="200" autocomplete="organization" enterkeyhint="next"',
                hint: 'e.g. Örnek Bankası A.Ş.',
                span2: true,
              })}
              ${field({
                key: 'vkn',
                label: 'Tax number (VKN)',
                attrs:
                  'required inputmode="numeric" pattern="[0-9]{10,11}" maxlength="11" autocorrect="off" autocapitalize="none" spellcheck="false" enterkeyhint="next"',
                hint: '10 digits, or 11 for a sole proprietor',
              })}
              ${field({
                key: 'taxOffice',
                label: 'Tax office',
                attrs: 'required maxlength="100" enterkeyhint="next"',
                hint: 'e.g. Büyük Mükellefler',
              })}
              ${field({
                key: 'mersis',
                label: 'MERSİS number',
                attrs:
                  'inputmode="numeric" pattern="[0-9]{16}" maxlength="16" autocorrect="off" autocapitalize="none" spellcheck="false" enterkeyhint="next"',
                hint: '16 digits',
                optional: true,
              })}
              ${field({
                key: 'kep',
                label: 'KEP address',
                attrs:
                  'type="email" maxlength="254" autocorrect="off" autocapitalize="none" spellcheck="false" enterkeyhint="next"',
                hint: 'For formal notices',
                optional: true,
              })}
              ${field({
                key: 'address',
                label: 'Registered address',
                attrs: 'required maxlength="400" rows="3" autocomplete="street-address"',
                span2: true,
                textarea: true,
              })}
              <div class="field span-2">
                <label class="check-card" for="f-eInvoice">
                  <input id="f-eInvoice" type="checkbox" name="eInvoice" value="1"${values.eInvoice === true || values.eInvoice === '1' ? ' checked' : ''}>
                  <span class="check-card-copy">
                    <strong>The company is registered for e-invoice (e-Fatura)</strong>
                    <span>Emanet issues e-Fatura when registered, otherwise e-Arşiv.</span>
                  </span>
                </label>
              </div>
            </div>
          </fieldset>
        </section>

        <section class="card form-section">
          <div class="card-head">
            <div class="form-section-head">
              <span class="form-section-icon">${icon('reviews')}</span>
              <div>
                <h2>Who signs</h2>
                <p>The authorised signatory named on the signature circular.</p>
              </div>
            </div>
          </div>
          <fieldset class="card-body form-fieldset"${readonly}>
            <legend class="visually-hidden">Who signs</legend>
            <div class="form-grid">
              ${field({
                key: 'signatoryName',
                label: 'Full name',
                attrs: 'required maxlength="120" autocomplete="name" enterkeyhint="next"',
                hint: 'as on the signature circular',
              })}
              ${field({
                key: 'signatoryTitle',
                label: 'Title',
                attrs:
                  'required maxlength="120" autocomplete="organization-title" enterkeyhint="next"',
                hint: 'e.g. Deputy General Manager',
              })}
            </div>
          </fieldset>
        </section>

        <section class="card form-section">
          <div class="card-head">
            <div class="form-section-head">
              <span class="form-section-icon">${icon('mail')}</span>
              <div>
                <h2>Contacts</h2>
                <p>Where Emanet sends invoices and day-to-day operational notices.</p>
              </div>
            </div>
          </div>
          <fieldset class="card-body form-fieldset"${readonly}>
            <legend class="visually-hidden">Contacts</legend>
            <div class="form-grid">
              ${field({
                key: 'billingEmail',
                label: 'Invoices to',
                attrs:
                  'type="email" required maxlength="254" autocomplete="email" autocorrect="off" autocapitalize="none" spellcheck="false" enterkeyhint="next"',
              })}
              ${field({
                key: 'operationsName',
                label: 'Operations contact',
                attrs: 'required maxlength="120" enterkeyhint="next"',
              })}
              ${field({
                key: 'operationsEmail',
                label: 'Operations email',
                attrs:
                  'type="email" required maxlength="254" autocomplete="email" autocorrect="off" autocapitalize="none" spellcheck="false" enterkeyhint="next"',
              })}
              ${field({
                key: 'operationsPhone',
                label: 'Operations phone',
                attrs: 'type="tel" required maxlength="20" autocomplete="tel" enterkeyhint="done"',
                hint: '+90 212 555 00 00',
              })}
            </div>
          </fieldset>
        </section>

        <div class="form-actions-bar">
          <a class="button secondary" href="/onboarding/${esc(o.id)}">Back to overview</a>
          ${editable ? `<button type="submit"><span>Save and continue</span>${icon('arrow')}</button>` : ''}
        </div>
      </form>
    </div>`,
  );
}

export function documentsStep(nav: Nav, o: Onboarding, message: string | null): string {
  const have = new Set(o.documents.map((d) => d.kind));
  const missing = REQUIRED_DOCUMENTS.filter((k) => !have.has(k));
  const canUpload = o.status === 'in_progress' || o.status === 'signed';
  return layout(
    'Documents',
    nav,
    `<div class="onboarding-shell">
      ${steps(o, 'documents')}
      <header class="onboarding-head">
        <p class="onboarding-eyebrow">${data(o.details?.legalName ?? o.company)}</p>
        <h1>Documents</h1>
        <p class="lede">Emanet needs the signature circular (imza sirküleri) of the person who signs and the company’s tax certificate (vergi levhası). Add the Trade Registry Gazette if the signatory’s authority is there. PDF, JPEG or PNG, up to 10 MB each.</p>
      </header>
      ${error(message)}
      ${missing.length ? `<div class="panel"><p class="hint">Still needed:</p><ul class="plain">${missing.map((k) => `<li>${DOCUMENT_LABEL[k]}</li>`).join('')}</ul></div>` : ''}
      ${
        o.documents.length
          ? card({
              title: 'Uploaded documents',
              count: String(o.documents.length),
              flush: true,
              body: `<div class="table-wrap"><table><thead><tr><th>Document</th><th>File</th><th>Added</th></tr></thead><tbody>${o.documents
                .map(
                  (d) =>
                    `<tr><td>${DOCUMENT_LABEL[d.kind]}</td><td>${data(d.file_name)}</td><td>${day(d.uploaded_at)}</td></tr>`,
                )
                .join('')}</tbody></table></div>`,
            })
          : '<p class="panel">No documents yet.</p>'
      }
      ${
        canUpload
          ? card({
              title: 'Upload a document',
              body: `<form method="post" enctype="multipart/form-data" class="stack">
                <label>Kind <select name="kind" required>${DOCUMENT_KINDS.map(
                  (k) => `<option value="${k}">${DOCUMENT_LABEL[k]}</option>`,
                ).join('')}</select></label>
                ${picker({
                  kind: 'document',
                  id: 'pick-document',
                  name: 'file',
                  label: 'File',
                  button: 'Choose the file',
                  accept: 'application/pdf,image/jpeg,image/png',
                  maxBytes: MAX_DOCUMENT_BYTES,
                  hint: 'A PDF, or a photo or scan as JPEG or PNG; at most 10 MB.',
                })}
                <div><button type="submit" data-picker-submit>Upload</button></div>
              </form>`,
            })
          : ''
      }
      ${open(o) && !missing.length ? `<div class="form-actions-bar"><a class="button secondary" href="/onboarding/${esc(o.id)}">Back to overview</a><a class="button" href="/onboarding/${esc(o.id)}/agreement"><span>Continue to the agreement</span>${icon('arrow')}</a></div>` : ''}
    </div>`,
  );
}

export function agreementStep(
  nav: Nav,
  o: Onboarding,
  contract: RenderedContract | null,
  fresh: boolean,
  message: string | null,
): string {
  const ready = o.org_id !== null && o.details !== null;
  const prices = o.price_list
    ? `<div class="panel"><h2>Your fees (Annex 2)</h2><dl class="facts"><dt>Any vehicle</dt><dd>${lira(o.price_list.default_kurus)}</dd>${o.price_list.rules
        .map(
          (r) =>
            `<dt>${data([r.make, r.model].filter(Boolean).join(' ') || '—')}${r.year_from !== undefined || r.year_to !== undefined ? ` ${data(`${r.year_from === undefined ? '' : String(r.year_from)}–${r.year_to === undefined ? '' : String(r.year_to)}`)}` : ''}</dt><dd>${lira(r.fee_kurus)}</dd>`,
        )
        .join(
          '',
        )}</dl><p class="hint">Charged only for vehicles delivered to a custodian car park, plus VAT.</p></div>`
    : '';
  const text = contract
    ? `<article class="contract" lang="tr" translate="no">${contract.sections
        .map(
          (s) =>
            `<section><h3>${esc(s.title)}</h3>${s.paragraphs.map((p) => `<p>${esc(p)}</p>`).join('')}</section>`,
        )
        .join('')}</article>
       <div class="contract-meta"><p class="hint">Version ${data(contract.version)} · SHA-256 ${data(contract.sha256)}. The agreement is in Turkish, the language that governs it.</p><div class="actions noprint">${copyBtn(contract.sha256)}<a class="button secondary" href="/onboarding/${esc(o.id)}/agreement.txt">${icon('download')}<span>Download text</span></a></div></div>`
    : '';
  const signForm =
    o.status === 'in_progress' && contract && o.details && !contract.final
      ? '<p class="notice">Emanet is completing its own details in the agreement. You can read it now and accept it once that’s done, usually within a working day.</p>'
      : o.status === 'in_progress' && contract && o.details
        ? fresh
          ? `<form method="post" class="stack">
         <input type="hidden" name="version" value="${esc(contract.version)}">
         <input type="hidden" name="sha256" value="${esc(contract.sha256)}">
         <div class="grid2">
           <label>Your full name <input name="name" required maxlength="120" value="${esc(o.details.signatoryName)}" autocomplete="name"></label>
           <label>Your title <input name="title" required maxlength="120" value="${esc(o.details.signatoryTitle)}"></label>
         </div>
         <label class="inline"><input type="checkbox" name="authorised" value="1" required> <span>I am authorised to bind ${data(o.details.legalName)}, as shown by the signature circular I uploaded.</span></label>
         <label class="inline"><input type="checkbox" name="accept" value="1" required> <span>I have read the agreement and its annexes and accept them for the company.</span></label>
         <div><button type="submit">Accept the agreement</button></div>
       </form>`
          : `<p>To accept, confirm it’s you with your second sign-in step.</p>
           <p><a class="button" href="/signin?second_factor=1&amp;return=${encodeURIComponent(`/onboarding/${o.id}/agreement`)}">Confirm and continue</a></p>`
        : '';
  return layout(
    'Agreement',
    nav,
    `<div class="onboarding-shell">
      ${steps(o, 'agreement')}
      <header class="onboarding-head">
        <p class="onboarding-eyebrow">${data(o.details?.legalName ?? o.company)}</p>
        <h1>The Emanet service agreement</h1>
        ${
          !ready
            ? '<p class="lede">Link your organization and give the company’s details first: the agreement is written with them.</p>'
            : o.signed_at === null
              ? '<p class="lede">Read it through, with the fees in Annex 2. Accepting here is a binding electronic acceptance; Emanet keeps the exact text, your name, title, time and IP address. If the company also wants a wet-signed copy, download the text, sign it and upload it as a document.</p>'
              : ''
        }
      </header>
      ${error(message)}
      ${
        ready && o.signed_at !== null
          ? `<p class="notice">Accepted by ${data(o.signer_name ?? '')} (${data(o.signer_title ?? '')}) on ${day(o.signed_at)}.</p>
             <p><a class="button secondary" href="/onboarding/${esc(o.id)}/agreement.txt">Download the accepted agreement</a></p>`
          : ''
      }
      ${o.signed_at === null ? prices : ''}
      ${o.signed_at === null ? text : ''}
      ${signForm}
    </div>`,
  );
}

export const ERROR_TEXT: Record<string, string> = {
  not_found:
    'This invitation link doesn’t work. It may have been replaced by a newer one; use the link in the latest email from Emanet.',
  expired: 'This invitation has expired. Ask Emanet for a new link at iletisim@emanet.dev.',
  claimed_by_another: 'Another account has already started this invitation.',
  not_editable: 'This step can’t be changed any more.',
  invalid_org: 'Choose an organization.',
  org_in_use: 'That organization is already used by another company’s application.',
  partner_exists: 'That organization already uses Emanet.',
  account_deleted: 'This account was deleted. Sign in with another account.',
  org_locked: 'This application already has its organization. It can’t be changed.',
  invalid_details: 'A field isn’t valid. Check it and try again.',
  invalid_name: 'Enter a name for the organization.',
  full: 'Your account is in as many organizations as it can be. Leave one in your account settings.',
  wrong_address: 'Your account doesn’t use the address the invitation went to.',
  not_staff: 'This invitation can’t create an organization. Write to iletisim@emanet.dev.',
  no_account: 'Your account isn’t active.',
  details_missing: 'Give the company’s details first.',
  org_missing: 'Link your organization first.',
  contract_changed:
    'The agreement changed since you opened it (for example, the details were edited). Read it again and accept.',
  not_authorised: 'Confirm that you may bind the company.',
  invalid_signer: 'Enter your full name and title.',
  provider_incomplete: 'Emanet is completing its own details in the agreement. Try again shortly.',
  too_many_documents: 'That’s as many documents as an application can have.',
  file_type: 'Upload a PDF, JPEG or PNG.',
  file_size: 'The file is larger than 10 MB.',
  file_missing: 'Choose a file.',
};

export const FIELD_TEXT: Record<string, string> = {
  legalName: 'Enter the company’s legal name.',
  address: 'Enter the registered address.',
  taxOffice: 'Enter the tax office.',
  vkn: 'The tax number has 10 digits (11 for a person).',
  mersis: 'The MERSİS number has 16 digits.',
  kep: 'The KEP address isn’t an email address.',
  signatoryName: 'Enter the signatory’s first and last name.',
  signatoryTitle: 'Enter the signatory’s title.',
  billingEmail: 'The invoice address isn’t an email address.',
  operationsName: 'Enter the operations contact’s name.',
  operationsEmail: 'The operations email isn’t an email address.',
  operationsPhone: 'Enter a phone number with its area code.',
};

export const onboardingError = (error: string, detail?: string) =>
  (error === 'invalid_details' && detail ? FIELD_TEXT[detail] : undefined) ??
  ERROR_TEXT[error] ??
  'That didn’t work. Try again.';
