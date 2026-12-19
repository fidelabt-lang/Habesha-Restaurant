import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutAccount,
  testConnection,
  toMillis,
} from '../firebase';
import {
  INITIAL_CUSTOMERS,
  INITIAL_EXPENSES,
  INITIAL_INVENTORY,
  INITIAL_MENU_ITEMS,
  INITIAL_ORDERS,
  INITIAL_RESERVATIONS,
  INITIAL_STAFF,
  INITIAL_TABLES,
} from '../data/seedData';
import {
  clampStr,
  Customer,
  CustomerTier,
  DiningTable,
  DiningZone,
  Expense,
  ExpenseCategory,
  InventoryCategory,
  InventoryItem,
  KitchenStation,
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
  sanitizeId,
  SCHEMA_LIMITS,
  StaffMember,
  StaffRole,
  TableStatus,
} from '../types';

const ADMIN_EMAIL = 'fidelabt@gmail.com';

export function useRestaurantStore() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isStaff, setIsStaff] = useState(false);
  const [firestoreConnected, setFirestoreConnected] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [cloudSyncedMenu, setCloudSyncedMenu] = useState(false);

  const [menuItems, setMenuItems] = useState<MenuItem[]>(INITIAL_MENU_ITEMS);
  const [tables, setTables] = useState<DiningTable[]>(INITIAL_TABLES);
  const [orders, setOrders] = useState<RestaurantOrder[]>(INITIAL_ORDERS);
  const [reservations, setReservations] = useState<Reservation[]>(INITIAL_RESERVATIONS);
  const [inventory, setInventory] = useState<InventoryItem[]>(INITIAL_INVENTORY);
  const [staff, setStaff] = useState<StaffMember[]>(INITIAL_STAFF);
  const [customers, setCustomers] = useState<Customer[]>(INITIAL_CUSTOMERS);
  const [expenses, setExpenses] = useState<Expense[]>(INITIAL_EXPENSES);

  // Startup connection check
  useEffect(() => {
    testConnection().then((ok) => setFirestoreConnected(ok));
  }, []);

  // Auth readiness & role resolution
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (!nextUser) {
        setIsAdmin(false);
        setIsStaff(false);
        setAuthReady(true);
        return;
      }

      const verified = nextUser.emailVerified === true;
      let adminMatch = verified && nextUser.email === ADMIN_EMAIL;

      if (!adminMatch && verified) {
        try {
          const adminSnap = await getDoc(doc(db, 'admins', nextUser.uid));
          if (adminSnap.exists()) {
            adminMatch = true;
          }
        } catch {
          // Non-admin user; expected when admins/{uid} doesn't exist
        }
      }

      let staffMatch = adminMatch;
      if (!staffMatch && verified) {
        try {
          const staffSnap = await getDoc(doc(db, 'staffDirectory', nextUser.uid));
          if (staffSnap.exists() && staffSnap.data()?.active === true) {
            staffMatch = true;
          }
        } catch {
          // Non-staff guest
        }
      }

      setIsAdmin(adminMatch);
      setIsStaff(staffMatch);
      setAuthReady(true);
    });

    return () => unsub();
  }, []);

  // Public Menu Catalog listener
  useEffect(() => {
    const q = query(collection(db, 'menuItems'), limit(50));
    const unsub = onSnapshot(
      q,
      (snap) => {
        if (!snap.empty) {
          const rows: MenuItem[] = snap.docs.map((d) => {
            const raw = d.data();
            return {
              id: String(raw.id || d.id),
              name: String(raw.name || ''),
              category: raw.category,
              description: String(raw.description || ''),
              priceCents: Number(raw.priceCents || 0),
              station: raw.station,
              dietaryTags: Array.isArray(raw.dietaryTags) ? raw.dietaryTags : [],
              imageUrl: String(raw.imageUrl || ''),
              available: Boolean(raw.available),
              featured: Boolean(raw.featured),
              updatedBy: String(raw.updatedBy || ''),
              createdAtMs: toMillis(raw.createdAt),
              updatedAtMs: toMillis(raw.updatedAt),
            };
          });
          setMenuItems(rows);
          setCloudSyncedMenu(true);
        } else {
          setCloudSyncedMenu(false);
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'menuItems');
      }
    );
    return () => unsub();
  }, []);

  // Staff-only operational listeners OR Guest-scoped listeners
  useEffect(() => {
    if (!authReady || !user) return;

    if (isStaff) {
      const unsubTables = onSnapshot(
        query(collection(db, 'diningTables'), limit(30)),
        (snap) => {
          if (!snap.empty) {
            setTables(
              snap.docs.map((d) => {
                const raw = d.data();
                return {
                  id: String(raw.id || d.id),
                  label: String(raw.label || ''),
                  zone: raw.zone,
                  seats: Number(raw.seats || 2),
                  status: raw.status,
                  serverName: String(raw.serverName || ''),
                  activeOrderId: String(raw.activeOrderId || ''),
                  guestCount: Number(raw.guestCount || 0),
                  updatedAtMs: toMillis(raw.updatedAt),
                };
              })
            );
          }
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'diningTables')
      );

      const unsubOrders = onSnapshot(
        query(collection(db, 'orders'), orderBy('createdAt', 'desc'), limit(50)),
        (snap) => {
          if (!snap.empty) {
            setOrders(
              snap.docs.map((d) => {
                const raw = d.data();
                const derivedStatus = (raw.paymentStatus as PaymentStatus) || (raw.status === 'Paid' ? 'Paid' : 'Pending');
                const derivedMethod = (raw.paymentMethod as PaymentMethod) || 'Pay at Counter';
                const derivedTiming: PaymentTiming =
                  raw.paymentTiming === 'Pre-Payment' || raw.paymentTiming === 'Post-Payment'
                    ? raw.paymentTiming
                    : derivedStatus === 'Paid' && (derivedMethod === 'Card Online' || derivedMethod === 'Apple Pay')
                      ? 'Pre-Payment'
                      : 'Post-Payment';
                return {
                  id: String(raw.id || d.id),
                  orderNumber: String(raw.orderNumber || ''),
                  channel: raw.channel,
                  tableId: String(raw.tableId || ''),
                  tableLabel: String(raw.tableLabel || ''),
                  guestUid: String(raw.guestUid || ''),
                  guestName: String(raw.guestName || ''),
                  status: raw.status,
                  paymentTiming: derivedTiming,
                  paymentStatus: derivedStatus,
                  paymentMethod: derivedMethod,
                  paymentRef: String(raw.paymentRef || ''),
                  summaryText: String(raw.summaryText || ''),
                  station: raw.station,
                  itemCount: Number(raw.itemCount || 1),
                  subtotalCents: Number(raw.subtotalCents || 0),
                  taxCents: Number(raw.taxCents || 0),
                  deliveryFeeCents: Number(raw.deliveryFeeCents || 0),
                  totalCents: Number(raw.totalCents || 0),
                  notes: String(raw.notes || ''),
                  fulfillmentAddress: raw.fulfillmentAddress ? String(raw.fulfillmentAddress) : '',
                  courierService: raw.courierService ? String(raw.courierService) : '',
                  createdAtMs: toMillis(raw.createdAt),
                  updatedAtMs: toMillis(raw.updatedAt),
                };
              })
            );
          }
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'orders')
      );

      const unsubReservations = onSnapshot(
        query(collection(db, 'reservations'), orderBy('createdAt', 'desc'), limit(50)),
        (snap) => {
          if (!snap.empty) {
            setReservations(
              snap.docs.map((d) => {
                const raw = d.data();
                return {
                  id: String(raw.id || d.id),
                  guestUid: String(raw.guestUid || ''),
                  guestName: String(raw.guestName || ''),
                  guestEmail: String(raw.guestEmail || ''),
                  guestPhone: String(raw.guestPhone || ''),
                  date: String(raw.date || ''),
                  timeSlot: String(raw.timeSlot || ''),
                  partySize: Number(raw.partySize || 2),
                  seatingZone: raw.seatingZone,
                  notes: String(raw.notes || ''),
                  status: raw.status,
                  assignedTableId: String(raw.assignedTableId || ''),
                  createdAtMs: toMillis(raw.createdAt),
                  updatedAtMs: toMillis(raw.updatedAt),
                };
              })
            );
          }
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'reservations')
      );

      const unsubInventory = onSnapshot(
        query(collection(db, 'inventoryItems'), limit(50)),
        (snap) => {
          if (!snap.empty) {
            setInventory(
              snap.docs.map((d) => {
                const raw = d.data();
                return {
                  id: String(raw.id || d.id),
                  name: String(raw.name || ''),
                  category: raw.category,
                  unit: String(raw.unit || ''),
                  quantityOnHand: Number(raw.quantityOnHand || 0),
                  parLevel: Number(raw.parLevel || 0),
                  unitCostCents: Number(raw.unitCostCents || 0),
                  supplier: String(raw.supplier || ''),
                  updatedAtMs: toMillis(raw.updatedAt),
                };
              })
            );
          }
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'inventoryItems')
      );

      let unsubStaff = () => {};
      if (isAdmin) {
        unsubStaff = onSnapshot(
          query(collection(db, 'staffDirectory'), limit(30)),
          (snap) => {
            if (!snap.empty) {
              setStaff(
                snap.docs.map((d) => {
                  const raw = d.data();
                  return {
                    uid: String(raw.uid || d.id),
                    name: String(raw.name || ''),
                    email: String(raw.email || ''),
                    role: raw.role,
                    onShift: Boolean(raw.onShift),
                    station: String(raw.station || ''),
                    hourlyRateCents: Number(raw.hourlyRateCents || 0),
                    active: Boolean(raw.active),
                    createdAtMs: toMillis(raw.createdAt),
                    updatedAtMs: toMillis(raw.updatedAt),
                  };
                })
              );
            }
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'staffDirectory')
        );
      }

      const unsubCustomers = onSnapshot(
        query(collection(db, 'customers'), limit(50)),
        (snap) => {
          if (!snap.empty) {
            setCustomers(
              snap.docs.map((d) => {
                const raw = d.data();
                return {
                  id: String(raw.id || d.id),
                  name: String(raw.name || ''),
                  email: String(raw.email || ''),
                  phone: String(raw.phone || ''),
                  tier: raw.tier,
                  visitsCount: Number(raw.visitsCount || 0),
                  totalSpentCents: Number(raw.totalSpentCents || 0),
                  dietaryPreferences: String(raw.dietaryPreferences || ''),
                  notes: String(raw.notes || ''),
                  lastVisitDate: String(raw.lastVisitDate || ''),
                  createdAtMs: toMillis(raw.createdAt),
                  updatedAtMs: toMillis(raw.updatedAt),
                };
              })
            );
          }
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'customers')
      );

      const unsubExpenses = onSnapshot(
        query(collection(db, 'expenses'), orderBy('createdAt', 'desc'), limit(50)),
        (snap) => {
          if (!snap.empty) {
            setExpenses(
              snap.docs.map((d) => {
                const raw = d.data();
                return {
                  id: String(raw.id || d.id),
                  title: String(raw.title || ''),
                  category: raw.category,
                  vendor: String(raw.vendor || ''),
                  amountCents: Number(raw.amountCents || 0),
                  date: String(raw.date || ''),
                  notes: String(raw.notes || ''),
                  recordedBy: String(raw.recordedBy || ''),
                  createdAtMs: toMillis(raw.createdAt),
                  updatedAtMs: toMillis(raw.updatedAt),
                };
              })
            );
          }
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'expenses')
      );

      return () => {
        unsubTables();
        unsubOrders();
        unsubReservations();
        unsubInventory();
        unsubStaff();
        unsubCustomers();
        unsubExpenses();
      };
    } else {
      // Guest-scoped listeners (only own reservations and own pickup orders)
      const unsubMyReservations = onSnapshot(
        query(collection(db, 'reservations'), where('guestUid', '==', user.uid), limit(20)),
        (snap) => {
          const ownRows: Reservation[] = snap.docs.map((d) => {
            const raw = d.data();
            return {
              id: String(raw.id || d.id),
              guestUid: String(raw.guestUid || ''),
              guestName: String(raw.guestName || ''),
              guestEmail: String(raw.guestEmail || ''),
              guestPhone: String(raw.guestPhone || ''),
              date: String(raw.date || ''),
              timeSlot: String(raw.timeSlot || ''),
              partySize: Number(raw.partySize || 2),
              seatingZone: raw.seatingZone,
              notes: String(raw.notes || ''),
              status: raw.status,
              assignedTableId: String(raw.assignedTableId || ''),
              createdAtMs: toMillis(raw.createdAt),
              updatedAtMs: toMillis(raw.updatedAt),
            };
          });
          if (ownRows.length > 0) {
            setReservations((prev) => {
              const ids = new Set(ownRows.map((r) => r.id));
              return [...ownRows, ...prev.filter((r) => !ids.has(r.id))];
            });
          }
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'reservations')
      );

      const unsubMyOrders = onSnapshot(
        query(collection(db, 'orders'), where('guestUid', '==', user.uid), limit(20)),
        (snap) => {
          const ownOrders: RestaurantOrder[] = snap.docs.map((d) => {
            const raw = d.data();
            const derivedStatus = (raw.paymentStatus as PaymentStatus) || (raw.status === 'Paid' ? 'Paid' : 'Pending');
            const derivedMethod = (raw.paymentMethod as PaymentMethod) || 'Pay at Counter';
            const derivedTiming: PaymentTiming =
              raw.paymentTiming === 'Pre-Payment' || raw.paymentTiming === 'Post-Payment'
                ? raw.paymentTiming
                : derivedStatus === 'Paid' && (derivedMethod === 'Card Online' || derivedMethod === 'Apple Pay')
                  ? 'Pre-Payment'
                  : 'Post-Payment';
            return {
              id: String(raw.id || d.id),
              orderNumber: String(raw.orderNumber || ''),
              channel: raw.channel,
              tableId: String(raw.tableId || ''),
              tableLabel: String(raw.tableLabel || ''),
              guestUid: String(raw.guestUid || ''),
              guestName: String(raw.guestName || ''),
              status: raw.status,
              paymentTiming: derivedTiming,
              paymentStatus: derivedStatus,
              paymentMethod: derivedMethod,
              paymentRef: String(raw.paymentRef || ''),
              summaryText: String(raw.summaryText || ''),
              station: raw.station,
              itemCount: Number(raw.itemCount || 1),
              subtotalCents: Number(raw.subtotalCents || 0),
              taxCents: Number(raw.taxCents || 0),
              deliveryFeeCents: Number(raw.deliveryFeeCents || 0),
              totalCents: Number(raw.totalCents || 0),
              notes: String(raw.notes || ''),
              fulfillmentAddress: raw.fulfillmentAddress ? String(raw.fulfillmentAddress) : '',
              courierService: raw.courierService ? String(raw.courierService) : '',
              createdAtMs: toMillis(raw.createdAt),
              updatedAtMs: toMillis(raw.updatedAt),
            };
          });
          if (ownOrders.length > 0) {
            setOrders((prev) => {
              const ids = new Set(ownOrders.map((o) => o.id));
              return [...ownOrders, ...prev.filter((o) => !ids.has(o.id))];
            });
          }
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'orders')
      );

      return () => {
        unsubMyReservations();
        unsubMyOrders();
      };
    }
  }, [authReady, user, isStaff, isAdmin]);

  // Explicit single-action Firestore seeding for managers
  const seedLiveDatabase = useCallback(async () => {
    if (!user || !isStaff) return;
    setSeeding(true);
    try {
      const batch = writeBatch(db);
      for (const item of INITIAL_MENU_ITEMS) {
        batch.set(doc(db, 'menuItems', item.id), {
          id: item.id,
          name: item.name,
          category: item.category,
          description: item.description,
          priceCents: item.priceCents,
          station: item.station,
          dietaryTags: item.dietaryTags.slice(0, SCHEMA_LIMITS.DIETARY_TAGS_MAX),
          imageUrl: item.imageUrl,
          available: item.available,
          featured: item.featured,
          updatedBy: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      for (const tbl of INITIAL_TABLES) {
        batch.set(doc(db, 'diningTables', tbl.id), {
          id: tbl.id,
          label: tbl.label,
          zone: tbl.zone,
          seats: tbl.seats,
          status: tbl.status,
          serverName: tbl.serverName,
          activeOrderId: tbl.activeOrderId,
          guestCount: tbl.guestCount,
          updatedAt: serverTimestamp(),
        });
      }
      for (const ord of INITIAL_ORDERS) {
        batch.set(doc(db, 'orders', ord.id), {
          id: ord.id,
          orderNumber: ord.orderNumber,
          channel: ord.channel,
          tableId: ord.tableId,
          tableLabel: ord.tableLabel,
          guestUid: user.uid,
          guestName: ord.guestName,
          status: ord.status,
          paymentTiming: ord.paymentTiming,
          paymentStatus: ord.paymentStatus,
          paymentMethod: ord.paymentMethod,
          paymentRef: ord.paymentRef,
          summaryText: ord.summaryText,
          station: ord.station,
          itemCount: ord.itemCount,
          subtotalCents: ord.subtotalCents,
          taxCents: ord.taxCents,
          deliveryFeeCents: ord.deliveryFeeCents || 0,
          totalCents: ord.totalCents,
          notes: ord.notes,
          fulfillmentAddress: ord.fulfillmentAddress || '',
          courierService: ord.courierService || '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      for (const resv of INITIAL_RESERVATIONS) {
        batch.set(doc(db, 'reservations', resv.id), {
          id: resv.id,
          guestUid: user.uid,
          guestName: resv.guestName,
          guestEmail: resv.guestEmail,
          guestPhone: resv.guestPhone,
          date: resv.date,
          timeSlot: resv.timeSlot,
          partySize: resv.partySize,
          seatingZone: resv.seatingZone,
          notes: resv.notes,
          status: resv.status,
          assignedTableId: resv.assignedTableId,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      for (const inv of INITIAL_INVENTORY) {
        batch.set(doc(db, 'inventoryItems', inv.id), {
          id: inv.id,
          name: inv.name,
          category: inv.category,
          unit: inv.unit,
          quantityOnHand: inv.quantityOnHand,
          parLevel: inv.parLevel,
          unitCostCents: inv.unitCostCents,
          supplier: inv.supplier,
          updatedAt: serverTimestamp(),
        });
      }
      if (isAdmin) {
        for (const member of INITIAL_STAFF) {
          batch.set(doc(db, 'staffDirectory', member.uid), {
            uid: member.uid,
            name: member.name,
            email: member.email,
            role: member.role,
            onShift: member.onShift,
            station: member.station,
            hourlyRateCents: member.hourlyRateCents,
            active: member.active,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      }
      for (const cust of INITIAL_CUSTOMERS) {
        batch.set(doc(db, 'customers', cust.id), {
          id: cust.id,
          name: cust.name,
          email: cust.email,
          phone: cust.phone,
          tier: cust.tier,
          visitsCount: cust.visitsCount,
          totalSpentCents: cust.totalSpentCents,
          dietaryPreferences: cust.dietaryPreferences,
          notes: cust.notes,
          lastVisitDate: cust.lastVisitDate,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      for (const exp of INITIAL_EXPENSES) {
        batch.set(doc(db, 'expenses', exp.id), {
          id: exp.id,
          title: exp.title,
          category: exp.category,
          vendor: exp.vendor,
          amountCents: exp.amountCents,
          date: exp.date,
          notes: exp.notes,
          recordedBy: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'seed_batch');
    } finally {
      setSeeding(false);
    }
  }, [user, isStaff, isAdmin]);

  // --- Mutations ---
  const createOrder = useCallback(
    async (params: {
      channel: OrderChannel;
      tableId: string;
      tableLabel: string;
      guestName: string;
      lines: OrderLineDraft[];
      notes: string;
      fulfillmentAddress?: string;
      courierService?: string;
      deliveryFeeCents?: number;
      paymentTiming?: PaymentTiming;
      paymentMethod?: PaymentMethod;
      paymentStatus?: PaymentStatus;
      paymentRef?: string;
    }): Promise<RestaurantOrder> => {
      const orderId = sanitizeId(`ord_${Date.now()}`);
      const randCode = String(10000 + (Date.now() % 89999));
      const orderNumber = `ORD-${String(Math.floor(1050 + (Date.now() % 8900)))}`;
      const subtotalCents = params.lines.reduce((sum, l) => sum + l.unitPriceCents * l.quantity, 0);
      const taxCents = Math.round(subtotalCents * 0.09);
      const deliveryFeeCents = Math.max(
        0,
        Math.min(
          SCHEMA_LIMITS.DELIVERY_FEE_CENTS_MAX,
          Math.round(
            params.deliveryFeeCents !== undefined
              ? params.deliveryFeeCents
              : params.channel === 'Delivery'
                ? 500
                : params.channel === 'Courier'
                  ? 800
                  : 0
          )
        )
      );
      const totalCents = subtotalCents + taxCents + deliveryFeeCents;
      const itemCount = Math.max(1, params.lines.reduce((sum, l) => sum + l.quantity, 0));
      const summaryText = clampStr(
        params.lines.map((l) => `${l.quantity}× ${l.name}`).join(', ') || 'Custom Order',
        SCHEMA_LIMITS.SUMMARY_MAX
      );
      const stations = Array.from(new Set(params.lines.map((l) => l.station)));
      const station: KitchenStation | 'Mixed' = stations.length === 1 ? stations[0] : 'Mixed';
      const nowMs = Date.now();
      const guestUid = user?.uid || 'guest_local';

      const isOffPremise =
        params.channel === 'Take Away' ||
        params.channel === 'Delivery' ||
        params.channel === 'Courier' ||
        params.channel === 'Online Order' ||
        params.channel === 'Pickup';

      const paymentTiming: PaymentTiming =
        params.paymentTiming ||
        (params.paymentStatus === 'Paid'
          ? 'Pre-Payment'
          : params.channel === 'Online Order' || params.channel === 'Courier' || params.channel === 'Delivery'
            ? 'Pre-Payment'
            : 'Post-Payment');

      const paymentMethod: PaymentMethod =
        params.paymentMethod ||
        (paymentTiming === 'Pre-Payment'
          ? params.channel === 'Dine-In' || params.channel === 'Bar Tab'
            ? 'Card Terminal'
            : 'Card Online'
          : isOffPremise
            ? 'Pay at Counter'
            : 'Card Terminal');

      const paymentStatus: PaymentStatus =
        params.paymentStatus || (paymentTiming === 'Pre-Payment' ? 'Paid' : 'Pending');

      const paymentRef = clampStr(
        params.paymentRef ||
          (paymentStatus === 'Paid'
            ? `${paymentTiming === 'Pre-Payment' ? 'PRE' : 'POS'}-${randCode}`
            : ''),
        64
      );

      const fulfillmentAddress = clampStr(params.fulfillmentAddress || '', SCHEMA_LIMITS.ADDRESS_MAX);
      const courierService = clampStr(params.courierService || '', SCHEMA_LIMITS.COURIER_MAX);

      const newOrder: RestaurantOrder = {
        id: orderId,
        orderNumber,
        channel: params.channel,
        tableId: clampStr(params.tableId, 64),
        tableLabel: clampStr(params.tableLabel, 30),
        guestUid,
        guestName: clampStr(params.guestName || 'Guest', SCHEMA_LIMITS.NAME_MAX),
        status: 'Queued',
        paymentTiming,
        paymentStatus,
        paymentMethod,
        paymentRef,
        summaryText,
        station,
        itemCount,
        subtotalCents,
        taxCents,
        deliveryFeeCents,
        totalCents,
        notes: clampStr(params.notes || '', SCHEMA_LIMITS.NOTES_MAX),
        fulfillmentAddress,
        courierService,
        createdAtMs: nowMs,
        updatedAtMs: nowMs,
      };

      const canWriteCloud =
        Boolean(user && user.emailVerified) &&
        (isStaff || params.channel !== 'Bar Tab');

      if (canWriteCloud && user) {
        try {
          const batch = writeBatch(db);
          batch.set(doc(db, 'orders', orderId), {
            id: newOrder.id,
            orderNumber: newOrder.orderNumber,
            channel: newOrder.channel,
            tableId: newOrder.tableId,
            tableLabel: newOrder.tableLabel,
            guestUid: user.uid,
            guestName: newOrder.guestName,
            status: 'Queued',
            paymentTiming: newOrder.paymentTiming,
            paymentStatus: newOrder.paymentStatus,
            paymentMethod: newOrder.paymentMethod,
            paymentRef: newOrder.paymentRef,
            summaryText: newOrder.summaryText,
            station: newOrder.station,
            itemCount: newOrder.itemCount,
            subtotalCents: newOrder.subtotalCents,
            taxCents: newOrder.taxCents,
            deliveryFeeCents: newOrder.deliveryFeeCents || 0,
            totalCents: newOrder.totalCents,
            notes: newOrder.notes,
            fulfillmentAddress: newOrder.fulfillmentAddress || '',
            courierService: newOrder.courierService || '',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });

          params.lines.forEach((line, idx) => {
            const lineId = sanitizeId(`line_${idx}_${Date.now()}`);
            batch.set(doc(db, 'orders', orderId, 'items', lineId), {
              id: lineId,
              menuItemId: sanitizeId(line.menuItemId),
              name: clampStr(line.name, SCHEMA_LIMITS.NAME_MAX),
              quantity: Math.max(1, Math.min(50, Math.round(line.quantity))),
              unitPriceCents: Math.max(0, Math.round(line.unitPriceCents)),
              station: line.station,
              guestUid: user.uid,
              createdAt: serverTimestamp(),
            });
          });

          if (isStaff && params.tableId) {
            batch.update(doc(db, 'diningTables', params.tableId), {
              status: 'Occupied',
              activeOrderId: orderId,
              updatedAt: serverTimestamp(),
            });
          }

          await batch.commit();
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `orders/${orderId}`);
        }
      } else {
        setOrders((prev) => [newOrder, ...prev]);
        if (params.tableId) {
          setTables((prev) =>
            prev.map((t) =>
              t.id === params.tableId
                ? { ...t, status: 'Occupied', activeOrderId: orderId, updatedAtMs: nowMs }
                : t
            )
          );
        }
      }

      return newOrder;
    },
    [user, isStaff]
  );

  const updateOrderStatus = useCallback(
    async (orderId: string, nextStatus: OrderStatus, tableId?: string) => {
      const target = orders.find((o) => o.id === orderId);
      const guestCancelAllowed =
        Boolean(user && user.emailVerified && !isStaff) &&
        target?.guestUid === user?.uid &&
        target?.status === 'Queued' &&
        nextStatus === 'Cancelled';

      if (user && (isStaff || guestCancelAllowed)) {
        try {
          const patch: Record<string, unknown> = {
            status: nextStatus,
            updatedAt: serverTimestamp(),
          };
          if (isStaff && nextStatus === 'Paid') {
            patch.paymentStatus = 'Paid';
            if (!target?.paymentRef) {
              patch.paymentRef = `POS-${String(10000 + (Date.now() % 89999))}`;
            }
          }
          await updateDoc(doc(db, 'orders', orderId), patch);
          if (isStaff && tableId && (nextStatus === 'Paid' || nextStatus === 'Cancelled')) {
            await updateDoc(doc(db, 'diningTables', tableId), {
              status: 'Available',
              activeOrderId: '',
              guestCount: 0,
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
        }
      } else {
        const refCode =
          nextStatus === 'Paid' && !target?.paymentRef
            ? `POS-${String(10000 + (Date.now() % 89999))}`
            : target?.paymentRef || '';
        setOrders((prev) =>
          prev.map((o) =>
            o.id === orderId
              ? {
                  ...o,
                  status: nextStatus,
                  paymentStatus: nextStatus === 'Paid' ? 'Paid' : o.paymentStatus,
                  paymentRef: nextStatus === 'Paid' ? refCode : o.paymentRef,
                  updatedAtMs: Date.now(),
                }
              : o
          )
        );
        if (tableId && (nextStatus === 'Paid' || nextStatus === 'Cancelled')) {
          setTables((prev) =>
            prev.map((t) =>
              t.id === tableId
                ? { ...t, status: 'Available', activeOrderId: '', guestCount: 0, updatedAtMs: Date.now() }
                : t
            )
          );
        }
      }
    },
    [user, isStaff, orders]
  );

  const recordOrderPayment = useCallback(
    async (params: {
      orderId: string;
      paymentTiming?: PaymentTiming;
      paymentMethod: PaymentMethod;
      paymentStatus: PaymentStatus;
      paymentRef?: string;
      tableId?: string;
      settleCheck?: boolean;
    }) => {
      const target = orders.find((o) => o.id === params.orderId);
      const nextTiming: PaymentTiming =
        params.paymentTiming || target?.paymentTiming || 'Post-Payment';
      const nextRef = clampStr(
        params.paymentRef ||
          target?.paymentRef ||
          (params.paymentStatus === 'Paid'
            ? `PAY-${String(10000 + (Date.now() % 89999))}`
            : params.paymentStatus === 'Refunded'
              ? `REF-${String(10000 + (Date.now() % 89999))}`
              : ''),
        64
      );
      const nextOrderStatus: OrderStatus | undefined = params.settleCheck
        ? 'Paid'
        : params.paymentStatus === 'Refunded' && target?.status === 'Paid'
          ? 'Cancelled'
          : undefined;

      if (user && isStaff) {
        try {
          const patch: Record<string, unknown> = {
            paymentTiming: nextTiming,
            paymentMethod: params.paymentMethod,
            paymentStatus: params.paymentStatus,
            paymentRef: nextRef,
            updatedAt: serverTimestamp(),
          };
          if (nextOrderStatus) {
            patch.status = nextOrderStatus;
          }
          await updateDoc(doc(db, 'orders', params.orderId), patch);
          if (params.tableId && (params.settleCheck || params.paymentStatus === 'Refunded')) {
            await updateDoc(doc(db, 'diningTables', params.tableId), {
              status: 'Available',
              activeOrderId: '',
              guestCount: 0,
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `orders/${params.orderId}`);
        }
      } else {
        setOrders((prev) =>
          prev.map((o) =>
            o.id === params.orderId
              ? {
                  ...o,
                  paymentTiming: nextTiming,
                  paymentMethod: params.paymentMethod,
                  paymentStatus: params.paymentStatus,
                  paymentRef: nextRef,
                  status: nextOrderStatus || o.status,
                  updatedAtMs: Date.now(),
                }
              : o
          )
        );
        if (params.tableId && (params.settleCheck || params.paymentStatus === 'Refunded')) {
          setTables((prev) =>
            prev.map((t) =>
              t.id === params.tableId
                ? { ...t, status: 'Available', activeOrderId: '', guestCount: 0, updatedAtMs: Date.now() }
                : t
            )
          );
        }
      }
    },
    [user, isStaff, orders]
  );

  const updateTable = useCallback(
    async (tableId: string, patch: Partial<Pick<DiningTable, 'status' | 'serverName' | 'guestCount' | 'activeOrderId'>>) => {
      if (user && isStaff) {
        try {
          await updateDoc(doc(db, 'diningTables', tableId), {
            ...patch,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `diningTables/${tableId}`);
        }
      } else {
        setTables((prev) =>
          prev.map((t) => (t.id === tableId ? { ...t, ...patch, updatedAtMs: Date.now() } : t))
        );
      }
    },
    [user, isStaff]
  );

  const createReservation = useCallback(
    async (params: {
      guestName: string;
      guestEmail: string;
      guestPhone: string;
      date: string;
      timeSlot: string;
      partySize: number;
      seatingZone: DiningZone;
      notes: string;
    }): Promise<Reservation> => {
      const id = sanitizeId(`res_${Date.now()}`);
      const nowMs = Date.now();
      const guestUid = user?.uid || 'guest_local';
      const safeDate = SCHEMA_LIMITS.DATE_PATTERN.test(params.date)
        ? params.date
        : new Date().toISOString().slice(0, 10);

      const newRes: Reservation = {
        id,
        guestUid,
        guestName: clampStr(params.guestName, SCHEMA_LIMITS.NAME_MAX),
        guestEmail: clampStr(params.guestEmail, SCHEMA_LIMITS.EMAIL_MAX),
        guestPhone: clampStr(params.guestPhone, SCHEMA_LIMITS.PHONE_MAX),
        date: safeDate,
        timeSlot: clampStr(params.timeSlot, 16),
        partySize: Math.max(1, Math.min(20, Math.round(params.partySize))),
        seatingZone: params.seatingZone,
        notes: clampStr(params.notes, SCHEMA_LIMITS.NOTES_MAX),
        status: 'Confirmed',
        assignedTableId: '',
        createdAtMs: nowMs,
        updatedAtMs: nowMs,
      };

      if (user && user.emailVerified) {
        try {
          await setDoc(doc(db, 'reservations', id), {
            id: newRes.id,
            guestUid: user.uid,
            guestName: newRes.guestName,
            guestEmail: newRes.guestEmail,
            guestPhone: newRes.guestPhone,
            date: newRes.date,
            timeSlot: newRes.timeSlot,
            partySize: newRes.partySize,
            seatingZone: newRes.seatingZone,
            notes: newRes.notes,
            status: 'Confirmed',
            assignedTableId: '',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `reservations/${id}`);
        }
      } else {
        setReservations((prev) => [newRes, ...prev]);
      }
      return newRes;
    },
    [user]
  );

  const updateReservationStatus = useCallback(
    async (reservationId: string, status: ReservationStatus, assignedTableId = '') => {
      if (user && isStaff) {
        try {
          await updateDoc(doc(db, 'reservations', reservationId), {
            status,
            assignedTableId: clampStr(assignedTableId, 64),
            updatedAt: serverTimestamp(),
          });
          if (status === 'Seated' && assignedTableId) {
            await updateDoc(doc(db, 'diningTables', assignedTableId), {
              status: 'Occupied',
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `reservations/${reservationId}`);
        }
      } else {
        setReservations((prev) =>
          prev.map((r) =>
            r.id === reservationId
              ? { ...r, status, assignedTableId: assignedTableId || r.assignedTableId, updatedAtMs: Date.now() }
              : r
          )
        );
        if (status === 'Seated' && assignedTableId) {
          setTables((prev) =>
            prev.map((t) =>
              t.id === assignedTableId ? { ...t, status: 'Occupied', updatedAtMs: Date.now() } : t
            )
          );
        }
      }
    },
    [user, isStaff]
  );

  const toggleMenuAvailability = useCallback(
    async (item: MenuItem) => {
      const nextAvail = !item.available;
      if (user && isStaff) {
        try {
          await updateDoc(doc(db, 'menuItems', item.id), {
            available: nextAvail,
            updatedBy: user.uid,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `menuItems/${item.id}`);
        }
      } else {
        setMenuItems((prev) =>
          prev.map((m) => (m.id === item.id ? { ...m, available: nextAvail, updatedAtMs: Date.now() } : m))
        );
      }
    },
    [user, isStaff]
  );

  const saveMenuItem = useCallback(
    async (draft: Omit<MenuItem, 'createdAtMs' | 'updatedAtMs' | 'updatedBy'>) => {
      const id = sanitizeId(draft.id || `menu_${Date.now()}`);
      const nowMs = Date.now();
      const payload: MenuItem = {
        ...draft,
        id,
        name: clampStr(draft.name, SCHEMA_LIMITS.NAME_MAX),
        description: clampStr(draft.description, SCHEMA_LIMITS.DESC_MAX),
        priceCents: Math.max(0, Math.min(SCHEMA_LIMITS.PRICE_CENTS_MAX, Math.round(draft.priceCents))),
        dietaryTags: draft.dietaryTags
          .map((t) => clampStr(t, SCHEMA_LIMITS.DIETARY_TAG_LEN_MAX))
          .filter(Boolean)
          .slice(0, SCHEMA_LIMITS.DIETARY_TAGS_MAX),
        imageUrl: clampStr(draft.imageUrl, SCHEMA_LIMITS.IMAGE_URL_MAX),
        updatedBy: user?.uid || 'local_manager',
        createdAtMs: nowMs,
        updatedAtMs: nowMs,
      };

      if (user && isStaff) {
        try {
          await setDoc(doc(db, 'menuItems', id), {
            id: payload.id,
            name: payload.name,
            category: payload.category,
            description: payload.description,
            priceCents: payload.priceCents,
            station: payload.station,
            dietaryTags: payload.dietaryTags,
            imageUrl: payload.imageUrl,
            available: payload.available,
            featured: payload.featured,
            updatedBy: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `menuItems/${id}`);
        }
      } else {
        setMenuItems((prev) => {
          const exists = prev.some((m) => m.id === id);
          return exists ? prev.map((m) => (m.id === id ? payload : m)) : [payload, ...prev];
        });
      }
    },
    [user, isStaff]
  );

  const deleteMenuItem = useCallback(
    async (itemId: string) => {
      if (user && isStaff) {
        try {
          await deleteDoc(doc(db, 'menuItems', itemId));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, `menuItems/${itemId}`);
        }
      } else {
        setMenuItems((prev) => prev.filter((m) => m.id !== itemId));
      }
    },
    [user, isStaff]
  );

  const adjustInventory = useCallback(
    async (item: InventoryItem, delta: number) => {
      const nextQty = Math.max(0, Number((item.quantityOnHand + delta).toFixed(2)));
      if (user && isStaff) {
        try {
          await updateDoc(doc(db, 'inventoryItems', item.id), {
            quantityOnHand: nextQty,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `inventoryItems/${item.id}`);
        }
      } else {
        setInventory((prev) =>
          prev.map((inv) =>
            inv.id === item.id ? { ...inv, quantityOnHand: nextQty, updatedAtMs: Date.now() } : inv
          )
        );
      }
    },
    [user, isStaff]
  );

  const addInventoryItem = useCallback(
    async (params: {
      name: string;
      category: InventoryCategory;
      unit: string;
      quantityOnHand: number;
      parLevel: number;
      unitCostCents: number;
      supplier: string;
    }) => {
      const id = sanitizeId(`inv_${Date.now()}`);
      const item: InventoryItem = {
        id,
        name: clampStr(params.name, SCHEMA_LIMITS.NAME_MAX),
        category: params.category,
        unit: clampStr(params.unit || 'units', 20),
        quantityOnHand: Math.max(0, Math.min(100000, Number(params.quantityOnHand) || 0)),
        parLevel: Math.max(0, Math.min(100000, Number(params.parLevel) || 0)),
        unitCostCents: Math.max(0, Math.min(1000000, Math.round(params.unitCostCents))),
        supplier: clampStr(params.supplier || 'Direct Supplier', SCHEMA_LIMITS.NAME_MAX),
        updatedAtMs: Date.now(),
      };
      if (user && isStaff) {
        try {
          await setDoc(doc(db, 'inventoryItems', id), {
            id: item.id,
            name: item.name,
            category: item.category,
            unit: item.unit,
            quantityOnHand: item.quantityOnHand,
            parLevel: item.parLevel,
            unitCostCents: item.unitCostCents,
            supplier: item.supplier,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `inventoryItems/${id}`);
        }
      } else {
        setInventory((prev) => [item, ...prev]);
      }
    },
    [user, isStaff]
  );

  const deleteInventoryItem = useCallback(
    async (itemId: string) => {
      if (user && isAdmin) {
        try {
          await deleteDoc(doc(db, 'inventoryItems', itemId));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, `inventoryItems/${itemId}`);
        }
      } else {
        setInventory((prev) => prev.filter((i) => i.id !== itemId));
      }
    },
    [user, isAdmin]
  );

  const saveCustomer = useCallback(
    async (params: {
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
    }) => {
      const id = sanitizeId(params.id || `cust_${Date.now()}`);
      const today = new Date().toISOString().slice(0, 10);
      const nowMs = Date.now();
      const customer: Customer = {
        id,
        name: clampStr(params.name, SCHEMA_LIMITS.NAME_MAX),
        email: clampStr(params.email, SCHEMA_LIMITS.EMAIL_MAX),
        phone: clampStr(params.phone, SCHEMA_LIMITS.PHONE_MAX),
        tier: params.tier,
        visitsCount: Math.max(0, Math.round(params.visitsCount ?? 1)),
        totalSpentCents: Math.max(0, Math.round(params.totalSpentCents ?? 0)),
        dietaryPreferences: clampStr(params.dietaryPreferences || 'None reported', 160),
        notes: clampStr(params.notes || '', SCHEMA_LIMITS.NOTES_MAX),
        lastVisitDate: SCHEMA_LIMITS.DATE_PATTERN.test(params.lastVisitDate || '')
          ? (params.lastVisitDate as string)
          : today,
        createdAtMs: nowMs,
        updatedAtMs: nowMs,
      };
      if (user && isStaff) {
        try {
          await setDoc(doc(db, 'customers', id), {
            id: customer.id,
            name: customer.name,
            email: customer.email,
            phone: customer.phone,
            tier: customer.tier,
            visitsCount: customer.visitsCount,
            totalSpentCents: customer.totalSpentCents,
            dietaryPreferences: customer.dietaryPreferences,
            notes: customer.notes,
            lastVisitDate: customer.lastVisitDate,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `customers/${id}`);
        }
      } else {
        setCustomers((prev) => {
          const exists = prev.some((c) => c.id === id);
          return exists ? prev.map((c) => (c.id === id ? customer : c)) : [customer, ...prev];
        });
      }
    },
    [user, isStaff]
  );

  const recordCustomerVisit = useCallback(
    async (customer: Customer, spendCents: number) => {
      const nextVisits = customer.visitsCount + 1;
      const nextSpend = customer.totalSpentCents + Math.max(0, Math.round(spendCents));
      const today = new Date().toISOString().slice(0, 10);
      if (user && isStaff) {
        try {
          await updateDoc(doc(db, 'customers', customer.id), {
            visitsCount: nextVisits,
            totalSpentCents: nextSpend,
            lastVisitDate: today,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `customers/${customer.id}`);
        }
      } else {
        setCustomers((prev) =>
          prev.map((c) =>
            c.id === customer.id
              ? {
                  ...c,
                  visitsCount: nextVisits,
                  totalSpentCents: nextSpend,
                  lastVisitDate: today,
                  updatedAtMs: Date.now(),
                }
              : c
          )
        );
      }
    },
    [user, isStaff]
  );

  const deleteCustomer = useCallback(
    async (customerId: string) => {
      if (user && isAdmin) {
        try {
          await deleteDoc(doc(db, 'customers', customerId));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, `customers/${customerId}`);
        }
      } else {
        setCustomers((prev) => prev.filter((c) => c.id !== customerId));
      }
    },
    [user, isAdmin]
  );

  const addExpense = useCallback(
    async (params: {
      title: string;
      category: ExpenseCategory;
      vendor: string;
      amountCents: number;
      date: string;
      notes: string;
    }) => {
      const id = sanitizeId(`exp_${Date.now()}`);
      const nowMs = Date.now();
      const safeDate = SCHEMA_LIMITS.DATE_PATTERN.test(params.date)
        ? params.date
        : new Date().toISOString().slice(0, 10);
      const expense: Expense = {
        id,
        title: clampStr(params.title, 100),
        category: params.category,
        vendor: clampStr(params.vendor || 'General Vendor', SCHEMA_LIMITS.NAME_MAX),
        amountCents: Math.max(0, Math.round(params.amountCents)),
        date: safeDate,
        notes: clampStr(params.notes || '', SCHEMA_LIMITS.NOTES_MAX),
        recordedBy: user?.uid || 'local_manager',
        createdAtMs: nowMs,
        updatedAtMs: nowMs,
      };
      if (user && isStaff) {
        try {
          await setDoc(doc(db, 'expenses', id), {
            id: expense.id,
            title: expense.title,
            category: expense.category,
            vendor: expense.vendor,
            amountCents: expense.amountCents,
            date: expense.date,
            notes: expense.notes,
            recordedBy: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `expenses/${id}`);
        }
      } else {
        setExpenses((prev) => [expense, ...prev]);
      }
    },
    [user, isStaff]
  );

  const deleteExpense = useCallback(
    async (expenseId: string) => {
      if (user && isAdmin) {
        try {
          await deleteDoc(doc(db, 'expenses', expenseId));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, `expenses/${expenseId}`);
        }
      } else {
        setExpenses((prev) => prev.filter((e) => e.id !== expenseId));
      }
    },
    [user, isAdmin]
  );

  const toggleStaffShift = useCallback(
    async (member: StaffMember) => {
      const nextShift = !member.onShift;
      if (user && (isAdmin || user.uid === member.uid)) {
        try {
          await updateDoc(doc(db, 'staffDirectory', member.uid), {
            onShift: nextShift,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `staffDirectory/${member.uid}`);
        }
      } else {
        setStaff((prev) =>
          prev.map((s) => (s.uid === member.uid ? { ...s, onShift: nextShift, updatedAtMs: Date.now() } : s))
        );
      }
    },
    [user, isAdmin]
  );

  const addStaffMember = useCallback(
    async (params: { name: string; email: string; role: StaffRole; station: string; hourlyRateCents: number }) => {
      const uid = sanitizeId(`staff_${Date.now()}`);
      const nowMs = Date.now();
      const member: StaffMember = {
        uid,
        name: clampStr(params.name, SCHEMA_LIMITS.NAME_MAX),
        email: clampStr(params.email, SCHEMA_LIMITS.EMAIL_MAX),
        role: params.role,
        onShift: false,
        station: clampStr(params.station, 40),
        hourlyRateCents: Math.max(0, Math.min(50000, Math.round(params.hourlyRateCents))),
        active: true,
        createdAtMs: nowMs,
        updatedAtMs: nowMs,
      };
      if (user && isAdmin) {
        try {
          await setDoc(doc(db, 'staffDirectory', uid), {
            ...member,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `staffDirectory/${uid}`);
        }
      } else {
        setStaff((prev) => [member, ...prev]);
      }
    },
    [user, isAdmin]
  );

  const metrics = useMemo(() => {
    const activeOrders = orders.filter((o) => o.status !== 'Paid' && o.status !== 'Cancelled');
    const paidRevenueCents = orders
      .filter((o) => o.status === 'Paid' || o.status === 'Served')
      .reduce((acc, o) => acc + o.totalCents, 0);
    const collectedPaymentsCents = orders
      .filter((o) => o.paymentStatus === 'Paid' && o.status !== 'Cancelled')
      .reduce((acc, o) => acc + o.totalCents, 0);
    const pendingPaymentsCents = orders
      .filter((o) => o.paymentStatus === 'Pending' && o.status !== 'Cancelled')
      .reduce((acc, o) => acc + o.totalCents, 0);
    const prepaidVolumeCents = orders
      .filter((o) => o.paymentTiming === 'Pre-Payment' && o.status !== 'Cancelled' && o.paymentStatus !== 'Refunded')
      .reduce((acc, o) => acc + o.totalCents, 0);
    const postpaidVolumeCents = orders
      .filter((o) => o.paymentTiming === 'Post-Payment' && o.status !== 'Cancelled' && o.paymentStatus !== 'Refunded')
      .reduce((acc, o) => acc + o.totalCents, 0);
    const prepaidCount = orders.filter(
      (o) => o.paymentTiming === 'Pre-Payment' && o.status !== 'Cancelled'
    ).length;
    const postpaidPendingCount = orders.filter(
      (o) => o.paymentTiming === 'Post-Payment' && o.paymentStatus === 'Pending' && o.status !== 'Cancelled'
    ).length;
    const refundedPaymentsCents = orders
      .filter((o) => o.paymentStatus === 'Refunded')
      .reduce((acc, o) => acc + o.totalCents, 0);
    const onlineOrderCount = orders.filter(
      (o) =>
        o.channel === 'Take Away' ||
        o.channel === 'Delivery' ||
        o.channel === 'Courier' ||
        o.channel === 'Online Order' ||
        o.channel === 'Pickup'
    ).length;
    const openVolumeCents = activeOrders.reduce((acc, o) => acc + o.totalCents, 0);
    const occupiedTables = tables.filter((t) => t.status === 'Occupied' || t.status === 'Check Requested').length;
    const lowStockCount = inventory.filter((i) => i.quantityOnHand < i.parLevel).length;
    const inventoryValuationCents = inventory.reduce(
      (acc, i) => acc + Math.round(i.quantityOnHand * i.unitCostCents),
      0
    );
    const coversTonight = reservations
      .filter((r) => r.status !== 'Cancelled')
      .reduce((acc, r) => acc + r.partySize, 0);
    const totalExpensesCents = expenses.reduce((acc, e) => acc + e.amountCents, 0);
    const vipCount = customers.filter((c) => c.tier !== 'Regular').length;
    return {
      activeOrderCount: activeOrders.length,
      paidRevenueCents,
      collectedPaymentsCents,
      pendingPaymentsCents,
      prepaidVolumeCents,
      postpaidVolumeCents,
      prepaidCount,
      postpaidPendingCount,
      refundedPaymentsCents,
      onlineOrderCount,
      openVolumeCents,
      occupiedTables,
      totalTables: tables.length,
      lowStockCount,
      inventoryValuationCents,
      coversTonight,
      totalExpensesCents,
      netOperatingCents: collectedPaymentsCents + pendingPaymentsCents - totalExpensesCents,
      customerCount: customers.length,
      vipCount,
    };
  }, [orders, tables, inventory, reservations, expenses, customers]);

  return {
    user,
    authReady,
    isAdmin,
    isStaff,
    firestoreConnected,
    cloudSyncedMenu,
    seeding,
    signIn: signInWithGoogle,
    signOut: signOutAccount,
    seedLiveDatabase,
    menuItems,
    tables,
    orders,
    reservations,
    inventory,
    staff,
    customers,
    expenses,
    metrics,
    createOrder,
    updateOrderStatus,
    recordOrderPayment,
    updateTable,
    createReservation,
    updateReservationStatus,
    toggleMenuAvailability,
    saveMenuItem,
    deleteMenuItem,
    adjustInventory,
    addInventoryItem,
    deleteInventoryItem,
    saveCustomer,
    recordCustomerVisit,
    deleteCustomer,
    addExpense,
    deleteExpense,
    toggleStaffShift,
    addStaffMember,
  };
}
