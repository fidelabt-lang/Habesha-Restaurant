import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  BookOpen,
  ChefHat,
  Check,
  ClipboardList,
  Database,
  Download,
  FileSpreadsheet,
  Globe,
  Grid2x2,
  Laptop,
  LayoutDashboard,
  LogIn,
  LogOut,
  Maximize2,
  Minimize2,
  Minus,
  Package,
  Plus,
  Printer,
  Receipt,
  Search,
  ShoppingBag,
  Trash2,
  UserCheck,
  Users,
  UtensilsCrossed,
} from 'lucide-react';
import { downloadWindowsLauncher } from '../hooks/usePWAInstall';
import {
  COURIER_PARTNER_LABELS,
  COURIER_PARTNERS,
  CUSTOMER_TIER_LABELS,
  EXPENSE_CATEGORY_LABELS,
  INVENTORY_CATEGORY_LABELS,
  Language,
  localizeMenuItem,
  MENU_CATEGORY_LABELS,
  NAV_TAB_LABELS,
  ORDER_CHANNEL_LABELS,
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  PAYMENT_TIMING_LABELS,
  RESERVATION_STATUS_LABELS,
  STAFF_ROLE_LABELS,
  STATION_LABELS,
  TABLE_STATUS_LABELS,
  TEXT,
  ZONE_LABELS,
} from '../i18n/translations';
import {
  AppSurface,
  Customer,
  CustomerTier,
  DiningTable,
  Expense,
  ExpenseCategory,
  formatCurrency,
  InventoryCategory,
  InventoryItem,
  KitchenStation,
  ManagementTab,
  MenuCategory,
  MenuItem,
  OrderChannel,
  OrderLineDraft,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  PaymentTiming,
  Reservation,
  ReservationStatus,
  RestaurantOrder,
  StaffMember,
  StaffRole,
  TableStatus,
} from '../types';

interface ManagementSuiteProps {
  language: Language;
  onChangeLanguage: (lang: Language) => void;
  surface: AppSurface;
  userEmail: string | null;
  isStaff: boolean;
  isAdmin: boolean;
  cloudSyncedMenu: boolean;
  seeding: boolean;
  isInstallable: boolean;
  isInstalled: boolean;
  onInstallPWA: () => Promise<boolean>;
  onSignIn: () => Promise<unknown>;
  onSignOut: () => Promise<void>;
  onSeedDatabase: () => Promise<void>;
  onSwitchSurface: (surface: AppSurface) => void;
  menuItems: MenuItem[];
  tables: DiningTable[];
  orders: RestaurantOrder[];
  reservations: Reservation[];
  inventory: InventoryItem[];
  staff: StaffMember[];
  customers: Customer[];
  expenses: Expense[];
  metrics: {
    activeOrderCount: number;
    paidRevenueCents: number;
    collectedPaymentsCents: number;
    pendingPaymentsCents: number;
    refundedPaymentsCents: number;
    prepaidVolumeCents: number;
    postpaidVolumeCents: number;
    prepaidCount: number;
    postpaidPendingCount: number;
    onlineOrderCount: number;
    openVolumeCents: number;
    occupiedTables: number;
    totalTables: number;
    lowStockCount: number;
    inventoryValuationCents: number;
    coversTonight: number;
    totalExpensesCents: number;
    netOperatingCents: number;
    customerCount: number;
    vipCount: number;
  };
  onCreateOrder: (params: {
    channel: OrderChannel;
    tableId: string;
    tableLabel: string;
    guestName: string;
    lines: OrderLineDraft[];
    notes: string;
    fulfillmentAddress?: string;
    courierService?: string;
    deliveryFeeCents?: number;
    paymentMethod?: PaymentMethod;
    paymentStatus?: PaymentStatus;
    paymentTiming?: PaymentTiming;
    paymentRef?: string;
  }) => Promise<RestaurantOrder>;
  onUpdateOrderStatus: (orderId: string, status: OrderStatus, tableId?: string) => Promise<void>;
  onRecordOrderPayment: (params: {
    orderId: string;
    paymentMethod: PaymentMethod;
    paymentStatus: PaymentStatus;
    paymentTiming?: PaymentTiming;
    paymentRef?: string;
    tableId?: string;
    settleCheck?: boolean;
  }) => Promise<void>;
  onUpdateTable: (
    tableId: string,
    patch: Partial<Pick<DiningTable, 'status' | 'serverName' | 'guestCount' | 'activeOrderId'>>
  ) => Promise<void>;
  onUpdateReservationStatus: (
    reservationId: string,
    status: ReservationStatus,
    assignedTableId?: string
  ) => Promise<void>;
  onToggleMenuAvailability: (item: MenuItem) => Promise<void>;
  onSaveMenuItem: (draft: Omit<MenuItem, 'createdAtMs' | 'updatedAtMs' | 'updatedBy'>) => Promise<void>;
  onDeleteMenuItem: (itemId: string) => Promise<void>;
  onAdjustInventory: (item: InventoryItem, delta: number) => Promise<void>;
  onAddInventoryItem: (params: {
    name: string;
    category: InventoryCategory;
    unit: string;
    quantityOnHand: number;
    parLevel: number;
    unitCostCents: number;
    supplier: string;
  }) => Promise<void>;
  onDeleteInventoryItem: (itemId: string) => Promise<void>;
  onSaveCustomer: (params: {
    id?: string;
    name: string;
    email: string;
    phone: string;
    tier: CustomerTier;
    dietaryPreferences: string;
    notes: string;
    visitsCount?: number;
    totalSpentCents?: number;
    lastVisitDate?: string;
  }) => Promise<void>;
  onRecordCustomerVisit: (customer: Customer, spendCents: number) => Promise<void>;
  onDeleteCustomer: (customerId: string) => Promise<void>;
  onAddExpense: (params: {
    title: string;
    category: ExpenseCategory;
    vendor: string;
    amountCents: number;
    date: string;
    notes: string;
  }) => Promise<void>;
  onDeleteExpense: (expenseId: string) => Promise<void>;
  onToggleStaffShift: (member: StaffMember) => Promise<void>;
  onAddStaffMember: (params: {
    name: string;
    email: string;
    role: StaffRole;
    station: string;
    hourlyRateCents: number;
  }) => Promise<void>;
}

const NAV_ITEMS: Array<{
  id: ManagementTab;
  label: string;
  shortcut: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'overview', label: 'Overview', shortcut: 'F1', icon: LayoutDashboard },
  { id: 'pos', label: 'POS Register', shortcut: 'F2', icon: Receipt },
  { id: 'orders', label: 'Orders & Payments', shortcut: 'F3', icon: ShoppingBag },
  { id: 'kds', label: 'Kitchen Display', shortcut: 'F4', icon: ChefHat },
  { id: 'tables', label: 'Floor Plan', shortcut: 'F5', icon: Grid2x2 },
  { id: 'reservations', label: 'Reservations', shortcut: 'F6', icon: ClipboardList },
  { id: 'inventory', label: 'Inventory', shortcut: 'F7', icon: Package },
  { id: 'customers', label: 'Customers', shortcut: 'F8', icon: UserCheck },
  { id: 'menu', label: 'Menu Catalog', shortcut: 'F9', icon: BookOpen },
  { id: 'staff', label: 'Staff & Shifts', shortcut: 'F10', icon: Users },
  { id: 'reports', label: 'Reports & Ledger', shortcut: 'F11', icon: BarChart3 },
];

export const ManagementSuite: React.FC<ManagementSuiteProps> = ({
  language,
  onChangeLanguage,
  surface,
  userEmail,
  isStaff,
  isAdmin,
  cloudSyncedMenu,
  seeding,
  isInstallable,
  isInstalled,
  onInstallPWA,
  onSignIn,
  onSignOut,
  onSeedDatabase,
  onSwitchSurface,
  menuItems,
  tables,
  orders,
  reservations,
  inventory,
  staff,
  customers,
  expenses,
  metrics,
  onCreateOrder,
  onUpdateOrderStatus,
  onRecordOrderPayment,
  onUpdateTable,
  onUpdateReservationStatus,
  onToggleMenuAvailability,
  onSaveMenuItem,
  onDeleteMenuItem,
  onAdjustInventory,
  onAddInventoryItem,
  onDeleteInventoryItem,
  onSaveCustomer,
  onRecordCustomerVisit,
  onDeleteCustomer,
  onAddExpense,
  onDeleteExpense,
  onToggleStaffShift,
  onAddStaffMember,
}) => {
  const t = TEXT[language];
  const isWindowsMode = surface === 'windows';
  const [activeTab, setActiveTab] = useState<ManagementTab>(isWindowsMode ? 'pos' : 'overview');
  const [isFullscreen, setIsFullscreen] = useState(false);

  // POS Register State
  const [posCategory, setPosCategory] = useState<'All' | MenuCategory>('All');
  const [posSearch, setPosSearch] = useState('');
  const [posChannel, setPosChannel] = useState<OrderChannel>('Dine-In');
  const [posTableId, setPosTableId] = useState<string>(tables[0]?.id || '');
  const [posGuestName, setPosGuestName] = useState('');
  const [posAddress, setPosAddress] = useState('');
  const [posCourier, setPosCourier] = useState<string>(COURIER_PARTNERS[0]);
  const [posNotes, setPosNotes] = useState('');
  const [posPaymentTiming, setPosPaymentTiming] = useState<PaymentTiming>('Post-Payment');
  const [posPaymentMethod, setPosPaymentMethod] = useState<PaymentMethod>('Card Terminal');
  const [posLines, setPosLines] = useState<OrderLineDraft[]>([]);
  const [posNotice, setPosNotice] = useState('');

  // Orders & Payments Ledger State
  const [orderStatusFilter, setOrderStatusFilter] = useState<'All' | OrderStatus>('All');
  const [orderChannelFilter, setOrderChannelFilter] = useState<'All' | OrderChannel>('All');
  const [orderPaymentFilter, setOrderPaymentFilter] = useState<'All' | PaymentStatus>('All');
  const [orderTimingFilter, setOrderTimingFilter] = useState<'All' | PaymentTiming>('All');
  const [orderSearch, setOrderSearch] = useState('');
  const [selectedOrderId, setSelectedOrderId] = useState<string>(orders[0]?.id || '');
  const [collectMethod, setCollectMethod] = useState<PaymentMethod>('Card Terminal');

  // Floor Plan Inspector State
  const [selectedTableId, setSelectedTableId] = useState<string>(tables[0]?.id || '');
  const [tableServerInput, setTableServerInput] = useState('Elena Vance');
  const [tableGuestCount, setTableGuestCount] = useState(2);

  // Reservations Filter State
  const [resFilter, setResFilter] = useState<'All' | ReservationStatus>('All');
  const [resSearch, setResSearch] = useState('');

  // Inventory State
  const [invCatFilter, setInvCatFilter] = useState<'All' | InventoryCategory>('All');
  const [invSearch, setInvSearch] = useState('');
  const [invLowOnly, setInvLowOnly] = useState(false);
  const [showAddInv, setShowAddInv] = useState(false);
  const [invName, setInvName] = useState('');
  const [invCat, setInvCat] = useState<InventoryCategory>('Produce');
  const [invUnit, setInvUnit] = useState('lbs');
  const [invQty, setInvQty] = useState('12');
  const [invPar, setInvPar] = useState('10');
  const [invCostDollars, setInvCostDollars] = useState('8.50');
  const [invSupplier, setInvSupplier] = useState('');

  // Customers CRM State
  const [custTierFilter, setCustTierFilter] = useState<'All' | CustomerTier>('All');
  const [custSearch, setCustSearch] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>(customers[0]?.id || '');
  const [showAddCustomer, setShowAddCustomer] = useState(false);
  const [custName, setCustName] = useState('');
  const [custEmail, setCustEmail] = useState('');
  const [custPhone, setCustPhone] = useState('');
  const [custTier, setCustTier] = useState<CustomerTier>('Regular');
  const [custDietary, setCustDietary] = useState('');
  const [custNotes, setCustNotes] = useState('');

  // Menu Catalog State
  const [showAddDish, setShowAddDish] = useState(false);
  const [newDishName, setNewDishName] = useState('');
  const [newDishCategory, setNewDishCategory] = useState<MenuCategory>('Wood-Fired');
  const [newDishStation, setNewDishStation] = useState<KitchenStation>('Grill');
  const [newDishPriceDollars, setNewDishPriceDollars] = useState('28.00');
  const [newDishDesc, setNewDishDesc] = useState('');

  // Staff State
  const [showAddStaff, setShowAddStaff] = useState(false);
  const [staffName, setStaffName] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffRole, setStaffRole] = useState<StaffRole>('Server');
  const [staffStation, setStaffStation] = useState('Main Dining');
  const [staffRateDollars, setStaffRateDollars] = useState('25.00');

  // Reports & Expenses State
  const [expCatFilter, setExpCatFilter] = useState<'All' | ExpenseCategory>('All');
  const [showAddExpense, setShowAddExpense] = useState(false);
  const [expTitle, setExpTitle] = useState('');
  const [expCat, setExpCat] = useState<ExpenseCategory>('Food & Beverage');
  const [expVendor, setExpVendor] = useState('');
  const [expAmountDollars, setExpAmountDollars] = useState('120.00');
  const [expDate, setExpDate] = useState(new Date().toISOString().slice(0, 10));
  const [expNotes, setExpNotes] = useState('');

  useEffect(() => {
    if (surface === 'windows') {
      setActiveTab('pos');
    }
  }, [surface]);

  // Windows Keyboard Shortcuts (F1 - F11)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const keys = ['F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8', 'F9', 'F10', 'F11'];
      const idx = keys.indexOf(e.key);
      if (idx !== -1 && NAV_ITEMS[idx]) {
        e.preventDefault();
        setActiveTab(NAV_ITEMS[idx].id);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      setIsFullscreen((v) => !v);
    }
  };

  // POS Helpers
  const filteredPosMenu = useMemo(() => {
    const term = posSearch.trim().toLowerCase();
    return menuItems.filter((item) => {
      if (posCategory !== 'All' && item.category !== posCategory) return false;
      if (term && !item.name.toLowerCase().includes(term)) return false;
      return true;
    });
  }, [menuItems, posCategory, posSearch]);

  const posSubtotalCents = useMemo(
    () => posLines.reduce((sum, l) => sum + l.unitPriceCents * l.quantity, 0),
    [posLines]
  );
  const posTaxCents = Math.round(posSubtotalCents * 0.09);
  const posDeliveryFeeCents =
    posLines.length === 0 ? 0 : posChannel === 'Delivery' ? 500 : posChannel === 'Courier' ? 800 : 0;

  const addPosItem = (item: MenuItem) => {
    if (!item.available) return;
    setPosLines((prev) => {
      const found = prev.find((l) => l.menuItemId === item.id);
      if (found) {
        return prev.map((l) =>
          l.menuItemId === item.id ? { ...l, quantity: Math.min(30, l.quantity + 1) } : l
        );
      }
      return [
        ...prev,
        {
          menuItemId: item.id,
          name: item.name,
          quantity: 1,
          unitPriceCents: item.priceCents,
          station: item.station,
        },
      ];
    });
    setPosNotice('');
  };

  const adjustPosLine = (menuItemId: string, delta: number) => {
    setPosLines((prev) =>
      prev
        .map((l) => (l.menuItemId === menuItemId ? { ...l, quantity: l.quantity + delta } : l))
        .filter((l) => l.quantity > 0)
    );
  };

  const handlePosTimingChange = (timing: PaymentTiming) => {
    setPosPaymentTiming(timing);
    if (timing === 'Pre-Payment' && posPaymentMethod === 'Pay at Counter') {
      setPosPaymentMethod('Card Terminal');
    }
  };

  const handleFireOrder = async (collectImmediately = false) => {
    if (posLines.length === 0) return;
    const chosenTable = tables.find((t) => t.id === posTableId);
    const shouldCollect = posPaymentTiming === 'Pre-Payment' || collectImmediately;
    const effectiveMethod: PaymentMethod =
      shouldCollect && posPaymentMethod === 'Pay at Counter' ? 'Card Terminal' : posPaymentMethod;
    const tableLabel =
      posChannel === 'Dine-In' && chosenTable
        ? chosenTable.label
        : posChannel === 'Bar Tab'
          ? 'Bar'
          : posChannel;
    const created = await onCreateOrder({
      channel: posChannel,
      tableId: posChannel === 'Dine-In' && chosenTable ? chosenTable.id : '',
      tableLabel,
      guestName:
        posGuestName.trim() ||
        (posChannel === 'Dine-In' && chosenTable ? `${t.tableLabel} ${chosenTable.label}` : t.walkInGuest),
      lines: posLines,
      notes: posNotes.trim(),
      fulfillmentAddress:
        posChannel === 'Delivery' || posChannel === 'Courier' ? posAddress.trim() : '',
      courierService:
        posChannel === 'Courier'
          ? posCourier
          : posChannel === 'Delivery'
            ? 'Vespera House Driver'
            : '',
      deliveryFeeCents: posChannel === 'Delivery' ? 500 : posChannel === 'Courier' ? 800 : 0,
      paymentTiming: posPaymentTiming,
      paymentMethod: effectiveMethod,
      paymentStatus: shouldCollect ? 'Paid' : 'Pending',
    });
    setPosLines([]);
    setPosNotes('');
    setPosGuestName('');
    setPosAddress('');
    setPosNotice(
      shouldCollect
        ? `${created.orderNumber} (${PAYMENT_TIMING_LABELS[posPaymentTiming][language]} · ${PAYMENT_METHOD_LABELS[effectiveMethod][language]}) ${t.paidSentKitchen}`
        : `${created.orderNumber} (${PAYMENT_TIMING_LABELS[posPaymentTiming][language]}) ${t.firedOpenKitchen}`
    );
    setSelectedOrderId(created.id);
  };

  // Orders & Payments Ledger Helpers
  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((o) => {
      if (orderStatusFilter !== 'All' && o.status !== orderStatusFilter) return false;
      if (orderChannelFilter !== 'All' && o.channel !== orderChannelFilter) return false;
      if (orderPaymentFilter !== 'All' && o.paymentStatus !== orderPaymentFilter) return false;
      if (orderTimingFilter !== 'All' && o.paymentTiming !== orderTimingFilter) return false;
      if (
        q &&
        !o.orderNumber.toLowerCase().includes(q) &&
        !o.guestName.toLowerCase().includes(q) &&
        !o.summaryText.toLowerCase().includes(q) &&
        !o.paymentRef.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [orders, orderStatusFilter, orderChannelFilter, orderPaymentFilter, orderTimingFilter, orderSearch]);

  const selectedOrder =
    orders.find((o) => o.id === selectedOrderId) || filteredOrders[0] || orders[0];

  // Inventory Helpers
  const filteredInventory = useMemo(() => {
    const q = invSearch.trim().toLowerCase();
    return inventory.filter((item) => {
      if (invCatFilter !== 'All' && item.category !== invCatFilter) return false;
      if (invLowOnly && item.quantityOnHand >= item.parLevel) return false;
      if (
        q &&
        !item.name.toLowerCase().includes(q) &&
        !item.supplier.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [inventory, invCatFilter, invLowOnly, invSearch]);

  const handleCreateInventory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!invName.trim()) return;
    const costCents = Math.max(0, Math.round(parseFloat(invCostDollars || '0') * 100));
    await onAddInventoryItem({
      name: invName.trim(),
      category: invCat,
      unit: invUnit.trim() || 'units',
      quantityOnHand: parseFloat(invQty || '0'),
      parLevel: parseFloat(invPar || '0'),
      unitCostCents: Number.isNaN(costCents) ? 0 : costCents,
      supplier: invSupplier.trim() || 'Direct Vendor',
    });
    setInvName('');
    setInvSupplier('');
    setShowAddInv(false);
  };

  // Customers Helpers
  const filteredCustomers = useMemo(() => {
    const q = custSearch.trim().toLowerCase();
    return customers.filter((c) => {
      if (custTierFilter !== 'All' && c.tier !== custTierFilter) return false;
      if (
        q &&
        !c.name.toLowerCase().includes(q) &&
        !c.email.toLowerCase().includes(q) &&
        !c.phone.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [customers, custTierFilter, custSearch]);

  const selectedCustomer =
    customers.find((c) => c.id === selectedCustomerId) || filteredCustomers[0] || customers[0];

  const handleCreateCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!custName.trim()) return;
    await onSaveCustomer({
      name: custName.trim(),
      email: custEmail.trim(),
      phone: custPhone.trim(),
      tier: custTier,
      dietaryPreferences: custDietary.trim() || 'None reported',
      notes: custNotes.trim(),
    });
    setCustName('');
    setCustEmail('');
    setCustPhone('');
    setCustDietary('');
    setCustNotes('');
    setShowAddCustomer(false);
  };

  // Reservations & Tables
  const selectedTable = tables.find((t) => t.id === selectedTableId) || tables[0];

  const filteredReservations = useMemo(() => {
    const q = resSearch.trim().toLowerCase();
    return reservations.filter((r) => {
      if (resFilter !== 'All' && r.status !== resFilter) return false;
      if (
        q &&
        !r.guestName.toLowerCase().includes(q) &&
        !r.guestEmail.toLowerCase().includes(q) &&
        !r.seatingZone.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [reservations, resFilter, resSearch]);

  // Menu Catalog
  const handleCreateDish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDishName.trim()) return;
    const parsedCents = Math.max(0, Math.round(parseFloat(newDishPriceDollars || '0') * 100));
    await onSaveMenuItem({
      id: `menu_${Date.now()}`,
      name: newDishName.trim(),
      category: newDishCategory,
      description: newDishDesc.trim() || 'Seasonal kitchen preparation.',
      priceCents: Number.isNaN(parsedCents) ? 1800 : parsedCents,
      station: newDishStation,
      dietaryTags: [],
      imageUrl: '',
      available: true,
      featured: false,
    });
    setNewDishName('');
    setNewDishDesc('');
    setShowAddDish(false);
  };

  // Staff
  const handleCreateStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffName.trim() || !staffEmail.trim()) return;
    const cents = Math.max(0, Math.round(parseFloat(staffRateDollars || '20') * 100));
    await onAddStaffMember({
      name: staffName.trim(),
      email: staffEmail.trim(),
      role: staffRole,
      station: staffStation.trim() || 'Floor',
      hourlyRateCents: Number.isNaN(cents) ? 2400 : cents,
    });
    setStaffName('');
    setStaffEmail('');
    setShowAddStaff(false);
  };

  // Reports & Expenses
  const filteredExpenses = useMemo(() => {
    if (expCatFilter === 'All') return expenses;
    return expenses.filter((e) => e.category === expCatFilter);
  }, [expenses, expCatFilter]);

  const handleCreateExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!expTitle.trim()) return;
    const cents = Math.max(0, Math.round(parseFloat(expAmountDollars || '0') * 100));
    await onAddExpense({
      title: expTitle.trim(),
      category: expCat,
      vendor: expVendor.trim() || 'Vendor',
      amountCents: Number.isNaN(cents) ? 0 : cents,
      date: expDate,
      notes: expNotes.trim(),
    });
    setExpTitle('');
    setExpVendor('');
    setExpNotes('');
    setShowAddExpense(false);
  };

  const exportShiftCsv = () => {
    const header = [
      'OrderNumber',
      'Channel',
      'Table',
      'Guest',
      'Address',
      'CourierService',
      'OrderStatus',
      'PaymentTiming',
      'PaymentStatus',
      'PaymentMethod',
      'PaymentRef',
      'Subtotal',
      'Tax',
      'DeliveryFee',
      'Total',
    ];
    const rows = orders.map((o) => [
      o.orderNumber,
      o.channel,
      o.tableLabel,
      `"${o.guestName.replace(/"/g, '""')}"`,
      `"${(o.fulfillmentAddress || '').replace(/"/g, '""')}"`,
      `"${(o.courierService || '').replace(/"/g, '""')}"`,
      o.status,
      o.paymentTiming,
      o.paymentStatus,
      o.paymentMethod,
      o.paymentRef,
      (o.subtotalCents / 100).toFixed(2),
      (o.taxCents / 100).toFixed(2),
      ((o.deliveryFeeCents || 0) / 100).toFixed(2),
      (o.totalCents / 100).toFixed(2),
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vespera-shift-report-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const activeTabLabel = NAV_TAB_LABELS[activeTab][language];

  return (
    <div className="min-h-screen bg-[#F4F5F7] text-[#141413] flex flex-col">
      {/* Windows 11 Native Workstation Title Bar */}
      {isWindowsMode && (
        <div className="bg-[#0F172A] text-slate-100 px-4 h-11 flex items-center justify-between border-b border-slate-800 select-none">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex items-center gap-2 shrink-0">
              <Laptop className="w-4 h-4 text-amber-400" />
              <span className="text-xs font-semibold tracking-tight whitespace-nowrap">
                {t.winWorkstationTitle}
              </span>
            </div>
            <div className="hidden 2xl:flex items-center gap-1 border-l border-slate-700 pl-3 overflow-x-auto">
              {NAV_ITEMS.slice(0, 8).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`px-2 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === item.id
                      ? 'bg-slate-700 text-white'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  {item.shortcut} · {NAV_TAB_LABELS[item.id][language]}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!isInstalled && (
              <button
                type="button"
                onClick={() => (isInstallable ? onInstallPWA() : downloadWindowsLauncher())}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-amber-600 hover:bg-amber-500 text-white text-[11px] font-medium rounded transition-colors cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3 h-3" />
                {isInstallable ? t.installApp : t.getBat}
              </button>
            )}
            <button
              type="button"
              onClick={toggleFullscreen}
              className="p-1.5 text-slate-300 hover:text-white hover:bg-slate-800 rounded cursor-pointer"
              title={t.toggleFullscreen}
            >
              {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => onSwitchSurface('website')}
              className="px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:text-white hover:bg-slate-800 rounded cursor-pointer whitespace-nowrap"
            >
              {t.publicWebsite}
            </button>
          </div>
        </div>
      )}

      <div className="flex-1 flex min-h-0">
        {/* Sidebar Navigation (240px) */}
        <aside className="w-60 bg-[#141413] text-stone-200 flex-col justify-between shrink-0 hidden md:flex border-r border-stone-800">
          <div className="overflow-y-auto">
            <div className="px-5 h-16 flex items-center justify-between border-b border-stone-800">
              <span className="font-display text-2xl font-semibold text-white whitespace-nowrap">
                {t.brand}
              </span>
              <span className="font-mono-tabular text-[11px] text-stone-400">
                {isWindowsMode ? 'WIN-POS' : 'OPS'}
              </span>
            </div>

            <nav className="p-3 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-stone-800 text-white'
                        : 'text-stone-400 hover:bg-stone-800/60 hover:text-stone-100'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 whitespace-nowrap">
                      <Icon className="w-4 h-4 shrink-0" />
                      {NAV_TAB_LABELS[item.id][language]}
                    </span>
                    <span className="font-mono-tabular text-[10px] text-stone-500">
                      {item.shortcut}
                    </span>
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="p-4 border-t border-stone-800 space-y-2">
            <button
              type="button"
              onClick={() => onSwitchSurface(isWindowsMode ? 'management' : 'windows')}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 bg-stone-800 hover:bg-stone-700 text-stone-100 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <Laptop className="w-3.5 h-3.5" />
              {isWindowsMode ? t.standardConsole : t.winTerminalMode}
            </button>
            <button
              type="button"
              onClick={() => onSwitchSurface('website')}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 border border-stone-700 hover:bg-stone-800 text-stone-300 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <Globe className="w-3.5 h-3.5" />
              {t.publicWebsite}
            </button>
          </div>
        </aside>

        {/* Main Viewport */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Top Operational Header */}
          <header className="bg-white border-b border-stone-200 px-6 h-16 flex items-center justify-between gap-4 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => onSwitchSurface('website')}
                className="md:hidden p-2 text-stone-600 hover:text-[#141413] rounded-lg cursor-pointer"
                aria-label={t.backToWebsite}
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <div className="text-xs text-stone-500 flex items-center gap-2 truncate">
                <span>{t.brand}</span>
                <span>/</span>
                <span>{isWindowsMode ? t.winPosCrumb : t.mgmtCrumb}</span>
                <span>/</span>
                <span className="font-semibold text-[#141413]">{activeTabLabel}</span>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <div
                className="inline-flex items-center rounded-md border border-stone-200 bg-stone-50 p-0.5 text-xs"
                role="group"
                aria-label="Language switch"
              >
                <button
                  type="button"
                  onClick={() => onChangeLanguage('en')}
                  className={`px-2 py-1 rounded font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    language === 'en' ? 'bg-[#141413] text-white' : 'text-stone-600 hover:text-[#141413]'
                  }`}
                >
                  EN
                </button>
                <button
                  type="button"
                  onClick={() => onChangeLanguage('am')}
                  className={`px-2 py-1 rounded font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    language === 'am' ? 'bg-[#141413] text-white' : 'text-stone-600 hover:text-[#141413]'
                  }`}
                >
                  አማ
                </button>
              </div>

              {isStaff && !cloudSyncedMenu && (
                <button
                  type="button"
                  onClick={onSeedDatabase}
                  disabled={seeding}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#B45309] text-white text-xs font-medium rounded-lg hover:bg-[#92400E] disabled:opacity-50 cursor-pointer whitespace-nowrap"
                >
                  <Database className="w-3.5 h-3.5" />
                  {seeding ? t.seeding : t.seedLiveDb}
                </button>
              )}

              {userEmail ? (
                <div className="flex items-center gap-3">
                  <span className="hidden sm:inline text-xs text-stone-600 truncate max-w-[180px]">
                    {userEmail} · {isAdmin ? t.adminRole : isStaff ? t.staffRole : t.previewRole}
                  </span>
                  <button
                    type="button"
                    onClick={() => onSignOut()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-stone-300 text-xs font-medium rounded-lg hover:bg-stone-50 cursor-pointer whitespace-nowrap"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    {t.signOut}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => onSignIn()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#141413] text-white text-xs font-medium rounded-lg hover:bg-stone-800 cursor-pointer whitespace-nowrap"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  {t.managerSignIn}
                </button>
              )}
            </div>
          </header>

          {/* Mobile Tab Bar */}
          <div className="md:hidden bg-white border-b border-stone-200 px-3 py-2 flex items-center gap-1.5 overflow-x-auto">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === item.id ? 'bg-[#141413] text-white' : 'text-stone-600 bg-stone-100'
                }`}
              >
                {NAV_TAB_LABELS[item.id][language]}
              </button>
            ))}
          </div>

          {/* Auth/Sync Notice Bar */}
          {!isStaff && (
            <div className="bg-stone-100 border-b border-stone-200 px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs text-stone-700">
              <span>
                {userEmail
                  ? `${t.signedInAs} ${userEmail} — ${t.guestPreviewBanner}`
                  : t.localWorkspaceBanner}
              </span>
              {!userEmail && (
                <button
                  type="button"
                  onClick={() => onSignIn()}
                  className="font-semibold text-[#141413] underline underline-offset-2 cursor-pointer"
                >
                  {t.signInGoogle}
                </button>
              )}
            </div>
          )}

          {/* Main Content Area */}
          <div className="flex-1 overflow-y-auto p-6">
            {/* 1. OVERVIEW */}
            {activeTab === 'overview' && (
              <div className="max-w-[1240px] mx-auto space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="bg-white border border-stone-200 rounded-xl p-5">
                    <p className="text-xs text-stone-500 mb-1">{t.collectedPayments}</p>
                    <p className="font-mono-tabular text-2xl font-semibold text-[#141413]">
                      {formatCurrency(metrics.collectedPaymentsCents)}
                    </p>
                    <p className="text-xs text-stone-500 mt-1 tabular-nums">
                      {t.prepaidLabel}: {formatCurrency(metrics.prepaidVolumeCents)} · {t.postpayDueLabel}:{' '}
                      {formatCurrency(metrics.pendingPaymentsCents)}
                    </p>
                  </div>
                  <div className="bg-white border border-stone-200 rounded-xl p-5">
                    <p className="text-xs text-stone-500 mb-1">{t.activeOrdersCovers}</p>
                    <p className="font-mono-tabular text-2xl font-semibold text-[#141413]">
                      {metrics.activeOrderCount} {t.tickets}
                    </p>
                    <p className="text-xs text-stone-500 mt-1 tabular-nums">
                      {metrics.occupiedTables}/{metrics.totalTables} {t.tablesWord} · {metrics.onlineOrderCount}{' '}
                      {t.onlinePickupWord}
                    </p>
                  </div>
                  <div className="bg-white border border-stone-200 rounded-xl p-5">
                    <p className="text-xs text-stone-500 mb-1">{t.inventoryValuation}</p>
                    <p className="font-mono-tabular text-2xl font-semibold text-[#141413]">
                      {formatCurrency(metrics.inventoryValuationCents)}
                    </p>
                    <p className="text-xs text-stone-500 mt-1 tabular-nums">
                      {metrics.lowStockCount} {t.itemsBelowPar}
                    </p>
                  </div>
                  <div className="bg-white border border-stone-200 rounded-xl p-5">
                    <p className="text-xs text-stone-500 mb-1">{t.customerDirectory}</p>
                    <p className="font-mono-tabular text-2xl font-semibold text-[#141413]">
                      {metrics.customerCount} {t.guestsWord}
                    </p>
                    <p className="text-xs text-stone-500 mt-1 tabular-nums">
                      {metrics.vipCount} {t.vipWineClub}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  <div className="lg:col-span-7 bg-white border border-stone-200 rounded-xl overflow-hidden">
                    <div className="px-5 py-4 border-b border-stone-200 flex items-center justify-between">
                      <h2 className="text-sm font-semibold text-[#141413]">{t.recentOrdersPayments}</h2>
                      <div className="flex items-center gap-4">
                        <button
                          type="button"
                          onClick={() => setActiveTab('orders')}
                          className="text-xs font-medium text-stone-600 hover:text-[#141413] cursor-pointer"
                        >
                          {NAV_TAB_LABELS.orders[language]}
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveTab('pos')}
                          className="text-xs font-medium text-[#B45309] hover:underline cursor-pointer"
                        >
                          {t.newPosOrder}
                        </button>
                      </div>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-stone-200 text-stone-500">
                            <th className="py-3 px-4 font-medium">{t.orderCol}</th>
                            <th className="py-3 px-4 font-medium">{t.channelCol}</th>
                            <th className="py-3 px-4 font-medium">{t.kitchenCol}</th>
                            <th className="py-3 px-4 font-medium">{t.paymentCol}</th>
                            <th className="py-3 px-4 font-medium text-right">{t.totalCol}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {orders.slice(0, 6).map((ord) => (
                            <tr key={ord.id} className="border-b border-stone-100 hover:bg-stone-50">
                              <td className="py-3 px-4 font-mono-tabular font-semibold text-[#141413]">
                                {ord.orderNumber}
                              </td>
                              <td className="py-3 px-4 text-stone-700">
                                {ORDER_CHANNEL_LABELS[ord.channel][language]} · {ord.tableLabel}
                              </td>
                              <td className="py-3 px-4 font-medium text-[#141413]">
                                {ORDER_STATUS_LABELS[ord.status][language]}
                              </td>
                              <td className="py-3 px-4">
                                <span
                                  className={
                                    ord.paymentStatus === 'Paid'
                                      ? 'font-medium text-emerald-700'
                                      : ord.paymentStatus === 'Refunded'
                                        ? 'font-medium text-red-700'
                                        : 'font-medium text-amber-700'
                                  }
                                >
                                  {PAYMENT_STATUS_LABELS[ord.paymentStatus][language]}
                                </span>{' '}
                                <span className="text-stone-500">
                                  · {PAYMENT_TIMING_LABELS[ord.paymentTiming][language]} ·{' '}
                                  {PAYMENT_METHOD_LABELS[ord.paymentMethod][language]}
                                </span>
                              </td>
                              <td className="py-3 px-4 font-mono-tabular text-right font-medium">
                                {formatCurrency(ord.totalCents)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div className="lg:col-span-5 bg-white border border-stone-200 rounded-xl overflow-hidden">
                    <div className="px-5 py-4 border-b border-stone-200 flex items-center justify-between">
                      <h2 className="text-sm font-semibold text-[#141413]">{t.lowStockTitle}</h2>
                      <button
                        type="button"
                        onClick={() => setActiveTab('inventory')}
                        className="text-xs font-medium text-[#B45309] hover:underline cursor-pointer"
                      >
                        {t.openInventory}
                      </button>
                    </div>
                    <div className="divide-y divide-stone-100">
                      {inventory
                        .filter((i) => i.quantityOnHand < i.parLevel)
                        .map((item) => (
                          <div key={item.id} className="px-5 py-3.5 flex items-center justify-between gap-4 text-xs">
                            <div>
                              <p className="font-medium text-[#141413]">{item.name}</p>
                              <p className="text-stone-500">
                                {item.supplier} · {t.parWord} {item.parLevel} {item.unit}
                              </p>
                            </div>
                            <div className="flex items-center gap-3">
                              <span className="font-mono-tabular font-semibold text-amber-700">
                                {item.quantityOnHand} {item.unit}
                              </span>
                              <button
                                type="button"
                                onClick={() => onAdjustInventory(item, 5)}
                                className="px-2.5 py-1 bg-stone-100 hover:bg-stone-200 rounded text-[#141413] font-medium cursor-pointer"
                              >
                                {t.restock5}
                              </button>
                            </div>
                          </div>
                        ))}
                      {inventory.every((i) => i.quantityOnHand >= i.parLevel) && (
                        <div className="p-6 text-xs text-stone-500 text-center">{t.allAtPar}</div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* 2. POS REGISTER */}
            {activeTab === 'pos' && (
              <div className="max-w-[1320px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-7 space-y-4">
                  <div className="bg-white border border-stone-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-1 p-1 bg-stone-100 rounded-lg">
                      {(
                        ['All', 'Starters', 'Wood-Fired', 'Beverages', 'Hot Drinks', 'Cellar & Bar', 'Desserts'] as const
                      ).map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setPosCategory(cat)}
                          className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                            posCategory === cat
                              ? 'bg-white text-[#141413] shadow-sm'
                              : 'text-stone-600 hover:text-[#141413]'
                          }`}
                        >
                          {MENU_CATEGORY_LABELS[cat][language]}
                        </button>
                      ))}
                    </div>

                    <div className="relative flex-1 min-w-[180px] max-w-xs">
                      <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={posSearch}
                        onChange={(e) => setPosSearch(e.target.value)}
                        placeholder={t.filterMenuPlaceholder}
                        className="w-full pl-8 pr-3 py-1.5 text-xs bg-stone-50 border border-stone-200 rounded-lg focus:outline-none focus:border-[#141413]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
                    {filteredPosMenu.map((item) => {
                      const loc = localizeMenuItem(item, language);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          disabled={!item.available}
                          onClick={() => addPosItem(item)}
                          className={`text-left bg-white border border-stone-200 rounded-xl p-4 flex flex-col justify-between min-h-[116px] transition-colors ${
                            item.available
                              ? 'hover:border-[#141413] cursor-pointer active:scale-[0.99]'
                              : 'opacity-50 cursor-not-allowed'
                          }`}
                        >
                          <div>
                            <p className="text-[11px] text-stone-500 mb-1">
                              {MENU_CATEGORY_LABELS[item.category][language]} · {STATION_LABELS[item.station][language]}
                            </p>
                            <p className="text-sm font-semibold text-[#141413] leading-snug">
                              {loc.name}
                            </p>
                          </div>
                          <div className="flex items-center justify-between pt-3">
                            <span className="font-mono-tabular text-sm font-semibold text-[#141413]">
                              {formatCurrency(item.priceCents)}
                            </span>
                            <span className="text-[11px] font-medium text-stone-500">
                              {item.available ? t.tapAdd : t.out86}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="lg:col-span-5 space-y-5">
                  <div className="bg-white border border-stone-200 rounded-xl overflow-hidden">
                    <div className="px-5 py-4 border-b border-stone-200 flex flex-wrap items-center justify-between gap-2">
                      <h2 className="text-sm font-semibold text-[#141413]">{t.activePosCheck}</h2>
                      <div className="flex flex-wrap items-center gap-1 p-1 bg-stone-100 rounded-lg">
                        {(['Dine-In', 'Take Away', 'Delivery', 'Courier', 'Bar Tab'] as OrderChannel[]).map((ch) => (
                          <button
                            key={ch}
                            type="button"
                            onClick={() => setPosChannel(ch)}
                            className={`px-2 py-1 text-[11px] font-medium rounded cursor-pointer whitespace-nowrap ${
                              posChannel === ch ? 'bg-white text-[#141413] shadow-sm' : 'text-stone-600'
                            }`}
                          >
                            {ORDER_CHANNEL_LABELS[ch][language]}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="p-5 space-y-4">
                      {posNotice && (
                        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs font-medium text-emerald-800 flex items-center gap-2">
                          <Check className="w-4 h-4" />
                          {posNotice}
                        </div>
                      )}

                      <div className="grid grid-cols-2 gap-3">
                        {posChannel === 'Dine-In' && (
                          <div>
                            <label className="block text-[11px] font-medium text-stone-500 mb-1">
                              {t.tableLabel}
                            </label>
                            <select
                              value={posTableId}
                              onChange={(e) => setPosTableId(e.target.value)}
                              className="w-full px-3 py-2 text-xs bg-white border border-stone-300 rounded-lg"
                            >
                              {tables.map((tbl) => (
                                <option key={tbl.id} value={tbl.id}>
                                  {tbl.label} ({ZONE_LABELS[tbl.zone][language]} · {TABLE_STATUS_LABELS[tbl.status][language]})
                                </option>
                              ))}
                            </select>
                          </div>
                        )}
                        <div className={posChannel === 'Dine-In' ? '' : 'col-span-2'}>
                          <label className="block text-[11px] font-medium text-stone-500 mb-1">
                            {t.guestTabLabel}
                          </label>
                          <input
                            type="text"
                            maxLength={80}
                            value={posGuestName}
                            onChange={(e) => setPosGuestName(e.target.value)}
                            placeholder={t.guestTabPlaceholder}
                            className="w-full px-3 py-2 text-xs bg-white border border-stone-300 rounded-lg"
                          />
                        </div>
                      </div>

                      {(posChannel === 'Delivery' || posChannel === 'Courier') && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className={posChannel === 'Delivery' ? 'sm:col-span-2' : ''}>
                            <label className="block text-[11px] font-medium text-stone-500 mb-1">
                              {t.deliveryAddressLabel}
                            </label>
                            <input
                              type="text"
                              maxLength={180}
                              value={posAddress}
                              onChange={(e) => setPosAddress(e.target.value)}
                              placeholder={t.deliveryAddressPlaceholder}
                              className="w-full px-3 py-2 text-xs bg-white border border-stone-300 rounded-lg"
                            />
                          </div>
                          {posChannel === 'Courier' && (
                            <div>
                              <label className="block text-[11px] font-medium text-stone-500 mb-1">
                                {t.courierPartnerLabel}
                              </label>
                              <select
                                value={posCourier}
                                onChange={(e) => setPosCourier(e.target.value)}
                                className="w-full px-3 py-2 text-xs bg-white border border-stone-300 rounded-lg"
                              >
                                {COURIER_PARTNERS.map((partner) => (
                                  <option key={partner} value={partner}>
                                    {COURIER_PARTNER_LABELS[partner][language]}
                                  </option>
                                ))}
                              </select>
                            </div>
                          )}
                        </div>
                      )}

                      <div className="border-t border-b border-stone-200 py-3 min-h-[140px] max-h-[240px] overflow-y-auto space-y-2.5">
                        {posLines.length === 0 ? (
                          <p className="text-xs text-stone-400 text-center py-8">{t.tapMenuPrompt}</p>
                        ) : (
                          posLines.map((line) => (
                            <div key={line.menuItemId} className="flex items-center justify-between gap-3 text-xs">
                              <div className="min-w-0">
                                <p className="font-medium text-[#141413] truncate">{line.name}</p>
                                <p className="font-mono-tabular text-stone-500">
                                  {formatCurrency(line.unitPriceCents * line.quantity)}
                                </p>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => adjustPosLine(line.menuItemId, -1)}
                                  className="w-6 h-6 flex items-center justify-center border border-stone-300 rounded hover:bg-stone-100 cursor-pointer"
                                >
                                  <Minus className="w-3 h-3" />
                                </button>
                                <span className="font-mono-tabular w-5 text-center">{line.quantity}</span>
                                <button
                                  type="button"
                                  onClick={() => adjustPosLine(line.menuItemId, 1)}
                                  className="w-6 h-6 flex items-center justify-center border border-stone-300 rounded hover:bg-stone-100 cursor-pointer"
                                >
                                  <Plus className="w-3 h-3" />
                                </button>
                              </div>
                            </div>
                          ))
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        {(['Pre-Payment', 'Post-Payment'] as PaymentTiming[]).map((timing) => (
                          <button
                            key={timing}
                            type="button"
                            onClick={() => handlePosTimingChange(timing)}
                            className={`py-1.5 px-2.5 text-xs font-medium rounded-lg border cursor-pointer ${
                              posPaymentTiming === timing
                                ? 'bg-[#141413] text-white border-[#141413]'
                                : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
                            }`}
                          >
                            {timing === 'Pre-Payment' ? t.prePayCollectNow : t.postPayLater}
                          </button>
                        ))}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <input
                          type="text"
                          maxLength={240}
                          value={posNotes}
                          onChange={(e) => setPosNotes(e.target.value)}
                          placeholder={t.prepNotesPlaceholder}
                          className="w-full px-3 py-2 text-xs bg-stone-50 border border-stone-200 rounded-lg"
                        />
                        <select
                          value={posPaymentMethod}
                          onChange={(e) => setPosPaymentMethod(e.target.value as PaymentMethod)}
                          className="w-full px-3 py-2 text-xs bg-stone-50 border border-stone-200 rounded-lg"
                          aria-label="POS Payment Method"
                        >
                          <option value="Card Terminal">{PAYMENT_METHOD_LABELS['Card Terminal'][language]}</option>
                          <option value="Cash">{PAYMENT_METHOD_LABELS['Cash'][language]}</option>
                          <option value="Card Online">{PAYMENT_METHOD_LABELS['Card Online'][language]}</option>
                          <option value="Apple Pay">{PAYMENT_METHOD_LABELS['Apple Pay'][language]}</option>
                          {posPaymentTiming === 'Post-Payment' && (
                            <option value="Pay at Counter">{PAYMENT_METHOD_LABELS['Pay at Counter'][language]}</option>
                          )}
                        </select>
                      </div>

                      <div className="space-y-1 text-xs">
                        <div className="flex justify-between text-stone-500">
                          <span>{t.subtotal}</span>
                          <span className="font-mono-tabular">{formatCurrency(posSubtotalCents)}</span>
                        </div>
                        <div className="flex justify-between text-stone-500">
                          <span>{t.tax9}</span>
                          <span className="font-mono-tabular">{formatCurrency(posTaxCents)}</span>
                        </div>
                        {posDeliveryFeeCents > 0 && (
                          <div className="flex justify-between text-stone-500">
                            <span>{posChannel === 'Courier' ? t.courierFeeLabel : t.deliveryFeeLabel}</span>
                            <span className="font-mono-tabular">{formatCurrency(posDeliveryFeeCents)}</span>
                          </div>
                        )}
                        <div className="flex justify-between text-sm font-semibold text-[#141413] pt-1">
                          <span>
                            {t.checkTotal} ({PAYMENT_TIMING_LABELS[posPaymentTiming][language]})
                          </span>
                          <span className="font-mono-tabular">
                            {formatCurrency(posSubtotalCents + posTaxCents + posDeliveryFeeCents)}
                          </span>
                        </div>
                      </div>

                      <div className={`grid gap-2 ${posPaymentTiming === 'Pre-Payment' ? 'grid-cols-2' : 'grid-cols-3'}`}>
                        <button
                          type="button"
                          onClick={() => setPosLines([])}
                          className="py-2.5 border border-stone-300 text-xs font-medium rounded-lg hover:bg-stone-50 cursor-pointer"
                        >
                          {t.clear}
                        </button>
                        {posPaymentTiming === 'Post-Payment' && (
                          <button
                            type="button"
                            disabled={posLines.length === 0}
                            onClick={() => handleFireOrder(false)}
                            className="py-2.5 bg-[#141413] text-white text-xs font-medium rounded-lg hover:bg-stone-800 disabled:opacity-40 cursor-pointer"
                          >
                            {t.firePostPay}
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={posLines.length === 0}
                          onClick={() => handleFireOrder(true)}
                          className="py-2.5 bg-[#B45309] text-white text-xs font-medium rounded-lg hover:bg-[#92400E] disabled:opacity-40 cursor-pointer"
                        >
                          {posPaymentTiming === 'Pre-Payment' ? t.prePayAndFire : t.settleAndFire}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* 3. ORDERS & PAYMENTS LEDGER */}
            {activeTab === 'orders' && (
              <div className="max-w-[1320px] mx-auto space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="bg-white border border-stone-200 rounded-xl p-4">
                    <p className="text-xs text-stone-500 mb-1">{t.prepaidVolume}</p>
                    <p className="font-mono-tabular text-xl font-semibold text-emerald-700">
                      {formatCurrency(metrics.prepaidVolumeCents)}
                    </p>
                    <p className="text-[11px] text-stone-500 mt-1 tabular-nums">
                      {metrics.prepaidCount} {t.prepaidOrdersCount}
                    </p>
                  </div>
                  <div className="bg-white border border-stone-200 rounded-xl p-4">
                    <p className="text-xs text-stone-500 mb-1">{t.postpayPending}</p>
                    <p className="font-mono-tabular text-xl font-semibold text-amber-700">
                      {formatCurrency(metrics.pendingPaymentsCents)}
                    </p>
                    <p className="text-[11px] text-stone-500 mt-1 tabular-nums">
                      {metrics.postpaidPendingCount} {t.unpaidChecksCount}
                    </p>
                  </div>
                  <div className="bg-white border border-stone-200 rounded-xl p-4">
                    <p className="text-xs text-stone-500 mb-1">{t.totalCollected}</p>
                    <p className="font-mono-tabular text-xl font-semibold text-[#141413]">
                      {formatCurrency(metrics.collectedPaymentsCents)}
                    </p>
                    <p className="text-[11px] text-stone-500 mt-1 tabular-nums">
                      {metrics.onlineOrderCount} {t.onlinePickupOrdersCount}
                    </p>
                  </div>
                  <div className="bg-white border border-stone-200 rounded-xl p-4">
                    <p className="text-xs text-stone-500 mb-1">{t.refundedVolume}</p>
                    <p className="font-mono-tabular text-xl font-semibold text-stone-700">
                      {formatCurrency(metrics.refundedPaymentsCents)}
                    </p>
                    <p className="text-[11px] text-stone-500 mt-1 tabular-nums">
                      {t.postpayTotalLabel}: {formatCurrency(metrics.postpaidVolumeCents)}
                    </p>
                  </div>
                </div>

                <div className="bg-white border border-stone-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex flex-wrap items-center gap-1 p-1 bg-stone-100 rounded-lg">
                      {(['All', 'Queued', 'Preparing', 'Ready', 'Served', 'Paid', 'Cancelled'] as const).map(
                        (st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => setOrderStatusFilter(st)}
                            className={`px-2.5 py-1 text-xs font-medium rounded cursor-pointer ${
                              orderStatusFilter === st
                                ? 'bg-white text-[#141413] shadow-sm'
                                : 'text-stone-600'
                            }`}
                          >
                            {ORDER_STATUS_LABELS[st][language]}
                          </button>
                        )
                      )}
                    </div>
                    <select
                      value={orderChannelFilter}
                      onChange={(e) => setOrderChannelFilter(e.target.value as 'All' | OrderChannel)}
                      className="px-3 py-1.5 text-xs bg-stone-50 border border-stone-200 rounded-lg"
                    >
                      <option value="All">{t.allChannels}</option>
                      <option value="Dine-In">{ORDER_CHANNEL_LABELS['Dine-In'][language]}</option>
                      <option value="Take Away">{ORDER_CHANNEL_LABELS['Take Away'][language]}</option>
                      <option value="Delivery">{ORDER_CHANNEL_LABELS.Delivery[language]}</option>
                      <option value="Courier">{ORDER_CHANNEL_LABELS.Courier[language]}</option>
                      <option value="Bar Tab">{ORDER_CHANNEL_LABELS['Bar Tab'][language]}</option>
                      <option value="Online Order">{ORDER_CHANNEL_LABELS['Online Order'][language]}</option>
                      <option value="Pickup">{ORDER_CHANNEL_LABELS.Pickup[language]}</option>
                    </select>
                    <select
                      value={orderTimingFilter}
                      onChange={(e) => setOrderTimingFilter(e.target.value as 'All' | PaymentTiming)}
                      className="px-3 py-1.5 text-xs bg-stone-50 border border-stone-200 rounded-lg"
                      aria-label="Filter by payment timing"
                    >
                      <option value="All">{t.preAndPostPay}</option>
                      <option value="Pre-Payment">{PAYMENT_TIMING_LABELS['Pre-Payment'][language]}</option>
                      <option value="Post-Payment">{PAYMENT_TIMING_LABELS['Post-Payment'][language]}</option>
                    </select>
                    <select
                      value={orderPaymentFilter}
                      onChange={(e) => setOrderPaymentFilter(e.target.value as 'All' | PaymentStatus)}
                      className="px-3 py-1.5 text-xs bg-stone-50 border border-stone-200 rounded-lg"
                    >
                      <option value="All">{PAYMENT_STATUS_LABELS.All[language]}</option>
                      <option value="Paid">{PAYMENT_STATUS_LABELS.Paid[language]}</option>
                      <option value="Pending">{PAYMENT_STATUS_LABELS.Pending[language]}</option>
                      <option value="Refunded">{PAYMENT_STATUS_LABELS.Refunded[language]}</option>
                    </select>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="relative min-w-[200px]">
                      <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={orderSearch}
                        onChange={(e) => setOrderSearch(e.target.value)}
                        placeholder={t.searchOrderPlaceholder}
                        className="w-full pl-8 pr-3 py-1.5 text-xs bg-stone-50 border border-stone-200 rounded-lg"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('pos')}
                      className="px-3.5 py-1.5 bg-[#B45309] text-white text-xs font-medium rounded-lg hover:bg-[#92400E] cursor-pointer whitespace-nowrap"
                    >
                      {t.newOrderBtn}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  <div className="lg:col-span-8 bg-white border border-stone-200 rounded-xl overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-stone-200 text-stone-500">
                            <th className="py-3 px-4 font-medium">{t.orderNumberCol}</th>
                            <th className="py-3 px-4 font-medium">{t.guestChannelCol}</th>
                            <th className="py-3 px-4 font-medium">{t.kitchenCol}</th>
                            <th className="py-3 px-4 font-medium">{t.paymentCol}</th>
                            <th className="py-3 px-4 font-medium text-right">{t.totalCol}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredOrders.map((ord) => {
                            const active = selectedOrder?.id === ord.id;
                            return (
                              <tr
                                key={ord.id}
                                onClick={() => setSelectedOrderId(ord.id)}
                                className={`border-b border-stone-100 cursor-pointer ${
                                  active ? 'bg-stone-100' : 'hover:bg-stone-50'
                                }`}
                              >
                                <td className="py-3 px-4 font-mono-tabular font-semibold text-[#141413]">
                                  {ord.orderNumber}
                                </td>
                                <td className="py-3 px-4">
                                  <p className="font-medium text-[#141413]">{ord.guestName}</p>
                                  <p className="text-stone-500">
                                    {ORDER_CHANNEL_LABELS[ord.channel][language]} · {ord.tableLabel}
                                  </p>
                                </td>
                                <td className="py-3 px-4 font-medium">
                                  {ORDER_STATUS_LABELS[ord.status][language]}
                                </td>
                                <td className="py-3 px-4">
                                  <p
                                    className={
                                      ord.paymentStatus === 'Paid'
                                        ? 'font-semibold text-emerald-700'
                                        : ord.paymentStatus === 'Refunded'
                                          ? 'font-semibold text-red-700'
                                          : 'font-semibold text-amber-700'
                                    }
                                  >
                                    {PAYMENT_STATUS_LABELS[ord.paymentStatus][language]} ·{' '}
                                    {PAYMENT_TIMING_LABELS[ord.paymentTiming][language]}
                                  </p>
                                  <p className="text-[11px] text-stone-500">
                                    {PAYMENT_METHOD_LABELS[ord.paymentMethod][language]}
                                    {ord.paymentRef ? ` · ${ord.paymentRef}` : ''}
                                  </p>
                                </td>
                                <td className="py-3 px-4 font-mono-tabular text-right font-semibold">
                                  {formatCurrency(ord.totalCents)}
                                </td>
                              </tr>
                            );
                          })}
                          {filteredOrders.length === 0 && (
                            <tr>
                              <td colSpan={5} className="py-10 text-center text-stone-500">
                                {t.noOrdersMatch}
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {selectedOrder && (
                    <div className="lg:col-span-4 bg-white border border-stone-200 rounded-xl p-6 space-y-4">
                      <div className="flex items-start justify-between border-b border-stone-200 pb-3">
                        <div>
                          <p className="text-xs text-stone-500">
                            {ORDER_CHANNEL_LABELS[selectedOrder.channel][language]} · {selectedOrder.tableLabel}
                          </p>
                          <h3 className="font-mono-tabular text-lg font-semibold text-[#141413]">
                            {selectedOrder.orderNumber}
                          </h3>
                        </div>
                        <span className="text-xs font-semibold text-[#141413]">
                          {ORDER_STATUS_LABELS[selectedOrder.status][language]}
                        </span>
                      </div>

                      <div className="text-xs space-y-1">
                        <p className="text-stone-500">{t.guestTabHeading}</p>
                        <p className="font-medium text-[#141413]">{selectedOrder.guestName}</p>
                      </div>

                      {(selectedOrder.fulfillmentAddress || selectedOrder.courierService) && (
                        <div className="p-2.5 bg-stone-50 border border-stone-200 rounded-lg text-xs space-y-1">
                          <p className="text-stone-500">{t.dispatchCol}</p>
                          {selectedOrder.fulfillmentAddress && (
                            <p className="font-medium text-[#141413]">{selectedOrder.fulfillmentAddress}</p>
                          )}
                          {selectedOrder.courierService && (
                            <p className="text-stone-600">
                              {t.courierPartnerLabel}:{' '}
                              {COURIER_PARTNER_LABELS[selectedOrder.courierService]?.[language] ||
                                selectedOrder.courierService}
                            </p>
                          )}
                        </div>
                      )}

                      <div className="text-xs space-y-1">
                        <p className="text-stone-500">
                          {t.orderSummaryHeading} ({STATION_LABELS[selectedOrder.station][language]})
                        </p>
                        <p className="text-[#141413] leading-relaxed">{selectedOrder.summaryText}</p>
                      </div>

                      {selectedOrder.notes && (
                        <div className="p-2.5 bg-amber-50 border border-amber-200 rounded text-xs text-amber-900">
                          {t.noteLabel}: {selectedOrder.notes}
                        </div>
                      )}

                      <div className="p-3 bg-stone-50 border border-stone-200 rounded-lg text-xs space-y-1.5">
                        <div className="flex justify-between">
                          <span className="text-stone-500">{t.paymentTerm}</span>
                          <span className="font-semibold text-[#141413]">
                            {PAYMENT_TIMING_LABELS[selectedOrder.paymentTiming][language]}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-stone-500">{t.paymentStatus}</span>
                          <span
                            className={
                              selectedOrder.paymentStatus === 'Paid'
                                ? 'font-semibold text-emerald-700'
                                : selectedOrder.paymentStatus === 'Refunded'
                                  ? 'font-semibold text-red-700'
                                  : 'font-semibold text-amber-700'
                            }
                          >
                            {PAYMENT_STATUS_LABELS[selectedOrder.paymentStatus][language]}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-stone-500">{t.methodLabel}</span>
                          <span className="font-medium text-[#141413]">
                            {PAYMENT_METHOD_LABELS[selectedOrder.paymentMethod][language]}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-stone-500">{t.transactionRef}</span>
                          <span className="font-mono-tabular text-[#141413]">
                            {selectedOrder.paymentRef || t.unsettled}
                          </span>
                        </div>
                      </div>

                      <div className="border-t border-b border-stone-200 py-3 space-y-1 text-xs">
                        <div className="flex justify-between text-stone-600">
                          <span>{t.subtotal}</span>
                          <span className="font-mono-tabular">
                            {formatCurrency(selectedOrder.subtotalCents)}
                          </span>
                        </div>
                        <div className="flex justify-between text-stone-600">
                          <span>{t.taxWord}</span>
                          <span className="font-mono-tabular">{formatCurrency(selectedOrder.taxCents)}</span>
                        </div>
                        {(selectedOrder.deliveryFeeCents || 0) > 0 && (
                          <div className="flex justify-between text-stone-600">
                            <span>
                              {selectedOrder.channel === 'Courier' ? t.courierFeeLabel : t.deliveryFeeLabel}
                            </span>
                            <span className="font-mono-tabular">
                              {formatCurrency(selectedOrder.deliveryFeeCents || 0)}
                            </span>
                          </div>
                        )}
                        <div className="flex justify-between text-sm font-semibold text-[#141413] pt-1">
                          <span>{t.total}</span>
                          <span className="font-mono-tabular">
                            {formatCurrency(selectedOrder.totalCents)}
                          </span>
                        </div>
                      </div>

                      <div className="space-y-2">
                        {selectedOrder.paymentStatus === 'Pending' && selectedOrder.status !== 'Cancelled' && (
                          <div className="space-y-2 pt-1">
                            <label className="block text-[11px] font-medium text-stone-600">
                              {t.collectPaymentVia}
                            </label>
                            <select
                              value={collectMethod}
                              onChange={(e) => setCollectMethod(e.target.value as PaymentMethod)}
                              className="w-full px-3 py-2 text-xs bg-white border border-stone-300 rounded-lg"
                            >
                              <option value="Card Terminal">{PAYMENT_METHOD_LABELS['Card Terminal'][language]}</option>
                              <option value="Cash">{PAYMENT_METHOD_LABELS['Cash'][language]}</option>
                              <option value="Card Online">{PAYMENT_METHOD_LABELS['Card Online'][language]}</option>
                              <option value="Apple Pay">{PAYMENT_METHOD_LABELS['Apple Pay'][language]}</option>
                            </select>
                            <div className="grid grid-cols-2 gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  onRecordOrderPayment({
                                    orderId: selectedOrder.id,
                                    paymentMethod: collectMethod,
                                    paymentStatus: 'Paid',
                                    paymentTiming: selectedOrder.paymentTiming,
                                    tableId: selectedOrder.tableId,
                                    settleCheck:
                                      selectedOrder.status === 'Served' ||
                                      selectedOrder.channel === 'Dine-In' ||
                                      selectedOrder.channel === 'Take Away' ||
                                      selectedOrder.channel === 'Delivery' ||
                                      selectedOrder.channel === 'Courier' ||
                                      selectedOrder.channel === 'Bar Tab' ||
                                      selectedOrder.channel === 'Pickup' ||
                                      selectedOrder.channel === 'Online Order',
                                  })
                                }
                                className="py-2 bg-[#141413] text-white text-xs font-medium rounded-lg hover:bg-stone-800 cursor-pointer"
                              >
                                {selectedOrder.paymentTiming === 'Post-Payment'
                                  ? t.collectPostPayment
                                  : t.recordPayment}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdateOrderStatus(selectedOrder.id, 'Cancelled', selectedOrder.tableId)
                                }
                                className="py-2 border border-stone-300 text-xs font-medium rounded-lg hover:bg-stone-50 cursor-pointer"
                              >
                                {t.cancelOrder}
                              </button>
                            </div>
                          </div>
                        )}

                        {selectedOrder.paymentStatus === 'Paid' &&
                          selectedOrder.status !== 'Paid' &&
                          selectedOrder.status !== 'Cancelled' && (
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateOrderStatus(selectedOrder.id, 'Paid', selectedOrder.tableId)
                              }
                              className="w-full py-2 bg-emerald-700 text-white text-xs font-medium rounded-lg hover:bg-emerald-800 cursor-pointer"
                            >
                              {t.completeClosePrefix} ({PAYMENT_TIMING_LABELS[selectedOrder.paymentTiming][language]})
                            </button>
                          )}

                        {selectedOrder.paymentStatus === 'Paid' && (
                          <button
                            type="button"
                            onClick={() =>
                              onRecordOrderPayment({
                                orderId: selectedOrder.id,
                                paymentMethod: selectedOrder.paymentMethod,
                                paymentStatus: 'Refunded',
                                paymentTiming: selectedOrder.paymentTiming,
                                tableId: selectedOrder.tableId,
                              })
                            }
                            className="w-full py-2 border border-red-200 text-red-700 text-xs font-medium rounded-lg hover:bg-red-50 cursor-pointer"
                          >
                            {t.issueRefund} ({formatCurrency(selectedOrder.totalCents)})
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => window.print()}
                          className="w-full inline-flex items-center justify-center gap-1.5 py-2 border border-stone-300 text-xs font-medium rounded-lg hover:bg-stone-50 cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          {t.printReceipt}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* 4. KITCHEN DISPLAY SYSTEM (KDS) */}
            {activeTab === 'kds' && (
              <div className="max-w-[1320px] mx-auto grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
                {(['Queued', 'Preparing', 'Ready', 'Served'] as OrderStatus[]).map((colStatus) => {
                  const colOrders = orders.filter((o) => o.status === colStatus);
                  return (
                    <div key={colStatus} className="bg-white border border-stone-200 rounded-xl flex flex-col">
                      <div className="px-4 py-3.5 border-b border-stone-200 flex items-center justify-between">
                        <span className="text-xs font-semibold text-[#141413]">
                          {ORDER_STATUS_LABELS[colStatus][language]}
                        </span>
                        <span className="font-mono-tabular text-xs font-medium text-stone-500">
                          {colOrders.length}
                        </span>
                      </div>
                      <div className="p-3 space-y-3 flex-1">
                        {colOrders.length === 0 ? (
                          <p className="text-xs text-stone-400 text-center py-8">{t.noTickets}</p>
                        ) : (
                          colOrders.map((ticket) => {
                            const minsAgo = Math.max(1, Math.round((Date.now() - ticket.createdAtMs) / 60000));
                            return (
                              <div
                                key={ticket.id}
                                className="p-3.5 bg-stone-50 border border-stone-200 rounded-lg space-y-2.5"
                              >
                                <div className="flex items-center justify-between text-xs gap-2">
                                  <span className="font-mono-tabular font-semibold text-[#141413] truncate">
                                    {ticket.orderNumber} · {ORDER_CHANNEL_LABELS[ticket.channel][language]} ({ticket.tableLabel})
                                  </span>
                                  <span className="font-mono-tabular text-stone-500 shrink-0">{minsAgo}m</span>
                                </div>
                                <p className="text-xs font-medium text-[#141413] leading-relaxed">
                                  {ticket.summaryText}
                                </p>
                                {(ticket.fulfillmentAddress || ticket.courierService) && (
                                  <p className="text-[11px] text-stone-600 bg-white border border-stone-200 rounded px-2 py-1">
                                    {ticket.courierService
                                      ? `${COURIER_PARTNER_LABELS[ticket.courierService]?.[language] || ticket.courierService}${ticket.fulfillmentAddress ? ` · ${ticket.fulfillmentAddress}` : ''}`
                                      : ticket.fulfillmentAddress}
                                  </p>
                                )}
                                {ticket.notes && (
                                  <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded px-2 py-1">
                                    {t.noteLabel}: {ticket.notes}
                                  </p>
                                )}
                                <div className="flex items-center justify-between pt-1 gap-2">
                                  <span className="text-[11px] text-stone-500 truncate">
                                    {STATION_LABELS[ticket.station][language]} ·{' '}
                                    {PAYMENT_TIMING_LABELS[ticket.paymentTiming][language]} (
                                    {PAYMENT_STATUS_LABELS[ticket.paymentStatus][language]})
                                  </span>
                                  {colStatus === 'Queued' && (
                                    <button
                                      type="button"
                                      onClick={() => onUpdateOrderStatus(ticket.id, 'Preparing')}
                                      className="px-2.5 py-1 bg-[#141413] text-white text-[11px] font-medium rounded hover:bg-stone-800 cursor-pointer shrink-0"
                                    >
                                      {t.startPrep}
                                    </button>
                                  )}
                                  {colStatus === 'Preparing' && (
                                    <button
                                      type="button"
                                      onClick={() => onUpdateOrderStatus(ticket.id, 'Ready')}
                                      className="px-2.5 py-1 bg-[#B45309] text-white text-[11px] font-medium rounded hover:bg-[#92400E] cursor-pointer shrink-0"
                                    >
                                      {t.markReady}
                                    </button>
                                  )}
                                  {colStatus === 'Ready' && (
                                    <button
                                      type="button"
                                      onClick={() => onUpdateOrderStatus(ticket.id, 'Served')}
                                      className="px-2.5 py-1 bg-emerald-700 text-white text-[11px] font-medium rounded hover:bg-emerald-800 cursor-pointer shrink-0"
                                    >
                                      {t.markServed}
                                    </button>
                                  )}
                                  {colStatus === 'Served' && (
                                    <button
                                      type="button"
                                      onClick={() => onUpdateOrderStatus(ticket.id, 'Paid', ticket.tableId)}
                                      className="px-2.5 py-1 border border-stone-300 bg-white text-[#141413] text-[11px] font-medium rounded hover:bg-stone-100 cursor-pointer shrink-0"
                                    >
                                      {t.settleCheck}
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* 5. FLOOR PLAN & TABLES */}
            {activeTab === 'tables' && (
              <div className="max-w-[1240px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-8 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                  {tables.map((tbl) => {
                    const selected = selectedTable?.id === tbl.id;
                    return (
                      <button
                        key={tbl.id}
                        type="button"
                        onClick={() => {
                          setSelectedTableId(tbl.id);
                          setTableServerInput(tbl.serverName || 'Elena Vance');
                          setTableGuestCount(tbl.guestCount || tbl.seats);
                        }}
                        className={`text-left bg-white border rounded-xl p-4 flex flex-col justify-between min-h-[132px] transition-colors cursor-pointer ${
                          selected ? 'border-[#141413] ring-1 ring-[#141413]' : 'border-stone-200 hover:border-stone-400'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono-tabular text-base font-semibold text-[#141413]">
                            {tbl.label}
                          </span>
                          <span className="font-mono-tabular text-xs text-stone-500">
                            {tbl.seats} {t.seatsWord}
                          </span>
                        </div>
                        <div className="my-2">
                          <p className="text-xs font-medium text-[#141413]">
                            {TABLE_STATUS_LABELS[tbl.status][language]}
                          </p>
                          <p className="text-[11px] text-stone-500 truncate">
                            {ZONE_LABELS[tbl.zone][language]}
                          </p>
                        </div>
                        <p className="text-[11px] text-stone-500 truncate border-t border-stone-100 pt-2">
                          {tbl.serverName}
                        </p>
                      </button>
                    );
                  })}
                </div>

                {selectedTable && (
                  <div className="lg:col-span-4 bg-white border border-stone-200 rounded-xl p-6 space-y-4">
                    <div className="flex items-baseline justify-between border-b border-stone-200 pb-3">
                      <div>
                        <p className="text-xs text-stone-500">{ZONE_LABELS[selectedTable.zone][language]}</p>
                        <h3 className="text-lg font-semibold text-[#141413]">
                          {t.tableLabel} {selectedTable.label}
                        </h3>
                      </div>
                      <span className="font-mono-tabular text-xs font-medium text-stone-600">
                        {t.capacityWord} {selectedTable.seats}
                      </span>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-stone-700 mb-1.5">
                        {t.assignedServer}
                      </label>
                      <input
                        type="text"
                        maxLength={60}
                        value={tableServerInput}
                        onChange={(e) => setTableServerInput(e.target.value)}
                        className="w-full px-3 py-2 text-xs border border-stone-300 rounded-lg"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-stone-700 mb-1.5">
                        {t.seatedGuestCount}
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={20}
                        value={tableGuestCount}
                        onChange={(e) => setTableGuestCount(Number(e.target.value))}
                        className="w-full px-3 py-2 text-xs font-mono-tabular border border-stone-300 rounded-lg"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-1">
                      {(['Available', 'Occupied', 'Reserved', 'Check Requested'] as TableStatus[]).map(
                        (st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() =>
                              onUpdateTable(selectedTable.id, {
                                status: st,
                                serverName: st === 'Available' ? 'Unassigned' : tableServerInput,
                                guestCount: st === 'Available' ? 0 : tableGuestCount,
                              })
                            }
                            className={`py-2 px-3 text-xs font-medium rounded-lg border cursor-pointer ${
                              selectedTable.status === st
                                ? 'bg-[#141413] text-white border-[#141413]'
                                : 'bg-white text-stone-700 border-stone-300 hover:bg-stone-50'
                            }`}
                          >
                            {TABLE_STATUS_LABELS[st][language]}
                          </button>
                        )
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setPosChannel('Dine-In');
                        setPosTableId(selectedTable.id);
                        setActiveTab('pos');
                      }}
                      className="w-full py-2.5 bg-[#B45309] text-white text-xs font-medium rounded-lg hover:bg-[#92400E] cursor-pointer"
                    >
                      {t.openPosCheckFor} {selectedTable.label}
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* 6. RESERVATIONS */}
            {activeTab === 'reservations' && (
              <div className="max-w-[1240px] mx-auto space-y-4">
                <div className="bg-white border border-stone-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-1 p-1 bg-stone-100 rounded-lg">
                    {(['All', 'Confirmed', 'Seated', 'Completed', 'Cancelled'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setResFilter(st)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                          resFilter === st ? 'bg-white text-[#141413] shadow-sm' : 'text-stone-600'
                        }`}
                      >
                        {RESERVATION_STATUS_LABELS[st][language]}
                      </button>
                    ))}
                  </div>
                  <div className="relative min-w-[220px]">
                    <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={resSearch}
                      onChange={(e) => setResSearch(e.target.value)}
                      placeholder={t.searchGuestZone}
                      className="w-full pl-8 pr-3 py-1.5 text-xs bg-stone-50 border border-stone-200 rounded-lg"
                    />
                  </div>
                </div>

                <div className="bg-white border border-stone-200 rounded-xl overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-stone-200 text-stone-500">
                          <th className="py-3 px-4 font-medium">{t.guestCol}</th>
                          <th className="py-3 px-4 font-medium">{t.dateTimeCol}</th>
                          <th className="py-3 px-4 font-medium">{t.partyCol}</th>
                          <th className="py-3 px-4 font-medium">{t.zoneCol}</th>
                          <th className="py-3 px-4 font-medium">{t.statusCol}</th>
                          <th className="py-3 px-4 font-medium text-right">{t.actionsCol}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredReservations.map((resv) => {
                          const openTable = tables.find((tbl) => tbl.status === 'Available') || tables[0];
                          return (
                            <tr key={resv.id} className="border-b border-stone-100 hover:bg-stone-50">
                              <td className="py-3 px-4">
                                <p className="font-semibold text-[#141413]">{resv.guestName}</p>
                                <p className="text-stone-500">
                                  {resv.guestPhone} · {resv.guestEmail}
                                </p>
                              </td>
                              <td className="py-3 px-4 font-mono-tabular">
                                {resv.date} · {resv.timeSlot}
                              </td>
                              <td className="py-3 px-4 font-mono-tabular">{resv.partySize}</td>
                              <td className="py-3 px-4">{ZONE_LABELS[resv.seatingZone][language]}</td>
                              <td className="py-3 px-4 font-medium">
                                {RESERVATION_STATUS_LABELS[resv.status][language]}
                              </td>
                              <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                                {resv.status === 'Confirmed' && openTable && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onUpdateReservationStatus(resv.id, 'Seated', openTable.id)
                                    }
                                    className="px-2.5 py-1 bg-[#141413] text-white rounded hover:bg-stone-800 cursor-pointer"
                                  >
                                    {t.seatAt} {openTable.label}
                                  </button>
                                )}
                                {resv.status === 'Seated' && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onUpdateReservationStatus(resv.id, 'Completed', resv.assignedTableId)
                                    }
                                    className="px-2.5 py-1 bg-emerald-700 text-white rounded hover:bg-emerald-800 cursor-pointer"
                                  >
                                    {t.complete}
                                  </button>
                                )}
                                {(resv.status === 'Confirmed' || resv.status === 'Seated') && (
                                  <button
                                    type="button"
                                    onClick={() => onUpdateReservationStatus(resv.id, 'Cancelled')}
                                    className="px-2.5 py-1 border border-stone-300 rounded hover:bg-stone-100 cursor-pointer"
                                  >
                                    {t.cancel}
                                  </button>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* 7. INVENTORY & SUPPLIERS */}
            {activeTab === 'inventory' && (
              <div className="max-w-[1240px] mx-auto space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="bg-white border border-stone-200 rounded-xl p-4">
                    <p className="text-xs text-stone-500 mb-1">{t.trackedSkus}</p>
                    <p className="font-mono-tabular text-xl font-semibold">{inventory.length}</p>
                  </div>
                  <div className="bg-white border border-stone-200 rounded-xl p-4">
                    <p className="text-xs text-stone-500 mb-1">{t.lowStockAlerts}</p>
                    <p className="font-mono-tabular text-xl font-semibold text-amber-700">
                      {metrics.lowStockCount}
                    </p>
                  </div>
                  <div className="bg-white border border-stone-200 rounded-xl p-4">
                    <p className="text-xs text-stone-500 mb-1">{t.totalStockVal}</p>
                    <p className="font-mono-tabular text-xl font-semibold">
                      {formatCurrency(metrics.inventoryValuationCents)}
                    </p>
                  </div>
                </div>

                <div className="bg-white border border-stone-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex flex-wrap items-center gap-1 p-1 bg-stone-100 rounded-lg">
                      {(
                        ['All', 'Produce', 'Proteins', 'Dairy & Dry', 'Beverage & Cellar', 'Packaging'] as const
                      ).map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setInvCatFilter(cat)}
                          className={`px-2.5 py-1 text-xs font-medium rounded cursor-pointer ${
                            invCatFilter === cat ? 'bg-white text-[#141413] shadow-sm' : 'text-stone-600'
                          }`}
                        >
                          {INVENTORY_CATEGORY_LABELS[cat][language]}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => setInvLowOnly((v) => !v)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
                        invLowOnly
                          ? 'bg-amber-50 border-amber-300 text-amber-900'
                          : 'bg-white border-stone-300 text-stone-700'
                      }`}
                    >
                      {t.lowStockOnly} ({metrics.lowStockCount})
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="relative min-w-[180px]">
                      <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={invSearch}
                        onChange={(e) => setInvSearch(e.target.value)}
                        placeholder={t.searchIngredient}
                        className="w-full pl-8 pr-3 py-1.5 text-xs bg-stone-50 border border-stone-200 rounded-lg"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowAddInv((v) => !v)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#141413] text-white text-xs font-medium rounded-lg hover:bg-stone-800 cursor-pointer whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      {t.addStockItem}
                    </button>
                  </div>
                </div>

                {showAddInv && (
                  <form
                    onSubmit={handleCreateInventory}
                    className="bg-white border border-stone-200 rounded-xl p-6 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
                  >
                    <div className="md:col-span-3">
                      <label className="block text-xs font-medium text-stone-700 mb-1">{t.itemName}</label>
                      <input
                        type="text"
                        required
                        maxLength={80}
                        value={invName}
                        onChange={(e) => setInvName(e.target.value)}
                        placeholder="Heirloom Carrots"
                        className="w-full px-3 py-2 text-xs border border-stone-300 rounded-lg"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-xs font-medium text-stone-700 mb-1">{t.categoryLabel}</label>
                      <select
                        value={invCat}
                        onChange={(e) => setInvCat(e.target.value as InventoryCategory)}
                        className="w-full px-3 py-2 text-xs border border-stone-300 rounded-lg"
                      >
                        <option value="Produce">{INVENTORY_CATEGORY_LABELS.Produce[language]}</option>
                        <option value="Proteins">{INVENTORY_CATEGORY_LABELS.Proteins[language]}</option>
                        <option value="Dairy & Dry">{INVENTORY_CATEGORY_LABELS['Dairy & Dry'][language]}</option>
                        <option value="Beverage & Cellar">{INVENTORY_CATEGORY_LABELS['Beverage & Cellar'][language]}</option>
                        <option value="Packaging">{INVENTORY_CATEGORY_LABELS.Packaging[language]}</option>
                      </select>
                    </div>
                    <div className="md:col-span-1">
                      <label className="block text-xs font-medium text-stone-700 mb-1">{t.unitLabel}</label>
                      <input
                        type="text"
                        maxLength={20}
                        value={invUnit}
                        onChange={(e) => setInvUnit(e.target.value)}
                        className="w-full px-2.5 py-2 text-xs border border-stone-300 rounded-lg"
                      />
                    </div>
                    <div className="md:col-span-1">
                      <label className="block text-xs font-medium text-stone-700 mb-1">{t.qtyLabel}</label>
                      <input
                        type="number"
                        step="0.5"
                        min="0"
                        value={invQty}
                        onChange={(e) => setInvQty(e.target.value)}
                        className="w-full px-2.5 py-2 text-xs font-mono-tabular border border-stone-300 rounded-lg"
                      />
                    </div>
                    <div className="md:col-span-1">
                      <label className="block text-xs font-medium text-stone-700 mb-1">{t.parWord}</label>
                      <input
                        type="number"
                        step="0.5"
                        min="0"
                        value={invPar}
                        onChange={(e) => setInvPar(e.target.value)}
                        className="w-full px-2.5 py-2 text-xs font-mono-tabular border border-stone-300 rounded-lg"
                      />
                    </div>
                    <div className="md:col-span-1">
                      <label className="block text-xs font-medium text-stone-700 mb-1">{t.costDollars}</label>
                      <input
                        type="number"
                        step="0.25"
                        min="0"
                        value={invCostDollars}
                        onChange={(e) => setInvCostDollars(e.target.value)}
                        className="w-full px-2.5 py-2 text-xs font-mono-tabular border border-stone-300 rounded-lg"
                      />
                    </div>
                    <div className="md:col-span-3 flex gap-2">
                      <input
                        type="text"
                        maxLength={80}
                        value={invSupplier}
                        onChange={(e) => setInvSupplier(e.target.value)}
                        placeholder={t.supplierPlaceholder}
                        className="flex-1 px-3 py-2 text-xs border border-stone-300 rounded-lg"
                      />
                      <button
                        type="submit"
                        className="px-4 py-2 bg-[#B45309] text-white text-xs font-medium rounded-lg hover:bg-[#92400E] cursor-pointer"
                      >
                        {t.save}
                      </button>
                    </div>
                  </form>
                )}

                <div className="bg-white border border-stone-200 rounded-xl overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-stone-200 text-stone-500">
                          <th className="py-3 px-4 font-medium">{t.ingredientSupplyCol}</th>
                          <th className="py-3 px-4 font-medium">{t.categoryLabel}</th>
                          <th className="py-3 px-4 font-medium">{t.supplierCol}</th>
                          <th className="py-3 px-4 font-medium text-right">{t.unitCostCol}</th>
                          <th className="py-3 px-4 font-medium text-right">{t.onHandCol}</th>
                          <th className="py-3 px-4 font-medium text-right">{t.parWord}</th>
                          <th className="py-3 px-4 font-medium text-right">{t.adjustCol}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredInventory.map((inv) => {
                          const low = inv.quantityOnHand < inv.parLevel;
                          return (
                            <tr key={inv.id} className="border-b border-stone-100 hover:bg-stone-50">
                              <td className="py-3 px-4 font-semibold text-[#141413]">{inv.name}</td>
                              <td className="py-3 px-4 text-stone-600">
                                {INVENTORY_CATEGORY_LABELS[inv.category][language]}
                              </td>
                              <td className="py-3 px-4 text-stone-600">{inv.supplier}</td>
                              <td className="py-3 px-4 font-mono-tabular text-right">
                                {formatCurrency(inv.unitCostCents)}
                              </td>
                              <td
                                className={`py-3 px-4 font-mono-tabular text-right font-semibold ${
                                  low ? 'text-amber-700' : 'text-[#141413]'
                                }`}
                              >
                                {inv.quantityOnHand} {inv.unit}
                              </td>
                              <td className="py-3 px-4 font-mono-tabular text-right text-stone-500">
                                {inv.parLevel} {inv.unit}
                              </td>
                              <td className="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => onAdjustInventory(inv, -1)}
                                  className="px-2 py-1 border border-stone-300 rounded hover:bg-stone-100 cursor-pointer"
                                >
                                  -1
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onAdjustInventory(inv, 1)}
                                  className="px-2 py-1 border border-stone-300 rounded hover:bg-stone-100 cursor-pointer"
                                >
                                  +1
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onAdjustInventory(inv, 5)}
                                  className="px-2.5 py-1 bg-[#141413] text-white rounded hover:bg-stone-800 cursor-pointer"
                                >
                                  +5
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onDeleteInventoryItem(inv.id)}
                                  className="p-1 text-stone-400 hover:text-red-600 cursor-pointer align-middle"
                                  aria-label={`Delete ${inv.name}`}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* 8. CUSTOMERS CRM */}
            {activeTab === 'customers' && (
              <div className="max-w-[1280px] mx-auto space-y-5">
                <div className="bg-white border border-stone-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-1 p-1 bg-stone-100 rounded-lg">
                    {(['All', 'Regular', 'VIP', 'Wine Club'] as const).map((tier) => (
                      <button
                        key={tier}
                        type="button"
                        onClick={() => setCustTierFilter(tier)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                          custTierFilter === tier ? 'bg-white text-[#141413] shadow-sm' : 'text-stone-600'
                        }`}
                      >
                        {CUSTOMER_TIER_LABELS[tier][language]}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="relative min-w-[200px]">
                      <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={custSearch}
                        onChange={(e) => setCustSearch(e.target.value)}
                        placeholder={t.searchCustomersPlaceholder}
                        className="w-full pl-8 pr-3 py-1.5 text-xs bg-stone-50 border border-stone-200 rounded-lg"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowAddCustomer((v) => !v)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#141413] text-white text-xs font-medium rounded-lg hover:bg-stone-800 cursor-pointer whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      {t.addCustomer}
                    </button>
                  </div>
                </div>

                {showAddCustomer && (
                  <form
                    onSubmit={handleCreateCustomer}
                    className="bg-white border border-stone-200 rounded-xl p-6 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
                  >
                    <div className="md:col-span-3">
                      <label className="block text-xs font-medium text-stone-700 mb-1">{t.guestNameLabel}</label>
                      <input
                        type="text"
                        required
                        maxLength={80}
                        value={custName}
                        onChange={(e) => setCustName(e.target.value)}
                        placeholder="Sophia Laurent"
                        className="w-full px-3 py-2 text-xs border border-stone-300 rounded-lg"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-xs font-medium text-stone-700 mb-1">{t.emailLabel}</label>
                      <input
                        type="email"
                        maxLength={120}
                        value={custEmail}
                        onChange={(e) => setCustEmail(e.target.value)}
                        placeholder="sophia@example.com"
                        className="w-full px-3 py-2 text-xs border border-stone-300 rounded-lg"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-xs font-medium text-stone-700 mb-1">{t.phone}</label>
                      <input
                        type="tel"
                        maxLength={32}
                        value={custPhone}
                        onChange={(e) => setCustPhone(e.target.value)}
                        placeholder="(415) 555-0188"
                        className="w-full px-3 py-2 text-xs border border-stone-300 rounded-lg"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-xs font-medium text-stone-700 mb-1">{t.tierLabel}</label>
                      <select
                        value={custTier}
                        onChange={(e) => setCustTier(e.target.value as CustomerTier)}
                        className="w-full px-3 py-2 text-xs border border-stone-300 rounded-lg"
                      >
                        <option value="Regular">{CUSTOMER_TIER_LABELS.Regular[language]}</option>
                        <option value="VIP">{CUSTOMER_TIER_LABELS.VIP[language]}</option>
                        <option value="Wine Club">{CUSTOMER_TIER_LABELS['Wine Club'][language]}</option>
                      </select>
                    </div>
                    <div className="md:col-span-3 flex gap-2">
                      <input
                        type="text"
                        maxLength={160}
                        value={custDietary}
                        onChange={(e) => setCustDietary(e.target.value)}
                        placeholder={t.dietaryPrefPlaceholder}
                        className="flex-1 px-3 py-2 text-xs border border-stone-300 rounded-lg"
                      />
                      <button
                        type="submit"
                        className="px-4 py-2 bg-[#B45309] text-white text-xs font-medium rounded-lg hover:bg-[#92400E] cursor-pointer"
                      >
                        {t.save}
                      </button>
                    </div>
                  </form>
                )}

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  <div className="lg:col-span-8 bg-white border border-stone-200 rounded-xl overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-stone-200 text-stone-500">
                            <th className="py-3 px-4 font-medium">{t.customerCol}</th>
                            <th className="py-3 px-4 font-medium">{t.tierLabel}</th>
                            <th className="py-3 px-4 font-medium text-right">{t.visitsCol}</th>
                            <th className="py-3 px-4 font-medium text-right">{t.lifetimeSpendCol}</th>
                            <th className="py-3 px-4 font-medium">{t.lastVisitCol}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredCustomers.map((c) => {
                            const active = selectedCustomer?.id === c.id;
                            return (
                              <tr
                                key={c.id}
                                onClick={() => setSelectedCustomerId(c.id)}
                                className={`border-b border-stone-100 cursor-pointer ${
                                  active ? 'bg-stone-100' : 'hover:bg-stone-50'
                                }`}
                              >
                                <td className="py-3 px-4">
                                  <p className="font-semibold text-[#141413]">{c.name}</p>
                                  <p className="text-stone-500">
                                    {c.phone} · {c.email}
                                  </p>
                                </td>
                                <td className="py-3 px-4 font-medium">
                                  {CUSTOMER_TIER_LABELS[c.tier][language]}
                                </td>
                                <td className="py-3 px-4 font-mono-tabular text-right">{c.visitsCount}</td>
                                <td className="py-3 px-4 font-mono-tabular text-right font-semibold">
                                  {formatCurrency(c.totalSpentCents)}
                                </td>
                                <td className="py-3 px-4 font-mono-tabular text-stone-600">
                                  {c.lastVisitDate}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {selectedCustomer && (
                    <div className="lg:col-span-4 bg-white border border-stone-200 rounded-xl p-6 space-y-4">
                      <div className="flex items-start justify-between border-b border-stone-200 pb-3">
                        <div>
                          <p className="text-xs text-stone-500">
                            {CUSTOMER_TIER_LABELS[selectedCustomer.tier][language]}
                          </p>
                          <h3 className="text-lg font-semibold text-[#141413]">
                            {selectedCustomer.name}
                          </h3>
                        </div>
                        <button
                          type="button"
                          onClick={() => onDeleteCustomer(selectedCustomer.id)}
                          className="p-1.5 text-stone-400 hover:text-red-600 cursor-pointer"
                          aria-label="Delete customer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-3 text-xs">
                        <div>
                          <p className="text-stone-500">{t.visitsCol}</p>
                          <p className="font-mono-tabular text-base font-semibold">
                            {selectedCustomer.visitsCount}
                          </p>
                        </div>
                        <div>
                          <p className="text-stone-500">{t.totalSpendLabel}</p>
                          <p className="font-mono-tabular text-base font-semibold">
                            {formatCurrency(selectedCustomer.totalSpentCents)}
                          </p>
                        </div>
                      </div>

                      <div className="text-xs space-y-1">
                        <p className="text-stone-500">{t.dietaryPrefsLabel}</p>
                        <p className="font-medium text-[#141413]">
                          {selectedCustomer.dietaryPreferences}
                        </p>
                      </div>

                      {selectedCustomer.notes && (
                        <div className="text-xs space-y-1">
                          <p className="text-stone-500">{t.hospitalityNotesLabel}</p>
                          <p className="text-stone-700 leading-relaxed">{selectedCustomer.notes}</p>
                        </div>
                      )}

                      <div className="pt-2 space-y-2">
                        <button
                          type="button"
                          onClick={() => onRecordCustomerVisit(selectedCustomer, 8500)}
                          className="w-full py-2 border border-stone-300 text-xs font-medium rounded-lg hover:bg-stone-50 cursor-pointer"
                        >
                          {t.logVisitBtn}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setPosGuestName(selectedCustomer.name);
                            setActiveTab('pos');
                          }}
                          className="w-full py-2.5 bg-[#B45309] text-white text-xs font-medium rounded-lg hover:bg-[#92400E] cursor-pointer"
                        >
                          {t.startPosForGuest}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* 9. MENU CATALOG */}
            {activeTab === 'menu' && (
              <div className="max-w-[1240px] mx-auto space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h2 className="text-base font-semibold text-[#141413]">{t.menuCatalogTitle}</h2>
                    <p className="text-xs text-stone-500">{t.menuCatalogSub}</p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowAddDish((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#141413] text-white text-xs font-medium rounded-lg hover:bg-stone-800 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {t.addDish}
                  </button>
                </div>

                {showAddDish && (
                  <form
                    onSubmit={handleCreateDish}
                    className="bg-white border border-stone-200 rounded-xl p-6 grid grid-cols-1 md:grid-cols-12 gap-4 items-end"
                  >
                    <div className="md:col-span-3">
                      <label className="block text-xs font-medium text-stone-700 mb-1">{t.dishName}</label>
                      <input
                        type="text"
                        required
                        maxLength={80}
                        value={newDishName}
                        onChange={(e) => setNewDishName(e.target.value)}
                        placeholder="Smoked Duck Breast"
                        className="w-full px-3 py-2 text-xs border border-stone-300 rounded-lg"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-xs font-medium text-stone-700 mb-1">{t.categoryLabel}</label>
                      <select
                        value={newDishCategory}
                        onChange={(e) => setNewDishCategory(e.target.value as MenuCategory)}
                        className="w-full px-3 py-2 text-xs border border-stone-300 rounded-lg"
                      >
                        <option value="Starters">{MENU_CATEGORY_LABELS.Starters[language]}</option>
                        <option value="Wood-Fired">{MENU_CATEGORY_LABELS['Wood-Fired'][language]}</option>
                        <option value="Beverages">{MENU_CATEGORY_LABELS.Beverages[language]}</option>
                        <option value="Hot Drinks">{MENU_CATEGORY_LABELS['Hot Drinks'][language]}</option>
                        <option value="Cellar & Bar">{MENU_CATEGORY_LABELS['Cellar & Bar'][language]}</option>
                        <option value="Desserts">{MENU_CATEGORY_LABELS.Desserts[language]}</option>
                      </select>
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-xs font-medium text-stone-700 mb-1">{t.stationLabel}</label>
                      <select
                        value={newDishStation}
                        onChange={(e) => setNewDishStation(e.target.value as KitchenStation)}
                        className="w-full px-3 py-2 text-xs border border-stone-300 rounded-lg"
                      >
                        <option value="Grill">{STATION_LABELS.Grill[language]}</option>
                        <option value="Garde Manger">{STATION_LABELS['Garde Manger'][language]}</option>
                        <option value="Pastry">{STATION_LABELS.Pastry[language]}</option>
                        <option value="Bar">{STATION_LABELS.Bar[language]}</option>
                        <option value="Espresso Bar">{STATION_LABELS['Espresso Bar'][language]}</option>
                      </select>
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-xs font-medium text-stone-700 mb-1">{t.priceDollars}</label>
                      <input
                        type="number"
                        step="0.50"
                        min="0"
                        value={newDishPriceDollars}
                        onChange={(e) => setNewDishPriceDollars(e.target.value)}
                        className="w-full px-3 py-2 text-xs font-mono-tabular border border-stone-300 rounded-lg"
                      />
                    </div>
                    <div className="md:col-span-3 flex gap-2">
                      <input
                        type="text"
                        maxLength={300}
                        value={newDishDesc}
                        onChange={(e) => setNewDishDesc(e.target.value)}
                        placeholder={t.shortDescPlaceholder}
                        className="flex-1 px-3 py-2 text-xs border border-stone-300 rounded-lg"
                      />
                      <button
                        type="submit"
                        className="px-4 py-2 bg-[#B45309] text-white text-xs font-medium rounded-lg hover:bg-[#92400E] cursor-pointer whitespace-nowrap"
                      >
                        {t.save}
                      </button>
                    </div>
                  </form>
                )}

                <div className="bg-white border border-stone-200 rounded-xl overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-stone-200 text-stone-500">
                          <th className="py-3 px-4 font-medium">{t.dishCol}</th>
                          <th className="py-3 px-4 font-medium">{t.categoryLabel}</th>
                          <th className="py-3 px-4 font-medium">{t.stationLabel}</th>
                          <th className="py-3 px-4 font-medium">{t.priceCol}</th>
                          <th className="py-3 px-4 font-medium">{t.availabilityCol}</th>
                          <th className="py-3 px-4 font-medium text-right">{t.manageCol}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {menuItems.map((item) => {
                          const loc = localizeMenuItem(item, language);
                          return (
                            <tr key={item.id} className="border-b border-stone-100 hover:bg-stone-50">
                              <td className="py-3 px-4">
                                <div className="flex items-center gap-2.5">
                                  <UtensilsCrossed className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                                  <span className="font-semibold text-[#141413]">{loc.name}</span>
                                </div>
                              </td>
                              <td className="py-3 px-4 text-stone-600">
                                {MENU_CATEGORY_LABELS[item.category][language]}
                              </td>
                              <td className="py-3 px-4 text-stone-600">
                                {STATION_LABELS[item.station][language]}
                              </td>
                              <td className="py-3 px-4 font-mono-tabular font-medium">
                                {formatCurrency(item.priceCents)}
                              </td>
                              <td className="py-3 px-4">
                                <span
                                  className={
                                    item.available ? 'text-emerald-700 font-medium' : 'text-red-700 font-medium'
                                  }
                                >
                                  {item.available ? t.inStock : t.unavailable86}
                                </span>
                              </td>
                              <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => onToggleMenuAvailability(item)}
                                  className="px-2.5 py-1 border border-stone-300 rounded hover:bg-stone-100 cursor-pointer"
                                >
                                  {item.available ? t.mark86 : t.restore}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onDeleteMenuItem(item.id)}
                                  className="p-1 text-stone-400 hover:text-red-600 cursor-pointer align-middle"
                                  aria-label={`Delete ${loc.name}`}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* 10. STAFF & SHIFTS */}
            {activeTab === 'staff' && (
              <div className="max-w-[1240px] mx-auto space-y-5">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-semibold text-[#141413]">{t.teamShiftRoster}</h2>
                    <p className="text-xs text-stone-500">
                      {staff.filter((s) => s.onShift).length} / {staff.length} {t.clockedInSummary}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAddStaff((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#141413] text-white text-xs font-medium rounded-lg hover:bg-stone-800 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {t.addTeamMember}
                  </button>
                </div>

                {showAddStaff && (
                  <form
                    onSubmit={handleCreateStaff}
                    className="bg-white border border-stone-200 rounded-xl p-6 grid grid-cols-1 md:grid-cols-12 gap-4 items-end"
                  >
                    <div className="md:col-span-3">
                      <label className="block text-xs font-medium text-stone-700 mb-1">{t.fullName}</label>
                      <input
                        type="text"
                        required
                        maxLength={80}
                        value={staffName}
                        onChange={(e) => setStaffName(e.target.value)}
                        placeholder="Clara Soto"
                        className="w-full px-3 py-2 text-xs border border-stone-300 rounded-lg"
                      />
                    </div>
                    <div className="md:col-span-3">
                      <label className="block text-xs font-medium text-stone-700 mb-1">{t.emailLabel}</label>
                      <input
                        type="email"
                        required
                        maxLength={120}
                        value={staffEmail}
                        onChange={(e) => setStaffEmail(e.target.value)}
                        placeholder="clara@vespera.local"
                        className="w-full px-3 py-2 text-xs border border-stone-300 rounded-lg"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-xs font-medium text-stone-700 mb-1">{t.roleLabel}</label>
                      <select
                        value={staffRole}
                        onChange={(e) => setStaffRole(e.target.value as StaffRole)}
                        className="w-full px-3 py-2 text-xs border border-stone-300 rounded-lg"
                      >
                        <option value="Server">{STAFF_ROLE_LABELS.Server[language]}</option>
                        <option value="Line Cook">{STAFF_ROLE_LABELS['Line Cook'][language]}</option>
                        <option value="Bartender">{STAFF_ROLE_LABELS.Bartender[language]}</option>
                        <option value="Host">{STAFF_ROLE_LABELS.Host[language]}</option>
                        <option value="Manager">{STAFF_ROLE_LABELS.Manager[language]}</option>
                      </select>
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-xs font-medium text-stone-700 mb-1">{t.stationLabel}</label>
                      <input
                        type="text"
                        maxLength={40}
                        value={staffStation}
                        onChange={(e) => setStaffStation(e.target.value)}
                        className="w-full px-3 py-2 text-xs border border-stone-300 rounded-lg"
                      />
                    </div>
                    <div className="md:col-span-2 flex gap-2">
                      <input
                        type="number"
                        min="0"
                        step="0.50"
                        value={staffRateDollars}
                        onChange={(e) => setStaffRateDollars(e.target.value)}
                        className="w-20 px-2.5 py-2 text-xs font-mono-tabular border border-stone-300 rounded-lg"
                        aria-label="Hourly Rate"
                      />
                      <button
                        type="submit"
                        className="flex-1 px-3 py-2 bg-[#B45309] text-white text-xs font-medium rounded-lg hover:bg-[#92400E] cursor-pointer"
                      >
                        {t.save}
                      </button>
                    </div>
                  </form>
                )}

                <div className="bg-white border border-stone-200 rounded-xl overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-stone-200 text-stone-500">
                          <th className="py-3 px-4 font-medium">{t.addTeamMember}</th>
                          <th className="py-3 px-4 font-medium">{t.roleLabel}</th>
                          <th className="py-3 px-4 font-medium">{t.stationLabel}</th>
                          <th className="py-3 px-4 font-medium text-right">{t.hourlyRateLabel}</th>
                          <th className="py-3 px-4 font-medium">{t.statusCol}</th>
                          <th className="py-3 px-4 font-medium text-right">{t.actionsCol}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {staff.map((member) => (
                          <tr key={member.uid} className="border-b border-stone-100 hover:bg-stone-50">
                            <td className="py-3 px-4">
                              <p className="font-semibold text-[#141413]">{member.name}</p>
                              <p className="text-stone-500">{member.email}</p>
                            </td>
                            <td className="py-3 px-4">{STAFF_ROLE_LABELS[member.role][language]}</td>
                            <td className="py-3 px-4 text-stone-600">{member.station}</td>
                            <td className="py-3 px-4 font-mono-tabular text-right">
                              {formatCurrency(member.hourlyRateCents)}/hr
                            </td>
                            <td className="py-3 px-4 font-medium">
                              {member.onShift ? t.onShift : t.offShift}
                            </td>
                            <td className="py-3 px-4 text-right">
                              <button
                                type="button"
                                onClick={() => onToggleStaffShift(member)}
                                className={`px-3 py-1.5 rounded font-medium cursor-pointer ${
                                  member.onShift
                                    ? 'border border-stone-300 text-stone-700 hover:bg-stone-100'
                                    : 'bg-[#141413] text-white hover:bg-stone-800'
                                }`}
                              >
                                {member.onShift ? t.clockOut : t.clockIn}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* 11. REPORTS, EXPENSES & DAILY CLOSEOUT */}
            {activeTab === 'reports' && (
              <div className="max-w-[1240px] mx-auto space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h2 className="text-base font-semibold text-[#141413]">{t.reportsTitle}</h2>
                    <p className="text-xs text-stone-500">{t.reportsSub}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={exportShiftCsv}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-stone-300 bg-white text-xs font-medium rounded-lg hover:bg-stone-50 cursor-pointer"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5" />
                      {t.exportCsv}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowAddExpense((v) => !v)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#141413] text-white text-xs font-medium rounded-lg hover:bg-stone-800 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      {t.logExpense}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="bg-white border border-stone-200 rounded-xl p-5">
                    <p className="text-xs text-stone-500 mb-1">{t.grossOrderVol}</p>
                    <p className="font-mono-tabular text-2xl font-semibold">
                      {formatCurrency(metrics.paidRevenueCents + metrics.openVolumeCents)}
                    </p>
                  </div>
                  <div className="bg-white border border-stone-200 rounded-xl p-5">
                    <p className="text-xs text-stone-500 mb-1">{t.operatingExpenses}</p>
                    <p className="font-mono-tabular text-2xl font-semibold text-amber-800">
                      {formatCurrency(metrics.totalExpensesCents)}
                    </p>
                  </div>
                  <div className="bg-white border border-stone-200 rounded-xl p-5">
                    <p className="text-xs text-stone-500 mb-1">{t.netShiftBalance}</p>
                    <p className="font-mono-tabular text-2xl font-semibold">
                      {formatCurrency(metrics.netOperatingCents)}
                    </p>
                  </div>
                  <div className="bg-white border border-stone-200 rounded-xl p-5">
                    <p className="text-xs text-stone-500 mb-1">{t.pantryAssetVal}</p>
                    <p className="font-mono-tabular text-2xl font-semibold">
                      {formatCurrency(metrics.inventoryValuationCents)}
                    </p>
                  </div>
                </div>

                {showAddExpense && (
                  <form
                    onSubmit={handleCreateExpense}
                    className="bg-white border border-stone-200 rounded-xl p-6 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
                  >
                    <div className="md:col-span-3">
                      <label className="block text-xs font-medium text-stone-700 mb-1">{t.descriptionLabel}</label>
                      <input
                        type="text"
                        required
                        maxLength={100}
                        value={expTitle}
                        onChange={(e) => setExpTitle(e.target.value)}
                        placeholder="Seafood Market Delivery"
                        className="w-full px-3 py-2 text-xs border border-stone-300 rounded-lg"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-xs font-medium text-stone-700 mb-1">{t.categoryLabel}</label>
                      <select
                        value={expCat}
                        onChange={(e) => setExpCat(e.target.value as ExpenseCategory)}
                        className="w-full px-3 py-2 text-xs border border-stone-300 rounded-lg"
                      >
                        <option value="Food & Beverage">{EXPENSE_CATEGORY_LABELS['Food & Beverage'][language]}</option>
                        <option value="Labor">{EXPENSE_CATEGORY_LABELS.Labor[language]}</option>
                        <option value="Utilities">{EXPENSE_CATEGORY_LABELS.Utilities[language]}</option>
                        <option value="Maintenance">{EXPENSE_CATEGORY_LABELS.Maintenance[language]}</option>
                        <option value="Supplies">{EXPENSE_CATEGORY_LABELS.Supplies[language]}</option>
                      </select>
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-xs font-medium text-stone-700 mb-1">{t.vendorLabel}</label>
                      <input
                        type="text"
                        maxLength={80}
                        value={expVendor}
                        onChange={(e) => setExpVendor(e.target.value)}
                        placeholder="Monterey Catch"
                        className="w-full px-3 py-2 text-xs border border-stone-300 rounded-lg"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-xs font-medium text-stone-700 mb-1">{t.dateCol}</label>
                      <input
                        type="date"
                        value={expDate}
                        onChange={(e) => setExpDate(e.target.value)}
                        className="w-full px-3 py-2 text-xs font-mono-tabular border border-stone-300 rounded-lg"
                      />
                    </div>
                    <div className="md:col-span-3 flex gap-2">
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={expAmountDollars}
                        onChange={(e) => setExpAmountDollars(e.target.value)}
                        className="w-24 px-3 py-2 text-xs font-mono-tabular border border-stone-300 rounded-lg"
                        aria-label="Amount in dollars"
                      />
                      <button
                        type="submit"
                        className="flex-1 px-4 py-2 bg-[#B45309] text-white text-xs font-medium rounded-lg hover:bg-[#92400E] cursor-pointer"
                      >
                        {t.recordBtn}
                      </button>
                    </div>
                  </form>
                )}

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  <div className="lg:col-span-4 space-y-6">
                    <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-4">
                      <h3 className="text-sm font-semibold text-[#141413]">{t.revenueByChannel}</h3>
                      <div className="space-y-3 text-xs">
                        {(['Dine-In', 'Take Away', 'Delivery', 'Courier', 'Bar Tab', 'Online Order', 'Pickup'] as OrderChannel[])
                          .filter(
                            (ch) =>
                              ch === 'Dine-In' ||
                              ch === 'Take Away' ||
                              ch === 'Delivery' ||
                              ch === 'Courier' ||
                              ch === 'Bar Tab' ||
                              orders.some((o) => o.channel === ch && o.status !== 'Cancelled')
                          )
                          .map((ch) => {
                            const chOrders = orders.filter((o) => o.channel === ch && o.status !== 'Cancelled');
                            const chSum = chOrders.reduce((acc, o) => acc + o.totalCents, 0);
                            return (
                              <div key={ch} className="flex items-center justify-between py-2 border-b border-stone-100 last:border-0">
                                <div>
                                  <p className="font-medium text-[#141413]">{ORDER_CHANNEL_LABELS[ch][language]}</p>
                                  <p className="text-stone-500 tabular-nums">
                                    {chOrders.length} {t.ordersWord}
                                  </p>
                                </div>
                                <span className="font-mono-tabular font-semibold text-[#141413]">
                                  {formatCurrency(chSum)}
                                </span>
                              </div>
                            );
                          })}
                      </div>
                    </div>

                    <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-4">
                      <h3 className="text-sm font-semibold text-[#141413]">{t.preVsPostHeading}</h3>
                      <div className="space-y-3 text-xs">
                        {(['Pre-Payment', 'Post-Payment'] as PaymentTiming[]).map((timing) => {
                          const matching = orders.filter(
                            (o) => o.paymentTiming === timing && o.status !== 'Cancelled'
                          );
                          const paidSum = matching
                            .filter((o) => o.paymentStatus === 'Paid')
                            .reduce((acc, o) => acc + o.totalCents, 0);
                          const pendingSum = matching
                            .filter((o) => o.paymentStatus === 'Pending')
                            .reduce((acc, o) => acc + o.totalCents, 0);
                          return (
                            <div
                              key={timing}
                              className="flex items-center justify-between py-2 border-b border-stone-100 last:border-0"
                            >
                              <div>
                                <p className="font-medium text-[#141413]">
                                  {PAYMENT_TIMING_LABELS[timing][language]}
                                </p>
                                <p className="text-stone-500 tabular-nums">
                                  {matching.length} {t.ordersWord}
                                  {pendingSum > 0 ? ` · ${formatCurrency(pendingSum)} ${t.pendingWord}` : ''}
                                </p>
                              </div>
                              <span className="font-mono-tabular font-semibold text-[#141413]">
                                {formatCurrency(paidSum + pendingSum)}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-4">
                      <h3 className="text-sm font-semibold text-[#141413]">{t.paymentsByMethod}</h3>
                      <div className="space-y-3 text-xs">
                        {(
                          ['Card Online', 'Apple Pay', 'Card Terminal', 'Cash', 'Pay at Counter'] as PaymentMethod[]
                        ).map((pm) => {
                          const pmOrders = orders.filter(
                            (o) => o.paymentMethod === pm && o.paymentStatus === 'Paid' && o.status !== 'Cancelled'
                          );
                          const pmSum = pmOrders.reduce((acc, o) => acc + o.totalCents, 0);
                          return (
                            <div key={pm} className="flex items-center justify-between py-2 border-b border-stone-100 last:border-0">
                              <div>
                                <p className="font-medium text-[#141413]">{PAYMENT_METHOD_LABELS[pm][language]}</p>
                                <p className="text-stone-500 tabular-nums">
                                  {pmOrders.length} {t.paidWord}
                                </p>
                              </div>
                              <span className="font-mono-tabular font-semibold text-[#141413]">
                                {formatCurrency(pmSum)}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  <div className="lg:col-span-8 bg-white border border-stone-200 rounded-xl overflow-hidden">
                    <div className="px-5 py-4 border-b border-stone-200 flex flex-wrap items-center justify-between gap-3">
                      <h3 className="text-sm font-semibold text-[#141413]">{t.vendorExpensesTitle}</h3>
                      <div className="flex flex-wrap items-center gap-1 p-1 bg-stone-100 rounded-lg">
                        {(
                          ['All', 'Food & Beverage', 'Supplies', 'Maintenance', 'Utilities', 'Labor'] as const
                        ).map((cat) => (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => setExpCatFilter(cat)}
                            className={`px-2.5 py-1 text-[11px] font-medium rounded cursor-pointer ${
                              expCatFilter === cat ? 'bg-white text-[#141413] shadow-sm' : 'text-stone-600'
                            }`}
                          >
                            {EXPENSE_CATEGORY_LABELS[cat][language]}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-stone-200 text-stone-500">
                            <th className="py-3 px-4 font-medium">{t.expenseCol}</th>
                            <th className="py-3 px-4 font-medium">{t.categoryLabel}</th>
                            <th className="py-3 px-4 font-medium">{t.vendorLabel}</th>
                            <th className="py-3 px-4 font-medium">{t.dateCol}</th>
                            <th className="py-3 px-4 font-medium text-right">{t.amountCol}</th>
                            <th className="py-3 px-4 font-medium text-right">{t.removeCol}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredExpenses.map((exp) => (
                            <tr key={exp.id} className="border-b border-stone-100 hover:bg-stone-50">
                              <td className="py-3 px-4 font-semibold text-[#141413]">{exp.title}</td>
                              <td className="py-3 px-4 text-stone-600">
                                {EXPENSE_CATEGORY_LABELS[exp.category][language]}
                              </td>
                              <td className="py-3 px-4 text-stone-600">{exp.vendor}</td>
                              <td className="py-3 px-4 font-mono-tabular text-stone-500">{exp.date}</td>
                              <td className="py-3 px-4 font-mono-tabular text-right font-semibold">
                                {formatCurrency(exp.amountCents)}
                              </td>
                              <td className="py-3 px-4 text-right">
                                <button
                                  type="button"
                                  onClick={() => onDeleteExpense(exp.id)}
                                  className="p-1 text-stone-400 hover:text-red-600 cursor-pointer"
                                  aria-label={`Delete ${exp.title}`}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
