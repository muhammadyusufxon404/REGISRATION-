import React, { useState, useEffect } from 'react';
import { 
  Bot, Send, CheckCircle2, XCircle, AlertTriangle, ShieldCheck, 
  RefreshCw, Power, KeyRound, User, Users, ExternalLink, HelpCircle, 
  Smartphone, MessageSquare, Clock, Calendar, Check, X, Eye, EyeOff, 
  Sparkles, FileText, Plus, Edit2, Trash2, ToggleLeft, ToggleRight,
  ShieldAlert, UserCheck, UserX, ArrowRight, Bell, Activity, Zap
} from 'lucide-react';
import { Student, Branch, TelegramUser } from '../types';
import { safeFetchJson } from '../lib/api';
import { 
  calculateCRMStats, 
  formatFullStatsTelegramMessage, 
  formatAllBranchesSummaryTelegramMessage,
  formatTodayQuickReportMessage, 
  format2359DailyReportMessage,
  getTashkentDateString 
} from '../../server/botLogic';

interface TelegramBotModalProps {
  isOpen: boolean;
  onClose: () => void;
  isAdmin: boolean;
  adminPassword?: string;
  students: Student[];
  branches: Branch[];
  onConfigUpdated?: () => void;
}

export function TelegramBotModal({
  isOpen,
  onClose,
  isAdmin,
  adminPassword = '7777',
  students,
  branches,
  onConfigUpdated
}: TelegramBotModalProps) {
  const [activeTab, setActiveTab] = useState<'users' | 'settings' | 'simulator' | 'guide'>('users');

  // Bot Settings states
  const [botToken, setBotToken] = useState('');
  const [isActive, setIsActive] = useState(false);
  const [botConfigured, setBotConfigured] = useState(false);
  const [botTokenConfigured, setBotTokenConfigured] = useState(false);
  const [botUsername, setBotUsername] = useState('');
  const [botFirstName, setBotFirstName] = useState('');
  const [lastTestedAt, setLastTestedAt] = useState<string | null>(null);
  const [lastDailyReportSentAt, setLastDailyReportSentAt] = useState<string | null>(null);
  const [lastMorningRemindersSentAt, setLastMorningRemindersSentAt] = useState<string | null>(null);

  // 24/7 Automation & Timely Function Flags
  const [notifyOnNewStudent, setNotifyOnNewStudent] = useState(true);
  const [notifyDailyReportAt2359, setNotifyDailyReportAt2359] = useState(true);
  const [notifyMorningDigestAt0900, setNotifyMorningDigestAt0900] = useState(true);
  const [diagnostics, setDiagnostics] = useState<any>(null);

  // Users states
  const [telegramUsers, setTelegramUsers] = useState<TelegramUser[]>([]);
  const [isAddUserOpen, setIsAddUserOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<TelegramUser | null>(null);
  
  // User Form
  const [formName, setFormName] = useState('');
  const [formTelegramId, setFormTelegramId] = useState('');
  const [formRole, setFormRole] = useState('Rahbar');
  const [formActive, setFormActive] = useState(true);

  // UI state
  const [showToken, setShowToken] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);
  const [userToDelete, setUserToDelete] = useState<TelegramUser | null>(null);

  // Simulator states
  const [simSenderId, setSimSenderId] = useState('');
  const [simHistory, setSimHistory] = useState<Array<{ sender: 'user' | 'bot'; text: string; time: string; markup?: any }>>([]);
  const [simInputText, setSimInputText] = useState('');

  // Fetch current settings on open
  useEffect(() => {
    if (isOpen && isAdmin) {
      fetchSettingsAndUsers();
    }
  }, [isOpen, isAdmin]);

  const fetchSettingsAndUsers = async () => {
    setIsLoading(true);
    setStatusMsg(null);
    try {
      // 1. Fetch settings (Super Admin auth)
      const res = await safeFetchJson<{ ok: boolean; settings?: any }>('/api/telegram/settings/get', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'X-Admin-Role': 'superadmin',
          'Authorization': 'Bearer superadmin'
        },
        body: JSON.stringify({ adminAuth: adminPassword || 'superadmin' })
      });

      if (res.ok && res.data?.settings) {
        const s = res.data.settings;
        setBotToken(s.botToken || '');
        setIsActive(Boolean(s.isActive));
        setBotUsername(s.botUsername || '');
        setBotFirstName(s.botFirstName || '');
        setLastTestedAt(s.lastTestedAt || null);
        setLastDailyReportSentAt(s.lastDailyReportSentAt || null);
        setLastMorningRemindersSentAt(s.lastMorningRemindersSentAt || null);
        if (s.notifyOnNewStudent !== undefined) setNotifyOnNewStudent(Boolean(s.notifyOnNewStudent));
        if (s.notifyDailyReportAt2359 !== undefined) setNotifyDailyReportAt2359(Boolean(s.notifyDailyReportAt2359));
        if (s.notifyMorningDigestAt0900 !== undefined) setNotifyMorningDigestAt0900(Boolean(s.notifyMorningDigestAt0900));
        setBotTokenConfigured(Boolean(s.hasToken || (s.botToken && s.botToken.length > 5)));
        setBotConfigured(Boolean(s.isActive && (s.hasToken || s.botToken)));
        if (Array.isArray(s.users)) {
          setTelegramUsers(s.users);
          if (s.users.length > 0 && !simSenderId) {
            setSimSenderId(s.users[0].telegramId);
          }
        }
      }

      // 2. Fetch diagnostics for 24/7 status
      const diagRes = await safeFetchJson<{ success: boolean; diagnostics?: any }>('/api/telegram/diagnostics');
      if (diagRes.ok && diagRes.data?.diagnostics) {
        setDiagnostics(diagRes.data.diagnostics);
      }

      // 3. Also directly fetch users from /api/telegram/users to guarantee latest Firestore state
      const usersRes = await safeFetchJson<{ success: boolean; users?: TelegramUser[] }>('/api/telegram/users');
      if (usersRes.ok && Array.isArray(usersRes.data?.users)) {
        setTelegramUsers(usersRes.data.users);
        if (usersRes.data.users.length > 0 && !simSenderId) {
          setSimSenderId(usersRes.data.users[0].telegramId);
        }
      }
    } catch (err: any) {
      console.warn('Telegram sozlamalarini yuklashda xatolik:', err.message);
      setStatusMsg({ type: 'error', text: `❌ Foydalanuvchini saqlashda xatolik yuz berdi: ${err.message || "Yuklab bo'lmadi"}` });
    } finally {
      setIsLoading(false);
    }
  };

  if (!isOpen) return null;

  // Strict check: Only Super Admin can access!
  if (!isAdmin) {
    return (
      <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-3xl p-8 max-w-md w-full text-center shadow-2xl border border-rose-200">
          <div className="w-16 h-16 bg-rose-100 text-rose-600 rounded-full flex items-center justify-center mx-auto mb-4">
            <AlertTriangle className="w-8 h-8" />
          </div>
          <h3 className="text-xl font-bold text-slate-900">Ruxsat berilmagan!</h3>
          <p className="text-sm text-slate-600 mt-2">
            Telegram bot sozlamalari faqat <b>Super Admin</b> uchun ochiq. Oddiy admin yoki operatorlar bu ma'lumotlarni ko'ra olmaydi.
          </p>
          <button
            onClick={onClose}
            className="mt-6 px-6 py-2.5 bg-slate-900 text-white rounded-xl text-sm font-semibold hover:bg-slate-800 transition"
          >
            Yopish
          </button>
        </div>
      </div>
    );
  }

  // Save Settings Handler
  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    setActionLoading('save');

    try {
      const res = await safeFetchJson<{ ok: boolean; message?: string; settings?: any; error?: string }>('/api/telegram/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          botToken: botToken.trim(),
          isActive,
          notifyOnNewStudent,
          notifyDailyReportAt2359,
          notifyMorningDigestAt0900,
          adminAuth: adminPassword
        })
      });

      if (res.ok && res.data?.ok) {
        setStatusMsg({
          type: 'success',
          text: res.data.message || "Telegram bot sozlamalari muvaffaqiyatli saqlandi!"
        });
        if (res.data.settings) {
          setBotUsername(res.data.settings.botUsername || '');
          setBotFirstName(res.data.settings.botFirstName || '');
          setBotTokenConfigured(Boolean(res.data.settings.botToken));
          setBotConfigured(Boolean(res.data.settings.isActive && res.data.settings.botToken));
        }
        if (onConfigUpdated) onConfigUpdated();
      } else {
        setStatusMsg({
          type: 'error',
          text: res.error || res.data?.error || "Sozlamalarni saqlashda xatolik yuz berdi"
        });
      }
    } catch (err: any) {
      setStatusMsg({
        type: 'error',
        text: err.message || "Server bilan aloqa uzildi"
      });
    } finally {
      setActionLoading(null);
    }
  };

  // Connect / Disconnect Bot
  const handleToggleBotConnection = async (targetActive: boolean) => {
    setStatusMsg(null);
    setActionLoading(targetActive ? 'connect' : 'disconnect');

    const endpoint = targetActive ? '/api/telegram/connect' : '/api/telegram/disconnect';

    try {
      const res = await safeFetchJson<any>(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ adminAuth: adminPassword })
      });

      if (res.ok && (res.data?.ok || res.data?.success)) {
        setIsActive(targetActive);
        setStatusMsg({
          type: 'success',
          text: res.data.message || (targetActive ? "Bot muvaffaqiyatli faollashtirildi!" : "Bot to'xtatildi!")
        });
        if (res.data.settings) {
          setBotUsername(res.data.settings.botUsername || '');
        }
        if (onConfigUpdated) onConfigUpdated();
      } else {
        setStatusMsg({
          type: 'error',
          text: res.error || res.data?.error || "Xatolik yuz berdi"
        });
      }
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err.message || "Tarmoq xatosi" });
    } finally {
      setActionLoading(null);
    }
  };

  // Send Test Message
  const handleSendTestMessage = async (targetTelegramId?: string) => {
    setStatusMsg(null);
    setActionLoading('test');

    try {
      const res = await safeFetchJson<any>('/api/telegram/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          adminAuth: adminPassword,
          telegramId: targetTelegramId 
        })
      });

      if (res.ok && (res.data?.ok || res.data?.success)) {
        setStatusMsg({
          type: 'success',
          text: res.data.message || "Test xabari muvaffaqiyatli yuborildi!"
        });
        setLastTestedAt(new Date().toISOString());
      } else {
        setStatusMsg({
          type: 'error',
          text: res.error || res.data?.error || "Test xabari yuborilmadi"
        });
      }
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err.message || "Xatolik" });
    } finally {
      setActionLoading(null);
    }
  };

  // Trigger Manual 23:59 Daily Report
  const handleSendDailyReportNow = async () => {
    setStatusMsg(null);
    setActionLoading('daily_report');

    try {
      const res = await safeFetchJson<any>('/api/telegram/send-daily-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ adminAuth: adminPassword })
      });

      if (res.ok && (res.data?.ok || res.data?.success)) {
        setStatusMsg({
          type: 'success',
          text: res.data.message || "Kunlik hisobot barcha rahbarlarga yuborildi!"
        });
      } else {
        setStatusMsg({
          type: 'error',
          text: res.error || res.data?.error || "Hisobot yuborilmadi"
        });
      }
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err.message || "Xatolik" });
    } finally {
      setActionLoading(null);
    }
  };

  // Trigger Manual 09:00 Morning Reminders Digest
  const handleSendMorningRemindersNow = async () => {
    setStatusMsg(null);
    setActionLoading('morning_reminders');

    try {
      const res = await safeFetchJson<any>('/api/telegram/send-morning-reminders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ adminAuth: adminPassword })
      });

      if (res.ok && (res.data?.ok || res.data?.success)) {
        setStatusMsg({
          type: 'success',
          text: res.data.message || "Bugungi vazifalar va eslatmalar xabarnomasi yuborildi!"
        });
      } else {
        setStatusMsg({
          type: 'error',
          text: res.error || res.data?.error || "Eslatmalarni yuborishda xatolik"
        });
      }
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err.message || "Xatolik" });
    } finally {
      setActionLoading(null);
    }
  };

  // User Management Handlers (Requirement #2, #3, #4, #5, #6, #7, #13, #14)
  const handleAddUserSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanId = formTelegramId.trim();
    const cleanName = formName.trim();

    if (!cleanName) {
      setStatusMsg({ type: 'error', text: "❌ Foydalanuvchi ismi kiritilishi shart." });
      return;
    }
    // Requirement #7: Telegram ID noto‘g‘ri
    if (!cleanId || !/^\d+$/.test(cleanId)) {
      setStatusMsg({ type: 'error', text: "❌ Telegram ID noto‘g‘ri." });
      return;
    }

    // Requirement #7: Bir xil Telegram ID qayta qo‘shilmasin
    if (telegramUsers.some(u => String(u.telegramId).trim() === cleanId)) {
      setStatusMsg({ type: 'error', text: "⚠️ Ushbu Telegram ID allaqachon tizimga qo‘shilgan." });
      return;
    }

    setActionLoading('save_user');
    try {
      const res = await safeFetchJson<any>('/api/telegram/users', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'X-Admin-Role': 'superadmin',
          'Authorization': 'Bearer superadmin'
        },
        body: JSON.stringify({
          name: cleanName,
          telegramId: cleanId,
          role: formRole,
          active: formActive,
          adminAuth: adminPassword || 'superadmin'
        })
      });

      if (res.ok && res.data?.success) {
        setStatusMsg({ type: 'success', text: "✅ Foydalanuvchi muvaffaqiyatli qo‘shildi." });
        setIsAddUserOpen(false);
        setFormName('');
        setFormTelegramId('');
        setFormRole('Rahbar');
        setFormActive(true);
        fetchSettingsAndUsers();
      } else {
        setStatusMsg({ type: 'error', text: `❌ Foydalanuvchini saqlashda xatolik yuz berdi: ${res.error || res.data?.error || "Qo'shishda xatolik"}` });
      }
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: `❌ Foydalanuvchini saqlashda xatolik yuz berdi: ${err.message || "Xatolik"}` });
    } finally {
      setActionLoading(null);
    }
  };

  const handleEditUserSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;

    const cleanId = formTelegramId.trim();
    const cleanName = formName.trim();

    if (!cleanName) {
      setStatusMsg({ type: 'error', text: "❌ Foydalanuvchi ismi kiritilishi shart." });
      return;
    }

    if (!cleanId || !/^\d+$/.test(cleanId)) {
      setStatusMsg({ type: 'error', text: "❌ Telegram ID noto‘g‘ri." });
      return;
    }

    // Duplicate check excluding current user
    if (telegramUsers.some(u => u.id !== editingUser.id && String(u.telegramId).trim() === cleanId)) {
      setStatusMsg({ type: 'error', text: "⚠️ Ushbu Telegram ID allaqachon tizimga qo‘shilgan." });
      return;
    }

    setActionLoading('save_user');
    try {
      const res = await safeFetchJson<any>(`/api/telegram/users/${editingUser.id}`, {
        method: 'PUT',
        headers: { 
          'Content-Type': 'application/json',
          'X-Admin-Role': 'superadmin',
          'Authorization': 'Bearer superadmin'
        },
        body: JSON.stringify({
          name: cleanName,
          telegramId: cleanId,
          role: formRole,
          active: formActive,
          adminAuth: adminPassword || 'superadmin'
        })
      });

      if (res.ok && res.data?.success) {
        setStatusMsg({ type: 'success', text: "✅ Foydalanuvchi muvaffaqiyatli yangilandi." });
        setEditingUser(null);
        fetchSettingsAndUsers();
      } else {
        setStatusMsg({ type: 'error', text: `❌ Foydalanuvchini saqlashda xatolik yuz berdi: ${res.error || res.data?.error || "Yangilashda xatolik"}` });
      }
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: `❌ Foydalanuvchini saqlashda xatolik yuz berdi: ${err.message || "Xatolik"}` });
    } finally {
      setActionLoading(null);
    }
  };

  const handleToggleUserActive = async (user: TelegramUser) => {
    setActionLoading(`toggle_${user.id}`);
    try {
      const res = await safeFetchJson<any>(`/api/telegram/users/${user.id}/toggle`, {
        method: 'PATCH',
        headers: { 
          'Content-Type': 'application/json',
          'X-Admin-Role': 'superadmin',
          'Authorization': 'Bearer superadmin'
        },
        body: JSON.stringify({ adminAuth: adminPassword || 'superadmin' })
      });

      if (res.ok && res.data?.success) {
        setTelegramUsers(prev => prev.map(u => u.id === user.id ? { ...u, active: res.data.active } : u));
        setStatusMsg({
          type: 'info',
          text: `${user.name} holati: ${res.data.active ? "🟢 Faol" : "🔴 Bloklangan"}`
        });
      } else {
        setStatusMsg({ type: 'error', text: `❌ Holatni o‘zgartirishda xatolik: ${res.error || res.data?.error || "Xatolik"}` });
      }
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: `❌ Xatolik: ${err.message}` });
    } finally {
      setActionLoading(null);
    }
  };

  const handleDeleteUserClick = (user: TelegramUser) => {
    setUserToDelete(user);
  };

  const confirmDeleteUser = async () => {
    if (!userToDelete) return;
    const user = userToDelete;
    setActionLoading(`del_${user.id}`);
    try {
      const res = await safeFetchJson<any>(`/api/telegram/users/${user.id}`, {
        method: 'DELETE',
        headers: { 
          'Content-Type': 'application/json',
          'X-Admin-Role': 'superadmin',
          'Authorization': 'Bearer superadmin'
        },
        body: JSON.stringify({ adminAuth: adminPassword || 'superadmin' })
      });

      if (res.ok && res.data?.success) {
        setTelegramUsers(prev => prev.filter(u => u.id !== user.id));
        setStatusMsg({ type: 'success', text: "✅ Foydalanuvchi muvaffaqiyatli o‘chirildi." });
        setUserToDelete(null);
      } else {
        setStatusMsg({ type: 'error', text: `❌ Foydalanuvchini saqlashda xatolik yuz berdi: ${res.error || res.data?.error || "O'chirishda xatolik"}` });
      }
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: `❌ Foydalanuvchini saqlashda xatolik yuz berdi: ${err.message}` });
    } finally {
      setActionLoading(null);
    }
  };

  // Simulator Send Action
  const handleSimulateSend = async (customCommand?: string, customCallback?: string) => {
    const textToSend = customCommand || simInputText.trim();
    if (!textToSend && !customCallback) return;

    const time = new Date().toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit' });

    if (textToSend) {
      setSimHistory(prev => [...prev, { sender: 'user', text: textToSend, time }]);
      setSimInputText('');
    }

    try {
      const res = await safeFetchJson<any>('/api/telegram/simulate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          senderId: simSenderId.trim(),
          text: textToSend,
          callbackData: customCallback
        })
      });

      if (res.ok && res.data) {
        setSimHistory(prev => [
          ...prev, 
          { 
            sender: 'bot', 
            text: res.data.response, 
            time: new Date().toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit' }),
            markup: res.data 
          }
        ]);
      }
    } catch (err: any) {
      setSimHistory(prev => [
        ...prev,
        {
          sender: 'bot',
          text: `⚠️ Tarmoq xatosi: ${err.message}`,
          time
        }
      ]);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center z-50 p-3 sm:p-6 overflow-y-auto animate-fadeIn">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden my-auto">
        
        {/* MODAL HEADER */}
        <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 text-white rounded-t-3xl">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 bg-indigo-500/20 border border-indigo-400/30 rounded-2xl flex items-center justify-center text-indigo-300">
              <Bot className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold">Telegram Bot Sozlamalari</h2>
                <span className="px-2.5 py-0.5 text-xs font-semibold rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3" /> Super Admin
                </span>
              </div>
              <p className="text-xs text-slate-300">
                Rahbarlar uchun real-time statistika va 23:59 avtomatik hisobot tizimi
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* STATUS BANNER */}
        {statusMsg && (
          <div className={`px-6 py-3 text-xs font-medium flex items-center justify-between border-b ${
            statusMsg.type === 'success' 
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200' 
              : statusMsg.type === 'error'
              ? 'bg-rose-50 text-rose-800 border-rose-200'
              : 'bg-blue-50 text-blue-800 border-blue-200'
          }`}>
            <div className="flex items-center gap-2">
              {statusMsg.type === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
              {statusMsg.type === 'error' && <XCircle className="w-4 h-4 text-rose-600" />}
              {statusMsg.type === 'info' && <Sparkles className="w-4 h-4 text-blue-600" />}
              <span>{statusMsg.text}</span>
            </div>
            <button onClick={() => setStatusMsg(null)} className="text-slate-400 hover:text-slate-700">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* NAVIGATION TABS */}
        <div className="px-6 border-b border-slate-100 flex items-center gap-2 bg-slate-50/70">
          <button
            onClick={() => setActiveTab('users')}
            className={`py-3 px-4 text-xs font-semibold flex items-center gap-2 border-b-2 transition ${
              activeTab === 'users'
                ? 'border-indigo-600 text-indigo-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Users className="w-4 h-4" />
            Ruxsat berilgan rahbarlar
            <span className="ml-1 px-2 py-0.5 rounded-full text-[10px] bg-indigo-100 text-indigo-700 font-bold">
              {telegramUsers.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('settings')}
            className={`py-3 px-4 text-xs font-semibold flex items-center gap-2 border-b-2 transition ${
              activeTab === 'settings'
                ? 'border-indigo-600 text-indigo-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Bot className="w-4 h-4" />
            Bot Sozlamalari
            {isActive && (
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('simulator')}
            className={`py-3 px-4 text-xs font-semibold flex items-center gap-2 border-b-2 transition ${
              activeTab === 'simulator'
                ? 'border-indigo-600 text-indigo-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <MessageSquare className="w-4 h-4" />
            Jonli Simulyator
          </button>

          <button
            onClick={() => setActiveTab('guide')}
            className={`py-3 px-4 text-xs font-semibold flex items-center gap-2 border-b-2 transition ${
              activeTab === 'guide'
                ? 'border-indigo-600 text-indigo-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <HelpCircle className="w-4 h-4" />
            Qo‘llanma
          </button>
        </div>

        {/* MODAL CONTENT BODY */}
        <div className="flex-1 overflow-y-auto p-6 bg-slate-50/40">
          
          {/* TAB 1: RUXSAT BERILGAN FOYDALANUVCHILAR (USERS) */}
          {activeTab === 'users' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <Users className="w-4 h-4 text-indigo-600" />
                    Bir nechta Rahbarlarni Botga Ulash
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    Bitta Telegram botdan bir nechta rahbar bir vaqtda foydalanishi mumkin (Odiljon, Orifjon, Hulkar...).
                    Har bir foydalanuvchi faqat o'z Telegram ID si orqali avtorizatsiyadan o'tadi.
                  </p>
                </div>
                <button
                  id="btn-add-telegram-user"
                  onClick={() => {
                    setEditingUser(null);
                    setFormName('');
                    setFormTelegramId('');
                    setFormRole('Rahbar');
                    setFormActive(true);
                    setIsAddUserOpen(true);
                  }}
                  className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-sm transition whitespace-nowrap self-start sm:self-auto"
                >
                  <Plus className="w-4 h-4" /> ➕ Foydalanuvchi qo‘shish
                </button>
              </div>

              {/* USER LIST TABLE */}
              <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
                <div className="px-5 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                  <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                    Ruxsat berilgan rahbarlar ({telegramUsers.length})
                  </span>
                  <button
                    onClick={fetchSettingsAndUsers}
                    className="text-xs text-indigo-600 hover:text-indigo-800 font-medium flex items-center gap-1"
                  >
                    <RefreshCw className="w-3 h-3" /> Yangilash
                  </button>
                </div>

                {telegramUsers.length === 0 ? (
                  <div className="p-10 text-center">
                    <Users className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                    <p className="text-sm font-bold text-slate-700">Hozircha Telegram foydalanuvchilari qo‘shilmagan.</p>
                    <p className="text-xs text-slate-500 mt-1">
                      Yuqoridagi <b>"➕ Foydalanuvchi qo‘shish"</b> tugmasi orqali yangi rahbar qo‘shishingiz mumkin.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {telegramUsers.map((user) => (
                      <div key={user.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/60 transition">
                        <div className="flex items-center gap-3">
                          <div className={`w-10 h-10 rounded-2xl flex items-center justify-center font-bold text-sm ${
                            user.active ? 'bg-indigo-50 text-indigo-600 border border-indigo-100' : 'bg-slate-100 text-slate-400'
                          }`}>
                            {user.name.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-bold text-slate-900">{user.name}</span>
                              <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100 text-slate-700">
                                {user.role || 'Rahbar'}
                              </span>
                              {user.active ? (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1">
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span> 🟢 Faol
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-50 text-rose-700 border border-rose-200 flex items-center gap-1">
                                  <span className="w-1.5 h-1.5 rounded-full bg-rose-500"></span> 🔴 Bloklangan
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-3 text-xs text-slate-500 mt-0.5 font-mono">
                              <span>Telegram ID: <b className="text-slate-800">{user.telegramId}</b></span>
                              {user.createdAt && <span>Qo‘shilgan: {user.createdAt}</span>}
                            </div>
                          </div>
                        </div>

                        {/* ACTIONS (Faollashtirish/Bloklash, Test, Tahrirlash, O'chirish) */}
                        <div className="flex items-center gap-1.5 self-end sm:self-auto">
                          <button
                            id={`btn-toggle-${user.id}`}
                            onClick={() => handleToggleUserActive(user)}
                            disabled={actionLoading === `toggle_${user.id}`}
                            className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1 transition ${
                              user.active
                                ? 'bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200'
                                : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200'
                            }`}
                            title={user.active ? "Bloklash" : "Faollashtirish"}
                          >
                            {actionLoading === `toggle_${user.id}` ? (
                              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                            ) : user.active ? (
                              <span>🔴 Bloklash</span>
                            ) : (
                              <span>🟢 Faollashtirish</span>
                            )}
                          </button>

                          <button
                            onClick={() => handleSendTestMessage(user.telegramId)}
                            disabled={actionLoading === 'test' || !user.active}
                            className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition"
                            title="Shu rahbar akkauntiga test xabar yuborish"
                          >
                            <Send className="w-4 h-4" />
                          </button>

                          <button
                            id={`btn-edit-${user.id}`}
                            onClick={() => {
                              setEditingUser(user);
                              setFormName(user.name);
                              setFormTelegramId(user.telegramId);
                              setFormRole(user.role || 'Rahbar');
                              setFormActive(user.active);
                            }}
                            className="px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:text-blue-600 hover:bg-blue-50 border border-slate-200 rounded-xl transition flex items-center gap-1"
                            title="Tahrirlash"
                          >
                            <Edit2 className="w-3.5 h-3.5 text-blue-600" /> ✏️ Tahrirlash
                          </button>

                          <button
                            id={`btn-del-${user.id}`}
                            onClick={() => handleDeleteUserClick(user)}
                            disabled={actionLoading === `del_${user.id}`}
                            className="px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:text-rose-600 hover:bg-rose-50 border border-slate-200 rounded-xl transition flex items-center gap-1"
                            title="O‘chirish"
                          >
                            <Trash2 className="w-3.5 h-3.5 text-rose-600" /> 🗑 O‘chirish
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* QUICK INFO BANNER */}
              <div className="bg-indigo-50/60 border border-indigo-100 rounded-2xl p-4 text-xs text-indigo-950 flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-indigo-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">Xavfsizlik va avtorizatsiya kafolati:</p>
                  <p className="text-slate-600 mt-0.5">
                    Faqat yuqoridagi ro‘yxatda mavjud va <b>"Faol"</b> holatdagi Telegram ID egalari botga kirib statistikani ko‘ra oladi.
                    Begona yoki bloklangan foydalanuvchilarga avtomatik ravishda <i>"❌ Sizda ushbu botdan foydalanish huquqi mavjud emas"</i> xabari chiqadi va hech qanday CRM ma'lumoti oshkor qilinmaydi.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: BOT SOZLAMALARI (SETTINGS) */}
          {activeTab === 'settings' && (
            <div className="space-y-6">
              {/* CURRENT BOT STATUS CARD */}
              <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${
                    isActive ? 'bg-emerald-50 text-emerald-600 border border-emerald-200' : 'bg-slate-100 text-slate-400'
                  }`}>
                    <Bot className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-slate-900">
                        {botUsername ? botUsername : "Telegram Bot"}
                      </span>
                      <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold flex items-center gap-1.5 ${
                        isActive && (botTokenConfigured || botToken)
                          ? 'bg-emerald-100 text-emerald-800 border border-emerald-200' 
                          : 'bg-slate-100 text-slate-600 border border-slate-200'
                      }`}>
                        {isActive && (botTokenConfigured || botToken) ? '🤖 Bot ulangan' : '⚪ Bot ulanmagan'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      {isActive 
                        ? "Bot hozirda faol va Telegram orqali so‘rovlarni qabul qilmoqda" 
                        : "Bot to'xtatilgan yoki API token kiritilmagan"}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {isActive ? (
                    <button
                      type="button"
                      onClick={() => handleToggleBotConnection(false)}
                      disabled={actionLoading === 'disconnect'}
                      className="px-3.5 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition"
                    >
                      <Power className="w-4 h-4" /> Botni uzish
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleToggleBotConnection(true)}
                      disabled={actionLoading === 'connect' || !botToken}
                      className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 transition shadow-sm"
                    >
                      <Power className="w-4 h-4" /> Botni ulash
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => handleSendTestMessage()}
                    disabled={actionLoading === 'test' || !botTokenConfigured}
                    className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition"
                  >
                    <Send className="w-3.5 h-3.5" /> Test xabar
                  </button>

                  <button
                    type="button"
                    onClick={handleSendDailyReportNow}
                    disabled={actionLoading === 'daily_report' || !botTokenConfigured}
                    className="px-3 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition"
                    title="23:59 formatdagi hisobotni barcha faol rahbarlarga hoziroq yuborish"
                  >
                    <Clock className="w-3.5 h-3.5" /> 23:59 hisobot
                  </button>

                  <button
                    type="button"
                    onClick={handleSendMorningRemindersNow}
                    disabled={actionLoading === 'morning_reminders' || !botTokenConfigured}
                    className="px-3 py-2 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition"
                    title="09:00 formatdagi vazifalar va eslatmalar xulosasini rahbarlarga yuborish"
                  >
                    <Bell className="w-3.5 h-3.5 text-amber-600" /> 09:00 eslatmalar
                  </button>
                </div>
              </div>

              {/* 24/7 WATCHDOG & REALTIME DIAGNOSTICS CARD */}
              <div className="bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-950 p-5 rounded-2xl text-white shadow-md border border-slate-700/50">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-700/60 pb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping"></div>
                    <span className="text-xs font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                      <Activity className="w-4 h-4" /> 24/7 Tizim Ishlash Holati (Watchdog Nazoratida)
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={fetchSettingsAndUsers}
                    className="text-[11px] px-2.5 py-1 bg-white/10 hover:bg-white/20 rounded-lg transition flex items-center gap-1 self-start sm:self-auto text-slate-300"
                  >
                    <RefreshCw className="w-3 h-3" /> Yangilash
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 text-xs">
                  <div className="bg-white/5 rounded-xl p-3 border border-white/10">
                    <span className="text-[11px] text-slate-400 block mb-0.5">Polling Holati</span>
                    <span className="font-semibold text-emerald-300">
                      {diagnostics?.isPollingActive ? "🟢 Doimiy Faol" : (isActive ? "🟢 Tayyor" : "⚪ To'xtatilgan")}
                    </span>
                  </div>
                  <div className="bg-white/5 rounded-xl p-3 border border-white/10">
                    <span className="text-[11px] text-slate-400 block mb-0.5">Watchdog Nazorati</span>
                    <span className="font-semibold text-indigo-300">
                      {diagnostics?.isWatchdogActive ? "🛡 Qo'riqchi Faol" : "🛡 Avto-nazorat"}
                    </span>
                  </div>
                  <div className="bg-white/5 rounded-xl p-3 border border-white/10">
                    <span className="text-[11px] text-slate-400 block mb-0.5">Toshkent Vaqti</span>
                    <span className="font-semibold text-slate-200">
                      {diagnostics?.tashkentTime || new Date().toLocaleTimeString('uz-UZ', { timeZone: 'Asia/Tashkent' })}
                    </span>
                  </div>
                  <div className="bg-white/5 rounded-xl p-3 border border-white/10">
                    <span className="text-[11px] text-slate-400 block mb-0.5">Real-time Sinxronizatsiya</span>
                    <span className="font-semibold text-emerald-300">
                      {diagnostics?.cachedCounts ? `${diagnostics.cachedCounts.students} ta o'quvchi` : "🟢 Jonli bog'langan"}
                    </span>
                  </div>
                </div>
              </div>

              {/* BOT CONFIG FORM */}
              <form onSubmit={handleSaveSettings} className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm space-y-5">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-indigo-600" />
                  Bot API Token va Avtomatik Funksiyalar Sozlamalari
                </h3>

                {/* BOT TOKEN INPUT */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Telegram Bot API Token <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type={showToken ? 'text' : 'password'}
                      value={botToken}
                      onChange={(e) => setBotToken(e.target.value)}
                      placeholder="1234567890:ABCdefGhIJKlmNoPQRsTUVwxyZ..."
                      className="w-full pl-3.5 pr-20 py-2.5 text-xs font-mono border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition"
                    />
                    <button
                      type="button"
                      onClick={() => setShowToken(!showToken)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs px-2 py-1 rounded"
                    >
                      {showToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">
                    BotFather (@BotFather) orqali olingan token. Token xavfsiz saqlanadi va begonalarga ko'rsatilmaydi.
                  </p>
                </div>

                {/* ACTIVE TOGGLE */}
                <div className="flex items-center justify-between p-4 rounded-xl bg-slate-50 border border-slate-200/60">
                  <div>
                    <span className="text-xs font-bold text-slate-900 block">Bot Asosiy Holati</span>
                    <span className="text-[11px] text-slate-500">
                      Faol qilinganda bot Telegram orqali so‘rovlarni qabul qilishni boshlaydi
                    </span>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isActive}
                      onChange={(e) => setIsActive(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-600"></div>
                  </label>
                </div>

                {/* TIMELY FUNCTIONS TOGGLES */}
                <div className="space-y-3 pt-2">
                  <span className="text-xs font-bold text-slate-900 block">
                    O‘z Vaqtida Bajariluvchi Avtomatik Funksiyalar
                  </span>

                  {/* 23:59 DAILY REPORT */}
                  <div className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 border border-slate-200/60">
                    <div>
                      <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-indigo-600" />
                        23:59 — Kunlik Yakuniy Boshqaruv Hisoboti
                      </span>
                      <span className="text-[11px] text-slate-500 block mt-0.5">
                        Har kuni kechasi 23:59 da barcha filiallar statistikasi avtomatik rahbarlarga yuboriladi
                      </span>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={notifyDailyReportAt2359}
                        onChange={(e) => setNotifyDailyReportAt2359(e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-600"></div>
                    </label>
                  </div>

                  {/* 09:00 MORNING DIGEST */}
                  <div className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 border border-slate-200/60">
                    <div>
                      <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                        <Bell className="w-3.5 h-3.5 text-amber-600" />
                        09:00 — Ertalabki Vazifalar va Eslatmalar Xulosasi
                      </span>
                      <span className="text-[11px] text-slate-500 block mt-0.5">
                        Har kuni ertalab soat 09:00 da bugungi kutilayotgan qo'ng'iroqlar va eslatmalar yuboriladi
                      </span>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={notifyMorningDigestAt0900}
                        onChange={(e) => setNotifyMorningDigestAt0900(e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-amber-600"></div>
                    </label>
                  </div>

                  {/* NEW STUDENT ALERT */}
                  <div className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 border border-slate-200/60">
                    <div>
                      <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                        <Zap className="w-3.5 h-3.5 text-emerald-600" />
                        Yangi O‘quvchi Ro‘yxatdan O‘tganda Tezkor Xabar
                      </span>
                      <span className="text-[11px] text-slate-500 block mt-0.5">
                        Operator yangi o‘quvchi kiritgan zahoti barcha rahbarlar Telegramiga zudlik bilan yetkaziladi
                      </span>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={notifyOnNewStudent}
                        onChange={(e) => setNotifyOnNewStudent(e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-600"></div>
                    </label>
                  </div>
                </div>

                {/* TIMESTAMPS INFO */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 text-xs text-slate-500">
                  <div className="p-3 bg-slate-50 rounded-xl">
                    <span className="font-semibold block text-slate-700">Oxirgi test xabari:</span>
                    <span>{lastTestedAt ? new Date(lastTestedAt).toLocaleString('uz-UZ') : "Hali yuborilmagan"}</span>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-xl">
                    <span className="font-semibold block text-slate-700">Oxirgi 23:59 hisobot:</span>
                    <span>{lastDailyReportSentAt || "Hali yuborilmagan"}</span>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-xl">
                    <span className="font-semibold block text-slate-700">Oxirgi 09:00 eslatmalar:</span>
                    <span>{lastMorningRemindersSentAt || "Hali yuborilmagan"}</span>
                  </div>
                </div>

                {/* SUBMIT BUTTON */}
                <div className="pt-2 flex justify-end">
                  <button
                    id="btn-save-bot-settings"
                    type="submit"
                    disabled={Boolean(actionLoading)}
                    className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold flex items-center gap-2 transition shadow-sm"
                  >
                    {actionLoading === 'save_settings' ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>⏳ Saqlanmoqda...</span>
                      </>
                    ) : (
                      <span>💾 Saqlash</span>
                    )}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* TAB 3: JONLI SIMULYATOR (SIMULATOR) */}
          {activeTab === 'simulator' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 h-[520px]">
              {/* SENDER CONTROLS */}
              <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col justify-between">
                <div className="space-y-4">
                  <div>
                    <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                      <Smartphone className="w-4 h-4 text-indigo-600" />
                      Simulyator sozlamalari
                    </h3>
                    <p className="text-[11px] text-slate-500 mt-1">
                      Telegram ilovasisiz bot xabarlarini va ruxsatlarni bevosita tekshirib ko‘ring.
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Rahbarni tanlang yoki ID kiriting:
                    </label>
                    {telegramUsers.length > 0 ? (
                      <select
                        value={simSenderId}
                        onChange={(e) => setSimSenderId(e.target.value)}
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500/20 mb-2"
                      >
                        {telegramUsers.map(u => (
                          <option key={u.id} value={u.telegramId}>
                            {u.name} ({u.role}) — {u.telegramId} {u.active ? '🟢' : '🔴 (Bloklangan)'}
                          </option>
                        ))}
                      </select>
                    ) : null}

                    <input
                      type="text"
                      value={simSenderId}
                      onChange={(e) => setSimSenderId(e.target.value)}
                      placeholder="Ixtiyoriy Telegram ID (masalan begona ID)"
                      className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500/20"
                    />
                    <p className="text-[10px] text-slate-400 mt-1">
                      Agar begona yoki bloklangan ID kiritilsa, ❌ ruxsatsiz xabari qaytadi.
                    </p>
                  </div>

                  {/* QUICK SIMULATE BUTTONS */}
                  <div className="space-y-1.5 pt-2">
                    <span className="text-[11px] font-bold text-slate-700 block">Tezkor tugmalar:</span>
                    <button
                      onClick={() => handleSimulateSend('/start')}
                      className="w-full py-2 px-3 text-xs bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-left font-medium flex items-center justify-between"
                    >
                      <span>/start</span>
                      <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                    </button>
                    <button
                      onClick={() => handleSimulateSend('📊 Statistika')}
                      className="w-full py-2 px-3 text-xs bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-left font-medium flex items-center justify-between"
                    >
                      <span>📊 Statistika</span>
                      <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                    </button>
                    <button
                      onClick={() => handleSimulateSend('📅 Kunlik hisobot')}
                      className="w-full py-2 px-3 text-xs bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-left font-medium flex items-center justify-between"
                    >
                      <span>📅 Kunlik hisobot</span>
                      <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                    </button>
                    <button
                      onClick={() => handleSimulateSend('🏢 Filiallar')}
                      className="w-full py-2 px-3 text-xs bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-left font-medium flex items-center justify-between"
                    >
                      <span>🏢 Filiallar</span>
                      <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                    </button>
                    <button
                      onClick={() => handleSimulateSend('📈 Umumiy ko‘rsatkich')}
                      className="w-full py-2 px-3 text-xs bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-left font-medium flex items-center justify-between"
                    >
                      <span>📈 Umumiy ko‘rsatkich</span>
                      <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                    </button>
                    <button
                      onClick={() => handleSimulateSend('📋 Bugungi vazifalar')}
                      className="w-full py-2 px-3 text-xs bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-left font-medium flex items-center justify-between"
                    >
                      <span>📋 Bugungi vazifalar</span>
                      <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                    </button>
                    <button
                      onClick={() => handleSimulateSend('🔄 Yangilash')}
                      className="w-full py-2 px-3 text-xs bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-left font-medium flex items-center justify-between"
                    >
                      <span>🔄 Yangilash</span>
                      <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                    </button>
                  </div>
                </div>

                <button
                  onClick={() => setSimHistory([])}
                  className="mt-4 text-xs text-slate-400 hover:text-slate-600 flex items-center justify-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Tarixni tozalash
                </button>
              </div>

              {/* TELEGRAM CHAT PREVIEW SCREEN */}
              <div className="md:col-span-2 bg-slate-100 rounded-2xl border border-slate-300/80 flex flex-col overflow-hidden shadow-inner">
                {/* TELEGRAM APP HEADER */}
                <div className="px-4 py-2.5 bg-slate-800 text-white flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-full bg-indigo-500 flex items-center justify-center font-bold text-xs">
                      M
                    </div>
                    <div>
                      <div className="text-xs font-bold leading-tight">
                        {botFirstName || "MAGISTR Registratsiya Bot"}
                      </div>
                      <div className="text-[10px] text-slate-300">
                        {botUsername || "bot"}
                      </div>
                    </div>
                  </div>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-medium">
                    Simulyator
                  </span>
                </div>

                {/* CHAT MESSAGES BODY */}
                <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#0e1621] text-white">
                  {simHistory.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-slate-500 text-xs">
                      <Bot className="w-10 h-10 mb-2 opacity-40 text-indigo-400" />
                      <span>Simulyatsiya boshlash uchun biror buyruq yuboring yoki /start ni bosing</span>
                    </div>
                  ) : (
                    simHistory.map((item, idx) => (
                      <div
                        key={idx}
                        className={`flex flex-col ${item.sender === 'user' ? 'items-end' : 'items-start'}`}
                      >
                        <div
                          className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-xs shadow-sm ${
                            item.sender === 'user'
                              ? 'bg-[#2b5278] text-white rounded-br-none'
                              : 'bg-[#182533] text-slate-100 rounded-bl-none border border-[#233547]'
                          }`}
                        >
                          <div
                            className="whitespace-pre-wrap leading-relaxed font-sans"
                            dangerouslySetInnerHTML={{ __html: item.text }}
                          />

                          {/* INLINE BUTTONS IN SIMULATOR */}
                          {item.markup?.type === 'period_selector' && (
                            <div className="grid grid-cols-2 gap-1.5 mt-2.5 pt-2 border-t border-slate-700/60">
                              <button
                                onClick={() => handleSimulateSend(undefined, 'period:today')}
                                className="py-1 px-2 bg-indigo-600/30 hover:bg-indigo-600/50 rounded-lg text-[11px] font-medium"
                              >
                                📅 Bugun
                              </button>
                              <button
                                onClick={() => handleSimulateSend(undefined, 'period:yesterday')}
                                className="py-1 px-2 bg-indigo-600/30 hover:bg-indigo-600/50 rounded-lg text-[11px] font-medium"
                              >
                                📅 Kecha
                              </button>
                              <button
                                onClick={() => handleSimulateSend(undefined, 'period:7days')}
                                className="py-1 px-2 bg-indigo-600/30 hover:bg-indigo-600/50 rounded-lg text-[11px] font-medium"
                              >
                                🗓 Oxirgi 7 kun
                              </button>
                              <button
                                onClick={() => handleSimulateSend(undefined, 'period:30days')}
                                className="py-1 px-2 bg-indigo-600/30 hover:bg-indigo-600/50 rounded-lg text-[11px] font-medium"
                              >
                                🗓 Oxirgi 30 kun
                              </button>
                            </div>
                          )}

                          {item.markup?.type === 'branches_selector' && (
                            <div className="space-y-1.5 mt-2.5 pt-2 border-t border-slate-700/60">
                              <button
                                onClick={() => handleSimulateSend(undefined, 'branch:all')}
                                className="w-full py-1.5 px-2 bg-indigo-600/30 hover:bg-indigo-600/50 rounded-lg text-[11px] font-medium text-left"
                              >
                                🌐 Barcha filiallar
                              </button>
                              {branches.map(b => (
                                <button
                                  key={b.id}
                                  onClick={() => handleSimulateSend(undefined, `branch:${b.id}`)}
                                  className="w-full py-1.5 px-2 bg-slate-700/40 hover:bg-slate-700/70 rounded-lg text-[11px] font-medium text-left"
                                >
                                  🏢 {b.name}
                                </button>
                              ))}
                            </div>
                          )}

                          <span className="text-[9px] text-slate-400 block text-right mt-1">
                            {item.time}
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* INPUT BAR */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSimulateSend();
                  }}
                  className="p-2.5 bg-[#17212b] border-t border-slate-800 flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={simInputText}
                    onChange={(e) => setSimInputText(e.target.value)}
                    placeholder="Buyruq yoki xabar yozing..."
                    className="flex-1 px-3 py-2 bg-[#0e1621] text-white text-xs rounded-xl outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                  <button
                    type="submit"
                    className="p-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl transition"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>
              </div>
            </div>
          )}

          {/* TAB 4: QO‘LLANMA (GUIDE) */}
          {activeTab === 'guide' && (
            <div className="space-y-4 text-xs text-slate-700 leading-relaxed bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <HelpCircle className="w-4 h-4 text-indigo-600" />
                Telegram Botni Sozlash va Rahbarlarni Ulash Qo‘llanmasi
              </h3>

              <div className="space-y-3 pt-2">
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <h4 className="font-bold text-slate-900 mb-1">1. Bot ochish va Token olish</h4>
                  <p className="text-slate-600">
                    Telegramda <b>@BotFather</b> ga o‘ting, <code>/newbot</code> buyrug‘ini bering. Botga nom va username bering. BotFather bergan API Tokenni nusxalab, <b>Bot Sozlamalari</b> bo‘limiga kiriting.
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <h4 className="font-bold text-slate-900 mb-1">2. Rahbarning Telegram ID sini aniqlash</h4>
                  <p className="text-slate-600">
                    Rahbar o‘z Telegram akkauntidan <b>@userinfobot</b> ga <code>/start</code> bosadi. Bot uning sonlardan iborat ID raqamini (masalan: <code>123456789</code>) ko‘rsatadi.
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <h4 className="font-bold text-slate-900 mb-1">3. Bir nechta rahbarlarni qo‘shish</h4>
                  <p className="text-slate-600">
                    <b>"Ruxsat berilgan rahbarlar"</b> bo‘limida <i>"Yangi rahbar qo‘shish"</i> tugmasini bosing. Ism (masalan: Odiljon) va Telegram ID sini kiriting. Bitta botga istalgancha rahbarlarni ulash mumkin.
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <h4 className="font-bold text-slate-900 mb-1">4. 23:59 Avtomatik Kunlik Boshqaruv Hisoboti</h4>
                  <p className="text-slate-600">
                    Har kuni soat 23:59 da server avtomatik ravishda barcha faol rahbarlarga filiallar, tushumlar va umumiy ko‘rsatkichlar bo‘yicha to‘liq hisobotni yuboradi.
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <h4 className="font-bold text-slate-900 mb-1">5. 09:00 Ertalabki Vazifalar va Eslatmalar Xulosasi</h4>
                  <p className="text-slate-600">
                    Har kuni ertalab 09:00 da bugungi kutilayotgan qayta qo'ng'iroqlar, test sinovlari va muhim eslatmalar xulosasi rahbarlarga jo'natiladi.
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <h4 className="font-bold text-slate-900 mb-1">6. Yangi O‘quvchi Qo‘shilganda Tezkor Xabarnoma</h4>
                  <p className="text-slate-600">
                    Operator yangi o‘quvchi ro‘yxatga olganda rahbarlar Telegramiga shu soniyaning o‘zida ism, filial, kurs va telefon raqamlari bilan bildirishnoma boradi.
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <h4 className="font-bold text-slate-900 mb-1">7. 24/7 Uzluksiz Ishlash va Watchdog Nazorati</h4>
                  <p className="text-slate-600">
                    Telegram bot backend serverida avtonom Watchdog qo'riqchisi bilan 24/7 ishlaydi. Tarmoqda uzilish bo'lsa yoki Telegram javob bermay qolsa, watchdog tizimni avtomatik qayta tiklaydi va cron rejadagi funksiyalarni o'z vaqtida aniq bajaradi.
                  </p>
                </div>
              </div>
            </div>
          )}

        </div>

        {/* FOOTER */}
        <div className="px-6 py-4 border-t border-slate-100 flex items-center justify-between bg-white rounded-b-3xl">
          <div className="text-xs text-slate-500">
            MAGISTR CRM v2.0 • Telegram Bot Moduli
          </div>
          <button
            onClick={onClose}
            className="px-5 py-2 bg-slate-900 text-white rounded-xl text-xs font-semibold hover:bg-slate-800 transition"
          >
            Yopish
          </button>
        </div>

      </div>

      {/* ADD / EDIT USER MODAL DIALOG (Requirement #2, #3, #14) */}
      {(isAddUserOpen || editingUser) && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center z-60 p-4">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900">
                {editingUser ? "✏️ Foydalanuvchini tahrirlash" : "➕ Foydalanuvchi qo‘shish"}
              </h3>
              <button
                onClick={() => {
                  setIsAddUserOpen(false);
                  setEditingUser(null);
                }}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={editingUser ? handleEditUserSubmit : handleAddUserSubmit} className="space-y-4 pt-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Ism: <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="Masalan: Odiljon Rahimov"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Telegram ID: <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formTelegramId}
                  onChange={(e) => setFormTelegramId(e.target.value)}
                  placeholder="Masalan: 123456789"
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
                <p className="text-[10px] text-slate-400 mt-1">
                  Telegramdagi @userinfobot orqali olinadi. Har bir Telegram ID faqat bir marta kiritilishi mumkin.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Rol:
                </label>
                <select
                  value={formRole}
                  onChange={(e) => setFormRole(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500/20"
                >
                  <option value="Rahbar">Rahbar</option>
                  <option value="Bosh direktor">Bosh direktor</option>
                  <option value="Filial rahbari">Filial rahbari</option>
                  <option value="Menejer">Menejer</option>
                  <option value="Kuzatuvchi">Kuzatuvchi</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Holat:
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setFormActive(true)}
                    className={`px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 border transition ${
                      formActive
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-300 shadow-xs'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <span>🟢 Faol</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormActive(false)}
                    className={`px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 border transition ${
                      !formActive
                        ? 'bg-rose-50 text-rose-700 border-rose-300 shadow-xs'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <span>🔴 Bloklangan</span>
                  </button>
                </div>
              </div>

              <div className="pt-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsAddUserOpen(false);
                    setEditingUser(null);
                  }}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition"
                >
                  Bekor qilish
                </button>
                <button
                  id="btn-save-user-submit"
                  type="submit"
                  disabled={Boolean(actionLoading)}
                  className="px-5 py-2 text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl transition shadow-sm flex items-center gap-1.5"
                >
                  {actionLoading === 'save_user' ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>⏳ Saqlanmoqda...</span>
                    </>
                  ) : (
                    <span>💾 Saqlash</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DELETE CONFIRMATION MODAL (Requirement #4) */}
      {userToDelete && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center z-[70] p-4">
          <div className="bg-white rounded-3xl p-6 max-w-sm w-full shadow-2xl border border-slate-200">
            <div className="flex items-center gap-3 text-rose-600 mb-3">
              <div className="w-10 h-10 rounded-2xl bg-rose-50 border border-rose-100 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5 text-rose-600" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-900 leading-tight">Foydalanuvchini o‘chirishni tasdiqlaysizmi?</h4>
                <p className="text-xs text-slate-500 mt-0.5">{userToDelete.name} (ID: {userToDelete.telegramId})</p>
              </div>
            </div>
            <p className="text-xs text-slate-600 mb-5 leading-relaxed">
              Ushbu foydalanuvchi database'dan to‘liq o‘chiriladi va botdan foydalana olmaydi.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setUserToDelete(null)}
                disabled={actionLoading === `del_${userToDelete.id}`}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition"
              >
                Bekor qilish
              </button>
              <button
                type="button"
                id="btn-confirm-delete-user"
                onClick={confirmDeleteUser}
                disabled={actionLoading === `del_${userToDelete.id}`}
                className="px-5 py-2 text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white rounded-xl transition shadow-sm flex items-center gap-1.5"
              >
                {actionLoading === `del_${userToDelete.id}` ? '⏳ O‘chirilmoqda...' : 'O‘chirish'}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
