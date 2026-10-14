import React, { useState, useEffect } from 'react';
import { Student, Reminder, Branch, SuperAdminConfig, DEFAULT_BRANCH_ID, Targetologist, StatisticsViewer } from '../types';
import ModalOverlay from './ModalOverlay';
import { 
  ShieldCheck, Lock, User, KeyRound, LogOut, Trash2, RefreshCw, 
  FileSpreadsheet, Users, BookOpen, GraduationCap, CheckCircle2, 
  X, AlertTriangle, Eye, EyeOff, Sparkles, Database, Activity,
  Building2, Plus, Edit2, ArrowRight, Save, Calendar, Bot, Target,
  BarChart3
} from 'lucide-react';

interface AdminPanelProps {
  students: Student[];
  reminders: Reminder[];
  branches?: Branch[];
  targetologists?: Targetologist[];
  statisticsViewers?: StatisticsViewer[];
  adminConfig?: SuperAdminConfig;
  isAdminLoggedIn: boolean;
  onLogin: (user: string, pass: string) => boolean;
  onLogout: () => void;
  onClearAllData: () => void;
  onRestoreSampleData: () => void;
  onExportDailyStats?: () => void;
  onExportWeeklyStats: () => void;
  onExportAllStudents: () => void;
  dbStatus: 'connecting' | 'online' | 'offline';
  onAddBranch?: (branchData: Omit<Branch, 'id' | 'createdAt'>) => Promise<boolean>;
  onUpdateBranch?: (id: string, branchData: Partial<Branch>) => Promise<boolean>;
  onDeleteBranch?: (id: string) => Promise<boolean>;
  onAddTargetologist?: (data: Omit<Targetologist, 'id' | 'createdAt'>) => Promise<boolean>;
  onUpdateTargetologist?: (id: string, data: Partial<Targetologist>) => Promise<boolean>;
  onDeleteTargetologist?: (id: string) => Promise<boolean>;
  onAddStatisticsViewer?: (data: Omit<StatisticsViewer, 'id' | 'createdAt'>) => Promise<boolean>;
  onUpdateStatisticsViewer?: (id: string, data: Partial<StatisticsViewer>) => Promise<boolean>;
  onDeleteStatisticsViewer?: (id: string) => Promise<boolean>;
  onSelectBranchFilter?: (branchId: string) => void;
  onMigrateLegacyData?: () => Promise<{ updatedStudents: number; updatedReminders: number }>;
  onUpdateAdminConfig?: (newConfig: SuperAdminConfig) => Promise<boolean>;
  onOpenTelegramModal?: () => void;
}

export function AdminLoginModal({
  isOpen,
  onClose,
  onLoginSuccess
}: {
  isOpen: boolean;
  onClose: () => void;
  onLoginSuccess: (user: string, pass: string) => boolean;
}) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const success = onLoginSuccess(username, password);
    if (success) {
      setPassword('');
      onClose();
    } else {
      setErrorMsg("Login yoki parol noto'g'ri! Iltimos, tekshirib qayta kiriting.");
    }
  };

  return (
    <ModalOverlay isOpen={isOpen} onClose={onClose} maxWidth="max-w-md">
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full overflow-hidden animate-slide-up my-auto">
        
        {/* Header visual */}
        <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white p-6 relative text-center">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 text-slate-400 hover:text-white p-1 rounded-full hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
          
          <div className="w-14 h-14 bg-indigo-500/20 text-indigo-400 border border-indigo-400/30 rounded-2xl flex items-center justify-center mx-auto mb-3 backdrop-blur-sm">
            <Lock className="w-7 h-7 text-indigo-400" />
          </div>
          <h2 className="text-xl font-black tracking-tight text-white">MAGISTR CRM — ADMIN KIRISH</h2>
          <p className="text-xs text-slate-300 mt-1">Tizimni boshqarish uchun admin rejimiga kiring</p>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {errorMsg && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-center gap-2 font-medium">
              <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="space-y-1">
            <label className="text-xs font-extrabold text-slate-700 uppercase tracking-wider">Login</label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Login to'ldiring"
                className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white rounded-xl text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 transition"
                id="input-admin-login-username"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-extrabold text-slate-700 uppercase tracking-wider">Parol</label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Parolni kiriting"
                className="w-full pl-10 pr-10 py-2.5 bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white rounded-xl text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 transition"
                id="input-admin-login-password"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-3 text-slate-400 hover:text-slate-600"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="pt-2 flex gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition"
            >
              Bekor qilish
            </button>
            <button
              type="submit"
              className="flex-1 py-2.5 px-4 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs rounded-xl transition shadow-md shadow-indigo-600/20 flex items-center justify-center gap-1.5"
              id="btn-admin-login-submit"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Tizimga kirish</span>
            </button>
          </div>
        </form>
      </div>
    </ModalOverlay>
  );
}

export function AdminPanelModal({
  isOpen,
  onClose,
  students,
  reminders,
  branches = [],
  targetologists = [],
  statisticsViewers = [],
  adminConfig,
  onLogout,
  onClearAllData,
  onRestoreSampleData,
  onExportDailyStats,
  onExportWeeklyStats,
  onExportAllStudents,
  dbStatus,
  onAddBranch,
  onUpdateBranch,
  onDeleteBranch,
  onAddTargetologist,
  onUpdateTargetologist,
  onDeleteTargetologist,
  onAddStatisticsViewer,
  onUpdateStatisticsViewer,
  onDeleteStatisticsViewer,
  onSelectBranchFilter,
  onMigrateLegacyData,
  onUpdateAdminConfig,
  onOpenTelegramModal
}: AdminPanelProps & { isOpen: boolean; onClose: () => void }) {
  const [activeTab, setActiveTab] = useState<'overview' | 'academics' | 'branches' | 'targetologists' | 'statistics_viewers' | 'telegram' | 'security' | 'system'>('overview');
  const [showAddBranch, setShowAddBranch] = useState(false);
  const [newBranchName, setNewBranchName] = useState('');
  const [newBranchUser, setNewBranchUser] = useState('');
  const [newBranchPass, setNewBranchPass] = useState('');

  // Targetologist management state
  const [showAddTargetologist, setShowAddTargetologist] = useState(false);
  const [newTargName, setNewTargName] = useState('');
  const [newTargUser, setNewTargUser] = useState('');
  const [newTargPass, setNewTargPass] = useState('');
  const [newTargPhone, setNewTargPhone] = useState('+998 ');

  // Statistics Viewer management state
  const [showAddViewer, setShowAddViewer] = useState(false);
  const [newViewerName, setNewViewerName] = useState('');
  const [newViewerUser, setNewViewerUser] = useState('');
  const [newViewerPass, setNewViewerPass] = useState('');
  const [newViewerConfirmPass, setNewViewerConfirmPass] = useState('');
  const [viewerStatusMsg, setViewerStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [isSubmittingViewer, setIsSubmittingViewer] = useState(false);

  const [visiblePasswords, setVisiblePasswords] = useState<Record<string, boolean>>({});
  const [migrationMsg, setMigrationMsg] = useState('');

  // Super Admin security state
  const currentAdminUser = adminConfig?.username || 'magistr';
  const currentAdminPass = adminConfig?.password || '7777';

  const [adminUsernameInput, setAdminUsernameInput] = useState(currentAdminUser);
  const [adminCurrentPassInput, setAdminCurrentPassInput] = useState('');
  const [adminNewPassInput, setAdminNewPassInput] = useState('');
  const [adminConfirmPassInput, setAdminConfirmPassInput] = useState('');
  const [showCurrentPass, setShowCurrentPass] = useState(false);
  const [showNewPass, setShowNewPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);
  const [securityStatusMsg, setSecurityStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [isSavingSecurity, setIsSavingSecurity] = useState(false);

  useEffect(() => {
    if (adminConfig) {
      setAdminUsernameInput(adminConfig.username);
    }
  }, [adminConfig]);

  if (!isOpen) return null;

  const togglePass = (id: string) => {
    setVisiblePasswords(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const handleSaveSecurity = async (e: React.FormEvent) => {
    e.preventDefault();
    setSecurityStatusMsg(null);

    const cleanUser = adminUsernameInput.trim().toLowerCase();
    if (!cleanUser) {
      setSecurityStatusMsg({ type: 'error', text: "Super Admin logini bo'sh bo'lishi mumkin emas!" });
      return;
    }

    if (cleanUser.length < 3) {
      setSecurityStatusMsg({ type: 'error', text: "Login kamida 3 ta belgidan iborat bo'lishi kerak!" });
      return;
    }

    // Check if any branch already uses this username
    const branchConflict = branches.some(b => b.username.toLowerCase() === cleanUser);
    if (branchConflict) {
      setSecurityStatusMsg({ type: 'error', text: "Bu login biron-bir filial tomonidan band qilingan! Boshqa login tanlang." });
      return;
    }

    // Check current password for safety
    if (adminCurrentPassInput.trim() !== currentAdminPass) {
      setSecurityStatusMsg({ type: 'error', text: "Joriy parol noto'g'ri kiritildi! Iltimos, amaldagi parolingizni tekshiring." });
      return;
    }

    if (!adminNewPassInput.trim()) {
      setSecurityStatusMsg({ type: 'error', text: "Yangi parolni kiriting!" });
      return;
    }

    if (adminNewPassInput.trim().length < 4) {
      setSecurityStatusMsg({ type: 'error', text: "Yangi parol kamida 4 ta belgidan iborat bo'lishi kerak!" });
      return;
    }

    if (adminNewPassInput.trim() !== adminConfirmPassInput.trim()) {
      setSecurityStatusMsg({ type: 'error', text: "Yangi parol va tasdiqlash paroli bir xil emas!" });
      return;
    }

    setIsSavingSecurity(true);
    try {
      if (onUpdateAdminConfig) {
        const ok = await onUpdateAdminConfig({
          username: cleanUser,
          password: adminNewPassInput.trim(),
          updatedAt: new Date().toISOString()
        });
        if (ok) {
          setSecurityStatusMsg({
            type: 'success',
            text: `Super Admin login va paroli muvaffaqiyatli o'zgartirildi! Yangi login: "${cleanUser}". Keyingi safar yangi login va parol bilan kirasiz.`
          });
          setAdminCurrentPassInput('');
          setAdminNewPassInput('');
          setAdminConfirmPassInput('');
        } else {
          setSecurityStatusMsg({ type: 'error', text: "Ma'lumotlarni saqlashda xatolik yuz berdi. Qayta urinib ko'ring." });
        }
      }
    } catch (err) {
      setSecurityStatusMsg({ type: 'error', text: "Tizimda xatolik yuz berdi." });
    } finally {
      setIsSavingSecurity(false);
    }
  };

  const handleCreateBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBranchName.trim() || !newBranchUser.trim() || !newBranchPass.trim()) {
      alert("Iltimos, filial nomi, login va parolini to'liq kiriting!");
      return;
    }
    if (onAddBranch) {
      const ok = await onAddBranch({
        name: newBranchName.trim(),
        username: newBranchUser.trim().toLowerCase(),
        password: newBranchPass.trim(),
        isActive: true
      });
      if (ok) {
        setNewBranchName('');
        setNewBranchUser('');
        setNewBranchPass('');
        setShowAddBranch(false);
      }
    }
  };

  const handleCreateTargetologist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTargName.trim() || !newTargUser.trim() || !newTargPass.trim()) {
      alert("Iltimos, targetolog ismi, login va parolini kiriting!");
      return;
    }
    if (onAddTargetologist) {
      const ok = await onAddTargetologist({
        name: newTargName.trim(),
        username: newTargUser.trim().toLowerCase(),
        password: newTargPass.trim(),
        phone: newTargPhone.trim() || undefined,
        isActive: true
      });
      if (ok) {
        setNewTargName('');
        setNewTargUser('');
        setNewTargPass('');
        setNewTargPhone('+998 ');
        setShowAddTargetologist(false);
      }
    }
  };

  const handleCreateViewer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingViewer) return;
    setViewerStatusMsg(null);

    const cleanName = newViewerName.trim();
    const cleanUser = newViewerUser.trim().toLowerCase();
    const cleanPass = newViewerPass.trim();
    const cleanConfirm = newViewerConfirmPass.trim();

    if (!cleanName || !cleanUser || !cleanPass || !cleanConfirm) {
      setViewerStatusMsg({ type: 'error', text: "Iltimos, barcha maydonlarni to'liq to'ldiring!" });
      return;
    }

    if (cleanName.length < 2) {
      setViewerStatusMsg({ type: 'error', text: "F.I.Sh. kamida 2 ta belgidan iborat bo'lishi kerak!" });
      return;
    }

    if (cleanUser.length < 3) {
      setViewerStatusMsg({ type: 'error', text: "Login kamida 3 ta belgidan iborat bo'lishi kerak!" });
      return;
    }

    if (!/^[a-z0-9_.-]+$/.test(cleanUser)) {
      setViewerStatusMsg({ type: 'error', text: "Loginda faqat lotin harflari, raqamlar va _ belgisi bo'lishi mumkin!" });
      return;
    }

    // Check conflict with Super Admin
    const adminUser = (adminConfig?.username || 'magistr').trim().toLowerCase();
    if (cleanUser === adminUser) {
      setViewerStatusMsg({ type: 'error', text: "Ushbu login Super Admin tomonidan band qilingan! Boshqa login tanlang." });
      return;
    }

    // Check conflict with Branches
    if (branches.some(b => b.username.toLowerCase() === cleanUser)) {
      setViewerStatusMsg({ type: 'error', text: "Ushbu login biror-bir filial tomonidan band qilingan! Boshqa login tanlang." });
      return;
    }

    // Check conflict with Targetologists
    if (targetologists.some(t => t.username.toLowerCase() === cleanUser)) {
      setViewerStatusMsg({ type: 'error', text: "Ushbu login targetolog tomonidan band qilingan! Boshqa login tanlang." });
      return;
    }

    // Check conflict with existing statistics viewers
    if (statisticsViewers.some(v => v.username.toLowerCase() === cleanUser)) {
      setViewerStatusMsg({ type: 'error', text: "Ushbu loginli statistika kuzatuvchisi allaqachon mavjud! Boshqa login tanlang." });
      return;
    }

    if (cleanPass.length < 4) {
      setViewerStatusMsg({ type: 'error', text: "Parol kamida 4 ta belgidan iborat bo'lishi kerak!" });
      return;
    }

    if (cleanPass !== cleanConfirm) {
      setViewerStatusMsg({ type: 'error', text: "Kiritilgan parol va tasdiqlash paroli bir xil emas!" });
      return;
    }

    setIsSubmittingViewer(true);
    try {
      if (onAddStatisticsViewer) {
        const ok = await onAddStatisticsViewer({
          name: cleanName,
          username: cleanUser,
          password: cleanPass,
          role: 'statistics_viewer',
          isActive: true
        });

        if (ok) {
          setViewerStatusMsg({
            type: 'success',
            text: `Yangi statistika kuzatuvchisi muvaffaqiyatli yaratildi! Login: "${cleanUser}", Parol: "${cleanPass}".`
          });
          setNewViewerName('');
          setNewViewerUser('');
          setNewViewerPass('');
          setNewViewerConfirmPass('');
          setShowAddViewer(false);
        } else {
          setViewerStatusMsg({ type: 'error', text: "Kuzatuvchi hisobini saqlashda xatolik yuz berdi. Qayta urinib ko'ring." });
        }
      }
    } catch (err) {
      setViewerStatusMsg({ type: 'error', text: "Tizimda xatolik yuz berdi." });
    } finally {
      setIsSubmittingViewer(false);
    }
  };

  // Calculate academic stats
  const teacherStats: Record<string, number> = {};
  const subjectStats: Record<string, number> = {};

  students.forEach(s => {
    const t = s.teacher?.trim() || 'Biriktirilmagan';
    teacherStats[t] = (teacherStats[t] || 0) + 1;

    const subj = (s.subject || s.course)?.trim() || 'Ko\'rsatilmagan';
    subjectStats[subj] = (subjectStats[subj] || 0) + 1;
  });

  const enrolledCount = students.filter(s => s.status === '🟢 O‘qishga qoldi').length;
  const trialCount = students.filter(s => s.status === '🟠 Sinov darsiga keldi').length;
  const newCount = students.filter(s => s.status === '🟡 Yangi murojaat').length;

  return (
    <ModalOverlay isOpen={isOpen} onClose={onClose} maxWidth="max-w-4xl">
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-h-[90vh] flex flex-col overflow-hidden animate-slide-up my-auto">
        
        {/* Admin Header */}
        <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white p-5 sm:p-6 flex items-center justify-between border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 rounded-2xl backdrop-blur-sm">
              <ShieldCheck className="w-6 h-6 text-emerald-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg sm:text-xl font-black text-white tracking-tight">ADMIN PANEL</h2>
                <span className="text-[10px] font-extrabold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 px-2 py-0.5 rounded-full flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-emerald-400" /> {currentAdminUser} (Faol)
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-0.5">Tizim boshqaruvi, statistika va ma'lumotlar nazorati</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                onLogout();
                onClose();
              }}
              className="px-3 py-1.5 bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/40 rounded-xl text-xs font-bold transition flex items-center gap-1.5"
              id="btn-admin-logout"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Chiqish</span>
            </button>

            <button
              onClick={onClose}
              className="text-slate-400 hover:text-white p-2 rounded-xl hover:bg-slate-800 transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="bg-slate-100 border-b border-slate-200 px-5 flex gap-2 shrink-0 overflow-x-auto">
          <button
            onClick={() => setActiveTab('overview')}
            className={`py-3 px-4 text-xs font-bold border-b-2 transition flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'overview'
                ? 'border-indigo-600 text-indigo-700 bg-white shadow-xs rounded-t-xl'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Activity className="w-4 h-4" />
            <span>Umumiy Monitoring</span>
          </button>

          <button
            onClick={() => setActiveTab('academics')}
            className={`py-3 px-4 text-xs font-bold border-b-2 transition flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'academics'
                ? 'border-indigo-600 text-indigo-700 bg-white shadow-xs rounded-t-xl'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            <span>Fanlar & Ustozlar Tahlili</span>
          </button>

          <button
            onClick={() => setActiveTab('branches')}
            className={`py-3 px-4 text-xs font-bold border-b-2 transition flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'branches'
                ? 'border-indigo-600 text-indigo-700 bg-white shadow-xs rounded-t-xl'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
            id="tab-admin-branches"
          >
            <Building2 className="w-4 h-4" />
            <span>Filiallar Boshqaruvi ({branches.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('targetologists')}
            className={`py-3 px-4 text-xs font-bold border-b-2 transition flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'targetologists'
                ? 'border-indigo-600 text-indigo-700 bg-white shadow-xs rounded-t-xl'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
            id="tab-admin-targetologists"
          >
            <Target className="w-4 h-4 text-indigo-600" />
            <span>Targetologlar ({targetologists.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('statistics_viewers')}
            className={`py-3 px-4 text-xs font-bold border-b-2 transition flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'statistics_viewers'
                ? 'border-indigo-600 text-indigo-700 bg-white shadow-xs rounded-t-xl'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
            id="tab-admin-statistics-viewers"
          >
            <BarChart3 className="w-4 h-4 text-purple-600" />
            <span>Statistika Kuzatuvchilari ({statisticsViewers.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('telegram')}
            className={`py-3 px-4 text-xs font-bold border-b-2 transition flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'telegram'
                ? 'border-indigo-600 text-indigo-700 bg-white shadow-xs rounded-t-xl'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
            id="tab-admin-telegram"
          >
            <Bot className="w-4 h-4 text-sky-600" />
            <span>Telegram Bot (Rahbar)</span>
          </button>

          <button
            onClick={() => setActiveTab('security')}
            className={`py-3 px-4 text-xs font-bold border-b-2 transition flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'security'
                ? 'border-indigo-600 text-indigo-700 bg-white shadow-xs rounded-t-xl'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
            id="tab-admin-security"
          >
            <KeyRound className="w-4 h-4" />
            <span>Super Admin Sozlamalari (Login & Parol)</span>
          </button>

          <button
            onClick={() => setActiveTab('system')}
            className={`py-3 px-4 text-xs font-bold border-b-2 transition flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'system'
                ? 'border-indigo-600 text-indigo-700 bg-white shadow-xs rounded-t-xl'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Database className="w-4 h-4" />
            <span>Baza Boshqaruvi & Boshqaruv</span>
          </button>
        </div>

        {/* Modal Body Scrollable */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1 bg-slate-50/50">
          
          {/* TAB 1: OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-6 animate-fade-in">
              {/* Metric Cards Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-xs">
                  <div className="flex items-center justify-between text-slate-500 mb-2">
                    <span className="text-xs font-bold uppercase tracking-wider">Jami O'quvchilar</span>
                    <Users className="w-4 h-4 text-indigo-500" />
                  </div>
                  <div className="text-2xl font-black font-mono text-slate-900">{students.length}</div>
                  <div className="text-[10px] text-slate-400 mt-1 font-medium">Bazada ro'yxatdan o'tganlar</div>
                </div>

                <div className="p-4 bg-emerald-50/80 rounded-2xl border border-emerald-200/80 shadow-xs">
                  <div className="flex items-center justify-between text-emerald-800 mb-2">
                    <span className="text-xs font-bold uppercase tracking-wider">O'qishga qolganlar</span>
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  </div>
                  <div className="text-2xl font-black font-mono text-emerald-950">{enrolledCount}</div>
                  <div className="text-[10px] text-emerald-700 mt-1 font-medium">
                    {students.length > 0 ? Math.round((enrolledCount / students.length) * 100) : 0}% konversiya
                  </div>
                </div>

                <div className="p-4 bg-orange-50/80 rounded-2xl border border-orange-200/80 shadow-xs">
                  <div className="flex items-center justify-between text-orange-800 mb-2">
                    <span className="text-xs font-bold uppercase tracking-wider">Sinov darsida</span>
                    <Users className="w-4 h-4 text-orange-600" />
                  </div>
                  <div className="text-2xl font-black font-mono text-orange-950">{trialCount}</div>
                  <div className="text-[10px] text-orange-700 mt-1 font-medium">Faol sinov jarayoni</div>
                </div>

                <div className="p-4 bg-amber-50/80 rounded-2xl border border-amber-200/80 shadow-xs">
                  <div className="flex items-center justify-between text-amber-800 mb-2">
                    <span className="text-xs font-bold uppercase tracking-wider">Yangi murojaat</span>
                    <Sparkles className="w-4 h-4 text-amber-600" />
                  </div>
                  <div className="text-2xl font-black font-mono text-amber-950">{newCount}</div>
                  <div className="text-[10px] text-amber-700 mt-1 font-medium">Qayta ishlash kutilmoqda</div>
                </div>
              </div>

              {/* Quick Exports Section */}
              <div className="p-5 bg-gradient-to-br from-indigo-900 to-slate-900 text-white rounded-2xl shadow-md border border-indigo-800 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                <div>
                  <h4 className="text-base font-extrabold tracking-tight text-white flex items-center gap-2">
                    <FileSpreadsheet className="w-5 h-5 text-emerald-400" />
                    Excel Hisobotlarini Yuklab Olish
                  </h4>
                  <p className="text-xs text-indigo-200 mt-1">
                    1-Kunlik (bugungi), 1-haftalik statistika yoki butun o'quvchilar bazasini Excel formatida yuklang
                  </p>
                </div>

                <div className="flex flex-wrap gap-2.5 w-full md:w-auto">
                  {onExportDailyStats && (
                    <button
                      onClick={onExportDailyStats}
                      className="px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-extrabold text-xs rounded-xl transition flex items-center gap-2 shadow-sm cursor-pointer"
                      id="btn-admin-export-daily-excel"
                    >
                      <Calendar className="w-4 h-4 text-white" />
                      <span>1-Kunlik Hisobot (Bugun)</span>
                    </button>
                  )}

                  <button
                    onClick={onExportWeeklyStats}
                    className="px-4 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs rounded-xl transition flex items-center gap-2 shadow-sm cursor-pointer"
                    id="btn-admin-export-weekly-excel"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-slate-950" />
                    <span>1-Haftalik Statistika (7 kun)</span>
                  </button>

                  <button
                    onClick={onExportAllStudents}
                    className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-white font-extrabold text-xs rounded-xl border border-slate-700 transition flex items-center gap-2 cursor-pointer"
                    id="btn-admin-export-all-excel"
                  >
                    <Users className="w-4 h-4 text-indigo-400" />
                    <span>Barcha Baza (Excel)</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: ACADEMICS & TEACHERS */}
          {activeTab === 'academics' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-fade-in">
              
              {/* Subject Breakdown */}
              <div className="p-5 bg-white rounded-2xl border border-slate-200 shadow-xs space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2 text-slate-900 font-extrabold text-sm">
                    <BookOpen className="w-4 h-4 text-indigo-600" />
                    <span>Fanlar bo'yicha taqsimot</span>
                  </div>
                  <span className="text-xs font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
                    {Object.keys(subjectStats).length} ta fan
                  </span>
                </div>

                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  {Object.entries(subjectStats).map(([subj, count]) => {
                    const pct = students.length > 0 ? Math.round((count / students.length) * 100) : 0;
                    return (
                      <div key={subj} className="p-3 bg-slate-50 rounded-xl border border-slate-100 flex items-center justify-between">
                        <div>
                          <div className="text-xs font-extrabold text-slate-900">{subj}</div>
                          <div className="text-[10px] text-slate-500 mt-0.5">{pct}% umumiy bazadan</div>
                        </div>
                        <span className="text-sm font-black font-mono bg-indigo-50 text-indigo-700 px-3 py-1 rounded-lg border border-indigo-100">
                          {count} ta
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Teachers Breakdown */}
              <div className="p-5 bg-white rounded-2xl border border-slate-200 shadow-xs space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2 text-slate-900 font-extrabold text-sm">
                    <GraduationCap className="w-4 h-4 text-emerald-600" />
                    <span>Ustozlar bo'yicha taqsimot</span>
                  </div>
                  <span className="text-xs font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
                    {Object.keys(teacherStats).length} ta ustoz
                  </span>
                </div>

                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  {Object.entries(teacherStats).map(([teacher, count]) => {
                    const pct = students.length > 0 ? Math.round((count / students.length) * 100) : 0;
                    return (
                      <div key={teacher} className="p-3 bg-slate-50 rounded-xl border border-slate-100 flex items-center justify-between">
                        <div>
                          <div className="text-xs font-extrabold text-slate-900">{teacher}</div>
                          <div className="text-[10px] text-slate-500 mt-0.5">{pct}% umumiy o'quvchilar</div>
                        </div>
                        <span className="text-sm font-black font-mono bg-emerald-50 text-emerald-700 px-3 py-1 rounded-lg border border-emerald-100">
                          {count} ta
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

            </div>
          )}

          {/* TAB 3: BRANCHES MANAGEMENT */}
          {activeTab === 'branches' && (
            <div className="space-y-6 animate-fade-in">
              {/* Header & Quick Add */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200">
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-indigo-600" />
                    <span>Filiallarni Boshqarish va Nazorat</span>
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Har bir filial o'zining login va paroli bilan alohida ishlaydi
                  </p>
                </div>

                <button
                  onClick={() => setShowAddBranch(!showAddBranch)}
                  className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-sm cursor-pointer shrink-0"
                  id="btn-admin-add-branch-toggle"
                >
                  <Plus className="w-4 h-4" />
                  <span>{showAddBranch ? "Formani yopish" : "Yangi Filial Qo'shish"}</span>
                </button>
              </div>

              {/* Add Branch Inline Form */}
              {showAddBranch && (
                <form onSubmit={handleCreateBranch} className="p-5 bg-indigo-50/50 border border-indigo-200 rounded-2xl space-y-4 animate-slide-up">
                  <h4 className="text-xs font-black text-indigo-950 uppercase tracking-wider">
                    Yangi Filial Ro'yxatdan O'tkazish
                  </h4>
                  
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Filial Nomi *</label>
                      <input
                        type="text"
                        required
                        placeholder="Masalan: Guliston 2-filial"
                        value={newBranchName}
                        onChange={(e) => setNewBranchName(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:outline-none focus:border-indigo-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Login (kirish uchun) *</label>
                      <input
                        type="text"
                        required
                        placeholder="Masalan: guliston2"
                        value={newBranchUser}
                        onChange={(e) => setNewBranchUser(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-mono font-bold text-slate-900 focus:outline-none focus:border-indigo-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Parol *</label>
                      <input
                        type="text"
                        required
                        placeholder="Masalan: 8888"
                        value={newBranchPass}
                        onChange={(e) => setNewBranchPass(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-mono font-bold text-slate-900 focus:outline-none focus:border-indigo-500"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowAddBranch(false)}
                      className="px-3.5 py-1.5 bg-slate-200 text-slate-700 text-xs font-bold rounded-xl hover:bg-slate-300 transition"
                    >
                      Bekor qilish
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-1.5 bg-indigo-600 text-white text-xs font-extrabold rounded-xl hover:bg-indigo-700 transition flex items-center gap-1 shadow-sm"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Filialni Saqlash</span>
                    </button>
                  </div>
                </form>
              )}

              {/* Branches Cards */}
              <div className="space-y-3">
                {branches.map(branch => {
                  const bStudents = students.filter(s => (s.branchId || DEFAULT_BRANCH_ID) === branch.id);
                  const isDefault = branch.id === DEFAULT_BRANCH_ID || branch.username === 'guliston1';
                  const showP = visiblePasswords[branch.id] || false;

                  return (
                    <div
                      key={branch.id}
                      className="p-4 bg-white rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="flex items-start gap-3">
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold shrink-0 ${
                          branch.isActive 
                            ? 'bg-indigo-50 text-indigo-600 border border-indigo-200' 
                            : 'bg-slate-200 text-slate-500'
                        }`}>
                          <Building2 className="w-5 h-5" />
                        </div>

                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <h4 className="text-sm font-black text-slate-900">{branch.name}</h4>
                            {isDefault && (
                              <span className="text-[10px] font-extrabold bg-blue-100 text-blue-700 px-2 py-0.5 rounded-md">
                                ASOSIY FILIAL
                              </span>
                            )}
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              branch.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'
                            }`}>
                              {branch.isActive ? 'Faol' : 'Nofaol'}
                            </span>
                          </div>

                          <div className="flex items-center gap-3 mt-1 text-xs text-slate-600 flex-wrap">
                            <div className="bg-slate-100 px-2 py-0.5 rounded border border-slate-200 font-mono text-[11px]">
                              Login: <strong className="text-slate-900">{branch.username}</strong>
                            </div>

                            <div className="bg-slate-100 px-2 py-0.5 rounded border border-slate-200 font-mono text-[11px] flex items-center gap-1">
                              <span>Parol:</span>
                              <strong className="text-slate-900">{showP ? branch.password : '••••••••'}</strong>
                              <button
                                type="button"
                                onClick={() => togglePass(branch.id)}
                                className="text-slate-400 hover:text-slate-600 ml-1"
                              >
                                {showP ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                              </button>
                            </div>

                            <div className="text-[11px] text-indigo-700 font-bold bg-indigo-50 px-2 py-0.5 rounded">
                              {bStudents.length} ta o'quvchi
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 self-end sm:self-center">
                        {onSelectBranchFilter && (
                          <button
                            onClick={() => {
                              onSelectBranchFilter(branch.id);
                              onClose();
                            }}
                            className="px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-xl text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                          >
                            <span>Filialga o'tish</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        )}

                        {!isDefault && onDeleteBranch && (
                          <button
                            onClick={async () => {
                              if (window.confirm(`Haqiqatan ham ${branch.name} filialini o'chirmoqchimisiz?`)) {
                                await onDeleteBranch(branch.id);
                              }
                            }}
                            className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg transition cursor-pointer"
                            title="O'chirish"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Data Migration to Guliston 1 */}
              {onMigrateLegacyData && (
                <div className="p-4 bg-slate-100 border border-slate-200 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h5 className="text-xs font-extrabold text-slate-900">
                      Mavjud ma'lumotlarni Guliston 1-filialiga biriktirish
                    </h5>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Barcha mavjud o'quvchilar va eslatmalarni rasmiy ravishda Guliston 1-filiali deb belgilash.
                    </p>
                    {migrationMsg && (
                      <p className="text-xs text-emerald-700 font-bold mt-1">{migrationMsg}</p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={async () => {
                      const res = await onMigrateLegacyData();
                      setMigrationMsg(`Bajarildi: ${res.updatedStudents} ta o'quvchi biriktirildi.`);
                    }}
                    className="px-3.5 py-2 bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <RefreshCw className="w-3.5 h-3.5 text-indigo-600" />
                    <span>Hozir biriktirish</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* TAB: TARGETOLOGLAR BOSHQARUVI */}
          {activeTab === 'targetologists' && (
            <div className="space-y-6 animate-fade-in">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200">
                <div>
                  <h4 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                    <Target className="w-4 h-4 text-indigo-600" />
                    <span>Targetologlar Hisoblari</span>
                  </h4>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Targetologlar faqat o'ziga tegishli Instagram lidlarini kiritish va ko'rish huquqiga ega.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setShowAddTargetologist(!showAddTargetologist)}
                  className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-sm shrink-0 cursor-pointer"
                  id="btn-admin-add-targetologist"
                >
                  <Plus className="w-4 h-4" />
                  <span>+ Yangi Targetolog</span>
                </button>
              </div>

              {/* Add Targetologist Form */}
              {showAddTargetologist && (
                <form
                  onSubmit={handleCreateTargetologist}
                  className="p-4 bg-indigo-50/50 border border-indigo-200 rounded-2xl space-y-4 animate-slide-up"
                >
                  <div className="flex items-center justify-between">
                    <h5 className="text-xs font-extrabold text-indigo-950 uppercase tracking-wider flex items-center gap-1.5">
                      <Target className="w-4 h-4 text-indigo-600" />
                      <span>Yangi Targetolog Yaratish</span>
                    </h5>
                    <button
                      type="button"
                      onClick={() => setShowAddTargetologist(false)}
                      className="text-slate-400 hover:text-slate-600 text-xs"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Ism-familiya *</label>
                      <input
                        type="text"
                        required
                        placeholder="Masalan: Azizbek Rahimov"
                        value={newTargName}
                        onChange={(e) => setNewTargName(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:outline-none focus:border-indigo-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Login (username) *</label>
                      <input
                        type="text"
                        required
                        placeholder="Masalan: aziz_target"
                        value={newTargUser}
                        onChange={(e) => setNewTargUser(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-mono font-bold text-slate-900 focus:outline-none focus:border-indigo-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Parol *</label>
                      <input
                        type="text"
                        required
                        placeholder="Masalan: 7777"
                        value={newTargPass}
                        onChange={(e) => setNewTargPass(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-mono font-bold text-slate-900 focus:outline-none focus:border-indigo-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Telefon</label>
                      <input
                        type="tel"
                        placeholder="+998 90 123 45 67"
                        value={newTargPhone}
                        onChange={(e) => setNewTargPhone(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-mono font-semibold text-slate-900 focus:outline-none focus:border-indigo-500"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowAddTargetologist(false)}
                      className="px-3.5 py-1.5 bg-slate-200 text-slate-700 text-xs font-bold rounded-xl hover:bg-slate-300 transition cursor-pointer"
                    >
                      Bekor qilish
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-1.5 bg-indigo-600 text-white text-xs font-extrabold rounded-xl hover:bg-indigo-700 transition flex items-center gap-1 shadow-sm cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Targetologni Saqlash</span>
                    </button>
                  </div>
                </form>
              )}

              {/* Targetologists List */}
              <div className="space-y-3">
                {targetologists.length === 0 ? (
                  <div className="p-8 text-center bg-white rounded-2xl border border-slate-200 text-slate-400">
                    <Target className="w-8 h-8 mx-auto text-slate-300 mb-2" />
                    <p className="font-bold text-xs text-slate-600">Hozircha targetologlar mavjud emas</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">"+ Yangi Targetolog" tugmasi orqali yangi hisob yarating</p>
                  </div>
                ) : (
                  targetologists.map(targ => {
                    const showP = visiblePasswords[targ.id] || false;

                    return (
                      <div
                        key={targ.id}
                        className="p-4 bg-white rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="flex items-start gap-3">
                          <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold shrink-0 ${
                            targ.isActive 
                              ? 'bg-indigo-50 text-indigo-600 border border-indigo-200' 
                              : 'bg-slate-200 text-slate-500'
                          }`}>
                            <Target className="w-5 h-5" />
                          </div>

                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <h4 className="text-sm font-black text-slate-900">{targ.name}</h4>
                              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                targ.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'
                              }`}>
                                {targ.isActive ? 'Faol' : 'Nofaol'}
                              </span>
                            </div>

                            <div className="flex items-center gap-3 mt-1 text-xs text-slate-600 flex-wrap">
                              <div className="bg-slate-100 px-2 py-0.5 rounded border border-slate-200 font-mono text-[11px]">
                                Login: <strong className="text-slate-900">{targ.username}</strong>
                              </div>

                              <div className="bg-slate-100 px-2 py-0.5 rounded border border-slate-200 font-mono text-[11px] flex items-center gap-1">
                                <span>Parol:</span>
                                <strong className="text-slate-900">{showP ? targ.password : '••••••••'}</strong>
                                <button
                                  type="button"
                                  onClick={() => togglePass(targ.id)}
                                  className="text-slate-400 hover:text-slate-600 ml-1 cursor-pointer"
                                >
                                  {showP ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                                </button>
                              </div>

                              {targ.phone && (
                                <div className="text-[11px] text-slate-600 font-mono">
                                  Tel: {targ.phone}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 self-end sm:self-center">
                          {onUpdateTargetologist && (
                            <button
                              onClick={async () => {
                                await onUpdateTargetologist(targ.id, { isActive: !targ.isActive });
                              }}
                              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer border ${
                                targ.isActive
                                  ? 'bg-amber-50 hover:bg-amber-100 text-amber-700 border-amber-200'
                                  : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200'
                              }`}
                            >
                              {targ.isActive ? 'Deaktivatsiya' : 'Faollashtirish'}
                            </button>
                          )}

                          {onDeleteTargetologist && (
                            <button
                              onClick={async () => {
                                if (window.confirm(`Haqiqatan ham "${targ.name}" targetologini o'chirmoqchimisiz?`)) {
                                  await onDeleteTargetologist(targ.id);
                                }
                              }}
                              className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg transition cursor-pointer"
                              title="O'chirish"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* TAB: STATISTIKA KUZATUVCHILARI */}
          {activeTab === 'statistics_viewers' && (
            <div className="space-y-6 animate-fade-in">
              {/* Header Card */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200">
                <div>
                  <h4 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                    <BarChart3 className="w-4 h-4 text-purple-600" />
                    <span>Statistika Kuzatuvchilari Boshqaruvi</span>
                  </h4>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Ushbu rol barcha filiallar statistikasini va o‘quvchilar ro‘yxatini ko‘ra oladi, lekin ma’lumotlarni tahrirlay olmaydi.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setShowAddViewer(!showAddViewer);
                    setViewerStatusMsg(null);
                  }}
                  className="px-3.5 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-sm shrink-0 cursor-pointer"
                  id="btn-admin-add-viewer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Statistika kuzatuvchisini yaratish</span>
                </button>
              </div>

              {/* Status Banner */}
              {viewerStatusMsg && (
                <div className={`p-4 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 animate-fade-in ${
                  viewerStatusMsg.type === 'success'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-rose-50 border-rose-200 text-rose-800'
                }`}>
                  <div className="flex items-center gap-2">
                    {viewerStatusMsg.type === 'success' ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                    )}
                    <span>{viewerStatusMsg.text}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setViewerStatusMsg(null)}
                    className="text-slate-400 hover:text-slate-700 p-1"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Add Statistics Viewer Form */}
              {showAddViewer && (
                <form
                  onSubmit={handleCreateViewer}
                  className="p-5 bg-purple-50/50 border border-purple-200 rounded-2xl space-y-4 animate-slide-up shadow-sm"
                >
                  <div className="flex items-center justify-between border-b border-purple-100 pb-3">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-lg bg-purple-100 text-purple-700 flex items-center justify-center font-bold">
                        <BarChart3 className="w-4 h-4" />
                      </div>
                      <div>
                        <h5 className="text-xs font-extrabold text-purple-950 uppercase tracking-wider">
                          Yangi Statistika Kuzatuvchisini Yaratish
                        </h5>
                        <p className="text-[11px] text-purple-700">
                          Faqat Super Admin tomonidan yaratiladi va rol avtomatik biriktiriladi.
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowAddViewer(false)}
                      className="text-slate-400 hover:text-slate-600 text-xs p-1"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        1. F.I.Sh. (Ism-familiya) <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="Masalan: Dilshod Qodirov"
                        value={newViewerName}
                        onChange={(e) => setNewViewerName(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:outline-none focus:border-purple-500"
                        id="input-viewer-name"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        2. Login (username) <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="Masalan: dilshod_stat"
                        value={newViewerUser}
                        onChange={(e) => setNewViewerUser(e.target.value.toLowerCase().replace(/\s+/g, ''))}
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-mono font-bold text-slate-900 focus:outline-none focus:border-purple-500"
                        id="input-viewer-username"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        3. Vaqtinchalik parol <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="Kamida 4 ta belgi"
                        value={newViewerPass}
                        onChange={(e) => setNewViewerPass(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-mono font-bold text-slate-900 focus:outline-none focus:border-purple-500"
                        id="input-viewer-password"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        4. Parolni tasdiqlash <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="Parolni qayta kiriting"
                        value={newViewerConfirmPass}
                        onChange={(e) => setNewViewerConfirmPass(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-mono font-bold text-slate-900 focus:outline-none focus:border-purple-500"
                        id="input-viewer-confirm-password"
                      />
                    </div>
                  </div>

                  {/* Fixed Role Indication */}
                  <div className="p-3 bg-purple-100/60 rounded-xl border border-purple-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-purple-950">
                    <div className="flex items-center gap-2">
                      <Lock className="w-3.5 h-3.5 text-purple-700 shrink-0" />
                      <span>
                        <strong>Belgilangan rol:</strong> Statistika kuzatuvchisi (<span className="font-mono font-bold text-purple-800">statistics_viewer</span>)
                      </span>
                    </div>
                    <span className="text-[11px] font-semibold text-purple-700 bg-white/80 px-2.5 py-0.5 rounded-md border border-purple-200 self-start sm:self-auto">
                      🔒 O'zgartirib bo'lmaydi (Faqat ko'rish huquqi)
                    </span>
                  </div>

                  <div className="flex justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setShowAddViewer(false)}
                      disabled={isSubmittingViewer}
                      className="px-3.5 py-2 bg-white border border-slate-200 text-slate-700 text-xs font-bold rounded-xl hover:bg-slate-50 transition cursor-pointer disabled:opacity-50"
                    >
                      Bekor qilish
                    </button>
                    <button
                      type="submit"
                      disabled={isSubmittingViewer}
                      className="px-5 py-2 bg-purple-600 text-white text-xs font-extrabold rounded-xl hover:bg-purple-700 transition flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-60"
                      id="btn-submit-create-viewer"
                    >
                      {isSubmittingViewer ? (
                        <>
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          <span>Yaratilmoqda...</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Yaratish</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
              )}

              {/* Statistics Viewers List */}
              <div className="space-y-3">
                {statisticsViewers.length === 0 ? (
                  <div className="p-8 text-center bg-white rounded-2xl border border-slate-200 text-slate-400">
                    <BarChart3 className="w-8 h-8 mx-auto text-slate-300 mb-2" />
                    <p className="font-bold text-xs text-slate-600">Hozircha statistika kuzatuvchilari mavjud emas</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      "Statistika kuzatuvchisini yaratish" tugmasini bosib yangi kuzatuvchi yarating
                    </p>
                  </div>
                ) : (
                  statisticsViewers.map(viewer => {
                    const showP = visiblePasswords[viewer.id] || false;

                    return (
                      <div
                        key={viewer.id}
                        className="p-4 bg-white rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="flex items-start gap-3">
                          <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold shrink-0 ${
                            viewer.isActive 
                              ? 'bg-purple-50 text-purple-600 border border-purple-200' 
                              : 'bg-slate-200 text-slate-500'
                          }`}>
                            <BarChart3 className="w-5 h-5" />
                          </div>

                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <h5 className="text-xs font-black text-slate-900">{viewer.name}</h5>
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-purple-50 text-purple-700 border border-purple-200">
                                statistics_viewer
                              </span>
                              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                viewer.isActive 
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' 
                                  : 'bg-rose-50 text-rose-700 border border-rose-200'
                              }`}>
                                {viewer.isActive ? '● Faol' : '○ Nofaol'}
                              </span>
                            </div>

                            <div className="flex items-center gap-4 text-xs text-slate-500 mt-1 flex-wrap">
                              <span className="font-mono">
                                Login: <strong className="text-slate-800">{viewer.username}</strong>
                              </span>
                              
                              <div className="flex items-center gap-1 font-mono">
                                <span>Parol:</span>
                                <strong className="text-slate-800">
                                  {showP ? viewer.password : '••••••••'}
                                </strong>
                                <button
                                  type="button"
                                  onClick={() => togglePass(viewer.id)}
                                  className="text-slate-400 hover:text-slate-600 ml-1 cursor-pointer"
                                  title={showP ? "Parolni yashirish" : "Parolni ko'rsatish"}
                                >
                                  {showP ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                                </button>
                              </div>

                              {viewer.createdAt && (
                                <span className="text-[11px] text-slate-400">
                                  Yaratilgan: {viewer.createdAt.split('T')[0]}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 self-end sm:self-center">
                          {onUpdateStatisticsViewer && (
                            <button
                              type="button"
                              onClick={async () => {
                                await onUpdateStatisticsViewer(viewer.id, { isActive: !viewer.isActive });
                              }}
                              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                                viewer.isActive
                                  ? 'border-slate-200 text-slate-600 hover:bg-slate-50'
                                  : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                              }`}
                            >
                              {viewer.isActive ? 'Deaktivatsiya' : 'Faollashtirish'}
                            </button>
                          )}

                          {onDeleteStatisticsViewer && (
                            <button
                              type="button"
                              onClick={async () => {
                                if (window.confirm(`Haqiqatan ham "${viewer.name}" statistika kuzatuvchisi hisobini o'chirmoqchimisiz?`)) {
                                  await onDeleteStatisticsViewer(viewer.id);
                                }
                              }}
                              className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg transition cursor-pointer"
                              title="O'chirish"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* TAB: TELEGRAM BOT SOZLAMALARI */}
          {activeTab === 'telegram' && (
            <div className="space-y-6 animate-fade-in">
              <div className="p-6 bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white rounded-2xl shadow-md border border-slate-800">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="flex items-start gap-3.5">
                    <div className="p-3 bg-sky-500/20 text-sky-400 border border-sky-400/30 rounded-2xl shrink-0">
                      <Bot className="w-7 h-7 text-sky-400" />
                    </div>
                    <div>
                      <h4 className="text-base font-extrabold tracking-tight text-white flex items-center gap-2">
                        <span>Telegram Bot Sozlamalari (Rahbar Uchun)</span>
                      </h4>
                      <p className="text-xs text-slate-300 mt-1 leading-relaxed max-w-xl">
                        Registratsiya CRM ma'lumotlarini rahbar uchun Telegram bot orqali qulay ko‘rish,
                        filiallar bo‘yicha statistika va har kuni 23:59 da avtomatik kunlik hisobot yuborish moduli.
                      </p>
                    </div>
                  </div>

                  {onOpenTelegramModal && (
                    <button
                      onClick={onOpenTelegramModal}
                      className="px-4 py-2.5 bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-black rounded-xl transition shadow-lg flex items-center gap-1.5 shrink-0 self-start cursor-pointer"
                      id="btn-open-telegram-from-admin"
                    >
                      <Sparkles className="w-4 h-4 text-slate-950" />
                      <span>Sozlamalarni Boshqarish</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-2">
                  <div className="text-xs font-bold text-slate-500 uppercase tracking-wider">🔒 Maxfiylik & Xavfsizlik</div>
                  <div className="text-sm font-extrabold text-slate-900">Faqat Super Admin</div>
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    Oddiy operatorlar yoki filial adminlari bot tokeni va rahbar Telegram ID sini ko‘ra olmaydi.
                  </p>
                </div>

                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-2">
                  <div className="text-xs font-bold text-slate-500 uppercase tracking-wider">⏰ 23:59 Avtomatik Hisobot</div>
                  <div className="text-sm font-extrabold text-emerald-700">Har kuni kechasi</div>
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    Toshkent vaqti bilan har kuni 23:59 da barcha filiallar bo‘yicha to‘liq xulosa avtomatik yuboriladi.
                  </p>
                </div>

                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-2">
                  <div className="text-xs font-bold text-slate-500 uppercase tracking-wider">📊 Jonli Statistika</div>
                  <div className="text-sm font-extrabold text-indigo-700">Real-Time CRM</div>
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    Bugun, kecha, oxirgi 7 kun, 30 kun va filiallar bo‘yicha batafsil foiz ko‘rsatkichlari.
                  </p>
                </div>
              </div>

              {onOpenTelegramModal && (
                <div className="p-5 bg-sky-50/80 border border-sky-200/80 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-sky-950">
                      Telegram Bot Token, Rahbar ID si, Test xabar yuborish va Jonli simulyator
                    </div>
                    <div className="text-[11px] text-sky-800 mt-0.5">
                      Botni ulash yoki uzish uchun maxsus sozlamalar oynasini oching.
                    </div>
                  </div>
                  <button
                    onClick={onOpenTelegramModal}
                    className="px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl transition shadow-xs flex items-center gap-2 shrink-0 cursor-pointer"
                  >
                    <span>⚙️ Bot Sozlamalari Oynasi</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          )}

          {/* TAB: SUPER ADMIN SECURITY & CREDENTIALS */}
          {activeTab === 'security' && (
            <div className="space-y-6 animate-fade-in max-w-2xl mx-auto">
              
              {/* Security Header Banner */}
              <div className="p-5 bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white rounded-2xl shadow-md border border-slate-800">
                <div className="flex items-start gap-3.5">
                  <div className="p-3 bg-indigo-500/20 text-indigo-400 border border-indigo-500/30 rounded-2xl shrink-0">
                    <ShieldCheck className="w-6 h-6 text-indigo-400" />
                  </div>
                  <div>
                    <h4 className="text-base font-extrabold tracking-tight text-white flex items-center gap-2">
                      Super Admin Login va Parolini O'zgartirish
                    </h4>
                    <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                      Ushbu bo'limda Super Admin hisobingiz uchun yangi login va yangi parolni belgilashingiz mumkin.
                      O'zgarishlar darhol Cloud Firestore bazasida saqlanadi va keyingi safar faqat yangi login va parol bilan tizimga kiriladi.
                    </p>
                  </div>
                </div>
              </div>

              {/* Status Notifications */}
              {securityStatusMsg && (
                <div className={`p-4 rounded-2xl border flex items-start gap-3 text-xs font-semibold ${
                  securityStatusMsg.type === 'success'
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-rose-50 text-rose-800 border-rose-200'
                }`}>
                  {securityStatusMsg.type === 'success' ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                  )}
                  <div className="flex-1 leading-relaxed">{securityStatusMsg.text}</div>
                </div>
              )}

              {/* Form Card */}
              <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs">
                <form onSubmit={handleSaveSecurity} className="space-y-5" id="form-superadmin-security">
                  
                  {/* Current Active Info */}
                  <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between text-xs">
                    <span className="text-slate-500">Hozirgi faol login:</span>
                    <span className="font-mono font-black text-slate-900 bg-white px-2.5 py-1 rounded-lg border border-slate-200">
                      {currentAdminUser}
                    </span>
                  </div>

                  {/* Field: Current Password */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-extrabold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5 text-slate-400" />
                      <span>Joriy Parolingiz</span>
                      <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <input
                        type={showCurrentPass ? 'text' : 'password'}
                        required
                        value={adminCurrentPassInput}
                        onChange={(e) => setAdminCurrentPassInput(e.target.value)}
                        placeholder="Amaldagi parolni kiriting (tasdiqlash uchun)"
                        className="w-full pl-3.5 pr-10 py-2.5 bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white rounded-xl text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 transition"
                        id="input-current-admin-pass"
                      />
                      <button
                        type="button"
                        onClick={() => setShowCurrentPass(!showCurrentPass)}
                        className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                      >
                        {showCurrentPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    <p className="text-[11px] text-slate-400">Xavfsizlik maqsadida hozirgi parolingizni kiritishingiz lozim.</p>
                  </div>

                  <div className="border-t border-slate-100 my-2 pt-2"></div>

                  {/* Field: New Username */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-extrabold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                      <User className="w-3.5 h-3.5 text-indigo-500" />
                      <span>Yangi Super Admin Logini</span>
                      <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={adminUsernameInput}
                      onChange={(e) => setAdminUsernameInput(e.target.value)}
                      placeholder="Masalan: magistr yoki admin_crm"
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white rounded-xl text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 transition"
                      id="input-new-admin-user"
                    />
                    <p className="text-[11px] text-slate-400">Kamida 3 ta belgi. Filial loginlari bilan bir xil bo'lmasligi lozim.</p>
                  </div>

                  {/* Field: New Password */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-extrabold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                      <KeyRound className="w-3.5 h-3.5 text-indigo-500" />
                      <span>Yangi Parol</span>
                      <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <input
                        type={showNewPass ? 'text' : 'password'}
                        required
                        value={adminNewPassInput}
                        onChange={(e) => setAdminNewPassInput(e.target.value)}
                        placeholder="Yangi parolni kiriting (kamida 4 ta belgi)"
                        className="w-full pl-3.5 pr-10 py-2.5 bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white rounded-xl text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 transition"
                        id="input-new-admin-pass"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPass(!showNewPass)}
                        className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                      >
                        {showNewPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {/* Field: Confirm New Password */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-extrabold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-indigo-500" />
                      <span>Yangi Parolni Qayta Tasdiqlang</span>
                      <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <input
                        type={showConfirmPass ? 'text' : 'password'}
                        required
                        value={adminConfirmPassInput}
                        onChange={(e) => setAdminConfirmPassInput(e.target.value)}
                        placeholder="Yangi parolni qayta kiriting"
                        className="w-full pl-3.5 pr-10 py-2.5 bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white rounded-xl text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 transition"
                        id="input-confirm-admin-pass"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPass(!showConfirmPass)}
                        className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                      >
                        {showConfirmPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {/* Submit Button */}
                  <div className="pt-3">
                    <button
                      type="submit"
                      disabled={isSavingSecurity}
                      className="w-full py-3 px-5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-extrabold text-sm rounded-xl transition shadow-md shadow-indigo-600/20 flex items-center justify-center gap-2 cursor-pointer"
                      id="btn-save-superadmin-security"
                    >
                      {isSavingSecurity ? (
                        <>
                          <RefreshCw className="w-4 h-4 animate-spin" />
                          <span>Bazada saqlanmoqda...</span>
                        </>
                      ) : (
                        <>
                          <Save className="w-4 h-4" />
                          <span>Login va Parolni Yangilash</span>
                        </>
                      )}
                    </button>
                  </div>

                </form>
              </div>

            </div>
          )}

          {/* TAB 4: SYSTEM MANAGEMENT */}
          {activeTab === 'system' && (
            <div className="space-y-6 animate-fade-in">
              
              {/* Database Status Info */}
              <div className="p-5 bg-white rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-extrabold text-slate-900">Firestore Cloud Database Status</h4>
                  <p className="text-xs text-slate-500 mt-0.5">Real-vaqtdagi ma'lumotlar bazasi holati va ulanish parametrlari</p>
                </div>

                <span className={`text-xs font-bold px-3 py-1 rounded-full border flex items-center gap-1.5 ${
                  dbStatus === 'online'
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-amber-50 text-amber-800 border-amber-200'
                }`}>
                  <Database className="w-3.5 h-3.5" />
                  {dbStatus === 'online' ? 'Cloud Firestore Faol' : 'Ulanmoqda...'}
                </span>
              </div>

              {/* Danger Zone: Clear Data */}
              <div className="p-5 bg-rose-50/70 border border-rose-200 rounded-2xl space-y-4">
                <div className="flex items-start gap-3">
                  <div className="p-2.5 bg-rose-100 text-rose-600 rounded-xl">
                    <AlertTriangle className="w-5 h-5 text-rose-600" />
                  </div>
                  <div>
                    <h4 className="text-sm font-extrabold text-rose-950">Xavfli Boshqaruv (Danger Zone)</h4>
                    <p className="text-xs text-rose-700 mt-0.5">
                      Bazadagi barcha murojaatlarni yoki ma'lumotlarni tozalash va standart holatga qaytarish.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-3 pt-2">
                  <button
                    onClick={() => {
                      onClose();
                      onClearAllData();
                    }}
                    className="px-4 py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-xs rounded-xl transition shadow-sm flex items-center gap-2"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>Barcha ma'lumotlarni tozalash</span>
                  </button>

                  <button
                    onClick={() => {
                      onRestoreSampleData();
                      alert("Demo/namuna ma'lumotlar muvaffaqiyatli tiklandi!");
                    }}
                    className="px-4 py-2.5 bg-white hover:bg-slate-100 text-slate-800 font-extrabold text-xs border border-slate-300 rounded-xl transition flex items-center gap-2"
                  >
                    <RefreshCw className="w-4 h-4 text-indigo-600" />
                    <span>Namuna (Demo) ma'lumotlarni yuklash</span>
                  </button>
                </div>
              </div>

            </div>
          )}

        </div>

        {/* Modal Footer */}
        <div className="p-4 bg-slate-100 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500 shrink-0">
          <span>MAGISTR CRM Admin Console v2.0</span>
          <span>Kirish statusi: <strong>{currentAdminUser}</strong></span>
        </div>

      </div>
    </ModalOverlay>
  );
}
