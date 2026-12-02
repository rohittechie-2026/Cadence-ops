import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Download, FileText, Plus, Printer, Search, Trash2, X } from 'lucide-react';
import { markInvoicePaid, removeInvoice, saveInvoice } from '../lib/dataService';
import { formatCurrency, formatShortDate, getOffsetIsoDate, getTodayIsoDate } from '../lib/formatters';
import { Appointment, Business, Customer, Invoice, InvoiceStatus } from '../types';

interface InvoicesViewProps {
  business: Business;
  invoices: Invoice[];
  customers: Customer[];
  appointments: Appointment[];
  draftAppointment?: Appointment | null;
  onClearDraftAppointment?: () => void;
}

export const InvoicesView: React.FC<InvoicesViewProps> = ({
  business,
  invoices,
  customers,
  appointments,
  draftAppointment,
  onClearDraftAppointment,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | InvoiceStatus>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [receiptInvoice, setReceiptInvoice] = useState<Invoice | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [customerId, setCustomerId] = useState('');
  const [appointmentId, setAppointmentId] = useState('');
  const [itemSummary, setItemSummary] = useState('');
  const [subtotal, setSubtotal] = useState('100');
  const [taxRate, setTaxRate] = useState('8');
  const [dueDate, setDueDate] = useState(getOffsetIsoDate(7));
  const [notes, setNotes] = useState('');

  const currency = business.currency || 'USD';

  useEffect(() => {
    if (draftAppointment) {
      setCustomerId(draftAppointment.customerId);
      setAppointmentId(draftAppointment.id);
      setItemSummary(`${draftAppointment.serviceName} (${formatShortDate(draftAppointment.date)})`);
      setSubtotal(String(draftAppointment.servicePrice));
      setTaxRate('8');
      setDueDate(getOffsetIsoDate(7));
      setNotes(draftAppointment.notes || '');
      setModalOpen(true);
      onClearDraftAppointment?.();
    }
  }, [draftAppointment, onClearDraftAppointment]);

  const summary = useMemo(() => {
    const paid = invoices.filter((i) => i.status === 'paid').reduce((s, i) => s + i.total, 0);
    const pending = invoices.filter((i) => i.status === 'pending').reduce((s, i) => s + i.total, 0);
    const overdue = invoices.filter((i) => i.status === 'overdue').reduce((s, i) => s + i.total, 0);
    return { paid, pending, overdue, totalCount: invoices.length };
  }, [invoices]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (statusFilter !== 'all' && inv.status !== statusFilter) return false;
      if (!q) return true;
      return (
        inv.invoiceNumber.toLowerCase().includes(q) ||
        inv.customerName.toLowerCase().includes(q) ||
        inv.itemSummary.toLowerCase().includes(q)
      );
    });
  }, [invoices, search, statusFilter]);

  const computedSubtotal = Math.max(0, Number(subtotal) || 0);
  const computedTaxRate = Math.max(0, Math.min(100, Number(taxRate) || 0));
  const computedTax = Number(((computedSubtotal * computedTaxRate) / 100).toFixed(2));
  const computedTotal = Number((computedSubtotal + computedTax).toFixed(2));

  const openCreate = () => {
    setCustomerId(customers[0]?.id || '');
    setAppointmentId('');
    setItemSummary('');
    setSubtotal('85');
    setTaxRate('8');
    setDueDate(getOffsetIsoDate(7));
    setNotes('');
    setError(null);
    setModalOpen(true);
  };

  const handleSelectAppointment = (aptId: string) => {
    setAppointmentId(aptId);
    const apt = appointments.find((a) => a.id === aptId);
    if (apt) {
      setCustomerId(apt.customerId);
      setItemSummary(`${apt.serviceName} (${formatShortDate(apt.date)})`);
      setSubtotal(String(apt.servicePrice));
    }
  };

  const handleCreateInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    const cust = customers.find((c) => c.id === customerId);
    if (!cust || !itemSummary.trim()) {
      setError('Customer and line-item summary are required.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const nextNum = `INV-${1040 + invoices.length + 1}`;
      await saveInvoice(business, {
        invoiceNumber: nextNum,
        customerId: cust.id,
        customerName: cust.name,
        customerEmail: cust.email,
        appointmentId,
        itemSummary: itemSummary.trim(),
        subtotal: computedSubtotal,
        taxRate: computedTaxRate,
        taxAmount: computedTax,
        total: computedTotal,
        status: 'pending',
        dueDate,
        paidDate: '',
        notes: notes.trim(),
      });
      setModalOpen(false);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to generate invoice.');
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadReceipt = (inv: Invoice) => {
    const html = `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<title>Receipt ${inv.invoiceNumber}</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; padding: 40px; color: #0f172a; max-width: 720px; margin: 0 auto; }
  .header { display: flex; justify-content: space-between; border-bottom: 1px solid #e2e8f0; padding-bottom: 20px; margin-bottom: 24px; }
  .muted { color: #64748b; font-size: 13px; }
  table { width: 100%; border-collapse: collapse; margin: 24px 0; }
  th, td { text-align: left; padding: 12px 8px; border-bottom: 1px solid #e2e8f0; font-size: 14px; }
  .right { text-align: right; font-variant-numeric: tabular-nums; }
  .totals { width: 260px; margin-left: auto; }
  .totals td { border: none; padding: 6px 8px; }
  .grand { font-weight: 700; font-size: 16px; border-top: 2px solid #0f172a !important; }
</style>
</head>
<body>
  <div class="header">
    <div>
      <h1 style="margin:0 0 6px 0;font-size:20px;">${business.name}</h1>
      <div class="muted">${business.address || ''}</div>
      <div class="muted">${business.email || ''} ${business.phone ? '· ' + business.phone : ''}</div>
    </div>
    <div style="text-align:right;">
      <div style="font-weight:700;font-size:16px;">${inv.invoiceNumber}</div>
      <div class="muted">Status: ${inv.status.toUpperCase()}</div>
      <div class="muted">Due: ${inv.dueDate}</div>
      ${inv.paidDate ? `<div class="muted">Paid: ${inv.paidDate}</div>` : ''}
    </div>
  </div>
  <div>
    <div class="muted">Billed To</div>
    <div style="font-weight:600;margin-top:4px;">${inv.customerName}</div>
    <div class="muted">${inv.customerEmail || ''}</div>
  </div>
  <table>
    <thead>
      <tr><th>Description</th><th class="right">Amount</th></tr>
    </thead>
    <tbody>
      <tr><td>${inv.itemSummary}</td><td class="right">${formatCurrency(inv.subtotal, currency)}</td></tr>
    </tbody>
  </table>
  <table class="totals">
    <tr><td class="muted">Subtotal</td><td class="right">${formatCurrency(inv.subtotal, currency)}</td></tr>
    <tr><td class="muted">Tax (${inv.taxRate}%)</td><td class="right">${formatCurrency(inv.taxAmount, currency)}</td></tr>
    <tr><td class="grand">Total</td><td class="right grand">${formatCurrency(inv.total, currency)}</td></tr>
  </table>
  ${inv.notes ? `<p class="muted" style="margin-top:32px;">Notes: ${inv.notes}</p>` : ''}
</body>
</html>`;

    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${inv.invoiceNumber}_Receipt.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
          <p className="text-xs font-medium text-slate-500">Collected Revenue</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-teal-700">
            {formatCurrency(summary.paid, currency)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
          <p className="text-xs font-medium text-slate-500">Pending Invoices</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900">
            {formatCurrency(summary.pending, currency)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
          <p className="text-xs font-medium text-slate-500">Overdue Balance</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-red-600">
            {formatCurrency(summary.overdue, currency)}
          </p>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search invoice # or customer..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(['all', 'pending', 'paid', 'overdue'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize transition-colors ${
                  statusFilter === tab ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Generate Invoice</span>
        </button>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-3">
          <FileText className="w-8 h-8 text-slate-300 mx-auto" />
          <p className="text-sm font-medium text-slate-900">No invoices found</p>
          <p className="text-xs text-slate-500">
            Generate invoices for services or bookings and export downloadable receipts.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                  <th className="py-3 px-5 font-medium">Invoice #</th>
                  <th className="py-3 px-5 font-medium">Customer</th>
                  <th className="py-3 px-5 font-medium">Items</th>
                  <th className="py-3 px-5 font-medium">Due Date</th>
                  <th className="py-3 px-5 font-medium text-right">Total</th>
                  <th className="py-3 px-5 font-medium">Status</th>
                  <th className="py-3 px-5 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((inv) => (
                  <tr key={inv.id} className="hover:bg-slate-50">
                    <td className="py-3.5 px-5 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap">
                      {inv.invoiceNumber}
                    </td>
                    <td className="py-3.5 px-5 font-medium text-slate-900 whitespace-nowrap">
                      {inv.customerName}
                    </td>
                    <td className="py-3.5 px-5 text-slate-600 truncate max-w-xs">
                      {inv.itemSummary}
                    </td>
                    <td className="py-3.5 px-5 font-mono text-xs text-slate-500 whitespace-nowrap">
                      {formatShortDate(inv.dueDate)}
                    </td>
                    <td className="py-3.5 px-5 text-right font-mono font-semibold tabular-nums text-slate-900 whitespace-nowrap">
                      {formatCurrency(inv.total, currency)}
                    </td>
                    <td className="py-3.5 px-5 whitespace-nowrap">
                      <span
                        className={`text-xs font-medium capitalize ${
                          inv.status === 'paid'
                            ? 'text-teal-700'
                            : inv.status === 'overdue'
                            ? 'text-red-600'
                            : 'text-amber-700'
                        }`}
                      >
                        {inv.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        {inv.status !== 'paid' && inv.status !== 'cancelled' && (
                          <button
                            type="button"
                            onClick={() => {
                              const cust = customers.find((c) => c.id === inv.customerId);
                              markInvoicePaid(business, inv, cust);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-teal-700 bg-teal-50 rounded-md hover:bg-teal-100"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Mark Paid</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setReceiptInvoice(inv)}
                          className="px-2.5 py-1 text-xs font-medium text-slate-700 border border-slate-200 rounded-md hover:bg-slate-100"
                        >
                          Receipt
                        </button>
                        {inv.status !== 'paid' && (
                          <button
                            type="button"
                            onClick={() => removeInvoice(business.id, inv.id)}
                            className="p-1.5 text-slate-400 hover:text-red-600 rounded-md hover:bg-red-50"
                            aria-label="Delete invoice"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create Invoice Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">Generate Invoice</h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-900 rounded-md"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {error && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
                {error}
              </div>
            )}

            {customers.length === 0 ? (
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-600">
                Please add a customer in the CRM module before generating an invoice.
              </div>
            ) : (
              <form onSubmit={handleCreateInvoice} className="space-y-4">
                {appointments.length > 0 && (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Prefill from Appointment (Optional)
                    </label>
                    <select
                      value={appointmentId}
                      onChange={(e) => handleSelectAppointment(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                    >
                      <option value="">Custom Invoice</option>
                      {appointments.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.date} · {a.customerName} — {a.serviceName} ({formatCurrency(a.servicePrice, currency)})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Customer *
                    </label>
                    <select
                      required
                      value={customerId}
                      onChange={(e) => setCustomerId(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                    >
                      {customers.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Due Date *
                    </label>
                    <input
                      type="date"
                      required
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                      className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Line Items / Description *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={400}
                    value={itemSummary}
                    onChange={(e) => setItemSummary(e.target.value)}
                    placeholder="1-on-1 Personal Training + Mobility Assessment"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Subtotal ({currency}) *
                    </label>
                    <input
                      type="number"
                      required
                      min="0"
                      step="0.01"
                      value={subtotal}
                      onChange={(e) => setSubtotal(e.target.value)}
                      className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Tax Rate (%)
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="0.1"
                      value={taxRate}
                      onChange={(e) => setTaxRate(e.target.value)}
                      className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                    />
                  </div>
                </div>

                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between text-xs font-mono tabular-nums">
                  <span className="text-slate-600">
                    Tax: {formatCurrency(computedTax, currency)}
                  </span>
                  <span className="text-sm font-bold text-slate-900">
                    Total: {formatCurrency(computedTotal, currency)}
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Notes
                  </label>
                  <input
                    type="text"
                    maxLength={500}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Payment terms or receipt memo..."
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>

                <div className="flex items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60"
                  >
                    {saving ? 'Generating...' : 'Create Invoice'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Printable & Downloadable Receipt Modal */}
      {receiptInvoice && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-2xl w-full p-8 space-y-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between border-b border-slate-200 pb-5">
              <div>
                <h2 className="text-xl font-bold text-slate-900">{business.name}</h2>
                <p className="text-xs text-slate-500 mt-1">
                  {business.address || business.category}
                </p>
                <p className="text-xs text-slate-500">
                  {[business.email, business.phone].filter(Boolean).join(' · ')}
                </p>
              </div>
              <div className="text-right">
                <p className="text-sm font-mono font-bold text-slate-900">
                  {receiptInvoice.invoiceNumber}
                </p>
                <p className="text-xs font-medium capitalize text-slate-600 mt-0.5">
                  Status: {receiptInvoice.status}
                </p>
                <p className="text-xs text-slate-500 font-mono">
                  Issued: {getTodayIsoDate()}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between text-sm">
              <div>
                <p className="text-xs text-slate-500">Billed To</p>
                <p className="font-semibold text-slate-900">{receiptInvoice.customerName}</p>
                {receiptInvoice.customerEmail && (
                  <p className="text-xs text-slate-500">{receiptInvoice.customerEmail}</p>
                )}
              </div>
              <div className="text-right text-xs text-slate-500 font-mono">
                <p>Due: {formatShortDate(receiptInvoice.dueDate)}</p>
                {receiptInvoice.paidDate && <p>Paid: {formatShortDate(receiptInvoice.paidDate)}</p>}
              </div>
            </div>

            <div className="border border-slate-200 rounded-lg overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                    <th className="py-2.5 px-4 text-left font-medium">Service / Line Items</th>
                    <th className="py-2.5 px-4 text-right font-medium">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="py-3.5 px-4 text-slate-800">{receiptInvoice.itemSummary}</td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-900">
                      {formatCurrency(receiptInvoice.subtotal, currency)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="max-w-xs ml-auto space-y-1.5 text-sm font-mono tabular-nums">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span>{formatCurrency(receiptInvoice.subtotal, currency)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Tax ({receiptInvoice.taxRate}%)</span>
                <span>{formatCurrency(receiptInvoice.taxAmount, currency)}</span>
              </div>
              <div className="flex justify-between font-bold text-slate-900 text-base pt-2 border-t border-slate-200">
                <span>Total</span>
                <span>{formatCurrency(receiptInvoice.total, currency)}</span>
              </div>
            </div>

            {receiptInvoice.notes && (
              <p className="text-xs text-slate-500 border-t border-slate-100 pt-3">
                Note: {receiptInvoice.notes}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-end gap-3 pt-2 no-print">
              <button
                type="button"
                onClick={() => handleDownloadReceipt(receiptInvoice)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-800 bg-slate-100 rounded-lg hover:bg-slate-200"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Receipt</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print / Save PDF</span>
              </button>
              <button
                type="button"
                onClick={() => setReceiptInvoice(null)}
                className="px-4 py-2 text-xs font-medium text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
