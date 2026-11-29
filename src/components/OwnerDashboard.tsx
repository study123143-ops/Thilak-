import React, { useState } from 'react';
import { User } from 'firebase/auth';
import {
  Calendar,
  CheckCircle2,
  Edit3,
  LogOut,
  MessageSquare,
  PauseCircle,
  PlayCircle,
  Plus,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import {
  AvailabilityStatus,
  DeviceItem,
  InquiryThread,
  PurchaseRecord,
  RentalRecord,
  VALIDATION_LIMITS,
} from '../types/marketplace';
import { formatCurrency, getTodayIso } from '../utils/imageCompress';
import { DeviceImage } from './DeviceImage';

interface OwnerDashboardProps {
  user: User | null;
  myDevices: DeviceItem[];
  myRentals: RentalRecord[];
  incomingRentals: RentalRecord[];
  myPurchases: PurchaseRecord[];
  incomingPurchases: PurchaseRecord[];
  inquiryThreads: InquiryThread[];
  onSignIn: () => void;
  onSignOut: () => void;
  onOpenUpload: () => void;
  onOpenThread: (threadId: string) => void;
  onOpenMessages: () => void;
  onUpdateDevice: (
    deviceId: string,
    updates: Partial<
      Pick<
        DeviceItem,
        | 'originalPrice'
        | 'buyPrice'
        | 'rentPricePerDay'
        | 'availabilityStatus'
        | 'stock'
        | 'blockedDates'
        | 'forSale'
      >
    >
  ) => Promise<void>;
  onDeleteDevice: (deviceId: string) => Promise<void>;
  onUpdateRentalStatus: (rental: RentalRecord, status: 'completed' | 'cancelled') => Promise<void>;
  onUpdatePurchaseStatus: (purchaseId: string, status: 'shipped' | 'delivered') => Promise<void>;
}

export const OwnerDashboard: React.FC<OwnerDashboardProps> = ({
  user,
  myDevices,
  myRentals,
  incomingRentals,
  myPurchases,
  incomingPurchases,
  inquiryThreads,
  onSignIn,
  onSignOut,
  onOpenUpload,
  onOpenThread,
  onOpenMessages,
  onUpdateDevice,
  onDeleteDevice,
  onUpdateRentalStatus,
  onUpdatePurchaseStatus,
}) => {
  const [activeTab, setActiveTab] = useState<'listings' | 'incoming' | 'inquiries' | 'orders'>('listings');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editRentPrice, setEditRentPrice] = useState('');
  const [editOriginalPrice, setEditOriginalPrice] = useState('');
  const [editBuyPrice, setEditBuyPrice] = useState('');
  const [editStock, setEditStock] = useState('');
  const [blackoutDateInputs, setBlackoutDateInputs] = useState<Record<string, string>>({});
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  if (!user) {
    return (
      <section className="max-w-3xl mx-auto px-4 sm:px-6 py-20 text-center">
        <div className="bg-white border border-zinc-200 rounded-2xl p-10">
          <div className="w-12 h-12 rounded-xl bg-[#EFEFEA] border border-zinc-200 flex items-center justify-center mx-auto mb-5 text-zinc-900">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <h2 className="font-display text-2xl font-bold text-zinc-900 mb-3">
            Secure Hardware Dashboard
          </h2>
          <p className="text-sm text-zinc-600 max-w-md mx-auto leading-relaxed mb-7">
            Sign in with your verified Google account to upload electronic devices for rent, toggle live availability, block calendar dates, and track your rentals or purchases.
          </p>
          <button
            type="button"
            onClick={onSignIn}
            className="px-6 py-3 bg-blue-700 text-white text-sm font-semibold rounded-lg hover:bg-blue-800 transition-colors cursor-pointer"
          >
            Sign In with Google
          </button>
        </div>
      </section>
    );
  }

  const availableListingsCount = myDevices.filter(
    (d) => d.availabilityStatus === 'available'
  ).length;
  const activeIncomingCount = incomingRentals.filter((r) => r.status === 'active').length;

  const startEditing = (device: DeviceItem) => {
    setEditingId(device.id);
    setEditOriginalPrice(String(device.originalPrice));
    setEditRentPrice(String(device.rentPricePerDay));
    setEditBuyPrice(String(device.buyPrice));
    setEditStock(String(device.stock));
  };

  const saveEditing = async (device: DeviceItem) => {
    setBusyId(device.id);
    try {
      await onUpdateDevice(device.id, {
        originalPrice: Math.max(1, Number(editOriginalPrice) || device.originalPrice),
        rentPricePerDay: Math.max(1, Number(editRentPrice) || device.rentPricePerDay),
        buyPrice: device.forSale ? Math.max(1, Number(editBuyPrice) || device.buyPrice) : 0,
        stock: Math.max(0, Math.floor(Number(editStock) ?? device.stock)),
      });
      setEditingId(null);
    } finally {
      setBusyId(null);
    }
  };

  const toggleAvailability = async (device: DeviceItem) => {
    const nextStatus: AvailabilityStatus =
      device.availabilityStatus === 'available' ? 'paused' : 'available';
    setBusyId(device.id);
    try {
      await onUpdateDevice(device.id, { availabilityStatus: nextStatus });
    } finally {
      setBusyId(null);
    }
  };

  const handleAddBlackoutDate = async (device: DeviceItem) => {
    const dateVal = blackoutDateInputs[device.id];
    if (!dateVal || !VALIDATION_LIMITS.DATE_PATTERN.test(dateVal)) return;
    if (device.blockedDates.includes(dateVal)) return;
    if (device.blockedDates.length >= VALIDATION_LIMITS.BLOCKED_DATES_MAX) return;
    setBusyId(device.id);
    try {
      await onUpdateDevice(device.id, {
        blockedDates: [...device.blockedDates, dateVal].sort(),
      });
      setBlackoutDateInputs((prev) => ({ ...prev, [device.id]: '' }));
    } finally {
      setBusyId(null);
    }
  };

  const handleRemoveBlackoutDate = async (device: DeviceItem, dateToRemove: string) => {
    setBusyId(device.id);
    try {
      await onUpdateDevice(device.id, {
        blockedDates: device.blockedDates.filter((d) => d !== dateToRemove),
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* User Identity Header */}
      <div className="bg-white border border-zinc-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-zinc-500">
            Authenticated Owner Account · {user.email}
          </p>
          <h1 className="font-display text-2xl font-bold text-zinc-900 mt-1">
            {user.displayName || 'Hardware Dashboard'}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenMessages}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-white text-zinc-800 border border-zinc-200 text-sm font-medium rounded-lg hover:bg-zinc-50 transition-colors cursor-pointer"
          >
            <MessageSquare className="w-4 h-4 text-blue-700" />
            <span>Messages ({inquiryThreads.length})</span>
          </button>
          <button
            type="button"
            onClick={onOpenUpload}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-700 text-white text-sm font-semibold rounded-lg hover:bg-blue-800 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Upload Device</span>
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#F7F7F5] text-zinc-800 border border-zinc-200 text-sm font-medium rounded-lg hover:bg-zinc-200/70 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* 4-Column Tabular KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-zinc-200 rounded-xl p-5">
          <p className="text-xs font-medium text-zinc-500">My Listed Devices</p>
          <p className="font-mono text-2xl font-bold tabular-nums text-zinc-900 mt-1">
            {myDevices.length}
          </p>
        </div>
        <div className="bg-white border border-zinc-200 rounded-xl p-5">
          <p className="text-xs font-medium text-zinc-500">Live &amp; Available</p>
          <p className="font-mono text-2xl font-bold tabular-nums text-emerald-800 mt-1">
            {availableListingsCount}
          </p>
        </div>
        <div className="bg-white border border-zinc-200 rounded-xl p-5">
          <p className="text-xs font-medium text-zinc-500">Active Incoming Rentals</p>
          <p className="font-mono text-2xl font-bold tabular-nums text-blue-700 mt-1">
            {activeIncomingCount}
          </p>
        </div>
        <div className="bg-white border border-zinc-200 rounded-xl p-5">
          <p className="text-xs font-medium text-zinc-500">My Rentals &amp; Orders</p>
          <p className="font-mono text-2xl font-bold tabular-nums text-zinc-900 mt-1">
            {myRentals.length + myPurchases.length}
          </p>
        </div>
      </div>

      {/* Segmented Dashboard Tabs */}
      <div className="flex items-center gap-1 p-1 bg-[#EFEFEA] rounded-lg w-fit max-w-full overflow-x-auto">
        <button
          type="button"
          onClick={() => setActiveTab('listings')}
          className={`px-4 py-2 text-xs font-semibold rounded-md whitespace-nowrap cursor-pointer ${
            activeTab === 'listings'
              ? 'bg-white text-zinc-900 shadow-sm'
              : 'text-zinc-600 hover:text-zinc-900'
          }`}
        >
          My Listings &amp; Availability ({myDevices.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('incoming')}
          className={`px-4 py-2 text-xs font-semibold rounded-md whitespace-nowrap cursor-pointer ${
            activeTab === 'incoming'
              ? 'bg-white text-zinc-900 shadow-sm'
              : 'text-zinc-600 hover:text-zinc-900'
          }`}
        >
          Incoming Requests ({incomingRentals.length + incomingPurchases.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('inquiries')}
          className={`px-4 py-2 text-xs font-semibold rounded-md whitespace-nowrap cursor-pointer ${
            activeTab === 'inquiries'
              ? 'bg-white text-zinc-900 shadow-sm'
              : 'text-zinc-600 hover:text-zinc-900'
          }`}
        >
          Safe Inquiries ({inquiryThreads.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('orders')}
          className={`px-4 py-2 text-xs font-semibold rounded-md whitespace-nowrap cursor-pointer ${
            activeTab === 'orders'
              ? 'bg-white text-zinc-900 shadow-sm'
              : 'text-zinc-600 hover:text-zinc-900'
          }`}
        >
          My Rentals &amp; Purchases ({myRentals.length + myPurchases.length})
        </button>
      </div>

      {/* Tab 1: My Listed Devices & Availability Management */}
      {activeTab === 'listings' && (
        <div className="space-y-4">
          {myDevices.length === 0 ? (
            <div className="bg-white border border-zinc-200 rounded-xl p-12 text-center">
              <p className="text-base font-semibold text-zinc-900 mb-2">
                You have not listed any devices yet
              </p>
              <p className="text-sm text-zinc-500 max-w-md mx-auto mb-6">
                Upload your camera, laptop, audio interface, or drone to earn daily rental income while controlling availability dates.
              </p>
              <button
                type="button"
                onClick={onOpenUpload}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-zinc-900 text-white text-sm font-semibold rounded-lg hover:bg-zinc-800 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>List Your First Device</span>
              </button>
            </div>
          ) : (
            myDevices.map((device) => {
              const isEditing = editingId === device.id;
              const isAvailable = device.availabilityStatus === 'available';
              return (
                <div
                  key={device.id}
                  className="bg-white border border-zinc-200 rounded-xl p-5 flex flex-col lg:flex-row gap-6"
                >
                  <div className="w-full lg:w-52 aspect-[4/3] rounded-lg overflow-hidden bg-[#EFEFEA] border border-zinc-200 shrink-0">
                    <DeviceImage src={device.imageUrl} alt={device.title} />
                  </div>

                  <div className="flex-1 min-w-0 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div>
                        <p className="text-xs text-zinc-500">
                          {device.brand} · {device.category} · {device.condition}
                        </p>
                        <h3 className="font-display text-lg font-bold text-zinc-900 mt-0.5">
                          {device.title}
                        </h3>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={busyId === device.id}
                          onClick={() => toggleAvailability(device)}
                          className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                            isAvailable
                              ? 'bg-emerald-50 text-emerald-900 border-emerald-200 hover:bg-emerald-100'
                              : 'bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100'
                          }`}
                        >
                          {isAvailable ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Available · Pause</span>
                            </>
                          ) : (
                            <>
                              <PlayCircle className="w-3.5 h-3.5" />
                              <span>Paused · Set Available</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => (isEditing ? setEditingId(null) : startEditing(device))}
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-zinc-700 bg-[#F7F7F5] border border-zinc-200 rounded-lg hover:bg-zinc-200/70 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>{isEditing ? 'Cancel Edit' : 'Edit Pricing'}</span>
                        </button>

                        {confirmDeleteId === device.id ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={busyId === device.id}
                              onClick={() => onDeleteDevice(device.id)}
                              className="px-3 py-2 text-xs font-semibold text-white bg-red-700 rounded-lg hover:bg-red-800 cursor-pointer"
                            >
                              Confirm Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2.5 py-2 text-xs font-medium text-zinc-600 bg-zinc-100 rounded-lg cursor-pointer"
                            >
                              Keep
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(device.id)}
                            aria-label={`Delete ${device.title}`}
                            className="p-2 text-zinc-400 hover:text-red-700 border border-zinc-200 rounded-lg cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    {isEditing ? (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-[#F7F7F5] border border-zinc-200 rounded-lg p-3">
                        <div>
                          <label className="block text-[11px] font-medium text-zinc-600 mb-1">
                            Original (₹)
                          </label>
                          <input
                            type="number"
                            min={1}
                            value={editOriginalPrice}
                            onChange={(e) => setEditOriginalPrice(e.target.value)}
                            className="w-full px-2.5 py-1.5 text-sm bg-white border border-zinc-200 rounded-md font-mono tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium text-zinc-600 mb-1">
                            Rent (₹/day)
                          </label>
                          <input
                            type="number"
                            min={1}
                            value={editRentPrice}
                            onChange={(e) => setEditRentPrice(e.target.value)}
                            className="w-full px-2.5 py-1.5 text-sm bg-white border border-zinc-200 rounded-md font-mono tabular-nums"
                          />
                        </div>
                        {device.forSale && (
                          <div>
                            <label className="block text-[11px] font-medium text-zinc-600 mb-1">
                              Buy Price (₹)
                            </label>
                            <input
                              type="number"
                              min={1}
                              value={editBuyPrice}
                              onChange={(e) => setEditBuyPrice(e.target.value)}
                              className="w-full px-2.5 py-1.5 text-sm bg-white border border-zinc-200 rounded-md font-mono tabular-nums"
                            />
                          </div>
                        )}
                        <div>
                          <label className="block text-[11px] font-medium text-zinc-600 mb-1">
                            Stock
                          </label>
                          <input
                            type="number"
                            min={0}
                            value={editStock}
                            onChange={(e) => setEditStock(e.target.value)}
                            className="w-full px-2.5 py-1.5 text-sm bg-white border border-zinc-200 rounded-md font-mono tabular-nums"
                          />
                        </div>
                        <div className="col-span-full flex justify-end">
                          <button
                            type="button"
                            disabled={busyId === device.id}
                            onClick={() => saveEditing(device)}
                            className="px-4 py-1.5 bg-zinc-900 text-white text-xs font-semibold rounded-md hover:bg-zinc-800 cursor-pointer"
                          >
                            Save Changes
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center gap-6 text-xs font-mono tabular-nums text-zinc-700">
                        <span>Original: {formatCurrency(device.originalPrice)}</span>
                        <span className="text-blue-700 font-semibold">
                          Rent: {formatCurrency(device.rentPricePerDay)}/day
                        </span>
                        {device.forSale && <span>Buy: {formatCurrency(device.buyPrice)}</span>}
                        <span>Stock: {device.stock}</span>
                        <span className="font-sans text-zinc-500">
                          Status: {device.availabilityStatus}
                        </span>
                      </div>
                    )}

                    {/* Blackout / Unavailable Dates Manager */}
                    <div className="pt-3 border-t border-zinc-100">
                      <div className="flex flex-wrap items-center gap-2 mb-2">
                        <span className="text-xs font-medium text-zinc-700 inline-flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-zinc-500" />
                          Blocked / Unavailable Dates:
                        </span>
                        <input
                          type="date"
                          min={getTodayIso()}
                          value={blackoutDateInputs[device.id] || ''}
                          onChange={(e) =>
                            setBlackoutDateInputs((prev) => ({
                              ...prev,
                              [device.id]: e.target.value,
                            }))
                          }
                          className="px-2.5 py-1 text-xs bg-[#F7F7F5] border border-zinc-200 rounded-md font-mono tabular-nums"
                        />
                        <button
                          type="button"
                          onClick={() => handleAddBlackoutDate(device)}
                          className="px-2.5 py-1 text-xs font-medium bg-zinc-900 text-white rounded-md hover:bg-zinc-800 cursor-pointer"
                        >
                          Block Date
                        </button>
                      </div>
                      {device.blockedDates.length === 0 ? (
                        <p className="text-xs text-zinc-400">
                          No dates blocked — open for immediate rental booking.
                        </p>
                      ) : (
                        <div className="flex flex-wrap gap-2">
                          {device.blockedDates.map((d) => (
                            <span
                              key={d}
                              className="inline-flex items-center gap-1.5 text-xs font-mono tabular-nums text-zinc-700 bg-[#F7F7F5] border border-zinc-200 rounded-md px-2 py-1"
                            >
                              {d}
                              <button
                                type="button"
                                onClick={() => handleRemoveBlackoutDate(device, d)}
                                aria-label={`Unblock ${d}`}
                                className="text-zinc-400 hover:text-zinc-900 cursor-pointer"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Tab 2: Incoming Rental & Purchase Requests for Your Devices */}
      {activeTab === 'incoming' && (
        <div className="space-y-6">
          <div>
            <h3 className="font-display text-base font-bold text-zinc-900 mb-3">
              Incoming Rental Bookings ({incomingRentals.length})
            </h3>
            {incomingRentals.length === 0 ? (
              <p className="text-sm text-zinc-500 bg-white border border-zinc-200 rounded-xl p-6">
                No renters have booked your listed devices yet.
              </p>
            ) : (
              <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden divide-y divide-zinc-200">
                {incomingRentals.map((rental) => (
                  <div
                    key={rental.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div>
                      <p className="text-sm font-semibold text-zinc-900">{rental.deviceTitle}</p>
                      <p className="text-xs text-zinc-500 mt-0.5">
                        Renter: {rental.renterName} · {rental.startDate} to {rental.endDate} ({rental.days}d)
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-sm font-semibold tabular-nums text-zinc-900">
                        {formatCurrency(rental.totalAmount)}
                      </span>
                      <span className="text-xs font-medium text-zinc-600 capitalize">
                        {rental.status}
                      </span>
                      {rental.status === 'active' && (
                        <>
                          <button
                            type="button"
                            onClick={() => onUpdateRentalStatus(rental, 'completed')}
                            className="px-3 py-1.5 text-xs font-semibold bg-zinc-900 text-white rounded-md hover:bg-zinc-800 cursor-pointer"
                          >
                            Mark Returned
                          </button>
                          <button
                            type="button"
                            onClick={() => onUpdateRentalStatus(rental, 'cancelled')}
                            className="px-3 py-1.5 text-xs font-medium text-zinc-700 bg-[#F7F7F5] border border-zinc-200 rounded-md cursor-pointer"
                          >
                            Cancel
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <h3 className="font-display text-base font-bold text-zinc-900 mb-3">
              Incoming Sales Orders ({incomingPurchases.length})
            </h3>
            {incomingPurchases.length === 0 ? (
              <p className="text-sm text-zinc-500 bg-white border border-zinc-200 rounded-xl p-6">
                No direct purchase orders on your devices yet.
              </p>
            ) : (
              <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden divide-y divide-zinc-200">
                {incomingPurchases.map((ord) => (
                  <div
                    key={ord.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div>
                      <p className="text-sm font-semibold text-zinc-900">
                        {ord.quantity}× {ord.deviceTitle}
                      </p>
                      <p className="text-xs text-zinc-500 mt-0.5">
                        Ship to: {ord.shippingName}, {ord.shippingCity} ({ord.paymentMethod.toUpperCase()})
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-sm font-semibold tabular-nums text-zinc-900">
                        {formatCurrency(ord.totalAmount)}
                      </span>
                      <span className="text-xs font-medium text-zinc-600 capitalize">
                        {ord.status}
                      </span>
                      {ord.status === 'confirmed' && (
                        <button
                          type="button"
                          onClick={() => onUpdatePurchaseStatus(ord.id, 'shipped')}
                          className="px-3 py-1.5 text-xs font-semibold bg-zinc-900 text-white rounded-md cursor-pointer"
                        >
                          Mark Shipped
                        </button>
                      )}
                      {ord.status === 'shipped' && (
                        <button
                          type="button"
                          onClick={() => onUpdatePurchaseStatus(ord.id, 'delivered')}
                          className="px-3 py-1.5 text-xs font-semibold bg-emerald-800 text-white rounded-md cursor-pointer"
                        >
                          Mark Delivered
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 3: Safe Buyer & Seller Inquiries */}
      {activeTab === 'inquiries' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-display text-base font-bold text-zinc-900">
              Buyer &amp; Seller Conversations ({inquiryThreads.length})
            </h3>
            <span className="text-xs text-zinc-500">
              Private chat — personal email &amp; phone remain hidden
            </span>
          </div>

          {inquiryThreads.length === 0 ? (
            <div className="bg-white border border-zinc-200 rounded-xl p-10 text-center">
              <p className="text-sm font-semibold text-zinc-900 mb-1">No inquiry threads yet</p>
              <p className="text-xs text-zinc-500 max-w-md mx-auto">
                When a buyer contacts you about a device you uploaded—or when you message another owner—the conversation appears here in real time.
              </p>
            </div>
          ) : (
            <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden divide-y divide-zinc-200">
              {inquiryThreads.map((thread) => {
                const isBuyer = thread.buyerId === user.uid;
                const counterpart = isBuyer ? thread.sellerName : thread.buyerName;
                const needsReply = thread.lastSenderId !== user.uid;
                return (
                  <div
                    key={thread.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-14 h-12 rounded-md overflow-hidden bg-[#EFEFEA] border border-zinc-200 shrink-0">
                        <DeviceImage src={thread.deviceImage} alt={thread.deviceTitle} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs text-zinc-500">
                          {isBuyer ? 'Seller' : 'Buyer'}: {counterpart} ·{' '}
                          <span className="font-mono tabular-nums">
                            {formatCurrency(thread.devicePrice)}
                          </span>
                          {needsReply && (
                            <span className="ml-2 font-semibold text-blue-700">New message</span>
                          )}
                        </p>
                        <p className="text-sm font-semibold text-zinc-900 truncate mt-0.5">
                          {thread.deviceTitle}
                        </p>
                        <p className="text-xs text-zinc-500 truncate mt-0.5">
                          {thread.lastSenderId === user.uid ? 'You: ' : ''}
                          {thread.lastMessage}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onOpenThread(thread.id)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-zinc-900 text-white text-xs font-semibold rounded-lg hover:bg-zinc-800 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>Open Safe Chat</span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Tab 4: My Rentals & Purchases */}
      {activeTab === 'orders' && (
        <div className="space-y-6">
          <div>
            <h3 className="font-display text-base font-bold text-zinc-900 mb-3">
              Devices I Rented ({myRentals.length})
            </h3>
            {myRentals.length === 0 ? (
              <p className="text-sm text-zinc-500 bg-white border border-zinc-200 rounded-xl p-6">
                You have no rental reservations yet.
              </p>
            ) : (
              <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden divide-y divide-zinc-200">
                {myRentals.map((rental) => (
                  <div
                    key={rental.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-16 h-12 rounded-md overflow-hidden bg-[#EFEFEA] border border-zinc-200 shrink-0">
                        <DeviceImage src={rental.deviceImage} alt={rental.deviceTitle} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-zinc-900 truncate">
                          {rental.deviceTitle}
                        </p>
                        <p className="text-xs text-zinc-500 font-mono tabular-nums mt-0.5">
                          {rental.startDate} → {rental.endDate} ({rental.days}d @{' '}
                          {formatCurrency(rental.rentPricePerDay)}/day)
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-mono text-sm font-semibold tabular-nums text-zinc-900">
                        {formatCurrency(rental.totalAmount)}
                      </span>
                      <span
                        className={`text-xs font-medium capitalize inline-flex items-center gap-1 ${
                          rental.status === 'active'
                            ? 'text-emerald-800'
                            : rental.status === 'cancelled'
                            ? 'text-zinc-500'
                            : 'text-zinc-700'
                        }`}
                      >
                        {rental.status === 'active' ? (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        ) : (
                          <PauseCircle className="w-3.5 h-3.5" />
                        )}
                        {rental.status}
                      </span>
                      {rental.status === 'active' && (
                        <button
                          type="button"
                          onClick={() => onUpdateRentalStatus(rental, 'cancelled')}
                          className="px-3 py-1.5 text-xs font-medium text-zinc-700 bg-[#F7F7F5] border border-zinc-200 rounded-md hover:bg-zinc-200/70 cursor-pointer"
                        >
                          Cancel Rental
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <h3 className="font-display text-base font-bold text-zinc-900 mb-3">
              Devices I Purchased ({myPurchases.length})
            </h3>
            {myPurchases.length === 0 ? (
              <p className="text-sm text-zinc-500 bg-white border border-zinc-200 rounded-xl p-6">
                You have not purchased any devices yet.
              </p>
            ) : (
              <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden divide-y divide-zinc-200">
                {myPurchases.map((ord) => (
                  <div
                    key={ord.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-16 h-12 rounded-md overflow-hidden bg-[#EFEFEA] border border-zinc-200 shrink-0">
                        <DeviceImage src={ord.deviceImage} alt={ord.deviceTitle} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-zinc-900 truncate">
                          {ord.quantity}× {ord.deviceTitle}
                        </p>
                        <p className="text-xs text-zinc-500 mt-0.5 truncate">
                          {ord.shippingAddress}, {ord.shippingCity} ·{' '}
                          {ord.paymentMethod === 'cod' ? 'Cash on Delivery' : 'Card Paid'}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-mono text-sm font-semibold tabular-nums text-zinc-900">
                        {formatCurrency(ord.totalAmount)}
                      </span>
                      <span className="text-xs font-medium text-emerald-800 capitalize">
                        {ord.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
