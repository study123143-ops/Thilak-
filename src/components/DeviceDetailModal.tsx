import React, { useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Calendar,
  Check,
  CheckCircle2,
  Heart,
  MessageSquare,
  PauseCircle,
  Share2,
  ShieldCheck,
  ShoppingBag,
  X,
  XCircle,
} from 'lucide-react';
import { DeviceItem, RentalRecord, VALIDATION_LIMITS } from '../types/marketplace';
import {
  addDaysIso,
  calculateDateDaySpan,
  calculateRentalQuote,
  formatCurrency,
  getTodayIso,
} from '../utils/imageCompress';
import { DeviceImage } from './DeviceImage';

interface DeviceDetailModalProps {
  device: DeviceItem;
  user: User | null;
  isWishlisted: boolean;
  onClose: () => void;
  onAddToBag: (device: DeviceItem) => void;
  onToggleWishlist: (device: DeviceItem) => void;
  onConfirmRental: (
    device: DeviceItem,
    startDate: string,
    endDate: string
  ) => Promise<RentalRecord>;
  onContactSeller: (device: DeviceItem) => void;
  onOpenInbox: () => void;
  onSignInRequest: () => void;
}

export const DeviceDetailModal: React.FC<DeviceDetailModalProps> = ({
  device,
  user,
  isWishlisted,
  onClose,
  onAddToBag,
  onToggleWishlist,
  onConfirmRental,
  onContactSeller,
  onOpenInbox,
  onSignInRequest,
}) => {
  const defaultTab = device.forRent ? 'rent' : 'buy';
  const [activeTab, setActiveTab] = useState<'rent' | 'buy'>(defaultTab);
  const today = getTodayIso();
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(addDaysIso(today, 2));
  const [bookingStep, setBookingStep] = useState<'select' | 'confirm'>('select');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmedRental, setConfirmedRental] = useState<RentalRecord | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const handleCopyShareLink = async () => {
    try {
      const shareUrl = `${window.location.origin}${window.location.pathname}?device=${encodeURIComponent(device.id)}`;
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      // ignore clipboard errors
    }
  };

  const isAvailable = device.availabilityStatus === 'available';
  const isOwner = Boolean(user && user.uid === device.ownerId);
  const effectiveBuyPrice = device.buyPrice > 0 ? device.buyPrice : device.originalPrice;

  const rawDaySpan = useMemo(
    () => calculateDateDaySpan(startDate, endDate),
    [startDate, endDate]
  );

  const rentalQuote = useMemo(
    () =>
      calculateRentalQuote(
        startDate,
        endDate,
        device.rentPricePerDay,
        device.originalPrice,
        VALIDATION_LIMITS.RENTAL_DAYS_MAX
      ),
    [startDate, endDate, device.rentPricePerDay, device.originalPrice]
  );

  const conflictingDates = useMemo(() => {
    const blockedSet = new Set(device.blockedDates || []);
    return rentalQuote.dates.filter((d) => blockedSet.has(d));
  }, [device.blockedDates, rentalQuote.dates]);

  const dateValidationIssue = useMemo(() => {
    if (!startDate || !endDate) return 'Select both start and end dates to calculate total.';
    if (startDate < today) return 'Start date cannot be in the past.';
    if (rawDaySpan <= 0) return 'End date must be on or after the start date.';
    if (rawDaySpan > VALIDATION_LIMITS.RENTAL_DAYS_MAX) {
      return `Maximum rental window is ${VALIDATION_LIMITS.RENTAL_DAYS_MAX} days.`;
    }
    if (conflictingDates.length > 0) {
      return `Unavailable on ${conflictingDates.slice(0, 3).join(', ')}. Choose open dates.`;
    }
    return null;
  }, [startDate, endDate, today, rawDaySpan, conflictingDates]);

  const handleProceedToConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!user) {
      onSignInRequest();
      return;
    }
    if (isOwner) {
      setErrorMsg('You own this device. Manage its schedule from your Dashboard.');
      return;
    }
    if (!isAvailable || !device.forRent) {
      setErrorMsg('This device is currently not accepting rental bookings.');
      return;
    }
    if (dateValidationIssue) {
      setErrorMsg(dateValidationIssue);
      return;
    }

    setBookingStep('confirm');
  };

  const handleConfirmTransaction = async () => {
    setErrorMsg(null);
    if (!user) {
      onSignInRequest();
      return;
    }
    if (dateValidationIssue || !rentalQuote.isValidRange) {
      setErrorMsg(dateValidationIssue || 'Select a valid rental period.');
      setBookingStep('select');
      return;
    }

    setSubmitting(true);
    try {
      const record = await onConfirmRental(device, startDate, endDate);
      setConfirmedRental(record);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not complete rental booking.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-zinc-950/55 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdp-title"
    >
      <div className="bg-white border border-zinc-200 rounded-2xl max-w-4xl w-full overflow-hidden shadow-2xl my-auto">
        {/* Top bar inside modal */}
        <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between gap-4">
          <p className="text-xs font-medium text-zinc-500 truncate">
            {device.brand} · {device.category} · Listed by {device.ownerName}
          </p>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onToggleWishlist(device)}
              aria-pressed={isWishlisted}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                isWishlisted
                  ? 'bg-rose-50 text-rose-700 border-rose-200'
                  : 'text-zinc-700 bg-[#F7F7F5] border-zinc-200 hover:bg-zinc-200/70'
              }`}
            >
              <Heart className={`w-3.5 h-3.5 ${isWishlisted ? 'fill-rose-600 text-rose-600' : ''}`} />
              <span>{isWishlisted ? 'Saved' : 'Save'}</span>
            </button>
            <button
              type="button"
              onClick={handleCopyShareLink}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-700 bg-[#F7F7F5] border border-zinc-200 rounded-lg hover:bg-zinc-200/70 transition-colors cursor-pointer"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Share2 className="w-3.5 h-3.5" />}
              <span>{copiedLink ? 'Link Copied' : 'Share'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close device details"
              className="p-2 text-zinc-500 hover:text-zinc-900 rounded-lg hover:bg-zinc-100 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Left Column: Image + Hardware Specs */}
          <div className="lg:col-span-6 p-6 bg-[#F7F7F5] border-b lg:border-b-0 lg:border-r border-zinc-200 flex flex-col justify-between gap-5">
            <div>
              <div className="aspect-[4/3] w-full rounded-xl overflow-hidden border border-zinc-200 bg-[#EFEFEA] mb-5">
                <DeviceImage src={device.imageUrl} alt={device.title} />
              </div>

              <h2
                id="pdp-title"
                className="font-display text-xl font-bold text-zinc-900 leading-snug mb-2"
              >
                {device.title}
              </h2>
              <p className="text-sm text-zinc-600 leading-relaxed mb-5">
                {device.description}
              </p>

              {device.specs.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-zinc-900 mb-2">
                    Technical Specifications
                  </p>
                  <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {device.specs.map((spec, idx) => (
                      <li
                        key={idx}
                        className="text-xs text-zinc-700 bg-white border border-zinc-200 rounded-lg px-3 py-2 truncate"
                      >
                        {spec}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-zinc-200 flex items-center justify-between text-xs text-zinc-500">
              <span>Condition: {device.condition}</span>
              <span className="font-mono tabular-nums">Stock: {device.stock}</span>
            </div>
          </div>

          {/* Right Column: Contiguous Rent & Purchase Module */}
          <div className="lg:col-span-6 p-6 flex flex-col justify-between">
            <div>
              {/* Segmented Mode Switch */}
              <div className="grid grid-cols-2 gap-1 p-1 bg-[#EFEFEA] rounded-lg mb-6">
                <button
                  type="button"
                  disabled={!device.forRent}
                  onClick={() => {
                    setActiveTab('rent');
                    setErrorMsg(null);
                  }}
                  className={`py-2 px-3 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                    activeTab === 'rent'
                      ? 'bg-white text-zinc-900 shadow-sm'
                      : 'text-zinc-600 hover:text-zinc-900'
                  }`}
                >
                  Rent ({formatCurrency(device.rentPricePerDay)}/day)
                </button>
                <button
                  type="button"
                  disabled={!device.forSale}
                  onClick={() => {
                    setActiveTab('buy');
                    setErrorMsg(null);
                  }}
                  className={`py-2 px-3 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                    activeTab === 'buy'
                      ? 'bg-white text-zinc-900 shadow-sm'
                      : 'text-zinc-600 hover:text-zinc-900'
                  }`}
                >
                  {device.forSale
                    ? `Buy (${formatCurrency(effectiveBuyPrice)})`
                    : 'Not for Sale'}
                </button>
              </div>

              {/* Explicit Availability Row */}
              <div className="mb-5 pb-4 border-b border-zinc-100 flex items-center justify-between">
                <span className="text-xs font-medium text-zinc-500">Availability</span>
                {device.availabilityStatus === 'available' ? (
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
                    <CheckCircle2 className="w-4 h-4" />
                    Available Now
                  </span>
                ) : device.availabilityStatus === 'paused' ? (
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800">
                    <PauseCircle className="w-4 h-4" />
                    Paused by Owner
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-600">
                    <XCircle className="w-4 h-4" />
                    {device.availabilityStatus === 'sold' ? 'Sold Out' : 'Currently Rented'}
                  </span>
                )}
              </div>

              {activeTab === 'rent' ? (
                confirmedRental ? (
                  <div className="bg-[#F7F7F5] border border-zinc-200 rounded-xl p-5">
                    <div className="flex items-center gap-2 text-emerald-800 font-semibold text-sm mb-2">
                      <CheckCircle2 className="w-5 h-5" />
                      <span>Rental Confirmed — #{confirmedRental.id.slice(-6).toUpperCase()}</span>
                    </div>
                    <p className="text-xs text-zinc-600 mb-4">
                      Reserved from {confirmedRental.startDate} through {confirmedRental.endDate} ({confirmedRental.days}{' '}
                      {confirmedRental.days === 1 ? 'day' : 'days'}). View or manage this booking inside your Dashboard.
                    </p>
                    <div className="space-y-1.5 text-xs font-mono tabular-nums border-t border-zinc-200 pt-3">
                      <div className="flex justify-between text-zinc-600">
                        <span>Rental Fee</span>
                        <span>{formatCurrency(confirmedRental.days * confirmedRental.rentPricePerDay)}</span>
                      </div>
                      <div className="flex justify-between text-zinc-600">
                        <span>Refundable Deposit</span>
                        <span>{formatCurrency(confirmedRental.depositAmount)}</span>
                      </div>
                      <div className="flex justify-between font-semibold text-zinc-900 pt-1">
                        <span>Total Reserved</span>
                        <span>{formatCurrency(confirmedRental.totalAmount)}</span>
                      </div>
                    </div>
                  </div>
                ) : bookingStep === 'confirm' ? (
                  <div className="space-y-4">
                    <div className="bg-[#F7F7F5] border border-zinc-200 rounded-xl p-4 space-y-3">
                      <div className="flex items-center justify-between border-b border-zinc-200 pb-2.5">
                        <span className="text-xs font-semibold text-zinc-900">
                          Review Rental Transaction
                        </span>
                        <span className="font-mono text-xs tabular-nums text-blue-700 font-semibold">
                          {rentalQuote.days} {rentalQuote.days === 1 ? 'Day' : 'Days'}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-3 text-xs">
                        <div>
                          <p className="text-zinc-500">Pickup / Start Date</p>
                          <p className="font-mono tabular-nums font-semibold text-zinc-900 mt-0.5">
                            {startDate}
                          </p>
                        </div>
                        <div>
                          <p className="text-zinc-500">Return / End Date</p>
                          <p className="font-mono tabular-nums font-semibold text-zinc-900 mt-0.5">
                            {endDate}
                          </p>
                        </div>
                      </div>

                      <div className="space-y-1.5 text-xs pt-2 border-t border-zinc-200">
                        <div className="flex justify-between text-zinc-600">
                          <span>
                            Rental ({rentalQuote.days} {rentalQuote.days === 1 ? 'day' : 'days'} ×{' '}
                            {formatCurrency(device.rentPricePerDay)})
                          </span>
                          <span className="font-mono tabular-nums">
                            {formatCurrency(rentalQuote.rentalSubtotal)}
                          </span>
                        </div>
                        <div className="flex justify-between text-zinc-600">
                          <span>Refundable Security Deposit (15%)</span>
                          <span className="font-mono tabular-nums">
                            {formatCurrency(rentalQuote.depositAmount)}
                          </span>
                        </div>
                        <div className="flex justify-between text-sm font-semibold text-zinc-900 pt-2 border-t border-zinc-200">
                          <span>Total Transaction Due</span>
                          <span className="font-mono tabular-nums text-blue-700">
                            {formatCurrency(rentalQuote.totalAmount)}
                          </span>
                        </div>
                      </div>
                    </div>

                    {errorMsg && (
                      <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                        {errorMsg}
                      </p>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => {
                          setBookingStep('select');
                          setErrorMsg(null);
                        }}
                        className="py-3 px-4 bg-[#F7F7F5] text-zinc-800 border border-zinc-200 text-sm font-semibold rounded-lg hover:bg-zinc-200/70 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        Change Dates
                      </button>
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => void handleConfirmTransaction()}
                        className="py-3 px-4 bg-blue-700 text-white text-sm font-semibold rounded-lg hover:bg-blue-800 transition-colors disabled:opacity-50 cursor-pointer"
                      >
                        {submitting
                          ? 'Confirming...'
                          : `Confirm & Reserve (${formatCurrency(rentalQuote.totalAmount)})`}
                      </button>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleProceedToConfirm} className="space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-zinc-700 mb-1">
                          Start Date
                        </label>
                        <input
                          type="date"
                          min={today}
                          value={startDate}
                          onChange={(e) => {
                            const val = e.target.value;
                            setStartDate(val);
                            setErrorMsg(null);
                            if (val && endDate < val) setEndDate(val);
                          }}
                          className="w-full px-3 py-2 text-sm bg-[#F7F7F5] border border-zinc-200 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-700"
                          required
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-zinc-700 mb-1">
                          End Date
                        </label>
                        <input
                          type="date"
                          min={startDate || today}
                          value={endDate}
                          onChange={(e) => {
                            setEndDate(e.target.value);
                            setErrorMsg(null);
                          }}
                          className="w-full px-3 py-2 text-sm bg-[#F7F7F5] border border-zinc-200 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-700"
                          required
                        />
                      </div>
                    </div>

                    {/* Quick Duration Presets */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      {[1, 3, 7, 14].map((presetDays) => {
                        const baseStart = startDate >= today ? startDate : today;
                        const targetEnd = addDaysIso(baseStart, presetDays - 1);
                        const isSelected = startDate === baseStart && endDate === targetEnd;
                        return (
                          <button
                            key={presetDays}
                            type="button"
                            onClick={() => {
                              setStartDate(baseStart);
                              setEndDate(targetEnd);
                              setErrorMsg(null);
                            }}
                            className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-zinc-900 text-white border-zinc-900'
                                : 'bg-white text-zinc-700 border-zinc-200 hover:bg-zinc-100'
                            }`}
                          >
                            {presetDays} {presetDays === 1 ? 'Day' : 'Days'}
                          </button>
                        );
                      })}
                    </div>

                    {device.blockedDates.length > 0 && (
                      <div className="text-xs text-zinc-600 bg-[#F7F7F5] border border-zinc-200 rounded-lg p-3">
                        <p className="font-medium text-zinc-800 mb-1 flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5" />
                          Unavailable / Reserved Dates
                        </p>
                        <p className="font-mono text-[11px] leading-relaxed">
                          {device.blockedDates.slice(0, 8).join(', ')}
                          {device.blockedDates.length > 8
                            ? ` (+${device.blockedDates.length - 8} more)`
                            : ''}
                        </p>
                      </div>
                    )}

                    <div className="bg-[#F7F7F5] border border-zinc-200 rounded-xl p-4 space-y-2 text-xs">
                      <div className="flex justify-between text-zinc-600">
                        <span>Original Hardware Value</span>
                        <span className="font-mono tabular-nums">
                          {formatCurrency(device.originalPrice)}
                        </span>
                      </div>
                      <div className="flex justify-between text-zinc-600">
                        <span>
                          Rental ({rentalQuote.days}{' '}
                          {rentalQuote.days === 1 ? 'day' : 'days'} ×{' '}
                          {formatCurrency(device.rentPricePerDay)})
                        </span>
                        <span className="font-mono tabular-nums">
                          {formatCurrency(rentalQuote.rentalSubtotal)}
                        </span>
                      </div>
                      <div className="flex justify-between text-zinc-600">
                        <span>Refundable Security Deposit (15%)</span>
                        <span className="font-mono tabular-nums">
                          {formatCurrency(rentalQuote.depositAmount)}
                        </span>
                      </div>
                      <div className="flex justify-between text-sm font-semibold text-zinc-900 pt-2 border-t border-zinc-200">
                        <span>Calculated Total Due</span>
                        <span className="font-mono tabular-nums text-blue-700">
                          {rentalQuote.isValidRange
                            ? formatCurrency(rentalQuote.totalAmount)
                            : '—'}
                        </span>
                      </div>
                    </div>

                    {(errorMsg || dateValidationIssue) && (
                      <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                        {errorMsg || dateValidationIssue}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={
                        submitting ||
                        !isAvailable ||
                        !device.forRent ||
                        Boolean(dateValidationIssue) ||
                        !rentalQuote.isValidRange
                      }
                      className="w-full py-3 px-4 bg-blue-700 text-white text-sm font-semibold rounded-lg hover:bg-blue-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                    >
                      {!user
                        ? 'Sign In to Book Rental'
                        : !isAvailable
                        ? 'Currently Unavailable'
                        : !rentalQuote.isValidRange
                        ? 'Select Valid Rental Dates'
                        : `Review & Confirm (${formatCurrency(rentalQuote.totalAmount)})`}
                    </button>
                  </form>
                )
              ) : (
                <div className="space-y-5">
                  <div className="bg-[#F7F7F5] border border-zinc-200 rounded-xl p-4 space-y-2.5">
                    <div className="flex justify-between items-baseline">
                      <span className="text-xs text-zinc-500">Original Retail Price</span>
                      <span className="font-mono text-sm tabular-nums text-zinc-600">
                        {formatCurrency(device.originalPrice)}
                      </span>
                    </div>
                    <div className="flex justify-between items-baseline">
                      <span className="text-xs font-medium text-zinc-900">Direct Purchase Price</span>
                      <span className="font-mono text-xl font-bold tabular-nums text-zinc-900">
                        {formatCurrency(effectiveBuyPrice)}
                      </span>
                    </div>
                    {effectiveBuyPrice < device.originalPrice && (
                      <div className="flex justify-between items-baseline text-xs text-emerald-800 pt-1 border-t border-zinc-200">
                        <span>Savings off Original Price</span>
                        <span className="font-mono font-semibold tabular-nums">
                          -{formatCurrency(device.originalPrice - effectiveBuyPrice)}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="flex items-start gap-2.5 text-xs text-zinc-600">
                    <ShieldCheck className="w-4 h-4 text-zinc-800 shrink-0 mt-0.5" />
                    <span>
                      Includes hardware diagnostic check, insured delivery on orders over ₹25,000, and Card or Cash on Delivery checkout.
                    </span>
                  </div>

                  <button
                    type="button"
                    disabled={!isAvailable || !device.forSale || device.stock < 1 || isOwner}
                    onClick={() => {
                      onAddToBag(device);
                      onClose();
                    }}
                    className="w-full py-3 px-4 bg-zinc-900 text-white text-sm font-semibold rounded-lg hover:bg-zinc-800 transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    <span>
                      {isOwner
                        ? 'Cannot Buy Your Own Listing'
                        : !isAvailable || device.stock < 1
                        ? 'Out of Stock'
                        : 'Add to Bag & Checkout'}
                    </span>
                  </button>
                </div>
              )}
            </div>

            <div className="mt-5 pt-4 border-t border-zinc-200 space-y-3">
              {!isOwner && device.ownerId !== 'volt_vault' ? (
                <div className="bg-[#F7F7F5] border border-zinc-200 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-zinc-900 truncate">
                      Uploaded by {device.ownerName}
                    </p>
                    <p className="text-[11px] text-zinc-500 mt-0.5">
                      Safe 1-on-1 chat · Email &amp; phone stay private
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onContactSeller(device);
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-white text-blue-700 border border-blue-200 hover:bg-blue-50 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>Contact Seller Safely</span>
                  </button>
                </div>
              ) : isOwner ? (
                <div className="bg-[#F7F7F5] border border-zinc-200 rounded-xl p-3.5 flex items-center justify-between gap-3">
                  <p className="text-xs text-zinc-600">This is your uploaded device.</p>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenInbox();
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white text-zinc-900 border border-zinc-200 hover:bg-zinc-100 text-xs font-semibold rounded-lg whitespace-nowrap cursor-pointer"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>Buyer Inquiries</span>
                  </button>
                </div>
              ) : null}

              <p className="text-[11px] text-zinc-400">
                Deposit is refunded within 24 hours of return inspection.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
