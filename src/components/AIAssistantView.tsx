import React, { useMemo, useState } from 'react';
import { Bot, RefreshCw, Send, TrendingUp } from 'lucide-react';
import {
  AIInsightsReport,
  Appointment,
  Business,
  Customer,
  Employee,
  Invoice,
  ServiceItem,
  Transaction,
} from '../types';

interface AIAssistantViewProps {
  business: Business;
  services: ServiceItem[];
  customers: Customer[];
  appointments: Appointment[];
  invoices: Invoice[];
  transactions: Transaction[];
  employees: Employee[];
}

interface ChatMessage {
  role: 'user' | 'model';
  text: string;
}

const SUGGESTED_QUESTIONS = [
  'Summarize our financial performance, net margin, and top revenue drivers.',
  'Which invoices are unpaid or overdue, and what follow-up priority do you recommend?',
  'Which services and staff members are generating the strongest booking volume?',
  'Give 3 practical actions to improve customer retention and monthly profit.',
];

export const AIAssistantView: React.FC<AIAssistantViewProps> = ({
  business,
  services,
  customers,
  appointments,
  invoices,
  transactions,
  employees,
}) => {
  const [report, setReport] = useState<AIInsightsReport | null>(null);
  const [loadingReport, setLoadingReport] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  const businessContext = useMemo(() => {
    const totalIncome = transactions
      .filter((t) => t.type === 'income')
      .reduce((acc, t) => acc + t.amount, 0);
    const totalExpenses = transactions
      .filter((t) => t.type === 'expense')
      .reduce((acc, t) => acc + t.amount, 0);

    return {
      business: {
        name: business.name,
        category: business.category,
        currency: business.currency,
        subscriptionTier: business.subscriptionTier,
      },
      financialTotals: {
        totalIncome,
        totalExpenses,
        netProfit: totalIncome - totalExpenses,
        transactionCount: transactions.length,
      },
      services: services.map((s) => ({
        name: s.name,
        category: s.category,
        price: s.price,
        durationMinutes: s.durationMinutes,
        active: s.active,
      })),
      customers: customers.map((c) => ({
        name: c.name,
        tier: c.membershipTier,
        totalSpent: c.totalSpent,
        visitCount: c.visitCount,
        lastVisitDate: c.lastVisitDate,
      })),
      appointments: appointments.slice(0, 30).map((a) => ({
        date: a.date,
        startTime: a.startTime,
        customerName: a.customerName,
        serviceName: a.serviceName,
        price: a.servicePrice,
        employeeName: a.employeeName,
        status: a.status,
      })),
      invoices: invoices.slice(0, 30).map((i) => ({
        invoiceNumber: i.invoiceNumber,
        customerName: i.customerName,
        total: i.total,
        status: i.status,
        dueDate: i.dueDate,
      })),
      employees: employees.map((e) => ({
        name: e.name,
        roleTitle: e.roleTitle,
        hourlyRate: e.hourlyRate,
        status: e.status,
      })),
      recentTransactions: transactions.slice(0, 20).map((t) => ({
        type: t.type,
        category: t.category,
        description: t.description,
        amount: t.amount,
        date: t.date,
      })),
    };
  }, [business, services, customers, appointments, invoices, transactions, employees]);

  const handleGenerateInsights = async () => {
    setLoadingReport(true);
    setReportError(null);
    try {
      const res = await fetch('/api/ai/insights', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ businessContext }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to generate insights.');
      }
      setReport(data as AIInsightsReport);
    } catch (err: unknown) {
      setReportError(err instanceof Error ? err.message : 'Unable to generate AI report.');
    } finally {
      setLoadingReport(false);
    }
  };

  const sendQuestion = async (questionText: string) => {
    const trimmed = questionText.trim();
    if (!trimmed || sending) return;

    const nextMessages: ChatMessage[] = [...messages, { role: 'user', text: trimmed }];
    setMessages(nextMessages);
    setInput('');
    setSending(true);
    setChatError(null);

    try {
      const res = await fetch('/api/ai/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: trimmed,
          history: messages,
          businessContext,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to get AI response.');
      }
      setMessages([...nextMessages, { role: 'model', text: String(data.answer || '') }]);
    } catch (err: unknown) {
      setChatError(err instanceof Error ? err.message : 'AI request failed.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
      {/* Structured Executive Insights */}
      <div className="xl:col-span-5 space-y-5">
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <TrendingUp className="w-4 h-4 text-teal-700" />
                <span>Automated Performance Report</span>
              </div>
              <p className="text-xs text-slate-500">
                Analyzes live services, appointments, CRM, invoices, and cash flow.
              </p>
            </div>
            <button
              type="button"
              onClick={handleGenerateInsights}
              disabled={loadingReport}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingReport ? 'animate-spin' : ''}`} />
              <span>{loadingReport ? 'Analyzing...' : report ? 'Refresh Report' : 'Run Analysis'}</span>
            </button>
          </div>

          {reportError && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
              {reportError}
            </div>
          )}

          {!report && !loadingReport && (
            <div className="py-8 text-center border-t border-slate-100 space-y-2">
              <p className="text-sm text-slate-600">
                Click <strong>Run Analysis</strong> to generate an executive summary, detected trends, and prioritized action items from your current records.
              </p>
            </div>
          )}

          {loadingReport && (
            <div className="space-y-3 pt-2 border-t border-slate-100">
              <div className="h-4 bg-slate-100 rounded w-1/3 animate-pulse" />
              <div className="h-16 bg-slate-100 rounded animate-pulse" />
              <div className="h-20 bg-slate-100 rounded animate-pulse" />
            </div>
          )}

          {report && !loadingReport && (
            <div className="space-y-5 pt-3 border-t border-slate-100">
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-teal-700">
                  Operational Health · {report.healthLabel}
                </p>
                <p className="text-sm text-slate-700 leading-relaxed">
                  {report.executiveSummary}
                </p>
              </div>

              {Array.isArray(report.trends) && report.trends.length > 0 && (
                <div className="space-y-2.5">
                  <h4 className="text-xs font-semibold text-slate-900">Key Trends</h4>
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                    {report.trends.map((t, i) => (
                      <div key={i} className="p-3 space-y-1">
                        <div className="flex items-center justify-between text-xs font-semibold text-slate-900">
                          <span>{t.title}</span>
                          <span className="font-mono text-teal-700">{t.metric}</span>
                        </div>
                        <p className="text-xs text-slate-600 leading-relaxed">{t.detail}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {Array.isArray(report.recommendations) && report.recommendations.length > 0 && (
                <div className="space-y-2.5">
                  <h4 className="text-xs font-semibold text-slate-900">Recommended Actions</h4>
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                    {report.recommendations.map((rec, i) => (
                      <div key={i} className="p-3 space-y-1">
                        <p className="text-xs font-semibold text-slate-900">
                          {rec.priority} · {rec.action}
                        </p>
                        <p className="text-xs text-slate-600">{rec.expectedImpact}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Conversational AI Business Advisor */}
      <div className="xl:col-span-7 bg-white border border-slate-200 rounded-xl flex flex-col min-h-[540px] max-h-[720px]">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bot className="w-4 h-4 text-teal-700" />
            <h3 className="text-sm font-semibold text-slate-900">
              AI Business Advisor ({business.name})
            </h3>
          </div>
          {messages.length > 0 && (
            <button
              type="button"
              onClick={() => setMessages([])}
              className="text-xs text-slate-500 hover:text-slate-900"
            >
              Clear Conversation
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {messages.length === 0 ? (
            <div className="space-y-4">
              <p className="text-sm text-slate-600">
                Ask any question about your revenue, expenses, customer retention, invoice status, or appointment schedules.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {SUGGESTED_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => sendQuestion(q)}
                    className="p-3 text-left text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                    msg.role === 'user'
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-50 border border-slate-200 text-slate-800'
                  }`}
                >
                  {msg.text}
                </div>
              </div>
            ))
          )}

          {sending && (
            <div className="flex justify-start">
              <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-xs text-slate-500">
                Analyzing business records...
              </div>
            </div>
          )}

          {chatError && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
              {chatError}
            </div>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendQuestion(input);
          }}
          className="p-4 border-t border-slate-200 flex items-center gap-3"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about revenue trends, top customers, staffing, or cost savings..."
            className="flex-1 px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Ask</span>
          </button>
        </form>
      </div>
    </div>
  );
};
