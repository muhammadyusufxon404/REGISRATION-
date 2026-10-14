import React, { useState } from 'react';
import { Branch, AuthSession, SuperAdminConfig, DEFAULT_ADMIN_CONFIG, Targetologist, StatisticsViewer } from '../types';
import ModalOverlay from './ModalOverlay';
import { 
  Lock, User, KeyRound, Eye, EyeOff, ShieldCheck, 
  Building2, AlertTriangle, BookOpen, ArrowRight, X, Target
} from 'lucide-react';

interface AuthLoginModalProps {
  isOpen: boolean;
  onLoginSuccess: (session: AuthSession) => void;
  branches: Branch[];
  targetologists?: Targetologist[];
  statisticsViewers?: StatisticsViewer[];
  adminConfig?: SuperAdminConfig;
  onClose?: () => void;
}

export default function AuthLoginModal({
  isOpen,
  onLoginSuccess,
  branches,
  targetologists = [],
  statisticsViewers = [],
  adminConfig,
  onClose
}: AuthLoginModalProps) {
  if (!isOpen) return null;

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    const cleanUser = username.trim().toLowerCase();
    const cleanPass = password.trim();

    if (!cleanUser || !cleanPass) {
      setErrorMessage("Iltimos, login va parolni kiriting.");
      return;
    }

    const targetAdminUser = (adminConfig?.username || DEFAULT_ADMIN_CONFIG.username).trim().toLowerCase();
    const targetAdminPass = (adminConfig?.password || DEFAULT_ADMIN_CONFIG.password).trim();

    // 1. Check Super Admin credentials
    if (cleanUser === targetAdminUser && cleanPass === targetAdminPass) {
      onLoginSuccess({
        role: 'superadmin',
        username: adminConfig?.username || DEFAULT_ADMIN_CONFIG.username
      });
      return;
    }

    // 2. Check Branches
    const matchingBranch = branches.find(
      b => b.username.toLowerCase() === cleanUser
    );

    if (matchingBranch) {
      if (matchingBranch.password !== cleanPass) {
        setErrorMessage("Parol noto'g'ri! Iltimos, tekshirib qayta kiriting.");
        return;
      }

      if (!matchingBranch.isActive) {
        setErrorMessage("Ushbu filial faol emas (deaktivatsiya qilingan). Super Adminga murojaat qiling.");
        return;
      }

      onLoginSuccess({
        role: 'branch',
        username: matchingBranch.username,
        branchId: matchingBranch.id,
        branchName: matchingBranch.name
      });
      return;
    }

    // 3. Check Targetologists
    const matchingTargetologist = targetologists.find(
      t => t.username.toLowerCase() === cleanUser
    );

    if (matchingTargetologist) {
      if (matchingTargetologist.password !== cleanPass) {
        setErrorMessage("Parol noto'g'ri! Iltimos, tekshirib qayta kiriting.");
        return;
      }

      if (!matchingTargetologist.isActive) {
        setErrorMessage("Ushbu targetolog hisobi faol emas (deaktivatsiya qilingan). Adminga murojaat qiling.");
        return;
      }

      onLoginSuccess({
        role: 'targetolog',
        username: matchingTargetologist.username,
        targetologistId: matchingTargetologist.id,
        targetologistName: matchingTargetologist.name
      });
      return;
    }

    // 4. Check Statistics Viewers (Statistika kuzatuvchisi)
    const matchingViewer = statisticsViewers.find(
      v => v.username.toLowerCase() === cleanUser
    );

    if (matchingViewer) {
      if (matchingViewer.password !== cleanPass) {
        setErrorMessage("Parol noto'g'ri! Iltimos, tekshirib qayta kiriting.");
        return;
      }

      if (!matchingViewer.isActive) {
        setErrorMessage("Ushbu statistika kuzatuvchisi hisobi faol emas (deaktivatsiya qilingan). Super Adminga murojaat qiling.");
        return;
      }

      onLoginSuccess({
        role: 'statistics_viewer',
        username: matchingViewer.username,
        name: matchingViewer.name
      });
      return;
    }

    // 5. Fallback check for default targetolog if targetologists not loaded yet
    if (cleanUser === 'targetolog' && cleanPass === '7777') {
      onLoginSuccess({
        role: 'targetolog',
        username: 'targetolog',
        targetologistId: 'targ-default',
        targetologistName: 'Bosh Targetolog'
      });
      return;
    }

    // 6. Fallback check for default guliston1 if branches not loaded yet
    if (cleanUser === 'guliston1' && cleanPass === '7777') {
      onLoginSuccess({
        role: 'branch',
        username: 'guliston1',
        branchId: 'guliston1',
        branchName: 'Guliston 1-filial'
      });
      return;
    }

    setErrorMessage("Login yoki parol noto'g'ri! Iltimos, tekshirib qayta kiriting.");
  };

  return (
    <ModalOverlay isOpen={isOpen} onClose={onClose || (() => {})} maxWidth="max-w-md" closeOnBackdropClick={!!onClose}>
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full overflow-hidden animate-slide-up my-auto">
        
        {/* Header visual */}
        <div className="bg-gradient-to-br from-slate-900 via-indigo-950 to-blue-950 text-white p-6 relative text-center">
          {onClose && (
            <button
              onClick={onClose}
              type="button"
              className="absolute top-4 right-4 p-1.5 text-slate-400 hover:text-white hover:bg-white/10 rounded-full transition cursor-pointer"
              title="Yopish"
            >
              <X className="w-5 h-5" />
            </button>
          )}
          <div className="w-14 h-14 bg-blue-500/20 text-blue-400 border border-blue-400/30 rounded-2xl flex items-center justify-center mx-auto mb-3 backdrop-blur-sm shadow-inner">
            <BookOpen className="w-7 h-7 text-blue-400" />
          </div>
          <h2 className="text-xl font-black tracking-tight text-white">MAGISTR CRM</h2>
          <p className="text-xs text-slate-300 mt-1">O'quv markazi filiallar boshqaruv tizimi</p>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          
          {errorMessage && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-center gap-2 font-medium animate-shake">
              <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          <div className="space-y-1">
            <label className="text-xs font-extrabold text-slate-700 uppercase tracking-wider">
              Login
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Loginni kiriting"
                className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 focus:border-blue-600 focus:bg-white rounded-xl text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition"
                id="input-login-username"
                autoFocus
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-extrabold text-slate-700 uppercase tracking-wider">
              Parol
            </label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Parolni kiriting"
                className="w-full pl-10 pr-10 py-2.5 bg-slate-50 border border-slate-200 focus:border-blue-600 focus:bg-white rounded-xl text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition"
                id="input-login-password"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-3 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="pt-3">
            <button
              type="submit"
              className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs rounded-xl transition shadow-md shadow-blue-600/20 flex items-center justify-center gap-2 cursor-pointer"
              id="btn-login-submit"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Tizimga kirish</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="pt-2 text-center">
            <p className="text-[11px] text-slate-400">
              Har bir filial faqat o'z filialiga tegishli ma'lumotlarni ko'radi.
            </p>
          </div>
        </form>
      </div>
    </ModalOverlay>
  );
}
