import React from 'react';
import {
  Activity,
  Bot,
  Briefcase,
  Building2,
  Calendar,
  Clock,
  CreditCard,
  FileText,
  LayoutDashboard,
  LogOut,
  Settings,
  Shield,
  Users,
  UserCheck,
  X,
} from 'lucide-react';
import { NavSection, UserRole } from '../types';

interface NavItem {
  id: NavSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const OWNER_NAV: { group: string; items: NavItem[] }[] = [
  {
    group: 'Operations',
    items: [
      { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { id: 'appointments', label: 'Appointments', icon: Calendar },
      { id: 'customers', label: 'Customers (CRM)', icon: Users },
      { id: 'services', label: 'Services', icon: Briefcase },
    ],
  },
  {
    group: 'Finance & Team',
    items: [
      { id: 'invoices', label: 'Invoices & Billing', icon: FileText },
      { id: 'finances', label: 'Finances', icon: CreditCard },
      { id: 'employees', label: 'Employees', icon: UserCheck },
    ],
  },
  {
    group: 'Intelligence',
    items: [
      { id: 'ai_assistant', label: 'AI Assistant', icon: Bot },
      { id: 'settings', label: 'Business Settings', icon: Settings },
    ],
  },
];

const EMPLOYEE_NAV: { group: string; items: NavItem[] }[] = [
  {
    group: 'My Workspace',
    items: [
      { id: 'appointments', label: 'Assigned Schedule', icon: Calendar },
      { id: 'attendance', label: 'Attendance', icon: Clock },
      { id: 'customers', label: 'Customers', icon: Users },
      { id: 'services', label: 'Services', icon: Briefcase },
      { id: 'ai_assistant', label: 'AI Assistant', icon: Bot },
    ],
  },
];

const ADMIN_NAV: { group: string; items: NavItem[] }[] = [
  {
    group: 'Platform Control',
    items: [
      { id: 'admin_overview', label: 'Platform Overview', icon: Shield },
      { id: 'admin_businesses', label: 'Businesses', icon: Building2 },
      { id: 'admin_users', label: 'Users', icon: Users },
      { id: 'admin_activity', label: 'System Activity', icon: Activity },
    ],
  },
];

interface SidebarProps {
  activeSection: NavSection;
  onSelect: (section: NavSection) => void;
  effectiveRole: UserRole;
  isActualSuperAdmin: boolean;
  hasBusiness: boolean;
  businessName?: string;
  userName: string;
  userEmail: string;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onSignOut: () => void;
  onSwitchWorkspaceMode?: (mode: 'admin' | 'business') => void;
  workspaceMode: 'admin' | 'business';
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeSection,
  onSelect,
  effectiveRole,
  isActualSuperAdmin,
  hasBusiness,
  businessName,
  userName,
  userEmail,
  mobileOpen,
  onCloseMobile,
  onSignOut,
  onSwitchWorkspaceMode,
  workspaceMode,
}) => {
  const navGroups =
    workspaceMode === 'admin'
      ? ADMIN_NAV
      : effectiveRole === 'employee'
      ? EMPLOYEE_NAV
      : OWNER_NAV;

  const roleLabel =
    workspaceMode === 'admin'
      ? 'Super Admin'
      : effectiveRole === 'employee'
      ? 'Employee'
      : 'Business Owner';

  const content = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200 w-[260px]">
      <div className="px-5 py-5 border-b border-slate-200 flex items-center justify-between">
        <div className="min-w-0">
          <p className="text-base font-bold tracking-tight text-slate-900 truncate">
            Cadence Ops
          </p>
          <p className="text-xs text-slate-500 truncate mt-0.5">
            {workspaceMode === 'admin' ? 'Platform Governance' : businessName || 'Workspace'}
          </p>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900 rounded-md"
          aria-label="Close navigation"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {isActualSuperAdmin && onSwitchWorkspaceMode && (
        <div className="px-4 pt-4">
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => onSwitchWorkspaceMode('admin')}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                workspaceMode === 'admin'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Admin Console
            </button>
            <button
              type="button"
              onClick={() => onSwitchWorkspaceMode('business')}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                workspaceMode === 'business'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {hasBusiness ? 'Business View' : 'New Business'}
            </button>
          </div>
        </div>
      )}

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        {navGroups.map((group) => (
          <div key={group.group} className="space-y-1">
            <p className="px-3 text-xs font-medium text-slate-400">
              {group.group}
            </p>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelect(item.id);
                      onCloseMobile();
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-lg transition-colors text-left whitespace-nowrap ${
                      active
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="p-4 border-t border-slate-200 space-y-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-900 truncate">{userName}</p>
          <p className="text-xs text-slate-500 truncate">
            {roleLabel} · {userEmail}
          </p>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block shrink-0 h-screen sticky top-0">{content}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-900/40" onClick={onCloseMobile} />
          <div className="relative z-10 h-full">{content}</div>
        </div>
      )}
    </>
  );
};
