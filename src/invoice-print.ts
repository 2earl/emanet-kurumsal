import type { InvoiceLine, PartnerInvoice } from './core';
import { data, day, esc, L, lira, MARK, moment, plateText } from './pages';

/**
 * The invoice as an A4 document: what Print and Save as PDF give instead of the page around it.
 * Hidden on screen (public/app.css); laid out by public/invoice-print.css, which only the
 * invoice page loads. It is a breakdown, not the tax document, and says so: that is the e-Fatura.
 */

const STATUS: Record<PartnerInvoice['status'], () => string> = {
  issued: () => L('To pay', 'Ödenecek'),
  paid: () => L('Paid', 'Ödendi'),
  cancelled: () => L('Cancelled', 'İptal edildi'),
};

/** The document's name: also the file name a browser suggests for the PDF. */
export const invoiceTitle = (invoice: PartnerInvoice, issued: string) =>
  `${L('Invoice', 'Fatura')} ${invoice.number ?? issued}`;

export function invoiceSheet(
  invoice: PartnerInvoice & { lines: InvoiceLine[] },
  /** The company's registered name. */
  buyer: string,
  now: number,
): string {
  const remaining = Math.max(0, invoice.total_kurus - invoice.paid_kurus);
  const withheld = invoice.kdv_withheld_kurus ?? 0;
  const fact = (label: string, value: string) =>
    `<div><dt>${esc(label)}</dt><dd>${value}</dd></div>`;
  const sum = (label: string, value: string, kind = '') =>
    `<div${kind ? ` class="${kind}"` : ''}><dt>${esc(label)}</dt><dd>${value}</dd></div>`;
  const name = invoice.number ? data(invoice.number) : day(invoice.issued_at);

  // The outer table's head and foot repeat on every printed page: they are the page's margins,
  // because the stylesheet sets the paper's own to zero to leave no room for the browser's
  // address and date lines.
  return `<div class="print-sheet" translate="no">
<table class="sheet" role="presentation">
<thead><tr><td></td></tr></thead>
<tfoot><tr><td><div class="sheet-foot"><span>Emanet · emanet.dev · iletisim@emanet.dev</span><span>${esc(L('Invoice', 'Fatura'))} ${name}</span></div></td></tr></tfoot>
<tbody><tr><td>
  <div class="sheet-head">
    <div class="sheet-brand">${MARK}<span>Emanet</span></div>
    <div class="sheet-title">
      <h1>${esc(L('Invoice breakdown', 'Fatura dökümü'))}</h1>
      <p class="sheet-status ${invoice.status}">${esc(STATUS[invoice.status]())}</p>
    </div>
  </div>
  <div class="sheet-meta">
    <div>
      <h2>${esc(L('Billed to', 'Sayın'))}</h2>
      <p class="sheet-buyer">${esc(buyer)}</p>
    </div>
    <dl>
      ${fact(L('e-Fatura number', 'e-Fatura no.'), invoice.number ? data(invoice.number) : esc(L('Not issued yet', 'Henüz düzenlenmedi')))}
      ${fact(L('Invoice date', 'Fatura tarihi'), day(invoice.issued_at))}
      ${fact(L('Vehicles', 'Araç sayısı'), String(invoice.lines.length))}
      ${fact(L('Printed', 'Yazdırma tarihi'), moment(now))}
    </dl>
  </div>
  <table class="sheet-lines">
    <thead><tr><th class="num">#</th><th>${esc(L('Plate', 'Plaka'))}</th><th>${esc(L('Your reference', 'Referansınız'))}</th><th>${esc(L('In custody', 'Yediemine teslim'))}</th><th class="num">${esc(L('Net', 'Net'))}</th><th class="num">${esc(L('VAT', 'KDV'))}</th><th class="num">${esc(L('Total', 'Toplam'))}</th></tr></thead>
    <tbody>${invoice.lines
      .map(
        (l, i) =>
          `<tr><td class="num">${String(i + 1)}</td><td class="sheet-plate">${l.plate ? esc(plateText(l.plate)) : '—'}</td><td class="sheet-ref">${esc(l.external_ref)}</td><td>${day(l.delivered_at)}</td><td class="num">${lira(l.net_kurus)}</td><td class="num">${lira(l.kdv_kurus)}</td><td class="num">${lira(l.net_kurus + l.kdv_kurus)}</td></tr>`,
      )
      .join('')}</tbody>
  </table>
  <div class="sheet-end">
    <dl class="sheet-totals">
      ${sum(L('Net', 'Net tutar'), lira(invoice.net_kurus))}
      ${sum(L('VAT', 'KDV'), lira(invoice.kdv_kurus))}
      ${withheld ? sum(`${L('VAT you withhold', 'KDV tevkifatı')} (${String(invoice.kdv_withholding_tenths ?? 0)}/10)`, `−${lira(withheld)}`) : ''}
      ${sum(L('To pay Emanet', 'Emanet’e ödenecek'), lira(invoice.total_kurus), 'grand')}
      ${invoice.paid_kurus ? sum(L('Paid', 'Ödenen'), lira(invoice.paid_kurus)) + sum(L('Remaining', 'Kalan'), lira(remaining), 'left') : ''}
    </dl>
    <div class="sheet-notes">
      ${withheld ? `<p>${esc(L('As a buyer that withholds VAT (belirlenmiş alıcı), you declare and pay the withheld part to the tax office yourself.', 'Belirlenmiş alıcı olarak tevkif ettiğiniz KDV’yi vergi dairesine kendiniz beyan edip ödersiniz.'))}</p>` : ''}
      <p>${esc(L('This document lists what is invoiced and is not a tax document. The official invoice is the e-invoice (e-Fatura) sent to your accounting.', 'Bu belge faturalanan kalemlerin dökümüdür, mali belge yerine geçmez. Resmî fatura, muhasebenize gönderilen e-faturadır (e-Fatura).'))}</p>
    </div>
  </div>
</td></tr></tbody>
</table>
</div>`;
}
