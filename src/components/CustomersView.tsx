import React, { useMemo, useState } from 'react';
import { Edit2, Mail, Phone, Plus, Search, Trash2, X } from 'lucide-react';
import { removeCustomer, saveCustomer } from '../lib/dataService';
import { formatCurrency, formatShortDate } from '../lib/formatters';
import { Appointment, Business, Customer, Invoice, UserRole } from '../types';

interface CustomersViewProps {
  business: Business;
  customers: Customer[];
  appointments: Appointment[];
  invoices: Invoice[];
  role: UserRole;
}

export const CustomersView: React.FC<CustomersViewProps> = ({
  business,
  customers,
  appointments,
  invoices,
  role,
}) => {
  const [search, setSearch] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [membershipTier, setMembershipTier] = useState('Standard');
  const [notes, setNotes] = useState('');

  const canManageAll = role !== 'employee';
  const currency = business.currency || 'USD';

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        (c.membershipTier || '').toLowerCase().includes(q)
    );
  }, [customers, search]);

  const customerAppointments = useMemo(() => {
    if (!selectedCustomer) return [];
    return appointments
      .filter((a) => a.customerId === selectedCustomer.id)
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [appointments, selectedCustomer]);

  const customerInvoices = useMemo(() => {
    if (!selectedCustomer) return [];
    return invoices.filter((i) => i.customerId === selectedCustomer.id);
  }, [invoices, selectedCustomer]);

  const openCreate = () => {
    setEditing(null);
    setName('');
    setEmail('');
    setPhone('');
    setMembershipTier('Standard');
    setNotes('');
    setError(null);
    setModalOpen(true);
  };

  const openEdit = (cust: Customer) => {
    setEditing(cust);
    setName(cust.name);
    setEmail(cust.email);
    setPhone(cust.phone);
    setMembershipTier(cust.membershipTier || 'Standard');
    setNotes(cust.notes || '');
    setError(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Customer name is required.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await saveCustomer(
        business,
        {
          name: name.trim(),
          email: email.trim(),
          phone: phone.trim(),
          membershipTier: membershipTier.trim() || 'Standard',
          notes: notes.trim(),
          totalSpent: editing?.totalSpent ?? 0,
          visitCount: editing?.visitCount ?? 0,
          lastVisitDate: editing?.lastVisitDate ?? '',
        },
        editing?.id
      );
      setModalOpen(false);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to save customer.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search customers by name, email, phone, or tier..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Add Customer</span>
        </button>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-3">
          <p className="text-sm font-medium text-slate-900">No customers yet</p>
          <p className="text-xs text-slate-500">
            Maintain customer profiles, contact details, service history, and spending records here.
          </p>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add First Customer</span>
          </button>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                  <th className="py-3 px-5 font-medium">Customer</th>
                  <th className="py-3 px-5 font-medium">Contact</th>
                  <th className="py-3 px-5 font-medium">Tier</th>
                  <th className="py-3 px-5 font-medium text-right">Visits</th>
                  <th className="py-3 px-5 font-medium text-right">Lifetime Spend</th>
                  <th className="py-3 px-5 font-medium">Last Visit</th>
                  <th className="py-3 px-5 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((cust) => (
                  <tr
                    key={cust.id}
                    onClick={() => setSelectedCustomer(cust)}
                    className="hover:bg-slate-50 cursor-pointer"
                  >
                    <td className="py-3.5 px-5">
                      <p className="font-semibold text-slate-900">{cust.name}</p>
                      {cust.notes && (
                        <p className="text-xs text-slate-500 truncate max-w-xs mt-0.5">
                          {cust.notes}
                        </p>
                      )}
                    </td>
                    <td className="py-3.5 px-5 text-xs text-slate-600 space-y-0.5">
                      <p>{cust.email || '—'}</p>
                      <p className="font-mono">{cust.phone || '—'}</p>
                    </td>
                    <td className="py-3.5 px-5 text-xs text-slate-700 whitespace-nowrap">
                      {cust.membershipTier || 'Standard'}
                    </td>
                    <td className="py-3.5 px-5 text-right font-mono tabular-nums text-slate-700">
                      {cust.visitCount}
                    </td>
                    <td className="py-3.5 px-5 text-right font-mono font-semibold tabular-nums text-slate-900">
                      {formatCurrency(cust.totalSpent, currency)}
                    </td>
                    <td className="py-3.5 px-5 text-xs font-mono tabular-nums text-slate-500 whitespace-nowrap">
                      {formatShortDate(cust.lastVisitDate)}
                    </td>
                    <td
                      className="py-3.5 px-5 text-right whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="inline-flex items-center gap-2">
                        {canManageAll && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEdit(cust)}
                              className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100"
                              aria-label={`Edit ${cust.name}`}
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                removeCustomer(business.id, cust.id);
                                if (selectedCustomer?.id === cust.id) setSelectedCustomer(null);
                              }}
                              className="p-1.5 text-slate-400 hover:text-red-600 rounded-md hover:bg-red-50"
                              aria-label={`Delete ${cust.name}`}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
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

      {/* Customer Detail Drawer */}
      {selectedCustomer && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex justify-end">
          <div className="bg-white border-l border-slate-200 w-full max-w-lg h-full overflow-y-auto p-6 space-y-6">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <p className="text-xs text-slate-500">
                  Customer Profile · {selectedCustomer.membershipTier || 'Standard'}
                </p>
                <h3 className="text-xl font-bold text-slate-900 mt-0.5">
                  {selectedCustomer.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCustomer(null)}
                className="p-1.5 text-slate-400 hover:text-slate-900 rounded-md"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
                <p className="text-xs text-slate-500">Lifetime Spend</p>
                <p className="text-lg font-bold font-mono tabular-nums text-slate-900">
                  {formatCurrency(selectedCustomer.totalSpent, currency)}
                </p>
              </div>
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
                <p className="text-xs text-slate-500">Recorded Visits</p>
                <p className="text-lg font-bold font-mono tabular-nums text-slate-900">
                  {selectedCustomer.visitCount}
                </p>
              </div>
            </div>

            <div className="space-y-2 text-sm">
              <div className="flex items-center gap-2.5 text-slate-700">
                <Mail className="w-4 h-4 text-slate-400" />
                <span>{selectedCustomer.email || 'No email on file'}</span>
              </div>
              <div className="flex items-center gap-2.5 text-slate-700">
                <Phone className="w-4 h-4 text-slate-400" />
                <span className="font-mono">{selectedCustomer.phone || 'No phone on file'}</span>
              </div>
              {selectedCustomer.notes && (
                <div className="pt-2">
                  <p className="text-xs font-medium text-slate-500 mb-1">Notes</p>
                  <p className="text-sm text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-3">
                    {selectedCustomer.notes}
                  </p>
                </div>
              )}
            </div>

            <div className="space-y-3">
              <h4 className="text-sm font-semibold text-slate-900">
                Service & Booking History ({customerAppointments.length})
              </h4>
              {customerAppointments.length === 0 ? (
                <p className="text-xs text-slate-500">No appointments recorded for this customer.</p>
              ) : (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
                  {customerAppointments.map((apt) => (
                    <div key={apt.id} className="p-3 flex items-center justify-between text-xs">
                      <div>
                        <p className="font-medium text-slate-900">{apt.serviceName}</p>
                        <p className="text-slate-500 font-mono">
                          {formatShortDate(apt.date)} · {apt.startTime}
                          {apt.employeeName ? ` · ${apt.employeeName}` : ''}
                        </p>
                      </div>
                      <span className="capitalize font-medium text-slate-700">{apt.status}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {role !== 'employee' && (
              <div className="space-y-3">
                <h4 className="text-sm font-semibold text-slate-900">
                  Purchase & Invoice History ({customerInvoices.length})
                </h4>
                {customerInvoices.length === 0 ? (
                  <p className="text-xs text-slate-500">No invoices issued to this customer.</p>
                ) : (
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
                    {customerInvoices.map((inv) => (
                      <div key={inv.id} className="p-3 flex items-center justify-between text-xs">
                        <div>
                          <p className="font-mono font-medium text-slate-900">{inv.invoiceNumber}</p>
                          <p className="text-slate-500 truncate max-w-[240px]">{inv.itemSummary}</p>
                        </div>
                        <div className="text-right">
                          <p className="font-mono font-semibold text-slate-900">
                            {formatCurrency(inv.total, currency)}
                          </p>
                          <p className="capitalize text-slate-500">{inv.status}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Add/Edit Customer Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">
                {editing ? 'Edit Customer' : 'Add Customer'}
              </h3>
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

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Elena Rostova"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Email
                  </label>
                  <input
                    type="email"
                    maxLength={200}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="elena@example.com"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Phone
                  </label>
                  <input
                    type="tel"
                    maxLength={40}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+1 (415) 555-0142"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Membership / Segment Tier
                </label>
                <input
                  type="text"
                  maxLength={60}
                  value={membershipTier}
                  onChange={(e) => setMembershipTier(e.target.value)}
                  placeholder="Unlimited / 10-Pack / Standard"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Service Notes & Preferences
                </label>
                <textarea
                  rows={3}
                  maxLength={1000}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Training goals, preferences, allergies, or billing notes..."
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
                  {saving ? 'Saving...' : 'Save Customer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
