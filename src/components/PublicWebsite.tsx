import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Bike,
  Calendar,
  Check,
  Coffee,
  CreditCard,
  CupSoda,
  Download,
  Laptop,
  Minus,
  Plus,
  ShoppingBag,
  Truck,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import {
  BEVERAGE_IMAGE_URL,
  HERO_IMAGE_URL,
  HOT_DRINK_IMAGE_URL,
  WINDOWS_POS_IMAGE_URL,
} from '../data/seedData';
import { downloadWindowsLauncher } from '../hooks/usePWAInstall';
import {
  COURIER_PARTNERS,
  COURIER_PARTNER_LABELS,
  Language,
  localizeDietaryTag,
  localizeMenuItem,
  MENU_CATEGORY_LABELS,
  ORDER_CHANNEL_LABELS,
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  PAYMENT_TIMING_LABELS,
  STATION_LABELS,
  TEXT,
  ZONE_LABELS,
} from '../i18n/translations';
import {
  AppSurface,
  DiningTable,
  DiningZone,
  formatCurrency,
  MenuCategory,
  MenuItem,
  OrderChannel,
  OrderLineDraft,
  PaymentMethod,
  PaymentStatus,
  PaymentTiming,
  Reservation,
  RestaurantOrder,
} from '../types';
import { HospitalityGames } from './HospitalityGames';

type PublicOrderChannel = 'Dine-In' | 'Take Away' | 'Delivery' | 'Courier';

interface PublicWebsiteProps {
  language: Language;
  onChangeLanguage: (lang: Language) => void;
  menuItems: MenuItem[];
  tables: DiningTable[];
  reservations: Reservation[];
  orders: RestaurantOrder[];
  userEmail: string | null;
  isInstallable: boolean;
  isInstalled: boolean;
  onInstallPWA: () => Promise<boolean>;
  onSignIn: () => Promise<unknown>;
  onSwitchSurface: (surface: AppSurface) => void;
  onCreateReservation: (params: {
    guestName: string;
    guestEmail: string;
    guestPhone: string;
    date: string;
    timeSlot: string;
    partySize: number;
    seatingZone: DiningZone;
    notes: string;
  }) => Promise<Reservation>;
  onCreateOnlineOrder: (params: {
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
  }) => Promise<RestaurantOrder>;
  onCancelOrder: (orderId: string) => Promise<void>;
}

const CATEGORIES: Array<'All' | MenuCategory> = [
  'All',
  'Starters',
  'Wood-Fired',
  'Beverages',
  'Hot Drinks',
  'Cellar & Bar',
  'Desserts',
];
const TIME_SLOTS = ['17:30', '18:00', '18:30', '19:00', '19:30', '20:00', '20:30', '21:00'];
const ZONES: DiningZone[] = ['Main Dining', 'Hearth Counter', 'Patio', 'Private Room'];

export const PublicWebsite: React.FC<PublicWebsiteProps> = ({
  language,
  onChangeLanguage,
  menuItems,
  tables,
  reservations,
  orders,
  userEmail,
  isInstallable,
  isInstalled,
  onInstallPWA,
  onSignIn,
  onSwitchSurface,
  onCreateReservation,
  onCreateOnlineOrder,
  onCancelOrder,
}) => {
  const t = TEXT[language];
  const [activeCategory, setActiveCategory] = useState<'All' | MenuCategory>('All');
  const [cart, setCart] = useState<OrderLineDraft[]>([]);
  const [bagOpen, setBagOpen] = useState(false);
  const [bagTab, setBagTab] = useState<'cart' | 'orders'>('cart');
  const [orderChannel, setOrderChannel] = useState<PublicOrderChannel>('Take Away');
  const [selectedTableId, setSelectedTableId] = useState<string>(tables[0]?.id || 'tbl_1');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [courierPartner, setCourierPartner] = useState<string>(COURIER_PARTNERS[0]);
  const [paymentTiming, setPaymentTiming] = useState<PaymentTiming>('Pre-Payment');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Card Online');
  const [guestOrderName, setGuestOrderName] = useState('');
  const [guestOrderPhone, setGuestOrderPhone] = useState('');
  const [orderNotes, setOrderNotes] = useState('');
  const [orderConfirmation, setOrderConfirmation] = useState<RestaurantOrder | null>(null);
  const [submittingOrder, setSubmittingOrder] = useState(false);

  // Reservation Form State
  const todayIso = new Date().toISOString().slice(0, 10);
  const [resName, setResName] = useState('');
  const [resEmail, setResEmail] = useState('');
  const [resPhone, setResPhone] = useState('');
  const [resDate, setResDate] = useState(todayIso);
  const [resTime, setResTime] = useState('19:00');
  const [resParty, setResParty] = useState(2);
  const [resZone, setResZone] = useState<DiningZone>('Main Dining');
  const [resNotes, setResNotes] = useState('');
  const [resError, setResError] = useState('');
  const [resConfirmation, setResConfirmation] = useState<Reservation | null>(null);
  const [submittingRes, setSubmittingRes] = useState(false);
  const [showWinGuide, setShowWinGuide] = useState(false);

  const prepayMethods: Array<{ id: PaymentMethod; label: string; hint: string }> = [
    { id: 'Card Online', label: PAYMENT_METHOD_LABELS['Card Online'][language], hint: t.chargeNow },
    { id: 'Apple Pay', label: PAYMENT_METHOD_LABELS['Apple Pay'][language], hint: t.expressPrepay },
  ];
  const postpayMethods: Array<{ id: PaymentMethod; label: string; hint: string }> = [
    { id: 'Pay at Counter', label: PAYMENT_METHOD_LABELS['Pay at Counter'][language], hint: t.onPickup },
    { id: 'Card Terminal', label: PAYMENT_METHOD_LABELS['Card Terminal'][language], hint: t.tapArrival },
    { id: 'Cash', label: PAYMENT_METHOD_LABELS['Cash'][language], hint: t.duePickup },
  ];

  const visibleMenu = useMemo(() => {
    const available = menuItems.filter((m) => m.available);
    if (activeCategory === 'All') return available;
    return available.filter((m) => m.category === activeCategory);
  }, [menuItems, activeCategory]);

  const beverageItems = useMemo(
    () => menuItems.filter((m) => m.available && m.category === 'Beverages'),
    [menuItems]
  );

  const hotDrinkItems = useMemo(
    () => menuItems.filter((m) => m.available && m.category === 'Hot Drinks'),
    [menuItems]
  );

  const customerOnlineOrders = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.channel === 'Take Away' ||
          o.channel === 'Delivery' ||
          o.channel === 'Courier' ||
          o.channel === 'Online Order' ||
          o.channel === 'Pickup' ||
          o.channel === 'Dine-In'
      ),
    [orders]
  );

  const menuById = useMemo(() => {
    const map = new Map<string, MenuItem>();
    for (const item of menuItems) map.set(item.id, item);
    return map;
  }, [menuItems]);

  const cartCount = useMemo(() => cart.reduce((acc, l) => acc + l.quantity, 0), [cart]);
  const cartSubtotalCents = useMemo(
    () => cart.reduce((acc, l) => acc + l.unitPriceCents * l.quantity, 0),
    [cart]
  );
  const cartTaxCents = Math.round(cartSubtotalCents * 0.09);
  const cartFeeCents =
    orderChannel === 'Delivery' ? 500 : orderChannel === 'Courier' ? 800 : 0;

  const addToCart = (item: MenuItem) => {
    setCart((prev) => {
      const existing = prev.find((l) => l.menuItemId === item.id);
      if (existing) {
        return prev.map((l) =>
          l.menuItemId === item.id ? { ...l, quantity: Math.min(20, l.quantity + 1) } : l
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
    setOrderConfirmation(null);
    setBagTab('cart');
  };

  const updateCartQty = (menuItemId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((l) => (l.menuItemId === menuItemId ? { ...l, quantity: l.quantity + delta } : l))
        .filter((l) => l.quantity > 0)
    );
  };

  const handleSelectTiming = (nextTiming: PaymentTiming) => {
    setPaymentTiming(nextTiming);
    setPaymentMethod(nextTiming === 'Pre-Payment' ? 'Card Online' : 'Pay at Counter');
  };

  const openOrderWithChannel = (ch: PublicOrderChannel) => {
    setOrderChannel(ch);
    setOrderConfirmation(null);
    setBagTab('cart');
    setBagOpen(true);
  };

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) return;
    if ((orderChannel === 'Delivery' || orderChannel === 'Courier') && !deliveryAddress.trim()) {
      return;
    }
    setSubmittingOrder(true);
    try {
      const chosenTable = tables.find((tbl) => tbl.id === selectedTableId) || tables[0];
      const combinedNotes = [
        guestOrderPhone.trim() ? `Phone: ${guestOrderPhone.trim()}` : '',
        orderNotes.trim(),
      ]
        .filter(Boolean)
        .join(' · ');

      const tableId = orderChannel === 'Dine-In' && chosenTable ? chosenTable.id : '';
      const tableLabel =
        orderChannel === 'Dine-In' && chosenTable
          ? chosenTable.label
          : orderChannel === 'Take Away'
            ? 'Take Away Counter'
            : orderChannel === 'Delivery'
              ? 'Local Delivery'
              : 'Courier Dispatch';

      const created = await onCreateOnlineOrder({
        channel: orderChannel,
        tableId,
        tableLabel,
        guestName: guestOrderName.trim() || userEmail || 'Guest Order',
        lines: cart,
        notes: combinedNotes,
        fulfillmentAddress:
          orderChannel === 'Delivery' || orderChannel === 'Courier' ? deliveryAddress.trim() : '',
        courierService:
          orderChannel === 'Courier'
            ? courierPartner
            : orderChannel === 'Delivery'
              ? 'Vespera House Driver'
              : '',
        deliveryFeeCents: cartFeeCents,
        paymentTiming,
        paymentMethod,
        paymentStatus: paymentTiming === 'Pre-Payment' ? 'Paid' : 'Pending',
      });
      setOrderConfirmation(created);
      setCart([]);
      setOrderNotes('');
      setGuestOrderPhone('');
      setDeliveryAddress('');
    } finally {
      setSubmittingOrder(false);
    }
  };

  const handleReservationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setResError('');
    if (!resName.trim()) {
      setResError(t.errName);
      return;
    }
    if (!resEmail.trim() || !resEmail.includes('@')) {
      setResError(t.errEmail);
      return;
    }
    if (!resPhone.trim()) {
      setResError(t.errPhone);
      return;
    }

    setSubmittingRes(true);
    try {
      const confirmed = await onCreateReservation({
        guestName: resName.trim(),
        guestEmail: resEmail.trim(),
        guestPhone: resPhone.trim(),
        date: resDate,
        timeSlot: resTime,
        partySize: resParty,
        seatingZone: resZone,
        notes: resNotes.trim(),
      });
      setResConfirmation(confirmed);
      setResNotes('');
    } finally {
      setSubmittingRes(false);
    }
  };

  const handleWindowsInstall = async () => {
    if (isInstallable) {
      await onInstallPWA();
    } else {
      setShowWinGuide((v) => !v);
    }
  };

  const LanguageSwitch = (
    <div
      className="inline-flex items-center gap-1 p-0.5 bg-stone-100 border border-stone-200 rounded-lg text-[11px] font-medium shrink-0"
      role="group"
      aria-label="Language switcher"
    >
      <button
        type="button"
        onClick={() => onChangeLanguage('en')}
        className={`px-2 py-1 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
          language === 'en' ? 'bg-white text-[#141413] shadow-sm' : 'text-stone-600 hover:text-[#141413]'
        }`}
      >
        {t.langEnglish}
      </button>
      <button
        type="button"
        onClick={() => onChangeLanguage('am')}
        className={`px-2 py-1 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
          language === 'am' ? 'bg-white text-[#141413] shadow-sm' : 'text-stone-600 hover:text-[#141413]'
        }`}
      >
        {t.langAmharic}
      </button>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F7F7F5] text-[#141413]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-[#F7F7F5]/95 backdrop-blur-sm border-b border-stone-200">
        <div className="max-w-[1280px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <a
            href="#top"
            className="font-display text-2xl font-semibold tracking-tight text-[#141413] whitespace-nowrap shrink-0"
          >
            {t.brand}
          </a>

          {/* Zone 2: 5 Concise Nav Links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-stone-600">
            <a
              href="#menu"
              className="hover:text-[#141413] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              {t.navMenu}
            </a>
            <a
              href="#drinks"
              className="hover:text-[#141413] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              {t.navDrinks}
            </a>
            <a
              href="#experience"
              className="hover:text-[#141413] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              {t.navExperience}
            </a>
            <a
              href="#games"
              className="hover:text-[#141413] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              {t.navGames}
            </a>
            <button
              type="button"
              onClick={() => onSwitchSurface('management')}
              className="hover:text-[#141413] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.navManagement}
            </button>
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="flex items-center gap-3 shrink-0">
            <a
              href="#reservations"
              className="px-4 py-2 bg-[#141413] text-white text-xs font-medium rounded-lg hover:bg-stone-800 transition-colors whitespace-nowrap shrink-0"
            >
              {t.bookTable}
            </a>
          </div>
        </div>
      </header>

      {/* Hero Split */}
      <main id="top">
        <section className="max-w-[1280px] mx-auto px-6 pt-10 pb-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            <div className="lg:col-span-5 flex flex-col justify-between bg-white border border-stone-200 rounded-xl p-8 lg:p-10">
              <div>
                <div className="flex items-center justify-between gap-3 mb-4">
                  <p className="text-xs font-medium text-stone-500">{t.heroSubtitle}</p>
                  {LanguageSwitch}
                </div>
                <h1 className="font-display text-[clamp(2.4rem,4vw,3.75rem)] leading-[1.08] font-semibold tracking-tight text-[#141413] text-balance mb-5">
                  {t.heroTitle}
                </h1>
                <p className="text-[15px] leading-relaxed text-stone-600 max-w-md mb-8">
                  {t.heroDesc}
                </p>
              </div>

              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-3">
                  <a
                    href="#reservations"
                    className="inline-flex items-center gap-2 px-5 py-3 bg-[#B45309] text-white text-sm font-medium rounded-lg hover:bg-[#92400E] transition-colors whitespace-nowrap shrink-0"
                  >
                    {t.reserveBtn}
                    <ArrowRight className="w-4 h-4" />
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      setBagTab('cart');
                      setBagOpen(true);
                    }}
                    className="inline-flex items-center gap-2 px-4 py-3 bg-stone-100 text-[#141413] text-sm font-medium rounded-lg hover:bg-stone-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    {t.orderOnlineBtn} ({cartCount})
                  </button>
                </div>

                <div className="pt-4 border-t border-stone-100 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-stone-500">
                  <button
                    type="button"
                    onClick={() => onSwitchSurface('windows')}
                    className="inline-flex items-center gap-1.5 font-medium text-[#141413] hover:text-[#B45309] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Laptop className="w-3.5 h-3.5" />
                    {t.launchWinPos}
                  </button>
                  <span aria-hidden="true">·</span>
                  {userEmail ? (
                    <span className="truncate max-w-[210px]">
                      {t.signedInAs} {userEmail}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onSignIn()}
                      className="font-medium text-stone-700 hover:text-[#141413] underline underline-offset-2 cursor-pointer"
                    >
                      {t.signInGoogle}
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 relative rounded-xl overflow-hidden border border-stone-200 bg-stone-900 min-h-[360px] lg:min-h-[480px]">
              <img
                src={HERO_IMAGE_URL}
                alt="Vespera open wood-fired hearth dining room at dusk"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent pointer-events-none" />
              <div className="absolute bottom-6 left-6 right-6 flex flex-wrap items-end justify-between gap-4 text-white">
                <div>
                  <p className="text-xs text-stone-200 mb-1">{t.heroBadgeKicker}</p>
                  <p className="font-display text-2xl font-medium">{t.heroBadgeTitle}</p>
                </div>
                <p className="font-mono-tabular text-xs text-stone-200">{t.heroBadgeLoc}</p>
              </div>
            </div>
          </div>

          {/* Full-width 4-Column Service Strip below Hero */}
          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 bg-white border border-stone-200 rounded-xl p-6">
            <div>
              <p className="text-xs text-stone-500 mb-1">{t.stripDinner}</p>
              <p className="text-sm font-semibold text-[#141413] tabular-nums">{t.stripDinnerVal}</p>
            </div>
            <div>
              <p className="text-xs text-stone-500 mb-1">{t.stripZones}</p>
              <p className="text-sm font-semibold text-[#141413]">{t.stripZonesVal}</p>
            </div>
            <div>
              <p className="text-xs text-stone-500 mb-1">{t.stripPickup}</p>
              <p className="text-sm font-semibold text-[#141413] tabular-nums">{t.stripPickupVal}</p>
            </div>
            <div>
              <p className="text-xs text-stone-500 mb-1">{t.stripOps}</p>
              <p className="text-sm font-semibold text-[#141413]">{t.stripOpsVal}</p>
            </div>
          </div>
        </section>

        {/* Seasonal Menu & Online Ordering Grid */}
        <section id="menu" className="max-w-[1280px] mx-auto px-6 py-14 border-t border-stone-200">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
            <div>
              <p className="text-xs font-medium text-stone-500 mb-2">{t.sec1Kicker}</p>
              <h2 className="font-display text-3xl md:text-4xl font-semibold text-[#141413] text-balance">
                {t.sec1Title}
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex flex-wrap items-center gap-1 p-1 bg-stone-200/70 rounded-lg">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setActiveCategory(cat)}
                    className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      activeCategory === cat
                        ? 'bg-white text-[#141413] shadow-sm'
                        : 'text-stone-600 hover:text-[#141413]'
                    }`}
                  >
                    {MENU_CATEGORY_LABELS[cat][language]}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => {
                  setBagTab('cart');
                  setBagOpen(true);
                }}
                className="inline-flex items-center gap-2 px-4 py-2 bg-[#141413] text-white text-xs font-medium rounded-lg hover:bg-stone-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                {t.orderBag} · {cartCount}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {visibleMenu.map((item) => {
              const inBag = cart.find((l) => l.menuItemId === item.id);
              const loc = localizeMenuItem(item, language);
              return (
                <article
                  key={item.id}
                  className="bg-white border border-stone-200 rounded-xl overflow-hidden flex flex-col justify-between transition-transform duration-150 hover:-translate-y-0.5"
                >
                  <div>
                    {item.imageUrl ? (
                      <div className="aspect-[4/3] bg-stone-100 overflow-hidden">
                        <img
                          src={item.imageUrl}
                          alt={loc.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    ) : (
                      <div className="aspect-[4/3] bg-gradient-to-br from-stone-100 via-stone-50 to-stone-200/70 p-6 flex flex-col justify-between border-b border-stone-100">
                        <div className="flex items-center justify-between text-xs text-stone-500">
                          <span>{STATION_LABELS[item.station][language]}</span>
                          <UtensilsCrossed className="w-4 h-4 text-stone-400" />
                        </div>
                        <p className="font-display text-2xl font-semibold text-[#141413] leading-snug">
                          {loc.name}
                        </p>
                      </div>
                    )}

                    <div className="p-6">
                      <div className="flex items-center gap-2 text-xs text-stone-500 mb-2">
                        <span>{MENU_CATEGORY_LABELS[item.category][language]}</span>
                        {item.dietaryTags.length > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>
                              {item.dietaryTags.map((tag) => localizeDietaryTag(tag, language)).join(' / ')}
                            </span>
                          </>
                        )}
                      </div>
                      <div className="flex items-baseline justify-between gap-4 mb-2">
                        <h3 className="text-base font-semibold text-[#141413]">{loc.name}</h3>
                        <span className="font-mono-tabular text-sm font-semibold text-[#141413] shrink-0">
                          {formatCurrency(item.priceCents)}
                        </span>
                      </div>
                      <p className="text-sm text-stone-600 leading-relaxed">{loc.description}</p>
                    </div>
                  </div>

                  <div className="px-6 pb-6 pt-2 flex items-center justify-between">
                    <span className="text-xs text-stone-500">
                      {STATION_LABELS[item.station][language]} {language === 'en' ? t.stationSuffix : ''}
                    </span>
                    <button
                      type="button"
                      onClick={() => addToCart(item)}
                      className="px-4 py-2 bg-stone-100 hover:bg-[#141413] hover:text-white text-[#141413] text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {inBag ? `${t.addAnother} (${inBag.quantity})` : t.addToOrder}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Dedicated Beverages & Hot Drinks Sections */}
        <section id="drinks" className="max-w-[1280px] mx-auto px-6 py-14 border-t border-stone-200">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-xs font-medium text-stone-500 mb-2">{t.sec2Kicker}</p>
              <h2 className="font-display text-3xl md:text-4xl font-semibold text-[#141413] text-balance">
                {t.sec2Title}
              </h2>
            </div>
            <p className="text-sm text-stone-600 max-w-md">{t.sec2Desc}</p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
            {/* Beverages Column */}
            <div className="bg-white border border-stone-200 rounded-xl overflow-hidden">
              <div className="aspect-[16/9] bg-stone-100 overflow-hidden relative">
                <img
                  src={BEVERAGE_IMAGE_URL}
                  alt={t.beveragesHeading}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent pointer-events-none" />
                <div className="absolute bottom-4 left-5 right-5 flex items-center justify-between text-white">
                  <div className="flex items-center gap-2">
                    <CupSoda className="w-4 h-4 text-amber-300" />
                    <span className="font-display text-2xl font-medium">{t.beveragesHeading}</span>
                  </div>
                  <span className="text-xs text-stone-200">{t.beveragesSub}</span>
                </div>
              </div>

              <div className="divide-y divide-stone-100">
                {beverageItems.map((item) => {
                  const inBag = cart.find((l) => l.menuItemId === item.id);
                  const loc = localizeMenuItem(item, language);
                  return (
                    <div key={item.id} className="p-5 flex items-start justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-semibold text-[#141413]">{loc.name}</h3>
                          {item.dietaryTags.length > 0 && (
                            <span className="text-[11px] text-stone-500">
                              · {item.dietaryTags.map((tag) => localizeDietaryTag(tag, language)).join(' / ')}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-stone-600 leading-relaxed">{loc.description}</p>
                      </div>
                      <div className="flex flex-col items-end gap-2 shrink-0">
                        <span className="font-mono-tabular text-sm font-semibold text-[#141413]">
                          {formatCurrency(item.priceCents)}
                        </span>
                        <button
                          type="button"
                          onClick={() => addToCart(item)}
                          className="px-3 py-1.5 bg-stone-100 hover:bg-[#141413] hover:text-white text-[#141413] text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                        >
                          {inBag ? `${t.inBag} (${inBag.quantity})` : t.quickOrder}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Hot Drinks Column */}
            <div className="bg-white border border-stone-200 rounded-xl overflow-hidden">
              <div className="aspect-[16/9] bg-stone-100 overflow-hidden relative">
                <img
                  src={HOT_DRINK_IMAGE_URL}
                  alt={t.hotDrinksHeading}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent pointer-events-none" />
                <div className="absolute bottom-4 left-5 right-5 flex items-center justify-between text-white">
                  <div className="flex items-center gap-2">
                    <Coffee className="w-4 h-4 text-amber-300" />
                    <span className="font-display text-2xl font-medium">{t.hotDrinksHeading}</span>
                  </div>
                  <span className="text-xs text-stone-200">{t.hotDrinksSub}</span>
                </div>
              </div>

              <div className="divide-y divide-stone-100">
                {hotDrinkItems.map((item) => {
                  const inBag = cart.find((l) => l.menuItemId === item.id);
                  const loc = localizeMenuItem(item, language);
                  return (
                    <div key={item.id} className="p-5 flex items-start justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-semibold text-[#141413]">{loc.name}</h3>
                          {item.dietaryTags.length > 0 && (
                            <span className="text-[11px] text-stone-500">
                              · {item.dietaryTags.map((tag) => localizeDietaryTag(tag, language)).join(' / ')}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-stone-600 leading-relaxed">{loc.description}</p>
                      </div>
                      <div className="flex flex-col items-end gap-2 shrink-0">
                        <span className="font-mono-tabular text-sm font-semibold text-[#141413]">
                          {formatCurrency(item.priceCents)}
                        </span>
                        <button
                          type="button"
                          onClick={() => addToCart(item)}
                          className="px-3 py-1.5 bg-stone-100 hover:bg-[#141413] hover:text-white text-[#141413] text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                        >
                          {inBag ? `${t.inBag} (${inBag.quantity})` : t.quickOrder}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* 03. Culinary Craft, Fulfillment Channels & Testimonials */}
        <section id="experience" className="max-w-[1280px] mx-auto px-6 py-14 border-t border-stone-200">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-xs font-medium text-stone-500 mb-2">{t.secExpKicker}</p>
              <h2 className="font-display text-3xl md:text-4xl font-semibold text-[#141413] text-balance">
                {t.secExpTitle}
              </h2>
            </div>
            <p className="text-sm text-stone-600 max-w-md">{t.secExpDesc}</p>
          </div>

          {/* 4-Channel Fulfillment Interactive Selector Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
            {(
              [
                {
                  ch: 'Dine-In' as PublicOrderChannel,
                  icon: UtensilsCrossed,
                  hint: t.onTableHint,
                },
                {
                  ch: 'Take Away' as PublicOrderChannel,
                  icon: ShoppingBag,
                  hint: t.takeAwayHint,
                },
                {
                  ch: 'Delivery' as PublicOrderChannel,
                  icon: Truck,
                  hint: t.deliveryHint,
                },
                {
                  ch: 'Courier' as PublicOrderChannel,
                  icon: Bike,
                  hint: t.courierHint,
                },
              ]
            ).map((opt) => {
              const Icon = opt.icon;
              return (
                <button
                  key={opt.ch}
                  type="button"
                  onClick={() => openOrderWithChannel(opt.ch)}
                  className="text-left bg-white border border-stone-200 hover:border-[#141413] rounded-xl p-5 flex flex-col justify-between gap-4 transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between">
                    <Icon className="w-4 h-4 text-[#B45309]" />
                    <ArrowRight className="w-3.5 h-3.5 text-stone-400" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-[#141413] mb-1">
                      {ORDER_CHANNEL_LABELS[opt.ch][language]}
                    </h3>
                    <p className="text-xs text-stone-500">{opt.hint}</p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Asymmetric Proof & Guest Reviews Bento */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-5 bg-white border border-stone-200 rounded-xl p-6 grid grid-cols-2 gap-6">
              <div>
                <p className="font-mono-tabular text-2xl font-semibold text-[#141413]">{t.craftMetric1Val}</p>
                <p className="text-xs text-stone-500 mt-1">{t.craftMetric1Label}</p>
              </div>
              <div>
                <p className="font-mono-tabular text-2xl font-semibold text-[#141413]">{t.craftMetric2Val}</p>
                <p className="text-xs text-stone-500 mt-1">{t.craftMetric2Label}</p>
              </div>
              <div>
                <p className="font-mono-tabular text-2xl font-semibold text-[#141413]">{t.craftMetric3Val}</p>
                <p className="text-xs text-stone-500 mt-1">{t.craftMetric3Label}</p>
              </div>
              <div>
                <p className="font-mono-tabular text-2xl font-semibold text-[#141413]">{t.craftMetric4Val}</p>
                <p className="text-xs text-stone-500 mt-1">{t.craftMetric4Label}</p>
              </div>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-white border border-stone-200 rounded-xl p-6 flex flex-col justify-between gap-4">
                <p className="text-sm text-stone-700 leading-relaxed">{t.review1Quote}</p>
                <p className="text-xs font-medium text-stone-500">{t.review1Author}</p>
              </div>
              <div className="bg-white border border-stone-200 rounded-xl p-6 flex flex-col justify-between gap-4">
                <p className="text-sm text-stone-700 leading-relaxed">{t.review2Quote}</p>
                <p className="text-xs font-medium text-stone-500">{t.review2Author}</p>
              </div>
            </div>
          </div>
        </section>

        {/* 04. Interactive Games Lounge */}
        <HospitalityGames language={language} />

        {/* Reservations & Live Online Order Tracker Section */}
        <section id="reservations" className="max-w-[1280px] mx-auto px-6 py-14 border-t border-stone-200">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 space-y-6">
              <div>
                <p className="text-xs font-medium text-stone-500 mb-2">{t.secResKicker}</p>
                <h2 className="font-display text-3xl md:text-4xl font-semibold text-[#141413] text-balance mb-3">
                  {t.sec3Title}
                </h2>
                <p className="text-sm text-stone-600 leading-relaxed">{t.sec3Desc}</p>
              </div>

              <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-4">
                <h3 className="text-sm font-semibold text-[#141413]">{t.seatingZonesTitle}</h3>
                <div className="space-y-3 text-sm">
                  <div className="flex justify-between pb-3 border-b border-stone-100 gap-3">
                    <span className="font-medium text-[#141413]">{ZONE_LABELS['Main Dining'][language]}</span>
                    <span className="text-stone-500 text-right">{t.zoneMainDesc}</span>
                  </div>
                  <div className="flex justify-between pb-3 border-b border-stone-100 gap-3">
                    <span className="font-medium text-[#141413]">{ZONE_LABELS['Hearth Counter'][language]}</span>
                    <span className="text-stone-500 text-right">{t.zoneHearthDesc}</span>
                  </div>
                  <div className="flex justify-between pb-3 border-b border-stone-100 gap-3">
                    <span className="font-medium text-[#141413]">{ZONE_LABELS['Patio'][language]}</span>
                    <span className="text-stone-500 text-right">{t.zonePatioDesc}</span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="font-medium text-[#141413]">{ZONE_LABELS['Private Room'][language]}</span>
                    <span className="text-stone-500 text-right">{t.zonePrivateDesc}</span>
                  </div>
                </div>
              </div>

              {customerOnlineOrders.length > 0 && (
                <div className="bg-white border border-stone-200 rounded-xl p-6">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-sm font-semibold text-[#141413]">{t.onlinePickupOrders}</h3>
                    <button
                      type="button"
                      onClick={() => {
                        setBagTab('orders');
                        setBagOpen(true);
                      }}
                      className="text-xs font-medium text-[#B45309] hover:underline cursor-pointer"
                    >
                      {t.viewAll} ({customerOnlineOrders.length})
                    </button>
                  </div>
                  <div className="space-y-3">
                    {customerOnlineOrders.slice(0, 3).map((ord) => (
                      <div key={ord.id} className="text-xs py-2.5 border-b border-stone-100 last:border-0 space-y-1">
                        <div className="flex items-center justify-between">
                          <div>
                            <span className="font-mono-tabular font-semibold text-[#141413]">{ord.orderNumber}</span>
                            <span className="text-stone-400 mx-1.5">·</span>
                            <span className="text-stone-700 font-medium">
                              {ORDER_STATUS_LABELS[ord.status][language]}
                            </span>
                          </div>
                          <span className="font-mono-tabular font-semibold text-[#141413]">
                            {formatCurrency(ord.totalCents)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-stone-500">
                          <span>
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
                            · {PAYMENT_TIMING_LABELS[ord.paymentTiming][language]} ·{' '}
                            {PAYMENT_METHOD_LABELS[ord.paymentMethod][language]}
                            {ord.paymentRef ? ` · ${ord.paymentRef}` : ''}
                          </span>
                          {ord.status === 'Queued' && (
                            <button
                              type="button"
                              onClick={() => onCancelOrder(ord.id)}
                              className="text-stone-500 hover:text-red-700 underline cursor-pointer"
                            >
                              {t.cancel}
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="lg:col-span-7 bg-white border border-stone-200 rounded-xl p-8">
              {resConfirmation ? (
                <div className="space-y-5">
                  <div className="inline-flex items-center gap-2 text-xs font-medium text-emerald-700">
                    <Check className="w-4 h-4" />
                    {t.resConfirmedBadge}
                  </div>
                  <h3 className="font-display text-3xl font-semibold text-[#141413]">
                    {t.resConfirmedTitlePrefix} {resConfirmation.guestName}.
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-4 border-y border-stone-200 text-sm">
                    <div>
                      <p className="text-xs text-stone-500">{t.resDate}</p>
                      <p className="font-mono-tabular font-medium">{resConfirmation.date}</p>
                    </div>
                    <div>
                      <p className="text-xs text-stone-500">{t.resTime}</p>
                      <p className="font-mono-tabular font-medium">{resConfirmation.timeSlot}</p>
                    </div>
                    <div>
                      <p className="text-xs text-stone-500">{t.resParty}</p>
                      <p className="font-mono-tabular font-medium">
                        {resConfirmation.partySize} {t.resGuests}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-stone-500">{t.resZone}</p>
                      <p className="font-medium">{ZONE_LABELS[resConfirmation.seatingZone][language]}</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => setResConfirmation(null)}
                      className="px-4 py-2 bg-[#141413] text-white text-xs font-medium rounded-lg hover:bg-stone-800 cursor-pointer"
                    >
                      {t.bookAnother}
                    </button>
                    <button
                      type="button"
                      onClick={() => onSwitchSurface('management')}
                      className="px-4 py-2 border border-stone-300 text-xs font-medium rounded-lg hover:bg-stone-50 cursor-pointer"
                    >
                      {t.viewInHostConsole}
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleReservationSubmit} className="space-y-5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-semibold text-[#141413]">{t.requestTable}</h3>
                    <span className="text-xs text-stone-500">
                      {userEmail ? t.cloudSyncedBooking : t.instantHostConfirm}
                    </span>
                  </div>

                  {resError && (
                    <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
                      {resError}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-stone-700 mb-1.5">{t.fullName}</label>
                      <input
                        type="text"
                        required
                        maxLength={80}
                        value={resName}
                        onChange={(e) => setResName(e.target.value)}
                        placeholder={language === 'am' ? 'አበበ ከበደ' : 'Claire Moreau'}
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-stone-300 rounded-lg focus:outline-none focus:border-[#141413]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-stone-700 mb-1.5">{t.emailAddress}</label>
                      <input
                        type="email"
                        required
                        maxLength={120}
                        value={resEmail}
                        onChange={(e) => setResEmail(e.target.value)}
                        placeholder="claire@example.com"
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-stone-300 rounded-lg focus:outline-none focus:border-[#141413]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-stone-700 mb-1.5">{t.phone}</label>
                      <input
                        type="tel"
                        required
                        maxLength={32}
                        value={resPhone}
                        onChange={(e) => setResPhone(e.target.value)}
                        placeholder="(415) 555-0194"
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-stone-300 rounded-lg focus:outline-none focus:border-[#141413]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-stone-700 mb-1.5">{t.resDate}</label>
                      <input
                        type="date"
                        required
                        value={resDate}
                        onChange={(e) => setResDate(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm font-mono-tabular bg-white border border-stone-300 rounded-lg focus:outline-none focus:border-[#141413]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-stone-700 mb-1.5">{t.partySize}</label>
                      <select
                        value={resParty}
                        onChange={(e) => setResParty(Number(e.target.value))}
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-stone-300 rounded-lg focus:outline-none focus:border-[#141413]"
                      >
                        {[1, 2, 3, 4, 5, 6, 8, 10, 12].map((n) => (
                          <option key={n} value={n}>
                            {n} {n === 1 ? t.resGuest : t.resGuests}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-stone-700 mb-1.5">{t.timeSlot}</label>
                      <select
                        value={resTime}
                        onChange={(e) => setResTime(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm font-mono-tabular bg-white border border-stone-300 rounded-lg focus:outline-none focus:border-[#141413]"
                      >
                        {TIME_SLOTS.map((slot) => (
                          <option key={slot} value={slot}>
                            {slot}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-stone-700 mb-1.5">{t.seatingZone}</label>
                      <select
                        value={resZone}
                        onChange={(e) => setResZone(e.target.value as DiningZone)}
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-stone-300 rounded-lg focus:outline-none focus:border-[#141413]"
                      >
                        {ZONES.map((z) => (
                          <option key={z} value={z}>
                            {ZONE_LABELS[z][language]}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-stone-700 mb-1.5">{t.dietaryOrOccasion}</label>
                    <input
                      type="text"
                      maxLength={240}
                      value={resNotes}
                      onChange={(e) => setResNotes(e.target.value)}
                      placeholder={t.dietaryPlaceholder}
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-stone-300 rounded-lg focus:outline-none focus:border-[#141413]"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                    <span className="inline-flex items-center gap-1.5 text-xs text-stone-500">
                      <Calendar className="w-3.5 h-3.5" />
                      {reservations.length} {t.reservationsTracked}
                    </span>
                    <button
                      type="submit"
                      disabled={submittingRes}
                      className="px-6 py-2.5 bg-[#B45309] text-white text-sm font-medium rounded-lg hover:bg-[#92400E] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {submittingRes ? t.confirming : t.confirmReservation}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </section>

        {/* Windows Platform & Desktop POS Showcase */}
        <section id="windows-app" className="max-w-[1280px] mx-auto px-6 py-14 border-t border-stone-200">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            <div className="lg:col-span-7 rounded-xl overflow-hidden border border-stone-200 bg-stone-900">
              <img
                src={WINDOWS_POS_IMAGE_URL}
                alt="Vespera Windows touchscreen point-of-sale terminal and kitchen display"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>

            <div className="lg:col-span-5 bg-white border border-stone-200 rounded-xl p-8 flex flex-col justify-between">
              <div>
                <p className="text-xs font-medium text-stone-500 mb-2">{t.secWinKicker}</p>
                <h2 className="font-display text-3xl font-semibold text-[#141413] text-balance mb-3">
                  {t.sec4Title}
                </h2>
                <p className="text-sm text-stone-600 leading-relaxed mb-6">{t.sec4Desc}</p>

                <div className="space-y-2.5 text-sm border-t border-stone-100 pt-4 mb-6">
                  <div className="flex justify-between gap-3">
                    <span className="text-stone-600">{t.winPosRow}</span>
                    <span className="font-mono-tabular text-xs font-medium text-[#141413] whitespace-nowrap">
                      {t.shortcutPrefix} F1
                    </span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-stone-600">{t.winKdsRow}</span>
                    <span className="font-mono-tabular text-xs font-medium text-[#141413] whitespace-nowrap">
                      {t.shortcutPrefix} F2
                    </span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-stone-600">{t.winFloorRow}</span>
                    <span className="font-mono-tabular text-xs font-medium text-[#141413] whitespace-nowrap">
                      {t.shortcutPrefix} F3
                    </span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-stone-600">{t.winRosterRow}</span>
                    <span className="font-mono-tabular text-xs font-medium text-[#141413] whitespace-nowrap">
                      {t.shortcutsRange}
                    </span>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => onSwitchSurface('windows')}
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#141413] text-white text-xs font-medium rounded-lg hover:bg-stone-800 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Laptop className="w-4 h-4" />
                    {t.openWinWorkstation}
                  </button>

                  {!isInstalled && (
                    <button
                      type="button"
                      onClick={handleWindowsInstall}
                      className="inline-flex items-center gap-2 px-4 py-2.5 border border-stone-300 text-[#141413] text-xs font-medium rounded-lg hover:bg-stone-50 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Download className="w-4 h-4" />
                      {isInstallable ? t.installWinApp : t.winDesktopSetup}
                    </button>
                  )}
                </div>

                {showWinGuide && (
                  <div className="p-4 bg-stone-50 border border-stone-200 rounded-lg text-xs text-stone-700 space-y-2">
                    <p className="font-semibold text-[#141413]">{t.installNativeWinTitle}</p>
                    <p>{t.installNativeWinBody}</p>
                    <button
                      type="button"
                      onClick={downloadWindowsLauncher}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-stone-300 rounded-md font-medium text-[#141413] hover:bg-stone-100 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      {t.downloadBat}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-stone-200 bg-white">
        <div className="max-w-[1280px] mx-auto px-6 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-stone-500">
          <div className="flex items-center gap-4">
            <span className="font-display text-lg font-semibold text-[#141413]">{t.brand}</span>
            <span>{t.footerAddress}</span>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            {LanguageSwitch}
            <a href="#menu" className="hover:text-[#141413]">{t.navMenu}</a>
            <a href="#reservations" className="hover:text-[#141413]">{t.navReservations}</a>
            <button
              type="button"
              onClick={() => onSwitchSurface('management')}
              className="hover:text-[#141413] cursor-pointer"
            >
              {t.footerStaffMgmt}
            </button>
            <button
              type="button"
              onClick={() => onSwitchSurface('windows')}
              className="hover:text-[#141413] cursor-pointer"
            >
              {t.footerWinTerminal}
            </button>
          </div>
        </div>
      </footer>

      {/* Online Order & Payment Drawer */}
      {bagOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/40">
          <div className="w-full max-w-md bg-white h-full flex flex-col justify-between border-l border-stone-200 shadow-xl">
            <div className="px-6 py-4 border-b border-stone-200 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-[#141413]">{t.drawerTitle}</h2>
                <div className="flex items-center gap-2">
                  {LanguageSwitch}
                  <button
                    type="button"
                    onClick={() => setBagOpen(false)}
                    className="p-2 text-stone-500 hover:text-[#141413] rounded-lg cursor-pointer"
                    aria-label="Close bag"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-1 p-1 bg-stone-100 rounded-lg text-xs font-medium">
                <button
                  type="button"
                  onClick={() => setBagTab('cart')}
                  className={`py-1.5 rounded-md cursor-pointer ${
                    bagTab === 'cart' ? 'bg-white text-[#141413] shadow-sm' : 'text-stone-600'
                  }`}
                >
                  {t.tabBag} ({cartCount})
                </button>
                <button
                  type="button"
                  onClick={() => setBagTab('orders')}
                  className={`py-1.5 rounded-md cursor-pointer ${
                    bagTab === 'orders' ? 'bg-white text-[#141413] shadow-sm' : 'text-stone-600'
                  }`}
                >
                  {t.tabTrack} ({customerOnlineOrders.length})
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-6">
              {bagTab === 'orders' ? (
                <div className="space-y-3">
                  {customerOnlineOrders.length === 0 ? (
                    <div className="text-center py-12 text-xs text-stone-500">
                      {t.noOnlineOrders}
                    </div>
                  ) : (
                    customerOnlineOrders.map((ord) => (
                      <div key={ord.id} className="p-4 bg-stone-50 border border-stone-200 rounded-xl space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="font-mono-tabular text-sm font-semibold text-[#141413]">
                            {ord.orderNumber} · {ORDER_CHANNEL_LABELS[ord.channel][language]}
                          </span>
                          <span className="text-xs font-semibold text-[#141413]">
                            {ORDER_STATUS_LABELS[ord.status][language]}
                          </span>
                        </div>
                        <p className="text-xs text-stone-600 leading-relaxed">{ord.summaryText}</p>
                        {(ord.tableLabel || ord.fulfillmentAddress || ord.courierService) && (
                          <p className="text-[11px] text-stone-500">
                            {ord.tableLabel}
                            {ord.courierService ? ` · ${COURIER_PARTNER_LABELS[ord.courierService]?.[language] || ord.courierService}` : ''}
                            {ord.fulfillmentAddress ? ` · ${ord.fulfillmentAddress}` : ''}
                          </p>
                        )}
                        <div className="flex items-center justify-between pt-2 border-t border-stone-200 text-xs">
                          <span className="text-stone-600">
                            <span
                              className={
                                ord.paymentStatus === 'Paid'
                                  ? 'font-semibold text-emerald-700'
                                  : ord.paymentStatus === 'Refunded'
                                    ? 'font-semibold text-red-700'
                                    : 'font-medium text-amber-700'
                              }
                            >
                              {PAYMENT_STATUS_LABELS[ord.paymentStatus][language]}
                            </span>{' '}
                            · {PAYMENT_TIMING_LABELS[ord.paymentTiming][language]} ·{' '}
                            {PAYMENT_METHOD_LABELS[ord.paymentMethod][language]}
                            {ord.paymentRef ? ` · ${ord.paymentRef}` : ''}
                          </span>
                          <span className="font-mono-tabular font-semibold text-[#141413]">
                            {formatCurrency(ord.totalCents)}
                          </span>
                        </div>
                        {ord.status === 'Queued' && (
                          <button
                            type="button"
                            onClick={() => onCancelOrder(ord.id)}
                            className="text-xs text-stone-600 hover:text-red-700 underline cursor-pointer"
                          >
                            {t.cancelQueuedOrder}
                          </button>
                        )}
                      </div>
                    ))
                  )}
                </div>
              ) : orderConfirmation ? (
                <div className="p-5 bg-stone-50 border border-stone-200 rounded-xl space-y-3">
                  <div className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                    <Check className="w-4 h-4" />
                    {orderConfirmation.paymentTiming === 'Pre-Payment'
                      ? t.prepayConfirmed
                      : t.postpayConfirmed}
                  </div>
                  <p className="font-mono-tabular text-lg font-semibold text-[#141413]">
                    {orderConfirmation.orderNumber} · {ORDER_CHANNEL_LABELS[orderConfirmation.channel][language]}
                  </p>
                  <p className="text-xs text-stone-600">{orderConfirmation.summaryText}</p>
                  {(orderConfirmation.fulfillmentAddress || orderConfirmation.courierService || orderConfirmation.tableLabel) && (
                    <p className="text-xs text-stone-600">
                      {orderConfirmation.tableLabel}
                      {orderConfirmation.courierService
                        ? ` · ${COURIER_PARTNER_LABELS[orderConfirmation.courierService]?.[language] || orderConfirmation.courierService}`
                        : ''}
                      {orderConfirmation.fulfillmentAddress ? ` · ${orderConfirmation.fulfillmentAddress}` : ''}
                    </p>
                  )}
                  <div className="p-3 bg-white border border-stone-200 rounded-lg text-xs space-y-1">
                    <div className="flex justify-between">
                      <span className="text-stone-500">{t.paymentTerm}</span>
                      <span className="font-semibold text-[#141413]">
                        {PAYMENT_TIMING_LABELS[orderConfirmation.paymentTiming][language]}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-stone-500">{t.paymentStatus}</span>
                      <span className="font-semibold text-[#141413]">
                        {PAYMENT_STATUS_LABELS[orderConfirmation.paymentStatus][language]} ·{' '}
                        {PAYMENT_METHOD_LABELS[orderConfirmation.paymentMethod][language]}
                      </span>
                    </div>
                    {orderConfirmation.paymentRef && (
                      <div className="flex justify-between">
                        <span className="text-stone-500">{t.reference}</span>
                        <span className="font-mono-tabular text-[#141413]">
                          {orderConfirmation.paymentRef}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between pt-1 border-t border-stone-100">
                      <span className="font-medium text-[#141413]">{t.total}</span>
                      <span className="font-mono-tabular font-semibold text-[#141413]">
                        {formatCurrency(orderConfirmation.totalCents)}
                      </span>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setBagTab('orders')}
                      className="py-2 border border-stone-300 text-xs font-medium rounded-lg hover:bg-stone-100 cursor-pointer"
                    >
                      {t.trackOrder}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setBagOpen(false);
                        onSwitchSurface('management');
                      }}
                      className="py-2 bg-[#141413] text-white text-xs font-medium rounded-lg hover:bg-stone-800 cursor-pointer"
                    >
                      {t.staffConsole}
                    </button>
                  </div>
                </div>
              ) : cart.length === 0 ? (
                <div className="text-center py-12 space-y-3">
                  <ShoppingBag className="w-8 h-8 text-stone-300 mx-auto" />
                  <p className="text-sm font-medium text-[#141413]">{t.emptyBagTitle}</p>
                  <p className="text-xs text-stone-500">{t.emptyBagDesc}</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {cart.map((line) => {
                    const matched = menuById.get(line.menuItemId);
                    const localizedName = matched ? localizeMenuItem(matched, language).name : line.name;
                    return (
                      <div
                        key={line.menuItemId}
                        className="flex items-center justify-between gap-4 pb-4 border-b border-stone-100"
                      >
                        <div>
                          <p className="text-sm font-medium text-[#141413]">{localizedName}</p>
                          <p className="font-mono-tabular text-xs text-stone-500">
                            {formatCurrency(line.unitPriceCents)} {t.each}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => updateCartQty(line.menuItemId, -1)}
                            className="w-7 h-7 flex items-center justify-center border border-stone-300 rounded-md hover:bg-stone-100 cursor-pointer"
                            aria-label="Decrease quantity"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="font-mono-tabular text-sm w-6 text-center">{line.quantity}</span>
                          <button
                            type="button"
                            onClick={() => updateCartQty(line.menuItemId, 1)}
                            className="w-7 h-7 flex items-center justify-center border border-stone-300 rounded-md hover:bg-stone-100 cursor-pointer"
                            aria-label="Increase quantity"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {bagTab === 'cart' && cart.length > 0 && (
              <form onSubmit={handleCheckout} className="p-6 border-t border-stone-200 bg-stone-50 space-y-3 overflow-y-auto max-h-[60vh]">
                <div className="space-y-1.5">
                  <p className="text-[11px] font-medium text-stone-600">{t.fulfillmentModeLabel}</p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    {(['Dine-In', 'Take Away', 'Delivery', 'Courier'] as PublicOrderChannel[]).map((ch) => (
                      <button
                        key={ch}
                        type="button"
                        onClick={() => setOrderChannel(ch)}
                        className={`py-1.5 px-2 text-[11px] font-medium rounded-lg border cursor-pointer whitespace-nowrap ${
                          orderChannel === ch
                            ? 'bg-[#141413] text-white border-[#141413]'
                            : 'bg-white text-stone-700 border-stone-300'
                        }`}
                      >
                        {ORDER_CHANNEL_LABELS[ch][language]}
                      </button>
                    ))}
                  </div>
                </div>

                {orderChannel === 'Dine-In' && (
                  <div>
                    <label className="block text-[11px] font-medium text-stone-600 mb-1">
                      {t.selectTableLabel}
                    </label>
                    <select
                      value={selectedTableId}
                      onChange={(e) => setSelectedTableId(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-white border border-stone-300 rounded-lg"
                    >
                      {tables.map((tbl) => (
                        <option key={tbl.id} value={tbl.id}>
                          {tbl.label} · {ZONE_LABELS[tbl.zone][language]} ({tbl.seats} {t.resGuests})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {(orderChannel === 'Delivery' || orderChannel === 'Courier') && (
                  <div className="space-y-2">
                    <input
                      type="text"
                      required
                      maxLength={180}
                      value={deliveryAddress}
                      onChange={(e) => setDeliveryAddress(e.target.value)}
                      placeholder={t.deliveryAddressPlaceholder}
                      className="w-full px-3 py-2 text-xs bg-white border border-stone-300 rounded-lg"
                    />
                    {orderChannel === 'Courier' && (
                      <select
                        value={courierPartner}
                        onChange={(e) => setCourierPartner(e.target.value)}
                        className="w-full px-3 py-2 text-xs bg-white border border-stone-300 rounded-lg"
                        aria-label={t.courierPartnerLabel}
                      >
                        {COURIER_PARTNERS.map((cp) => (
                          <option key={cp} value={cp}>
                            {COURIER_PARTNER_LABELS[cp]?.[language] || cp}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={guestOrderName}
                    onChange={(e) => setGuestOrderName(e.target.value)}
                    placeholder={t.fullName}
                    className="w-full px-3 py-2 text-xs bg-white border border-stone-300 rounded-lg"
                  />
                  <input
                    type="tel"
                    maxLength={32}
                    value={guestOrderPhone}
                    onChange={(e) => setGuestOrderPhone(e.target.value)}
                    placeholder={t.mobilePhone}
                    className="w-full px-3 py-2 text-xs bg-white border border-stone-300 rounded-lg"
                  />
                </div>

                <input
                  type="text"
                  maxLength={180}
                  value={orderNotes}
                  onChange={(e) => setOrderNotes(e.target.value)}
                  placeholder={t.milkAllergyNote}
                  className="w-full px-3 py-2 text-xs bg-white border border-stone-300 rounded-lg"
                />

                <div className="space-y-2">
                  <p className="text-[11px] font-medium text-stone-600 flex items-center gap-1.5">
                    <CreditCard className="w-3.5 h-3.5" />
                    {t.paymentTimingMethod}
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      [
                        {
                          id: 'Pre-Payment' as PaymentTiming,
                          title: PAYMENT_TIMING_LABELS['Pre-Payment'][language],
                          desc: t.prePayDesc,
                        },
                        {
                          id: 'Post-Payment' as PaymentTiming,
                          title: PAYMENT_TIMING_LABELS['Post-Payment'][language],
                          desc: t.postPayDesc,
                        },
                      ]
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleSelectTiming(opt.id)}
                        className={`p-2 text-left rounded-lg border text-[11px] cursor-pointer ${
                          paymentTiming === opt.id
                            ? 'bg-[#141413] text-white border-[#141413]'
                            : 'bg-white border-stone-300 text-stone-700'
                        }`}
                      >
                        <p className="font-semibold">{opt.title}</p>
                        <p
                          className={`text-[10px] ${
                            paymentTiming === opt.id ? 'text-stone-300' : 'text-stone-500'
                          }`}
                        >
                          {opt.desc}
                        </p>
                      </button>
                    ))}
                  </div>
                  <div
                    className={`grid gap-1.5 ${
                      paymentTiming === 'Pre-Payment' ? 'grid-cols-2' : 'grid-cols-3'
                    }`}
                  >
                    {(paymentTiming === 'Pre-Payment' ? prepayMethods : postpayMethods).map((pm) => (
                      <button
                        key={pm.id}
                        type="button"
                        onClick={() => setPaymentMethod(pm.id)}
                        className={`p-2 text-left rounded-lg border text-[11px] cursor-pointer ${
                          paymentMethod === pm.id
                            ? 'bg-amber-50 border-[#B45309] text-[#141413]'
                            : 'bg-white border-stone-300 text-stone-600'
                        }`}
                      >
                        <p className="font-semibold">{pm.label}</p>
                        <p className="text-[10px] text-stone-500">{pm.hint}</p>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1 pt-2 text-xs">
                  <div className="flex justify-between text-stone-600">
                    <span>{t.subtotal}</span>
                    <span className="font-mono-tabular">{formatCurrency(cartSubtotalCents)}</span>
                  </div>
                  <div className="flex justify-between text-stone-600">
                    <span>{t.tax9}</span>
                    <span className="font-mono-tabular">{formatCurrency(cartTaxCents)}</span>
                  </div>
                  {cartFeeCents > 0 && (
                    <div className="flex justify-between text-stone-600">
                      <span>{orderChannel === 'Courier' ? t.courierFeeLabel : t.deliveryFeeLabel}</span>
                      <span className="font-mono-tabular">{formatCurrency(cartFeeCents)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-sm font-semibold text-[#141413] pt-1">
                    <span>{paymentTiming === 'Pre-Payment' ? t.totalDueNow : t.totalDuePickup}</span>
                    <span className="font-mono-tabular">
                      {formatCurrency(cartSubtotalCents + cartTaxCents + cartFeeCents)}
                    </span>
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={submittingOrder}
                  className="w-full py-2.5 bg-[#B45309] text-white text-sm font-medium rounded-lg hover:bg-[#92400E] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {submittingOrder
                    ? t.processingOrder
                    : paymentTiming === 'Pre-Payment'
                      ? `${t.prePayCta} ${formatCurrency(cartSubtotalCents + cartTaxCents + cartFeeCents)} · ${ORDER_CHANNEL_LABELS[orderChannel][language]}`
                      : `${ORDER_CHANNEL_LABELS[orderChannel][language]} (${t.postPayShort} ${formatCurrency(cartSubtotalCents + cartTaxCents + cartFeeCents)})`}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
