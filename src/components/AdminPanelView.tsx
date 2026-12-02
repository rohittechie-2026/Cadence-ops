import React, { useMemo, useState } from 'react';
import { Activity, Building2, Shield, Users } from 'lucide-react';
import { adminUpdateBusinessPlan, adminUpdateUserStatus } from '../lib/dataService';
import { formatTimestamp } from '../lib/formatters';
import {
  AccountStatus,
  ActivityLog,
  Business,
  BusinessStatus,
  NavSection,
  SubscriptionTier,
  UserAccount,
  UserRole,
} from '../types';

interface AdminPanelViewProps {
  section: NavSection;
  businesses: Business[];
  users: UserAccount[];
  activityLogs: ActivityLog[];
  onInspectBusiness?: (biz: Business) => void;
}

export const AdminPanelView: React.FC<AdminPanelViewProps> = ({
  section,
  businesses,
  users,
  activityLogs,
  onInspectBusiness,
}) => {
  const [search, setSearch] = useState('');

  const stats = useMemo(() => {
    const activeBiz = businesses.filter((b) => b.status === 'active').length;
    const growthOrEnt = businesses.filter(
      (b) => b.subscriptionTier === 'growth' || b.subscriptionTier === 'enterprise'
    ).length;
    return {
      totalBusinesses: businesses.length,
      activeBusinesses: activeBiz,
      totalUsers: users.length,
      paidPlans: growthOrEnt,
    };
  }, [businesses, users]);

  const filteredBusinesses = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return businesses;
    return businesses.filter(
      (b) =>
        b.name.toLowerCase().includes(q) ||
        b.ownerName.toLowerCase().includes(q) ||
        b.category.toLowerCase().includes(q)
    );
  }, [businesses, search]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.displayName.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q)
    );
  }, [users, search]);

  return (
    <div className="space-y-6">
      {(section === 'admin_overview' || section === 'admin_businesses') && (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Registered Businesses</span>
              <Building2 className="w-4 h-4 text-teal-700" />
            </div>
            <p className="text-2xl font-bold font-mono tabular-nums text-slate-900">
              {stats.totalBusinesses}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Active Workspaces</span>
              <Shield className="w-4 h-4 text-slate-700" />
            </div>
            <p className="text-2xl font-bold font-mono tabular-nums text-slate-900">
              {stats.activeBusinesses}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Platform Users</span>
              <Users className="w-4 h-4 text-blue-700" />
            </div>
            <p className="text-2xl font-bold font-mono tabular-nums text-slate-900">
              {stats.totalUsers}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Growth & Enterprise</span>
              <Activity className="w-4 h-4 text-teal-700" />
            </div>
            <p className="text-2xl font-bold font-mono tabular-nums text-slate-900">
              {stats.paidPlans}
            </p>
          </div>
        </div>
      )}

      {(section === 'admin_overview' || section === 'admin_businesses') && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
            <h3 className="text-sm font-semibold text-slate-900">
              Registered Businesses & Subscriptions
            </h3>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter businesses..."
              className="px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
            />
          </div>
          {filteredBusinesses.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No businesses registered on the platform yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                    <th className="py-3 px-5 font-medium">Business</th>
                    <th className="py-3 px-5 font-medium">Owner</th>
                    <th className="py-3 px-5 font-medium">Category</th>
                    <th className="py-3 px-5 font-medium">Subscription Tier</th>
                    <th className="py-3 px-5 font-medium">Status</th>
                    <th className="py-3 px-5 font-medium text-right">Workspace</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredBusinesses.map((biz) => (
                    <tr key={biz.id} className="hover:bg-slate-50">
                      <td className="py-3.5 px-5 font-semibold text-slate-900">
                        {biz.name}
                      </td>
                      <td className="py-3.5 px-5 text-slate-600">{biz.ownerName}</td>
                      <td className="py-3.5 px-5 text-xs text-slate-600">{biz.category}</td>
                      <td className="py-3.5 px-5">
                        <select
                          value={biz.subscriptionTier}
                          onChange={(e) =>
                            adminUpdateBusinessPlan(
                              biz.id,
                              e.target.value as SubscriptionTier,
                              biz.status
                            )
                          }
                          className="px-2.5 py-1 text-xs border border-slate-200 rounded-md bg-white"
                        >
                          <option value="starter">Starter</option>
                          <option value="growth">Growth</option>
                          <option value="enterprise">Enterprise</option>
                        </select>
                      </td>
                      <td className="py-3.5 px-5">
                        <select
                          value={biz.status}
                          onChange={(e) =>
                            adminUpdateBusinessPlan(
                              biz.id,
                              biz.subscriptionTier,
                              e.target.value as BusinessStatus
                            )
                          }
                          className="px-2.5 py-1 text-xs border border-slate-200 rounded-md bg-white"
                        >
                          <option value="active">Active</option>
                          <option value="trial">Trial</option>
                          <option value="suspended">Suspended</option>
                        </select>
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        {onInspectBusiness && (
                          <button
                            type="button"
                            onClick={() => onInspectBusiness(biz)}
                            className="px-3 py-1 text-xs font-medium text-slate-900 border border-slate-200 rounded-md hover:bg-slate-100"
                          >
                            Inspect
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {(section === 'admin_overview' || section === 'admin_users') && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">User Accounts</h3>
          </div>
          {filteredUsers.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">No users registered.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                    <th className="py-3 px-5 font-medium">User Name</th>
                    <th className="py-3 px-5 font-medium">Role</th>
                    <th className="py-3 px-5 font-medium">Business ID</th>
                    <th className="py-3 px-5 font-medium">Account Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredUsers.map((u) => (
                    <tr key={u.uid} className="hover:bg-slate-50">
                      <td className="py-3 px-5 font-medium text-slate-900">{u.displayName}</td>
                      <td className="py-3 px-5">
                        <select
                          value={u.role}
                          onChange={(e) =>
                            adminUpdateUserStatus(
                              u.uid,
                              u.status,
                              e.target.value as UserRole
                            )
                          }
                          className="px-2.5 py-1 text-xs border border-slate-200 rounded-md bg-white"
                        >
                          <option value="owner">Business Owner</option>
                          <option value="employee">Employee</option>
                          <option value="super_admin">Super Admin</option>
                        </select>
                      </td>
                      <td className="py-3 px-5 font-mono text-xs text-slate-500">
                        {u.businessId || 'Platform Level'}
                      </td>
                      <td className="py-3 px-5">
                        <select
                          value={u.status}
                          onChange={(e) =>
                            adminUpdateUserStatus(
                              u.uid,
                              e.target.value as AccountStatus,
                              u.role
                            )
                          }
                          className="px-2.5 py-1 text-xs border border-slate-200 rounded-md bg-white"
                        >
                          <option value="active">Active</option>
                          <option value="suspended">Suspended</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {(section === 'admin_overview' || section === 'admin_activity') && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h3 className="text-sm font-semibold text-slate-900">System Activity Log</h3>
          </div>
          {activityLogs.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No activity recorded yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {activityLogs.slice(0, 25).map((log) => (
                <div key={log.id} className="px-6 py-3.5 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900">
                      {log.action} · <span className="text-slate-600">{log.actorName}</span>
                    </p>
                    {log.details && (
                      <p className="text-xs text-slate-500 truncate mt-0.5">{log.details}</p>
                    )}
                  </div>
                  <span className="text-xs font-mono text-slate-400 shrink-0">
                    {formatTimestamp(log.createdAt)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
