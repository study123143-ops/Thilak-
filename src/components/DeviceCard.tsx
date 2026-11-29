import React from 'react';
import { Calendar, CheckCircle2, Heart, MessageSquare, PauseCircle, ShoppingBag, XCircle } from 'lucide-react';
import { DeviceItem } from '../types/marketplace';
import { formatCurrency } from '../utils/imageCompress';
import { DeviceImage } from './DeviceImage';

interface DeviceCardProps {
  device: DeviceItem;
  isOwner: boolean;
  isWishlisted: boolean;
  onSelect: (device: DeviceItem) => void;
  onAddToBag: (device: DeviceItem) => void;
  onToggleWishlist: (device: DeviceItem) => void;
  onContactSeller: (device: DeviceItem) => void;
}

export const DeviceCard: React.FC<DeviceCardProps> = ({
  device,
  isOwner,
  isWishlisted,
  onSelect,
  onAddToBag,
  onToggleWishlist,
  onContactSeller,
}) => {
  const isAvailable = device.availabilityStatus === 'available';
  const effectiveBuyPrice = device.buyPrice > 0 ? device.buyPrice : device.originalPrice;

  const renderAvailabilityText = () => {
    if (device.availabilityStatus === 'available') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-800">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>
            Available · {device.stock} {device.stock === 1 ? 'unit' : 'units'}
          </span>
        </span>
      );
    }
    if (device.availabilityStatus === 'paused') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-800">
          <PauseCircle className="w-3.5 h-3.5 shrink-0" />
          <span>Paused by owner</span>
        </span>
      );
    }
    if (device.availabilityStatus === 'rented') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-600">
          <Calendar className="w-3.5 h-3.5 shrink-0" />
          <span>Currently rented</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500">
        <XCircle className="w-3.5 h-3.5 shrink-0" />
        <span>Sold out</span>
      </span>
    );
  };

  return (
    <article className="group bg-white border border-zinc-200/90 rounded-xl overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
      {/* Studio Product Photography */}
      <div className="relative aspect-[4/3] w-full bg-[#EFEFEA] overflow-hidden">
        <button
          type="button"
          onClick={() => onSelect(device)}
          className="w-full h-full text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-700"
        >
          <DeviceImage
            src={device.imageUrl}
            alt={device.title}
            className="transition-transform duration-300 group-hover:scale-[1.03]"
          />
        </button>

        <button
          type="button"
          onClick={() => onToggleWishlist(device)}
          aria-label={
            isWishlisted ? `Remove ${device.title} from wishlist` : `Save ${device.title} to wishlist`
          }
          aria-pressed={isWishlisted}
          title={isWishlisted ? 'Saved to Wishlist' : 'Save to Wishlist'}
          className="absolute top-3 right-3 p-2 rounded-lg bg-white/95 border border-zinc-200 text-zinc-700 hover:text-rose-600 hover:bg-white transition-colors shadow-sm cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
        >
          <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-rose-600 text-rose-600' : ''}`} />
        </button>
      </div>

      {/* Storefront Product Details */}
      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
        <div>
          <div className="flex items-center justify-between gap-2 text-xs text-zinc-500 mb-1.5">
            <span className="truncate">
              {device.brand} · {device.condition}
              {device.ownerId !== 'volt_vault' ? ` · ${device.ownerName}` : ''}
            </span>
            {isOwner && (
              <span className="font-medium text-blue-700 shrink-0">Your listing</span>
            )}
          </div>

          <button
            type="button"
            onClick={() => onSelect(device)}
            className="text-left w-full cursor-pointer focus-visible:outline-none"
          >
            <h3 className="font-display text-base font-semibold text-zinc-900 leading-snug line-clamp-1 group-hover:text-blue-700 transition-colors">
              {device.title}
            </h3>
          </button>

          <div className="mt-1.5 flex items-center justify-between gap-2">
            {renderAvailabilityText()}
            <span className="text-[11px] text-zinc-400 truncate">{device.category}</span>
          </div>
        </div>

        {/* Aligned Pricing Row & Actions */}
        <div className="pt-3.5 border-t border-zinc-100">
          <div className="grid grid-cols-2 gap-3 mb-4 items-end">
            <div>
              <p className="text-[11px] font-medium text-zinc-500">
                {device.forSale ? 'Buy / Original' : 'Original Retail'}
              </p>
              <div className="flex items-baseline gap-1.5 mt-0.5">
                {device.forSale && device.buyPrice > 0 && device.buyPrice < device.originalPrice ? (
                  <>
                    <span className="font-mono text-sm font-semibold tabular-nums text-zinc-900">
                      {formatCurrency(effectiveBuyPrice)}
                    </span>
                    <span className="font-mono text-xs tabular-nums text-zinc-400 line-through">
                      {formatCurrency(device.originalPrice)}
                    </span>
                  </>
                ) : (
                  <span className="font-mono text-sm font-semibold tabular-nums text-zinc-900">
                    {formatCurrency(device.originalPrice)}
                  </span>
                )}
              </div>
            </div>

            <div className="text-right">
              <p className="text-[11px] font-medium text-zinc-500">Daily Rent</p>
              <p className="font-mono text-sm font-semibold tabular-nums text-blue-700 mt-0.5">
                {formatCurrency(device.rentPricePerDay)}
                <span className="text-xs font-normal text-zinc-500"> / day</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onSelect(device)}
              className="flex-1 px-4 py-2.5 bg-zinc-900 text-white text-xs font-semibold rounded-lg hover:bg-zinc-800 transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
            >
              {device.forSale && device.forRent
                ? 'View & Book'
                : device.forRent
                ? 'Book Rental'
                : 'Buy Hardware'}
            </button>

            {!isOwner && device.ownerId !== 'volt_vault' && (
              <button
                type="button"
                onClick={() => onContactSeller(device)}
                aria-label={`Contact seller ${device.ownerName} safely`}
                title={`Contact ${device.ownerName} safely`}
                className="p-2.5 bg-[#F6F6F3] text-blue-700 border border-zinc-200 rounded-lg hover:bg-blue-50 transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
              >
                <MessageSquare className="w-4 h-4" />
              </button>
            )}

            {device.forSale && isAvailable && device.stock > 0 && (
              <button
                type="button"
                onClick={() => onAddToBag(device)}
                aria-label={`Add ${device.title} to bag`}
                title="Add to Bag"
                className="p-2.5 bg-[#F6F6F3] text-zinc-900 border border-zinc-200 rounded-lg hover:bg-zinc-200/80 transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
              >
                <ShoppingBag className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
};
