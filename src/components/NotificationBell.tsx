import React, { useState, useRef, useEffect } from 'react';
import { 
  Bell, CheckCheck, Trash2, Volume2, VolumeX, Laptop, UserPlus, 
  Clock, GraduationCap, RefreshCw, AlertCircle, X, ChevronRight, Check
} from 'lucide-react';
import { AppNotification } from '../types';
import { isSoundEnabled, setSoundEnabled, playNotificationSound } from '../utils/audioUtils';
import { 
  isBrowserNotificationSupported, 
  getBrowserNotificationPermission, 
  requestBrowserNotificationPermission, 
  isBrowserNotificationEnabled, 
  setBrowserNotificationEnabled 
} from '../utils/browserNotification';

interface NotificationBellProps {
  notifications: AppNotification[];
  onMarkAsRead: (id: string) => void;
  onMarkAllAsRead: () => void;
  onDeleteNotification: (id: string) => void;
  onClearAll: () => void;
  onSelectStudent: (studentId: string) => void;
}

export const NotificationBell: React.FC<NotificationBellProps> = ({
  notifications,
  onMarkAsRead,
  onMarkAllAsRead,
  onDeleteNotification,
  onClearAll,
  onSelectStudent
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [soundActive, setSoundActive] = useState<boolean>(() => isSoundEnabled());
  const [browserNotifActive, setBrowserNotifActive] = useState<boolean>(() => isBrowserNotificationEnabled());
  const [browserPermission, setBrowserPermission] = useState<NotificationPermission | 'unsupported'>(() => getBrowserNotificationPermission());

  const dropdownRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const unreadCount = notifications.filter(n => !n.read).length;

  // Sync settings
  const toggleSound = () => {
    const next = !soundActive;
    setSoundActive(next);
    setSoundEnabled(next);
    if (next) {
      playNotificationSound('alert');
    }
  };

  const toggleBrowserNotifications = async () => {
    if (!isBrowserNotificationSupported()) {
      alert("Kechirasiz, brauzeringiz tizim bildirishnomalarini qo‘llab-quvvatlamaydi.");
      return;
    }

    if (browserPermission !== 'granted') {
      const perm = await requestBrowserNotificationPermission();
      setBrowserPermission(perm);
      if (perm === 'granted') {
        setBrowserNotificationEnabled(true);
        setBrowserNotifActive(true);
      } else {
        setBrowserNotificationEnabled(false);
        setBrowserNotifActive(false);
        alert("Brauzer bildirishnomalari uchun ruxsat berilmadi yoki bloklandi. Brauzer sozlamalaridan ruxsat bering.");
      }
    } else {
      const next = !browserNotifActive;
      setBrowserNotifActive(next);
      setBrowserNotificationEnabled(next);
    }
  };

  // Close when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        dropdownRef.current && 
        !dropdownRef.current.contains(e.target as Node) &&
        buttonRef.current && 
        !buttonRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const filteredNotifications = notifications.filter(n => {
    if (filter === 'unread') return !n.read;
    return true;
  });

  const formatNotificationTime = (isoString: string) => {
    try {
      const date = new Date(isoString);
      const now = new Date();
      const diffMs = now.getTime() - date.getTime();
      const diffMins = Math.floor(diffMs / (1000 * 60));
      const diffHours = Math.floor(diffMs / (1000 * 60 * 60));

      if (diffMins < 1) return 'Hozirgina';
      if (diffMins < 60) return `${diffMins} daqiqa oldin`;
      if (diffHours < 24) return `${diffHours} soat oldin`;

      return date.toLocaleDateString('uz-UZ', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch (e) {
      return isoString;
    }
  };

  const getNotificationIcon = (type: AppNotification['type']) => {
    switch (type) {
      case 'new_lead':
        return (
          <div className="w-8 h-8 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center shrink-0">
            <UserPlus className="w-4 h-4" />
          </div>
        );
      case 'unhandled_lead':
        return (
          <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center shrink-0 animate-pulse">
            <Clock className="w-4 h-4" />
          </div>
        );
      case 'student_registered':
        return (
          <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
            <GraduationCap className="w-4 h-4" />
          </div>
        );
      case 'status_changed':
        return (
          <div className="w-8 h-8 rounded-xl bg-purple-100 text-purple-600 flex items-center justify-center shrink-0">
            <RefreshCw className="w-4 h-4" />
          </div>
        );
      default:
        return (
          <div className="w-8 h-8 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center shrink-0">
            <AlertCircle className="w-4 h-4" />
          </div>
        );
    }
  };

  const handleItemClick = (notif: AppNotification) => {
    if (!notif.read) {
      onMarkAsRead(notif.id);
    }
    if (notif.studentId) {
      onSelectStudent(notif.studentId);
      setIsOpen(false);
    }
  };

  return (
    <div className="relative inline-block text-left">
      {/* Bell Button */}
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={`relative p-2 rounded-xl border transition flex items-center justify-center cursor-pointer ${
          unreadCount > 0
            ? 'bg-amber-50/80 hover:bg-amber-100 text-amber-800 border-amber-300 shadow-2xs'
            : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-200'
        }`}
        id="btn-header-notifications"
        title="Bildirishnomalar tizimi"
        aria-label="Bildirishnomalar"
      >
        <Bell className={`w-4 h-4 ${unreadCount > 0 ? 'text-amber-600 animate-pulse' : 'text-slate-600'}`} />
        
        {/* Unread badge count */}
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 bg-rose-600 text-white text-[10px] font-black rounded-full flex items-center justify-center shadow-xs animate-bounce">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {/* Popover Dropdown */}
      {isOpen && (
        <div
          ref={dropdownRef}
          className="absolute right-0 mt-2 w-80 sm:w-96 max-w-[95vw] bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden z-50 animate-slide-up flex flex-col max-h-[85vh]"
          style={{ transformOrigin: 'top right' }}
        >
          {/* Header */}
          <div className="p-3.5 bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 text-white flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-white/10 flex items-center justify-center">
                <Bell className="w-4 h-4 text-amber-400" />
              </div>
              <div>
                <h4 className="text-xs font-bold tracking-tight flex items-center gap-1.5">
                  Bildirishnomalar
                  {unreadCount > 0 && (
                    <span className="bg-rose-500 text-white text-[10px] font-extrabold px-1.5 py-0.2 rounded-full">
                      {unreadCount} yangi
                    </span>
                  )}
                </h4>
                <p className="text-[10px] text-slate-300">MAGISTR CRM jonli xabardorlik</p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={onMarkAllAsRead}
                  className="p-1 hover:bg-white/10 text-slate-300 hover:text-white rounded-lg transition text-[11px] flex items-center gap-1 px-1.5 cursor-pointer"
                  title="Barchasini o‘qilgan deb belgilash"
                  id="btn-notif-mark-all-read"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  <span className="text-[10px] font-semibold hidden sm:inline">O‘qildi</span>
                </button>
              )}
              {notifications.length > 0 && (
                <button
                  type="button"
                  onClick={onClearAll}
                  className="p-1 hover:bg-rose-500/20 text-rose-300 hover:text-rose-200 rounded-lg transition text-[11px] flex items-center gap-1 px-1.5 cursor-pointer"
                  title="Barcha bildirishnomalarni tozalash"
                  id="btn-notif-clear-all"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-1 hover:bg-white/10 text-slate-400 hover:text-white rounded-lg transition cursor-pointer ml-0.5"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Quick Controls Bar: Audio & Browser pop-up toggles */}
          <div className="bg-slate-50 border-b border-slate-200 px-3 py-2 flex items-center justify-between text-xs">
            <div className="flex items-center gap-3">
              {/* Audio Chime Toggle */}
              <button
                type="button"
                onClick={toggleSound}
                className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer border ${
                  soundActive 
                    ? 'bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100' 
                    : 'bg-slate-100 text-slate-500 border-slate-200 hover:bg-slate-200'
                }`}
                title={soundActive ? "Ovozli signal yoqilgan" : "Ovozli signal o‘chirilgan"}
                id="btn-notif-toggle-sound"
              >
                {soundActive ? <Volume2 className="w-3 h-3 text-blue-600" /> : <VolumeX className="w-3 h-3 text-slate-400" />}
                <span>Ovoz {soundActive ? 'Yoqiq' : 'O‘chiq'}</span>
              </button>

              {/* OS Browser Notification Toggle */}
              <button
                type="button"
                onClick={toggleBrowserNotifications}
                className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer border ${
                  browserNotifActive && browserPermission === 'granted'
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                    : 'bg-slate-100 text-slate-500 border-slate-200 hover:bg-slate-200'
                }`}
                title="Brauzer pop-up (OS darajasidagi) bildirishnomalari"
                id="btn-notif-toggle-browser"
              >
                <Laptop className="w-3 h-3" />
                <span>Pop-up {browserNotifActive && browserPermission === 'granted' ? 'Faol' : 'O‘chiq'}</span>
              </button>
            </div>

            {/* Filter Pills */}
            <div className="flex items-center gap-1 bg-slate-200/80 p-0.5 rounded-lg text-[11px]">
              <button
                type="button"
                onClick={() => setFilter('all')}
                className={`px-2 py-0.5 rounded-md font-bold transition cursor-pointer ${
                  filter === 'all' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Barchasi ({notifications.length})
              </button>
              <button
                type="button"
                onClick={() => setFilter('unread')}
                className={`px-2 py-0.5 rounded-md font-bold transition cursor-pointer ${
                  filter === 'unread' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Yangi ({unreadCount})
              </button>
            </div>
          </div>

          {/* List of Notifications */}
          <div className="overflow-y-auto flex-1 divide-y divide-slate-100 max-h-[380px]">
            {filteredNotifications.length === 0 ? (
              <div className="p-8 text-center text-slate-400">
                <div className="w-12 h-12 mx-auto rounded-full bg-slate-100 flex items-center justify-center text-slate-400 mb-2">
                  <Bell className="w-6 h-6 opacity-40" />
                </div>
                <p className="text-xs font-bold text-slate-600">
                  {filter === 'unread' ? "O‘qilmagan bildirishnomalar yo‘q" : "Hozircha hech qanday bildirishnoma yo‘q"}
                </p>
                <p className="text-[11px] text-slate-400 mt-1">
                  Yangi murojaat yoki eslatmalar paydo bo‘lishi bilan bu yerda aks etadi.
                </p>
              </div>
            ) : (
              filteredNotifications.map((notif) => (
                <div
                  key={notif.id}
                  onClick={() => handleItemClick(notif)}
                  className={`p-3 transition flex items-start gap-3 cursor-pointer group hover:bg-slate-50 relative ${
                    !notif.read ? 'bg-blue-50/40' : 'bg-white'
                  }`}
                  id={`notif-item-${notif.id}`}
                >
                  {/* Unread indicator dot */}
                  {!notif.read && (
                    <span className="absolute top-3 right-3 w-2 h-2 rounded-full bg-blue-600 ring-4 ring-blue-100" />
                  )}

                  {/* Icon */}
                  {getNotificationIcon(notif.type)}

                  {/* Body */}
                  <div className="flex-1 min-w-0 pr-4">
                    <div className="flex items-center gap-1.5 flex-wrap mb-0.5">
                      <span className={`text-xs font-bold ${!notif.read ? 'text-slate-900' : 'text-slate-700'}`}>
                        {notif.title}
                      </span>
                      {notif.branchName && (
                        <span className="text-[10px] font-semibold px-1.5 py-0.2 rounded bg-slate-100 text-slate-600 border border-slate-200">
                          {notif.branchName}
                        </span>
                      )}
                      {notif.source && (
                        <span className="text-[10px] font-semibold px-1.5 py-0.2 rounded bg-indigo-50 text-indigo-700 border border-indigo-200">
                          {notif.source}
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-slate-600 leading-snug line-clamp-2">
                      {notif.message}
                    </p>

                    <div className="flex items-center justify-between mt-1.5 text-[10px] text-slate-400">
                      <span className="font-mono flex items-center gap-1">
                        <Clock className="w-3 h-3 text-slate-400" />
                        {formatNotificationTime(notif.createdAt)}
                      </span>

                      {notif.studentId && (
                        <span className="text-blue-600 font-bold group-hover:underline flex items-center gap-0.5">
                          Ochish <ChevronRight className="w-3 h-3" />
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Single Delete Action */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteNotification(notif.id);
                    }}
                    className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition cursor-pointer shrink-0"
                    title="O‘chirish"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>

          {/* Footer */}
          <div className="p-2.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-500">
            <span>MAGISTR Notification Hub</span>
            <span className="font-mono text-[10px]">Real-time &bull; Audio &bull; Pop-up</span>
          </div>
        </div>
      )}
    </div>
  );
};

export default NotificationBell;
