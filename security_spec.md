# Security Specification & Payload-First TDD

## 1. Data Invariants
1. **Identity & Role Integrity**: Regular users cannot self-assign `super_admin` on `/users/{userId}` creation or update. Only the bootstrapped Super Admin (`rsairohit2026@gmail.com` with `email_verified == true`) or an admin-provisioned record grants platform-wide administration.
2. **Employee Verification**: Users can only register with `role == 'employee'` if an invite exists at `/employeeInvites/{email}` matching their verified email and `businessId`.
3. **Tenant Isolation (Master Gate)**: All subcollections under `/businesses/{businessId}` verify ownership against `/businesses/{businessId}` (`ownerId == request.auth.uid`) or verified employee access (`/businesses/{businessId}/employeeAccess/{uid}`).
4. **PII Isolation**: User email and phone are stored in `/users/{userId}/private/info` readable only by the user or Super Admin.
5. **Immutable Ownership & Temporal Integrity**: `ownerId`, `businessId`, and `createdAt` cannot be modified after creation. `createdAt` and `updatedAt` must equal `request.time`.
6. **Terminal State Protection**: Completed or cancelled appointments and paid or cancelled invoices cannot be arbitrarily mutated by non-admin employees or downgraded without explicit owner/admin authorization.
7. **Strict Schema Enforcement**: Every write checks `keys().hasAll(...)` and `keys().hasOnly(...)` on create, and `diff(existing()).affectedKeys().hasOnly(...)` on update, plus string `.size()` bounds and ID regex `^[a-zA-Z0-9_\-]+$`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Privilege Escalation on User Create**: `{ uid: "attacker", displayName: "Bob", role: "super_admin", status: "active" }` -> `PERMISSION_DENIED`.
2. **Ghost Field Shadow Update**: Updating `/businesses/{id}` with `{ name: "Gym", isVerified: true }` -> `PERMISSION_DENIED`.
3. **Email Spoofing**: Token with `email: "rsairohit2026@gmail.com"` and `email_verified: false` reading `/businesses` -> `PERMISSION_DENIED`.
4. **Cross-Tenant Subcollection Write**: Owner of Business A creating a service under `/businesses/businessB/services/s1` -> `PERMISSION_DENIED`.
5. **OwnerId Hijack**: Updating `/businesses/{id}/customers/{cid}` to change `ownerId` -> `PERMISSION_DENIED`.
6. **Unbounded ID Poisoning**: Creating document with `id` > 128 chars or special characters `../admin` -> `PERMISSION_DENIED`.
7. **Timestamp Forgery**: Creating a transaction with `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time` -> `PERMISSION_DENIED`.
8. **Employee Financial Mutation**: An employee attempting to delete or modify `/businesses/{id}/transactions/{txId}` -> `PERMISSION_DENIED`.
9. **Employee Subscription Tampering**: Business owner attempting to update `subscriptionTier: "enterprise"` on `/businesses/{id}` -> `PERMISSION_DENIED`.
10. **PII Snooping**: Authenticated User A reading `/users/userB/private/info` -> `PERMISSION_DENIED`.
11. **Paid Invoice Tampering**: Non-admin user attempting to edit `total` on a `paid` invoice -> `PERMISSION_DENIED`.
12. **Blanket List Query**: Unauthenticated or cross-tenant `list` on `/businesses/{id}/invoices` -> `PERMISSION_DENIED`.
