import { User } from 'firebase/auth';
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
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { LEGACY_USD_SEED_IDS, SEED_DEVICES } from '../data/catalogSeed';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  AvailabilityStatus,
  CartItem,
  DeviceItem,
  DeviceNotification,
  InquiryMessage,
  InquiryThread,
  PurchaseRecord,
  PurchaseStatus,
  RentalRecord,
  RentalStatus,
  VALIDATION_LIMITS,
  WishlistItem,
} from '../types/marketplace';
import { calculateRentalQuote, enumerateDateRange } from '../utils/imageCompress';

function stripDeviceForWrite(device: Omit<DeviceItem, 'id' | 'createdAt' | 'updatedAt'>) {
  return {
    title: device.title.trim().slice(0, VALIDATION_LIMITS.TITLE_MAX),
    brand: device.brand.trim().slice(0, VALIDATION_LIMITS.BRAND_MAX),
    category: device.category,
    condition: device.condition,
    description: device.description.trim().slice(0, VALIDATION_LIMITS.DESCRIPTION_MAX),
    specs: device.specs
      .map((s) => s.trim().slice(0, VALIDATION_LIMITS.SPEC_MAX_LENGTH))
      .filter(Boolean)
      .slice(0, VALIDATION_LIMITS.SPECS_MAX_ITEMS),
    imageUrl: device.imageUrl.trim().slice(0, VALIDATION_LIMITS.IMAGE_URL_MAX),
    originalPrice: Math.min(Math.max(1, Number(device.originalPrice)), VALIDATION_LIMITS.ORIGINAL_PRICE_MAX),
    buyPrice: Math.min(Math.max(0, Number(device.buyPrice)), VALIDATION_LIMITS.ORIGINAL_PRICE_MAX),
    rentPricePerDay: Math.min(Math.max(1, Number(device.rentPricePerDay)), VALIDATION_LIMITS.RENT_PRICE_MAX),
    forSale: Boolean(device.forSale),
    forRent: Boolean(device.forRent),
    availabilityStatus: device.availabilityStatus,
    stock: Math.min(Math.max(0, Math.floor(Number(device.stock))), VALIDATION_LIMITS.STOCK_MAX),
    blockedDates: device.blockedDates.slice(0, VALIDATION_LIMITS.BLOCKED_DATES_MAX),
    ownerId: device.ownerId,
    ownerName: device.ownerName.trim().slice(0, 100) || 'Hardware Owner',
  };
}

export async function syncUserProfile(user: User): Promise<void> {
  const userRef = doc(db, 'users', user.uid);
  const path = `users/${user.uid}`;
  try {
    const existingSnap = await getDoc(userRef);
    const displayName = (user.displayName || user.email?.split('@')[0] || 'Hardware Member').slice(0, 100);
    const email = (user.email || '').slice(0, 160);
    const photoURL = user.photoURL ? user.photoURL.slice(0, 1000) : '';

    if (!existingSnap.exists()) {
      await setDoc(userRef, {
        uid: user.uid,
        displayName,
        email,
        ...(photoURL ? { photoURL } : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(userRef, {
        displayName,
        email,
        ...(photoURL ? { photoURL } : {}),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function ensureSeedDeviceInFirestore(deviceId: string): Promise<void> {
  const seed = SEED_DEVICES.find((d) => d.id === deviceId);
  if (!seed) return;
  const deviceRef = doc(db, 'devices', seed.id);
  try {
    const snap = await getDoc(deviceRef);
    if (!snap.exists()) {
      const { id: _id, createdAt: _c, updatedAt: _u, ...rest } = seed;
      await setDoc(deviceRef, {
        ...stripDeviceForWrite(rest),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `devices/${deviceId}`);
  }
}

export async function seedMissingCatalogDevices(): Promise<void> {
  for (const seed of SEED_DEVICES) {
    await ensureSeedDeviceInFirestore(seed.id);
  }
}

export function subscribeToDevices(
  onData: (devices: DeviceItem[], meta: { fromCache: boolean }) => void,
  onError?: (message: string) => void
): () => void {
  const q = query(collection(db, 'devices'), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    { includeMetadataChanges: true },
    (snapshot) => {
      const firestoreDevices: DeviceItem[] = snapshot.docs
        .filter((docSnap) => !LEGACY_USD_SEED_IDS.has(docSnap.id))
        .map((docSnap) => {
          const data = docSnap.data();
          return {
            id: docSnap.id,
            title: data.title,
            brand: data.brand,
            category: data.category,
            condition: data.condition,
            description: data.description,
            specs: Array.isArray(data.specs) ? data.specs : [],
            imageUrl: data.imageUrl,
            originalPrice: Number(data.originalPrice),
            buyPrice: Number(data.buyPrice),
            rentPricePerDay: Number(data.rentPricePerDay),
            forSale: Boolean(data.forSale),
            forRent: Boolean(data.forRent),
            availabilityStatus: data.availabilityStatus as AvailabilityStatus,
            stock: Number(data.stock),
            blockedDates: Array.isArray(data.blockedDates) ? data.blockedDates : [],
            ownerId: data.ownerId,
            ownerName: data.ownerName,
            createdAt: data.createdAt,
            updatedAt: data.updatedAt,
          };
        });

      const existingIds = new Set(firestoreDevices.map((d) => d.id));
      const merged = [
        ...firestoreDevices,
        ...SEED_DEVICES.filter((seed) => !existingIds.has(seed.id)),
      ];
      onData(merged, { fromCache: snapshot.metadata.fromCache });
    },
    (error) => {
      if (onError) {
        onError(error.message);
        return;
      }
      handleFirestoreError(error, OperationType.LIST, 'devices');
    }
  );
}

export function subscribeToRentalsByRole(
  uid: string,
  roleField: 'renterId' | 'ownerId',
  onData: (rentals: RentalRecord[]) => void
): () => void {
  const q = query(collection(db, 'rentals'), where(roleField, '==', uid));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: RentalRecord[] = snapshot.docs
        .map((docSnap) => {
          const data = docSnap.data();
          return {
            id: docSnap.id,
            deviceId: data.deviceId,
            deviceTitle: data.deviceTitle,
            deviceImage: data.deviceImage,
            renterId: data.renterId,
            renterName: data.renterName,
            ownerId: data.ownerId,
            ownerName: data.ownerName,
            startDate: data.startDate,
            endDate: data.endDate,
            days: Number(data.days),
            rentPricePerDay: Number(data.rentPricePerDay),
            depositAmount: Number(data.depositAmount),
            totalAmount: Number(data.totalAmount),
            status: data.status as RentalStatus,
            createdAt: data.createdAt,
            updatedAt: data.updatedAt,
          };
        })
        .sort((a, b) => (b.startDate > a.startDate ? 1 : -1));
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'rentals');
    }
  );
}

export function subscribeToPurchasesByRole(
  uid: string,
  roleField: 'buyerId' | 'ownerId',
  onData: (purchases: PurchaseRecord[]) => void
): () => void {
  const q = query(collection(db, 'purchases'), where(roleField, '==', uid));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: PurchaseRecord[] = snapshot.docs
        .map((docSnap) => {
          const data = docSnap.data();
          return {
            id: docSnap.id,
            deviceId: data.deviceId,
            deviceTitle: data.deviceTitle,
            deviceImage: data.deviceImage,
            buyerId: data.buyerId,
            buyerName: data.buyerName,
            ownerId: data.ownerId,
            quantity: Number(data.quantity),
            unitPrice: Number(data.unitPrice),
            totalAmount: Number(data.totalAmount),
            paymentMethod: data.paymentMethod,
            shippingName: data.shippingName,
            shippingAddress: data.shippingAddress,
            shippingCity: data.shippingCity,
            shippingPostalCode: data.shippingPostalCode,
            shippingPhone: data.shippingPhone,
            status: data.status as PurchaseStatus,
            createdAt: data.createdAt,
            updatedAt: data.updatedAt,
          };
        })
        .reverse();
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'purchases');
    }
  );
}

export async function createDeviceListing(
  user: User,
  payload: Omit<DeviceItem, 'id' | 'ownerId' | 'ownerName' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const deviceId = `dev_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const notificationId = `notif_${deviceId}`.slice(0, 128);
  const deviceRef = doc(db, 'devices', deviceId);
  const notificationRef = doc(db, 'notifications', notificationId);
  const ownerName = (user.displayName || user.email?.split('@')[0] || 'Verified Owner').slice(0, 100);
  const cleanDevice = stripDeviceForWrite({
    ...payload,
    ownerId: user.uid,
    ownerName,
  });

  try {
    const batch = writeBatch(db);
    batch.set(deviceRef, {
      ...cleanDevice,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(notificationRef, {
      deviceId,
      deviceTitle: cleanDevice.title,
      deviceBrand: cleanDevice.brand,
      deviceImage: cleanDevice.imageUrl,
      originalPrice: cleanDevice.originalPrice,
      buyPrice: cleanDevice.buyPrice,
      rentPricePerDay: cleanDevice.rentPricePerDay,
      forSale: cleanDevice.forSale,
      forRent: cleanDevice.forRent,
      ownerId: user.uid,
      ownerName,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    return deviceId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `devices/${deviceId}`);
  }
}

export async function updateDeviceOwnerSettings(
  deviceId: string,
  updates: Partial<
    Pick<
      DeviceItem,
      | 'title'
      | 'brand'
      | 'category'
      | 'condition'
      | 'description'
      | 'specs'
      | 'imageUrl'
      | 'originalPrice'
      | 'buyPrice'
      | 'rentPricePerDay'
      | 'forSale'
      | 'forRent'
      | 'availabilityStatus'
      | 'stock'
      | 'blockedDates'
    >
  >
): Promise<void> {
  const deviceRef = doc(db, 'devices', deviceId);
  try {
    const cleanUpdates: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (updates.title !== undefined) {
      cleanUpdates.title = updates.title.trim().slice(0, VALIDATION_LIMITS.TITLE_MAX);
    }
    if (updates.brand !== undefined) {
      cleanUpdates.brand = updates.brand.trim().slice(0, VALIDATION_LIMITS.BRAND_MAX);
    }
    if (updates.category !== undefined) cleanUpdates.category = updates.category;
    if (updates.condition !== undefined) cleanUpdates.condition = updates.condition;
    if (updates.description !== undefined) {
      cleanUpdates.description = updates.description.trim().slice(0, VALIDATION_LIMITS.DESCRIPTION_MAX);
    }
    if (updates.specs !== undefined) {
      cleanUpdates.specs = updates.specs
        .map((s) => s.trim().slice(0, VALIDATION_LIMITS.SPEC_MAX_LENGTH))
        .filter(Boolean)
        .slice(0, VALIDATION_LIMITS.SPECS_MAX_ITEMS);
    }
    if (updates.imageUrl !== undefined) {
      cleanUpdates.imageUrl = updates.imageUrl.trim().slice(0, VALIDATION_LIMITS.IMAGE_URL_MAX);
    }
    if (updates.originalPrice !== undefined) {
      cleanUpdates.originalPrice = Math.min(Math.max(1, Number(updates.originalPrice)), VALIDATION_LIMITS.ORIGINAL_PRICE_MAX);
    }
    if (updates.buyPrice !== undefined) {
      cleanUpdates.buyPrice = Math.min(Math.max(0, Number(updates.buyPrice)), VALIDATION_LIMITS.ORIGINAL_PRICE_MAX);
    }
    if (updates.rentPricePerDay !== undefined) {
      cleanUpdates.rentPricePerDay = Math.min(Math.max(1, Number(updates.rentPricePerDay)), VALIDATION_LIMITS.RENT_PRICE_MAX);
    }
    if (updates.forSale !== undefined) cleanUpdates.forSale = Boolean(updates.forSale);
    if (updates.forRent !== undefined) cleanUpdates.forRent = Boolean(updates.forRent);
    if (updates.availabilityStatus !== undefined) cleanUpdates.availabilityStatus = updates.availabilityStatus;
    if (updates.stock !== undefined) {
      cleanUpdates.stock = Math.min(Math.max(0, Math.floor(Number(updates.stock))), VALIDATION_LIMITS.STOCK_MAX);
    }
    if (updates.blockedDates !== undefined) {
      cleanUpdates.blockedDates = updates.blockedDates.slice(0, VALIDATION_LIMITS.BLOCKED_DATES_MAX);
    }

    await updateDoc(deviceRef, cleanUpdates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `devices/${deviceId}`);
  }
}

export async function deleteDeviceListing(deviceId: string): Promise<void> {
  const deviceRef = doc(db, 'devices', deviceId);
  const notifRef = doc(db, 'notifications', `notif_${deviceId}`.slice(0, 128));
  try {
    const notifSnap = await getDoc(notifRef);
    const batch = writeBatch(db);
    batch.delete(deviceRef);
    if (notifSnap.exists()) {
      batch.delete(notifRef);
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `devices/${deviceId}`);
  }
}

export async function bookDeviceRental(
  user: User,
  device: DeviceItem,
  startDate: string,
  endDate: string
): Promise<RentalRecord> {
  await ensureSeedDeviceInFirestore(device.id);

  const deviceRef = doc(db, 'devices', device.id);
  const liveSnap = await getDoc(deviceRef);
  const liveData = liveSnap.exists() ? liveSnap.data() : null;

  const liveRentRate = liveData ? Number(liveData.rentPricePerDay) : device.rentPricePerDay;
  const liveOriginalPrice = liveData ? Number(liveData.originalPrice) : device.originalPrice;
  const liveBlockedDates: string[] = liveData && Array.isArray(liveData.blockedDates)
    ? liveData.blockedDates
    : device.blockedDates || [];
  const liveStatus = liveData ? liveData.availabilityStatus : device.availabilityStatus;
  const liveForRent = liveData ? Boolean(liveData.forRent) : device.forRent;

  if (!liveForRent || liveStatus !== 'available') {
    throw new Error('This device is currently unavailable for rental bookings.');
  }

  const quote = calculateRentalQuote(
    startDate,
    endDate,
    liveRentRate,
    liveOriginalPrice,
    VALIDATION_LIMITS.RENTAL_DAYS_MAX
  );

  if (!quote.isValidRange || quote.dates.length === 0) {
    throw new Error('Select a valid rental period between 1 and 90 days.');
  }

  const existingBlocked = new Set(liveBlockedDates);
  const conflict = quote.dates.find((d) => existingBlocked.has(d));
  if (conflict) {
    throw new Error(`Date ${conflict} is already reserved or blocked by the owner.`);
  }

  const mergedBlocked = Array.from(new Set([...liveBlockedDates, ...quote.dates])).slice(
    0,
    VALIDATION_LIMITS.BLOCKED_DATES_MAX
  );

  const rentalId = `rent_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const renterName = (user.displayName || user.email?.split('@')[0] || 'Verified Renter').slice(0, 100);

  const batch = writeBatch(db);
  const rentalRef = doc(db, 'rentals', rentalId);

  const rentalPayload = {
    deviceId: device.id,
    deviceTitle: device.title.slice(0, 100),
    deviceImage: device.imageUrl.slice(0, VALIDATION_LIMITS.IMAGE_URL_MAX),
    renterId: user.uid,
    renterName,
    ownerId: liveData?.ownerId || device.ownerId,
    ownerName: String(liveData?.ownerName || device.ownerName).slice(0, 100),
    startDate,
    endDate,
    days: quote.days,
    rentPricePerDay: liveRentRate,
    depositAmount: quote.depositAmount,
    totalAmount: quote.totalAmount,
    status: 'active' as RentalStatus,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  batch.set(rentalRef, rentalPayload);
  batch.update(deviceRef, {
    blockedDates: mergedBlocked,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return {
      id: rentalId,
      ...rentalPayload,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `rentals/${rentalId}`);
  }
}

export async function checkoutPurchaseCart(
  user: User,
  cartItems: CartItem[],
  shipping: {
    shippingName: string;
    shippingAddress: string;
    shippingCity: string;
    shippingPostalCode: string;
    shippingPhone: string;
    paymentMethod: 'card' | 'cod';
  }
): Promise<PurchaseRecord[]> {
  if (cartItems.length === 0) {
    throw new Error('Your bag is empty.');
  }

  for (const item of cartItems) {
    await ensureSeedDeviceInFirestore(item.device.id);
  }

  const buyerName = (user.displayName || user.email?.split('@')[0] || 'Verified Buyer').slice(0, 100);
  const batch = writeBatch(db);
  const createdOrders: PurchaseRecord[] = [];

  for (const item of cartItems) {
    const deviceSnap = await getDoc(doc(db, 'devices', item.device.id));
    const currentStock = deviceSnap.exists() ? Number(deviceSnap.data().stock) : item.device.stock;
    if (currentStock < item.quantity) {
      throw new Error(`Insufficient stock for ${item.device.title}. Only ${currentStock} left.`);
    }

    const nextStock = Math.max(0, currentStock - item.quantity);
    const unitPrice = item.device.buyPrice > 0 ? item.device.buyPrice : item.device.originalPrice;
    const totalAmount = unitPrice * item.quantity;
    const purchaseId = `ord_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    const orderPayload = {
      deviceId: item.device.id,
      deviceTitle: item.device.title.slice(0, 100),
      deviceImage: item.device.imageUrl.slice(0, VALIDATION_LIMITS.IMAGE_URL_MAX),
      buyerId: user.uid,
      buyerName,
      ownerId: item.device.ownerId,
      quantity: item.quantity,
      unitPrice,
      totalAmount,
      paymentMethod: shipping.paymentMethod,
      shippingName: shipping.shippingName.trim().slice(0, VALIDATION_LIMITS.SHIPPING_NAME_MAX),
      shippingAddress: shipping.shippingAddress.trim().slice(0, VALIDATION_LIMITS.SHIPPING_ADDRESS_MAX),
      shippingCity: shipping.shippingCity.trim().slice(0, VALIDATION_LIMITS.SHIPPING_CITY_MAX),
      shippingPostalCode: shipping.shippingPostalCode.trim().slice(0, VALIDATION_LIMITS.SHIPPING_POSTAL_MAX),
      shippingPhone: shipping.shippingPhone.trim().slice(0, VALIDATION_LIMITS.SHIPPING_PHONE_MAX),
      status: 'confirmed' as PurchaseStatus,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    batch.set(doc(db, 'purchases', purchaseId), orderPayload);
    batch.update(doc(db, 'devices', item.device.id), {
      stock: nextStock,
      availabilityStatus: nextStock === 0 ? 'sold' : 'available',
      updatedAt: serverTimestamp(),
    });

    createdOrders.push({
      id: purchaseId,
      ...orderPayload,
    });
  }

  try {
    await batch.commit();
    return createdOrders;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'purchases');
  }
}

export async function updateRentalStatus(
  rental: RentalRecord,
  status: 'completed' | 'cancelled',
  currentUserId?: string
): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'rentals', rental.id), {
      status,
      updatedAt: serverTimestamp(),
    });

    if (currentUserId && rental.ownerId === currentUserId) {
      const deviceSnap = await getDoc(doc(db, 'devices', rental.deviceId));
      if (deviceSnap.exists()) {
        const existingDates: string[] = Array.isArray(deviceSnap.data().blockedDates)
          ? deviceSnap.data().blockedDates
          : [];
        const datesToFree = new Set(enumerateDateRange(rental.startDate, rental.endDate));
        const remainingDates = existingDates.filter((d) => !datesToFree.has(d));
        batch.update(doc(db, 'devices', rental.deviceId), {
          blockedDates: remainingDates,
          updatedAt: serverTimestamp(),
        });
      }
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rentals/${rental.id}`);
  }
}

export async function updatePurchaseStatus(
  purchaseId: string,
  status: 'shipped' | 'delivered'
): Promise<void> {
  try {
    await updateDoc(doc(db, 'purchases', purchaseId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `purchases/${purchaseId}`);
  }
}

export function subscribeToWishlist(
  uid: string,
  onData: (items: WishlistItem[]) => void
): () => void {
  const q = query(collection(db, 'wishlists'), where('userId', '==', uid));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: WishlistItem[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data();
        return {
          id: docSnap.id,
          userId: data.userId,
          deviceId: data.deviceId,
          deviceTitle: data.deviceTitle,
          deviceBrand: data.deviceBrand,
          deviceImage: data.deviceImage,
          originalPrice: Number(data.originalPrice),
          rentPricePerDay: Number(data.rentPricePerDay),
          createdAt: data.createdAt,
        };
      });
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'wishlists');
    }
  );
}

export async function toggleWishlistItemInFirestore(
  user: User,
  device: DeviceItem,
  currentlySaved: boolean
): Promise<void> {
  const wishId = `${user.uid}_${device.id}`.slice(0, 128);
  const wishRef = doc(db, 'wishlists', wishId);

  try {
    if (currentlySaved) {
      await deleteDoc(wishRef);
      return;
    }

    await ensureSeedDeviceInFirestore(device.id);
    await setDoc(wishRef, {
      userId: user.uid,
      deviceId: device.id,
      deviceTitle: device.title.trim().slice(0, 100),
      deviceBrand: device.brand.trim().slice(0, 50),
      deviceImage: device.imageUrl.trim().slice(0, VALIDATION_LIMITS.IMAGE_URL_MAX),
      originalPrice: Math.min(Math.max(1, Number(device.originalPrice)), VALIDATION_LIMITS.ORIGINAL_PRICE_MAX),
      rentPricePerDay: Math.min(Math.max(1, Number(device.rentPricePerDay)), VALIDATION_LIMITS.RENT_PRICE_MAX),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `wishlists/${wishId}`);
  }
}

export function getTimestampMillis(ts: unknown): number {
  if (!ts) return 0;
  if (ts instanceof Timestamp) return ts.toMillis();
  if (typeof ts === 'object' && ts !== null && 'toMillis' in ts && typeof (ts as { toMillis: () => number }).toMillis === 'function') {
    return (ts as { toMillis: () => number }).toMillis();
  }
  if (typeof ts === 'object' && ts !== null && 'seconds' in ts && typeof (ts as { seconds: number }).seconds === 'number') {
    return (ts as { seconds: number }).seconds * 1000;
  }
  return 0;
}

export function subscribeToNotifications(
  onData: (notifications: DeviceNotification[], newlyAdded: DeviceNotification[]) => void,
  onError?: (message: string) => void
): () => void {
  let initialSnapshotHandled = false;
  const q = query(collection(db, 'notifications'), orderBy('createdAt', 'desc'), limit(25));
  return onSnapshot(
    q,
    (snapshot) => {
      const all: DeviceNotification[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data();
        return {
          id: docSnap.id,
          deviceId: data.deviceId,
          deviceTitle: data.deviceTitle,
          deviceBrand: data.deviceBrand,
          deviceImage: data.deviceImage,
          originalPrice: Number(data.originalPrice),
          buyPrice: Number(data.buyPrice || 0),
          rentPricePerDay: Number(data.rentPricePerDay),
          forSale: Boolean(data.forSale),
          forRent: Boolean(data.forRent),
          ownerId: data.ownerId,
          ownerName: data.ownerName,
          createdAt: data.createdAt,
        };
      });

      const newlyAdded: DeviceNotification[] = [];
      if (initialSnapshotHandled) {
        for (const change of snapshot.docChanges()) {
          if (change.type === 'added') {
            const match = all.find((n) => n.id === change.doc.id);
            if (match) newlyAdded.push(match);
          }
        }
      } else {
        initialSnapshotHandled = true;
      }

      onData(all, newlyAdded);
    },
    (error) => {
      if (onError) {
        onError(error.message);
        return;
      }
      handleFirestoreError(error, OperationType.LIST, 'notifications');
    }
  );
}

export function buildInquiryThreadId(deviceId: string, buyerId: string): string {
  const safeDevice = deviceId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 60);
  const safeBuyer = buyerId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 60);
  return `${safeDevice}__${safeBuyer}`.slice(0, 128);
}

export function subscribeToThreadsByRole(
  uid: string,
  roleField: 'buyerId' | 'sellerId',
  onData: (threads: InquiryThread[]) => void
): () => void {
  const q = query(collection(db, 'threads'), where(roleField, '==', uid));
  return onSnapshot(
    q,
    (snapshot) => {
      const list: InquiryThread[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data();
        return {
          id: docSnap.id,
          deviceId: data.deviceId,
          deviceTitle: data.deviceTitle,
          deviceImage: data.deviceImage,
          devicePrice: Number(data.devicePrice),
          forSale: Boolean(data.forSale),
          buyerId: data.buyerId,
          buyerName: data.buyerName,
          sellerId: data.sellerId,
          sellerName: data.sellerName,
          lastMessage: data.lastMessage,
          lastSenderId: data.lastSenderId,
          createdAt: data.createdAt,
          updatedAt: data.updatedAt,
        };
      });
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'threads');
    }
  );
}

export function subscribeToThreadMessages(
  threadId: string,
  roleField: 'buyerId' | 'sellerId',
  uid: string,
  onData: (messages: InquiryMessage[]) => void
): () => void {
  const q = query(
    collection(db, 'threads', threadId, 'messages'),
    where(roleField, '==', uid)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list: InquiryMessage[] = snapshot.docs
        .map((docSnap) => {
          const data = docSnap.data();
          return {
            id: docSnap.id,
            threadId: data.threadId,
            buyerId: data.buyerId,
            sellerId: data.sellerId,
            senderId: data.senderId,
            senderName: data.senderName,
            text: data.text,
            createdAt: data.createdAt,
          };
        })
        .sort((a, b) => getTimestampMillis(a.createdAt) - getTimestampMillis(b.createdAt));
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, `threads/${threadId}/messages`);
    }
  );
}

export async function sendSafeInquiryMessage(
  user: User,
  params: {
    device: Pick<DeviceItem, 'id' | 'title' | 'imageUrl' | 'originalPrice' | 'buyPrice' | 'forSale' | 'ownerId' | 'ownerName'>;
    buyerId: string;
    buyerName: string;
    text: string;
  }
): Promise<string> {
  const trimmedText = params.text.trim().slice(0, VALIDATION_LIMITS.MESSAGE_MAX);
  if (trimmedText.length < VALIDATION_LIMITS.MESSAGE_MIN) {
    throw new Error('Please enter a message before sending.');
  }

  const { device, buyerId, buyerName } = params;
  if (buyerId === device.ownerId) {
    throw new Error('You cannot start a buyer inquiry with your own listing.');
  }
  if (user.uid !== buyerId && user.uid !== device.ownerId) {
    throw new Error('Only the buyer or seller can send messages in this conversation.');
  }

  const threadId = buildInquiryThreadId(device.id, buyerId);
  const threadRef = doc(db, 'threads', threadId);
  const messageId = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const messageRef = doc(db, 'threads', threadId, 'messages', messageId);

  const senderName = (
    user.displayName ||
    user.email?.split('@')[0] ||
    (user.uid === buyerId ? buyerName : device.ownerName) ||
    'Verified Member'
  ).slice(0, 100);

  const lastMessage = trimmedText.slice(0, VALIDATION_LIMITS.LAST_MESSAGE_MAX);

  try {
    const existingThread = await getDoc(threadRef);
    const batch = writeBatch(db);

    if (!existingThread.exists()) {
      if (user.uid !== buyerId) {
        throw new Error('Only the buyer can initiate an inquiry thread.');
      }
      const effectivePrice =
        device.forSale && device.buyPrice > 0 ? device.buyPrice : device.originalPrice;

      batch.set(threadRef, {
        deviceId: device.id,
        deviceTitle: device.title.trim().slice(0, 100),
        deviceImage: device.imageUrl.trim().slice(0, VALIDATION_LIMITS.IMAGE_URL_MAX),
        devicePrice: Math.min(Math.max(1, Number(effectivePrice)), VALIDATION_LIMITS.ORIGINAL_PRICE_MAX),
        forSale: Boolean(device.forSale),
        buyerId,
        buyerName: buyerName.trim().slice(0, 100) || 'Verified Buyer',
        sellerId: device.ownerId,
        sellerName: device.ownerName.trim().slice(0, 100) || 'Device Owner',
        lastMessage,
        lastSenderId: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.update(threadRef, {
        lastMessage,
        lastSenderId: user.uid,
        updatedAt: serverTimestamp(),
      });
    }

    batch.set(messageRef, {
      threadId,
      buyerId,
      sellerId: device.ownerId,
      senderId: user.uid,
      senderName,
      text: trimmedText,
      createdAt: serverTimestamp(),
    });

    await batch.commit();
    return threadId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `threads/${threadId}`);
  }
}

