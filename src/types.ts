export type MenuCategory = 'Starters' | 'Wood-Fired' | 'Beverages' | 'Hot Drinks' | 'Cellar & Bar' | 'Desserts';
export type KitchenStation = 'Grill' | 'Garde Manger' | 'Pastry' | 'Bar' | 'Espresso Bar';
export type DiningZone = 'Main Dining' | 'Hearth Counter' | 'Patio' | 'Private Room';
export type TableStatus = 'Available' | 'Occupied' | 'Reserved' | 'Check Requested';
export type OrderChannel =
  | 'Dine-In'
  | 'Take Away'
  | 'Delivery'
  | 'Courier'
  | 'Online Order'
  | 'Pickup'
  | 'Bar Tab';
export type OrderStatus = 'Queued' | 'Preparing' | 'Ready' | 'Served' | 'Paid' | 'Cancelled';
export type PaymentTiming = 'Pre-Payment' | 'Post-Payment';
export type PaymentStatus = 'Pending' | 'Paid' | 'Refunded';
export type PaymentMethod = 'Card Online' | 'Apple Pay' | 'Card Terminal' | 'Cash' | 'Pay at Counter';
export type ReservationStatus = 'Confirmed' | 'Seated' | 'Completed' | 'Cancelled';
export type InventoryCategory = 'Produce' | 'Proteins' | 'Dairy & Dry' | 'Beverage & Cellar' | 'Packaging';
export type StaffRole = 'Manager' | 'Server' | 'Line Cook' | 'Host' | 'Bartender';
export type CustomerTier = 'Regular' | 'VIP' | 'Wine Club';
export type ExpenseCategory = 'Food & Beverage' | 'Labor' | 'Utilities' | 'Maintenance' | 'Supplies';

// Validation constants synchronized verbatim with firebase-blueprint.json & firestore.rules
export const SCHEMA_LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  DATE_PATTERN: /^\d{4}-\d{2}-\d{2}$/,
  ID_MAX: 64,
  UID_MAX: 128,
  NAME_MAX: 80,
  DESC_MAX: 300,
  NOTES_MAX: 240,
  EMAIL_MAX: 120,
  PHONE_MAX: 32,
  SUMMARY_MAX: 400,
  IMAGE_URL_MAX: 300,
  ADDRESS_MAX: 180,
  COURIER_MAX: 60,
  PRICE_CENTS_MAX: 1000000,
  DELIVERY_FEE_CENTS_MAX: 50000,
  DIETARY_TAGS_MAX: 4,
  DIETARY_TAG_LEN_MAX: 24,
} as const;

export interface MenuItem {
  id: string;
  name: string;
  category: MenuCategory;
  description: string;
  priceCents: number;
  station: KitchenStation;
  dietaryTags: string[];
  imageUrl: string;
  available: boolean;
  featured: boolean;
  updatedBy: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface DiningTable {
  id: string;
  label: string;
  zone: DiningZone;
  seats: number;
  status: TableStatus;
  serverName: string;
  activeOrderId: string;
  guestCount: number;
  updatedAtMs: number;
}

export interface OrderLineDraft {
  menuItemId: string;
  name: string;
  quantity: number;
  unitPriceCents: number;
  station: KitchenStation;
}

export interface RestaurantOrder {
  id: string;
  orderNumber: string;
  channel: OrderChannel;
  tableId: string;
  tableLabel: string;
  guestUid: string;
  guestName: string;
  status: OrderStatus;
  paymentTiming: PaymentTiming;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod;
  paymentRef: string;
  summaryText: string;
  station: KitchenStation | 'Mixed';
  itemCount: number;
  subtotalCents: number;
  taxCents: number;
  deliveryFeeCents?: number;
  totalCents: number;
  notes: string;
  fulfillmentAddress?: string;
  courierService?: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface Reservation {
  id: string;
  guestUid: string;
  guestName: string;
  guestEmail: string;
  guestPhone: string;
  date: string;
  timeSlot: string;
  partySize: number;
  seatingZone: DiningZone;
  notes: string;
  status: ReservationStatus;
  assignedTableId: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface InventoryItem {
  id: string;
  name: string;
  category: InventoryCategory;
  unit: string;
  quantityOnHand: number;
  parLevel: number;
  unitCostCents: number;
  supplier: string;
  updatedAtMs: number;
}

export interface StaffMember {
  uid: string;
  name: string;
  email: string;
  role: StaffRole;
  onShift: boolean;
  station: string;
  hourlyRateCents: number;
  active: boolean;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface Customer {
  id: string;
  name: string;
  email: string;
  phone: string;
  tier: CustomerTier;
  visitsCount: number;
  totalSpentCents: number;
  dietaryPreferences: string;
  notes: string;
  lastVisitDate: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface Expense {
  id: string;
  title: string;
  category: ExpenseCategory;
  vendor: string;
  amountCents: number;
  date: string;
  notes: string;
  recordedBy: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export type AppSurface = 'website' | 'management' | 'windows';
export type ManagementTab =
  | 'overview'
  | 'pos'
  | 'orders'
  | 'kds'
  | 'tables'
  | 'reservations'
  | 'inventory'
  | 'customers'
  | 'menu'
  | 'staff'
  | 'reports';

export function formatCurrency(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

export function sanitizeId(raw: string, maxLen = 64): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, maxLen);
  return cleaned || `item_${Date.now()}`;
}

export function clampStr(raw: string, maxLen: number): string {
  return raw.trim().slice(0, maxLen);
}
