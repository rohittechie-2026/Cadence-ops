export type UserRole = 'super_admin' | 'owner' | 'employee';
export type AccountStatus = 'active' | 'suspended';
export type SubscriptionTier = 'starter' | 'growth' | 'enterprise';
export type BusinessStatus = 'active' | 'trial' | 'suspended';
export type AppointmentStatus = 'scheduled' | 'confirmed' | 'completed' | 'cancelled';
export type InvoiceStatus = 'pending' | 'paid' | 'overdue' | 'cancelled';
export type TransactionType = 'income' | 'expense';
export type AttendanceStatus = 'present' | 'late' | 'absent' | 'leave';
export type EmployeeStatus = 'active' | 'on_leave' | 'inactive';

export type NavSection =
  | 'dashboard'
  | 'services'
  | 'customers'
  | 'appointments'
  | 'invoices'
  | 'finances'
  | 'employees'
  | 'attendance'
  | 'ai_assistant'
  | 'settings'
  | 'admin_overview'
  | 'admin_businesses'
  | 'admin_users'
  | 'admin_activity';

// Synchronized with firebase-blueprint.json limits
export const VALIDATION_LIMITS = {
  ID_REGEX: /^[a-zA-Z0-9_\-]+$/,
  DATE_REGEX: /^\d{4}-\d{2}-\d{2}$/,
  MAX_ID: 128,
  MAX_NAME: 120,
  MAX_BUSINESS_NAME: 140,
  MAX_CATEGORY: 80,
  MAX_EMAIL: 200,
  MAX_PHONE: 40,
  MAX_ADDRESS: 250,
  MAX_DESCRIPTION: 500,
  MAX_NOTES: 1000,
  MAX_SHORT_NOTES: 500,
  MAX_ITEM_SUMMARY: 400,
};

export interface UserAccount {
  uid: string;
  displayName: string;
  role: UserRole;
  businessId?: string | null;
  employeeId?: string | null;
  status: AccountStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserPrivateInfo {
  email: string;
  phone?: string;
  updatedAt?: unknown;
}

export interface Business {
  id: string;
  ownerId: string;
  ownerName: string;
  name: string;
  category: string;
  phone?: string;
  email?: string;
  address?: string;
  currency: string;
  subscriptionTier: SubscriptionTier;
  status: BusinessStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ServiceItem {
  id: string;
  businessId: string;
  ownerId: string;
  name: string;
  category: string;
  price: number;
  durationMinutes: number;
  description?: string;
  active: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Customer {
  id: string;
  businessId: string;
  ownerId: string;
  name: string;
  email: string;
  phone: string;
  membershipTier?: string;
  notes?: string;
  totalSpent: number;
  visitCount: number;
  lastVisitDate?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Employee {
  id: string;
  businessId: string;
  ownerId: string;
  name: string;
  email: string;
  phone?: string;
  roleTitle: string;
  specialty?: string;
  hourlyRate: number;
  status: EmployeeStatus;
  linkedUid?: string | null;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Appointment {
  id: string;
  businessId: string;
  ownerId: string;
  customerId: string;
  customerName: string;
  serviceId: string;
  serviceName: string;
  servicePrice: number;
  employeeId?: string;
  employeeName?: string;
  employeeEmail?: string;
  date: string;
  startTime: string;
  durationMinutes: number;
  status: AppointmentStatus;
  notes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Invoice {
  id: string;
  businessId: string;
  ownerId: string;
  invoiceNumber: string;
  customerId: string;
  customerName: string;
  customerEmail?: string;
  appointmentId?: string;
  itemSummary: string;
  subtotal: number;
  taxRate: number;
  taxAmount: number;
  total: number;
  status: InvoiceStatus;
  dueDate: string;
  paidDate?: string;
  notes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Transaction {
  id: string;
  businessId: string;
  ownerId: string;
  type: TransactionType;
  category: string;
  description: string;
  amount: number;
  date: string;
  paymentMethod?: string;
  invoiceId?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AttendanceRecord {
  id: string;
  businessId: string;
  ownerId: string;
  employeeId: string;
  employeeName: string;
  employeeEmail?: string;
  date: string;
  clockIn?: string;
  clockOut?: string;
  status: AttendanceStatus;
  notes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface EmployeeInvite {
  email: string;
  businessId: string;
  employeeId: string;
  ownerId: string;
  roleTitle: string;
  createdAt?: unknown;
}

export interface ActivityLog {
  id: string;
  businessId?: string | null;
  businessName?: string;
  actorUid: string;
  actorName: string;
  action: string;
  details?: string;
  createdAt?: unknown;
}

export interface AIInsightsReport {
  executiveSummary: string;
  healthLabel: string;
  trends: Array<{
    title: string;
    metric: string;
    detail: string;
  }>;
  recommendations: Array<{
    priority: string;
    action: string;
    expectedImpact: string;
  }>;
}
