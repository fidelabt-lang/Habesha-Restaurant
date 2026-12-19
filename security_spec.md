# Security Specification — Vespera Restaurant Platform

## 1. Data Invariants
1. **Menu Integrity**: Only verified restaurant staff or bootstrapped admins may create, update, or delete `/menuItems/{itemId}`. Public visitors can only read menu items.
2. **Floor Plan & Inventory Isolation**: `/diningTables/{tableId}` and `/inventoryItems/{itemId}` are strictly operational back-of-house collections; unauthenticated users and non-staff guests have zero read or write access.
3. **Order Ownership & Terminal Locking**: An order in `/orders/{orderId}` must bind `guestUid` to `request.auth.uid` (unless created by staff on behalf of a walk-in) and enforce server timestamps (`request.time`). Once `status` reaches `'Paid'` or `'Cancelled'`, non-admin updates are strictly blocked.
4. **Master Gate on Line Items**: Subcollection `/orders/{orderId}/items/{lineId}` verifies parent `/orders/{orderId}` existence and ownership/staff permission via `get()`.
5. **PII Isolation on Reservations & Staff**: `/reservations/{reservationId}` contains `guestEmail` and `guestPhone`, and `/staffDirectory/{uid}` contains `email` and `hourlyRateCents`. Reads and list queries are restricted strictly to `isStaff()` or `resource.data.guestUid == request.auth.uid` (for reservations) / `uid == request.auth.uid` (for own staff record).
6. **Privilege Escalation Prevention**: Users cannot self-assign `admins/{uid}` or `staffDirectory/{uid}` records, nor modify `role`, `active`, or `hourlyRateCents` on their own `staffDirectory` profile.
7. **Email Verification Mandate**: Every authenticated write requires `request.auth.token.email_verified == true`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Shadow Field Injection on Menu Item**: `{ id: "m1", name: "Steak", ..., isAdminOverride: true }` -> Rejected by `hasOnly(...)` schema check.
2. **Unverified Email Spoofing Admin**: Token `{ email: "fidelabt@gmail.com", email_verified: false }` writing to `/menuItems/m1` -> Rejected by `email_verified == true` check.
3. **ID Poisoning (1.5KB Document ID)**: Creating `/orders/<1500-char-string>` -> Rejected by `isValidId(orderId)` (`size() <= 64` / `128`).
4. **Guest Reading Another Guest's Reservation PII**: Authenticated guest B calling `get` or `list` on `/reservations` without `where('guestUid', '==', uid)` -> Rejected by `allow get, list` rule.
5. **Guest Self-Promoting to Staff**: Guest calling `setDoc` on `/staffDirectory/{myUid}` with `role: "Manager", active: true` -> Rejected (`allow create: if isAdmin()`).
6. **Staff Self-Raising Pay / Role**: Staff member updating `hourlyRateCents` or `role` on `/staffDirectory/{myUid}` -> Rejected by `affectedKeys().hasOnly(['onShift', 'updatedAt'])`.
7. **Forged Client Timestamp**: Creating `/orders/o1` with `createdAt` set to a past date instead of `serverTimestamp()` -> Rejected by `incoming().createdAt == request.time`.
8. **Mutating Terminal Paid Order**: Updating `totalCents` or `status` on an order where `existing().status == 'Paid'` as a non-admin -> Rejected by terminal lock.
9. **Guest Marking Own Pickup Order Paid**: Guest updating `/orders/{orderId}` `status` from `'Queued'` to `'Paid'` without staff role -> Rejected (guests may only cancel `'Queued'` orders).
10. **Orphaned Order Line Item**: Creating `/orders/nonexistent_order/items/l1` -> Rejected by `exists(/databases/$(database)/documents/orders/$(orderId))`.
11. **Oversized Description / Note Exhaustion**: Creating `/reservations/r1` with a 50KB `notes` string -> Rejected by `notes.size() <= 240`.
12. **Blanket List Scraping on Orders**: Non-staff user issuing an unscoped `collection(db, 'orders')` query -> Rejected by `allow list: if isStaff() || (isSignedIn() && resource.data.guestUid == request.auth.uid)`.
