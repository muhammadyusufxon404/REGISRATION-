import React, { useState } from 'react';
import { Student, Reminder } from '../types';
import { 
  ShieldCheck, Lock, User, KeyRound, LogOut, Trash2, RefreshCw, 
  FileSpreadsheet, Users, BookOpen, GraduationCap, CheckCircle2, 
  X, AlertTriangle, Eye, EyeOff, Sparkles, Database, Activity
} from 'lucide-react';

interface AdminPanelProps {
  students: Student[];
  reminders: Reminder[];
  isAdminLoggedIn: boolean;
  onLogin: (user: string, pass: string) => boolean;
  onLogout: () => void;
  onClearAllData: () => void;
  onRestoreSampleData: () => void;
  onExportWeeklyStats: () => void;
  onExportAllStudents: () => void;
  dbStatus: 'connecting' | 'online' | 'offline';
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
  const [username, setUsername] = useState('magistr');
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
      setErrorMsg("Login yoki parol noto'g'ri! (Login: magistr, Parol: 7777)");
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-md flex items-center justify-center z-50 p-4 animate-fade-in">
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-md w-full overflow-hidden animate-slide-up">
        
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
    </div>
  );
}

export function AdminPanelModal({
  isOpen,
  onClose,
  students,
  reminders,
  onLogout,
  onClearAllData,
  onRestoreSampleData,
  onExportWeeklyStats,
  onExportAllStudents,
  dbStatus
}: AdminPanelProps & { isOpen: boolean; onClose: () => void }) {
  const [activeTab, setActiveTab] = useState<'overview' | 'academics' | 'system'>('overview');

  if (!isOpen) return null;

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
    <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-md flex items-center justify-center z-50 p-3 sm:p-5 animate-fade-in">
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden animate-slide-up">
        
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
                  <Sparkles className="w-3 h-3 text-emerald-400" /> magistr (Faol)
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
                    1-Haftalik statistika yoki butun o'quvchilar bazasini Excel formatida yuklang
                  </p>
                </div>

                <div className="flex flex-wrap gap-2.5 w-full md:w-auto">
                  <button
                    onClick={onExportWeeklyStats}
                    className="px-4 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs rounded-xl transition flex items-center gap-2 shadow-sm"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-slate-950" />
                    <span>1-Haftalik Statistika (7 kun)</span>
                  </button>

                  <button
                    onClick={onExportAllStudents}
                    className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-white font-extrabold text-xs rounded-xl border border-slate-700 transition flex items-center gap-2"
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

          {/* TAB 3: SYSTEM MANAGEMENT */}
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
          <span>Kirish statusi: <strong>magistr</strong></span>
        </div>

      </div>
    </div>
  );
}
