// Security Rules Regression Specification (Unit Verification Matrix)
// Covers all 12 Dirty Dozen payloads defined in security_spec.md.

export interface DirtyDozenCase {
  id: number;
  name: string;
  collection: string;
  expectedOutcome: 'PERMISSION_DENIED';
  enforcedByRule: string;
}

export const DIRTY_DOZEN_MATRIX: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Shadow Field Injection on MenuItem',
    collection: 'menuItems',
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedByRule: 'isValidMenuItem(data) -> data.keys().hasOnly([...])',
  },
  {
    id: 2,
    name: 'Unverified Email Spoofing Admin',
    collection: 'menuItems',
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedByRule: 'isVerifiedUser() -> request.auth.token.email_verified == true',
  },
  {
    id: 3,
    name: 'ID Poisoning (1.5KB Document ID)',
    collection: 'orders',
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedByRule: 'isValidId(orderId) -> id.size() <= 64',
  },
  {
    id: 4,
    name: 'Guest Reading Another Guest Reservation PII',
    collection: 'reservations',
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedByRule: 'allow get, list -> isStaff() || resource.data.guestUid == request.auth.uid',
  },
  {
    id: 5,
    name: 'Guest Self-Promoting to Staff',
    collection: 'staffDirectory',
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedByRule: 'allow create: if isAdmin()',
  },
  {
    id: 6,
    name: 'Staff Self-Raising Pay or Role',
    collection: 'staffDirectory',
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedByRule: 'isOwner(uid) -> affectedKeys().hasOnly(["onShift", "updatedAt"])',
  },
  {
    id: 7,
    name: 'Forged Client Timestamp on Order',
    collection: 'orders',
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedByRule: 'incoming().createdAt == request.time && incoming().updatedAt == request.time',
  },
  {
    id: 8,
    name: 'Mutating Terminal Paid Order',
    collection: 'orders',
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedByRule: 'existing().status != "Paid" && existing().status != "Cancelled"',
  },
  {
    id: 9,
    name: 'Guest Marking Own Pickup Order Paid',
    collection: 'orders',
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedByRule: 'incoming().status == "Cancelled" && affectedKeys().hasOnly(["status", "updatedAt"])',
  },
  {
    id: 10,
    name: 'Orphaned Order Line Item',
    collection: 'orders/{orderId}/items',
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedByRule: 'exists(/databases/$(database)/documents/orders/$(orderId))',
  },
  {
    id: 11,
    name: 'Oversized Notes Resource Exhaustion',
    collection: 'reservations',
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedByRule: 'data.notes is string && data.notes.size() <= 240',
  },
  {
    id: 12,
    name: 'Blanket List Scraping on Orders',
    collection: 'orders',
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedByRule: 'allow list: if isStaff() || (isSignedIn() && resource.data.guestUid == request.auth.uid)',
  },
];
