import React, { useState } from 'react';
import { Branch, Student, Reminder, DEFAULT_BRANCH_ID, DEFAULT_BRANCH_NAME } from '../types';
import { 
  Building2, Plus, Edit2, Trash2, Eye, EyeOff, Check, X, ShieldAlert, 
  Users, CheckCircle2, Lock, ArrowRight, RefreshCw, KeyRound, Sparkles
} from 'lucide-react';

interface BranchManagementModalProps {
  isOpen: boolean;
  onClose: () => void;
  branches: Branch[];
  students: Student[];
  reminders: Reminder[];
  adminUsername?: string;
  onAddBranch: (branchData: Omit<Branch, 'id' | 'createdAt'>) => Promise<boolean>;
  onUpdateBranch: (id: string, branchData: Partial<Branch>) => Promise<boolean>;
  onDeleteBranch: (id: string) => Promise<boolean>;
  onSelectBranchFilter: (branchId: string) => void;
  onMigrateLegacyData: () => Promise<{ updatedStudents: number; updatedReminders: number }>;
}

export default function BranchManagementModal({
  isOpen,
  onClose,
  branches,
  students,
  reminders,
  adminUsername = 'magistr',
  onAddBranch,
  onUpdateBranch,
  onDeleteBranch,
  onSelectBranchFilter,
  onMigrateLegacyData
}: BranchManagementModalProps) {
  if (!isOpen) return null;

  const [showAddForm, setShowAddForm] = useState(false);
  const [editingBranchId, setEditingBranchId] = useState<string | null>(null);

  // New Branch Form state
  const [newBranchName, setNewBranchName] = useState('');
  const [newBranchUsername, setNewBranchUsername] = useState('');
  const [newBranchPassword, setNewBranchPassword] = useState('');
  const [newBranchAddress, setNewBranchAddress] = useState('');
  const [newBranchPhone, setNewBranchPhone] = useState('');
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Editing state
  const [editName, setEditName] = useState('');
  const [editUsername, setEditUsername] = useState('');
  const [editPassword, setEditPassword] = useState('');
  const [editIsActive, setEditIsActive] = useState(true);

  // Password visibility map
  const [visiblePasswords, setVisiblePasswords] = useState<Record<string, boolean>>({});

  // Migration status
  const [isMigrating, setIsMigrating] = useState(false);
  const [migrationResult, setMigrationResult] = useState<string | null>(null);

  const togglePasswordVisibility = (branchId: string) => {
    setVisiblePasswords(prev => ({
      ...prev,
      [branchId]: !prev[branchId]
    }));
  };

  const handleStartEdit = (b: Branch) => {
    setEditingBranchId(b.id);
    setEditName(b.name);
    setEditUsername(b.username);
    setEditPassword(b.password);
    setEditIsActive(b.isActive);
  };

  const handleSaveEdit = async (id: string) => {
    if (!editName.trim() || !editUsername.trim() || !editPassword.trim()) {
      alert("Iltimos, filial nomi, login va parolini to'liq kiriting!");
      return;
    }

    const success = await onUpdateBranch(id, {
      name: editName.trim(),
      username: editUsername.trim().toLowerCase(),
      password: editPassword.trim(),
      isActive: editIsActive
    });

    if (success) {
      setEditingBranchId(null);
    }
  };

  const handleCreateBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!newBranchName.trim()) {
      setFormError("Filial nomini kiriting (masalan: Guliston 2-filial)");
      return;
    }
    if (!newBranchUsername.trim()) {
      setFormError("Loginni kiriting (masalan: guliston2)");
      return;
    }
    if (!newBranchPassword.trim()) {
      setFormError("Parolni kiriting (masalan: 8888)");
      return;
    }

    const cleanUsername = newBranchUsername.trim().toLowerCase();
    if (cleanUsername === adminUsername.trim().toLowerCase()) {
      setFormError(`'${adminUsername}' logini faqat Super Admin uchun ajratilgan!`);
      return;
    }

    const exists = branches.some(b => b.username.toLowerCase() === cleanUsername);
    if (exists) {
      setFormError("Bu loginda allaqachon filial mavjud! Boshqa login tanlang.");
      return;
    }

    setIsSubmitting(true);
    const ok = await onAddBranch({
      name: newBranchName.trim(),
      username: cleanUsername,
      password: newBranchPassword.trim(),
      isActive: true,
      address: newBranchAddress.trim(),
      phone: newBranchPhone.trim()
    });
    setIsSubmitting(false);

    if (ok) {
      setNewBranchName('');
      setNewBranchUsername('');
      setNewBranchPassword('');
      setNewBranchAddress('');
      setNewBranchPhone('');
      setShowAddForm(false);
    } else {
      setFormError("Filialni saqlashda xatolik yuz berdi. Qaytadan urinib ko'ring.");
    }
  };

  const handleDelete = async (branch: Branch) => {
    if (branch.id === DEFAULT_BRANCH_ID || branch.username === 'guliston1') {
      alert("Asosiy 1-filialni o'chirib bo'lmaydi!");
      return;
    }

    const confirmText = prompt(
      `Diqqat: "${branch.name}" filialini o'chirmoqchimisiz?\nTasdiqlash uchun filial loginini (${branch.username}) yozing:`
    );

    if (confirmText === branch.username) {
      const ok = await onDeleteBranch(branch.id);
      if (ok) {
        alert(`"${branch.name}" muvaffaqiyatli o'chirildi.`);
      }
    }
  };

  const handleRunMigration = async () => {
    setIsMigrating(true);
    setMigrationResult(null);
    try {
      const res = await onMigrateLegacyData();
      setMigrationResult(`Muvaffaqiyatli: ${res.updatedStudents} ta o'quvchi va ${res.updatedReminders} ta eslatma Guliston 1-filialiga biriktirildi!`);
    } catch (e) {
      setMigrationResult("Biriktirishda xatolik yuz berdi.");
    } finally {
      setIsMigrating(false);
    }
  };

  // Calculate stats for branches
  const activeBranchesCount = branches.filter(b => b.isActive).length;

  return (
    <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-md flex items-center justify-center z-50 p-3 sm:p-5 animate-fade-in">
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden animate-slide-up">
        
        {/* Header */}
        <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white p-5 sm:p-6 flex items-center justify-between border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-indigo-500/20 text-indigo-400 border border-indigo-400/30 rounded-2xl backdrop-blur-sm">
              <Building2 className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg sm:text-xl font-black text-white tracking-tight">FILIALLAR TIZIMI</h2>
                <span className="text-[10px] font-extrabold bg-indigo-500/20 text-indigo-300 border border-indigo-400/30 px-2 py-0.5 rounded-full flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-indigo-400" /> Super Admin
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-0.5">Filiallarni qo'shish, parollarni boshqarish va alohida ajratish</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowAddForm(!showAddForm)}
              className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-md shadow-indigo-600/20 cursor-pointer"
              id="btn-toggle-add-branch"
            >
              <Plus className="w-4 h-4" />
              <span>{showAddForm ? "Yopish" : "Yangi Filial Qo'shish"}</span>
            </button>

            <button
              onClick={onClose}
              className="text-slate-400 hover:text-white p-2 rounded-xl hover:bg-slate-800 transition cursor-pointer"
              id="btn-close-branch-modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-6 flex-1 bg-slate-50/50">
          
          {/* Top Quick Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="p-3.5 bg-white rounded-2xl border border-slate-200 shadow-2xs">
              <div className="flex items-center justify-between text-slate-500 mb-1">
                <span className="text-xs font-bold uppercase tracking-wider">Jami Filiallar</span>
                <Building2 className="w-4 h-4 text-indigo-500" />
              </div>
              <div className="text-2xl font-black font-mono text-slate-900">{branches.length} ta</div>
              <div className="text-[10px] text-slate-400 mt-0.5">Ro'yxatdan o'tgan filiallar</div>
            </div>

            <div className="p-3.5 bg-emerald-50/80 rounded-2xl border border-emerald-200/80 shadow-2xs">
              <div className="flex items-center justify-between text-emerald-800 mb-1">
                <span className="text-xs font-bold uppercase tracking-wider">Faol Filiallar</span>
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              </div>
              <div className="text-2xl font-black font-mono text-emerald-950">{activeBranchesCount} ta</div>
              <div className="text-[10px] text-emerald-700 mt-0.5">Tizimga kirish huquqiga ega</div>
            </div>

            <div className="p-3.5 bg-indigo-50/80 rounded-2xl border border-indigo-200/80 shadow-2xs col-span-2 sm:col-span-1">
              <div className="flex items-center justify-between text-indigo-800 mb-1">
                <span className="text-xs font-bold uppercase tracking-wider">Jami O'quvchilar</span>
                <Users className="w-4 h-4 text-indigo-600" />
              </div>
              <div className="text-2xl font-black font-mono text-indigo-950">{students.length} ta</div>
              <div className="text-[10px] text-indigo-700 mt-0.5">Barcha filiallarga tegishli</div>
            </div>
          </div>

          {/* Add Branch Form Section */}
          {showAddForm && (
            <form onSubmit={handleCreateBranch} className="p-5 bg-white rounded-2xl border border-indigo-200 shadow-md space-y-4 animate-slide-up">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2 text-indigo-950 font-black text-sm">
                  <Plus className="w-4 h-4 text-indigo-600" />
                  <span>Yangi Filial Yaratish</span>
                </div>
                <span className="text-xs text-slate-500">Filial login va paroli bilan birga saqlanadi</span>
              </div>

              {formError && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-center gap-2 font-medium">
                  <ShieldAlert className="w-4 h-4 text-rose-500 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Filial Nomi *</label>
                  <input
                    type="text"
                    required
                    placeholder="Masalan: Guliston 2-filial"
                    value={newBranchName}
                    onChange={(e) => setNewBranchName(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:outline-none focus:border-indigo-500 focus:bg-white transition"
                    id="input-new-branch-name"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Login (Kirish uchun) *</label>
                  <input
                    type="text"
                    required
                    placeholder="Masalan: guliston2"
                    value={newBranchUsername}
                    onChange={(e) => setNewBranchUsername(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold text-slate-900 focus:outline-none focus:border-indigo-500 focus:bg-white transition"
                    id="input-new-branch-username"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Parol *</label>
                  <input
                    type="text"
                    required
                    placeholder="Masalan: 8888"
                    value={newBranchPassword}
                    onChange={(e) => setNewBranchPassword(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold text-slate-900 focus:outline-none focus:border-indigo-500 focus:bg-white transition"
                    id="input-new-branch-password"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Manzil (Ixtiyoriy)</label>
                  <input
                    type="text"
                    placeholder="Masalan: Guliston shahar, Sayxun ko'chasi 4"
                    value={newBranchAddress}
                    onChange={(e) => setNewBranchAddress(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:border-indigo-500 focus:bg-white transition"
                    id="input-new-branch-address"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Telefon (Ixtiyoriy)</label>
                  <input
                    type="text"
                    placeholder="Masalan: +998 90 123 45 67"
                    value={newBranchPhone}
                    onChange={(e) => setNewBranchPhone(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono text-slate-800 focus:outline-none focus:border-indigo-500 focus:bg-white transition"
                    id="input-new-branch-phone"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddForm(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition cursor-pointer"
                >
                  Bekor qilish
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold rounded-xl transition shadow-md shadow-indigo-600/20 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  id="btn-save-new-branch"
                >
                  <Check className="w-4 h-4" />
                  <span>{isSubmitting ? "Saqlanmoqda..." : "Filialni Saqlash"}</span>
                </button>
              </div>
            </form>
          )}

          {/* Branches List */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-black text-slate-700 uppercase tracking-wider flex items-center gap-2">
                <Building2 className="w-4 h-4 text-indigo-600" />
                <span>Mavjud Filiallar Ro'yxati</span>
              </h3>
              <span className="text-[11px] text-slate-500">
                Har bir filial faqat o'ziga tegishli ma'lumotlarni ko'radi
              </span>
            </div>

            <div className="space-y-3">
              {branches.map((branch) => {
                const isEditing = editingBranchId === branch.id;
                const branchStudents = students.filter(s => (s.branchId || DEFAULT_BRANCH_ID) === branch.id);
                const showPass = visiblePasswords[branch.id] || false;
                const isDefault = branch.id === DEFAULT_BRANCH_ID || branch.username === 'guliston1';

                return (
                  <div
                    key={branch.id}
                    className={`p-4 rounded-2xl border transition shadow-2xs ${
                      branch.isActive 
                        ? 'bg-white border-slate-200 hover:border-indigo-300' 
                        : 'bg-slate-100/70 border-slate-300 opacity-75'
                    }`}
                  >
                    {isEditing ? (
                      /* Inline Edit Mode */
                      <div className="space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div>
                            <label className="text-[10px] font-bold text-slate-500 uppercase">Filial Nomi</label>
                            <input
                              type="text"
                              value={editName}
                              onChange={(e) => setEditName(e.target.value)}
                              className="w-full px-2.5 py-1.5 bg-white border border-indigo-400 rounded-lg text-xs font-bold text-slate-900"
                            />
                          </div>

                          <div>
                            <label className="text-[10px] font-bold text-slate-500 uppercase">Login</label>
                            <input
                              type="text"
                              disabled={isDefault}
                              value={editUsername}
                              onChange={(e) => setEditUsername(e.target.value)}
                              className="w-full px-2.5 py-1.5 bg-white border border-indigo-400 rounded-lg text-xs font-mono font-bold text-slate-900 disabled:bg-slate-100"
                            />
                          </div>

                          <div>
                            <label className="text-[10px] font-bold text-slate-500 uppercase">Parol</label>
                            <input
                              type="text"
                              value={editPassword}
                              onChange={(e) => setEditPassword(e.target.value)}
                              className="w-full px-2.5 py-1.5 bg-white border border-indigo-400 rounded-lg text-xs font-mono font-bold text-slate-900"
                            />
                          </div>
                        </div>

                        <div className="flex items-center justify-between pt-1">
                          <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-slate-700">
                            <input
                              type="checkbox"
                              checked={editIsActive}
                              onChange={(e) => setEditIsActive(e.target.checked)}
                              className="rounded text-indigo-600 focus:ring-indigo-500"
                            />
                            <span>Filial faol (tizimga kira oladi)</span>
                          </label>

                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingBranchId(null)}
                              className="px-3 py-1 bg-slate-200 text-slate-700 text-xs font-bold rounded-lg hover:bg-slate-300"
                            >
                              Bekor
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSaveEdit(branch.id)}
                              className="px-3 py-1 bg-emerald-600 text-white text-xs font-bold rounded-lg hover:bg-emerald-700 flex items-center gap-1"
                            >
                              <Check className="w-3.5 h-3.5" /> Saqlash
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      /* Display Mode */
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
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
                              <h4 className="text-sm font-black text-slate-900 tracking-tight">{branch.name}</h4>
                              {isDefault && (
                                <span className="text-[10px] font-extrabold bg-blue-100 text-blue-700 px-2 py-0.5 rounded-md">
                                  ASOSIY FILIAL
                                </span>
                              )}
                              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1 ${
                                branch.isActive
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-slate-200 text-slate-700'
                              }`}>
                                <span className={`w-1.5 h-1.5 rounded-full ${branch.isActive ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'}`} />
                                {branch.isActive ? 'Faol' : 'Nofaol'}
                              </span>
                            </div>

                            <div className="flex items-center gap-3 mt-1.5 text-xs text-slate-600 flex-wrap">
                              <div className="flex items-center gap-1 bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200 font-mono text-[11px]">
                                <span className="text-slate-400">Login:</span>
                                <strong className="text-slate-900">{branch.username}</strong>
                              </div>

                              <div className="flex items-center gap-1 bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200 font-mono text-[11px]">
                                <KeyRound className="w-3 h-3 text-slate-400" />
                                <span className="text-slate-400">Parol:</span>
                                <strong className="text-slate-900">
                                  {showPass ? branch.password : '••••••••'}
                                </strong>
                                <button
                                  type="button"
                                  onClick={() => togglePasswordVisibility(branch.id)}
                                  className="text-slate-400 hover:text-slate-600 ml-1"
                                >
                                  {showPass ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                                </button>
                              </div>

                              <div className="flex items-center gap-1 text-[11px] text-indigo-700 font-bold bg-indigo-50 px-2 py-0.5 rounded-md">
                                <Users className="w-3 h-3 text-indigo-500" />
                                <span>{branchStudents.length} ta o'quvchi</span>
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Action buttons */}
                        <div className="flex items-center gap-2 self-end sm:self-center">
                          <button
                            onClick={() => {
                              onSelectBranchFilter(branch.id);
                              onClose();
                            }}
                            className="px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-xl text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                            title="Faqat shu filial ma'lumotlarini ko'rish"
                          >
                            <span>Filialga o'tish</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>

                          <button
                            onClick={() => handleStartEdit(branch)}
                            className="p-2 text-slate-500 hover:text-indigo-600 hover:bg-slate-100 rounded-xl transition cursor-pointer"
                            title="Tahrirlash"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>

                          {!isDefault && (
                            <button
                              onClick={() => handleDelete(branch)}
                              className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition cursor-pointer"
                              title="O'chirish"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Legacy Data Sync Section */}
          <div className="p-4 bg-slate-100 border border-slate-200 rounded-2xl space-y-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h4 className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
                  <RefreshCw className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Mavjud ma'lumotlarni "Guliston 1-filial"ga to'liq biriktirish</span>
                </h4>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Barcha eski va mavjud o'quvchilar rasmiy ravishda Guliston 1-filialiga muhrlanadi.
                </p>
              </div>

              <button
                onClick={handleRunMigration}
                disabled={isMigrating}
                className="px-3.5 py-2 bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 rounded-xl text-xs font-bold transition shadow-2xs flex items-center gap-1.5 cursor-pointer shrink-0 disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-indigo-600 ${isMigrating ? 'animate-spin' : ''}`} />
                <span>{isMigrating ? "Biriktirilmoqda..." : "Biriktirishni boshlash"}</span>
              </button>
            </div>

            {migrationResult && (
              <div className="p-2 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-lg font-medium">
                {migrationResult}
              </div>
            )}
          </div>

        </div>

        {/* Modal Footer */}
        <div className="p-4 bg-slate-100 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500 shrink-0">
          <span>MAGISTR CRM Ko'p filialli tizim v2.0</span>
          <span>Barcha filiallar mustaqil va himoyalangan</span>
        </div>

      </div>
    </div>
  );
}
