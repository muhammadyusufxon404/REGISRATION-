import React, { useState, useMemo } from 'react';
import { TargetologLead, TargetologLeadStatus, TARGETOLOG_LEAD_STATUSES, Targetologist, Branch, AuthSession } from '../types';
import { 
  Target, User, Phone, BookOpen, Calendar, CheckCircle2, XCircle, Clock, 
  PhoneCall, PhoneOff, AlertCircle, Plus, Search, Filter, Edit, Trash2, 
  ChevronDown, Check, ArrowRight, Sparkles, Building2, Tag, FileText, X,
  GraduationCap, MessageSquare, ExternalLink, RefreshCw, Layers
} from 'lucide-react';

interface TargetologLeadsViewProps {
  leads: TargetologLead[];
  targetologists: Targetologist[];
  branches: Branch[];
  currentSession: AuthSession;
  onAddLead: (leadData: Omit<TargetologLead, 'id' | 'createdAt' | 'status' | 'date'>) => Promise<boolean>;
  onUpdateLead: (id: string, updatedFields: Partial<TargetologLead>) => Promise<boolean>;
  onDeleteLead?: (id: string) => Promise<boolean>;
  onConvertToStudent: (lead: TargetologLead, branchId: string, adminComment?: string) => Promise<boolean>;
  onAdminSetStatus: (leadId: string, status: TargetologLeadStatus, adminComment?: string) => Promise<boolean>;
}

export default function TargetologLeadsView({
  leads,
  targetologists,
  branches,
  currentSession,
  onAddLead,
  onUpdateLead,
  onDeleteLead,
  onConvertToStudent,
  onAdminSetStatus
}: TargetologLeadsViewProps) {
  const isTargetolog = currentSession.role === 'targetolog';
  const isBranchAdmin = currentSession.role === 'branch';
  const isSuperAdmin = currentSession.role === 'superadmin';
  const isAdmin = isBranchAdmin || isSuperAdmin;

  // Active branch filter: if branch admin, locked to their branch; else default to 'all'
  const [selectedBranchFilter, setSelectedBranchFilter] = useState<string>(() => {
    if (isBranchAdmin && currentSession.branchId) {
      return currentSession.branchId;
    }
    return 'all';
  });

  // State
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<string>('all');
  const [selectedTargetologistFilter, setSelectedTargetologistFilter] = useState<string>('all');
  const [showBranchBreakdown, setShowBranchBreakdown] = useState<boolean>(true);
  
  // Modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingLead, setEditingLead] = useState<TargetologLead | null>(null);
  const [actionLead, setActionLead] = useState<TargetologLead | null>(null); // For Admin action popup
  const [actionAdminComment, setActionAdminComment] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // New Lead Form State
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('+998 ');
  const [newSubject, setNewSubject] = useState('');
  const [newBranchId, setNewBranchId] = useState<string>('');
  const [newComment, setNewComment] = useState('');
  const [formBranchError, setFormBranchError] = useState<string>('');

  // Edit Lead Form State
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editSubject, setEditSubject] = useState('');
  const [editBranchId, setEditBranchId] = useState('');
  const [editComment, setEditComment] = useState('');

  // Helper to get branch name safely
  const getBranchName = (branchId?: string, fallbackName?: string) => {
    if (!branchId) return fallbackName || 'Filial';
    const b = branches.find(item => item.id === branchId);
    return b?.name || fallbackName || branchId;
  };

  // Open Edit Modal
  const handleOpenEdit = (lead: TargetologLead) => {
    setEditingLead(lead);
    setEditName(lead.name);
    setEditPhone(lead.phone);
    setEditSubject(lead.subject);
    setEditBranchId(lead.branchId || branches[0]?.id || '');
    setEditComment(lead.comment || '');
  };

  // Base leads accessible to this user
  const userAccessibleLeads = useMemo(() => {
    let result = [...leads];

    // If Targetolog, only see own leads
    if (isTargetolog && currentSession.targetologistId) {
      result = result.filter(l => 
        l.targetologistId === currentSession.targetologistId || 
        l.targetologistUsername === currentSession.username
      );
    } 
    // If Branch Admin, only see leads of their branch
    else if (isBranchAdmin && currentSession.branchId) {
      result = result.filter(l => (l.branchId || 'guliston1') === currentSession.branchId);
    }

    return result;
  }, [leads, isTargetolog, isBranchAdmin, currentSession]);

  // Per-branch statistics breakdown (for Requirement 7)
  const branchStatsList = useMemo(() => {
    return branches.map(b => {
      const bLeads = userAccessibleLeads.filter(l => (l.branchId || 'guliston1') === b.id);
      const total = bLeads.length;
      const yangi = bLeads.filter(l => l.status === 'Yangi').length;
      const oqishgaQoldi = bLeads.filter(l => l.status === 'O‘qishga qoldi').length;
      const radEtildi = bLeads.filter(l => l.status === 'Rad etdi').length;
      const keyinroq = bLeads.filter(l => l.status === 'Keyinroq keladi').length;
      const kotarmadi = bLeads.filter(l => l.status === 'Ko‘tarmadi').length;
      const conversion = total > 0 ? ((oqishgaQoldi / total) * 100).toFixed(1) : '0.0';

      return {
        branch: b,
        total,
        yangi,
        oqishgaQoldi,
        radEtildi,
        keyinroq,
        kotarmadi,
        conversion
      };
    });
  }, [branches, userAccessibleLeads]);

  // Filtered Leads for main display
  const filteredLeads = useMemo(() => {
    let result = [...userAccessibleLeads];

    // Filial filter (if not locked to branch admin)
    if (!isBranchAdmin && selectedBranchFilter !== 'all') {
      result = result.filter(l => (l.branchId || 'guliston1') === selectedBranchFilter);
    }

    // Targetologist filter (Admin only)
    if (isAdmin && selectedTargetologistFilter !== 'all') {
      result = result.filter(l => l.targetologistId === selectedTargetologistFilter);
    }

    // Status Filter
    if (selectedStatusFilter !== 'all') {
      result = result.filter(l => l.status === selectedStatusFilter);
    }

    // Search Query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter(l => 
        l.name.toLowerCase().includes(q) ||
        l.phone.toLowerCase().includes(q) ||
        l.subject.toLowerCase().includes(q) ||
        (l.branchName && l.branchName.toLowerCase().includes(q)) ||
        (l.targetologistName && l.targetologistName.toLowerCase().includes(q)) ||
        (l.comment && l.comment.toLowerCase().includes(q)) ||
        (l.adminComment && l.adminComment.toLowerCase().includes(q))
      );
    }

    // Sort newest first
    return result.sort((a, b) => {
      const timeA = new Date(a.createdAt || a.date).getTime();
      const timeB = new Date(b.createdAt || b.date).getTime();
      return timeB - timeA;
    });
  }, [userAccessibleLeads, isBranchAdmin, selectedBranchFilter, isAdmin, selectedTargetologistFilter, selectedStatusFilter, searchQuery]);

  // Overall or Branch-specific Lead Counts for Stats Cards
  const stats = useMemo(() => {
    // When a branch is selected, calculate stats for that branch
    const baseList = (!isBranchAdmin && selectedBranchFilter !== 'all')
      ? userAccessibleLeads.filter(l => (l.branchId || 'guliston1') === selectedBranchFilter)
      : userAccessibleLeads;

    const total = baseList.length;
    const yangi = baseList.filter(l => l.status === 'Yangi').length;
    const oqishgaQoldi = baseList.filter(l => l.status === 'O‘qishga qoldi').length;
    const radEtildi = baseList.filter(l => l.status === 'Rad etdi').length;
    const keyinroq = baseList.filter(l => l.status === 'Keyinroq keladi').length;
    const kotarmadi = baseList.filter(l => l.status === 'Ko‘tarmadi').length;
    const conversion = total > 0 ? ((oqishgaQoldi / total) * 100).toFixed(1) : '0.0';

    return { total, yangi, oqishgaQoldi, radEtildi, keyinroq, kotarmadi, conversion };
  }, [userAccessibleLeads, isBranchAdmin, selectedBranchFilter]);

  // Submit New Lead
  const handleCreateLead = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormBranchError('');

    if (!newName.trim() || !newPhone.trim() || !newSubject.trim()) {
      alert("Iltimos, Ism, Telefon raqami va Fanni to'liq kiriting!");
      return;
    }

    // Filial is strictly required (Requirement 3)
    if (!newBranchId) {
      setFormBranchError("Filialni tanlang.");
      alert("Filialni tanlang! Lid filialsiz saqlanmaydi.");
      return;
    }

    const chosenBranch = branches.find(b => b.id === newBranchId);
    const branchName = chosenBranch?.name || newBranchId;

    setIsSubmitting(true);
    try {
      const targetologistId = currentSession.targetologistId || 'targ-admin';
      const targetologistName = currentSession.targetologistName || (isTargetolog ? currentSession.username : 'Admin / Targetolog');

      const success = await onAddLead({
        name: newName.trim(),
        phone: newPhone.trim(),
        subject: newSubject.trim(),
        branchId: newBranchId,
        branchName,
        comment: newComment.trim() || undefined,
        targetologistId,
        targetologistName,
        targetologistUsername: currentSession.username
      });

      if (success) {
        setNewName('');
        setNewPhone('+998 ');
        setNewSubject('');
        setNewBranchId('');
        setNewComment('');
        setFormBranchError('');
        setShowAddModal(false);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // Submit Edit Lead
  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingLead) return;

    if (!editName.trim() || !editPhone.trim() || !editSubject.trim()) {
      alert("Iltimos, Ism, Telefon raqami va Fanni to'ldiring!");
      return;
    }

    if (!editBranchId) {
      alert("Filialni tanlang!");
      return;
    }

    const chosenBranch = branches.find(b => b.id === editBranchId);
    const branchName = chosenBranch?.name || editBranchId;

    setIsSubmitting(true);
    try {
      const success = await onUpdateLead(editingLead.id, {
        name: editName.trim(),
        phone: editPhone.trim(),
        subject: editSubject.trim(),
        branchId: editBranchId,
        branchName,
        comment: editComment.trim()
      });
      if (success) {
        setEditingLead(null);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // Admin Quick Action Handler
  const handleAdminAction = async (status: TargetologLeadStatus) => {
    if (!actionLead) return;
    setIsSubmitting(true);
    try {
      if (status === 'O‘qishga qoldi') {
        // Requirement 8 & 9: Lid aynan Targetolog tanlagan filialning asosiy bazasiga o'tkazilsin!
        const targetBranchId = actionLead.branchId || branches[0]?.id || 'guliston1';
        await onConvertToStudent(actionLead, targetBranchId, actionAdminComment.trim() || undefined);
      } else {
        await onAdminSetStatus(actionLead.id, status, actionAdminComment.trim() || undefined);
      }
      setActionLead(null);
      setActionAdminComment('');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Status Badge Helper
  const getStatusBadge = (status: TargetologLeadStatus) => {
    switch (status) {
      case 'Yangi':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-200">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse"></span>
            Yangi
          </span>
        );
      case 'O‘qishga qoldi':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            O‘qishga qoldi
          </span>
        );
      case 'Rad etdi':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-800 border border-rose-200">
            <XCircle className="w-3.5 h-3.5 text-rose-600" />
            Rad etdi
          </span>
        );
      case 'Keyinroq keladi':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-700 border border-slate-300">
            <Clock className="w-3.5 h-3.5 text-slate-500" />
            Keyinroq keladi
          </span>
        );
      case 'Ko‘tarmadi':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-orange-100 text-orange-800 border border-orange-200">
            <PhoneOff className="w-3.5 h-3.5 text-orange-600" />
            Ko‘tarmadi
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-700">
            {status}
          </span>
        );
    }
  };

  const currentSelectedBranchObj = branches.find(b => b.id === selectedBranchFilter);

  return (
    <div className="space-y-6">
      {/* Top Banner / Metrics */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-lg bg-indigo-100 text-indigo-800 font-extrabold text-[11px] tracking-wider uppercase font-mono">
                Instagram Lead-Flow
              </span>
              <span className="text-xs text-slate-400">•</span>
              <span className="text-xs text-slate-500 font-medium">
                {isTargetolog ? `Targetolog: ${currentSession.targetologistName || currentSession.username}` : (
                  isBranchAdmin 
                    ? `Filial Admini: ${currentSession.branchName || currentSession.username}`
                    : "Super Admin paneli"
                )}
              </span>

              {/* Branch indicator */}
              {isBranchAdmin && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-blue-100 text-blue-800 font-bold text-xs border border-blue-200">
                  <Building2 className="w-3.5 h-3.5" />
                  {currentSession.branchName || 'Filial'}
                </span>
              )}
            </div>

            <h2 className="text-xl font-black text-slate-900 mt-1 flex items-center gap-2">
              <Target className="w-6 h-6 text-indigo-600" />
              Targetolog Lidlari
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {isTargetolog
                ? "Instagram reklamalaridan kelgan yangi lidlarni filial tanlab kiritish va monitoring qilish"
                : "Instagram reklamalari orqali kelgan barcha lidlar, qo'ng'iroq qilish va natijalarni belgilash"}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setFormBranchError('');
                setShowAddModal(true);
              }}
              className="py-2.5 px-4 bg-indigo-600 hover:bg-indigo-700 active:scale-95 text-white font-extrabold text-xs rounded-xl transition shadow-md shadow-indigo-600/20 flex items-center gap-2 cursor-pointer"
              id="btn-add-targetolog-lead"
            >
              <Plus className="w-4 h-4" />
              <span>+ Yangi lid qo‘shish</span>
            </button>
          </div>
        </div>

        {/* Selected Branch Header if filtered */}
        {selectedBranchFilter !== 'all' && (
          <div className="pt-3 pb-1 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Building2 className="w-4 h-4 text-indigo-600" />
              <span className="text-xs font-bold text-slate-700">
                Filial ko'rinishi: <span className="text-indigo-600 font-extrabold">{currentSelectedBranchObj?.name || selectedBranchFilter}</span>
              </span>
            </div>
            {!isBranchAdmin && (
              <button
                onClick={() => setSelectedBranchFilter('all')}
                className="text-xs text-indigo-600 hover:text-indigo-800 font-bold underline cursor-pointer"
              >
                Barcha filiallarni ko'rsatish
              </button>
            )}
          </div>
        )}

        {/* 5 Stat Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 pt-3">
          <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3.5">
            <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Jami lidlar</p>
            <p className="text-2xl font-black text-slate-900 mt-1">{stats.total}</p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              {selectedBranchFilter !== 'all' ? (currentSelectedBranchObj?.name || 'Filial') : 'Barcha filiallar'}
            </p>
          </div>

          <div className="bg-amber-50/80 border border-amber-200/80 rounded-xl p-3.5">
            <p className="text-[11px] font-bold text-amber-700 uppercase tracking-wider flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-amber-500"></span>
              Yangi (Kutilmoqda)
            </p>
            <p className="text-2xl font-black text-amber-900 mt-1">{stats.yangi}</p>
            <p className="text-[11px] text-amber-700 mt-0.5">Qo'ng'iroq kutilayotgan</p>
          </div>

          <div className="bg-emerald-50/80 border border-emerald-200/80 rounded-xl p-3.5">
            <p className="text-[11px] font-bold text-emerald-700 uppercase tracking-wider flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              O‘qishga qoldi
            </p>
            <p className="text-2xl font-black text-emerald-900 mt-1">{stats.oqishgaQoldi}</p>
            <p className="text-[11px] text-emerald-700 mt-0.5">Konversiya: {stats.conversion}%</p>
          </div>

          <div className="bg-rose-50/80 border border-rose-200/80 rounded-xl p-3.5">
            <p className="text-[11px] font-bold text-rose-700 uppercase tracking-wider flex items-center gap-1">
              <XCircle className="w-3.5 h-3.5 text-rose-600" />
              Rad etdi
            </p>
            <p className="text-2xl font-black text-rose-900 mt-1">{stats.radEtildi}</p>
            <p className="text-[11px] text-rose-700 mt-0.5">Kelmadi yoki mos tushmadi</p>
          </div>

          <div className="bg-indigo-50/80 border border-indigo-200/80 rounded-xl p-3.5 col-span-2 lg:col-span-1">
            <p className="text-[11px] font-bold text-indigo-700 uppercase tracking-wider flex items-center gap-1">
              <PhoneCall className="w-3.5 h-3.5 text-indigo-600" />
              Keyinroq / Ko‘tarmadi
            </p>
            <p className="text-2xl font-black text-indigo-900 mt-1">{stats.keyinroq + stats.kotarmadi}</p>
            <p className="text-[11px] text-indigo-700 mt-0.5">{stats.keyinroq} keyinroq, {stats.kotarmadi} ko'tarmadi</p>
          </div>
        </div>
      </div>

      {/* SECTION 7: FILIAL BO'YICHA ALOHIDA KO'RINISH & STATISTIKA (Cards breakdown) */}
      {!isBranchAdmin && branches.length > 1 && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Building2 className="w-4 h-4 text-indigo-600" />
              <h3 className="text-xs font-black text-slate-800 uppercase tracking-wider">
                Filiallar bo‘yicha alohida statistika va lid bazalari
              </h3>
            </div>
            <button
              onClick={() => setShowBranchBreakdown(!showBranchBreakdown)}
              className="text-xs font-bold text-indigo-600 hover:text-indigo-800 cursor-pointer flex items-center gap-1"
            >
              <span>{showBranchBreakdown ? "Yashirish" : "Ko'rsatish"}</span>
            </button>
          </div>

          {showBranchBreakdown && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 pt-1">
              {branchStatsList.map((item) => {
                const isSelected = selectedBranchFilter === item.branch.id;
                return (
                  <div
                    key={item.branch.id}
                    onClick={() => {
                      if (isSelected) {
                        setSelectedBranchFilter('all');
                      } else {
                        setSelectedBranchFilter(item.branch.id);
                      }
                    }}
                    className={`p-4 rounded-xl border transition cursor-pointer text-left ${
                      isSelected 
                        ? 'bg-indigo-50/70 border-indigo-400 ring-2 ring-indigo-500/20 shadow-xs' 
                        : 'bg-slate-50/60 hover:bg-slate-100/70 border-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between pb-2 border-b border-slate-200/60">
                      <div className="flex items-center gap-2">
                        <Building2 className={`w-4 h-4 ${isSelected ? 'text-indigo-600' : 'text-slate-500'}`} />
                        <span className="font-extrabold text-sm text-slate-900">{item.branch.name}</span>
                      </div>
                      <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-slate-200/70 text-slate-700">
                        Jami: {item.total}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 mt-3 text-center">
                      <div className="bg-amber-100/60 rounded-lg p-1.5">
                        <p className="text-[10px] font-bold text-amber-800">Yangi</p>
                        <p className="text-base font-extrabold text-amber-900">{item.yangi}</p>
                      </div>
                      <div className="bg-emerald-100/60 rounded-lg p-1.5">
                        <p className="text-[10px] font-bold text-emerald-800">O‘qishga qoldi</p>
                        <p className="text-base font-extrabold text-emerald-900">{item.oqishgaQoldi}</p>
                      </div>
                      <div className="bg-rose-100/60 rounded-lg p-1.5">
                        <p className="text-[10px] font-bold text-rose-800">Rad etdi</p>
                        <p className="text-base font-extrabold text-rose-900">{item.radEtildi}</p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between mt-2 pt-2 text-[11px] text-slate-500 border-t border-slate-200/40">
                      <span>Keyinroq / Ko‘tarmadi: <strong className="text-slate-700">{item.keyinroq + item.kotarmadi}</strong></span>
                      <span className="font-bold text-indigo-600">
                        {isSelected ? "✓ Tanlangan filial" : "Filialni filtrlash →"}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Search and Filters Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-4 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Ism, telefon raqami, fan, filial yoki izoh bo'yicha qidirish..."
            className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 focus:border-indigo-600 focus:bg-white rounded-xl text-xs font-semibold text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 transition"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0 flex-wrap">
          {/* Filial filter (Super Admin & Targetologist) */}
          {!isBranchAdmin && (
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="text-xs font-bold text-slate-500 flex items-center gap-1">
                <Building2 className="w-3.5 h-3.5 text-indigo-600" />
                Filial:
              </span>
              <select
                value={selectedBranchFilter}
                onChange={(e) => setSelectedBranchFilter(e.target.value)}
                className="bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700 rounded-xl px-2.5 py-2 focus:outline-hidden focus:border-indigo-600"
              >
                <option value="all">🌐 Barcha filiallar ({userAccessibleLeads.length})</option>
                {branches.map(b => {
                  const count = userAccessibleLeads.filter(l => (l.branchId || 'guliston1') === b.id).length;
                  return (
                    <option key={b.id} value={b.id}>
                      {b.name} ({count})
                    </option>
                  );
                })}
              </select>
            </div>
          )}

          {/* Targetologist filter (Admin only) */}
          {isAdmin && targetologists.length > 0 && (
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="text-xs font-bold text-slate-500 flex items-center gap-1">
                <User className="w-3.5 h-3.5" />
                Targetolog:
              </span>
              <select
                value={selectedTargetologistFilter}
                onChange={(e) => setSelectedTargetologistFilter(e.target.value)}
                className="bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700 rounded-xl px-2.5 py-2 focus:outline-hidden focus:border-indigo-600"
              >
                <option value="all">Barchasi ({userAccessibleLeads.length})</option>
                {targetologists.map(t => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Status filter */}
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="text-xs font-bold text-slate-500 flex items-center gap-1">
              <Filter className="w-3.5 h-3.5" />
              Status:
            </span>
            <select
              value={selectedStatusFilter}
              onChange={(e) => setSelectedStatusFilter(e.target.value)}
              className="bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700 rounded-xl px-2.5 py-2 focus:outline-hidden focus:border-indigo-600"
            >
              <option value="all">Barchasi ({filteredLeads.length})</option>
              {TARGETOLOG_LEAD_STATUSES.map(st => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Main Table - Exact columns specified in Requirement 6:
          Targetolog: № | Ism | Telefon | Fan | Filial | Sana | Status | Izoh | Harakat
          Admin:      № | Ism | Telefon | Fan | Filial | Targetolog | Sana | Status | Izoh | Harakat
      */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-extrabold uppercase tracking-wider text-[11px]">
                <th className="py-3 px-3 w-12 text-center">№</th>
                <th className="py-3 px-4">Ism</th>
                <th className="py-3 px-4">Telefon raqam</th>
                <th className="py-3 px-4">Fan</th>
                <th className="py-3 px-4">Filial</th>
                {isAdmin && <th className="py-3 px-4">Targetolog</th>}
                <th className="py-3 px-4">Sana</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 min-w-[160px]">Izoh</th>
                <th className="py-3 px-4 text-center">Harakat</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {filteredLeads.length === 0 ? (
                <tr>
                  <td colSpan={isAdmin ? 10 : 9} className="py-12 text-center text-slate-400">
                    <Target className="w-10 h-10 mx-auto text-slate-300 mb-2 opacity-60" />
                    <p className="font-bold text-sm text-slate-600">Hech qanday lid topilmadi</p>
                    <p className="text-xs text-slate-400 mt-1">
                      {searchQuery || selectedStatusFilter !== 'all' || selectedBranchFilter !== 'all'
                        ? "Qidiruv yoki filtr parametrlarini o'zgartiring" 
                        : "Birinchi lidni kiritish uchun \"+ Yangi lid qo'shish\" tugmasini bosing"}
                    </p>
                  </td>
                </tr>
              ) : (
                filteredLeads.map((lead, index) => {
                  const cleanTel = lead.phone.replace(/[^0-9+]/g, '');
                  const isConverted = lead.status === 'O‘qishga qoldi';
                  const branchDisplayName = getBranchName(lead.branchId, lead.branchName);

                  return (
                    <tr 
                      key={lead.id} 
                      className={`hover:bg-slate-50/80 transition-colors ${isConverted ? 'bg-emerald-50/20' : ''}`}
                    >
                      {/* № */}
                      <td className="py-3.5 px-3 text-center font-mono font-bold text-slate-400">
                        {index + 1}
                      </td>

                      {/* Ism */}
                      <td className="py-3.5 px-4 font-bold text-slate-900">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold text-xs shrink-0">
                            {lead.name.charAt(0).toUpperCase()}
                          </div>
                          <span className="truncate max-w-[180px]">{lead.name}</span>
                        </div>
                      </td>

                      {/* Telefon raqam (Clickable for tel:+998) */}
                      <td className="py-3.5 px-4">
                        <a
                          href={`tel:${cleanTel}`}
                          className="inline-flex items-center gap-1.5 font-mono font-bold text-blue-600 hover:text-blue-800 hover:underline bg-blue-50/60 hover:bg-blue-100/60 px-2 py-1 rounded-md transition"
                          title="Telefon qilish"
                        >
                          <Phone className="w-3.5 h-3.5 text-blue-500" />
                          <span>{lead.phone}</span>
                        </a>
                      </td>

                      {/* Fan */}
                      <td className="py-3.5 px-4 font-bold text-slate-800">
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-slate-100 text-slate-800 border border-slate-200 text-xs">
                          <BookOpen className="w-3 h-3 text-slate-500" />
                          {lead.subject}
                        </span>
                      </td>

                      {/* Filial (Requirement 6 - both Targetolog and Admin) */}
                      <td className="py-3.5 px-4">
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200 font-bold text-xs whitespace-nowrap">
                          <Building2 className="w-3 h-3 text-indigo-500" />
                          {branchDisplayName}
                        </span>
                      </td>

                      {/* Targetolog (Admin only) */}
                      {isAdmin && (
                        <td className="py-3.5 px-4 text-xs font-semibold text-slate-600">
                          <div className="flex items-center gap-1">
                            <span className="w-2 h-2 rounded-full bg-indigo-500 shrink-0"></span>
                            <span className="truncate max-w-[130px]">{lead.targetologistName || 'Targetolog'}</span>
                          </div>
                        </td>
                      )}

                      {/* Sana */}
                      <td className="py-3.5 px-4 text-xs font-mono text-slate-500 whitespace-nowrap">
                        {lead.date || lead.createdAt?.split('T')[0]}
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-4">
                        {getStatusBadge(lead.status)}
                      </td>

                      {/* Izoh */}
                      <td className="py-3.5 px-4 text-xs text-slate-600">
                        {lead.comment ? (
                          <span className="line-clamp-2 max-w-[220px]" title={lead.comment}>
                            {lead.comment}
                          </span>
                        ) : (
                          <span className="text-slate-300 italic">—</span>
                        )}
                        {lead.adminComment && (
                          <div className="mt-1 text-[11px] text-indigo-700 bg-indigo-50/70 p-1 rounded font-medium">
                            <span className="font-bold">Admin:</span> {lead.adminComment}
                          </div>
                        )}
                      </td>

                      {/* Harakat */}
                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        <div className="flex items-center justify-center gap-1.5">
                          {/* Admin: Qo'ng'iroq / Natija belgilash */}
                          {isAdmin && (
                            <button
                              onClick={() => {
                                setActionLead(lead);
                                setActionAdminComment(lead.adminComment || '');
                              }}
                              className="py-1.5 px-2.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-extrabold text-xs rounded-lg transition border border-indigo-200 flex items-center gap-1 cursor-pointer"
                              title="Natijani belgilash"
                            >
                              <PhoneCall className="w-3.5 h-3.5 text-indigo-600" />
                              <span>Natija</span>
                            </button>
                          )}

                          {/* Targetolog or Admin: Tahrirlash */}
                          <button
                            onClick={() => handleOpenEdit(lead)}
                            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition cursor-pointer"
                            title="Tahrirlash"
                          >
                            <Edit className="w-4 h-4" />
                          </button>

                          {/* Admin delete option */}
                          {isAdmin && onDeleteLead && (
                            <button
                              onClick={() => {
                                if (window.confirm(`"${lead.name}" lidini o'chirmoqchimisiz?`)) {
                                  onDeleteLead(lead.id);
                                }
                              }}
                              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                              title="O'chirish"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL 1: YANGI LID QO'SHISH (Filial tanlash MAJBURIY) */}
      {showAddModal && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-fade-in">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-md w-full overflow-hidden animate-slide-up">
            <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white p-5 relative">
              <button
                onClick={() => setShowAddModal(false)}
                className="absolute top-4 right-4 text-slate-400 hover:text-white p-1 rounded-full hover:bg-slate-800 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-indigo-500/20 text-indigo-400 border border-indigo-400/30 flex items-center justify-center">
                  <Target className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-white">Yangi Instagram Lidi</h3>
                  <p className="text-xs text-slate-300">Targetolog lidlari bazasiga kiritish</p>
                </div>
              </div>
            </div>

            <form onSubmit={handleCreateLead} className="p-5 space-y-4">
              <div className="p-3 bg-amber-50 border border-amber-200 text-amber-800 rounded-xl text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  Kiritilgan lid faqat tanlangan filial bazasida saqlanadi. Admin <strong>"O‘qishga qoldi"</strong> qilgandan so'ng o'sha filial asosiy CRM bazasiga tushadi.
                </span>
              </div>

              {/* Ism (majburiy) */}
              <div className="space-y-1">
                <label className="text-xs font-extrabold text-slate-700 uppercase tracking-wider flex items-center gap-1">
                  <User className="w-3.5 h-3.5 text-indigo-600" />
                  Ism-familiya <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Masalan: Dilshod Rahimov"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 focus:border-indigo-600 focus:bg-white rounded-xl text-sm font-semibold text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
                  autoFocus
                />
              </div>

              {/* Telefon raqam (majburiy) */}
              <div className="space-y-1">
                <label className="text-xs font-extrabold text-slate-700 uppercase tracking-wider flex items-center gap-1">
                  <Phone className="w-3.5 h-3.5 text-indigo-600" />
                  Telefon raqam <span className="text-rose-500">*</span>
                </label>
                <input
                  type="tel"
                  required
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  placeholder="+998 90 123 45 67"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 focus:border-indigo-600 focus:bg-white rounded-xl text-sm font-semibold text-slate-900 font-mono focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              {/* Fan (majburiy) */}
              <div className="space-y-1">
                <label className="text-xs font-extrabold text-slate-700 uppercase tracking-wider flex items-center gap-1">
                  <BookOpen className="w-3.5 h-3.5 text-indigo-600" />
                  Qiziqqan fani <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={newSubject}
                  onChange={(e) => setNewSubject(e.target.value)}
                  placeholder="Masalan: Matematika, Ingliz tili, Ona tili..."
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 focus:border-indigo-600 focus:bg-white rounded-xl text-sm font-semibold text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              {/* Filial (MAJBURIY - Requirements 1, 2, 3) */}
              <div className="space-y-1">
                <label className="text-xs font-extrabold text-slate-700 uppercase tracking-wider flex items-center justify-between">
                  <span className="flex items-center gap-1">
                    <Building2 className="w-3.5 h-3.5 text-indigo-600" />
                    Filial <span className="text-rose-500">*</span>
                  </span>
                  <span className="text-[10px] text-slate-400 font-normal">Qaysi filial uchun lid?</span>
                </label>
                <select
                  required
                  value={newBranchId}
                  onChange={(e) => {
                    setNewBranchId(e.target.value);
                    if (e.target.value) setFormBranchError('');
                  }}
                  className={`w-full px-3.5 py-2.5 bg-slate-50 border rounded-xl text-sm font-semibold text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 ${
                    formBranchError ? 'border-rose-500 bg-rose-50/40' : 'border-slate-200 focus:border-indigo-600'
                  }`}
                >
                  <option value="">-- Filialni tanlang --</option>
                  {branches.map(b => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
                {formBranchError && (
                  <p className="text-xs font-bold text-rose-600 mt-1 flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5" />
                    {formBranchError}
                  </p>
                )}
              </div>

              {/* Izoh (ixtiyoriy) */}
              <div className="space-y-1">
                <label className="text-xs font-extrabold text-slate-700 uppercase tracking-wider flex items-center gap-1">
                  <FileText className="w-3.5 h-3.5 text-indigo-600" />
                  Izoh (ixtiyoriy)
                </label>
                <textarea
                  rows={2}
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  placeholder="Instagram reklama posti, so'ragan guruhi yoki vaqti..."
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 focus:border-indigo-600 focus:bg-white rounded-xl text-xs font-medium text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 resize-none"
                />
              </div>

              <div className="pt-2 flex gap-3">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="flex-1 py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition cursor-pointer"
                >
                  Bekor qilish
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex-1 py-2.5 px-4 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-extrabold text-xs rounded-xl transition shadow-md shadow-indigo-600/20 flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>Saqlash</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: TAHRIRLASH (Filialni o'zgartirish bilan) */}
      {editingLead && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-fade-in">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-md w-full overflow-hidden animate-slide-up">
            <div className="bg-slate-900 text-white p-5 relative flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-white">Lid ma'lumotlarini tahrirlash</h3>
                <p className="text-xs text-slate-300">Ism, telefon, fan, filial yoki izohni yangilash</p>
              </div>
              <button
                onClick={() => setEditingLead(null)}
                className="text-slate-400 hover:text-white p-1 rounded-full hover:bg-slate-800 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="p-5 space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-extrabold text-slate-700 uppercase tracking-wider">
                  Ism-familiya
                </label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 focus:border-indigo-600 focus:bg-white rounded-xl text-sm font-semibold text-slate-900"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-extrabold text-slate-700 uppercase tracking-wider">
                  Telefon raqam
                </label>
                <input
                  type="tel"
                  required
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 focus:border-indigo-600 focus:bg-white rounded-xl text-sm font-semibold text-slate-900 font-mono"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-extrabold text-slate-700 uppercase tracking-wider">
                  Fan
                </label>
                <input
                  type="text"
                  required
                  value={editSubject}
                  onChange={(e) => setEditSubject(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 focus:border-indigo-600 focus:bg-white rounded-xl text-sm font-semibold text-slate-900"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-extrabold text-slate-700 uppercase tracking-wider flex items-center gap-1">
                  <Building2 className="w-3.5 h-3.5 text-indigo-600" />
                  Filial
                </label>
                <select
                  required
                  value={editBranchId}
                  onChange={(e) => setEditBranchId(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 focus:border-indigo-600 focus:bg-white rounded-xl text-sm font-semibold text-slate-900"
                >
                  {branches.map(b => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-extrabold text-slate-700 uppercase tracking-wider">
                  Izoh
                </label>
                <textarea
                  rows={2}
                  value={editComment}
                  onChange={(e) => setEditComment(e.target.value)}
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 focus:border-indigo-600 focus:bg-white rounded-xl text-xs font-medium text-slate-900 resize-none"
                />
              </div>

              <div className="pt-2 flex gap-3">
                <button
                  type="button"
                  onClick={() => setEditingLead(null)}
                  className="flex-1 py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition cursor-pointer"
                >
                  Bekor qilish
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex-1 py-2.5 px-4 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-extrabold text-xs rounded-xl transition shadow-md shadow-indigo-600/20 flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>O'zgarishlarni saqlash</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: ADMIN QO'NG'IROQ & NATIJA BELGILASH */}
      {actionLead && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-fade-in">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-lg w-full overflow-hidden animate-slide-up">
            <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white p-5 relative">
              <button
                onClick={() => setActionLead(null)}
                className="absolute top-4 right-4 text-slate-400 hover:text-white p-1 rounded-full hover:bg-slate-800 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
              <div className="flex items-center gap-2">
                <div className="w-10 h-10 rounded-2xl bg-indigo-500/20 text-indigo-400 border border-indigo-400/30 flex items-center justify-center">
                  <PhoneCall className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-white">Lid bilan bog‘lanish va Natija</h3>
                  <p className="text-xs text-slate-300">Admin suhbat natijasini belgilaydi</p>
                </div>
              </div>
            </div>

            <div className="p-5 space-y-4">
              {/* Lid Summary Card with Branch clearly shown */}
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-500">Mijoz:</span>
                  <span className="text-sm font-extrabold text-slate-900">{actionLead.name}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-500">Telefon:</span>
                  <a
                    href={`tel:${actionLead.phone.replace(/[^0-9+]/g, '')}`}
                    className="inline-flex items-center gap-1.5 text-xs font-bold font-mono text-blue-600 bg-blue-100/80 px-2.5 py-1 rounded-lg hover:underline"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    {actionLead.phone} (Qo'ng'iroq qilish)
                  </a>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-500">Fan:</span>
                  <span className="text-xs font-bold text-slate-800 bg-white border border-slate-200 px-2 py-0.5 rounded">
                    {actionLead.subject}
                  </span>
                </div>
                {/* Filial (Requirements 8 & 9) */}
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-500">Filial:</span>
                  <span className="inline-flex items-center gap-1 text-xs font-extrabold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 rounded-md">
                    <Building2 className="w-3.5 h-3.5 text-indigo-600" />
                    {getBranchName(actionLead.branchId, actionLead.branchName)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-500">Targetolog:</span>
                  <span className="text-xs font-bold text-indigo-700">{actionLead.targetologistName || 'Targetolog'}</span>
                </div>
                {actionLead.comment && (
                  <div className="pt-2 border-t border-slate-200 text-xs text-slate-600">
                    <span className="font-bold">Targetolog izohi:</span> {actionLead.comment}
                  </div>
                )}
              </div>

              {/* Admin Comment */}
              <div className="space-y-1">
                <label className="text-xs font-extrabold text-slate-700 uppercase tracking-wider flex items-center gap-1">
                  <MessageSquare className="w-3.5 h-3.5 text-indigo-600" />
                  Suhbat natijasi / Admin izohi
                </label>
                <input
                  type="text"
                  value={actionAdminComment}
                  onChange={(e) => setActionAdminComment(e.target.value)}
                  placeholder="Masalan: Bugun soat 17:00 da darsga kelishga kelishildi..."
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:outline-hidden focus:border-indigo-600"
                />
              </div>

              {/* 4 Action Status Buttons */}
              <div className="space-y-2 pt-2">
                <p className="text-xs font-extrabold text-slate-700 uppercase tracking-wider">
                  Natijani tanlang:
                </p>

                {/* 1. O‘qishga qoldi (Transfers to main CRM database of the EXACT branch!) */}
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => handleAdminAction('O‘qishga qoldi')}
                  className="w-full py-3 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs rounded-xl transition shadow-md shadow-emerald-600/20 flex items-center justify-between cursor-pointer"
                >
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-5 h-5 text-emerald-200 shrink-0" />
                    <div className="text-left">
                      <p className="font-extrabold text-sm">1. O‘qishga qoldi</p>
                      <p className="text-[10px] text-emerald-100 font-medium">
                        "{getBranchName(actionLead.branchId, actionLead.branchName)}" asosiy CRM lidlar bazasiga o'tkazish
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-emerald-200 shrink-0" />
                </button>

                <div className="grid grid-cols-3 gap-2 pt-1">
                  {/* 2. Rad etdi */}
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => handleAdminAction('Rad etdi')}
                    className="py-2.5 px-3 bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 font-extrabold text-xs rounded-xl transition flex flex-col items-center justify-center gap-1 cursor-pointer"
                  >
                    <XCircle className="w-4 h-4 text-rose-500" />
                    <span>2. Rad etdi</span>
                  </button>

                  {/* 3. Keyinroq keladi */}
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => handleAdminAction('Keyinroq keladi')}
                    className="py-2.5 px-3 bg-slate-50 hover:bg-slate-100 border border-slate-300 text-slate-700 font-extrabold text-xs rounded-xl transition flex flex-col items-center justify-center gap-1 cursor-pointer"
                  >
                    <Clock className="w-4 h-4 text-slate-500" />
                    <span>3. Keyinroq</span>
                  </button>

                  {/* 4. Ko‘tarmadi */}
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => handleAdminAction('Ko‘tarmadi')}
                    className="py-2.5 px-3 bg-orange-50 hover:bg-orange-100 border border-orange-200 text-orange-800 font-extrabold text-xs rounded-xl transition flex flex-col items-center justify-center gap-1 cursor-pointer"
                  >
                    <PhoneOff className="w-4 h-4 text-orange-600" />
                    <span>4. Ko‘tarmadi</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
