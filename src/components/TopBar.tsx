import React from 'react';
import { Menu, Plus } from 'lucide-react';
import { NavSection, UserRole } from '../types';

const SECTION_TITLES: Record<NavSection, string> = {
  dashboard: 'Business Dashboard',
  services: 'Service Catalog',
  customers: 'Customer Relationship Management',
  appointments: 'Appointment Calendar',
  invoices: 'Invoices & Billing',
  finances: 'Financial Ledger',
  employees: 'Employee Management',
  attendance: 'Shift Attendance',
  ai_assistant: 'AI Business Assistant',
  settings: 'Business Settings',
  admin_overview: 'Platform Overview',
  admin_businesses: 'Registered Businesses',
  admin_users: 'User Accounts',
  admin_activity: 'System Activity',
};

interface TopBarProps {
  workspaceName: string;
  activeSection: NavSection;
  effectiveRole: UserRole;
  onOpenMobileNav: () => void;
  onQuickAction?: () => void;
  quickActionLabel?: string;
}

export const TopBar: React.FC<TopBarProps> = ({
  workspaceName,
  activeSection,
  effectiveRole,
  onOpenMobileNav,
  onQuickAction,
  quickActionLabel,
}) => {
  return (
    <header className="bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 py-3.5 flex items-center justify-between gap-6 sticky top-0 z-20 no-print">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileNav}
          className="lg:hidden p-2 text-slate-600 hover:text-slate-900 border border-slate-200 rounded-lg"
          aria-label="Open menu"
        >
          <Menu className="w-4 h-4" />
        </button>
        <div className="flex items-center gap-2 text-sm min-w-0">
          <span className="text-slate-500 truncate max-w-[160px] hidden sm:inline">
            {workspaceName}
          </span>
          <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
            /
          </span>
          <h1 className="font-semibold text-slate-900 truncate">
            {SECTION_TITLES[activeSection]}
          </h1>
        </div>
      </div>

      <div className="flex items-center gap-4 shrink-0">
        <span className="hidden md:inline text-xs text-slate-500 whitespace-nowrap">
          {effectiveRole === 'super_admin'
            ? 'Super Admin'
            : effectiveRole === 'employee'
            ? 'Employee Access'
            : 'Owner Workspace'}
        </span>
        {onQuickAction && quickActionLabel && (
          <button
            type="button"
            onClick={onQuickAction}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{quickActionLabel}</span>
          </button>
        )}
      </div>
    </header>
  );
};
