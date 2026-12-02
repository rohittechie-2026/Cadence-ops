import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType, BOOTSTRAPPED_ADMIN_EMAIL } from './firebase';
import { clampStr, getOffsetIsoDate, getTodayIsoDate, sanitizeId } from './formatters';
import {
  ActivityLog,
  Appointment,
  AttendanceRecord,
  Business,
  BusinessStatus,
  Customer,
  Employee,
  EmployeeInvite,
  Invoice,
  ServiceItem,
  SubscriptionTier,
  Transaction,
  UserAccount,
  UserRole,
  VALIDATION_LIMITS,
} from '../types';

// --- Activity Logging ---
export async function logPlatformActivity(params: {
  businessId?: string | null;
  businessName?: string;
  actorUid: string;
  actorName: string;
  action: string;
  details?: string;
}): Promise<void> {
  const id = sanitizeId('log');
  const path = `activityLogs/${id}`;
  try {
    const payload: Record<string, unknown> = {
      id,
      actorUid: clampStr(params.actorUid, VALIDATION_LIMITS.MAX_ID),
      actorName: clampStr(params.actorName, VALIDATION_LIMITS.MAX_NAME) || 'User',
      action: clampStr(params.action, 100),
      createdAt: serverTimestamp(),
    };
    if (params.businessId) payload.businessId = clampStr(params.businessId, VALIDATION_LIMITS.MAX_ID);
    if (params.businessName) payload.businessName = clampStr(params.businessName, VALIDATION_LIMITS.MAX_BUSINESS_NAME);
    if (params.details) payload.details = clampStr(params.details, 300);

    await setDoc(doc(db, 'activityLogs', id), payload);
  } catch (error) {
    // Do not block primary workflow if logging fails, but record diagnostic
    console.warn('Activity log write skipped:', error, path);
  }
}

// --- User & Onboarding ---
export async function fetchUserAccount(uid: string): Promise<UserAccount | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    return snap.exists() ? (snap.data() as UserAccount) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchEmployeeInviteByEmail(email: string): Promise<EmployeeInvite | null> {
  const normalized = email.trim().toLowerCase();
  const path = `employeeInvites/${normalized}`;
  try {
    const snap = await getDoc(doc(db, 'employeeInvites', normalized));
    return snap.exists() ? (snap.data() as EmployeeInvite) : null;
  } catch (error) {
    // Non-invited users may get permission denied or not found depending on rules
    console.debug('Invite lookup result for', path, error);
    return null;
  }
}

export async function createOwnerAndBusiness(params: {
  uid: string;
  userEmail: string;
  ownerName: string;
  businessName: string;
  category: string;
  phone: string;
  businessEmail: string;
  address: string;
  currency: string;
  seedStarterData?: boolean;
}): Promise<{ user: UserAccount; business: Business }> {
  const businessId = sanitizeId('biz');
  const isSuperAdminEmail = params.userEmail.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();
  const role: UserRole = isSuperAdminEmail ? 'super_admin' : 'owner';

  const userPayload: Record<string, unknown> = {
    uid: params.uid,
    displayName: clampStr(params.ownerName, VALIDATION_LIMITS.MAX_NAME) || 'Business Owner',
    role,
    businessId,
    status: 'active',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const privatePayload: Record<string, unknown> = {
    email: clampStr(params.userEmail, VALIDATION_LIMITS.MAX_EMAIL),
    phone: clampStr(params.phone, VALIDATION_LIMITS.MAX_PHONE),
    updatedAt: serverTimestamp(),
  };

  const businessPayload: Record<string, unknown> = {
    id: businessId,
    ownerId: params.uid,
    ownerName: clampStr(params.ownerName, VALIDATION_LIMITS.MAX_NAME) || 'Business Owner',
    name: clampStr(params.businessName, VALIDATION_LIMITS.MAX_BUSINESS_NAME),
    category: clampStr(params.category, VALIDATION_LIMITS.MAX_CATEGORY),
    phone: clampStr(params.phone, VALIDATION_LIMITS.MAX_PHONE),
    email: clampStr(params.businessEmail || params.userEmail, VALIDATION_LIMITS.MAX_EMAIL),
    address: clampStr(params.address, VALIDATION_LIMITS.MAX_ADDRESS),
    currency: clampStr(params.currency || 'USD', 10),
    subscriptionTier: 'starter',
    status: 'active',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'businesses', businessId), businessPayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `businesses/${businessId}`);
  }

  try {
    const existingUser = await getDoc(doc(db, 'users', params.uid));
    if (existingUser.exists()) {
      await updateDoc(doc(db, 'users', params.uid), {
        displayName: userPayload.displayName,
        businessId,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'users', params.uid), userPayload);
    }
    await setDoc(doc(db, 'users', params.uid, 'private', 'info'), privatePayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${params.uid}`);
  }

  const businessObj: Business = {
    id: businessId,
    ownerId: params.uid,
    ownerName: String(businessPayload.ownerName),
    name: String(businessPayload.name),
    category: String(businessPayload.category),
    phone: String(businessPayload.phone),
    email: String(businessPayload.email),
    address: String(businessPayload.address),
    currency: String(businessPayload.currency),
    subscriptionTier: 'starter',
    status: 'active',
  };

  if (params.seedStarterData) {
    await seedStarterGymData(businessObj);
  }

  await logPlatformActivity({
    businessId,
    businessName: businessObj.name,
    actorUid: params.uid,
    actorName: businessObj.ownerName,
    action: 'Business Registered',
    details: `${businessObj.name} (${businessObj.category}) registered on Starter plan.`,
  });

  return {
    user: {
      uid: params.uid,
      displayName: String(userPayload.displayName),
      role,
      businessId,
      status: 'active',
    },
    business: businessObj,
  };
}

export async function createSuperAdminProfile(uid: string, displayName: string, email: string): Promise<UserAccount> {
  const path = `users/${uid}`;
  try {
    const payload = {
      uid,
      displayName: clampStr(displayName, VALIDATION_LIMITS.MAX_NAME) || 'Platform Admin',
      role: 'super_admin' as UserRole,
      businessId: null,
      status: 'active' as const,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'users', uid), payload);
    await setDoc(doc(db, 'users', uid, 'private', 'info'), {
      email: clampStr(email, VALIDATION_LIMITS.MAX_EMAIL),
      updatedAt: serverTimestamp(),
    });
    return {
      uid,
      displayName: payload.displayName,
      role: 'super_admin',
      businessId: null,
      status: 'active',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function acceptEmployeeInvite(params: {
  uid: string;
  displayName: string;
  email: string;
  invite: EmployeeInvite;
}): Promise<UserAccount> {
  const { uid, displayName, email, invite } = params;
  try {
    await setDoc(doc(db, 'businesses', invite.businessId, 'employeeAccess', uid), {
      uid,
      employeeId: invite.employeeId,
      businessId: invite.businessId,
      ownerId: invite.ownerId,
      createdAt: serverTimestamp(),
    });

    await setDoc(doc(db, 'users', uid), {
      uid,
      displayName: clampStr(displayName, VALIDATION_LIMITS.MAX_NAME) || 'Team Member',
      role: 'employee',
      businessId: invite.businessId,
      employeeId: invite.employeeId,
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await setDoc(doc(db, 'users', uid, 'private', 'info'), {
      email: clampStr(email, VALIDATION_LIMITS.MAX_EMAIL),
      updatedAt: serverTimestamp(),
    });

    await updateDoc(doc(db, 'businesses', invite.businessId, 'employees', invite.employeeId), {
      linkedUid: uid,
      updatedAt: serverTimestamp(),
    });

    await logPlatformActivity({
      businessId: invite.businessId,
      actorUid: uid,
      actorName: displayName,
      action: 'Employee Joined',
      details: `${email} joined as ${invite.roleTitle}.`,
    });

    return {
      uid,
      displayName,
      role: 'employee',
      businessId: invite.businessId,
      employeeId: invite.employeeId,
      status: 'active',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }
}

// --- Business CRUD ---
export async function fetchBusinessById(businessId: string): Promise<Business | null> {
  const path = `businesses/${businessId}`;
  try {
    const snap = await getDoc(doc(db, 'businesses', businessId));
    return snap.exists() ? (snap.data() as Business) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function updateBusinessProfile(
  businessId: string,
  updates: Partial<Pick<Business, 'ownerName' | 'name' | 'category' | 'phone' | 'email' | 'address' | 'currency'>>
): Promise<void> {
  const path = `businesses/${businessId}`;
  try {
    const payload: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (updates.ownerName !== undefined) payload.ownerName = clampStr(updates.ownerName, VALIDATION_LIMITS.MAX_NAME);
    if (updates.name !== undefined) payload.name = clampStr(updates.name, VALIDATION_LIMITS.MAX_BUSINESS_NAME);
    if (updates.category !== undefined) payload.category = clampStr(updates.category, VALIDATION_LIMITS.MAX_CATEGORY);
    if (updates.phone !== undefined) payload.phone = clampStr(updates.phone, VALIDATION_LIMITS.MAX_PHONE);
    if (updates.email !== undefined) payload.email = clampStr(updates.email, VALIDATION_LIMITS.MAX_EMAIL);
    if (updates.address !== undefined) payload.address = clampStr(updates.address, VALIDATION_LIMITS.MAX_ADDRESS);
    if (updates.currency !== undefined) payload.currency = clampStr(updates.currency, 10);

    await updateDoc(doc(db, 'businesses', businessId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// --- Real-time Subscriptions for a Business Workspace ---
export function subscribeBusiness(businessId: string, cb: (b: Business | null) => void): Unsubscribe {
  const path = `businesses/${businessId}`;
  return onSnapshot(
    doc(db, 'businesses', businessId),
    (snap) => cb(snap.exists() ? (snap.data() as Business) : null),
    (error) => handleFirestoreError(error, OperationType.GET, path)
  );
}

export function subscribeServices(businessId: string, cb: (items: ServiceItem[]) => void): Unsubscribe {
  const path = `businesses/${businessId}/services`;
  return onSnapshot(
    query(collection(db, path), orderBy('name', 'asc')),
    (snap) => cb(snap.docs.map((d) => d.data() as ServiceItem)),
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export function subscribeCustomers(businessId: string, cb: (items: Customer[]) => void): Unsubscribe {
  const path = `businesses/${businessId}/customers`;
  return onSnapshot(
    query(collection(db, path), orderBy('name', 'asc')),
    (snap) => cb(snap.docs.map((d) => d.data() as Customer)),
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export function subscribeEmployees(businessId: string, cb: (items: Employee[]) => void): Unsubscribe {
  const path = `businesses/${businessId}/employees`;
  return onSnapshot(
    query(collection(db, path), orderBy('name', 'asc')),
    (snap) => cb(snap.docs.map((d) => d.data() as Employee)),
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export function subscribeAppointments(businessId: string, cb: (items: Appointment[]) => void): Unsubscribe {
  const path = `businesses/${businessId}/appointments`;
  return onSnapshot(
    query(collection(db, path), orderBy('date', 'desc')),
    (snap) => cb(snap.docs.map((d) => d.data() as Appointment)),
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export function subscribeInvoices(businessId: string, cb: (items: Invoice[]) => void): Unsubscribe {
  const path = `businesses/${businessId}/invoices`;
  return onSnapshot(
    query(collection(db, path), orderBy('createdAt', 'desc')),
    (snap) => cb(snap.docs.map((d) => d.data() as Invoice)),
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export function subscribeTransactions(businessId: string, cb: (items: Transaction[]) => void): Unsubscribe {
  const path = `businesses/${businessId}/transactions`;
  return onSnapshot(
    query(collection(db, path), orderBy('date', 'desc')),
    (snap) => cb(snap.docs.map((d) => d.data() as Transaction)),
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export function subscribeAttendance(businessId: string, cb: (items: AttendanceRecord[]) => void): Unsubscribe {
  const path = `businesses/${businessId}/attendance`;
  return onSnapshot(
    query(collection(db, path), orderBy('date', 'desc')),
    (snap) => cb(snap.docs.map((d) => d.data() as AttendanceRecord)),
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

// --- Services CRUD ---
export async function saveService(
  business: Business,
  input: Omit<ServiceItem, 'id' | 'businessId' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Promise<string> {
  const id = existingId || sanitizeId('srv');
  const path = `businesses/${business.id}/services/${id}`;
  try {
    if (existingId) {
      await updateDoc(doc(db, path), {
        name: clampStr(input.name, VALIDATION_LIMITS.MAX_BUSINESS_NAME),
        category: clampStr(input.category, VALIDATION_LIMITS.MAX_CATEGORY),
        price: Math.max(0, Number(input.price) || 0),
        durationMinutes: Math.max(5, Math.min(1440, Math.round(Number(input.durationMinutes) || 60))),
        description: clampStr(input.description, VALIDATION_LIMITS.MAX_DESCRIPTION),
        active: Boolean(input.active),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, path), {
        id,
        businessId: business.id,
        ownerId: business.ownerId,
        name: clampStr(input.name, VALIDATION_LIMITS.MAX_BUSINESS_NAME),
        category: clampStr(input.category, VALIDATION_LIMITS.MAX_CATEGORY),
        price: Math.max(0, Number(input.price) || 0),
        durationMinutes: Math.max(5, Math.min(1440, Math.round(Number(input.durationMinutes) || 60))),
        description: clampStr(input.description, VALIDATION_LIMITS.MAX_DESCRIPTION),
        active: Boolean(input.active),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function removeService(businessId: string, serviceId: string): Promise<void> {
  const path = `businesses/${businessId}/services/${serviceId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Customers CRUD ---
export async function saveCustomer(
  business: Business,
  input: Omit<Customer, 'id' | 'businessId' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Promise<string> {
  const id = existingId || sanitizeId('cust');
  const path = `businesses/${business.id}/customers/${id}`;
  try {
    if (existingId) {
      await updateDoc(doc(db, path), {
        name: clampStr(input.name, VALIDATION_LIMITS.MAX_NAME),
        email: clampStr(input.email, VALIDATION_LIMITS.MAX_EMAIL),
        phone: clampStr(input.phone, VALIDATION_LIMITS.MAX_PHONE),
        membershipTier: clampStr(input.membershipTier || 'Standard', 60),
        notes: clampStr(input.notes, VALIDATION_LIMITS.MAX_NOTES),
        totalSpent: Math.max(0, Number(input.totalSpent) || 0),
        visitCount: Math.max(0, Math.round(Number(input.visitCount) || 0)),
        lastVisitDate: clampStr(input.lastVisitDate, 40),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, path), {
        id,
        businessId: business.id,
        ownerId: business.ownerId,
        name: clampStr(input.name, VALIDATION_LIMITS.MAX_NAME),
        email: clampStr(input.email, VALIDATION_LIMITS.MAX_EMAIL),
        phone: clampStr(input.phone, VALIDATION_LIMITS.MAX_PHONE),
        membershipTier: clampStr(input.membershipTier || 'Standard', 60),
        notes: clampStr(input.notes, VALIDATION_LIMITS.MAX_NOTES),
        totalSpent: Math.max(0, Number(input.totalSpent) || 0),
        visitCount: Math.max(0, Math.round(Number(input.visitCount) || 0)),
        lastVisitDate: clampStr(input.lastVisitDate || '', 40),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function removeCustomer(businessId: string, customerId: string): Promise<void> {
  const path = `businesses/${businessId}/customers/${customerId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Employees CRUD ---
export async function saveEmployee(
  business: Business,
  input: Omit<Employee, 'id' | 'businessId' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Promise<string> {
  const id = existingId || sanitizeId('emp');
  const path = `businesses/${business.id}/employees/${id}`;
  const cleanEmail = clampStr(input.email, VALIDATION_LIMITS.MAX_EMAIL).toLowerCase();

  try {
    if (existingId) {
      await updateDoc(doc(db, path), {
        name: clampStr(input.name, VALIDATION_LIMITS.MAX_NAME),
        email: cleanEmail,
        phone: clampStr(input.phone, VALIDATION_LIMITS.MAX_PHONE),
        roleTitle: clampStr(input.roleTitle, 80),
        specialty: clampStr(input.specialty, 120),
        hourlyRate: Math.max(0, Number(input.hourlyRate) || 0),
        status: input.status,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, path), {
        id,
        businessId: business.id,
        ownerId: business.ownerId,
        name: clampStr(input.name, VALIDATION_LIMITS.MAX_NAME),
        email: cleanEmail,
        phone: clampStr(input.phone, VALIDATION_LIMITS.MAX_PHONE),
        roleTitle: clampStr(input.roleTitle, 80),
        specialty: clampStr(input.specialty, 120),
        hourlyRate: Math.max(0, Number(input.hourlyRate) || 0),
        status: input.status,
        linkedUid: null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      // Create verified invite so employee can sign in with Google
      await setDoc(doc(db, 'employeeInvites', cleanEmail), {
        email: cleanEmail,
        businessId: business.id,
        employeeId: id,
        ownerId: business.ownerId,
        roleTitle: clampStr(input.roleTitle, 80),
        createdAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function removeEmployee(businessId: string, employeeId: string): Promise<void> {
  const path = `businesses/${businessId}/employees/${employeeId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Appointments CRUD ---
export async function saveAppointment(
  business: Business,
  input: Omit<Appointment, 'id' | 'businessId' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Promise<string> {
  const id = existingId || sanitizeId('apt');
  const path = `businesses/${business.id}/appointments/${id}`;
  try {
    if (existingId) {
      await updateDoc(doc(db, path), {
        customerId: input.customerId,
        customerName: clampStr(input.customerName, VALIDATION_LIMITS.MAX_NAME),
        serviceId: input.serviceId,
        serviceName: clampStr(input.serviceName, VALIDATION_LIMITS.MAX_BUSINESS_NAME),
        servicePrice: Math.max(0, Number(input.servicePrice) || 0),
        employeeId: input.employeeId || '',
        employeeName: clampStr(input.employeeName || '', VALIDATION_LIMITS.MAX_NAME),
        employeeEmail: clampStr(input.employeeEmail || '', VALIDATION_LIMITS.MAX_EMAIL),
        date: input.date,
        startTime: clampStr(input.startTime, 10),
        durationMinutes: Math.max(5, Math.min(1440, Math.round(Number(input.durationMinutes) || 60))),
        status: input.status,
        notes: clampStr(input.notes, VALIDATION_LIMITS.MAX_SHORT_NOTES),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, path), {
        id,
        businessId: business.id,
        ownerId: business.ownerId,
        customerId: input.customerId,
        customerName: clampStr(input.customerName, VALIDATION_LIMITS.MAX_NAME),
        serviceId: input.serviceId,
        serviceName: clampStr(input.serviceName, VALIDATION_LIMITS.MAX_BUSINESS_NAME),
        servicePrice: Math.max(0, Number(input.servicePrice) || 0),
        employeeId: input.employeeId || '',
        employeeName: clampStr(input.employeeName || '', VALIDATION_LIMITS.MAX_NAME),
        employeeEmail: clampStr(input.employeeEmail || '', VALIDATION_LIMITS.MAX_EMAIL),
        date: input.date,
        startTime: clampStr(input.startTime, 10),
        durationMinutes: Math.max(5, Math.min(1440, Math.round(Number(input.durationMinutes) || 60))),
        status: input.status,
        notes: clampStr(input.notes, VALIDATION_LIMITS.MAX_SHORT_NOTES),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function updateAppointmentStatusByRole(
  businessId: string,
  appointmentId: string,
  status: Appointment['status'],
  notes?: string
): Promise<void> {
  const path = `businesses/${businessId}/appointments/${appointmentId}`;
  try {
    const payload: Record<string, unknown> = {
      status,
      updatedAt: serverTimestamp(),
    };
    if (notes !== undefined) {
      payload.notes = clampStr(notes, VALIDATION_LIMITS.MAX_SHORT_NOTES);
    }
    await updateDoc(doc(db, path), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeAppointment(businessId: string, appointmentId: string): Promise<void> {
  const path = `businesses/${businessId}/appointments/${appointmentId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Invoices & Transactions ---
export async function saveInvoice(
  business: Business,
  input: Omit<Invoice, 'id' | 'businessId' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Promise<string> {
  const id = existingId || sanitizeId('inv');
  const path = `businesses/${business.id}/invoices/${id}`;
  try {
    if (existingId) {
      await updateDoc(doc(db, path), {
        itemSummary: clampStr(input.itemSummary, VALIDATION_LIMITS.MAX_ITEM_SUMMARY),
        subtotal: Math.max(0, Number(input.subtotal) || 0),
        taxRate: Math.max(0, Math.min(100, Number(input.taxRate) || 0)),
        taxAmount: Math.max(0, Number(input.taxAmount) || 0),
        total: Math.max(0, Number(input.total) || 0),
        status: input.status,
        dueDate: clampStr(input.dueDate, 20),
        paidDate: clampStr(input.paidDate || '', 20),
        notes: clampStr(input.notes, VALIDATION_LIMITS.MAX_SHORT_NOTES),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, path), {
        id,
        businessId: business.id,
        ownerId: business.ownerId,
        invoiceNumber: clampStr(input.invoiceNumber, 40),
        customerId: input.customerId,
        customerName: clampStr(input.customerName, VALIDATION_LIMITS.MAX_NAME),
        customerEmail: clampStr(input.customerEmail || '', VALIDATION_LIMITS.MAX_EMAIL),
        appointmentId: clampStr(input.appointmentId || '', VALIDATION_LIMITS.MAX_ID),
        itemSummary: clampStr(input.itemSummary, VALIDATION_LIMITS.MAX_ITEM_SUMMARY),
        subtotal: Math.max(0, Number(input.subtotal) || 0),
        taxRate: Math.max(0, Math.min(100, Number(input.taxRate) || 0)),
        taxAmount: Math.max(0, Number(input.taxAmount) || 0),
        total: Math.max(0, Number(input.total) || 0),
        status: input.status,
        dueDate: clampStr(input.dueDate, 20),
        paidDate: clampStr(input.paidDate || '', 20),
        notes: clampStr(input.notes, VALIDATION_LIMITS.MAX_SHORT_NOTES),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function markInvoicePaid(
  business: Business,
  invoice: Invoice,
  customer?: Customer
): Promise<void> {
  const invPath = `businesses/${business.id}/invoices/${invoice.id}`;
  const today = getTodayIsoDate();
  try {
    await updateDoc(doc(db, invPath), {
      status: 'paid',
      paidDate: today,
      updatedAt: serverTimestamp(),
    });

    // Record corresponding income transaction
    const txId = sanitizeId('tx');
    await setDoc(doc(db, `businesses/${business.id}/transactions/${txId}`), {
      id: txId,
      businessId: business.id,
      ownerId: business.ownerId,
      type: 'income',
      category: 'Service Revenue',
      description: `Invoice ${invoice.invoiceNumber} — ${invoice.customerName}`,
      amount: invoice.total,
      date: today,
      paymentMethod: 'Card / Invoice',
      invoiceId: invoice.id,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // Update customer spend & visit count if customer record exists
    if (customer) {
      await updateDoc(doc(db, `businesses/${business.id}/customers/${customer.id}`), {
        totalSpent: (customer.totalSpent || 0) + invoice.total,
        visitCount: (customer.visitCount || 0) + 1,
        lastVisitDate: today,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, invPath);
  }
}

export async function removeInvoice(businessId: string, invoiceId: string): Promise<void> {
  const path = `businesses/${businessId}/invoices/${invoiceId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveTransaction(
  business: Business,
  input: Omit<Transaction, 'id' | 'businessId' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Promise<string> {
  const id = existingId || sanitizeId('tx');
  const path = `businesses/${business.id}/transactions/${id}`;
  try {
    if (existingId) {
      await updateDoc(doc(db, path), {
        type: input.type,
        category: clampStr(input.category, VALIDATION_LIMITS.MAX_CATEGORY),
        description: clampStr(input.description, VALIDATION_LIMITS.MAX_ADDRESS),
        amount: Math.max(0, Number(input.amount) || 0),
        date: input.date,
        paymentMethod: clampStr(input.paymentMethod || 'Bank Transfer', 40),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, path), {
        id,
        businessId: business.id,
        ownerId: business.ownerId,
        type: input.type,
        category: clampStr(input.category, VALIDATION_LIMITS.MAX_CATEGORY),
        description: clampStr(input.description, VALIDATION_LIMITS.MAX_ADDRESS),
        amount: Math.max(0, Number(input.amount) || 0),
        date: input.date,
        paymentMethod: clampStr(input.paymentMethod || 'Bank Transfer', 40),
        invoiceId: clampStr(input.invoiceId || '', VALIDATION_LIMITS.MAX_ID),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function removeTransaction(businessId: string, transactionId: string): Promise<void> {
  const path = `businesses/${businessId}/transactions/${transactionId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Attendance ---
export async function saveAttendance(
  business: Business,
  input: Omit<AttendanceRecord, 'id' | 'businessId' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Promise<string> {
  const id = existingId || sanitizeId('att');
  const path = `businesses/${business.id}/attendance/${id}`;
  try {
    if (existingId) {
      await updateDoc(doc(db, path), {
        clockIn: clampStr(input.clockIn || '', 20),
        clockOut: clampStr(input.clockOut || '', 20),
        status: input.status,
        notes: clampStr(input.notes || '', 300),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, path), {
        id,
        businessId: business.id,
        ownerId: business.ownerId,
        employeeId: input.employeeId,
        employeeName: clampStr(input.employeeName, VALIDATION_LIMITS.MAX_NAME),
        employeeEmail: clampStr(input.employeeEmail || '', VALIDATION_LIMITS.MAX_EMAIL),
        date: input.date,
        clockIn: clampStr(input.clockIn || '', 20),
        clockOut: clampStr(input.clockOut || '', 20),
        status: input.status,
        notes: clampStr(input.notes || '', 300),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function clockOutEmployee(businessId: string, attendanceId: string, clockOutTime: string): Promise<void> {
  const path = `businesses/${businessId}/attendance/${attendanceId}`;
  try {
    await updateDoc(doc(db, path), {
      clockOut: clampStr(clockOutTime, 20),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// --- Super Admin Operations ---
export function subscribeAllBusinesses(cb: (items: Business[]) => void): Unsubscribe {
  const path = 'businesses';
  return onSnapshot(
    query(collection(db, path), orderBy('createdAt', 'desc')),
    (snap) => cb(snap.docs.map((d) => d.data() as Business)),
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export function subscribeOwnerBusinesses(ownerId: string, cb: (items: Business[]) => void): Unsubscribe {
  const path = 'businesses';
  return onSnapshot(
    query(collection(db, path), where('ownerId', '==', ownerId)),
    (snap) => cb(snap.docs.map((d) => d.data() as Business)),
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export function subscribeAllUsers(cb: (items: UserAccount[]) => void): Unsubscribe {
  const path = 'users';
  return onSnapshot(
    query(collection(db, path), orderBy('createdAt', 'desc')),
    (snap) => cb(snap.docs.map((d) => d.data() as UserAccount)),
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export function subscribeActivityLogs(cb: (items: ActivityLog[]) => void): Unsubscribe {
  const path = 'activityLogs';
  return onSnapshot(
    query(collection(db, path), orderBy('createdAt', 'desc')),
    (snap) => cb(snap.docs.map((d) => d.data() as ActivityLog)),
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export async function adminUpdateBusinessPlan(
  businessId: string,
  subscriptionTier: SubscriptionTier,
  status: BusinessStatus
): Promise<void> {
  const path = `businesses/${businessId}`;
  try {
    await updateDoc(doc(db, path), {
      subscriptionTier,
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminUpdateUserStatus(
  userId: string,
  status: UserAccount['status'],
  role: UserRole
): Promise<void> {
  const path = `users/${userId}`;
  try {
    await updateDoc(doc(db, path), {
      status,
      role,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// --- Optional Starter Data Seeder for Newly Registered Business ---
export async function seedStarterGymData(business: Business): Promise<void> {
  const batch = writeBatch(db);
  const today = getTodayIsoDate();
  const yesterday = getOffsetIsoDate(-1);
  const twoDaysAgo = getOffsetIsoDate(-2);
  const fiveDaysAgo = getOffsetIsoDate(-5);
  const twelveDaysAgo = getOffsetIsoDate(-12);
  const lastMonthDate = getOffsetIsoDate(-28);
  const tomorrow = getOffsetIsoDate(1);
  const inTwoDays = getOffsetIsoDate(2);

  // 4 Services
  const s1 = sanitizeId('srv');
  const s2 = sanitizeId('srv');
  const s3 = sanitizeId('srv');
  const s4 = sanitizeId('srv');

  const services: Array<Record<string, unknown>> = [
    { id: s1, name: '1-on-1 Personal Training', category: 'Personal Coaching', price: 85, durationMinutes: 60, description: 'Dedicated strength & conditioning coaching session tailored to client goals.', active: true },
    { id: s2, name: 'HIIT & Metabolic Conditioning', category: 'Group Class', price: 32, durationMinutes: 45, description: 'High-intensity interval training circuit capped at 12 participants.', active: true },
    { id: s3, name: 'Sports Recovery & Mobility', category: 'Recovery', price: 65, durationMinutes: 45, description: 'Guided myofascial release, percussion therapy, and joint mobility assessment.', active: true },
    { id: s4, name: 'Monthly Unlimited Membership', category: 'Membership', price: 169, durationMinutes: 60, description: 'Full facility floor access plus unlimited group classes per billing cycle.', active: true },
  ];

  services.forEach((s) => {
    const id = String(s.id);
    batch.set(doc(db, 'businesses', business.id, 'services', id), {
      ...s,
      businessId: business.id,
      ownerId: business.ownerId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  // 4 Customers
  const c1 = sanitizeId('cust');
  const c2 = sanitizeId('cust');
  const c3 = sanitizeId('cust');
  const c4 = sanitizeId('cust');

  const customers: Array<Record<string, unknown>> = [
    { id: c1, name: 'Elena Rostova', email: 'elena.rostova@example.com', phone: '+1 (415) 555-0142', membershipTier: 'Unlimited', notes: 'Focuses on marathon strength prep. Prefers morning slots.', totalSpent: 424, visitCount: 6, lastVisitDate: yesterday },
    { id: c2, name: 'Marcus Vance', email: 'marcus.vance@example.com', phone: '+1 (415) 555-0188', membershipTier: '10-Pack', notes: 'Recovering from shoulder strain; avoid overhead heavy presses.', totalSpent: 255, visitCount: 3, lastVisitDate: twoDaysAgo },
    { id: c3, name: 'Priya Nair', email: 'priya.nair@example.com', phone: '+1 (415) 555-0129', membershipTier: 'Unlimited', notes: 'Attends HIIT Tue/Thu mornings and monthly recovery.', totalSpent: 338, visitCount: 8, lastVisitDate: fiveDaysAgo },
    { id: c4, name: 'David Kim', email: 'david.kim@example.com', phone: '+1 (415) 555-0194', membershipTier: 'Drop-In', notes: 'Interested in upgrading to Monthly Unlimited after trial.', totalSpent: 117, visitCount: 2, lastVisitDate: twelveDaysAgo },
  ];

  customers.forEach((c) => {
    const id = String(c.id);
    batch.set(doc(db, 'businesses', business.id, 'customers', id), {
      ...c,
      businessId: business.id,
      ownerId: business.ownerId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  // 3 Employees
  const e1 = sanitizeId('emp');
  const e2 = sanitizeId('emp');
  const e3 = sanitizeId('emp');

  const employees: Array<Record<string, unknown>> = [
    { id: e1, name: 'Jordan Mercer', email: 'jordan.mercer@studio.local', phone: '+1 (415) 555-0210', roleTitle: 'Head Strength Coach', specialty: 'Barbell & Athletic Performance', hourlyRate: 42, status: 'active', linkedUid: null },
    { id: e2, name: 'Sofia Alvarez', email: 'sofia.alvarez@studio.local', phone: '+1 (415) 555-0214', roleTitle: 'Conditioning Instructor', specialty: 'HIIT & Endurance', hourlyRate: 36, status: 'active', linkedUid: null },
    { id: e3, name: 'Liam OConnor', email: 'liam.oconnor@studio.local', phone: '+1 (415) 555-0219', roleTitle: 'Recovery Specialist', specialty: 'Mobility & Rehab', hourlyRate: 38, status: 'active', linkedUid: null },
  ];

  employees.forEach((e) => {
    const id = String(e.id);
    batch.set(doc(db, 'businesses', business.id, 'employees', id), {
      ...e,
      businessId: business.id,
      ownerId: business.ownerId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  // 5 Appointments
  const appointments: Array<Record<string, unknown>> = [
    { id: sanitizeId('apt'), customerId: c1, customerName: 'Elena Rostova', serviceId: s1, serviceName: '1-on-1 Personal Training', servicePrice: 85, employeeId: e1, employeeName: 'Jordan Mercer', employeeEmail: 'jordan.mercer@studio.local', date: today, startTime: '09:00', durationMinutes: 60, status: 'confirmed', notes: 'Lower body power progression' },
    { id: sanitizeId('apt'), customerId: c2, customerName: 'Marcus Vance', serviceId: s3, serviceName: 'Sports Recovery & Mobility', servicePrice: 65, employeeId: e3, employeeName: 'Liam OConnor', employeeEmail: 'liam.oconnor@studio.local', date: today, startTime: '11:30', durationMinutes: 45, status: 'scheduled', notes: 'Rotator cuff mobility check' },
    { id: sanitizeId('apt'), customerId: c3, customerName: 'Priya Nair', serviceId: s2, serviceName: 'HIIT & Metabolic Conditioning', servicePrice: 32, employeeId: e2, employeeName: 'Sofia Alvarez', employeeEmail: 'sofia.alvarez@studio.local', date: tomorrow, startTime: '07:30', durationMinutes: 45, status: 'confirmed', notes: 'Morning studio circuit' },
    { id: sanitizeId('apt'), customerId: c4, customerName: 'David Kim', serviceId: s1, serviceName: '1-on-1 Personal Training', servicePrice: 85, employeeId: e1, employeeName: 'Jordan Mercer', employeeEmail: 'jordan.mercer@studio.local', date: inTwoDays, startTime: '17:00', durationMinutes: 60, status: 'scheduled', notes: 'Baseline movement screen' },
    { id: sanitizeId('apt'), customerId: c1, customerName: 'Elena Rostova', serviceId: s4, serviceName: 'Monthly Unlimited Membership', servicePrice: 169, employeeId: e2, employeeName: 'Sofia Alvarez', employeeEmail: 'sofia.alvarez@studio.local', date: yesterday, startTime: '08:00', durationMinutes: 60, status: 'completed', notes: 'Monthly renewal check-in' },
  ];

  appointments.forEach((a) => {
    const id = String(a.id);
    batch.set(doc(db, 'businesses', business.id, 'appointments', id), {
      ...a,
      businessId: business.id,
      ownerId: business.ownerId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  // 3 Invoices
  const inv1 = sanitizeId('inv');
  const inv2 = sanitizeId('inv');
  const inv3 = sanitizeId('inv');

  const invoices: Array<Record<string, unknown>> = [
    { id: inv1, invoiceNumber: 'INV-1041', customerId: c1, customerName: 'Elena Rostova', customerEmail: 'elena.rostova@example.com', itemSummary: 'Monthly Unlimited Membership + 1-on-1 Personal Training', subtotal: 254, taxRate: 8, taxAmount: 20.32, total: 274.32, status: 'paid', dueDate: yesterday, paidDate: yesterday, notes: 'Auto-settled on file' },
    { id: inv2, invoiceNumber: 'INV-1042', customerId: c2, customerName: 'Marcus Vance', customerEmail: 'marcus.vance@example.com', itemSummary: 'Sports Recovery & Mobility (3-Session Bundle)', subtotal: 195, taxRate: 8, taxAmount: 15.6, total: 210.6, status: 'pending', dueDate: tomorrow, paidDate: '', notes: 'Due upon next session' },
    { id: inv3, invoiceNumber: 'INV-1043', customerId: c4, customerName: 'David Kim', customerEmail: 'david.kim@example.com', itemSummary: '1-on-1 Personal Training Assessment', subtotal: 85, taxRate: 8, taxAmount: 6.8, total: 91.8, status: 'overdue', dueDate: fiveDaysAgo, paidDate: '', notes: 'Reminder sent via front desk' },
  ];

  invoices.forEach((inv) => {
    const id = String(inv.id);
    batch.set(doc(db, 'businesses', business.id, 'invoices', id), {
      ...inv,
      businessId: business.id,
      ownerId: business.ownerId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  // 6 Financial Transactions (spanning current & prior month for meaningful chart)
  const transactions: Array<Record<string, unknown>> = [
    { id: sanitizeId('tx'), type: 'income', category: 'Memberships', description: 'Monthly Recurring Gym Memberships Batch', amount: 3420, date: fiveDaysAgo, paymentMethod: 'Stripe Auto-Pay' },
    { id: sanitizeId('tx'), type: 'income', category: 'Service Revenue', description: 'Invoice INV-1041 — Elena Rostova', amount: 274.32, date: yesterday, paymentMethod: 'Card / Invoice', invoiceId: inv1 },
    { id: sanitizeId('tx'), type: 'income', category: 'Personal Coaching', description: 'Personal Training Package Renewals', amount: 1480, date: lastMonthDate, paymentMethod: 'Card Terminal' },
    { id: sanitizeId('tx'), type: 'expense', category: 'Facility Rent', description: 'Monthly Studio Lease & Common Area Fee', amount: 1850, date: twelveDaysAgo, paymentMethod: 'ACH Transfer' },
    { id: sanitizeId('tx'), type: 'expense', category: 'Equipment & Supplies', description: 'Kettlebell & Mobility Band Restock', amount: 430, date: twoDaysAgo, paymentMethod: 'Corporate Card' },
    { id: sanitizeId('tx'), type: 'expense', category: 'Utilities', description: 'Electricity, HVAC & Commercial Fiber', amount: 315, date: lastMonthDate, paymentMethod: 'ACH Transfer' },
  ];

  transactions.forEach((tx) => {
    const id = String(tx.id);
    batch.set(doc(db, 'businesses', business.id, 'transactions', id), {
      ...tx,
      businessId: business.id,
      ownerId: business.ownerId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  // 3 Attendance Records
  const attendance: Array<Record<string, unknown>> = [
    { id: sanitizeId('att'), employeeId: e1, employeeName: 'Jordan Mercer', employeeEmail: 'jordan.mercer@studio.local', date: today, clockIn: '06:45', clockOut: '', status: 'present', notes: 'Opening shift' },
    { id: sanitizeId('att'), employeeId: e2, employeeName: 'Sofia Alvarez', employeeEmail: 'sofia.alvarez@studio.local', date: today, clockIn: '07:10', clockOut: '', status: 'present', notes: 'Morning HIIT block' },
    { id: sanitizeId('att'), employeeId: e3, employeeName: 'Liam OConnor', employeeEmail: 'liam.oconnor@studio.local', date: yesterday, clockIn: '09:05', clockOut: '17:30', status: 'present', notes: 'Completed 5 recovery sessions' },
  ];

  attendance.forEach((att) => {
    const id = String(att.id);
    batch.set(doc(db, 'businesses', business.id, 'attendance', id), {
      ...att,
      businessId: business.id,
      ownerId: business.ownerId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  await batch.commit();
}

export async function clearBusinessExistsCheck(businessId: string): Promise<boolean> {
  const docs = await getDocs(query(collection(db, 'businesses', businessId, 'services')));
  return !docs.empty;
}
