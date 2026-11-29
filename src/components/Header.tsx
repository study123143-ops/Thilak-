import React from 'react';
import { User } from 'firebase/auth';
import { Plus, ShoppingBag, UserCheck } from 'lucide-react';
import { AppSection, ModeFilter } from '../types/marketplace';

interface HeaderProps {
  user: User | null;
  activeSection: AppSection;
  modeFilter: ModeFilter;
  bagCount: number;
  wishlistCount: number;
  onNavigateCatalog: (filter?: ModeFilter) => void;
  onNavigateDashboard: () => void;
  onOpenBag: () => void;
  onOpenWishlist: () => void;
  onOpenUpload: () => void;
  onSignIn: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  user,
  activeSection,
  modeFilter,
  bagCount,
  wishlistCount,
  onNavigateCatalog,
  onNavigateDashboard,
  onOpenBag,
  onOpenWishlist,
  onOpenUpload,
  onSignIn,
}) => {
  const linkClass = (isActive: boolean) =>
    `text-sm font-medium transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 cursor-pointer ${
      isActive
        ? 'text-zinc-900 border-blue-700'
        : 'text-zinc-600 border-transparent hover:text-zinc-900 hover:border-zinc-300'
    }`;

  return (
    <header className="sticky top-0 z-30 bg-[#F7F7F5]/95 backdrop-blur-sm border-b border-zinc-200/90">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-element Brand Wordmark */}
        <button
          type="button"
          onClick={() => onNavigateCatalog('all')}
          className="font-display text-lg font-bold tracking-tight text-zinc-900 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 rounded"
        >
          Volt &amp; Lease
        </button>

        {/* Zone 2: 4 single-line navigation links */}
        <nav className="hidden md:flex items-center gap-7" aria-label="Primary">
          <button
            type="button"
            onClick={() => onNavigateCatalog('all')}
            className={linkClass(activeSection === 'catalog' && modeFilter === 'all')}
          >
            All Devices
          </button>
          <button
            type="button"
            onClick={() => onNavigateCatalog('buy')}
            className={linkClass(activeSection === 'catalog' && modeFilter === 'buy')}
          >
            Buy Hardware
          </button>
          <button
            type="button"
            onClick={() => onNavigateCatalog('rent')}
            className={linkClass(activeSection === 'catalog' && modeFilter === 'rent')}
          >
            Rent Gear
          </button>
          <button
            type="button"
            onClick={onOpenWishlist}
            className={linkClass(false)}
          >
            Wishlist ({wishlistCount})
          </button>
          <button
            type="button"
            onClick={onNavigateDashboard}
            className={linkClass(activeSection === 'dashboard')}
          >
            Dashboard
          </button>
        </nav>

        {/* Zone 3: Bag + Primary Action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenBag}
            aria-label={`Open shopping bag with ${bagCount} items`}
            className="inline-flex items-center gap-2 px-3 py-2 text-sm font-medium text-zinc-800 bg-white border border-zinc-200 rounded-lg hover:bg-zinc-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
          >
            <ShoppingBag className="w-4 h-4 text-zinc-700" />
            <span className="hidden sm:inline">Bag</span>
            <span className="font-mono text-xs tabular-nums text-zinc-900">({bagCount})</span>
          </button>

          {user ? (
            <button
              type="button"
              onClick={onOpenUpload}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-zinc-900 rounded-lg hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
            >
              <Plus className="w-4 h-4" />
              <span>List Device</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
            >
              <UserCheck className="w-4 h-4" />
              <span>Sign In</span>
            </button>
          )}
        </div>
      </div>

      {/* Compact mobile navigation row */}
      <div className="md:hidden border-t border-zinc-200/80 px-4 py-2 flex items-center justify-between gap-3 overflow-x-auto">
        <button
          type="button"
          onClick={() => onNavigateCatalog('all')}
          className={`text-xs font-medium whitespace-nowrap shrink-0 px-2.5 py-1 rounded-md ${
            activeSection === 'catalog' && modeFilter === 'all'
              ? 'bg-zinc-900 text-white'
              : 'text-zinc-600'
          }`}
        >
          All Devices
        </button>
        <button
          type="button"
          onClick={() => onNavigateCatalog('buy')}
          className={`text-xs font-medium whitespace-nowrap shrink-0 px-2.5 py-1 rounded-md ${
            activeSection === 'catalog' && modeFilter === 'buy'
              ? 'bg-zinc-900 text-white'
              : 'text-zinc-600'
          }`}
        >
          Buy
        </button>
        <button
          type="button"
          onClick={() => onNavigateCatalog('rent')}
          className={`text-xs font-medium whitespace-nowrap shrink-0 px-2.5 py-1 rounded-md ${
            activeSection === 'catalog' && modeFilter === 'rent'
              ? 'bg-zinc-900 text-white'
              : 'text-zinc-600'
          }`}
        >
          Rent
        </button>
        <button
          type="button"
          onClick={onOpenWishlist}
          className="text-xs font-medium whitespace-nowrap shrink-0 px-2.5 py-1 rounded-md text-zinc-600"
        >
          Wishlist ({wishlistCount})
        </button>
        <button
          type="button"
          onClick={onNavigateDashboard}
          className={`text-xs font-medium whitespace-nowrap shrink-0 px-2.5 py-1 rounded-md ${
            activeSection === 'dashboard'
              ? 'bg-zinc-900 text-white'
              : 'text-zinc-600'
          }`}
        >
          Dashboard
        </button>
      </div>
    </header>
  );
};
