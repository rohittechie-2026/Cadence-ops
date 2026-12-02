import React, { useEffect, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { AIAssistantView } from './components/AIAssistantView';
import { AdminPanelView } from './components/AdminPanelView';
import { AppointmentsView } from './components/AppointmentsView';
import { OnboardingScreen, SignInScreen } from './components/AuthOnboarding';
import { BusinessSettingsView } from './components/BusinessSettingsView';
import { CustomersView } from './components/CustomersView';
import { DashboardView } from './components/DashboardView';
import { EmployeesView } from './components/EmployeesView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FinancesView } from './components/FinancesView';
import { InvoicesView } from './components/InvoicesView';
import { ServicesView } from './components/ServicesView';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import {
  acceptEmployeeInvite,
  createOwnerAndBusiness,
  createSuperAdminProfile,
  fetchEmployeeInviteByEmail,
  fetchUserAccount,
  subscribeActivityLogs,
  subscribeAllBusinesses,
  subscribeAllUsers,
  subscribeAppointments,
  subscribeAttendance,
  subscribeBusiness,
  subscribeCustomers,
  subscribeEmployees,
  subscribeInvoices,
  subscribeServices,
  subscribeTransactions,
} from './lib/dataService';
import { auth, BOOTSTRAPPED_ADMIN_EMAIL, signOutUser, testConnection } from './lib/firebase';
import {
  ActivityLog,
  Appointment,
  AttendanceRecord,
  Business,
  Customer,
  Employee,
  EmployeeInvite,
  Invoice,
  NavSection,
  ServiceItem,
  Transaction,
  UserAccount,
  UserRole,
} from './types';

function WorkspaceApp() {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const [userAccount, setUserAccount] = useState<UserAccount | null>(null);
  const [pendingInvite, setPendingInvite] = useState<EmployeeInvite | null>(null);

  const [workspaceMode, setWorkspaceMode] = useState<'admin' | 'business'>('business');
  const [inspectedBusinessId, setInspectedBusinessId] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // Business-scoped state
  const [business, setBusiness] = useState<Business | null>(null);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [draftAppointmentForInvoice, setDraftAppointmentForInvoice] = useState<Appointment | null>(null);

  // Super Admin state
  const [allBusinesses, setAllBusinesses] = useState<Business[]>([]);
  const [allUsers, setAllUsers] = useState<UserAccount[]>([]);
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([]);

  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, async (user) => {
      setAuthLoading(true);
      setAuthError(null);
      setFirebaseUser(user);
      if (!user) {
        setUserAccount(null);
        setPendingInvite(null);
        setBusiness(null);
        setAuthLoading(false);
        return;
      }

      try {
        const account = await fetchUserAccount(user.uid);
        if (account) {
          setUserAccount(account);
          if (account.role === 'super_admin') {
            setWorkspaceMode(account.businessId ? 'business' : 'admin');
            setActiveSection(account.businessId ? 'dashboard' : 'admin_overview');
          } else if (account.role === 'employee') {
            setWorkspaceMode('business');
            setActiveSection('appointments');
          } else {
            setWorkspaceMode('business');
            setActiveSection('dashboard');
          }
        } else {
          setUserAccount(null);
          if (user.email) {
            const invite = await fetchEmployeeInviteByEmail(user.email);
            setPendingInvite(invite);
          }
        }
      } catch (err: unknown) {
        setAuthError(err instanceof Error ? err.message : 'Unable to load account profile.');
      } finally {
        setAuthLoading(false);
      }
    });

    return () => unsub();
  }, []);

  const isActualSuperAdmin =
    userAccount?.role === 'super_admin' ||
    (firebaseUser?.email || '').toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();

  // Super Admin platform listeners
  useEffect(() => {
    if (!firebaseUser || userAccount?.role !== 'super_admin') return;
    const unsubBiz = subscribeAllBusinesses(setAllBusinesses);
    const unsubUsers = subscribeAllUsers(setAllUsers);
    const unsubLogs = subscribeActivityLogs(setActivityLogs);
    return () => {
      unsubBiz();
      unsubUsers();
      unsubLogs();
    };
  }, [firebaseUser, userAccount?.role]);

  const activeBusinessId = inspectedBusinessId || userAccount?.businessId || null;
  const effectiveRole: UserRole =
    workspaceMode === 'admin'
      ? 'super_admin'
      : userAccount?.role === 'employee'
      ? 'employee'
      : userAccount?.role === 'super_admin'
      ? 'super_admin'
      : 'owner';

  // Active business listeners
  useEffect(() => {
    if (!firebaseUser || !userAccount || !activeBusinessId) {
      setBusiness(null);
      setServices([]);
      setCustomers([]);
      setEmployees([]);
      setAppointments([]);
      setInvoices([]);
      setTransactions([]);
      setAttendance([]);
      return;
    }

    const unsubBiz = subscribeBusiness(activeBusinessId, setBusiness);
    const unsubServices = subscribeServices(activeBusinessId, setServices);
    const unsubCustomers = subscribeCustomers(activeBusinessId, setCustomers);
    const unsubEmployees = subscribeEmployees(activeBusinessId, setEmployees);
    const unsubAppointments = subscribeAppointments(activeBusinessId, setAppointments);
    const unsubAttendance = subscribeAttendance(activeBusinessId, setAttendance);

    // Invoices & Financial ledger are restricted to Owners and Super Admins
    let unsubInvoices = () => {};
    let unsubTransactions = () => {};
    if (userAccount.role !== 'employee') {
      unsubInvoices = subscribeInvoices(activeBusinessId, setInvoices);
      unsubTransactions = subscribeTransactions(activeBusinessId, setTransactions);
    }

    return () => {
      unsubBiz();
      unsubServices();
      unsubCustomers();
      unsubEmployees();
      unsubAppointments();
      unsubAttendance();
      unsubInvoices();
      unsubTransactions();
    };
  }, [firebaseUser, userAccount, activeBusinessId]);

  const handleCreateBusiness = async (formData: {
    ownerName: string;
    businessName: string;
    category: string;
    phone: string;
    businessEmail: string;
    address: string;
    currency: string;
    seedStarterData: boolean;
  }) => {
    if (!firebaseUser) return;
    const { user, business: createdBiz } = await createOwnerAndBusiness({
      uid: firebaseUser.uid,
      userEmail: firebaseUser.email || formData.businessEmail,
      ...formData,
    });
    setUserAccount(user);
    setBusiness(createdBiz);
    setInspectedBusinessId(createdBiz.id);
    setWorkspaceMode('business');
    setActiveSection('dashboard');
  };

  const handleAcceptInvite = async () => {
    if (!firebaseUser || !pendingInvite) return;
    const account = await acceptEmployeeInvite({
      uid: firebaseUser.uid,
      displayName: firebaseUser.displayName || 'Team Member',
      email: firebaseUser.email || pendingInvite.email,
      invite: pendingInvite,
    });
    setUserAccount(account);
    setPendingInvite(null);
    setWorkspaceMode('business');
    setActiveSection('appointments');
  };

  const handleEnterSuperAdmin = async () => {
    if (!firebaseUser) return;
    const account = await createSuperAdminProfile(
      firebaseUser.uid,
      firebaseUser.displayName || 'Platform Admin',
      firebaseUser.email || BOOTSTRAPPED_ADMIN_EMAIL
    );
    setUserAccount(account);
    setWorkspaceMode('admin');
    setActiveSection('admin_overview');
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="space-y-3 text-center">
          <div className="w-8 h-8 border-2 border-slate-300 border-t-slate-900 rounded-full animate-spin mx-auto" />
          <p className="text-sm text-slate-600">Loading workspace...</p>
        </div>
      </div>
    );
  }

  if (!firebaseUser) {
    return <SignInScreen error={authError} loading={authLoading} />;
  }

  if (!userAccount) {
    return (
      <OnboardingScreen
        email={firebaseUser.email || ''}
        displayName={firebaseUser.displayName || ''}
        isBootstrappedAdmin={
          (firebaseUser.email || '').toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()
        }
        pendingInvite={pendingInvite}
        onCreateBusiness={handleCreateBusiness}
        onAcceptInvite={handleAcceptInvite}
        onEnterSuperAdmin={handleEnterSuperAdmin}
      />
    );
  }

  if (userAccount.status === 'suspended') {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900">Account Suspended</h2>
          <p className="text-sm text-slate-600">
            Your workspace access has been paused by a platform administrator. Contact support for assistance.
          </p>
          <button
            type="button"
            onClick={() => signOutUser()}
            className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  // If Super Admin wants to register their own business from Business Mode when none exists yet
  if (workspaceMode === 'business' && !activeBusinessId) {
    return (
      <OnboardingScreen
        email={firebaseUser.email || ''}
        displayName={userAccount.displayName}
        isBootstrappedAdmin={true}
        pendingInvite={null}
        onCreateBusiness={handleCreateBusiness}
        onAcceptInvite={handleAcceptInvite}
        onEnterSuperAdmin={async () => {
          setWorkspaceMode('admin');
          setActiveSection('admin_overview');
        }}
      />
    );
  }

  const handleQuickAction = () => {
    if (workspaceMode === 'admin') return;
    if (activeSection === 'invoices') setActiveSection('appointments');
    else setActiveSection('appointments');
  };

  return (
    <div className="min-h-screen bg-slate-50 flex">
      <Sidebar
        activeSection={activeSection}
        onSelect={setActiveSection}
        effectiveRole={effectiveRole}
        isActualSuperAdmin={isActualSuperAdmin}
        hasBusiness={Boolean(activeBusinessId)}
        businessName={business?.name}
        userName={userAccount.displayName}
        userEmail={firebaseUser.email || ''}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
        onSignOut={() => signOutUser()}
        workspaceMode={workspaceMode}
        onSwitchWorkspaceMode={
          isActualSuperAdmin
            ? (mode) => {
                setWorkspaceMode(mode);
                if (mode === 'admin') {
                  setActiveSection('admin_overview');
                } else {
                  setActiveSection('dashboard');
                }
              }
            : undefined
        }
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar
          workspaceName={
            workspaceMode === 'admin' ? 'Platform Admin' : business?.name || 'Workspace'
          }
          activeSection={activeSection}
          effectiveRole={effectiveRole}
          onOpenMobileNav={() => setMobileNavOpen(true)}
          onQuickAction={
            workspaceMode === 'business' && activeSection !== 'appointments'
              ? handleQuickAction
              : undefined
          }
          quickActionLabel={
            workspaceMode === 'business' && activeSection !== 'appointments'
              ? 'New Booking'
              : undefined
          }
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {workspaceMode === 'admin' ? (
            <AdminPanelView
              section={activeSection}
              businesses={allBusinesses}
              users={allUsers}
              activityLogs={activityLogs}
              onInspectBusiness={(biz) => {
                setInspectedBusinessId(biz.id);
                setWorkspaceMode('business');
                setActiveSection('dashboard');
              }}
            />
          ) : !business ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
              Loading business workspace...
            </div>
          ) : business.status === 'suspended' && userAccount.role !== 'super_admin' ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 max-w-lg mx-auto space-y-2">
              <h2 className="text-base font-semibold text-slate-900">Business Workspace Suspended</h2>
              <p className="text-sm text-slate-600">
                This workspace is currently suspended by the platform administrator.
              </p>
            </div>
          ) : (
            <>
              {activeSection === 'dashboard' && (
                <DashboardView
                  business={business}
                  services={services}
                  customers={customers}
                  appointments={appointments}
                  invoices={invoices}
                  transactions={transactions}
                  employees={employees}
                  onNavigate={setActiveSection}
                />
              )}

              {activeSection === 'services' && (
                <ServicesView
                  business={business}
                  services={services}
                  role={effectiveRole}
                />
              )}

              {activeSection === 'customers' && (
                <CustomersView
                  business={business}
                  customers={customers}
                  appointments={appointments}
                  invoices={invoices}
                  role={effectiveRole}
                />
              )}

              {activeSection === 'appointments' && (
                <AppointmentsView
                  business={business}
                  appointments={appointments}
                  customers={customers}
                  services={services}
                  employees={employees}
                  role={effectiveRole}
                  userEmail={firebaseUser.email || ''}
                  onCreateInvoiceFromAppointment={
                    effectiveRole !== 'employee'
                      ? (apt) => {
                          setDraftAppointmentForInvoice(apt);
                          setActiveSection('invoices');
                        }
                      : undefined
                  }
                />
              )}

              {activeSection === 'invoices' && effectiveRole !== 'employee' && (
                <InvoicesView
                  business={business}
                  invoices={invoices}
                  customers={customers}
                  appointments={appointments}
                  draftAppointment={draftAppointmentForInvoice}
                  onClearDraftAppointment={() => setDraftAppointmentForInvoice(null)}
                />
              )}

              {activeSection === 'finances' && effectiveRole !== 'employee' && (
                <FinancesView
                  business={business}
                  transactions={transactions}
                  invoices={invoices}
                />
              )}

              {activeSection === 'employees' && effectiveRole !== 'employee' && (
                <EmployeesView
                  business={business}
                  employees={employees}
                  appointments={appointments}
                  attendance={attendance}
                  role={effectiveRole}
                  userEmail={firebaseUser.email || ''}
                  mode="full"
                />
              )}

              {activeSection === 'attendance' && (
                <EmployeesView
                  business={business}
                  employees={employees}
                  appointments={appointments}
                  attendance={attendance}
                  role={effectiveRole}
                  userEmail={firebaseUser.email || ''}
                  mode="attendance"
                />
              )}

              {activeSection === 'ai_assistant' && (
                <AIAssistantView
                  business={business}
                  services={services}
                  customers={customers}
                  appointments={appointments}
                  invoices={invoices}
                  transactions={transactions}
                  employees={employees}
                />
              )}

              {activeSection === 'settings' && effectiveRole !== 'employee' && (
                <BusinessSettingsView business={business} />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <WorkspaceApp />
    </ErrorBoundary>
  );
}
