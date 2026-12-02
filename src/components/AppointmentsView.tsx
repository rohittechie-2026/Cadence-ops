import React, { useMemo, useState } from 'react';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, Edit2, Plus, Trash2, X } from 'lucide-react';
import {
  removeAppointment,
  saveAppointment,
  updateAppointmentStatusByRole,
} from '../lib/dataService';
import { formatCurrency, formatShortDate, getTodayIsoDate } from '../lib/formatters';
import {
  Appointment,
  AppointmentStatus,
  Business,
  Customer,
  Employee,
  ServiceItem,
  UserRole,
} from '../types';

interface AppointmentsViewProps {
  business: Business;
  appointments: Appointment[];
  customers: Customer[];
  services: ServiceItem[];
  employees: Employee[];
  role: UserRole;
  userEmail: string;
  onCreateInvoiceFromAppointment?: (apt: Appointment) => void;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const AppointmentsView: React.FC<AppointmentsViewProps> = ({
  business,
  appointments,
  customers,
  services,
  employees,
  role,
  userEmail,
  onCreateInvoiceFromAppointment,
}) => {
  const today = getTodayIsoDate();
  const [viewMode, setViewMode] = useState<'calendar' | 'list'>('calendar');
  const [currentMonth, setCurrentMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [selectedDate, setSelectedDate] = useState(today);
  const [statusFilter, setStatusFilter] = useState<'all' | AppointmentStatus>('all');
  const [onlyMine, setOnlyMine] = useState(role === 'employee');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Appointment | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [customerId, setCustomerId] = useState('');
  const [serviceId, setServiceId] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [date, setDate] = useState(today);
  const [startTime, setStartTime] = useState('09:00');
  const [status, setStatus] = useState<AppointmentStatus>('scheduled');
  const [notes, setNotes] = useState('');

  const currency = business.currency || 'USD';
  const isOwnerOrAdmin = role !== 'employee';

  const visibleAppointments = useMemo(() => {
    return appointments.filter((apt) => {
      if (onlyMine && role === 'employee') {
        if ((apt.employeeEmail || '').toLowerCase() !== userEmail.toLowerCase()) return false;
      }
      if (statusFilter !== 'all' && apt.status !== statusFilter) return false;
      return true;
    });
  }, [appointments, onlyMine, role, userEmail, statusFilter]);

  const calendarDays = useMemo(() => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    const firstDayOfWeek = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const cells: Array<{ iso: string | null; dayNum: number | null }> = [];
    for (let i = 0; i < firstDayOfWeek; i++) {
      cells.push({ iso: null, dayNum: null });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ iso, dayNum: d });
    }
    return cells;
  }, [currentMonth]);

  const appointmentsByDate = useMemo(() => {
    const map = new Map<string, Appointment[]>();
    visibleAppointments.forEach((apt) => {
      const list = map.get(apt.date) || [];
      list.push(apt);
      map.set(apt.date, list);
    });
    map.forEach((list) => list.sort((a, b) => a.startTime.localeCompare(b.startTime)));
    return map;
  }, [visibleAppointments]);

  const selectedDayAppointments = useMemo(() => {
    return appointmentsByDate.get(selectedDate) || [];
  }, [appointmentsByDate, selectedDate]);

  const openCreate = (presetDate?: string) => {
    setEditing(null);
    setCustomerId(customers[0]?.id || '');
    setServiceId(services.find((s) => s.active)?.id || services[0]?.id || '');
    setEmployeeId(employees[0]?.id || '');
    setDate(presetDate || selectedDate || today);
    setStartTime('10:00');
    setStatus('scheduled');
    setNotes('');
    setError(null);
    setModalOpen(true);
  };

  const openEdit = (apt: Appointment) => {
    setEditing(apt);
    setCustomerId(apt.customerId);
    setServiceId(apt.serviceId);
    setEmployeeId(apt.employeeId || '');
    setDate(apt.date);
    setStartTime(apt.startTime);
    setStatus(apt.status);
    setNotes(apt.notes || '');
    setError(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cust = customers.find((c) => c.id === customerId);
    const srv = services.find((s) => s.id === serviceId);
    if (!cust || !srv) {
      setError('Please select both a customer and a service first.');
      return;
    }
    const emp = employees.find((em) => em.id === employeeId);
    setSaving(true);
    setError(null);
    try {
      await saveAppointment(
        business,
        {
          customerId: cust.id,
          customerName: cust.name,
          serviceId: srv.id,
          serviceName: srv.name,
          servicePrice: srv.price,
          employeeId: emp?.id || '',
          employeeName: emp?.name || '',
          employeeEmail: emp?.email || '',
          date,
          startTime,
          durationMinutes: srv.durationMinutes,
          status,
          notes: notes.trim(),
        },
        editing?.id
      );
      setModalOpen(false);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to save appointment.');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (apt: Appointment, nextStatus: AppointmentStatus) => {
    await updateAppointmentStatusByRole(business.id, apt.id, nextStatus, apt.notes);
  };

  const monthLabel = currentMonth.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setViewMode('calendar')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                viewMode === 'calendar' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Interactive Calendar
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                viewMode === 'list' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              All Bookings
            </button>
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | AppointmentStatus)}
            className="px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
          >
            <option value="all">All Statuses</option>
            <option value="scheduled">Scheduled</option>
            <option value="confirmed">Confirmed</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>

          {role === 'employee' && (
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={onlyMine}
                onChange={(e) => setOnlyMine(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-slate-300"
              />
              <span>Assigned to me only</span>
            </label>
          )}
        </div>

        <button
          type="button"
          onClick={() => openCreate()}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Book Appointment</span>
        </button>
      </div>

      {viewMode === 'calendar' ? (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          {/* Interactive Month Calendar */}
          <div className="xl:col-span-8 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">{monthLabel}</h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setCurrentMonth(
                      new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1)
                    )
                  }
                  className="p-1.5 border border-slate-200 rounded-lg hover:bg-slate-50"
                  aria-label="Previous month"
                >
                  <ChevronLeft className="w-4 h-4 text-slate-700" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const now = new Date();
                    setCurrentMonth(new Date(now.getFullYear(), now.getMonth(), 1));
                    setSelectedDate(today);
                  }}
                  className="px-3 py-1.5 text-xs font-medium border border-slate-200 rounded-lg hover:bg-slate-50"
                >
                  Today
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setCurrentMonth(
                      new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1)
                    )
                  }
                  className="p-1.5 border border-slate-200 rounded-lg hover:bg-slate-50"
                  aria-label="Next month"
                >
                  <ChevronRight className="w-4 h-4 text-slate-700" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 border-t border-l border-slate-200 rounded-lg overflow-hidden">
              {WEEKDAYS.map((day) => (
                <div
                  key={day}
                  className="py-2 px-2 text-center text-xs font-medium text-slate-500 bg-slate-50 border-r border-b border-slate-200"
                >
                  {day}
                </div>
              ))}
              {calendarDays.map((cell, idx) => {
                if (!cell.iso || !cell.dayNum) {
                  return (
                    <div
                      key={`empty-${idx}`}
                      className="min-h-[88px] bg-slate-50/50 border-r border-b border-slate-200"
                    />
                  );
                }
                const dayApts = appointmentsByDate.get(cell.iso) || [];
                const isSelected = selectedDate === cell.iso;
                const isToday = today === cell.iso;

                return (
                  <button
                    key={cell.iso}
                    type="button"
                    onClick={() => setSelectedDate(cell.iso!)}
                    className={`min-h-[88px] p-2 text-left border-r border-b border-slate-200 flex flex-col justify-between transition-colors ${
                      isSelected ? 'bg-slate-900/5 ring-1 ring-inset ring-slate-900' : 'bg-white hover:bg-slate-50'
                    }`}
                  >
                    <span
                      className={`text-xs font-mono tabular-nums ${
                        isToday ? 'font-bold text-teal-700 underline' : 'text-slate-700'
                      }`}
                    >
                      {cell.dayNum}
                    </span>
                    <div className="space-y-1 w-full mt-1">
                      {dayApts.slice(0, 2).map((apt) => (
                        <div
                          key={apt.id}
                          className={`text-[11px] px-1.5 py-0.5 rounded-sm truncate border ${
                            apt.status === 'cancelled'
                              ? 'bg-slate-100 text-slate-400 border-slate-200 line-through'
                              : apt.status === 'completed'
                              ? 'bg-teal-50 text-teal-800 border-teal-200'
                              : 'bg-slate-100 text-slate-800 border-slate-200'
                          }`}
                        >
                          {apt.startTime} {apt.customerName}
                        </div>
                      ))}
                      {dayApts.length > 2 && (
                        <p className="text-[10px] text-slate-500 font-medium pl-1">
                          +{dayApts.length - 2} more
                        </p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Day Agenda */}
          <div className="xl:col-span-4 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between space-y-4">
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <div>
                  <p className="text-xs text-slate-500">Selected Day</p>
                  <h4 className="text-base font-semibold text-slate-900">
                    {formatShortDate(selectedDate)}
                  </h4>
                </div>
                <button
                  type="button"
                  onClick={() => openCreate(selectedDate)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-900 bg-slate-100 rounded-lg hover:bg-slate-200"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add</span>
                </button>
              </div>

              {selectedDayAppointments.length === 0 ? (
                <div className="py-12 text-center space-y-2">
                  <CalendarIcon className="w-6 h-6 text-slate-300 mx-auto" />
                  <p className="text-sm text-slate-500">No bookings on this date.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {selectedDayAppointments.map((apt) => (
                    <div
                      key={apt.id}
                      className="p-3.5 border border-slate-200 rounded-lg space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-xs font-mono font-semibold text-teal-700 tabular-nums">
                            {apt.startTime} · {apt.durationMinutes} min
                          </p>
                          <p className="text-sm font-semibold text-slate-900 mt-0.5">
                            {apt.customerName}
                          </p>
                          <p className="text-xs text-slate-600">{apt.serviceName}</p>
                        </div>
                        <span className="text-xs font-medium capitalize text-slate-700">
                          {apt.status}
                        </span>
                      </div>

                      {apt.employeeName && (
                        <p className="text-xs text-slate-500">
                          Staff: {apt.employeeName}
                        </p>
                      )}
                      {apt.notes && (
                        <p className="text-xs text-slate-500">{apt.notes}</p>
                      )}

                      <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-100">
                        {apt.status !== 'completed' && apt.status !== 'cancelled' && (
                          <button
                            type="button"
                            onClick={() => handleStatusChange(apt, 'completed')}
                            className="px-2.5 py-1 text-xs font-medium text-teal-700 bg-teal-50 rounded-md hover:bg-teal-100"
                          >
                            Complete
                          </button>
                        )}
                        {isOwnerOrAdmin && apt.status !== 'cancelled' && (
                          <button
                            type="button"
                            onClick={() => openEdit(apt)}
                            className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 rounded-md hover:bg-slate-200"
                          >
                            Edit
                          </button>
                        )}
                        {isOwnerOrAdmin && onCreateInvoiceFromAppointment && apt.status !== 'cancelled' && (
                          <button
                            type="button"
                            onClick={() => onCreateInvoiceFromAppointment(apt)}
                            className="px-2.5 py-1 text-xs font-medium text-slate-900 border border-slate-200 rounded-md hover:bg-slate-50"
                          >
                            Invoice
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          {visibleAppointments.length === 0 ? (
            <div className="p-12 text-center text-sm text-slate-500">
              No appointments match your current filter.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                    <th className="py-3 px-5 font-medium">Date & Time</th>
                    <th className="py-3 px-5 font-medium">Customer</th>
                    <th className="py-3 px-5 font-medium">Service</th>
                    <th className="py-3 px-5 font-medium">Assigned Staff</th>
                    <th className="py-3 px-5 font-medium text-right">Fee</th>
                    <th className="py-3 px-5 font-medium">Status</th>
                    <th className="py-3 px-5 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visibleAppointments.map((apt) => (
                    <tr key={apt.id} className="hover:bg-slate-50">
                      <td className="py-3.5 px-5 font-mono text-xs tabular-nums text-slate-700 whitespace-nowrap">
                        {formatShortDate(apt.date)} · {apt.startTime}
                      </td>
                      <td className="py-3.5 px-5 font-semibold text-slate-900">
                        {apt.customerName}
                      </td>
                      <td className="py-3.5 px-5 text-slate-600">{apt.serviceName}</td>
                      <td className="py-3.5 px-5 text-slate-600">
                        {apt.employeeName || 'Unassigned'}
                      </td>
                      <td className="py-3.5 px-5 text-right font-mono tabular-nums text-slate-900">
                        {formatCurrency(apt.servicePrice, currency)}
                      </td>
                      <td className="py-3.5 px-5 text-xs font-medium capitalize text-slate-700">
                        {apt.status}
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          {apt.status !== 'completed' && apt.status !== 'cancelled' && (
                            <button
                              type="button"
                              onClick={() => handleStatusChange(apt, 'completed')}
                              className="px-2.5 py-1 text-xs font-medium text-teal-700 hover:bg-teal-50 rounded-md"
                            >
                              Complete
                            </button>
                          )}
                          {isOwnerOrAdmin && apt.status !== 'cancelled' && (
                            <button
                              type="button"
                              onClick={() => openEdit(apt)}
                              className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100"
                              aria-label="Edit appointment"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                          )}
                          {isOwnerOrAdmin && (
                            <button
                              type="button"
                              onClick={() => removeAppointment(business.id, apt.id)}
                              className="p-1.5 text-slate-400 hover:text-red-600 rounded-md hover:bg-red-50"
                              aria-label="Delete appointment"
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
          )}
        </div>
      )}

      {/* Book / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">
                {editing ? 'Update Appointment' : 'Schedule Appointment'}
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

            {customers.length === 0 || services.length === 0 ? (
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-600">
                Please add at least one customer and one service before creating an appointment.
              </div>
            ) : (
              <form onSubmit={handleSave} className="space-y-4">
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
                      Service *
                    </label>
                    <select
                      required
                      value={serviceId}
                      onChange={(e) => setServiceId(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                    >
                      {services.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({formatCurrency(s.price, currency)})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Date *
                    </label>
                    <input
                      type="date"
                      required
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Start Time *
                    </label>
                    <input
                      type="time"
                      required
                      value={startTime}
                      onChange={(e) => setStartTime(e.target.value)}
                      className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Status
                    </label>
                    <select
                      value={status}
                      onChange={(e) => setStatus(e.target.value as AppointmentStatus)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                    >
                      <option value="scheduled">Scheduled</option>
                      <option value="confirmed">Confirmed</option>
                      <option value="completed">Completed</option>
                      <option value="cancelled">Cancelled</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Assign Employee
                  </label>
                  <select
                    value={employeeId}
                    onChange={(e) => setEmployeeId(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                  >
                    <option value="">Unassigned</option>
                    {employees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.name} — {emp.roleTitle}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Session Notes
                  </label>
                  <textarea
                    rows={2}
                    maxLength={500}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Preparation or client preferences..."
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
                    {saving ? 'Saving...' : 'Save Appointment'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
