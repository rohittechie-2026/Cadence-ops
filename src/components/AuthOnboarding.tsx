import React, { useState } from 'react';
import { ArrowRight, Building2, Check, Shield, Sparkles, UserCheck } from 'lucide-react';
import { signInWithGoogle, signOutUser } from '../lib/firebase';
import { EmployeeInvite } from '../types';

const WORKSPACE_IMAGE = '/src/assets/images/auth_studio_workspace_1796218581293.jpg';

const CATEGORIES = [
  'Gym & Fitness Studio',
  'Salon & Wellness Spa',
  'Medical & Therapy Clinic',
  'Consulting & Coaching',
  'Auto & Equipment Service',
  'Retail & Local Services',
];

const CURRENCIES = ['USD', 'EUR', 'GBP', 'INR', 'AUD', 'CAD'];

interface SignInScreenProps {
  error: string | null;
  loading: boolean;
  onSignedIn?: () => void;
}

export const SignInScreen: React.FC<SignInScreenProps> = ({ error, loading }) => {
  const [signingIn, setSigningIn] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    setLocalError(null);
    setSigningIn(true);
    try {
      await signInWithGoogle();
    } catch (err: unknown) {
      setLocalError(err instanceof Error ? err.message : 'Unable to complete Google sign-in.');
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="bg-white border-b border-slate-200 px-6 lg:px-10 py-4 flex items-center justify-between gap-8">
        <span className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
          Cadence Ops
        </span>
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
          <a href="#workflow" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
            Workflow
          </a>
          <a href="#modules" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
            Modules
          </a>
          <a href="#roles" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
            Access Roles
          </a>
        </nav>
        <button
          type="button"
          onClick={handleGoogleSignIn}
          disabled={signingIn || loading}
          className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
        >
          {signingIn ? 'Connecting...' : 'Sign In'}
        </button>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-6 lg:px-10 py-10 lg:py-14 space-y-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-8 lg:p-10 flex flex-col justify-between space-y-8">
            <div className="space-y-5">
              <p className="text-xs font-medium text-teal-700 tracking-wide">
                Centralized Operations · Scheduling · Billing · AI Advisory
              </p>
              <h1 className="text-3xl lg:text-4xl font-bold tracking-tight text-slate-900 leading-tight [text-wrap:balance]">
                Run your entire business from one intelligent ledger.
              </h1>
              <p className="text-base text-slate-600 leading-relaxed max-w-2xl">
                Built for gyms, clinics, salons, and service studios. Manage bookings, customer records, staff shifts, invoices, cash flow, and Gemini-powered operational analysis in a single workspace.
              </p>
            </div>

            <div className="space-y-4">
              {(error || localError) && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
                  {error || localError}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={signingIn || loading}
                  className="inline-flex items-center gap-3 px-6 py-3 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
                >
                  <span>{signingIn ? 'Signing in...' : 'Continue with Google'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <span className="text-xs text-slate-500">
                  Instant onboarding for Owners, Employees, and Admins
                </span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden min-h-[280px]">
            {!imgFailed ? (
              <img
                src={WORKSPACE_IMAGE}
                alt="Modern boutique fitness and service studio reception"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-slate-100 flex flex-col items-center justify-center p-8 text-center">
                <Building2 className="w-10 h-10 text-slate-400 mb-3" />
                <p className="text-sm font-semibold text-slate-700">Unified Operations Workspace</p>
                <p className="text-xs text-slate-500 mt-1">Scheduling, CRM, Invoices & AI Advisory</p>
              </div>
            )}
          </div>
        </div>

        <section id="workflow" className="grid grid-cols-1 md:grid-cols-4 gap-6">
          {[
            {
              step: '01. Register Workspace',
              detail: 'Create your business profile, currency, and team directory in under a minute.',
            },
            {
              step: '02. Publish Services & CRM',
              detail: 'Add priced services, durations, and maintain full customer booking histories.',
            },
            {
              step: '03. Schedule & Bill',
              detail: 'Assign appointments on an interactive calendar and issue printable invoices.',
            },
            {
              step: '04. Analyze with AI',
              detail: 'Track profit & expenses live while Gemini surfaces trends and margin actions.',
            },
          ].map((item) => (
            <div key={item.step} className="bg-white border border-slate-200 rounded-xl p-6 space-y-2">
              <h2 className="text-sm font-semibold text-slate-900">{item.step}</h2>
              <p className="text-sm text-slate-600 leading-relaxed">{item.detail}</p>
            </div>
          ))}
        </section>

        <section id="roles" className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-2">
            <div className="flex items-center gap-2 text-slate-900 font-semibold text-sm">
              <Building2 className="w-4 h-4 text-teal-700" />
              <span>Business Owner</span>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed">
              Full control over services, CRM, interactive calendar, invoices, income/expense ledger, staff, and AI advisory.
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-2">
            <div className="flex items-center gap-2 text-slate-900 font-semibold text-sm">
              <UserCheck className="w-4 h-4 text-blue-700" />
              <span>Employee</span>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed">
              Dedicated workspace for assigned appointments, permitted client notes, service catalog, and daily shift clock-in.
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-2">
            <div className="flex items-center gap-2 text-slate-900 font-semibold text-sm">
              <Shield className="w-4 h-4 text-slate-700" />
              <span>Super Admin</span>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed">
              Platform-wide governance across registered businesses, subscription tiers, user accounts, and system activity.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
};

interface OnboardingScreenProps {
  email: string;
  displayName: string;
  isBootstrappedAdmin: boolean;
  pendingInvite: EmployeeInvite | null;
  onCreateBusiness: (data: {
    ownerName: string;
    businessName: string;
    category: string;
    phone: string;
    businessEmail: string;
    address: string;
    currency: string;
    seedStarterData: boolean;
  }) => Promise<void>;
  onAcceptInvite: () => Promise<void>;
  onEnterSuperAdmin: () => Promise<void>;
}

export const OnboardingScreen: React.FC<OnboardingScreenProps> = ({
  email,
  displayName,
  isBootstrappedAdmin,
  pendingInvite,
  onCreateBusiness,
  onAcceptInvite,
  onEnterSuperAdmin,
}) => {
  const [ownerName, setOwnerName] = useState(displayName || '');
  const [businessName, setBusinessName] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [phone, setPhone] = useState('');
  const [businessEmail, setBusinessEmail] = useState(email || '');
  const [address, setAddress] = useState('');
  const [currency, setCurrency] = useState('USD');
  const [seedStarterData, setSeedStarterData] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ownerName.trim() || !businessName.trim()) {
      setError('Please enter both your full name and business name.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await onCreateBusiness({
        ownerName: ownerName.trim(),
        businessName: businessName.trim(),
        category,
        phone: phone.trim(),
        businessEmail: businessEmail.trim(),
        address: address.trim(),
        currency,
        seedStarterData,
      });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to register business.');
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="bg-white border-b border-slate-200 px-6 lg:px-10 py-4 flex items-center justify-between">
        <span className="text-lg font-bold tracking-tight text-slate-900">Cadence Ops</span>
        <div className="flex items-center gap-4 text-sm text-slate-600">
          <span className="hidden sm:inline truncate max-w-[220px]">{email}</span>
          <button
            type="button"
            onClick={() => signOutUser()}
            className="px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
          >
            Sign Out
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-6 py-10 space-y-6">
        {isBootstrappedAdmin && (
          <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Shield className="w-4 h-4 text-teal-700" />
                <span>Super Admin Access Detected</span>
              </div>
              <p className="text-sm text-slate-600">
                You can open the Platform Admin Console directly, or register a business workspace below.
              </p>
            </div>
            <button
              type="button"
              disabled={submitting}
              onClick={async () => {
                setSubmitting(true);
                try {
                  await onEnterSuperAdmin();
                } finally {
                  setSubmitting(false);
                }
              }}
              className="px-4 py-2.5 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              Open Super Admin Console
            </button>
          </div>
        )}

        {pendingInvite && (
          <div className="bg-white border border-teal-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <UserCheck className="w-4 h-4 text-teal-700" />
                <span>Team Invitation Found</span>
              </div>
              <p className="text-sm text-slate-600">
                You were invited as <strong className="text-slate-900">{pendingInvite.roleTitle}</strong>. Join your team workspace to view assigned appointments and attendance.
              </p>
            </div>
            <button
              type="button"
              disabled={submitting}
              onClick={async () => {
                setSubmitting(true);
                try {
                  await onAcceptInvite();
                } finally {
                  setSubmitting(false);
                }
              }}
              className="px-4 py-2.5 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
            >
              Join Team Workspace
            </button>
          </div>
        )}

        <div className="bg-white border border-slate-200 rounded-xl p-6 lg:p-8 space-y-6">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold text-slate-900">Register Your Business</h1>
            <p className="text-sm text-slate-600">
              Submit your owner and business details to initialize your centralized operations workspace.
            </p>
          </div>

          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Owner Full Name *
                </label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  placeholder="Alex Rivera"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Business Name *
                </label>
                <input
                  type="text"
                  required
                  maxLength={140}
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  placeholder="Core Athletics & Wellness"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Business Category *
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Currency *
                </label>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                >
                  {CURRENCIES.map((cur) => (
                    <option key={cur} value={cur}>
                      {cur}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Business Phone
                </label>
                <input
                  type="tel"
                  maxLength={40}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+1 (415) 555-0100"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Business Contact Email
                </label>
                <input
                  type="email"
                  maxLength={200}
                  value={businessEmail}
                  onChange={(e) => setBusinessEmail(e.target.value)}
                  placeholder="hello@coreathletics.com"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Business Address
              </label>
              <input
                type="text"
                maxLength={250}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="480 Market Street, Suite 200, San Francisco, CA"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>

            <label className="flex items-start gap-3 p-4 bg-slate-50 border border-slate-200 rounded-lg cursor-pointer">
              <input
                type="checkbox"
                checked={seedStarterData}
                onChange={(e) => setSeedStarterData(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
              />
              <div className="space-y-0.5">
                <div className="flex items-center gap-1.5 text-sm font-medium text-slate-900">
                  <Sparkles className="w-4 h-4 text-teal-700" />
                  <span>Initialize with starter gym services, customers & ledger records</span>
                </div>
                <p className="text-xs text-slate-500">
                  Adds editable sample services, clients, bookings, invoices, and financial entries directly to your workspace database so you can test charts and AI insights immediately.
                </p>
              </div>
            </label>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60 transition-colors"
              >
                <Check className="w-4 h-4" />
                <span>{submitting ? 'Creating Workspace...' : 'Create Business Account'}</span>
              </button>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
};
