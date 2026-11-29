import React from 'react';
import { ArrowRight, Plus } from 'lucide-react';
import { HERO_BANNER_IMAGE } from '../data/catalogSeed';

interface HeroSectionProps {
  deviceCount: number;
  onExploreCatalog: () => void;
  onListDevice: () => void;
}

export const HeroSection: React.FC<HeroSectionProps> = ({
  deviceCount,
  onExploreCatalog,
  onListDevice,
}) => {
  return (
    <section className="bg-white border-b border-zinc-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-12 lg:pt-14 lg:pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-stretch">
          {/* Left Editorial Statement */}
          <div className="lg:col-span-6 flex flex-col justify-between py-2">
            <div>
              <p className="text-xs font-medium text-zinc-500 mb-5">
                Electronics Storefront &amp; Rental Exchange · All Prices in INR
              </p>

              <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.25rem] font-bold tracking-tight text-zinc-900 leading-[1.06] [text-wrap:balance] max-w-xl mb-6">
                Flagship studio hardware, priced to own or rent by the day.
              </h1>

              <p className="text-base text-zinc-600 leading-relaxed max-w-lg mb-8">
                Inspect every camera, workstation, and audio rig with its original retail value beside verified daily rental rates. Buy outright with insured delivery, book custom date windows, or list your own gear directly.
              </p>
            </div>

            <div className="space-y-8">
              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={onExploreCatalog}
                  className="inline-flex items-center gap-2 px-6 py-3.5 bg-zinc-900 text-white text-sm font-semibold rounded-lg hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
                >
                  <span>Shop &amp; Rent Catalog ({deviceCount})</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onListDevice}
                  className="inline-flex items-center gap-2 px-5 py-3.5 bg-[#F6F6F3] text-zinc-900 border border-zinc-200 text-sm font-semibold rounded-lg hover:bg-zinc-200/70 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
                >
                  <Plus className="w-4 h-4" />
                  <span>List Your Device</span>
                </button>
              </div>

              <div className="pt-6 border-t border-zinc-200 grid grid-cols-3 gap-6 text-xs">
                <div>
                  <p className="font-mono text-sm font-semibold tabular-nums text-zinc-900">
                    From ₹2,400/day
                  </p>
                  <p className="text-zinc-500 mt-0.5">Daily hardware rates</p>
                </div>
                <div>
                  <p className="font-mono text-sm font-semibold tabular-nums text-zinc-900">
                    1–90 Days
                  </p>
                  <p className="text-zinc-500 mt-0.5">Auto-quoted bookings</p>
                </div>
                <div>
                  <p className="font-mono text-sm font-semibold tabular-nums text-zinc-900">
                    Private Chat
                  </p>
                  <p className="text-zinc-500 mt-0.5">Safe seller messaging</p>
                </div>
              </div>
            </div>
          </div>

          {/* Right Editorial Photography */}
          <div className="lg:col-span-6">
            <div className="relative h-80 sm:h-[420px] lg:h-full min-h-[380px] rounded-xl overflow-hidden bg-[#EFEFEA] border border-zinc-200">
              <img
                src={HERO_BANNER_IMAGE}
                alt="Curated flagship studio camera, workstation laptop, and planar headphones on travertine plinth"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent p-6 sm:p-7 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div className="text-white">
                  <p className="text-xs font-medium text-zinc-300">Featured Studio Collection</p>
                  <p className="font-display text-base font-semibold mt-0.5">
                    Cinema Optics, Compute &amp; Reference Audio
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onExploreCatalog}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-white border border-white/30 bg-black/40 backdrop-blur-sm px-3.5 py-2 rounded-lg hover:bg-black/60 transition-colors whitespace-nowrap shrink-0 w-fit cursor-pointer"
                >
                  <span>Explore Listings</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Full-Width 4-Column Storefront Guarantee Row */}
        <div className="mt-12 pt-8 border-t border-zinc-200 grid grid-cols-2 lg:grid-cols-4 gap-6">
          <div>
            <p className="text-sm font-semibold text-zinc-900">Transparent Dual Pricing</p>
            <p className="text-xs text-zinc-500 mt-1 leading-relaxed">
              Every device shows original retail price, buy price, and daily rental cost in ₹.
            </p>
          </div>
          <div>
            <p className="text-sm font-semibold text-zinc-900">Instant Upload Alerts</p>
            <p className="text-xs text-zinc-500 mt-1 leading-relaxed">
              Live notifications broadcast whenever members publish new electronics.
            </p>
          </div>
          <div>
            <p className="text-sm font-semibold text-zinc-900">Protected Seller Chat</p>
            <p className="text-xs text-zinc-500 mt-1 leading-relaxed">
              Ask sellers directly inside the site without exposing personal phone or email.
            </p>
          </div>
          <div>
            <p className="text-sm font-semibold text-zinc-900">Free Shipping ₹25,000+</p>
            <p className="text-xs text-zinc-500 mt-1 leading-relaxed">
              Insured courier delivery with Card and Cash on Delivery checkout options.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};
