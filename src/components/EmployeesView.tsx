import React, { useMemo, useState } from 'react';
import { Clock, Edit2, Plus, Trash2, UserCheck, X } from 'lucide-react';
import {
  clockOutEmployee,
  removeEmployee,
  saveAttendance,
  saveEmployee,
} from '../lib/dataService';
import { formatCurrency, formatShortDate, getTodayIsoDate } from '../lib/formatters';
import {
  Appointment,
  AttendanceRecord,
  AttendanceStatus,
  Business,
  Employee,
  EmployeeStatus,
  UserRole,
} from '../types';

interface EmployeesViewProps {
  business: Business;
  employees: Employee[];
  appointments: Appointment[];
  attendance: AttendanceRecord[];
  role: UserRole;
  userEmail: string;
  mode?: 'full' | 'attendance';
}

export const EmployeesView: React.FC<EmployeesViewProps> = ({
  business,
  employees,
  appointments,
  attendance,
  role,
  userEmail,
  mode = 'full',
}) => {
  const [activeTab, setActiveTab] = useState<'roster' | 'attendance'>(
    mode === 'attendance' ? 'attendance' : 'roster'
  );
  const [empModalOpen, setEmpModalOpen] = useState(false);
  const [attModalOpen, setAttModalOpen] = useState(false);
  const [editing, setEditing] = useState<Employee | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Employee form state
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [roleTitle, setRoleTitle] = useState('Coach / Specialist');
  const [specialty, setSpecialty] = useState('');
  const [hourlyRate, setHourlyRate] = useState('35');
  const [status, setStatus] = useState<EmployeeStatus>('active');

  // Attendance form state
  const [attEmployeeId, setAttEmployeeId] = useState('');
  const [attDate, setAttDate] = useState(getTodayIsoDate());
  const [attClockIn, setAttClockIn] = useState('09:00');
  const [attClockOut, setAttClockOut] = useState('');
  const [attStatus, setAttStatus] = useState<AttendanceStatus>('present');
  const [attNotes, setAttNotes] = useState('');

  const currency = business.currency || 'USD';
  const today = getTodayIsoDate();
  const canManage = role !== 'employee';

  const currentEmployee = useMemo(() => {
    return employees.find(
      (e) => e.email.toLowerCase() === userEmail.trim().toLowerCase()
    );
  }, [employees, userEmail]);

  const performanceMap = useMemo(() => {
    const map = new Map<string, { assigned: number; completed: number; revenue: number }>();
    appointments.forEach((apt) => {
      if (!apt.employeeId) return;
      const entry = map.get(apt.employeeId) || { assigned: 0, completed: 0, revenue: 0 };
      if (apt.status !== 'cancelled') entry.assigned += 1;
      if (apt.status === 'completed') {
        entry.completed += 1;
        entry.revenue += apt.servicePrice || 0;
      }
      map.set(apt.employeeId, entry);
    });
    return map;
  }, [appointments]);

  const visibleAttendance = useMemo(() => {
    if (role === 'employee') {
      return attendance.filter(
        (a) => (a.employeeEmail || '').toLowerCase() === userEmail.toLowerCase()
      );
    }
    return attendance;
  }, [attendance, role, userEmail]);

  const todayEmployeeShift = useMemo(() => {
    if (!currentEmployee) return null;
    return attendance.find(
      (a) => a.employeeId === currentEmployee.id && a.date === today
    );
  }, [attendance, currentEmployee, today]);

  const openCreateEmployee = () => {
    setEditing(null);
    setName('');
    setEmail('');
    setPhone('');
    setRoleTitle('Coach / Specialist');
    setSpecialty('');
    setHourlyRate('35');
    setStatus('active');
    setError(null);
    setEmpModalOpen(true);
  };

  const openEditEmployee = (emp: Employee) => {
    setEditing(emp);
    setName(emp.name);
    setEmail(emp.email);
    setPhone(emp.phone || '');
    setRoleTitle(emp.roleTitle);
    setSpecialty(emp.specialty || '');
    setHourlyRate(String(emp.hourlyRate));
    setStatus(emp.status);
    setError(null);
    setEmpModalOpen(true);
  };

  const handleSaveEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) {
      setError('Name and email are required.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await saveEmployee(
        business,
        {
          name: name.trim(),
          email: email.trim().toLowerCase(),
          phone: phone.trim(),
          roleTitle: roleTitle.trim() || 'Staff',
          specialty: specialty.trim(),
          hourlyRate: Math.max(0, Number(hourlyRate) || 0),
          status,
        },
        editing?.id
      );
      setEmpModalOpen(false);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to save employee.');
    } finally {
      setSaving(false);
    }
  };

  const openAttendanceModal = () => {
    setAttEmployeeId(employees[0]?.id || '');
    setAttDate(today);
    setAttClockIn('09:00');
    setAttClockOut('');
    setAttStatus('present');
    setAttNotes('');
    setError(null);
    setAttModalOpen(true);
  };

  const handleSaveAttendance = async (e: React.FormEvent) => {
    e.preventDefault();
    const emp = employees.find((item) => item.id === attEmployeeId);
    if (!emp) {
      setError('Select an employee.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await saveAttendance(business, {
        employeeId: emp.id,
        employeeName: emp.name,
        employeeEmail: emp.email,
        date: attDate,
        clockIn: attClockIn,
        clockOut: attClockOut,
        status: attStatus,
        notes: attNotes.trim(),
      });
      setAttModalOpen(false);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to save attendance.');
    } finally {
      setSaving(false);
    }
  };

  const handleSelfClockIn = async () => {
    if (!currentEmployee) return;
    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(
      now.getMinutes()
    ).padStart(2, '0')}`;
    await saveAttendance(business, {
      employeeId: currentEmployee.id,
      employeeName: currentEmployee.name,
      employeeEmail: currentEmployee.email,
      date: today,
      clockIn: timeStr,
      clockOut: '',
      status: 'present',
      notes: 'Self check-in',
    });
  };

  const handleSelfClockOut = async () => {
    if (!todayEmployeeShift) return;
    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(
      now.getMinutes()
    ).padStart(2, '0')}`;
    await clockOutEmployee(business.id, todayEmployeeShift.id, timeStr);
  };

  return (
    <div className="space-y-6">
      {mode === 'full' && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setActiveTab('roster')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                activeTab === 'roster' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Team Roster & Performance
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('attendance')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                activeTab === 'attendance' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Attendance Log
            </button>
          </div>

          {canManage && (
            <div className="flex items-center gap-2">
              {activeTab === 'attendance' ? (
                <button
                  type="button"
                  onClick={openAttendanceModal}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" />
                  <span>Log Shift</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={openCreateEmployee}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Employee</span>
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {role === 'employee' && currentEmployee && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs text-slate-500">
              Today · {formatShortDate(today)} · {currentEmployee.roleTitle}
            </p>
            <h3 className="text-base font-semibold text-slate-900">
              {todayEmployeeShift
                ? todayEmployeeShift.clockOut
                  ? `Shift Completed (${todayEmployeeShift.clockIn} – ${todayEmployeeShift.clockOut})`
                  : `Clocked In at ${todayEmployeeShift.clockIn}`
                : 'Ready to Start Shift'}
            </h3>
          </div>
          <div>
            {!todayEmployeeShift ? (
              <button
                type="button"
                onClick={handleSelfClockIn}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800"
              >
                <Clock className="w-4 h-4" />
                <span>Clock In Now</span>
              </button>
            ) : !todayEmployeeShift.clockOut ? (
              <button
                type="button"
                onClick={handleSelfClockOut}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800"
              >
                <Clock className="w-4 h-4" />
                <span>Clock Out</span>
              </button>
            ) : null}
          </div>
        </div>
      )}

      {activeTab === 'roster' && mode === 'full' ? (
        employees.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-3">
            <UserCheck className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-sm font-medium text-slate-900">No employees added yet</p>
            <p className="text-xs text-slate-500">
              Add staff members with their email so they can sign in to view assigned appointments and attendance.
            </p>
            {canManage && (
              <button
                type="button"
                onClick={openCreateEmployee}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add First Employee</span>
              </button>
            )}
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                    <th className="py-3 px-5 font-medium">Employee</th>
                    <th className="py-3 px-5 font-medium">Role & Specialty</th>
                    <th className="py-3 px-5 font-medium text-right">Hourly Rate</th>
                    <th className="py-3 px-5 font-medium text-right">Assigned</th>
                    <th className="py-3 px-5 font-medium text-right">Completed Rev</th>
                    <th className="py-3 px-5 font-medium">Status</th>
                    {canManage && <th className="py-3 px-5 font-medium text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {employees.map((emp) => {
                    const perf = performanceMap.get(emp.id) || {
                      assigned: 0,
                      completed: 0,
                      revenue: 0,
                    };
                    return (
                      <tr key={emp.id} className="hover:bg-slate-50">
                        <td className="py-3.5 px-5">
                          <p className="font-semibold text-slate-900">{emp.name}</p>
                          <p className="text-xs text-slate-500">{emp.email}</p>
                        </td>
                        <td className="py-3.5 px-5">
                          <p className="text-slate-800 font-medium">{emp.roleTitle}</p>
                          {emp.specialty && (
                            <p className="text-xs text-slate-500">{emp.specialty}</p>
                          )}
                        </td>
                        <td className="py-3.5 px-5 text-right font-mono tabular-nums text-slate-700">
                          {formatCurrency(emp.hourlyRate, currency)}/hr
                        </td>
                        <td className="py-3.5 px-5 text-right font-mono tabular-nums text-slate-700">
                          {perf.assigned} ({perf.completed} done)
                        </td>
                        <td className="py-3.5 px-5 text-right font-mono font-semibold tabular-nums text-slate-900">
                          {formatCurrency(perf.revenue, currency)}
                        </td>
                        <td className="py-3.5 px-5 text-xs font-medium capitalize text-slate-700">
                          {emp.status.replace('_', ' ')}
                        </td>
                        {canManage && (
                          <td className="py-3.5 px-5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => openEditEmployee(emp)}
                                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100"
                              >
                                <Edit2 className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => removeEmployee(business.id, emp.id)}
                                className="p-1.5 text-slate-400 hover:text-red-600 rounded-md hover:bg-red-50"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          {visibleAttendance.length === 0 ? (
            <div className="p-12 text-center text-sm text-slate-500">
              No attendance shifts logged yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                    <th className="py-3 px-5 font-medium">Date</th>
                    <th className="py-3 px-5 font-medium">Employee</th>
                    <th className="py-3 px-5 font-medium">Clock In</th>
                    <th className="py-3 px-5 font-medium">Clock Out</th>
                    <th className="py-3 px-5 font-medium">Status</th>
                    <th className="py-3 px-5 font-medium">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visibleAttendance.map((att) => (
                    <tr key={att.id} className="hover:bg-slate-50">
                      <td className="py-3 px-5 font-mono text-xs tabular-nums text-slate-700">
                        {formatShortDate(att.date)}
                      </td>
                      <td className="py-3 px-5 font-medium text-slate-900">
                        {att.employeeName}
                      </td>
                      <td className="py-3 px-5 font-mono text-xs tabular-nums text-slate-700">
                        {att.clockIn || '—'}
                      </td>
                      <td className="py-3 px-5 font-mono text-xs tabular-nums text-slate-700">
                        {att.clockOut || 'Active'}
                      </td>
                      <td className="py-3 px-5 text-xs font-medium capitalize text-teal-700">
                        {att.status}
                      </td>
                      <td className="py-3 px-5 text-xs text-slate-500">{att.notes || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Employee Modal */}
      {empModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">
                {editing ? 'Edit Employee' : 'Add & Invite Employee'}
              </h3>
              <button
                type="button"
                onClick={() => setEmpModalOpen(false)}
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

            <form onSubmit={handleSaveEmployee} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                    placeholder="Jordan Mercer"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Google Login Email *
                  </label>
                  <input
                    type="email"
                    required
                    maxLength={200}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="coach@gmail.com"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Role Title *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={roleTitle}
                    onChange={(e) => setRoleTitle(e.target.value)}
                    placeholder="Head Strength Coach"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Specialty
                  </label>
                  <input
                    type="text"
                    maxLength={120}
                    value={specialty}
                    onChange={(e) => setSpecialty(e.target.value)}
                    placeholder="Barbell & Conditioning"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Phone
                  </label>
                  <input
                    type="tel"
                    maxLength={40}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Hourly Rate ({currency})
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={hourlyRate}
                    onChange={(e) => setHourlyRate(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Status
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as EmployeeStatus)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  >
                    <option value="active">Active</option>
                    <option value="on_leave">On Leave</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
              </div>

              <p className="text-xs text-slate-500">
                When this employee signs in with Google using the email above, they automatically receive access to their assigned schedule, attendance, and customer records.
              </p>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setEmpModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60"
                >
                  {saving ? 'Saving...' : 'Save Employee'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Attendance Log Modal */}
      {attModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">Record Attendance Shift</h3>
              <button
                type="button"
                onClick={() => setAttModalOpen(false)}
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

            <form onSubmit={handleSaveAttendance} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Employee *
                </label>
                <select
                  required
                  value={attEmployeeId}
                  onChange={(e) => setAttEmployeeId(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                >
                  {employees.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.name} ({e.roleTitle})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={attDate}
                    onChange={(e) => setAttDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Status *
                  </label>
                  <select
                    value={attStatus}
                    onChange={(e) => setAttStatus(e.target.value as AttendanceStatus)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  >
                    <option value="present">Present</option>
                    <option value="late">Late</option>
                    <option value="leave">Leave</option>
                    <option value="absent">Absent</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Clock In
                  </label>
                  <input
                    type="time"
                    value={attClockIn}
                    onChange={(e) => setAttClockIn(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Clock Out
                  </label>
                  <input
                    type="time"
                    value={attClockOut}
                    onChange={(e) => setAttClockOut(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Notes
                </label>
                <input
                  type="text"
                  maxLength={300}
                  value={attNotes}
                  onChange={(e) => setAttNotes(e.target.value)}
                  placeholder="Shift coverage or notes..."
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setAttModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60"
                >
                  {saving ? 'Saving...' : 'Save Shift'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
