import React from 'react';
import { User } from 'firebase/auth';
import { Bell, BellRing, CheckCheck, Eye, MessageSquare, X } from 'lucide-react';
import { DeviceItem, DeviceNotification } from '../types/marketplace';
import { getTimestampMillis } from '../services/marketplaceService';
import { formatCurrency } from '../utils/imageCompress';
import { DeviceImage } from './DeviceImage';

interface NotificationsDrawerProps {
  isOpen: boolean;
  user: User | null;
  notifications: DeviceNotification[];
  devices: DeviceItem[];
  lastSeenMs: number;
  browserPermission: NotificationPermission | 'unsupported';
  onClose: () => void;
  onMarkAllSeen: () => void;
  onEnableBrowserAlerts: () => void;
  onInspectDevice: (deviceId: string) => void;
  onContactSeller: (device: DeviceItem) => void;
}

function formatRelativeTime(ms: number): string {
  if (!ms) return 'Just now';
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  return `${diffDays}d ago`;
}

export const NotificationsDrawer: React.FC<NotificationsDrawerProps> = ({
  isOpen,
  user,
  notifications,
  devices,
  lastSeenMs,
  browserPermission,
  onClose,
  onMarkAllSeen,
  onEnableBrowserAlerts,
  onInspectDevice,
  onContactSeller,
}) => {
  if (!isOpen) return null;

  const unreadCount = notifications.filter(
    (n) => getTimestampMillis(n.createdAt) > lastSeenMs && n.ownerId !== user?.uid
  ).length;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-zinc-950/50 backdrop-blur-[2px]">
      <div
        className="w-full max-w-md bg-white h-full flex flex-col border-l border-zinc-200 shadow-2xl"
        role="dialog"
        aria-modal="true"
        aria-label="New Device Upload Notifications"
      >
        <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-blue-700" />
            <h2 className="font-display text-base font-bold text-zinc-900">
              Upload Alerts ({notifications.length})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close upload alerts"
            className="p-2 text-zinc-500 hover:text-zinc-900 rounded-lg hover:bg-zinc-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Controls Bar */}
        <div className="px-6 py-3 bg-[#F7F7F5] border-b border-zinc-200 flex flex-wrap items-center justify-between gap-2">
          {browserPermission !== 'unsupported' && (
            <button
              type="button"
              disabled={browserPermission === 'granted'}
              onClick={onEnableBrowserAlerts}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors ${
                browserPermission === 'granted'
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200 cursor-default'
                  : 'bg-white text-zinc-700 border-zinc-200 hover:bg-zinc-100 cursor-pointer'
              }`}
            >
              <BellRing className="w-3.5 h-3.5" />
              <span>
                {browserPermission === 'granted'
                  ? 'Browser Alerts Active'
                  : browserPermission === 'denied'
                  ? 'Browser Alerts Blocked'
                  : 'Enable Browser Alerts'}
              </span>
            </button>
          )}

          {unreadCount > 0 && (
            <button
              type="button"
              onClick={onMarkAllSeen}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:text-blue-800 cursor-pointer ml-auto"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              <span>Mark {unreadCount} Read</span>
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {notifications.length === 0 ? (
            <div className="py-16 text-center">
              <div className="w-11 h-11 rounded-xl bg-[#EFEFEA] border border-zinc-200 flex items-center justify-center mx-auto mb-4 text-zinc-500">
                <Bell className="w-5 h-5" />
              </div>
              <p className="text-sm font-semibold text-zinc-900 mb-1">
                No recent community uploads yet
              </p>
              <p className="text-xs text-zinc-500 max-w-xs mx-auto leading-relaxed">
                Whenever any member uploads an electronic device for sale or rent, an instant live alert appears here so you can inspect and contact them directly.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-zinc-200">
              {notifications.map((notif) => {
                const liveDevice = devices.find((d) => d.id === notif.deviceId);
                const createdMs = getTimestampMillis(notif.createdAt);
                const isUnread = createdMs > lastSeenMs && notif.ownerId !== user?.uid;
                const isSelf = Boolean(user && user.uid === notif.ownerId);
                const effectiveBuyPrice =
                  notif.forSale && notif.buyPrice > 0 ? notif.buyPrice : notif.originalPrice;

                return (
                  <li
                    key={notif.id}
                    className={`py-4 first:pt-0 ${
                      isUnread ? 'bg-blue-50/40 -mx-3 px-3 rounded-lg' : ''
                    }`}
                  >
                    <div className="flex gap-3.5">
                      <button
                        type="button"
                        onClick={() => {
                          onInspectDevice(notif.deviceId);
                          onClose();
                        }}
                        className="w-20 h-16 rounded-lg overflow-hidden bg-[#EFEFEA] border border-zinc-200 shrink-0 cursor-pointer"
                      >
                        <DeviceImage src={notif.deviceImage} alt={notif.deviceTitle} />
                      </button>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2 text-[11px] text-zinc-500">
                          <span className="truncate">
                            {notif.deviceBrand} · By {notif.ownerName}
                          </span>
                          <span className="font-mono tabular-nums shrink-0">
                            {isUnread ? 'New · ' : ''}
                            {formatRelativeTime(createdMs)}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            onInspectDevice(notif.deviceId);
                            onClose();
                          }}
                          className="text-left w-full cursor-pointer mt-0.5"
                        >
                          <p className="text-sm font-semibold text-zinc-900 truncate hover:text-blue-700">
                            {notif.deviceTitle}
                          </p>
                        </button>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-1 font-mono text-xs tabular-nums">
                          {notif.forSale && (
                            <span className="text-zinc-800 font-semibold">
                              Buy {formatCurrency(effectiveBuyPrice)}
                            </span>
                          )}
                          <span className="text-blue-700 font-semibold">
                            Rent {formatCurrency(notif.rentPricePerDay)}/day
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 mt-3">
                          <button
                            type="button"
                            onClick={() => {
                              onInspectDevice(notif.deviceId);
                              onClose();
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-zinc-900 text-white text-xs font-semibold rounded-md hover:bg-zinc-800 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Inspect</span>
                          </button>

                          {!isSelf && liveDevice && (
                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                onContactSeller(liveDevice);
                              }}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-700 text-white text-xs font-semibold rounded-md hover:bg-blue-800 cursor-pointer"
                            >
                              <MessageSquare className="w-3.5 h-3.5" />
                              <span>Contact Seller</span>
                            </button>
                          )}

                          {isSelf && (
                            <span className="text-[11px] font-medium text-zinc-500">
                              Your upload
                            </span>
                          )}
                        </div>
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
