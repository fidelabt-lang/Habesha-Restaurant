import React, { useEffect, useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ManagementSuite } from './components/ManagementSuite';
import { PublicWebsite } from './components/PublicWebsite';
import { useOnlineStatus, usePWAInstall } from './hooks/usePWAInstall';
import { useRestaurantStore } from './hooks/useRestaurantStore';
import { Language, TEXT } from './i18n/translations';
import { AppSurface } from './types';

const LANGUAGE_STORAGE_KEY = 'vespera_language_v1';

function MainApp() {
  const [language, setLanguage] = useState<Language>(() => {
    if (typeof window !== 'undefined') {
      const saved = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
      if (saved === 'am' || saved === 'en') return saved;
    }
    return 'en';
  });

  const [surface, setSurface] = useState<AppSurface>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const paramSurface = params.get('surface');
      if (paramSurface === 'windows') return 'windows';
      if (paramSurface === 'management') return 'management';
      const isStandalone =
        window.matchMedia('(display-mode: standalone)').matches ||
        (window.navigator as unknown as { standalone?: boolean }).standalone === true;
      if (isStandalone) return 'windows';
    }
    return 'website';
  });

  const store = useRestaurantStore();
  const pwa = usePWAInstall();
  const isOnline = useOnlineStatus();
  const t = TEXT[language];

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [surface]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
      document.documentElement.lang = language;
    }
  }, [language]);

  return (
    <>
      {!isOnline && (
        <div className="fixed bottom-4 left-4 z-50 rounded-lg bg-amber-700 px-3.5 py-2 text-xs font-medium text-white shadow-lg">
          {t.offlineBanner}
        </div>
      )}

      {surface === 'website' ? (
        <PublicWebsite
          language={language}
          onChangeLanguage={setLanguage}
          menuItems={store.menuItems}
          tables={store.tables}
          reservations={store.reservations}
          orders={store.orders}
          userEmail={store.user?.email || null}
          isInstallable={pwa.isInstallable}
          isInstalled={pwa.isInstalled}
          onInstallPWA={pwa.install}
          onSignIn={store.signIn}
          onSwitchSurface={setSurface}
          onCreateReservation={store.createReservation}
          onCreateOnlineOrder={store.createOrder}
          onCancelOrder={(orderId) => store.updateOrderStatus(orderId, 'Cancelled')}
        />
      ) : (
        <ManagementSuite
          language={language}
          onChangeLanguage={setLanguage}
          surface={surface}
          userEmail={store.user?.email || null}
          isStaff={store.isStaff}
          isAdmin={store.isAdmin}
          cloudSyncedMenu={store.cloudSyncedMenu}
          seeding={store.seeding}
          isInstallable={pwa.isInstallable}
          isInstalled={pwa.isInstalled}
          onInstallPWA={pwa.install}
          onSignIn={store.signIn}
          onSignOut={store.signOut}
          onSeedDatabase={store.seedLiveDatabase}
          onSwitchSurface={setSurface}
          menuItems={store.menuItems}
          tables={store.tables}
          orders={store.orders}
          reservations={store.reservations}
          inventory={store.inventory}
          staff={store.staff}
          customers={store.customers}
          expenses={store.expenses}
          metrics={store.metrics}
          onCreateOrder={store.createOrder}
          onUpdateOrderStatus={store.updateOrderStatus}
          onRecordOrderPayment={store.recordOrderPayment}
          onUpdateTable={store.updateTable}
          onUpdateReservationStatus={store.updateReservationStatus}
          onToggleMenuAvailability={store.toggleMenuAvailability}
          onSaveMenuItem={store.saveMenuItem}
          onDeleteMenuItem={store.deleteMenuItem}
          onAdjustInventory={store.adjustInventory}
          onAddInventoryItem={store.addInventoryItem}
          onDeleteInventoryItem={store.deleteInventoryItem}
          onSaveCustomer={store.saveCustomer}
          onRecordCustomerVisit={store.recordCustomerVisit}
          onDeleteCustomer={store.deleteCustomer}
          onAddExpense={store.addExpense}
          onDeleteExpense={store.deleteExpense}
          onToggleStaffShift={store.toggleStaffShift}
          onAddStaffMember={store.addStaffMember}
        />
      )}
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MainApp />
    </ErrorBoundary>
  );
}
