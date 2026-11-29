import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import { ArrowRight, Bell, MessageSquare, Search, SlidersHorizontal, WifiOff, X } from 'lucide-react';
import { BagDrawer } from './components/BagDrawer';
import { DeviceCard } from './components/DeviceCard';
import { DeviceDetailModal } from './components/DeviceDetailModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { HeroSection } from './components/HeroSection';
import { MessagesDrawer } from './components/MessagesDrawer';
import { NotificationsDrawer } from './components/NotificationsDrawer';
import { OwnerDashboard } from './components/OwnerDashboard';
import { UploadDeviceModal } from './components/UploadDeviceModal';
import { WishlistDrawer } from './components/WishlistDrawer';
import { SEED_DEVICES } from './data/catalogSeed';
import { auth, googleProvider } from './lib/firebase';
import {
  bookDeviceRental,
  checkoutPurchaseCart,
  createDeviceListing,
  deleteDeviceListing,
  getTimestampMillis,
  seedMissingCatalogDevices,
  subscribeToDevices,
  subscribeToNotifications,
  subscribeToPurchasesByRole,
  subscribeToRentalsByRole,
  subscribeToThreadsByRole,
  subscribeToWishlist,
  syncUserProfile,
  toggleWishlistItemInFirestore,
  updateDeviceOwnerSettings,
  updatePurchaseStatus,
  updateRentalStatus,
} from './services/marketplaceService';
import {
  AppSection,
  CartItem,
  DEVICE_CATEGORIES,
  DeviceCategory,
  DeviceItem,
  DeviceNotification,
  InquiryThread,
  ModeFilter,
  PurchaseRecord,
  RentalRecord,
  WishlistItem,
} from './types/marketplace';
import { formatCurrency } from './utils/imageCompress';

const GUEST_WISHLIST_KEY = 'volt_lease_guest_wishlist';
const LAST_SEEN_NOTIF_KEY = 'volt_lease_last_seen_notif_ms';

type SortOption = 'featured' | 'rent-asc' | 'price-asc';

function MarketplaceContent() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [devices, setDevices] = useState<DeviceItem[]>(SEED_DEVICES);
  const [myRentals, setMyRentals] = useState<RentalRecord[]>([]);
  const [incomingRentals, setIncomingRentals] = useState<RentalRecord[]>([]);
  const [myPurchases, setMyPurchases] = useState<PurchaseRecord[]>([]);
  const [incomingPurchases, setIncomingPurchases] = useState<PurchaseRecord[]>([]);

  const [activeSection, setActiveSection] = useState<AppSection>('catalog');
  const [modeFilter, setModeFilter] = useState<ModeFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | DeviceCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('featured');

  const [selectedDeviceId, setSelectedDeviceId] = useState<string | null>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('device');
  });
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [isBagOpen, setIsBagOpen] = useState(false);
  const [isWishlistOpen, setIsWishlistOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isMessagesOpen, setIsMessagesOpen] = useState(false);
  const [messageDeviceTarget, setMessageDeviceTarget] = useState<DeviceItem | null>(null);
  const [messageThreadId, setMessageThreadId] = useState<string | null>(null);

  const [notifications, setNotifications] = useState<DeviceNotification[]>([]);
  const [liveUploadAlert, setLiveUploadAlert] = useState<DeviceNotification | null>(null);
  const [lastSeenNotifMs, setLastSeenNotifMs] = useState<number>(() => {
    try {
      const raw = localStorage.getItem(LAST_SEEN_NOTIF_KEY);
      return raw ? Number(raw) || 0 : 0;
    } catch {
      return 0;
    }
  });
  const [browserNotifPermission, setBrowserNotifPermission] = useState<
    NotificationPermission | 'unsupported'
  >(() =>
    typeof window !== 'undefined' && 'Notification' in window
      ? window.Notification.permission
      : 'unsupported'
  );

  const [buyingThreads, setBuyingThreads] = useState<InquiryThread[]>([]);
  const [sellingThreads, setSellingThreads] = useState<InquiryThread[]>([]);

  const [cart, setCart] = useState<CartItem[]>([]);
  const [firestoreWishlist, setFirestoreWishlist] = useState<WishlistItem[]>([]);
  const [guestWishlist, setGuestWishlist] = useState<WishlistItem[]>(() => {
    try {
      const raw = localStorage.getItem(GUEST_WISHLIST_KEY);
      return raw ? (JSON.parse(raw) as WishlistItem[]) : [];
    } catch {
      return [];
    }
  });
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [syncError, setSyncError] = useState<string | null>(null);

  const catalogRef = useRef<HTMLElement | null>(null);
  const currentUserUidRef = useRef<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 3600);
  };

  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, async (currentUser) => {
      currentUserUidRef.current = currentUser?.uid || null;
      setUser(currentUser);
      setAuthReady(true);
      if (currentUser && currentUser.emailVerified) {
        try {
          await syncUserProfile(currentUser);
          await seedMissingCatalogDevices();
        } catch (err) {
          console.error('Initialization sync error:', err);
        }
      }
    });
    return () => unsubAuth();
  }, []);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      setSyncError(null);
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    const unsubDevices = subscribeToDevices(
      (list) => {
        setDevices(list);
        setSyncError(null);
      },
      (errMessage) => {
        setSyncError(`Cloud sync issue: ${errMessage}`);
      }
    );
    const unsubNotifications = subscribeToNotifications(
      (all, newlyAdded) => {
        setNotifications(all);
        const latestExternal = newlyAdded.find(
          (item) => item.ownerId !== currentUserUidRef.current
        );
        if (latestExternal) {
          setLiveUploadAlert(latestExternal);
          if (
            typeof window !== 'undefined' &&
            'Notification' in window &&
            window.Notification.permission === 'granted'
          ) {
            try {
              const desktopNotif = new window.Notification(
                `New device uploaded: ${latestExternal.deviceTitle}`,
                {
                  body: `${latestExternal.ownerName} listed it for ${formatCurrency(
                    latestExternal.rentPricePerDay
                  )}/day${
                    latestExternal.forSale
                      ? ` · Buy ${formatCurrency(
                          latestExternal.buyPrice > 0
                            ? latestExternal.buyPrice
                            : latestExternal.originalPrice
                        )}`
                      : ''
                  }`,
                }
              );
              desktopNotif.onclick = () => {
                window.focus();
                setSelectedDeviceId(latestExternal.deviceId);
              };
            } catch {
              // ignore restricted notification environments
            }
          }
        }
      },
      (errMessage) => {
        setSyncError(`Alert sync issue: ${errMessage}`);
      }
    );
    return () => {
      unsubDevices();
      unsubNotifications();
    };
  }, []);

  useEffect(() => {
    if (!authReady || !user) {
      setMyRentals([]);
      setIncomingRentals([]);
      setMyPurchases([]);
      setIncomingPurchases([]);
      setFirestoreWishlist([]);
      setBuyingThreads([]);
      setSellingThreads([]);
      return;
    }

    const unsubMyRentals = subscribeToRentalsByRole(user.uid, 'renterId', setMyRentals);
    const unsubIncomingRentals = subscribeToRentalsByRole(user.uid, 'ownerId', setIncomingRentals);
    const unsubMyPurchases = subscribeToPurchasesByRole(user.uid, 'buyerId', setMyPurchases);
    const unsubIncomingPurchases = subscribeToPurchasesByRole(
      user.uid,
      'ownerId',
      setIncomingPurchases
    );
    const unsubWishlist = subscribeToWishlist(user.uid, setFirestoreWishlist);
    const unsubBuyingThreads = subscribeToThreadsByRole(user.uid, 'buyerId', setBuyingThreads);
    const unsubSellingThreads = subscribeToThreadsByRole(user.uid, 'sellerId', setSellingThreads);

    return () => {
      unsubMyRentals();
      unsubIncomingRentals();
      unsubMyPurchases();
      unsubIncomingPurchases();
      unsubWishlist();
      unsubBuyingThreads();
      unsubSellingThreads();
    };
  }, [authReady, user]);

  const handleSignIn = async (): Promise<User | null> => {
    if (!isOnline) {
      showToast('Connect to the internet to sign in with Google.');
      return null;
    }
    try {
      const credential = await signInWithPopup(auth, googleProvider);
      showToast('Signed in to Volt & Lease.');
      return credential.user;
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return null;
      }
      if (code === 'auth/popup-blocked') {
        showToast('Pop-up was blocked by your browser. Allow pop-ups for this site and try again.');
        return null;
      }
      if (code === 'auth/unauthorized-domain') {
        showToast('This domain is not authorized for Google Sign-In in Firebase Console.');
        return null;
      }
      showToast('Could not complete Google Sign-In. Please check your connection and try again.');
      return null;
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setActiveSection('catalog');
    showToast('Signed out.');
  };

  const handleNavigateCatalog = (filter: ModeFilter = 'all') => {
    setActiveSection('catalog');
    setModeFilter(filter);
    window.setTimeout(() => {
      catalogRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 40);
  };

  const handleOpenUpload = () => {
    if (!user) {
      void handleSignIn();
      return;
    }
    setIsUploadOpen(true);
  };

  const handleAddToBag = (device: DeviceItem) => {
    if (!device.forSale || device.availabilityStatus !== 'available' || device.stock < 1) {
      showToast('This device is currently unavailable for direct purchase.');
      return;
    }
    if (user && device.ownerId === user.uid) {
      showToast('You cannot purchase your own listing.');
      return;
    }
    setCart((prev) => {
      const existing = prev.find((item) => item.device.id === device.id);
      if (existing) {
        if (existing.quantity >= device.stock) {
          showToast(`Maximum available stock (${device.stock}) already in bag.`);
          return prev;
        }
        return prev.map((item) =>
          item.device.id === device.id
            ? { ...item, device, quantity: item.quantity + 1 }
            : item
        );
      }
      return [...prev, { device, quantity: 1 }];
    });
    setIsBagOpen(true);
  };

  const handleUpdateBagQty = (deviceId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.device.id !== deviceId) return item;
          const nextQty = item.quantity + delta;
          if (nextQty <= 0) return null;
          return { ...item, quantity: Math.min(nextQty, item.device.stock) };
        })
        .filter((x): x is CartItem => x !== null)
    );
  };

  const handleRemoveBagItem = (deviceId: string) => {
    setCart((prev) => prev.filter((item) => item.device.id !== deviceId));
  };

  const filteredDevices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = devices.filter((device) => {
      if (categoryFilter !== 'all' && device.category !== categoryFilter) return false;
      if (modeFilter === 'buy' && !device.forSale) return false;
      if (modeFilter === 'rent' && !device.forRent) return false;
      if (modeFilter === 'available' && device.availabilityStatus !== 'available') return false;
      if (q) {
        const haystack = `${device.title} ${device.brand} ${device.category} ${device.description} ${device.specs.join(' ')}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'rent-asc') {
      return [...list].sort((a, b) => a.rentPricePerDay - b.rentPricePerDay);
    }
    if (sortBy === 'price-asc') {
      return [...list].sort((a, b) => a.originalPrice - b.originalPrice);
    }
    return list;
  }, [devices, categoryFilter, modeFilter, searchQuery, sortBy]);

  const selectedDevice = useMemo(
    () => devices.find((d) => d.id === selectedDeviceId) || null,
    [devices, selectedDeviceId]
  );

  const myDevices = useMemo(
    () => (user ? devices.filter((d) => d.ownerId === user.uid) : []),
    [devices, user]
  );

  const activeWishlist = user ? firestoreWishlist : guestWishlist;
  const wishlistedDeviceIds = useMemo(
    () => new Set(activeWishlist.map((w) => w.deviceId)),
    [activeWishlist]
  );

  const handleToggleWishlist = async (device: DeviceItem) => {
    const currentlySaved = wishlistedDeviceIds.has(device.id);

    if (!user) {
      setGuestWishlist((prev) => {
        const next = currentlySaved
          ? prev.filter((item) => item.deviceId !== device.id)
          : [
              {
                id: `guest_${device.id}`,
                userId: 'guest',
                deviceId: device.id,
                deviceTitle: device.title,
                deviceBrand: device.brand,
                deviceImage: device.imageUrl,
                originalPrice: device.originalPrice,
                rentPricePerDay: device.rentPricePerDay,
              },
              ...prev,
            ];
        try {
          localStorage.setItem(GUEST_WISHLIST_KEY, JSON.stringify(next));
        } catch {
          // ignore storage errors
        }
        return next;
      });
      showToast(
        currentlySaved
          ? `Removed ${device.title} from wishlist.`
          : `Saved ${device.title} to wishlist.`
      );
      return;
    }

    try {
      await toggleWishlistItemInFirestore(user, device, currentlySaved);
      showToast(
        currentlySaved
          ? `Removed ${device.title} from wishlist.`
          : `Saved ${device.title} to wishlist.`
      );
    } catch {
      showToast('Could not update wishlist. Please check your connection.');
    }
  };

  const bagCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  const allThreads = useMemo(() => {
    const map = new Map<string, InquiryThread>();
    for (const t of [...buyingThreads, ...sellingThreads]) {
      map.set(t.id, t);
    }
    return Array.from(map.values()).sort(
      (a, b) => getTimestampMillis(b.updatedAt) - getTimestampMillis(a.updatedAt)
    );
  }, [buyingThreads, sellingThreads]);

  const unreadAlertsCount = useMemo(
    () =>
      notifications.filter(
        (n) => getTimestampMillis(n.createdAt) > lastSeenNotifMs && n.ownerId !== user?.uid
      ).length,
    [notifications, lastSeenNotifMs, user?.uid]
  );

  const unreadMessagesCount = useMemo(
    () => (user ? allThreads.filter((t) => t.lastSenderId !== user.uid).length : 0),
    [allThreads, user]
  );

  const handleMarkAllAlertsSeen = () => {
    const latestMs = notifications.reduce(
      (max, n) => Math.max(max, getTimestampMillis(n.createdAt)),
      Date.now()
    );
    setLastSeenNotifMs(latestMs);
    try {
      localStorage.setItem(LAST_SEEN_NOTIF_KEY, String(latestMs));
    } catch {
      // ignore storage errors
    }
  };

  const handleEnableBrowserAlerts = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setBrowserNotifPermission('unsupported');
      return;
    }
    try {
      const result = await window.Notification.requestPermission();
      setBrowserNotifPermission(result);
      if (result === 'granted') {
        showToast('Browser alerts enabled for new device uploads.');
      }
    } catch {
      // ignore permission errors
    }
  };

  const handleContactSeller = async (device: DeviceItem) => {
    if (device.ownerId === 'volt_vault') {
      setSelectedDeviceId(device.id);
      return;
    }
    let activeUser = user;
    if (!activeUser) {
      activeUser = await handleSignIn();
      if (!activeUser) return;
    }
    if (activeUser.uid === device.ownerId) {
      setMessageDeviceTarget(null);
      setMessageThreadId(null);
      setIsMessagesOpen(true);
      return;
    }
    setMessageThreadId(null);
    setMessageDeviceTarget(device);
    setIsMessagesOpen(true);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F7F5] text-zinc-900">
      <div className="bg-zinc-900 text-zinc-100 border-b border-zinc-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2 flex flex-wrap items-center justify-start gap-x-4 gap-y-0.5 text-xs">
          <span className="font-medium">
            This project made by Name : KARNATI THILAK GOUD{' '}
            <span className="ml-2 font-mono text-zinc-300">FoCP(CSE-1003)</span>
          </span>
          <span className="text-zinc-500" aria-hidden="true">·</span>
          <span className="font-mono tabular-nums text-zinc-200">
            Scolar No.: 26U010145
          </span>
        </div>
      </div>

      <Header
        user={user}
        activeSection={activeSection}
        modeFilter={modeFilter}
        bagCount={bagCount}
        wishlistCount={activeWishlist.length}
        onNavigateCatalog={handleNavigateCatalog}
        onNavigateDashboard={() => setActiveSection('dashboard')}
        onOpenBag={() => setIsBagOpen(true)}
        onOpenWishlist={() => setIsWishlistOpen(true)}
        onOpenUpload={handleOpenUpload}
        onSignIn={handleSignIn}
      />

      {(!isOnline || syncError) && (
        <div
          role="alert"
          className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2 text-xs font-medium flex items-center justify-center gap-2"
        >
          <WifiOff className="w-3.5 h-3.5 shrink-0" />
          <span>
            {!isOnline
              ? 'You appear to be offline. Reconnect to the internet to sync live listings, rent, or buy.'
              : syncError}
          </span>
        </div>
      )}

      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 bg-zinc-900 text-white text-xs font-medium px-4 py-3 rounded-lg shadow-lg border border-zinc-700 flex items-center gap-3"
        >
          <span>{toastMessage}</span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            aria-label="Dismiss message"
            className="text-zinc-400 hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {liveUploadAlert && (
        <div
          role="status"
          className="fixed bottom-5 left-5 z-50 max-w-sm bg-white text-zinc-900 rounded-xl shadow-xl border border-zinc-200 p-4 flex flex-col gap-2.5"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-blue-700">
              <Bell className="w-4 h-4 shrink-0" />
              <span>New Electronic Device Uploaded</span>
            </div>
            <button
              type="button"
              onClick={() => setLiveUploadAlert(null)}
              aria-label="Dismiss upload notification"
              className="text-zinc-400 hover:text-zinc-900 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <p className="text-xs text-zinc-700 leading-relaxed">
            <span className="font-semibold text-zinc-900">{liveUploadAlert.ownerName}</span> listed{' '}
            <span className="font-semibold text-zinc-900">{liveUploadAlert.deviceTitle}</span> (
            <span className="font-mono tabular-nums">
              {formatCurrency(liveUploadAlert.rentPricePerDay)}/day
            </span>
            {liveUploadAlert.forSale
              ? ` · Buy ${formatCurrency(
                  liveUploadAlert.buyPrice > 0
                    ? liveUploadAlert.buyPrice
                    : liveUploadAlert.originalPrice
                )}`
              : ''}
            ).
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setSelectedDeviceId(liveUploadAlert.deviceId);
                setLiveUploadAlert(null);
              }}
              className="px-3 py-1.5 bg-zinc-900 text-white text-xs font-semibold rounded-md hover:bg-zinc-800 cursor-pointer"
            >
              Inspect Device
            </button>
            <button
              type="button"
              onClick={() => {
                const match = devices.find((d) => d.id === liveUploadAlert.deviceId);
                setLiveUploadAlert(null);
                if (match) {
                  void handleContactSeller(match);
                } else {
                  setSelectedDeviceId(liveUploadAlert.deviceId);
                }
              }}
              className="px-3 py-1.5 bg-blue-700 text-white text-xs font-semibold rounded-md hover:bg-blue-800 cursor-pointer"
            >
              Contact Seller Safely
            </button>
          </div>
        </div>
      )}

      <main className="flex-1">
        {activeSection === 'catalog' ? (
          <>
            <HeroSection
              deviceCount={devices.length}
              onExploreCatalog={() =>
                catalogRef.current?.scrollIntoView({ behavior: 'smooth' })
              }
              onListDevice={handleOpenUpload}
            />

            <section
              ref={catalogRef}
              className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-16"
            >
              {/* Catalog Filter & Search Toolbar */}
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 mb-7">
                <div>
                  <p className="text-xs font-medium text-zinc-500 mb-1.5">
                    Curated Storefront · Verified Hardware
                  </p>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-zinc-900">
                    Electronic Hardware Catalog
                  </h2>
                  <p className="text-sm text-zinc-500 mt-1">
                    Showing {filteredDevices.length} of {devices.length} devices with original &amp; daily rental rates
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setIsNotificationsOpen(true);
                      handleMarkAllAlertsSeen();
                    }}
                    className={`inline-flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      unreadAlertsCount > 0
                        ? 'bg-blue-50 text-blue-800 border-blue-200 hover:bg-blue-100'
                        : 'bg-white text-zinc-800 border-zinc-200 hover:bg-zinc-50'
                    }`}
                  >
                    <Bell className="w-3.5 h-3.5 text-blue-700" />
                    <span>
                      Upload Alerts
                      <span className="font-mono tabular-nums ml-1">
                        ({unreadAlertsCount > 0 ? `${unreadAlertsCount} new` : notifications.length})
                      </span>
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setMessageDeviceTarget(null);
                      setMessageThreadId(null);
                      setIsMessagesOpen(true);
                    }}
                    className={`inline-flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      unreadMessagesCount > 0
                        ? 'bg-blue-50 text-blue-800 border-blue-200 hover:bg-blue-100'
                        : 'bg-white text-zinc-800 border-zinc-200 hover:bg-zinc-50'
                    }`}
                  >
                    <MessageSquare className="w-3.5 h-3.5 text-blue-700" />
                    <span>
                      Messages
                      <span className="font-mono tabular-nums ml-1">
                        ({unreadMessagesCount > 0 ? `${unreadMessagesCount} new` : allThreads.length})
                      </span>
                    </span>
                  </button>

                  <div className="relative flex-1 sm:w-64">
                    <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      placeholder="Search camera, MacBook, drone..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-zinc-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                    />
                  </div>

                  <div className="inline-flex items-center gap-2 bg-white border border-zinc-200 rounded-lg px-3 py-2">
                    <SlidersHorizontal className="w-3.5 h-3.5 text-zinc-500" />
                    <select
                      aria-label="Sort devices"
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value as SortOption)}
                      className="text-xs font-medium text-zinc-800 bg-transparent focus:outline-none cursor-pointer"
                    >
                      <option value="featured">Featured Order</option>
                      <option value="rent-asc">Rent Price: Low to High</option>
                      <option value="price-asc">Original Price: Low to High</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Category + Mode Filter Row */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-8 border-b border-zinc-200 mb-8">
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
                  <button
                    type="button"
                    onClick={() => setCategoryFilter('all')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      categoryFilter === 'all'
                        ? 'bg-zinc-900 text-white'
                        : 'bg-white text-zinc-600 border border-zinc-200 hover:text-zinc-900'
                    }`}
                  >
                    All Categories
                  </button>
                  {DEVICE_CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategoryFilter(cat)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        categoryFilter === cat
                          ? 'bg-zinc-900 text-white'
                          : 'bg-white text-zinc-600 border border-zinc-200 hover:text-zinc-900'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>

                {/* Segmented Mode Control */}
                <div className="flex items-center gap-1 p-1 bg-[#EFEFEA] rounded-lg w-fit shrink-0">
                  {(
                    [
                      { key: 'all', label: 'All' },
                      { key: 'buy', label: 'Buyable' },
                      { key: 'rent', label: 'Rentable' },
                      { key: 'available', label: 'Available' },
                    ] as { key: ModeFilter; label: string }[]
                  ).map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setModeFilter(item.key)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        modeFilter === item.key
                          ? 'bg-white text-zinc-900 shadow-sm'
                          : 'text-zinc-600 hover:text-zinc-900'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* 3-Column Hardware Grid */}
              {filteredDevices.length === 0 ? (
                <div className="bg-white border border-zinc-200 rounded-xl p-12 text-center">
                  <p className="text-base font-semibold text-zinc-900 mb-1">
                    No matching electronic devices found
                  </p>
                  <p className="text-sm text-zinc-500 mb-5">
                    Try clearing your search query or switching category filters.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setCategoryFilter('all');
                      setModeFilter('all');
                    }}
                    className="px-4 py-2 bg-zinc-900 text-white text-xs font-semibold rounded-lg hover:bg-zinc-800 cursor-pointer"
                  >
                    Reset Filters
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
                  {filteredDevices.map((device) => (
                    <DeviceCard
                      key={device.id}
                      device={device}
                      isOwner={Boolean(user && user.uid === device.ownerId)}
                      isWishlisted={wishlistedDeviceIds.has(device.id)}
                      onSelect={(d) => setSelectedDeviceId(d.id)}
                      onAddToBag={handleAddToBag}
                      onToggleWishlist={handleToggleWishlist}
                      onContactSeller={(d) => void handleContactSeller(d)}
                    />
                  ))}
                </div>
              )}
            </section>

            {/* Editorial Story / How the Exchange Works Section */}
            <section className="bg-white border-t border-zinc-200">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
                <div className="max-w-2xl mb-12">
                  <p className="text-xs font-medium text-zinc-500 mb-2">
                    How Volt &amp; Lease Works
                  </p>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-zinc-900 [text-wrap:balance]">
                    Designed around honest hardware economics and safe peer exchange.
                  </h2>
                  <p className="text-sm sm:text-base text-zinc-600 leading-relaxed mt-3">
                    Whether you need a cinema body for a weekend shoot, a workstation for a three-week sprint, or want to buy verified gear outright, every transaction keeps pricing and communication clear from the first click.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-8 lg:gap-12 pt-8 border-t border-zinc-200">
                  <div className="flex flex-col justify-between gap-5">
                    <div>
                      <p className="font-mono text-xs text-zinc-400 mb-2">01.</p>
                      <h3 className="font-display text-lg font-bold text-zinc-900 mb-2">
                        Compare Retail vs. Daily Rent
                      </h3>
                      <p className="text-sm text-zinc-600 leading-relaxed">
                        Every product lists its original retail benchmark, direct buy price when available, and per-day rental rate in Indian Rupees so you can decide instantly whether to rent or own.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleNavigateCatalog('buy')}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-900 hover:text-blue-700 w-fit cursor-pointer"
                    >
                      <span>Browse Buyable Hardware</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex flex-col justify-between gap-5">
                    <div>
                      <p className="font-mono text-xs text-zinc-400 mb-2">02.</p>
                      <h3 className="font-display text-lg font-bold text-zinc-900 mb-2">
                        Automatic Date-Based Quotes
                      </h3>
                      <p className="text-sm text-zinc-600 leading-relaxed">
                        Pick your start and return dates to see the exact day count, rental subtotal, and refundable 15% security deposit calculated automatically before you confirm your reservation.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleNavigateCatalog('rent')}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-900 hover:text-blue-700 w-fit cursor-pointer"
                    >
                      <span>Explore Rentable Gear</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex flex-col justify-between gap-5">
                    <div>
                      <p className="font-mono text-xs text-zinc-400 mb-2">03.</p>
                      <h3 className="font-display text-lg font-bold text-zinc-900 mb-2">
                        Live Alerts &amp; Safe Owner Chat
                      </h3>
                      <p className="text-sm text-zinc-600 leading-relaxed">
                        Receive real-time alerts whenever members upload new electronics, inspect specs, and message sellers directly inside the site without sharing private phone numbers or email addresses.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleOpenUpload}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-900 hover:text-blue-700 w-fit cursor-pointer"
                    >
                      <span>Upload Your Device</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </section>
          </>
        ) : (
          <OwnerDashboard
            user={user}
            myDevices={myDevices}
            myRentals={myRentals}
            incomingRentals={incomingRentals}
            myPurchases={myPurchases}
            incomingPurchases={incomingPurchases}
            inquiryThreads={allThreads}
            onSignIn={handleSignIn}
            onSignOut={handleSignOut}
            onOpenUpload={handleOpenUpload}
            onOpenThread={(threadId) => {
              setMessageDeviceTarget(null);
              setMessageThreadId(threadId);
              setIsMessagesOpen(true);
            }}
            onOpenMessages={() => {
              setMessageDeviceTarget(null);
              setMessageThreadId(null);
              setIsMessagesOpen(true);
            }}
            onUpdateDevice={async (deviceId, updates) => {
              await updateDeviceOwnerSettings(deviceId, updates);
              showToast('Device availability and pricing updated.');
            }}
            onDeleteDevice={async (deviceId) => {
              await deleteDeviceListing(deviceId);
              showToast('Listing removed.');
            }}
            onUpdateRentalStatus={async (rental, status) => {
              await updateRentalStatus(rental, status, user?.uid);
              showToast(`Rental marked ${status}.`);
            }}
            onUpdatePurchaseStatus={async (purchaseId, status) => {
              await updatePurchaseStatus(purchaseId, status);
              showToast(`Order marked ${status}.`);
            }}
          />
        )}
      </main>

      <footer className="bg-[#F6F6F3] border-t border-zinc-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-10 border-b border-zinc-200">
            <div className="md:col-span-5 space-y-3">
              <p className="font-display text-lg font-bold tracking-tight text-zinc-900">
                Volt &amp; Lease
              </p>
              <p className="text-sm text-zinc-600 max-w-sm leading-relaxed">
                Curated electronics marketplace to buy, rent by the day, and host studio-grade hardware with transparent INR pricing and private buyer-seller messaging.
              </p>
            </div>

            <div className="md:col-span-3 space-y-2.5 text-xs">
              <p className="font-semibold text-zinc-900">Storefront</p>
              <ul className="space-y-2 text-zinc-600">
                <li>
                  <button
                    type="button"
                    onClick={() => handleNavigateCatalog('all')}
                    className="hover:text-zinc-900 cursor-pointer"
                  >
                    All Electronic Devices
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleNavigateCatalog('buy')}
                    className="hover:text-zinc-900 cursor-pointer"
                  >
                    Buy Hardware
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleNavigateCatalog('rent')}
                    className="hover:text-zinc-900 cursor-pointer"
                  >
                    Rent Daily Gear
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setIsWishlistOpen(true)}
                    className="hover:text-zinc-900 cursor-pointer"
                  >
                    Saved Wishlist ({activeWishlist.length})
                  </button>
                </li>
              </ul>
            </div>

            <div className="md:col-span-4 space-y-2.5 text-xs">
              <p className="font-semibold text-zinc-900">Member Exchange</p>
              <ul className="space-y-2 text-zinc-600">
                <li>
                  <button
                    type="button"
                    onClick={handleOpenUpload}
                    className="hover:text-zinc-900 cursor-pointer"
                  >
                    List Your Device
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => {
                      setIsNotificationsOpen(true);
                      handleMarkAllAlertsSeen();
                    }}
                    className="hover:text-zinc-900 cursor-pointer"
                  >
                    Live Upload Alerts
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => {
                      setMessageDeviceTarget(null);
                      setMessageThreadId(null);
                      setIsMessagesOpen(true);
                    }}
                    className="hover:text-zinc-900 cursor-pointer"
                  >
                    Safe Direct Messages
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setActiveSection('dashboard')}
                    className="hover:text-zinc-900 cursor-pointer"
                  >
                    Owner Availability Dashboard
                  </button>
                </li>
              </ul>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-zinc-500">
            <p>
              Volt &amp; Lease Hardware Exchange · Free insured shipping on purchases over ₹25,000
            </p>
            <p className="font-medium text-zinc-700">
              Project by KARNATI THILAK GOUD · Scolar No.: <span className="font-mono tabular-nums">26U010145</span>
            </p>
          </div>
        </div>
      </footer>

      {selectedDevice && (
        <DeviceDetailModal
          key={selectedDevice.id}
          device={selectedDevice}
          user={user}
          isWishlisted={wishlistedDeviceIds.has(selectedDevice.id)}
          onClose={() => setSelectedDeviceId(null)}
          onAddToBag={handleAddToBag}
          onToggleWishlist={handleToggleWishlist}
          onConfirmRental={async (device, startDate, endDate) => {
            if (!user) throw new Error('Please sign in first.');
            const rec = await bookDeviceRental(user, device, startDate, endDate);
            showToast(`Rental booked for ${device.title}.`);
            return rec;
          }}
          onContactSeller={(d) => void handleContactSeller(d)}
          onOpenInbox={() => {
            setMessageDeviceTarget(null);
            setMessageThreadId(null);
            setIsMessagesOpen(true);
          }}
          onSignInRequest={handleSignIn}
        />
      )}

      {isUploadOpen && user && (
        <UploadDeviceModal
          onClose={() => setIsUploadOpen(false)}
          onSubmitDevice={async (payload) => {
            await createDeviceListing(user, payload);
            showToast('Your electronic device is now live and alerts have been sent.');
          }}
        />
      )}

      <BagDrawer
        isOpen={isBagOpen}
        user={user}
        items={cart}
        onClose={() => setIsBagOpen(false)}
        onUpdateQty={handleUpdateBagQty}
        onRemoveItem={handleRemoveBagItem}
        onCheckout={async (shipping) => {
          if (!user) throw new Error('Please sign in first.');
          const orders = await checkoutPurchaseCart(user, cart, shipping);
          setCart([]);
          showToast('Purchase order confirmed.');
          return orders;
        }}
        onSignInRequest={handleSignIn}
      />

      <WishlistDrawer
        isOpen={isWishlistOpen}
        items={activeWishlist}
        devices={devices}
        onClose={() => setIsWishlistOpen(false)}
        onSelectDevice={(deviceId) => setSelectedDeviceId(deviceId)}
        onAddToBag={handleAddToBag}
        onRemoveWishlist={(deviceId) => {
          const target = devices.find((d) => d.id === deviceId);
          if (target) {
            void handleToggleWishlist(target);
          } else if (!user) {
            setGuestWishlist((prev) => {
              const next = prev.filter((w) => w.deviceId !== deviceId);
              try {
                localStorage.setItem(GUEST_WISHLIST_KEY, JSON.stringify(next));
              } catch {
                // ignore
              }
              return next;
            });
          }
        }}
      />

      <NotificationsDrawer
        isOpen={isNotificationsOpen}
        user={user}
        notifications={notifications}
        devices={devices}
        lastSeenMs={lastSeenNotifMs}
        browserPermission={browserNotifPermission}
        onClose={() => setIsNotificationsOpen(false)}
        onMarkAllSeen={handleMarkAllAlertsSeen}
        onEnableBrowserAlerts={() => void handleEnableBrowserAlerts()}
        onInspectDevice={(deviceId) => setSelectedDeviceId(deviceId)}
        onContactSeller={(d) => void handleContactSeller(d)}
      />

      <MessagesDrawer
        isOpen={isMessagesOpen}
        user={user}
        threads={allThreads}
        devices={devices}
        initialDeviceTarget={messageDeviceTarget}
        initialThreadId={messageThreadId}
        onClose={() => {
          setIsMessagesOpen(false);
          setMessageDeviceTarget(null);
          setMessageThreadId(null);
        }}
        onSignInRequest={() => void handleSignIn()}
        onOpenDevice={(deviceId) => setSelectedDeviceId(deviceId)}
        onMessageSent={(msg) => showToast(msg)}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MarketplaceContent />
    </ErrorBoundary>
  );
}
