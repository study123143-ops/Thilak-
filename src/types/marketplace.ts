export type DeviceCategory =
  | 'Laptops & Compute'
  | 'Cameras & Optics'
  | 'Audio & Studio'
  | 'Drones & Field'
  | 'Tablets & Display'
  | 'Gaming & VR';

export type DeviceCondition = 'Brand New' | 'Mint' | 'Like New' | 'Good';

export type AvailabilityStatus = 'available' | 'paused' | 'rented' | 'sold';

export type RentalStatus = 'active' | 'completed' | 'cancelled';

export type PurchaseStatus = 'confirmed' | 'shipped' | 'delivered';

export const DEVICE_CATEGORIES: DeviceCategory[] = [
  'Laptops & Compute',
  'Cameras & Optics',
  'Audio & Studio',
  'Drones & Field',
  'Tablets & Display',
  'Gaming & VR',
];

export const DEVICE_CONDITIONS: DeviceCondition[] = [
  'Brand New',
  'Mint',
  'Like New',
  'Good',
];

export const VALIDATION_LIMITS = {
  TITLE_MIN: 3,
  TITLE_MAX: 100,
  BRAND_MIN: 1,
  BRAND_MAX: 50,
  DESCRIPTION_MIN: 10,
  DESCRIPTION_MAX: 1000,
  SPECS_MAX_ITEMS: 8,
  SPEC_MAX_LENGTH: 80,
  IMAGE_URL_MAX: 300000,
  ORIGINAL_PRICE_MAX: 10000000,
  RENT_PRICE_MAX: 1000000,
  STOCK_MAX: 100,
  BLOCKED_DATES_MAX: 60,
  RENTAL_DAYS_MAX: 90,
  SHIPPING_NAME_MIN: 2,
  SHIPPING_NAME_MAX: 100,
  SHIPPING_ADDRESS_MIN: 5,
  SHIPPING_ADDRESS_MAX: 200,
  SHIPPING_CITY_MIN: 2,
  SHIPPING_CITY_MAX: 80,
  SHIPPING_POSTAL_MIN: 3,
  SHIPPING_POSTAL_MAX: 20,
  SHIPPING_PHONE_MIN: 6,
  SHIPPING_PHONE_MAX: 30,
  MESSAGE_MIN: 1,
  MESSAGE_MAX: 1000,
  LAST_MESSAGE_MAX: 200,
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  DATE_PATTERN: /^\d{4}-\d{2}-\d{2}$/,
} as const;

export interface DeviceItem {
  id: string;
  title: string;
  brand: string;
  category: DeviceCategory;
  condition: DeviceCondition;
  description: string;
  specs: string[];
  imageUrl: string;
  originalPrice: number;
  buyPrice: number;
  rentPricePerDay: number;
  forSale: boolean;
  forRent: boolean;
  availabilityStatus: AvailabilityStatus;
  stock: number;
  blockedDates: string[];
  ownerId: string;
  ownerName: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface RentalRecord {
  id: string;
  deviceId: string;
  deviceTitle: string;
  deviceImage: string;
  renterId: string;
  renterName: string;
  ownerId: string;
  ownerName: string;
  startDate: string;
  endDate: string;
  days: number;
  rentPricePerDay: number;
  depositAmount: number;
  totalAmount: number;
  status: RentalStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PurchaseRecord {
  id: string;
  deviceId: string;
  deviceTitle: string;
  deviceImage: string;
  buyerId: string;
  buyerName: string;
  ownerId: string;
  quantity: number;
  unitPrice: number;
  totalAmount: number;
  paymentMethod: 'card' | 'cod';
  shippingName: string;
  shippingAddress: string;
  shippingCity: string;
  shippingPostalCode: string;
  shippingPhone: string;
  status: PurchaseStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface WishlistItem {
  id: string;
  userId: string;
  deviceId: string;
  deviceTitle: string;
  deviceBrand: string;
  deviceImage: string;
  originalPrice: number;
  rentPricePerDay: number;
  createdAt?: unknown;
}

export interface DeviceNotification {
  id: string;
  deviceId: string;
  deviceTitle: string;
  deviceBrand: string;
  deviceImage: string;
  originalPrice: number;
  buyPrice: number;
  rentPricePerDay: number;
  forSale: boolean;
  forRent: boolean;
  ownerId: string;
  ownerName: string;
  createdAt?: unknown;
}

export interface InquiryThread {
  id: string;
  deviceId: string;
  deviceTitle: string;
  deviceImage: string;
  devicePrice: number;
  forSale: boolean;
  buyerId: string;
  buyerName: string;
  sellerId: string;
  sellerName: string;
  lastMessage: string;
  lastSenderId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface InquiryMessage {
  id: string;
  threadId: string;
  buyerId: string;
  sellerId: string;
  senderId: string;
  senderName: string;
  text: string;
  createdAt?: unknown;
}

export interface CartItem {
  device: DeviceItem;
  quantity: number;
}

export type AppSection = 'catalog' | 'dashboard';
export type ModeFilter = 'all' | 'buy' | 'rent' | 'available';

