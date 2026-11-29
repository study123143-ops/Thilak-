import React, { useState } from 'react';
import { User } from 'firebase/auth';
import { CheckCircle2, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { CartItem, PurchaseRecord, VALIDATION_LIMITS } from '../types/marketplace';
import { formatCurrency } from '../utils/imageCompress';
import { DeviceImage } from './DeviceImage';

interface BagDrawerProps {
  isOpen: boolean;
  user: User | null;
  items: CartItem[];
  onClose: () => void;
  onUpdateQty: (deviceId: string, delta: number) => void;
  onRemoveItem: (deviceId: string) => void;
  onCheckout: (shipping: {
    shippingName: string;
    shippingAddress: string;
    shippingCity: string;
    shippingPostalCode: string;
    shippingPhone: string;
    paymentMethod: 'card' | 'cod';
  }) => Promise<PurchaseRecord[]>;
  onSignInRequest: () => void;
}

export const BagDrawer: React.FC<BagDrawerProps> = ({
  isOpen,
  user,
  items,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onCheckout,
  onSignInRequest,
}) => {
  const [shippingName, setShippingName] = useState(user?.displayName || '');
  const [shippingPhone, setShippingPhone] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [shippingCity, setShippingCity] = useState('');
  const [shippingPostalCode, setShippingPostalCode] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'card' | 'cod'>('card');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [completedOrders, setCompletedOrders] = useState<PurchaseRecord[] | null>(null);

  if (!isOpen) return null;

  const subtotal = items.reduce((sum, item) => {
    const unitPrice = item.device.buyPrice > 0 ? item.device.buyPrice : item.device.originalPrice;
    return sum + unitPrice * item.quantity;
  }, 0);

  const freeDeliveryThreshold = 25000;
  const deliveryFee = subtotal === 0 || subtotal >= freeDeliveryThreshold ? 0 : 499;
  const grandTotal = subtotal + deliveryFee;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!user) {
      onSignInRequest();
      return;
    }

    if (shippingName.trim().length < VALIDATION_LIMITS.SHIPPING_NAME_MIN) {
      setErrorMsg('Please enter recipient full name.');
      return;
    }
    if (shippingPhone.trim().length < VALIDATION_LIMITS.SHIPPING_PHONE_MIN) {
      setErrorMsg('Please enter a valid contact phone number.');
      return;
    }
    if (shippingAddress.trim().length < VALIDATION_LIMITS.SHIPPING_ADDRESS_MIN) {
      setErrorMsg('Please enter full street delivery address.');
      return;
    }
    if (shippingCity.trim().length < VALIDATION_LIMITS.SHIPPING_CITY_MIN) {
      setErrorMsg('Please enter city.');
      return;
    }
    if (shippingPostalCode.trim().length < VALIDATION_LIMITS.SHIPPING_POSTAL_MIN) {
      setErrorMsg('Please enter postal code.');
      return;
    }

    setSubmitting(true);
    try {
      const orders = await onCheckout({
        shippingName,
        shippingAddress,
        shippingCity,
        shippingPostalCode,
        shippingPhone,
        paymentMethod,
      });
      setCompletedOrders(orders);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Checkout failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-zinc-950/50 backdrop-blur-[2px]">
      <div
        className="w-full max-w-md bg-white h-full flex flex-col border-l border-zinc-200 shadow-2xl"
        role="dialog"
        aria-modal="true"
        aria-label="Shopping Bag"
      >
        <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-4 h-4 text-zinc-800" />
            <h2 className="font-display text-base font-bold text-zinc-900">
              Purchase Bag ({items.reduce((s, i) => s + i.quantity, 0)})
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              setCompletedOrders(null);
              onClose();
            }}
            aria-label="Close bag"
            className="p-2 text-zinc-500 hover:text-zinc-900 rounded-lg hover:bg-zinc-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {completedOrders ? (
            <div className="bg-[#F7F7F5] border border-zinc-200 rounded-xl p-6 space-y-4">
              <div className="flex items-center gap-2 text-emerald-800 font-semibold">
                <CheckCircle2 className="w-5 h-5" />
                <span>
                  Order #{completedOrders[0]?.id.slice(-6).toUpperCase()} Confirmed — Preparing Shipment
                </span>
              </div>
              <p className="text-xs text-zinc-600 leading-relaxed">
                Your hardware purchase has been recorded. You can track delivery status anytime from your User Dashboard.
              </p>
              <div className="border-t border-zinc-200 pt-3 space-y-2 text-xs">
                {completedOrders.map((ord) => (
                  <div key={ord.id} className="flex justify-between text-zinc-700">
                    <span className="truncate pr-3">
                      {ord.quantity}× {ord.deviceTitle}
                    </span>
                    <span className="font-mono tabular-nums font-medium">
                      {formatCurrency(ord.totalAmount)}
                    </span>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  setCompletedOrders(null);
                  onClose();
                }}
                className="w-full py-2.5 px-4 bg-zinc-900 text-white text-xs font-semibold rounded-lg hover:bg-zinc-800 cursor-pointer"
              >
                Continue Browsing
              </button>
            </div>
          ) : items.length === 0 ? (
            <div className="py-16 text-center">
              <p className="text-sm font-medium text-zinc-900 mb-1">Your purchase bag is empty</p>
              <p className="text-xs text-zinc-500">
                Select any electronic device marked for sale to add it here.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              <ul className="divide-y divide-zinc-200">
                {items.map((item) => {
                  const unitPrice =
                    item.device.buyPrice > 0 ? item.device.buyPrice : item.device.originalPrice;
                  return (
                    <li key={item.device.id} className="py-4 first:pt-0 flex gap-4">
                      <div className="w-20 h-16 rounded-lg overflow-hidden bg-[#EFEFEA] border border-zinc-200 shrink-0">
                        <DeviceImage src={item.device.imageUrl} alt={item.device.title} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-zinc-900 truncate">
                          {item.device.title}
                        </p>
                        <p className="font-mono text-xs tabular-nums text-zinc-600 mt-0.5">
                          {formatCurrency(unitPrice)} each
                        </p>
                        <div className="flex items-center justify-between mt-3">
                          <div className="inline-flex items-center border border-zinc-200 rounded-md">
                            <button
                              type="button"
                              onClick={() => onUpdateQty(item.device.id, -1)}
                              aria-label="Decrease quantity"
                              className="p-1.5 text-zinc-600 hover:text-zinc-900 cursor-pointer"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="px-2.5 text-xs font-mono tabular-nums">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              disabled={item.quantity >= item.device.stock}
                              onClick={() => onUpdateQty(item.device.id, 1)}
                              aria-label="Increase quantity"
                              className="p-1.5 text-zinc-600 hover:text-zinc-900 disabled:opacity-30 cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() => onRemoveItem(item.device.id)}
                            aria-label="Remove item"
                            className="p-1.5 text-zinc-400 hover:text-red-700 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>

              <form id="bag-checkout-form" onSubmit={handleSubmit} className="space-y-4 pt-4 border-t border-zinc-200">
                <p className="text-xs font-semibold text-zinc-900">
                  Delivery &amp; Payment Verification
                </p>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('card')}
                    className={`py-2 px-3 text-xs font-medium rounded-lg border cursor-pointer ${
                      paymentMethod === 'card'
                        ? 'bg-zinc-900 text-white border-zinc-900'
                        : 'bg-white text-zinc-700 border-zinc-200'
                    }`}
                  >
                    Card / Instant Pay
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('cod')}
                    className={`py-2 px-3 text-xs font-medium rounded-lg border cursor-pointer ${
                      paymentMethod === 'cod'
                        ? 'bg-zinc-900 text-white border-zinc-900'
                        : 'bg-white text-zinc-700 border-zinc-200'
                    }`}
                  >
                    Cash on Delivery
                  </button>
                </div>

                <input
                  type="text"
                  placeholder="Recipient Full Name"
                  value={shippingName}
                  maxLength={VALIDATION_LIMITS.SHIPPING_NAME_MAX}
                  onChange={(e) => setShippingName(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#F7F7F5] border border-zinc-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                  required
                />
                <input
                  type="tel"
                  placeholder="Contact Phone Number"
                  value={shippingPhone}
                  maxLength={VALIDATION_LIMITS.SHIPPING_PHONE_MAX}
                  onChange={(e) => setShippingPhone(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#F7F7F5] border border-zinc-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                  required
                />
                <input
                  type="text"
                  placeholder="Street Address & Suite"
                  value={shippingAddress}
                  maxLength={VALIDATION_LIMITS.SHIPPING_ADDRESS_MAX}
                  onChange={(e) => setShippingAddress(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#F7F7F5] border border-zinc-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                  required
                />
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="text"
                    placeholder="City"
                    value={shippingCity}
                    maxLength={VALIDATION_LIMITS.SHIPPING_CITY_MAX}
                    onChange={(e) => setShippingCity(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#F7F7F5] border border-zinc-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                    required
                  />
                  <input
                    type="text"
                    placeholder="Postal Code"
                    value={shippingPostalCode}
                    maxLength={VALIDATION_LIMITS.SHIPPING_POSTAL_MAX}
                    onChange={(e) => setShippingPostalCode(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#F7F7F5] border border-zinc-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                    required
                  />
                </div>

                {errorMsg && (
                  <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                    {errorMsg}
                  </p>
                )}
              </form>
            </div>
          )}
        </div>

        {items.length > 0 && !completedOrders && (
          <div className="p-6 border-t border-zinc-200 bg-[#F7F7F5] space-y-3">
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between text-zinc-600">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums">{formatCurrency(subtotal)}</span>
              </div>
              <div className="flex justify-between text-zinc-600">
                <span>Insured Courier (Free over ₹25,000)</span>
                <span className="font-mono tabular-nums">
                  {deliveryFee === 0 ? 'Free' : formatCurrency(deliveryFee)}
                </span>
              </div>
              <div className="flex justify-between text-sm font-bold text-zinc-900 pt-2 border-t border-zinc-200">
                <span>Total Due</span>
                <span className="font-mono tabular-nums">{formatCurrency(grandTotal)}</span>
              </div>
            </div>
            <button
              type="submit"
              form="bag-checkout-form"
              disabled={submitting}
              className="w-full py-3 px-4 bg-blue-700 text-white text-sm font-semibold rounded-lg hover:bg-blue-800 transition-colors disabled:opacity-50 cursor-pointer"
            >
              {!user
                ? 'Sign In to Complete Purchase'
                : submitting
                ? 'Processing Order...'
                : paymentMethod === 'cod'
                ? `Place COD Order (${formatCurrency(grandTotal)})`
                : `Confirm Purchase (${formatCurrency(grandTotal)})`}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
