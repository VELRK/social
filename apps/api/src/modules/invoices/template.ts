import type { InvoiceDetail } from "@ai-business-saas/shared-types";

export function renderInvoiceHtml(invoice: InvoiceDetail, tenantName = "Business"): string {
  const itemsHtml = invoice.items
    .map(
      (item) => `
      <tr>
        <td>${escapeHtml(item.description)}</td>
        <td style="text-align:center">${item.quantity}</td>
        <td style="text-align:right">${formatMoney(item.unitPrice, invoice.currency)}</td>
        <td style="text-align:right">${formatMoney(item.lineTotal, invoice.currency)}</td>
      </tr>`
    )
    .join("");

  const billing = invoice.billingAddress
    ? `<p>${escapeHtml(invoice.billingAddress.line1)}<br/>
       ${invoice.billingAddress.line2 ? escapeHtml(invoice.billingAddress.line2) + "<br/>" : ""}
       ${escapeHtml(invoice.billingAddress.city)}${invoice.billingAddress.state ? ", " + escapeHtml(invoice.billingAddress.state) : ""}
       ${invoice.billingAddress.postalCode ? " " + escapeHtml(invoice.billingAddress.postalCode) : ""}</p>`
    : "<p>—</p>";

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Invoice ${escapeHtml(invoice.invoiceNumber)}</title>
  <style>
    body { font-family: Arial, sans-serif; color: #222; margin: 40px; }
    h1 { margin-bottom: 4px; }
    .meta { color: #666; font-size: 14px; margin-bottom: 24px; }
    table { width: 100%; border-collapse: collapse; margin-top: 16px; }
    th, td { border-bottom: 1px solid #ddd; padding: 10px 8px; font-size: 14px; }
    th { text-align: left; background: #f7f7f7; }
    .totals { margin-top: 24px; width: 300px; margin-left: auto; }
    .totals div { display: flex; justify-content: space-between; padding: 4px 0; }
    .total-row { font-weight: bold; font-size: 18px; border-top: 2px solid #222; padding-top: 8px; }
    @media print { body { margin: 20px; } }
  </style>
</head>
<body>
  <h1>INVOICE</h1>
  <div class="meta">
    <div><strong>${escapeHtml(tenantName)}</strong></div>
    <div>Invoice #: ${escapeHtml(invoice.invoiceNumber)}</div>
    <div>Issued: ${new Date(invoice.issuedAt).toISOString().slice(0, 10)}</div>
    <div>Status: ${escapeHtml(invoice.status)}</div>
  </div>

  <h3>Bill To</h3>
  ${billing}

  <table>
    <thead>
      <tr>
        <th>Description</th>
        <th style="text-align:center">Qty</th>
        <th style="text-align:right">Unit Price</th>
        <th style="text-align:right">Total</th>
      </tr>
    </thead>
    <tbody>${itemsHtml}</tbody>
  </table>

  <div class="totals">
    <div><span>Subtotal</span><span>${formatMoney(invoice.subtotal, invoice.currency)}</span></div>
    <div><span>Tax</span><span>${formatMoney(invoice.tax, invoice.currency)}</span></div>
    <div><span>Discount</span><span>${formatMoney(invoice.discount, invoice.currency)}</span></div>
    <div class="total-row"><span>Total</span><span>${formatMoney(invoice.total, invoice.currency)}</span></div>
  </div>
</body>
</html>`;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatMoney(amount: number, currency: string): string {
  return `${currency} ${amount.toFixed(2)}`;
}
