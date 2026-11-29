import React from 'react';
import { Heart, ShoppingBag, Trash2, X } from 'lucide-react';
import { DeviceItem, WishlistItem } from '../types/marketplace';
import { formatCurrency } from '../utils/imageCompress';
import { DeviceImage } from './DeviceImage';

interface WishlistDrawerProps {
  isOpen: boolean;
  items: WishlistItem[];
  devices: DeviceItem[];
  onClose: () => void;
  onSelectDevice: (deviceId: string) => void;
  onAddToBag: (device: DeviceItem) => void;
  onRemoveWishlist: (deviceId: string) => void;
}

export const WishlistDrawer: React.FC<WishlistDrawerProps> = ({
  isOpen,
  items,
  devices,
  onClose,
  onSelectDevice,
  onAddToBag,
  onRemoveWishlist,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-zinc-950/50 backdrop-blur-[2px]">
      <div
        className="w-full max-w-md bg-white h-full flex flex-col border-l border-zinc-200 shadow-2xl"
        role="dialog"
        aria-modal="true"
        aria-label="Saved Wishlist"
      >
        <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Heart className="w-4 h-4 text-rose-600 fill-rose-600" />
            <h2 className="font-display text-base font-bold text-zinc-900">
              Saved Wishlist ({items.length})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close wishlist"
            className="p-2 text-zinc-500 hover:text-zinc-900 rounded-lg hover:bg-zinc-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {items.length === 0 ? (
            <div className="py-16 text-center">
              <div className="w-11 h-11 rounded-xl bg-[#EFEFEA] border border-zinc-200 flex items-center justify-center mx-auto mb-4 text-zinc-500">
                <Heart className="w-5 h-5" />
              </div>
              <p className="text-sm font-semibold text-zinc-900 mb-1">
                No saved devices yet
              </p>
              <p className="text-xs text-zinc-500 max-w-xs mx-auto leading-relaxed">
                Click the heart icon on any device card to save it here for quick comparison, purchase, or rental booking.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-zinc-200">
              {items.map((item) => {
                const liveDevice = devices.find((d) => d.id === item.deviceId);
                const title = liveDevice?.title || item.deviceTitle;
                const brand = liveDevice?.brand || item.deviceBrand;
                const image = liveDevice?.imageUrl || item.deviceImage;
                const originalPrice = liveDevice?.originalPrice ?? item.originalPrice;
                const rentPrice = liveDevice?.rentPricePerDay ?? item.rentPricePerDay;
                const isAvailable = liveDevice?.availabilityStatus === 'available';

                return (
                  <li key={item.id} className="py-4 first:pt-0 flex gap-4">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectDevice(item.deviceId);
                        onClose();
                      }}
                      className="w-24 h-20 rounded-lg overflow-hidden bg-[#EFEFEA] border border-zinc-200 shrink-0 cursor-pointer"
                    >
                      <DeviceImage src={image} alt={title} />
                    </button>

                    <div className="flex-1 min-w-0 flex flex-col justify-between">
                      <div>
                        <p className="text-[11px] font-medium text-zinc-500 truncate">
                          {brand}
                          {liveDevice ? ` · ${liveDevice.availabilityStatus}` : ''}
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            onSelectDevice(item.deviceId);
                            onClose();
                          }}
                          className="text-left w-full cursor-pointer"
                        >
                          <p className="text-sm font-semibold text-zinc-900 truncate hover:text-blue-700">
                            {title}
                          </p>
                        </button>
                        <div className="flex items-center gap-3 mt-1 font-mono text-xs tabular-nums">
                          <span className="text-zinc-700">{formatCurrency(originalPrice)}</span>
                          <span className="text-blue-700 font-semibold">
                            {formatCurrency(rentPrice)}/day
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 mt-3">
                        <button
                          type="button"
                          onClick={() => {
                            onSelectDevice(item.deviceId);
                            onClose();
                          }}
                          className="px-3 py-1.5 bg-zinc-900 text-white text-xs font-semibold rounded-md hover:bg-zinc-800 cursor-pointer"
                        >
                          View &amp; Rent
                        </button>

                        {liveDevice && liveDevice.forSale && isAvailable && liveDevice.stock > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              onAddToBag(liveDevice);
                              onClose();
                            }}
                            aria-label={`Add ${title} to bag`}
                            title="Add to Bag"
                            className="p-1.5 bg-[#F7F7F5] text-zinc-800 border border-zinc-200 rounded-md hover:bg-zinc-200/70 cursor-pointer"
                          >
                            <ShoppingBag className="w-3.5 h-3.5" />
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => onRemoveWishlist(item.deviceId)}
                          aria-label={`Remove ${title} from wishlist`}
                          className="ml-auto p-1.5 text-zinc-400 hover:text-red-700 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};
