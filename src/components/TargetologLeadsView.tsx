import React, { useState, useMemo } from 'react';
import { TargetologLead, TargetologLeadStatus, TARGETOLOG_LEAD_STATUSES, Targetologist, Branch, AuthSession, RegistrationLink } from '../types';
import { 
  Target, User, Phone, BookOpen, Calendar, CheckCircle2, XCircle, Clock, 
  PhoneCall, PhoneOff, AlertCircle, Plus, Search, Filter, Edit, Trash2, 
  ChevronDown, Check, ArrowRight, Sparkles, Building2, Tag, FileText, X,
  GraduationCap, MessageSquare, ExternalLink, RefreshCw, Layers, Link as LinkIcon
} from 'lucide-react';
import ModalOverlay from './ModalOverlay';
import ConfirmModal from './ConfirmModal';
import PortalSelect, { SelectOption } from './PortalSelect';

interface TargetologLeadsViewProps {
  leads: TargetologLead[];
  targetologists: Targetologist[];
  branches: Branch[];
  currentSession: AuthSession;
  registrationLinks?: RegistrationLink[];
  onNavigateToLinks?: () => void;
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
  registrationLinks = [],
  onNavigateToLinks,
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
  const [selectedLinkFilter, setSelectedLinkFilter] = useState<string>('all');
  const [showBranchBreakdown, setShowBranchBreakdown] = useState<boolean>(true);
  
  // Modals & Overlays (Portal & Layering)
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingLead, setEditingLead] = useState<TargetologLead | null>(null);
  const [actionLead, setActionLead] = useState<TargetologLead | null>(null); // For Admin action popup
  const [leadToDelete, setLeadToDelete] = useState<TargetologLead | null>(null);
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
  const [editStatus, setEditStatus] = useState<TargetologLeadStatus>('Yangi');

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
    setEditStatus(lead.status || 'Yangi');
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

  // Per-branch statistics breakdown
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

    // Link/Campaign Filter
    if (selectedLinkFilter !== 'all') {
      if (selectedLinkFilter === 'direct') {
        result = result.filter(l => !l.linkId && !l.linkSlug);
      } else {
        result = result.filter(l => l.linkId === selectedLinkFilter || l.linkSlug === selectedLinkFilter);
      }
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
  }, [userAccessibleLeads, isBranchAdmin, selectedBranchFilter, isAdmin, selectedTargetologistFilter, selectedStatusFilter, selectedLinkFilter, searchQuery]);

  // Overall or Branch-specific Lead Counts for Stats Cards
  const stats = useMemo(() => {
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

    // Filial is strictly required
    if (!newBranchId) {
      setFormBranchError("Filialni tanlang.");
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
        comment: editComment.trim(),
        status: editStatus
      });
      if (success) {
        setEditingLead(null);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // Quick Action / Status Handler (Admin & Targetolog)
  const handleAdminAction = async (status: TargetologLeadStatus) => {
    if (!actionLead) return;
    if (status === 'O‘qishga qoldi' && !isAdmin) {
      alert("«O‘qishga qoldi» tasdiqlashini faqat filial yoki super admin amalga oshirishi mumkin!");
      return;
    }
    setIsSubmitting(true);
    try {
      if (status === 'O‘qishga qoldi') {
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

  // PortalSelect Options
  const branchFilterOptions = useMemo(() => {
    const list = [{ value: 'all', label: `🌐 Barcha filiallar (${userAccessibleLeads.length})` }];
    branches.forEach(b => {
      const count = userAccessibleLeads.filter(l => (l.branchId || 'guliston1') === b.id).length;
      list.push({ value: b.id, label: `🏢 ${b.name} (${count})` });
    });
    return list;
  }, [branches, userAccessibleLeads]);

  const targetologistFilterOptions = useMemo(() => {
    const list = [{ value: 'all', label: `Barcha targetologlar (${userAccessibleLeads.length})` }];
    targetologists.forEach(t => {
      list.push({ value: t.id, label: t.name });
    });
    return list;
  }, [targetologists, userAccessibleLeads]);

  const linkFilterOptions = useMemo(() => {
    const list = [
      { value: 'all', label: 'Barcha manbalar' },
      { value: 'direct', label: 'Qo‘lda kiritilgan' }
    ];
    registrationLinks.forEach(l => {
      list.push({ value: l.id, label: `🔗 ${l.title}` });
    });
    return list;
  }, [registrationLinks]);

  const statusFilterOptions = useMemo(() => {
    const list: SelectOption[] = [{ value: 'all', label: `Barcha statuslar (${userAccessibleLeads.length})` }];
    TARGETOLOG_LEAD_STATUSES.forEach(st => {
      const count = userAccessibleLeads.filter(l => l.status === st).length;
      list.push({ value: st, label: st, badge: count });
    });
    return list;
  }, [userAccessibleLeads]);

  const formBranchOptions = useMemo(() => {
    return branches.map(b => ({
      value: b.id,
      label: b.name,
      icon: <Building2 className="w-3.5 h-3.5 text-indigo-600" />
    }));
  }, [branches]);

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
            </div>
            <h1 className="text-xl md:text-2xl font-black text-slate-900 tracking-tight mt-1">
              Targetolog Lidlar Bazasi
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Filiallar bo‘yicha ajratilgan alohida lidlar oqimi. Admin <strong>"O‘qishga qoldi"</strong> qilganda lid aynan tanlangan filialning asosiy CRM bazasiga tushadi.
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            {onNavigateToLinks && (
              <button
                onClick={onNavigateToLinks}
                className="px-3.5 py-2.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-extrabold text-xs rounded-xl border border-indigo-200 transition flex items-center gap-2 cursor-pointer shadow-2xs"
                title="Ro‘yxatdan o‘tish linklari bo'limiga o'tish"
              >
                <LinkIcon className="w-4 h-4 text-indigo-600" />
                <span>Ro‘yxatdan o‘tish linklari ({registrationLinks.length})</span>
              </button>
            )}

            <button
              onClick={() => {
                setNewName('');
                setNewPhone('+998 ');
                setNewSubject('');
                setNewBranchId(isBranchAdmin ? (currentSession.branchId || '') : '');
                setNewComment('');
                setFormBranchError('');
                setShowAddModal(true);
              }}
              className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs md:text-sm rounded-xl shadow-md shadow-indigo-600/20 flex items-center gap-2 transition transform active:scale-95 cursor-pointer"
              id="btn-add-targetolog-lead"
            >
              <Plus className="w-4 h-4 stroke-[3]" />
              <span>+ Yangi lid qo'shish</span>
            </button>
          </div>
        </div>

        {/* Selected Branch Indicator (If filtered to a specific branch) */}
        {!isBranchAdmin && selectedBranchFilter !== 'all' && (
          <div className="mt-4 p-3 bg-indigo-50/70 border border-indigo-200 rounded-xl flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs text-indigo-900">
              <Building2 className="w-4 h-4 text-indigo-600" />
              <span>
                Hozirda <strong>"{currentSelectedBranchObj?.name || selectedBranchFilter}"</strong> filiali lidlar bazasini ko'ryapsiz.
              </span>
            </div>
            <button
              onClick={() => setSelectedBranchFilter('all')}
              className="text-xs font-bold text-indigo-600 hover:text-indigo-800 underline cursor-pointer"
            >
              Barcha filiallarni ko'rsatish
            </button>
          </div>
        )}

        {/* 6 Metric Analytical Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mt-4">
          {/* 1. Jami Lidlar */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
            <div className="flex items-center justify-between text-slate-500 text-xs">
              <span>Jami Lidlar</span>
              <Target className="w-4 h-4 text-indigo-600" />
            </div>
            <div className="text-xl font-black text-slate-900 mt-1">{stats.total}</div>
            <div className="text-[10px] text-slate-400 mt-0.5">
              {selectedBranchFilter === 'all' ? "Barcha filiallar" : currentSelectedBranchObj?.name}
            </div>
          </div>

          {/* 2. Yangi */}
          <div className="bg-amber-50/60 border border-amber-200 rounded-xl p-3">
            <div className="flex items-center justify-between text-amber-800 text-xs">
              <span>Yangi</span>
              <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse"></span>
            </div>
            <div className="text-xl font-black text-amber-700 mt-1">{stats.yangi}</div>
            <div className="text-[10px] text-amber-600 mt-0.5">Qo'ng'iroq qilinmagan</div>
          </div>

          {/* 3. O‘qishga qoldi */}
          <div className="bg-emerald-50/60 border border-emerald-200 rounded-xl p-3">
            <div className="flex items-center justify-between text-emerald-800 text-xs">
              <span>O‘qishga qoldi</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="text-xl font-black text-emerald-700 mt-1">{stats.oqishgaQoldi}</div>
            <div className="text-[10px] text-emerald-600 mt-0.5">CRM ga o'tdi</div>
          </div>

          {/* 4. Rad etdi */}
          <div className="bg-rose-50/60 border border-rose-200 rounded-xl p-3">
            <div className="flex items-center justify-between text-rose-800 text-xs">
              <span>Rad etdi</span>
              <XCircle className="w-4 h-4 text-rose-600" />
            </div>
            <div className="text-xl font-black text-rose-700 mt-1">{stats.radEtildi}</div>
            <div className="text-[10px] text-rose-600 mt-0.5">Qiziqish bildirmadi</div>
          </div>

          {/* 5. Keyinroq / Ko‘tarmadi */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
            <div className="flex items-center justify-between text-slate-600 text-xs">
              <span>Javobsiz</span>
              <Clock className="w-4 h-4 text-slate-500" />
            </div>
            <div className="text-xl font-black text-slate-700 mt-1">{stats.keyinroq + stats.kotarmadi}</div>
            <div className="text-[10px] text-slate-400 mt-0.5">
              Keyinroq ({stats.keyinroq}) • Ko‘tarmadi ({stats.kotarmadi})
            </div>
          </div>

          {/* 6. Konversiya */}
          <div className="bg-indigo-50/60 border border-indigo-200 rounded-xl p-3">
            <div className="flex items-center justify-between text-indigo-800 text-xs">
              <span>Konversiya</span>
              <Sparkles className="w-4 h-4 text-indigo-600" />
            </div>
            <div className="text-xl font-black text-indigo-700 mt-1">{stats.conversion}%</div>
            <div className="text-[10px] text-indigo-600 mt-0.5">Lid → Talaba</div>
          </div>
        </div>
      </div>

      {/* Branch Breakdown Section (Overview of all branches) */}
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

      {/* Search and Filters Bar with PortalSelect */}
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
              className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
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
              <PortalSelect
                value={selectedBranchFilter}
                onChange={setSelectedBranchFilter}
                options={branchFilterOptions}
                size="sm"
              />
            </div>
          )}

          {/* Targetologist filter (Admin only) */}
          {isAdmin && targetologists.length > 0 && (
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="text-xs font-bold text-slate-500 flex items-center gap-1">
                <User className="w-3.5 h-3.5" />
                Targetolog:
              </span>
              <PortalSelect
                value={selectedTargetologistFilter}
                onChange={setSelectedTargetologistFilter}
                options={targetologistFilterOptions}
                size="sm"
              />
            </div>
          )}

          {/* Reklama linki / Campaign filter */}
          {registrationLinks.length > 0 && (
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="text-xs font-bold text-slate-500 flex items-center gap-1">
                <LinkIcon className="w-3.5 h-3.5 text-indigo-600" />
                Havola:
              </span>
              <PortalSelect
                value={selectedLinkFilter}
                onChange={setSelectedLinkFilter}
                options={linkFilterOptions}
                size="sm"
              />
            </div>
          )}

          {/* Status filter */}
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="text-xs font-bold text-slate-500 flex items-center gap-1">
              <Filter className="w-3.5 h-3.5" />
              Status:
            </span>
            <PortalSelect
              value={selectedStatusFilter}
              onChange={setSelectedStatusFilter}
              options={statusFilterOptions}
              size="sm"
            />
          </div>
        </div>
      </div>

      {/* Main Table Container */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100 text-slate-600 border-b border-slate-200 font-extrabold uppercase tracking-wider text-[11px] sticky top-0 layer-sticky">
                <th className="py-3 px-3 w-12 text-center">№</th>
                <th className="py-3 px-4 min-w-[170px]">Ism</th>
                <th className="py-3 px-4 min-w-[140px]">Telefon</th>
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
                          <div>
                            <span className="truncate max-w-[180px] block">{lead.name}</span>
                            {lead.linkTitle && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-blue-700 bg-blue-50 border border-blue-200 px-1.5 py-0.5 rounded mt-0.5" title={`Meta Ads linki: ${lead.linkTitle}`}>
                                <LinkIcon className="w-2.5 h-2.5 text-blue-600" />
                                <span className="truncate max-w-[120px]">{lead.linkTitle}</span>
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Telefon raqam */}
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

                      {/* Filial */}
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
                        <div className="relative inline-block min-w-[135px]">
                          <select
                            value={lead.status}
                            disabled={isSubmitting}
                            onChange={async (e) => {
                              const newStatus = e.target.value as TargetologLeadStatus;
                              if (newStatus === 'O‘qishga qoldi') {
                                if (isAdmin) {
                                  await onConvertToStudent(lead, lead.branchId, "Admin tomonidan «O‘qishga qoldi» tasdiqlandi");
                                } else {
                                  alert("«O‘qishga qoldi» statusini faqat filial yoki super admin tasdiqlashi mumkin!");
                                }
                              } else {
                                await onAdminSetStatus(lead.id, newStatus);
                              }
                            }}
                            className={`appearance-none text-xs font-bold px-3 py-1.5 rounded-full border cursor-pointer w-full focus:outline-none focus:ring-2 focus:ring-indigo-400 transition shadow-2xs pr-6 ${
                              lead.status === 'Yangi'
                                ? 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100'
                                : lead.status === 'O‘qishga qoldi'
                                ? 'bg-emerald-50 text-emerald-900 border-emerald-300 hover:bg-emerald-100'
                                : lead.status === 'Rad etdi'
                                ? 'bg-rose-50 text-rose-900 border-rose-300 hover:bg-rose-100'
                                : lead.status === 'Ko‘tarmadi'
                                ? 'bg-orange-50 text-orange-900 border-orange-300 hover:bg-orange-100'
                                : 'bg-slate-100 text-slate-800 border-slate-300 hover:bg-slate-200'
                            }`}
                            title="Statusni o'zgartirish uchun tanlang"
                          >
                            <option value="Yangi" className="bg-white text-amber-800 font-bold">🟡 Yangi</option>
                            {isAdmin && (
                              <option value="O‘qishga qoldi" className="bg-white text-emerald-800 font-bold">🟢 O‘qishga qoldi</option>
                            )}
                            <option value="Rad etdi" className="bg-white text-rose-800 font-bold">🔴 Rad etdi</option>
                            <option value="Keyinroq keladi" className="bg-white text-slate-800 font-bold">⚪️ Keyinroq keladi</option>
                            <option value="Ko‘tarmadi" className="bg-white text-orange-800 font-bold">🟠 Ko‘tarmadi</option>
                          </select>
                          <div className="pointer-events-none absolute inset-y-0 right-2 flex items-center text-slate-400">
                            <span className="text-[10px]">▼</span>
                          </div>
                        </div>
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
                            <span className="font-bold">Izoh:</span> {lead.adminComment}
                          </div>
                        )}
                      </td>

                      {/* Harakat */}
                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        <div className="flex items-center justify-center gap-1.5">
                          {/* Admin: To'g'ridan-to'g'ri «O‘qishga qoldi» tasdiqlash */}
                          {isAdmin && (
                            lead.status === 'O‘qishga qoldi' ? (
                              <span className="py-1 px-2.5 bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-bold rounded-lg flex items-center gap-1 shadow-2xs">
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                <span>Tasdiqlangan</span>
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => onConvertToStudent(lead, lead.branchId, "Admin tomonidan «O‘qishga qoldi» tasdiqlandi")}
                                className="py-1.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs rounded-lg transition shadow-xs flex items-center gap-1 cursor-pointer"
                                title="Admin tasdiqlashi: Murojaatlar bo‘limida status belgilash ruxsatini ochish"
                                id={`btn-oqishga-qoldi-${lead.id}`}
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>O‘qishga qoldi</span>
                              </button>
                            )
                          )}

                          {/* Qo'ng'iroq / Natija belgilash (Admin & Targetolog) */}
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

                          {/* Targetolog or Admin: Tahrirlash */}
                          <button
                            onClick={() => handleOpenEdit(lead)}
                            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition cursor-pointer"
                            title="Tahrirlash"
                          >
                            <Edit className="w-4 h-4" />
                          </button>

                          {/* Admin delete option with ConfirmModal */}
                          {isAdmin && onDeleteLead && (
                            <button
                              onClick={() => setLeadToDelete(lead)}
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

      {/* MODAL 1: YANGI LID QO'SHISH (Clean Global ModalOverlay & Portal) */}
      <ModalOverlay
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        maxWidth="max-w-md"
      >
        <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl overflow-hidden animate-slide-up my-auto">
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

            {/* Filial (MAJBURIY - PortalSelect) */}
            <div className="space-y-1">
              <label className="text-xs font-extrabold text-slate-700 uppercase tracking-wider flex items-center justify-between">
                <span className="flex items-center gap-1">
                  <Building2 className="w-3.5 h-3.5 text-indigo-600" />
                  Filial <span className="text-rose-500">*</span>
                </span>
                <span className="text-[10px] text-slate-400 font-normal">Qaysi filial uchun lid?</span>
              </label>
              <PortalSelect
                value={newBranchId}
                onChange={(val) => {
                  setNewBranchId(val);
                  setFormBranchError('');
                }}
                options={formBranchOptions}
                placeholder="-- Filialni tanlang --"
                className="w-full"
                buttonClassName={`w-full py-2.5 ${formBranchError ? 'border-rose-500 bg-rose-50/40' : ''}`}
              />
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
      </ModalOverlay>

      {/* MODAL 2: TAHRIRLASH (Clean Global ModalOverlay & Portal) */}
      <ModalOverlay
        isOpen={!!editingLead}
        onClose={() => setEditingLead(null)}
        maxWidth="max-w-md"
      >
        <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl overflow-hidden animate-slide-up my-auto">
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
              <PortalSelect
                value={editBranchId}
                onChange={setEditBranchId}
                options={formBranchOptions}
                className="w-full"
                buttonClassName="w-full py-2.5"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-extrabold text-slate-700 uppercase tracking-wider flex items-center gap-1">
                <Tag className="w-3.5 h-3.5 text-indigo-600" />
                Status
              </label>
              <select
                value={editStatus}
                onChange={(e) => setEditStatus(e.target.value as TargetologLeadStatus)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 focus:border-indigo-600 focus:bg-white rounded-xl text-xs font-bold text-slate-900 cursor-pointer"
              >
                <option value="Yangi">🟡 Yangi</option>
                {isAdmin && <option value="O‘qishga qoldi">🟢 O‘qishga qoldi</option>}
                <option value="Rad etdi">🔴 Rad etdi (Rad etildi)</option>
                <option value="Keyinroq keladi">⚪️ Keyinroq keladi</option>
                <option value="Ko‘tarmadi">🟠 Ko‘tarmadi</option>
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
      </ModalOverlay>

      {/* MODAL 3: ADMIN QO'NG'IROQ & NATIJA BELGILASH (Clean Global ModalOverlay & Portal) */}
      <ModalOverlay
        isOpen={!!actionLead}
        onClose={() => setActionLead(null)}
        maxWidth="max-w-lg"
      >
        {actionLead && (
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl overflow-hidden animate-slide-up my-auto">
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
                {actionLead.linkTitle && (
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-500">Reklama havolasi:</span>
                    <span className="inline-flex items-center gap-1 text-xs font-extrabold text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-md">
                      <LinkIcon className="w-3 h-3 text-blue-600" />
                      {actionLead.linkTitle}
                    </span>
                  </div>
                )}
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

                {/* 1. O‘qishga qoldi */}
                {isAdmin ? (
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => handleAdminAction('O‘qishga qoldi')}
                    className="w-full py-3 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs rounded-xl transition shadow-md shadow-emerald-600/20 flex items-center justify-between cursor-pointer"
                  >
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-5 h-5 text-emerald-200 shrink-0" />
                      <div className="text-left">
                        <p className="font-extrabold text-sm">1. O‘qishga qoldi (Tasdiqlash)</p>
                        <p className="text-[10px] text-emerald-100 font-medium">
                          "{getBranchName(actionLead.branchId, actionLead.branchName)}" CRM Murojaatlar bo‘limida status belgilash ruxsatini ochish
                        </p>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-emerald-200 shrink-0" />
                  </button>
                ) : (
                  <div className="w-full py-2.5 px-3 bg-slate-100 border border-slate-200 rounded-xl text-slate-500 text-xs flex items-center justify-between">
                    <span className="font-bold flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-slate-400" />
                      O‘qishga qoldi (Faqat filial admini tasdiqlaydi)
                    </span>
                    <span className="text-[10px] font-mono bg-slate-200/80 px-2 py-0.5 rounded">Admin tasdiqi</span>
                  </div>
                )}

                <div className="grid grid-cols-4 gap-2 pt-1">
                  {/* Yangi (Qaytarish) */}
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => handleAdminAction('Yangi')}
                    className="py-2.5 px-2 bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 font-extrabold text-xs rounded-xl transition flex flex-col items-center justify-center gap-1 cursor-pointer"
                  >
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span>
                    <span className="text-[11px]">Yangi</span>
                  </button>

                  {/* 2. Rad etdi */}
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => handleAdminAction('Rad etdi')}
                    className="py-2.5 px-2 bg-rose-50 hover:bg-rose-100 border border-rose-300 text-rose-700 font-extrabold text-xs rounded-xl transition flex flex-col items-center justify-center gap-1 cursor-pointer shadow-2xs"
                  >
                    <XCircle className="w-4 h-4 text-rose-500" />
                    <span className="text-[11px]">Rad etdi</span>
                  </button>

                  {/* 3. Keyinroq keladi */}
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => handleAdminAction('Keyinroq keladi')}
                    className="py-2.5 px-2 bg-slate-50 hover:bg-slate-100 border border-slate-300 text-slate-700 font-extrabold text-xs rounded-xl transition flex flex-col items-center justify-center gap-1 cursor-pointer"
                  >
                    <Clock className="w-4 h-4 text-slate-500" />
                    <span className="text-[11px]">Keyinroq</span>
                  </button>

                  {/* 4. Ko‘tarmadi */}
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => handleAdminAction('Ko‘tarmadi')}
                    className="py-2.5 px-2 bg-orange-50 hover:bg-orange-100 border border-orange-200 text-orange-800 font-extrabold text-xs rounded-xl transition flex flex-col items-center justify-center gap-1 cursor-pointer"
                  >
                    <PhoneOff className="w-4 h-4 text-orange-600" />
                    <span className="text-[11px]">Ko‘tarmadi</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </ModalOverlay>

      {/* Confirmation Modal for Delete Lead */}
      <ConfirmModal
        isOpen={!!leadToDelete}
        onClose={() => setLeadToDelete(null)}
        onConfirm={async () => {
          if (leadToDelete && onDeleteLead) {
            await onDeleteLead(leadToDelete.id);
            setLeadToDelete(null);
          }
        }}
        title="Lidni o'chirish"
        message={`Haqiqatan ham "${leadToDelete?.name}" (${leadToDelete?.phone}) lidini Targetolog bazasidan o'chirib tashlamoqchimisiz?`}
        confirmLabel="Ha, o'chirilsin"
        variant="danger"
      />

    </div>
  );
}
