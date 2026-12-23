import { picker } from './picker';
import { MAX_FILE_BYTES, MAX_FILES } from './attachments';
import type {
  Ticket,
  TicketThread,
  CaseDocument,
  CaseDocumentKind,
  InvoiceLine,
  PartnerInvoice,
  PartnerUninvoiced,
  Report,
  TimelineEvent,
} from './core';
import { dateText, isoTurkey } from './dates';
import { fileSize } from './attachments';
import { card, pageHead, stat, stats, tabs } from './dash';
import { icon, scene } from './icons';
import { invoiceSheet, invoiceTitle } from './invoice-print';
import { copyBtn, crumbs, data, day, esc, L, layout, lira, moment, plate, type Nav } from './pages';

/**
 * A partner's view of what happened (docs/DESIGN.md §5): a case's timeline and custody
 * documents, invoices, and the monthly report. No agent is ever named.
 */

const EVENT_LABEL: Record<TimelineEvent, string> = {
  created: 'Added',
  updated: 'Changed',
  identity_accepted: 'Vehicle checked by Emanet',
  identity_rejected: 'Not accepted by Emanet',
  withdrawn: 'Withdrawn',
  expired: 'Expired',
  delivered: 'In custody',
};

export const DOCUMENT_LABEL: Record<CaseDocumentKind, string> = {
  yediemin_receipt: 'Custodian’s receipt',
  tow_report: 'Tow report',
  police_report: 'Police report',
  yediemin_vehicle: 'Vehicle at the custodian',
  scene: 'Where it was found',
};

/** The timeline and, once delivered, the documents: shown on a case's page. */
export function caseExtras(
  orgId: string,
  caseId: string,
  events: { event: TimelineEvent; at: number }[],
  documents: CaseDocument[],
  canAsk: boolean,
  /** The company's own reference: what a question about this case is titled with. */
  ref = caseId,
): { main: string; ask: string } {
  const timeline = events.length
    ? card({
        title: 'What happened',
        count: String(events.length),
        body: `<ol class="timeline">${events
          .map(
            (e) =>
              `<li class="tl-${e.event}">${moment(e.at)} <span>${EVENT_LABEL[e.event]}</span></li>`,
          )
          .join('')}</ol>`,
      })
    : '';
  // data-view: public/app.js opens the document over this page where the screen has room for it.
  // No thumbnails: core records every look at a document, so none is fetched before it is opened.
  const docs = documents.length
    ? `<section class="card flush"><div class="card-head"><h2>Custody documents <span class="count" translate="no">${String(documents.length)}</span></h2></div><div class="card-body"><div class="table-wrap"><table><thead><tr><th>Document</th><th>Taken</th><th>SHA-256</th></tr></thead><tbody>${documents
        .map(
          (d) =>
            `<tr><td><a href="/o/${esc(orgId)}/cases/${esc(caseId)}/documents/${esc(d.id)}" data-view>${DOCUMENT_LABEL[d.kind]}</a></td><td>${d.taken_at === null ? '—' : moment(d.taken_at)}</td><td><span class="copy-inline"><code translate="no">${esc(d.sha256.slice(0, 16))}…</code>${copyBtn(d.sha256)}</span></td></tr>`,
        )
        .join('')}</tbody></table></div></div>
       <div class="card-foot"><span>Accepted by Emanet when it confirmed the delivery. Each file’s SHA-256 lets you check that it hasn’t changed since.</span></div></section>`
    : '';
  const ask = !canAsk
    ? ''
    : `<a class="button secondary noprint" href="/o/${esc(orgId)}/support/new?category=case&amp;about=${encodeURIComponent(ref)}">${icon('mail')}<span>Ask Emanet about this case</span></a>`;
  return { main: timeline + docs, ask };
}

const INVOICE_STATUS: Record<PartnerInvoice['status'], string> = {
  issued: 'To pay',
  paid: 'Paid',
  cancelled: 'Cancelled',
};

const liraInput = (kurus: number) => (kurus / 100).toFixed(2).replace(/\.00$/, '');

export interface InvoiceListOptions {
  uninvoiced?: PartnerUninvoiced | null;
  filter?: 'all' | 'unpaid' | 'notified' | 'paid';
  canWrite?: boolean;
  error?: string | null;
}

export function invoiceList(
  nav: Nav,
  invoices: PartnerInvoice[],
  options: InvoiceListOptions = {},
): string {
  const org = nav.org;
  if (!org) throw new Error('invoiceList needs an organization');
  const filter = options.filter ?? 'all';
  const canWrite = options.canWrite ?? false;
  const uninvoiced = options.uninvoiced ?? null;
  const open = invoices.filter((i) => i.status === 'issued');
  const notified = open.filter((i) => i.payment_notice_at != null);
  const paid = invoices.filter((i) => i.status === 'paid');
  const due = open.reduce((sum, i) => sum + Math.max(0, i.total_kurus - i.paid_kurus), 0);
  const filtered =
    filter === 'unpaid'
      ? open
      : filter === 'notified'
        ? notified
        : filter === 'paid'
          ? paid
          : invoices;

  const readyToInvoice =
    uninvoiced && uninvoiced.count > 0
      ? card({
          id: 'ready-to-invoice',
          title: `<span translate="no">${esc(L('Delivered vehicles ready to invoice', 'Faturalandırılmayı bekleyen yediemin araçları'))}</span>`,
          count: String(uninvoiced.count),
          body: `<p class="hint" translate="no">${esc(
            L(
              'These vehicles reached custody (yediemin) and are not on an invoice yet. You can create an invoice now (optionally with its e-Fatura number) or wait for Emanet to issue it.',
              'Bu araçlar yediemine teslim edildi ve henüz faturalandırılmadı. İsterseniz e-Fatura numarasıyla şimdi fatura oluşturabilir veya Emanet’in kesmesini bekleyebilirsiniz.',
            ),
          )}</p>
          <div class="table-wrap"><table><thead><tr><th translate="no">${esc(L('Plate', 'Plaka'))}</th><th translate="no">${esc(L('Your reference', 'Referansınız'))}</th><th translate="no">${esc(L('In custody', 'Yediemin tarihi'))}</th><th class="num" translate="no">${esc(L('Fee (net)', 'Ücret (KDV hariç)'))}</th></tr></thead><tbody>${uninvoiced.cases
            .map(
              (c) =>
                `<tr><td><a href="/o/${esc(org.id)}/cases/${esc(c.case_id)}">${c.plate ? plate(c.plate) : '—'}</a></td><td>${data(c.external_ref)}</td><td>${day(c.delivered_at)}</td><td class="num">${lira(c.fee_kurus)}</td></tr>`,
            )
            .join('')}</tbody></table></div>
          ${
            canWrite
              ? `<form method="post" action="/o/${esc(org.id)}/invoices" class="invoice-create-form" translate="no">
                  <label>${esc(L('e-Fatura number (optional)', 'e-Fatura numarası (isteğe bağlı)'))}
                    <input name="number" maxlength="32" autocomplete="off" translate="no" placeholder="${esc(L('e.g. GIB2026000000001 — or leave blank', 'Örn. GIB2026000000001 — boş bırakılabilir'))}">
                  </label>
                  <button type="submit">${icon('plus')}<span>${esc(L('Create invoice', 'Fatura oluştur'))}</span></button>
                </form>`
              : ''
          }`,
        })
      : canWrite
        ? `<div class="billing-guide-bar" translate="no">
             <span>${esc(
               L(
                 'All delivered vehicles are invoiced. When a vehicle reaches custody (yediemin), you can create its invoice here with an e-Fatura number or notify payment on any open invoice below (or via API).',
                 'Yediemine teslim edilen tüm araçlar faturalandırıldı. Yeni bir araç yediemine teslim edildiğinde buradan e-Fatura numarasıyla fatura oluşturabilir, açık faturalarınız için ödeme bildirimi gönderebilirsiniz (arayüz veya API).',
               ),
             )}</span>
             <a class="button secondary btn-sm" href="/docs/api#notify-invoice-payment">${icon('code')}<span>${esc(L('Invoice API', 'Fatura API'))}</span></a>
           </div>`
        : '';

  const tabsHtml =
    invoices.length > 0
      ? tabs('Invoices', [
          {
            href: `/o/${esc(org.id)}/invoices`,
            label: `<span translate="no">${esc(L('All', 'Tümü'))}</span>`,
            count: invoices.length,
            current: filter === 'all',
          },
          {
            href: `/o/${esc(org.id)}/invoices?status=unpaid`,
            label: `<span translate="no">${esc(L('Unpaid', 'Ödenmemiş'))}</span>`,
            count: open.length,
            current: filter === 'unpaid',
          },
          {
            href: `/o/${esc(org.id)}/invoices?status=notified`,
            label: `<span translate="no">${esc(L('Payment notified', 'Ödeme bildirildi'))}</span>`,
            count: notified.length,
            current: filter === 'notified',
          },
          {
            href: `/o/${esc(org.id)}/invoices?status=paid`,
            label: `<span translate="no">${esc(L('Paid', 'Ödendi'))}</span>`,
            count: paid.length,
            current: filter === 'paid',
          },
        ])
      : '';

  return layout(
    'Invoices',
    { ...nav, current: 'invoices' },
    `${pageHead({
      title: 'Invoices',
      lede: 'One invoice per period for the vehicles that reached custody, due within 15 days. The e-invoice itself comes through the e-Fatura system.',
      ...(invoices.length
        ? {
            actions: `<a class="button secondary" href="/o/${esc(org.id)}/invoices.csv">${icon('download')}<span>Download all invoices (CSV)</span></a>`,
          }
        : {}),
    })}
     ${options.error ? `<p class="error" role="alert" translate="no">${esc(options.error)}</p>` : ''}
     ${readyToInvoice}
     ${
       invoices.length
         ? `${stats([
             stat({
               label: 'To pay',
               value: lira(due),
               tone: open.length ? 'wait' : 'quiet',
               note: `${String(open.length)} open`,
             }),
             stat({
               label: `<span translate="no">${esc(L('Awaiting verification', 'Doğrulama bekliyor'))}</span>`,
               value: String(notified.length),
               tone: notified.length ? 'info' : 'quiet',
               note: `<span translate="no">${esc(L('Payment notices sent', 'Ödeme bildirimi gönderilen'))}</span>`,
             }),
             stat({
               label: 'Paid',
               value: lira(paid.reduce((sum, i) => sum + i.total_kurus, 0)),
               tone: 'quiet',
             }),
             stat({
               label: 'Vehicles invoiced',
               value: String(invoices.reduce((sum, i) => sum + i.cases, 0)),
               tone: 'quiet',
             }),
           ])}
           ${tabsHtml}
           ${card({
             title: 'All invoices',
             count: String(filtered.length),
             flush: true,
             body: filtered.length
               ? `<div class="table-wrap"><table><thead><tr><th>Issued</th><th>Number</th><th class="num">Vehicles</th><th class="num">Total</th><th class="num" translate="no">${esc(L('Remaining', 'Kalan'))}</th><th>Status</th><th></th></tr></thead><tbody>${filtered
                   .map((i) => {
                     const remaining = Math.max(0, i.total_kurus - i.paid_kurus);
                     const noticeBadge =
                       i.status === 'issued' && i.payment_notice_at != null
                         ? ` <span class="status active" translate="no">${esc(L('Payment notified', 'Ödeme bildirildi'))}</span>`
                         : '';
                     const actionLink =
                       i.status === 'issued' && canWrite
                         ? `<a class="button secondary btn-sm" href="/o/${esc(org.id)}/invoices/${esc(i.id)}#payment-notice" translate="no">${esc(
                             i.payment_notice_at != null
                               ? L('View notice', 'Bildirimi gör')
                               : L('Notify payment', 'Ödeme bildir'),
                           )}</a>`
                         : `<a class="button secondary btn-sm" href="/o/${esc(org.id)}/invoices/${esc(i.id)}" translate="no">${esc(L('View', 'Aç'))}</a>`;
                     return `<tr><td><a href="/o/${esc(org.id)}/invoices/${esc(i.id)}">${day(i.issued_at)}</a></td><td>${i.number ? data(i.number) : `<span class="hint" translate="no">${esc(L('Not set yet', 'Henüz girilmedi'))}</span>`}</td><td class="num" translate="no">${String(i.cases)}</td><td class="num">${lira(i.total_kurus)}</td><td class="num">${lira(remaining)}</td><td><span class="status ${i.status}">${INVOICE_STATUS[i.status]}</span>${noticeBadge}</td><td class="num">${actionLink}</td></tr>`;
                   })
                   .join('')}</tbody></table></div>`
               : `<p class="panel" translate="no">${esc(L('No invoices match this filter.', 'Bu filtrede fatura yok.'))}</p>`,
           })}`
         : `<div class="panel empty">${scene('documents')}<p>No invoices yet. You pay only for vehicles that reach custody.</p></div>`
     }`,
  );
}

export interface InvoiceDetailOptions {
  canWrite?: boolean;
  now?: number;
  /** The company's registered name, for the printed document. */
  buyer?: string;
  done?: string | null;
  error?: string | null;
}

export function invoiceDetail(
  nav: Nav,
  invoice: PartnerInvoice & { lines: InvoiceLine[] },
  options: InvoiceDetailOptions = {},
): string {
  const org = nav.org;
  if (!org) throw new Error('invoiceDetail needs an organization');
  const canWrite = options.canWrite ?? org.role !== 'auditor';
  const now = options.now ?? Math.floor(Date.now() / 1000);
  const remaining = Math.max(0, invoice.total_kurus - invoice.paid_kurus);
  const doneMsg =
    options.done === 'invoice_created'
      ? L(
          'Invoice created. Emanet Merkez has been notified.',
          'Fatura oluşturuldu. Emanet Merkez’e bildirim gönderildi.',
        )
      : options.done === 'number_saved'
        ? L('e-Fatura number saved.', 'e-Fatura numarası kaydedildi.')
        : options.done === 'payment_notified'
          ? L(
              'Payment notice sent to Emanet Merkez. The invoice will be marked Paid once Emanet verifies the transfer in the bank.',
              'Ödeme bildirimi Emanet Merkez’e iletildi. Emanet banka hareketini doğruladığında fatura Ödendi olarak işaretlenir.',
            )
          : null;

  const actions = `<a class="button secondary noprint" href="/o/${esc(org.id)}/invoices/${esc(invoice.id)}/lines.csv">${icon('download')}<span>Download the vehicles (CSV)</span></a>
    <button type="button" class="secondary noprint" data-print>${icon('file')}<span>Print or save as PDF</span></button>
    ${org.role === 'auditor' ? '' : `<a class="button secondary noprint" href="/o/${esc(org.id)}/support/new?category=invoice&amp;about=${encodeURIComponent(invoice.number ?? invoice.id)}">${icon('mail')}<span>Ask about this invoice</span></a>`}`;

  const numberForm =
    invoice.status === 'issued' && canWrite
      ? `<form method="post" action="/o/${esc(org.id)}/invoices/${esc(invoice.id)}/number" class="inline-form noprint" translate="no">
           <label>${esc(L(invoice.number ? 'Update e-Fatura number' : 'Record e-Fatura number', invoice.number ? 'e-Fatura numarasını güncelle' : 'e-Fatura numarası ekle'))}
             <input name="number" required maxlength="32" autocomplete="off" translate="no" value="${esc(invoice.number ?? '')}" placeholder="${esc(L('e.g. GIB2026000000001', 'Örn. GIB2026000000001'))}">
           </label>
           <button type="submit" class="secondary">${esc(L('Save e-Fatura no.', 'Numarayı kaydet'))}</button>
         </form>`
      : '';

  const paymentForm = (isUpdate: boolean) =>
    `<form method="post" action="/o/${esc(org.id)}/invoices/${esc(invoice.id)}/payment-notice" class="stack" translate="no">
       <div class="grid2">
         <label>${esc(L('Bank reference (EFT / Havale / Dekont no)', 'Banka referansı (EFT / Havale / Dekont no)'))}
           <input name="bank_ref" required minlength="3" maxlength="100" autocomplete="off" translate="no" value="${esc(invoice.payment_notice_ref ?? '')}" placeholder="${esc(L('e.g. EFT-2026-001234', 'Örn. EFT-2026-001234'))}">
         </label>
         <label>${esc(L('Amount sent (₺)', 'Gönderilen tutar (₺)'))}
           <input name="amount" inputmode="decimal" translate="no" value="${esc(liraInput(invoice.payment_notice_amount_kurus ?? remaining))}" placeholder="${esc(liraInput(remaining))}">
         </label>
         <label>${esc(L('Payment date', 'Ödeme tarihi'))}
           <input name="value_date" type="date" translate="no" value="${esc(invoice.payment_notice_value_date ?? isoTurkey(now))}">
         </label>
         <label>${esc(L('Note (optional)', 'Not (isteğe bağlı)'))}
           <input name="note" maxlength="300" translate="no" value="${esc(invoice.payment_notice_note ?? '')}" placeholder="${esc(L('Bank name or transfer note', 'Banka adı veya açıklama'))}">
         </label>
       </div>
       <div class="actions">
         <button type="submit">${icon('check')}<span>${esc(
           isUpdate
             ? L('Update payment notice', 'Ödeme bildirimini güncelle')
             : L('Inform Emanet that this invoice is paid', 'Ödeme yapıldığını Emanet’e bildir'),
         )}</span></button>
       </div>
     </form>`;

  const paymentNoticeSection =
    invoice.status === 'issued'
      ? card({
          id: 'payment-notice',
          title: `<span translate="no">${esc(L('Payment notice', 'Ödeme bildirimi'))}</span>`,
          body:
            invoice.payment_notice_at != null
              ? `<div class="notice-box" translate="no">
                   <p><strong>${esc(L('Payment notice sent — awaiting Emanet bank verification', 'Ödeme bildirimi iletildi — Emanet banka doğrulaması bekleniyor'))}</strong></p>
                   <dl class="facts">
                     <dt>${esc(L('Reported at', 'Bildirim zamanı'))}</dt><dd>${moment(invoice.payment_notice_at)}</dd>
                     <dt>${esc(L('Bank reference', 'Banka referansı'))}</dt><dd><span class="copy-inline"><code>${esc(invoice.payment_notice_ref ?? '')}</code>${copyBtn(invoice.payment_notice_ref ?? '')}</span></dd>
                     <dt>${esc(L('Reported amount', 'Bildirilen tutar'))}</dt><dd>${lira(invoice.payment_notice_amount_kurus ?? remaining)}</dd>
                     ${invoice.payment_notice_value_date ? `<dt>${esc(L('Payment date', 'Ödeme tarihi'))}</dt><dd>${esc(invoice.payment_notice_value_date)}</dd>` : ''}
                     ${invoice.payment_notice_note ? `<dt>${esc(L('Note', 'Not'))}</dt><dd>${esc(invoice.payment_notice_note)}</dd>` : ''}
                   </dl>
                   <p class="hint">${esc(
                     L(
                       'Only Emanet Merkez marks an invoice as Paid after matching your bank transfer. You will receive an email and an invoice.paid webhook as soon as it is confirmed.',
                       'Faturayı yalnızca Emanet Merkez, banka hareketinizi eşleştirdikten sonra Ödendi olarak işaretler. Onaylandığında e-posta ve invoice.paid webhook bildirimi alırsınız.',
                     ),
                   )}</p>
                 </div>
                 ${
                   canWrite
                     ? `<details class="noprint" translate="no"><summary>${esc(L('Update payment reference or details', 'Banka referansını veya bilgileri güncelle'))}</summary>${paymentForm(true)}</details>`
                     : ''
                 }`
              : canWrite
                ? `<p class="hint" translate="no">${esc(
                    L(
                      'Once you send the bank transfer for these delivered vehicles, let Emanet know here (or via POST /api/v1/invoices/{id}/payment-notice). Only Emanet Merkez marks the invoice Paid after confirming receipt in the bank.',
                      'Yediemine teslim edilen bu araçların ödemesini yaptığınızda buradan (veya POST /api/v1/invoices/{id}/payment-notice API’siyle) Emanet’e bildirin. Fatura yalnızca Emanet Merkez banka hareketini doğruladıktan sonra Ödendi olur.',
                    ),
                  )}</p>
                   ${paymentForm(false)}`
                : `<p class="hint" translate="no">${esc(
                    L(
                      'No payment notice has been sent for this invoice yet.',
                      'Bu fatura için henüz ödeme bildirimi gönderilmedi.',
                    ),
                  )}</p>`,
        })
      : '';

  return layout(
    invoiceTitle(invoice, dateText(invoice.issued_at)),
    { ...nav, current: 'invoices' },
    `${doneMsg ? `<p class="notice" role="status" translate="no">${esc(doneMsg)}</p>` : ''}
     ${options.error ? `<p class="error" role="alert" translate="no">${esc(options.error)}</p>` : ''}
     ${pageHead({
       above: crumbs([
         `<a href="/o/${esc(org.id)}/invoices">Invoices</a>`,
         invoice.number ? data(invoice.number) : day(invoice.issued_at),
       ]),
       title: `Invoice of ${day(invoice.issued_at)}`,
       badge: `<span class="status ${invoice.status}">${INVOICE_STATUS[invoice.status]}</span>${
         invoice.status === 'issued' && invoice.payment_notice_at != null
           ? ` <span class="status active" translate="no">${esc(L('Payment notified', 'Ödeme bildirildi'))}</span>`
           : ''
       }`,
       actions,
     })}
     ${card({
       title: 'Summary',
       body: `<dl class="facts">
         <dt>Number</dt><dd>${invoice.number ? `<span class="copy-inline">${data(invoice.number)}${copyBtn(invoice.number)}</span>` : 'Not issued by e-Fatura yet'}</dd>
         <dt>Net</dt><dd>${lira(invoice.net_kurus)}</dd>
         <dt>VAT</dt><dd>${lira(invoice.kdv_kurus)}</dd>
         ${
           invoice.kdv_withheld_kurus
             ? `<dt>VAT you withhold (tevkifat)</dt><dd>${lira(invoice.kdv_withheld_kurus)} <span translate="no">(${String(invoice.kdv_withholding_tenths ?? 0)}/10)</span></dd>`
             : ''
         }
         <dt>To pay Emanet</dt><dd>${lira(invoice.total_kurus)}</dd>
         <dt>Paid</dt><dd>${lira(invoice.paid_kurus)}</dd>
         <dt translate="no">${esc(L('Remaining', 'Kalan'))}</dt><dd>${lira(remaining)}</dd>
         <dt>Status</dt><dd><span class="status ${invoice.status}">${INVOICE_STATUS[invoice.status]}</span></dd>
       </dl>
       ${numberForm}
       ${invoice.kdv_withheld_kurus ? '<p class="hint">As a buyer that withholds VAT (belirlenmiş alıcı), you pay the withheld part of the VAT to the tax office yourself and declare it; pay Emanet the rest.</p>' : ''}
       <p class="hint">This page lists what is invoiced. The official invoice is the e-invoice (e-Fatura) sent to your accounting. If it has not reached you, ask us.</p>
       <p class="hint noprint">To keep a copy, choose Print, then Save as PDF.</p>`,
     })}
     ${paymentNoticeSection}
     ${card({
       title: 'Vehicles',
       count: String(invoice.lines.length),
       flush: true,
       body: `<div class="table-wrap"><table><thead><tr><th>Plate</th><th>Your reference</th><th>In custody</th><th class="num">Net</th><th class="num">VAT</th></tr></thead><tbody>${invoice.lines
         .map(
           (l) =>
             `<tr><td><a href="/o/${esc(org.id)}/cases/${esc(l.case_id)}">${l.plate ? plate(l.plate) : '—'}</a></td><td>${data(l.external_ref)}</td><td>${day(l.delivered_at)}</td><td class="num">${lira(l.net_kurus)}</td><td class="num">${lira(l.kdv_kurus)}</td></tr>`,
         )
         .join('')}</tbody></table></div>`,
     })}`,
    invoiceSheet(invoice, options.buyer ?? org.name, now),
  );
}

export function reportPage(nav: Nav, r: Report): string {
  const org = nav.org;
  if (!org) throw new Error('reportPage needs an organization');
  const rate =
    r.recovery_rate === null
      ? '—'
      : `<span translate="no">${(r.recovery_rate * 100).toFixed(1).replace(/\.0$/, '')} %</span>`;
  // What one recovered vehicle cost: the fees for deliveries divided by the vehicles delivered.
  const perVehicle = (fees: number, delivered: number) =>
    delivered > 0 ? lira(Math.round(fees / delivered)) : '—';
  const feesTotal = r.months.reduce((sum, m) => sum + m.fees_kurus, 0);
  const deliveredInMonths = r.months.reduce((sum, m) => sum + m.delivered, 0);
  return layout(
    'Reports',
    { ...nav, current: 'reports' },
    `${pageHead({
      title: 'Reports',
      ...(r.months.length
        ? {
            actions: `<a class="button secondary noprint" href="/o/${esc(org.id)}/reports.csv">${icon('download')}<span>Download CSV</span></a><button type="button" class="secondary noprint" data-print>${icon('file')}<span>Print</span></button>`,
          }
        : {}),
    })}
     ${stats([
       stat({
         label: 'Open cases',
         value: String(r.open),
         tone: r.open > 0 ? 'info' : 'quiet',
         icon: icon('folder'),
       }),
       stat({
         label: 'In custody, last 12 months',
         value: String(r.delivered_total),
         tone: r.delivered_total > 0 ? 'good' : 'quiet',
         icon: icon('check'),
       }),
       stat({
         label: 'Recovery rate',
         value: rate,
         tone: r.recovery_rate !== null ? 'good' : 'quiet',
         icon: icon('chart'),
       }),
       stat({
         label: 'Cost per vehicle in custody',
         value: perVehicle(feesTotal, deliveredInMonths),
         tone: deliveredInMonths > 0 ? 'info' : 'quiet',
         icon: icon('invoice'),
       }),
     ])}
     <p class="hint">Recovery rate: vehicles in custody out of all cases closed in the last 12 months (in custody, withdrawn or expired). Cost per vehicle: the fees before VAT divided by the vehicles that reached custody; you pay nothing for the others.</p>
     ${card({
       title: 'By month',
       flush: true,
       body: r.months.length
         ? `<div class="table-wrap"><table><thead><tr><th>Month</th><th class="num">Added</th><th class="num">In custody</th><th class="num">Withdrawn</th><th class="num">Expired</th><th class="num">Fees</th><th class="num">Per vehicle</th><th class="num">Days to custody</th></tr></thead><tbody>${r.months
             .map(
               (m) =>
                 `<tr><td translate="no">${esc(m.month)}</td><td class="num" translate="no">${String(m.added)}</td><td class="num" translate="no">${String(m.delivered)}</td><td class="num" translate="no">${String(m.withdrawn)}</td><td class="num" translate="no">${String(m.expired)}</td><td class="num">${lira(m.fees_kurus)}</td><td class="num">${perVehicle(m.fees_kurus, m.delivered)}</td><td class="num" translate="no">${m.days_to_custody === null ? '—' : String(m.days_to_custody)}</td></tr>`,
             )
             .join('')}</tbody></table></div>`
         : '<p class="panel">Nothing in the last 12 months yet.</p>',
     })}
     ${card({
       title: 'By city',
       flush: true,
       body: r.by_city.length
         ? `<div class="table-wrap"><table><thead><tr><th>City</th><th class="num">Open</th><th class="num">In custody</th></tr></thead><tbody>${r.by_city
             .map(
               (c) =>
                 `<tr><td>${data(c.city)}</td><td class="num" translate="no">${String(c.open)}</td><td class="num" translate="no">${String(c.delivered)}</td></tr>`,
             )
             .join('')}</tbody></table></div>`
         : '<p class="panel">No places given yet.</p>',
     })}`,
  );
}

/** The monthly report as CSV, with cells that can't be read as spreadsheet formulas. */
export function reportCsv(r: Report): string {
  const cell = (v: string | number | null) => {
    const s = v === null ? '' : String(v);
    const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
    return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  };
  const rows = [
    [
      'month',
      'added',
      'delivered',
      'withdrawn',
      'expired',
      'fees_try',
      'fees_per_vehicle_try',
      'days_to_custody',
    ],
    ...r.months.map((m) => [
      m.month,
      m.added,
      m.delivered,
      m.withdrawn,
      m.expired,
      (m.fees_kurus / 100).toFixed(2),
      m.delivered > 0 ? (m.fees_kurus / m.delivered / 100).toFixed(2) : null,
      m.days_to_custody,
    ]),
  ];
  return `${rows.map((row) => row.map(cell).join(',')).join('\r\n')}\r\n`;
}

/** Quoted for a spreadsheet: a cell that starts like a formula is made harmless. */
const csvCell = (v: string | number | null) => {
  const text = v === null ? '' : String(v);
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};
const csvDay = (unix: number | null) =>
  unix === null ? '' : new Date((unix + 3 * 3600) * 1000).toISOString().slice(0, 10);
const csvLira = (kurus: number) => (kurus / 100).toFixed(2);
const csvRows = (rows: (string | number | null)[][]) =>
  `${rows.map((row) => row.map(csvCell).join(',')).join('\r\n')}\r\n`;

export function invoicesCsv(invoices: PartnerInvoice[]): string {
  return csvRows([
    [
      'number',
      'issued',
      'vehicles',
      'net_try',
      'vat_try',
      'vat_withheld_try',
      'total_try',
      'paid_try',
      'status',
    ],
    ...invoices.map((i) => [
      i.number,
      csvDay(i.issued_at),
      i.cases,
      csvLira(i.net_kurus),
      csvLira(i.kdv_kurus),
      csvLira(i.kdv_withheld_kurus ?? 0),
      csvLira(i.total_kurus),
      csvLira(i.paid_kurus),
      i.status,
    ]),
  ]);
}

export function invoiceLinesCsv(invoice: PartnerInvoice & { lines: InvoiceLine[] }): string {
  return csvRows([
    ['invoice', 'plate', 'your_reference', 'in_custody', 'net_try', 'vat_try'],
    ...invoice.lines.map((l) => [
      invoice.number ?? invoice.id,
      l.plate,
      l.external_ref,
      csvDay(l.delivered_at),
      csvLira(l.net_kurus),
      csvLira(l.kdv_kurus),
    ]),
  ]);
}

// ---- Support ---------------------------------------------------------------------------------

const CATEGORY_LABEL: Record<string, string> = {
  case: 'A case or a vehicle',
  invoice: 'An invoice',
  integration: 'The API or webhooks',
  account: 'Our account or team',
  other: 'Something else',
};
const TICKET_LABEL: Record<Ticket['status'], string> = {
  open: 'Waiting for Emanet',
  answered: 'Emanet answered',
  closed: 'Solved',
};

/** The file picker of a support form: what may be attached, said before choosing. */
const filesField = () =>
  picker({
    kind: 'files',
    id: 'pick-files',
    name: 'files',
    label: 'Photos or PDF files (optional)',
    button: 'Choose files',
    accept: 'image/jpeg,image/png,image/webp,image/heic,image/heif,application/pdf',
    maxBytes: MAX_FILE_BYTES,
    maxFiles: MAX_FILES,
    hint: 'Up to three files, 10 MB each: a screenshot, a document, an export. Never a password or an API key.',
  });

/** The files of one message: pictures as thumbnails, PDFs as links with their size. */
function messageFiles(
  orgId: string,
  ticketId: string,
  files: TicketThread['messages'][number]['attachments'],
): string {
  if (!files?.length) return '';
  return `<ul class="files">${files
    .map((f) => {
      const href = `/o/${esc(orgId)}/support/${esc(ticketId)}/files/${esc(f.id)}`;
      return f.content_type.startsWith('image/')
        ? `<li><a href="${href}" target="_blank" rel="noopener"><img src="${href}" alt="${esc(f.name)}" loading="lazy"></a></li>`
        : `<li><a class="file" href="${href}">${icon('file')}<span translate="no">${esc(f.name)}</span> <span class="hint" translate="no">${esc(fileSize(f.size))}</span></a></li>`;
    })
    .join('')}</ul>`;
}

export function supportList(
  nav: Nav,
  list: Ticket[],
  canWrite: boolean,
  saved: string | null,
): string {
  const org = nav.org;
  if (!org) throw new Error('supportList needs an organization');
  return layout(
    'Support',
    { ...nav, current: 'support' },
    `${saved ? `<p class="notice">${esc(saved)}</p>` : ''}${pageHead({
      title: 'Support',
      lede: 'Ask Emanet about a case, an invoice or the integration. We answer here and email whoever asked.',
      ...(canWrite
        ? {
            actions: `<a class="button" href="/o/${esc(org.id)}/support/new">${icon('plus')}<span>New message</span></a>`,
          }
        : {}),
    })}
     ${
       list.length
         ? card({
             title: 'Messages',
             count: String(list.length),
             flush: true,
             body: `<div class="table-wrap"><table><thead><tr><th>Subject</th><th>About</th><th>Status</th><th>Updated</th></tr></thead><tbody>${list
               .map(
                 (t) =>
                   `<tr><td><a href="/o/${esc(org.id)}/support/${esc(t.id)}">${data(t.subject)}</a></td><td>${CATEGORY_LABEL[t.category] ?? data(t.category)}</td><td><span class="status ${t.status === 'answered' ? 'active' : t.status === 'closed' ? 'withdrawn' : 'open'}">${TICKET_LABEL[t.status]}</span></td><td>${moment(t.updated_at)}</td></tr>`,
               )
               .join('')}</tbody></table></div>`,
           })
         : `<div class="panel empty">${scene('inbox')}<p>No messages yet.</p></div>`
     }
     <p class="hint">Never write a password or an API key in a message.</p>`,
  );
}

/**
 * How soon companies' questions were answered lately (core's three-in-four time, last 30 days),
 * rounded up. Nothing when core has too few answers to say.
 */
export function answerTimeLine(p75: number | null, days: number): string {
  if (p75 === null) return '';
  const hours = Math.max(1, Math.ceil(p75 / 3600));
  const text =
    hours === 1
      ? `In the last ${String(days)} days, 3 in 4 questions got a first answer within an hour.`
      : hours < 48
        ? `In the last ${String(days)} days, 3 in 4 questions got a first answer within ${String(hours)} hours.`
        : `In the last ${String(days)} days, 3 in 4 questions got a first answer within ${String(Math.ceil(hours / 24))} days.`;
  return `<p class="hint">${esc(text)}</p>`;
}

export function supportNew(
  nav: Nav,
  values: Record<string, string>,
  errorText: string | null,
  answerTime = '',
): string {
  const org = nav.org;
  if (!org) throw new Error('supportNew needs an organization');
  const options = Object.entries(CATEGORY_LABEL)
    .map(
      ([k, label]) =>
        `<option value="${esc(k)}"${values.category === k ? ' selected' : ''}>${label}</option>`,
    )
    .join('');
  return layout(
    'New message',
    { ...nav, current: 'support' },
    `${pageHead({
      above: crumbs([`<a href="/o/${esc(org.id)}/support">Support</a>`, 'New message']),
      title: 'New message',
    })}
     ${answerTime}
     ${errorText ? `<p class="error" role="alert">${esc(errorText)}</p>` : ''}
     ${card({
       body: `<form method="post" action="/o/${esc(org.id)}/support/new" class="stack" enctype="multipart/form-data" data-validate-form>
       <label>What is it about? <select name="category">${options}</select></label>
       <label>Subject <input name="subject" required minlength="3" maxlength="120" value="${esc(values.subject ?? '')}"></label>
       <label>Message <textarea name="message" required minlength="3" maxlength="4000" rows="6">${esc(values.message ?? '')}</textarea></label>
       ${filesField()}
       <div><button type="submit">Send</button></div>
     </form>`,
     })}`,
  );
}

/** Once 2earl has answered: did it help? One click, and it can be changed. */
function rateForm(orgId: string, t: TicketThread): string {
  if (!t.messages.some((m) => m.author_kind === 'staff') || t.ticket.rating === undefined)
    return '';
  const rating = t.ticket.rating;
  const said =
    rating === 'helped'
      ? 'You said it helped.'
      : rating === 'not_helped'
        ? 'You said it didn’t help. Write below what is still missing.'
        : '';
  return `<form method="post" action="/o/${esc(orgId)}/support/${esc(t.ticket.id)}/rate" class="rate">
      <p><strong>Did our answer help?</strong>${said ? ` <span class="hint">${said}</span>` : ''}</p>
      <div class="actions">
        <button class="secondary" type="submit" name="helped" value="1"${rating === 'helped' ? ' aria-pressed="true"' : ''}>${icon('check')}<span>Yes, it helped</span></button>
        <button class="secondary" type="submit" name="helped" value="0"${rating === 'not_helped' ? ' aria-pressed="true"' : ''}><span>No</span></button>
      </div>
    </form>`;
}

export function supportThread(
  nav: Nav,
  t: TicketThread,
  canWrite: boolean,
  errorText: string | null,
  saved: string | null,
): string {
  const org = nav.org;
  if (!org) throw new Error('supportThread needs an organization');
  const closed = t.ticket.status === 'closed';
  return layout(
    t.ticket.subject,
    { ...nav, current: 'support' },
    `${saved ? `<p class="notice" role="status">${esc(saved)}</p>` : ''}${pageHead({
      above: crumbs([`<a href="/o/${esc(org.id)}/support">Support</a>`, data(t.ticket.subject)]),
      title: data(t.ticket.subject),
      badge: `<span class="status ${t.ticket.status === 'answered' ? 'active' : t.ticket.status === 'closed' ? 'withdrawn' : 'open'}">${TICKET_LABEL[t.ticket.status]}</span>`,
      meta: CATEGORY_LABEL[t.ticket.category] ?? data(t.ticket.category),
    })}
     <ul class="cards">${t.messages
       .map(
         (m) =>
           `<li class="card${m.author_kind === 'staff' ? ' staff' : ''}"><p class="hint">${m.author_kind === 'staff' ? 'Emanet' : 'Your team'} · ${moment(m.created_at)}</p><p class="msg-body">${data(m.body)}</p>${messageFiles(org.id, t.ticket.id, m.attachments)}</li>`,
       )
       .join('')}</ul>
     ${canWrite ? rateForm(org.id, t) : ''}
     ${errorText ? `<p class="error" role="alert">${esc(errorText)}</p>` : ''}
     ${
       canWrite
         ? card({
             body: `<form method="post" action="/o/${esc(org.id)}/support/${esc(t.ticket.id)}/reply" class="stack" enctype="multipart/form-data" data-validate-form>
       <label>${closed ? 'Write again to reopen this' : 'Your reply'} <textarea name="message" required minlength="2" maxlength="4000" rows="4"></textarea></label>
       ${filesField()}
       <div><button type="submit">Send</button></div>
     </form>
     ${closed ? '' : `<form method="post" action="/o/${esc(org.id)}/support/${esc(t.ticket.id)}/close" class="support-close"><button class="link" type="submit">Close this message, it is solved</button></form>`}`,
           })
         : ''
     }`,
  );
}
