import React, { useMemo, useState } from 'react';
import { ArrowUpRight, Bot, Calendar, DollarSign, FileText, TrendingUp, Users } from 'lucide-react';
import { formatCurrency, formatShortDate, getTodayIsoDate } from '../lib/formatters';
import { Appointment, Business, Customer, Employee, Invoice, NavSection, ServiceItem, Transaction } from '../types';

interface DashboardViewProps {
  business: Business;
  services: ServiceItem[];
  customers: Customer[];
  appointments: Appointment[];
  invoices: Invoice[];
  transactions: Transaction[];
  employees: Employee[];
  onNavigate: (section: NavSection) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  business,
  services,
  customers,
  appointments,
  invoices,
  transactions,
  employees,
  onNavigate,
}) => {
  const [hoveredMonth, setHoveredMonth] = useState<string | null>(null);
  const currency = business.currency || 'USD';
  const today = getTodayIsoDate();

  const metrics = useMemo(() => {
    const totalIncome = transactions
      .filter((t) => t.type === 'income')
      .reduce((acc, t) => acc + (t.amount || 0), 0);
    const totalExpenses = transactions
      .filter((t) => t.type === 'expense')
      .reduce((acc, t) => acc + (t.amount || 0), 0);
    const netProfit = totalIncome - totalExpenses;
    const paidInvoices = invoices.filter((i) => i.status === 'paid');
    const outstandingInvoices = invoices.filter((i) => i.status === 'pending' || i.status === 'overdue');
    const outstandingTotal = outstandingInvoices.reduce((acc, i) => acc + (i.total || 0), 0);
    const activeAppointments = appointments.filter((a) => a.status === 'scheduled' || a.status === 'confirmed');
    const completedAppointments = appointments.filter((a) => a.status === 'completed');

    return {
      totalIncome,
      totalExpenses,
      netProfit,
      paidCount: paidInvoices.length,
      outstandingCount: outstandingInvoices.length,
      outstandingTotal,
      activeAppointmentsCount: activeAppointments.length,
      completedAppointmentsCount: completedAppointments.length,
    };
  }, [transactions, invoices, appointments]);

  // Build 6-month revenue vs expenses series
  const monthlySeries = useMemo(() => {
    const now = new Date();
    const months: Array<{ key: string; label: string; income: number; expense: number }> = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('en-US', { month: 'short' });
      months.push({ key, label, income: 0, expense: 0 });
    }
    const map = new Map(months.map((m) => [m.key, m]));
    transactions.forEach((tx) => {
      if (!tx.date) return;
      const key = tx.date.slice(0, 7);
      const bucket = map.get(key);
      if (bucket) {
        if (tx.type === 'income') bucket.income += tx.amount || 0;
        else bucket.expense += tx.amount || 0;
      }
    });
    return months;
  }, [transactions]);

  const maxChartVal = useMemo(() => {
    const peak = Math.max(
      100,
      ...monthlySeries.map((m) => Math.max(m.income, m.expense))
    );
    return Math.ceil(peak / 100) * 100;
  }, [monthlySeries]);

  // Service booking & revenue breakdown
  const serviceBreakdown = useMemo(() => {
    const counts = new Map<string, { name: string; count: number; revenue: number }>();
    appointments.forEach((apt) => {
      if (apt.status === 'cancelled') return;
      const existing = counts.get(apt.serviceName) || { name: apt.serviceName, count: 0, revenue: 0 };
      existing.count += 1;
      existing.revenue += apt.servicePrice || 0;
      counts.set(apt.serviceName, existing);
    });
    return Array.from(counts.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);
  }, [appointments]);

  const upcomingAppointments = useMemo(() => {
    return appointments
      .filter((a) => a.status !== 'cancelled' && a.date >= today)
      .sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`))
      .slice(0, 6);
  }, [appointments, today]);

  const pendingInvoices = useMemo(() => {
    return invoices.filter((i) => i.status === 'pending' || i.status === 'overdue').slice(0, 5);
  }, [invoices]);

  return (
    <div className="space-y-6">
      {/* Compact Business Header Summary */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-medium text-slate-500">
            {business.category} · {business.subscriptionTier.charAt(0).toUpperCase() + business.subscriptionTier.slice(1)} Plan · {employees.length} Staff
          </p>
          <h2 className="text-xl font-bold text-slate-900">
            {business.name} Operations Overview
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('ai_assistant')}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-900 bg-slate-100 border border-slate-200 rounded-lg hover:bg-slate-200 transition-colors whitespace-nowrap"
          >
            <Bot className="w-4 h-4 text-teal-700" />
            <span>Analyze with AI Assistant</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('appointments')}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <Calendar className="w-4 h-4" />
            <span>Open Calendar</span>
          </button>
        </div>
      </div>

      {/* 4-Column KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Total Revenue</span>
            <DollarSign className="w-4 h-4 text-teal-700" />
          </div>
          <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
            {formatCurrency(metrics.totalIncome, currency)}
          </p>
          <p className="text-xs text-slate-500 tabular-nums">
            {metrics.paidCount} paid invoices · Net {formatCurrency(metrics.netProfit, currency)}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Total Expenses</span>
            <TrendingUp className="w-4 h-4 text-slate-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
            {formatCurrency(metrics.totalExpenses, currency)}
          </p>
          <p className="text-xs text-slate-500 tabular-nums">
            Margin{' '}
            {metrics.totalIncome > 0
              ? `${Math.round((metrics.netProfit / metrics.totalIncome) * 100)}%`
              : '0%'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Customers & Services</span>
            <Users className="w-4 h-4 text-blue-700" />
          </div>
          <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
            {customers.length}
          </p>
          <p className="text-xs text-slate-500 tabular-nums">
            {services.filter((s) => s.active).length} active services listed
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Pending Payments</span>
            <FileText className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
            {formatCurrency(metrics.outstandingTotal, currency)}
          </p>
          <p className="text-xs text-slate-500 tabular-nums">
            {metrics.outstandingCount} open invoices · {metrics.activeAppointmentsCount} upcoming bookings
          </p>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Monthly Revenue vs Expenses Chart */}
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                6-Month Income vs. Expenses
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Hover over a month to inspect exact ledger totals
              </p>
            </div>
            <div className="flex items-center gap-5 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 bg-teal-700 rounded-xs inline-block" />
                Income
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 bg-slate-300 rounded-xs inline-block" />
                Expenses
              </span>
            </div>
          </div>

          <div className="w-full overflow-x-auto">
            <div className="min-w-[480px]">
              <svg viewBox="0 0 640 230" className="w-full h-56">
                {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                  const y = 190 - ratio * 155;
                  const val = Math.round(maxChartVal * ratio);
                  return (
                    <g key={ratio}>
                      <line
                        x1="56"
                        y1={y}
                        x2="620"
                        y2={y}
                        stroke="#E2E8F0"
                        strokeDasharray={ratio === 0 ? undefined : '3 3'}
                      />
                      <text
                        x="48"
                        y={y + 4}
                        textAnchor="end"
                        className="fill-slate-400 text-[10px] font-mono"
                      >
                        {val >= 1000 ? `${(val / 1000).toFixed(1)}k` : val}
                      </text>
                    </g>
                  );
                })}

                {monthlySeries.map((m, idx) => {
                  const groupX = 78 + idx * 90;
                  const incH = Math.max(2, (m.income / maxChartVal) * 155);
                  const expH = Math.max(2, (m.expense / maxChartVal) * 155);
                  const isHovered = hoveredMonth === m.key;

                  return (
                    <g
                      key={m.key}
                      onMouseEnter={() => setHoveredMonth(m.key)}
                      onMouseLeave={() => setHoveredMonth(null)}
                      className="cursor-pointer"
                    >
                      <rect
                        x={groupX - 6}
                        y={24}
                        width={64}
                        height={172}
                        rx={4}
                        fill={isHovered ? '#F8FAFC' : 'transparent'}
                      />
                      <rect
                        x={groupX}
                        y={190 - incH}
                        width={22}
                        height={incH}
                        rx={3}
                        fill="#0F766E"
                      />
                      <rect
                        x={groupX + 26}
                        y={190 - expH}
                        width={22}
                        height={expH}
                        rx={3}
                        fill="#CBD5E1"
                      />
                      <text
                        x={groupX + 24}
                        y={212}
                        textAnchor="middle"
                        className="fill-slate-600 text-[11px] font-medium"
                      >
                        {m.label}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>

          {hoveredMonth && (() => {
            const active = monthlySeries.find((m) => m.key === hoveredMonth);
            if (!active) return null;
            return (
              <div className="text-xs text-slate-600 border-t border-slate-100 pt-3 flex flex-wrap items-center gap-4 tabular-nums">
                <span className="font-semibold text-slate-900">{active.key}</span>
                <span>Income: {formatCurrency(active.income, currency)}</span>
                <span>Expenses: {formatCurrency(active.expense, currency)}</span>
                <span className="font-medium text-slate-900">
                  Net: {formatCurrency(active.income - active.expense, currency)}
                </span>
              </div>
            );
          })()}
        </div>

        {/* Service Performance Breakdown */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-semibold text-slate-900">Top Booked Services</h3>
              <p className="text-xs text-slate-500 mt-0.5">By booked value</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('services')}
              className="text-xs font-medium text-slate-700 hover:text-slate-900 inline-flex items-center gap-1"
            >
              <span>Manage</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {serviceBreakdown.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500">
              No service bookings recorded yet.
            </div>
          ) : (
            <div className="space-y-4">
              {serviceBreakdown.map((srv) => {
                const topRev = serviceBreakdown[0].revenue || 1;
                const pct = Math.max(8, Math.round((srv.revenue / topRev) * 100));
                return (
                  <div key={srv.name} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-800 truncate pr-2">
                        {srv.name}
                      </span>
                      <span className="font-mono tabular-nums text-slate-700 shrink-0">
                        {formatCurrency(srv.revenue, currency)} · {srv.count}x
                      </span>
                    </div>
                    <div className="w-full h-2 bg-slate-100 rounded-sm overflow-hidden">
                      <div
                        className="h-full bg-slate-900 rounded-sm"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500 tabular-nums">
            <span>Completed Sessions</span>
            <span className="font-semibold text-slate-900">{metrics.completedAppointmentsCount}</span>
          </div>
        </div>
      </div>

      {/* Upcoming Schedule & Pending Invoices */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">Upcoming Appointments</h3>
            <button
              type="button"
              onClick={() => onNavigate('appointments')}
              className="text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              View Calendar
            </button>
          </div>
          {upcomingAppointments.length === 0 ? (
            <div className="p-8 text-center space-y-2">
              <p className="text-sm text-slate-500">No upcoming appointments scheduled.</p>
              <button
                type="button"
                onClick={() => onNavigate('appointments')}
                className="text-xs font-semibold text-slate-900 underline"
              >
                Schedule First Booking
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-xs text-slate-500 bg-slate-50">
                    <th className="py-2.5 px-4 font-medium">Date & Time</th>
                    <th className="py-2.5 px-4 font-medium">Customer</th>
                    <th className="py-2.5 px-4 font-medium">Service</th>
                    <th className="py-2.5 px-4 font-medium">Staff</th>
                    <th className="py-2.5 px-4 font-medium text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {upcomingAppointments.map((apt) => (
                    <tr key={apt.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-4 font-mono text-xs tabular-nums text-slate-700 whitespace-nowrap">
                        {formatShortDate(apt.date)} · {apt.startTime}
                      </td>
                      <td className="py-2.5 px-4 font-medium text-slate-900 truncate max-w-[140px]">
                        {apt.customerName}
                      </td>
                      <td className="py-2.5 px-4 text-slate-600 truncate max-w-[160px]">
                        {apt.serviceName}
                      </td>
                      <td className="py-2.5 px-4 text-slate-500 truncate max-w-[120px]">
                        {apt.employeeName || 'Unassigned'}
                      </td>
                      <td className="py-2.5 px-4 text-right text-xs font-medium capitalize text-slate-700">
                        {apt.status}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">Outstanding Invoices</h3>
            <button
              type="button"
              onClick={() => onNavigate('invoices')}
              className="text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              Billing Center
            </button>
          </div>
          {pendingInvoices.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              All issued invoices are settled.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {pendingInvoices.map((inv) => (
                <div key={inv.id} className="px-6 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">
                      {inv.customerName}
                    </p>
                    <p className="text-xs text-slate-500 font-mono tabular-nums">
                      {inv.invoiceNumber} · Due {formatShortDate(inv.dueDate)}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-semibold font-mono tabular-nums text-slate-900">
                      {formatCurrency(inv.total, currency)}
                    </p>
                    <p
                      className={`text-xs font-medium capitalize ${
                        inv.status === 'overdue' ? 'text-red-600' : 'text-amber-700'
                      }`}
                    >
                      {inv.status}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
