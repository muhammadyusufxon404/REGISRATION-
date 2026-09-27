import React, { useState, useMemo } from 'react';
import { RegistrationLink, Branch, AuthSession, Targetologist, TARGETOLOG_COURSES, TargetologLead } from '../types';
import { 
  Link as LinkIcon, Plus, Copy, Check, ExternalLink, Trash2, Edit, 
  Search, Filter, Sparkles, Building2, BookOpen, Calendar, 
  TrendingUp, Users, CheckCircle2, AlertCircle, Eye, Power, Image as ImageIcon,
  Upload, X, ArrowUpRight, Loader2
} from 'lucide-react';
import defaultPromoBanner from '../assets/images/magistr_promo_banner_1790488526595.webp';
import defaultIeltsBanner from '../assets/images/magistr_ielts_banner_1790488540012.webp';
import ModalOverlay from './ModalOverlay';
import ConfirmModal from './ConfirmModal';
import ImagePreviewModal from './ImagePreviewModal';
import PortalSelect from './PortalSelect';
import { compressImageToDataUrl } from '../utils/imageCompressor';

interface RegistrationLinksViewProps {
  links: RegistrationLink[];
  leads: TargetologLead[];
  branches: Branch[];
  currentSession: AuthSession;
  targetologists: Targetologist[];
  onCreateLink: (data: Omit<RegistrationLink, 'id' | 'createdAt' | 'date'>) => Promise<boolean>;
  onUpdateLink: (id: string, data: Partial<RegistrationLink>) => Promise<boolean>;
  onDeleteLink: (id: string) => Promise<boolean>;
  onViewLinkLeads?: (linkSlug: string) => void;
}

export default function RegistrationLinksView({
  links,
  leads,
  branches,
  currentSession,
  targetologists,
  onCreateLink,
  onUpdateLink,
  onDeleteLink,
  onViewLinkLeads
}: RegistrationLinksViewProps) {
  const isTargetolog = currentSession.role === 'targetolog';
  const isSuperAdmin = currentSession.role === 'superadmin';

  // Filter states
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedBranchFilter, setSelectedBranchFilter] = useState('all');
  const [copiedLinkId, setCopiedLinkId] = useState<string | null>(null);

  // Modal & Overlay states (all managed through global Portal / ModalOverlay)
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingLink, setEditingLink] = useState<RegistrationLink | null>(null);
  const [previewImageUrl, setPreviewImageUrl] = useState<{ url: string; title: string; subtitle?: string } | null>(null);
  const [linkToDelete, setLinkToDelete] = useState<RegistrationLink | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Form states
  const [formTitle, setFormTitle] = useState('');
  const [formCourse, setFormCourse] = useState<string>('IELTS');
  const [formBranchId, setFormBranchId] = useState<string>(branches[0]?.id || 'guliston1');
  const [formSlug, setFormSlug] = useState('');
  const [formBannerType, setFormBannerType] = useState<'preset_ielts' | 'preset_universal' | 'upload' | 'url'>('preset_ielts');
  const [formBannerUrl, setFormBannerUrl] = useState('');
  const [formCustomUrl, setFormCustomUrl] = useState('');
  const [formError, setFormError] = useState('');
  const [isCompressingImage, setIsCompressingImage] = useState(false);

  // Auto-generate slug from title
  const generateSlug = (text: string) => {
    return text
      .toLowerCase()
      .replace(/['"‘`]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .substring(0, 50) || `link-${Date.now().toString().slice(-4)}`;
  };

  const handleTitleChange = (val: string) => {
    setFormTitle(val);
    if (!editingLink) {
      setFormSlug(generateSlug(val));
    }
  };

  // Open Create Modal
  const handleOpenCreate = () => {
    setEditingLink(null);
    setFormTitle('');
    setFormCourse('IELTS');
    setFormBranchId(branches[0]?.id || 'guliston1');
    setFormSlug('');
    setFormBannerType('preset_ielts');
    setFormBannerUrl(defaultIeltsBanner);
    setFormCustomUrl('');
    setFormError('');
    setIsCompressingImage(false);
    setShowCreateModal(true);
  };

  // Open Edit Modal
  const handleOpenEdit = (link: RegistrationLink) => {
    setEditingLink(link);
    setFormTitle(link.title);
    setFormCourse(link.course);
    setFormBranchId(link.branchId);
    setFormSlug(link.slug);
    setFormBannerUrl(link.bannerUrl || '');
    setIsCompressingImage(false);
    if (link.bannerUrl === defaultIeltsBanner) {
      setFormBannerType('preset_ielts');
    } else if (link.bannerUrl === defaultPromoBanner) {
      setFormBannerType('preset_universal');
    } else if (link.bannerUrl?.startsWith('data:image')) {
      setFormBannerType('upload');
    } else {
      setFormBannerType('url');
      setFormCustomUrl(link.bannerUrl || '');
    }
    setFormError('');
    setShowCreateModal(true);
  };

  // Image Upload handler with client-side canvas compression (keeps under 150KB for Firestore)
  const handleImageFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 15 * 1024 * 1024) {
      alert("Fayl hajmi juda katta (maksimal 15MB). Iltimos, kichikroq fayl tanlang.");
      return;
    }

    setIsCompressingImage(true);
    setFormError('');
    try {
      const compressedDataUrl = await compressImageToDataUrl(file, 1200, 675, 0.78);
      setFormBannerUrl(compressedDataUrl);
      setFormBannerType('upload');
    } catch (err) {
      console.error("Image compression failed:", err);
      setFormError("Rasmni yuklash va siqishda xatolik yuz berdi. Iltimos qayta urinib ko'ring.");
    } finally {
      setIsCompressingImage(false);
    }
  };

  // Filtered links accessible to the user
  const accessibleLinks = useMemo(() => {
    let result = [...links];

    // If Targetolog, show own links
    if (isTargetolog && currentSession.targetologistId) {
      result = result.filter(l => 
        l.targetologistId === currentSession.targetologistId || 
        l.targetologistUsername === currentSession.username
      );
    }

    // Branch filter
    if (selectedBranchFilter !== 'all') {
      result = result.filter(l => l.branchId === selectedBranchFilter);
    }

    // Search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter(l => 
        l.title.toLowerCase().includes(q) ||
        l.slug.toLowerCase().includes(q) ||
        l.course.toLowerCase().includes(q) ||
        l.branchName.toLowerCase().includes(q) ||
        (l.targetologistName && l.targetologistName.toLowerCase().includes(q))
      );
    }

    return result;
  }, [links, isTargetolog, currentSession, selectedBranchFilter, searchQuery]);

  // Aggregate statistics per link
  const linkMetrics = useMemo(() => {
    const map = new Map<string, { total: number; yangi: number; converted: number }>();
    
    leads.forEach(lead => {
      const key = lead.linkSlug || lead.linkId;
      if (!key) return;

      const current = map.get(key) || { total: 0, yangi: 0, converted: 0 };
      current.total += 1;
      if (lead.status === 'Yangi') {
        current.yangi += 1;
      }
      if (lead.status === 'O‘qishga qoldi') {
        current.converted += 1;
      }
      map.set(key, current);
    });

    return map;
  }, [leads]);

  // Total summary stats
  const totalStats = useMemo(() => {
    let totalClicks = 0;
    let totalLeadsCount = 0;
    let newLeadsCount = 0;
    let convertedCount = 0;

    accessibleLinks.forEach(l => {
      totalClicks += (l.clicksCount || 0);
      const metrics = linkMetrics.get(l.slug) || linkMetrics.get(l.id) || { total: 0, yangi: 0, converted: 0 };
      totalLeadsCount += metrics.total;
      newLeadsCount += metrics.yangi;
      convertedCount += metrics.converted;
    });

    const conversionRate = totalLeadsCount > 0 
      ? Math.round((convertedCount / totalLeadsCount) * 100) 
      : 0;

    return {
      linksCount: accessibleLinks.length,
      totalClicks,
      totalLeadsCount,
      newLeadsCount,
      convertedCount,
      conversionRate
    };
  }, [accessibleLinks, linkMetrics]);

  // Copy full URL helper
  const handleCopyLink = async (link: RegistrationLink) => {
    const origin = window.location.origin;
    const fullUrl = `${origin}/register/${link.slug}`;
    
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(fullUrl);
      } else {
        // Fallback
        const textarea = document.createElement('textarea');
        textarea.value = fullUrl;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setCopiedLinkId(link.id);
      setTimeout(() => setCopiedLinkId(null), 2500);
    } catch (err) {
      console.error('Failed to copy: ', err);
    }
  };

  // Handle Save Form (Create or Edit)
  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!formTitle.trim()) {
      setFormError("Link nomini kiriting!");
      return;
    }

    const cleanSlug = generateSlug(formSlug || formTitle);
    if (!cleanSlug) {
      setFormError("Havola (slug) noto'g'ri!");
      return;
    }

    // Check slug uniqueness
    const slugExists = links.some(l => 
      l.slug.toLowerCase() === cleanSlug.toLowerCase() && 
      (!editingLink || l.id !== editingLink.id)
    );
    if (slugExists) {
      setFormError(`"${cleanSlug}" havolasi allaqachon mavjud! Boshqa nom tanlang.`);
      return;
    }

    const branch = branches.find(b => b.id === formBranchId);
    const branchName = branch ? branch.name : 'Guliston 1-filial';

    // Banner URL logic
    let finalBannerUrl = defaultIeltsBanner;
    if (formBannerType === 'preset_universal') {
      finalBannerUrl = defaultPromoBanner;
    } else if (formBannerType === 'upload' && formBannerUrl) {
      finalBannerUrl = formBannerUrl;
    } else if (formBannerType === 'url' && formCustomUrl.trim()) {
      finalBannerUrl = formCustomUrl.trim();
    } else if (formBannerType === 'preset_ielts') {
      finalBannerUrl = defaultIeltsBanner;
    }

    // Safety check: ensure banner data size stays well within Firestore's 1MB document limit
    if (finalBannerUrl && finalBannerUrl.length > 600 * 1024) {
      setFormError("Banner rasmi hajmi juda katta (600KB dan ortiq). Iltimos, boshqa rasm yuklang yoki standart bannerdan foydalaning.");
      return;
    }

    setIsSubmitting(true);
    try {
      if (editingLink) {
        const success = await onUpdateLink(editingLink.id, {
          title: formTitle.trim(),
          course: formCourse,
          branchId: formBranchId,
          branchName,
          slug: cleanSlug,
          bannerUrl: finalBannerUrl
        });
        if (success) {
          setShowCreateModal(false);
          setEditingLink(null);
        }
      } else {
        const targetologistId = currentSession.targetologistId || 'targetolog-default';
        const targetologistName = currentSession.targetologistName || currentSession.username || 'Targetolog';

        const success = await onCreateLink({
          title: formTitle.trim(),
          course: formCourse,
          branchId: formBranchId,
          branchName,
          slug: cleanSlug,
          bannerUrl: finalBannerUrl,
          targetologistId,
          targetologistName,
          targetologistUsername: currentSession.username,
          isActive: true,
          clicksCount: 0
        });
        if (success) {
          setShowCreateModal(false);
        }
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // Branch filter options for PortalSelect
  const branchFilterOptions = useMemo(() => {
    const list = [{ value: 'all', label: `🌐 Barcha filiallar (${links.length})` }];
    branches.forEach(b => {
      const count = links.filter(l => l.branchId === b.id).length;
      list.push({ value: b.id, label: `🏢 ${b.name} (${count})` });
    });
    return list;
  }, [branches, links]);

  // Course options for PortalSelect in form
  const courseOptions = useMemo(() => {
    return TARGETOLOG_COURSES.map(c => ({
      value: c,
      label: c,
      icon: <BookOpen className="w-3.5 h-3.5 text-indigo-600" />
    }));
  }, []);

  // Branch options for PortalSelect in form
  const branchOptions = useMemo(() => {
    return branches.map(b => ({
      value: b.id,
      label: b.name,
      icon: <Building2 className="w-3.5 h-3.5 text-indigo-600" />
    }));
  }, [branches]);

  // Access check: only superadmin and targetolog are allowed
  if (!isSuperAdmin && !isTargetolog) {
    return (
      <div className="bg-white rounded-2xl p-12 text-center border border-slate-200">
        <p className="text-slate-600 font-semibold">Ushbu bo‘lim faqat Super Admin va Targetolog uchun ochiq.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      
      {/* Top Banner and Actions */}
      <div className="bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 rounded-3xl p-5 md:p-7 text-white shadow-xl relative overflow-hidden border border-indigo-900/40">
        <div className="absolute right-0 top-0 w-96 h-96 bg-radial from-indigo-500/20 to-transparent blur-3xl pointer-events-none" />
        <div className="absolute left-1/3 bottom-0 w-64 h-64 bg-radial from-amber-500/10 to-transparent blur-2xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/20 border border-indigo-400/30 text-indigo-300 text-xs font-bold tracking-wide">
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              <span>META ADS REKLAMA LINKLARI MARKAZI</span>
            </div>
            <h1 className="text-xl md:text-2xl font-black text-white tracking-tight">
              Ro‘yxatdan o‘tish linklari boshqaruvi
            </h1>
            <p className="text-xs md:text-sm text-slate-300 leading-relaxed">
              Targetolog har bir reklama kampaniyasi (Meta Ads, Instagram, Telegram) uchun individual 
              ro‘yxatdan o‘tish linki yaratadi. Har bir link orqali kelgan murojaat uning manbasi va 
              filiali bilan birga to‘g‘ridan-to‘g‘ri CRM ga tushadi.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              onClick={handleOpenCreate}
              className="px-4 py-2.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-slate-950 font-extrabold text-xs md:text-sm rounded-xl shadow-lg shadow-amber-500/20 flex items-center gap-2 transition transform active:scale-95 cursor-pointer"
              id="btn-create-registration-link"
            >
              <Plus className="w-4 h-4 stroke-[3]" />
              <span>+ Yangi link yaratish</span>
            </button>
          </div>
        </div>

        {/* Statistical Overview Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 mt-6 pt-5 border-t border-white/10">
          <div className="bg-white/5 backdrop-blur-md rounded-2xl p-3 border border-white/10">
            <div className="flex items-center justify-between text-slate-400 text-xs">
              <span>Faol linklar</span>
              <LinkIcon className="w-4 h-4 text-indigo-400" />
            </div>
            <div className="text-xl font-black text-white mt-1">{totalStats.linksCount} ta</div>
            <div className="text-[10px] text-slate-400 mt-0.5">Kampaniyalar</div>
          </div>

          <div className="bg-white/5 backdrop-blur-md rounded-2xl p-3 border border-white/10">
            <div className="flex items-center justify-between text-slate-400 text-xs">
              <span>Jami murojaat</span>
              <Users className="w-4 h-4 text-blue-400" />
            </div>
            <div className="text-xl font-black text-blue-400 mt-1">{totalStats.totalLeadsCount}</div>
            <div className="text-[10px] text-slate-400 mt-0.5">Ro‘yxatdan o‘tgan</div>
          </div>

          <div className="bg-white/5 backdrop-blur-md rounded-2xl p-3 border border-white/10">
            <div className="flex items-center justify-between text-slate-400 text-xs">
              <span>Yangi lidlar</span>
              <Sparkles className="w-4 h-4 text-amber-400" />
            </div>
            <div className="text-xl font-black text-amber-400 mt-1">{totalStats.newLeadsCount}</div>
            <div className="text-[10px] text-slate-400 mt-0.5">Qo‘ng‘iroq kutilmoqda</div>
          </div>

          <div className="bg-white/5 backdrop-blur-md rounded-2xl p-3 border border-white/10">
            <div className="flex items-center justify-between text-slate-400 text-xs">
              <span>O‘qishga qoldi</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="text-xl font-black text-emerald-400 mt-1">{totalStats.convertedCount}</div>
            <div className="text-[10px] text-slate-400 mt-0.5">Talaba bo‘ldi</div>
          </div>

          <div className="bg-white/5 backdrop-blur-md rounded-2xl p-3 border border-white/10 col-span-2 sm:col-span-1">
            <div className="flex items-center justify-between text-slate-400 text-xs">
              <span>Konversiya</span>
              <TrendingUp className="w-4 h-4 text-purple-400" />
            </div>
            <div className="text-xl font-black text-purple-400 mt-1">{totalStats.conversionRate}%</div>
            <div className="text-[10px] text-slate-400 mt-0.5">Lid → Talaba</div>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-4 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Link nomi, kurs, slug yoki filial bo'yicha qidirish..."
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

        <div className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0">
          {isSuperAdmin && (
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
        </div>
      </div>

      {/* Main Table of Registration Links */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        {accessibleLinks.length === 0 ? (
          <div className="py-16 text-center text-slate-400">
            <LinkIcon className="w-12 h-12 mx-auto text-slate-300 mb-3 opacity-60" />
            <h3 className="text-base font-extrabold text-slate-700">Hech qanday link topilmadi</h3>
            <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
              {searchQuery || selectedBranchFilter !== 'all' 
                ? "Qidiruv yoki filtr mezonlariga mos link mavjud emas."
                : "Birinchi reklama linkini yaratish uchun \"+ Yangi link yaratish\" tugmasini bosing."}
            </p>
            <div className="mt-4">
              <button
                onClick={handleOpenCreate}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl shadow-xs inline-flex items-center gap-2 transition cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Birinchi linkni yaratish</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100 text-slate-600 border-b border-slate-200 font-extrabold uppercase tracking-wider text-[11px] sticky top-0 layer-sticky">
                  <th className="py-3 px-3 w-12 text-center">№</th>
                  <th className="py-3 px-4 min-w-[200px]">Link nomi & Banner</th>
                  <th className="py-3 px-4">Kurs</th>
                  <th className="py-3 px-4">Filial</th>
                  <th className="py-3 px-4 min-w-[220px]">URL havola</th>
                  <th className="py-3 px-4 text-center">Jami murojaat</th>
                  <th className="py-3 px-4 text-center">Yangi</th>
                  <th className="py-3 px-4 text-center">O‘qishga qoldi</th>
                  <th className="py-3 px-4">Yaratilgan</th>
                  <th className="py-3 px-4 text-center">Harakat</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                {accessibleLinks.map((link, idx) => {
                  const origin = window.location.origin;
                  const fullUrl = `${origin}/register/${link.slug}`;
                  const isCopied = copiedLinkId === link.id;
                  const metrics = linkMetrics.get(link.slug) || linkMetrics.get(link.id) || { total: 0, yangi: 0, converted: 0 };
                  const convRate = metrics.total > 0 ? Math.round((metrics.converted / metrics.total) * 100) : 0;

                  return (
                    <tr 
                      key={link.id}
                      className="hover:bg-indigo-50/30 transition-colors group"
                    >
                      {/* № */}
                      <td className="py-3.5 px-3 text-center font-mono font-bold text-slate-400">
                        {idx + 1}
                      </td>

                      {/* Link nomi & Banner */}
                      <td className="py-3.5 px-4 font-bold text-slate-900">
                        <div className="flex items-center gap-3">
                          {link.bannerUrl ? (
                            <button
                              type="button"
                              onClick={() => setPreviewImageUrl({
                                url: link.bannerUrl || '',
                                title: link.title,
                                subtitle: `${link.course} • ${link.branchName}`
                              })}
                              className="group/img relative w-12 h-8 rounded-lg overflow-hidden border border-slate-200 bg-slate-100 shrink-0 cursor-pointer shadow-2xs hover:ring-2 hover:ring-indigo-500 transition"
                              title="Bannerni to'liq ko'rish"
                            >
                              <img 
                                src={link.bannerUrl} 
                                alt={link.title} 
                                className="w-full h-full object-cover group-hover/img:scale-110 transition duration-200" 
                              />
                              <div className="absolute inset-0 bg-black/20 opacity-0 group-hover/img:opacity-100 flex items-center justify-center transition">
                                <Eye className="w-3.5 h-3.5 text-white drop-shadow" />
                              </div>
                            </button>
                          ) : (
                            <div className="w-12 h-8 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
                              <ImageIcon className="w-4 h-4" />
                            </div>
                          )}
                          <div>
                            <div className="font-extrabold text-sm text-slate-900">{link.title}</div>
                            {link.targetologistName && (
                              <div className="text-[10px] text-slate-400">
                                Targetolog: {link.targetologistName}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Kurs */}
                      <td className="py-3.5 px-4 font-bold text-slate-800">
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs">
                          <BookOpen className="w-3 h-3 text-indigo-500" />
                          {link.course}
                        </span>
                      </td>

                      {/* Filial */}
                      <td className="py-3.5 px-4">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-xs font-semibold">
                          <Building2 className="w-3 h-3 text-slate-500" />
                          {link.branchName}
                        </span>
                      </td>

                      {/* URL havola va Nusxalash */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1.5 max-w-[280px]">
                          <span className="font-mono text-xs font-bold text-indigo-700 bg-indigo-50/60 border border-indigo-100 px-2 py-1 rounded-lg truncate flex-1 select-all" title={fullUrl}>
                            /register/{link.slug}
                          </span>

                          <button
                            onClick={() => handleCopyLink(link)}
                            className={`px-2.5 py-1 rounded-lg text-xs font-extrabold flex items-center gap-1 transition cursor-pointer shrink-0 shadow-2xs ${
                              isCopied 
                                ? 'bg-emerald-600 text-white shadow-emerald-500/20' 
                                : 'bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 border border-slate-200 hover:border-indigo-300'
                            }`}
                            title="Havolani nusxalash"
                          >
                            {isCopied ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-white" />
                                <span>Nusxalandi!</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" />
                                <span>Nusxalash</span>
                              </>
                            )}
                          </button>

                          <a
                            href={fullUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition"
                            title="Yangi oynada ochish"
                          >
                            <ExternalLink className="w-4 h-4" />
                          </a>
                        </div>
                      </td>

                      {/* Jami Murojaatlar */}
                      <td className="py-3.5 px-4 text-center">
                        <span className="font-extrabold text-sm text-slate-900">
                          {metrics.total}
                        </span>
                      </td>

                      {/* Yangi */}
                      <td className="py-3.5 px-4 text-center">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800">
                          {metrics.yangi}
                        </span>
                      </td>

                      {/* O'qishga qoldi */}
                      <td className="py-3.5 px-4 text-center">
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                          {metrics.converted} ({convRate}%)
                        </span>
                      </td>

                      {/* Sana */}
                      <td className="py-3.5 px-4 text-xs font-mono text-slate-500 whitespace-nowrap">
                        {link.date || link.createdAt?.split('T')[0]}
                      </td>

                      {/* Harakatlar */}
                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            onClick={() => handleOpenEdit(link)}
                            className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-slate-100 rounded-lg transition cursor-pointer"
                            title="Tahrirlash"
                          >
                            <Edit className="w-4 h-4" />
                          </button>

                          <button
                            onClick={() => setLinkToDelete(link)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                            title="O'chirish"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* MODAL: Link yaratish / tahrirlash (Clean Global Portal & ModalOverlay) */}
      <ModalOverlay
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        maxWidth="max-w-lg"
      >
        <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl overflow-hidden animate-slide-up my-auto">
          <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white p-5 relative">
            <button
              onClick={() => setShowCreateModal(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-white p-1 rounded-full hover:bg-slate-800 transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-indigo-500/20 text-indigo-400 border border-indigo-400/30 flex items-center justify-center">
                <LinkIcon className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-white">
                  {editingLink ? "Linkni tahrirlash" : "Yangi Ro‘yxatdan o‘tish linki"}
                </h3>
                <p className="text-xs text-slate-300">Meta Ads kampaniyasi uchun sahifa yaratish</p>
              </div>
            </div>
          </div>

          <form onSubmit={handleSaveForm} className="p-6 space-y-4">
            
            {/* Link nomi */}
            <div className="space-y-1">
              <label className="text-xs font-black text-slate-700 uppercase tracking-wider">
                Link nomi (Kampaniya nomi) <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={formTitle}
                onChange={(e) => handleTitleChange(e.target.value)}
                placeholder="Masalan: IELTS 8.5 reklama, General English Bahor..."
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 focus:border-indigo-600 focus:bg-white rounded-xl text-sm font-semibold text-slate-900 focus:outline-hidden"
              />
            </div>

            {/* Kurs & Filial with PortalSelect for robust layering */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-black text-slate-700 uppercase tracking-wider flex items-center gap-1">
                  <BookOpen className="w-3.5 h-3.5 text-indigo-600" />
                  Kurs <span className="text-rose-500">*</span>
                </label>
                <PortalSelect
                  value={formCourse}
                  onChange={setFormCourse}
                  options={courseOptions}
                  className="w-full"
                  buttonClassName="w-full py-2.5"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-black text-slate-700 uppercase tracking-wider flex items-center gap-1">
                  <Building2 className="w-3.5 h-3.5 text-indigo-600" />
                  Filial <span className="text-rose-500">*</span>
                </label>
                <PortalSelect
                  value={formBranchId}
                  onChange={setFormBranchId}
                  options={branchOptions}
                  className="w-full"
                  buttonClassName="w-full py-2.5"
                />
              </div>
            </div>

            {/* URL Slug */}
            <div className="space-y-1">
              <label className="text-xs font-black text-slate-700 uppercase tracking-wider flex items-center justify-between">
                <span>URL havolasi (Slug) <span className="text-rose-500">*</span></span>
                <span className="text-[10px] text-slate-400 font-normal">Avtomatik hosil bo'ladi</span>
              </label>
              <div className="flex items-center">
                <span className="px-3 py-2.5 bg-slate-100 border border-r-0 border-slate-200 rounded-l-xl text-xs font-mono text-slate-500">
                  /register/
                </span>
                <input
                  type="text"
                  required
                  value={formSlug}
                  onChange={(e) => setFormSlug(generateSlug(e.target.value))}
                  placeholder="ielts-85"
                  className="flex-1 px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-r-xl text-xs font-mono font-bold text-indigo-700 focus:outline-hidden focus:border-indigo-600"
                />
              </div>
            </div>

            {/* Banner rasmi tanlash / yuklash */}
            <div className="space-y-2 pt-1">
              <label className="text-xs font-black text-slate-700 uppercase tracking-wider flex items-center justify-between">
                <span className="flex items-center gap-1">
                  <ImageIcon className="w-3.5 h-3.5 text-indigo-600" />
                  Banner rasmi
                </span>
                <span className="text-[10px] text-slate-400 font-normal">Landing page yuqorisida ko'rinadi</span>
              </label>

              {/* Banner Presets */}
              <div className="grid grid-cols-2 gap-2">
                <div 
                  onClick={() => {
                    setFormBannerType('preset_ielts');
                    setFormBannerUrl(defaultIeltsBanner);
                  }}
                  className={`p-2 rounded-xl border text-left cursor-pointer transition flex items-center gap-2 ${
                    formBannerType === 'preset_ielts' 
                      ? 'border-indigo-600 bg-indigo-50/50 ring-2 ring-indigo-500/20' 
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <img src={defaultIeltsBanner} alt="IELTS" className="w-12 h-8 rounded-lg object-cover" />
                  <div className="overflow-hidden">
                    <p className="text-[11px] font-bold text-slate-900 truncate">IELTS 8+ Banner</p>
                    <p className="text-[9px] text-slate-400">MAGISTR Gold</p>
                  </div>
                </div>

                <div 
                  onClick={() => {
                    setFormBannerType('preset_universal');
                    setFormBannerUrl(defaultPromoBanner);
                  }}
                  className={`p-2 rounded-xl border text-left cursor-pointer transition flex items-center gap-2 ${
                    formBannerType === 'preset_universal' 
                      ? 'border-indigo-600 bg-indigo-50/50 ring-2 ring-indigo-500/20' 
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <img src={defaultPromoBanner} alt="Universal" className="w-12 h-8 rounded-lg object-cover" />
                  <div className="overflow-hidden">
                    <p className="text-[11px] font-bold text-slate-900 truncate">Universal Banner</p>
                    <p className="text-[9px] text-slate-400">MAGISTR Academy</p>
                  </div>
                </div>
              </div>

              {/* Custom File Upload Option */}
              <div className="pt-1 flex flex-col gap-1.5">
                <label className="flex-1 py-2.5 px-3 border border-dashed border-slate-300 hover:border-indigo-500 rounded-xl bg-slate-50 hover:bg-indigo-50/30 text-slate-600 hover:text-indigo-600 text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer">
                  {isCompressingImage ? (
                    <>
                      <Loader2 className="w-4 h-4 text-indigo-600 animate-spin" />
                      <span className="text-indigo-600 font-extrabold">Rasm siqilmoqda va tayyorlanmoqda...</span>
                    </>
                  ) : (
                    <>
                      <Upload className="w-3.5 h-3.5" />
                      <span>O'z rasmingizni yuklash (avtomatik optimallashtiriladi)</span>
                    </>
                  )}
                  <input 
                    type="file" 
                    accept="image/*" 
                    disabled={isCompressingImage}
                    onChange={handleImageFileUpload}
                    className="hidden" 
                  />
                </label>
              </div>

              {formBannerType === 'upload' && formBannerUrl && (
                <div className="relative rounded-xl overflow-hidden border border-slate-200 aspect-16/9 bg-slate-100 max-h-36">
                  <img src={formBannerUrl} alt="Uploaded preview" className="w-full h-full object-cover" />
                  <span className="absolute top-2 left-2 bg-emerald-600 text-white font-bold text-[10px] px-2 py-0.5 rounded shadow">
                    Yuklangan rasm faol (Optimallashtirilgan)
                  </span>
                </div>
              )}
            </div>

            {/* Error display */}
            {formError && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs font-bold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            {/* Action buttons */}
            <div className="pt-2 flex gap-3">
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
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
                <span>{editingLink ? "O'zgarishlarni saqlash" : "Linkni yaratish"}</span>
              </button>
            </div>
          </form>
        </div>
      </ModalOverlay>

      {/* Confirmation Modal for Delete */}
      <ConfirmModal
        isOpen={!!linkToDelete}
        onClose={() => setLinkToDelete(null)}
        onConfirm={async () => {
          if (linkToDelete) {
            await onDeleteLink(linkToDelete.id);
            setLinkToDelete(null);
          }
        }}
        title="Linkni o'chirish"
        message={`Haqiqatan ham "${linkToDelete?.title}" (/register/${linkToDelete?.slug}) ro'yxatdan o'tish linkini o'chirmoqchimisiz? Ushbu havolaga ulangan yangi tashriflar sahifani topa olmay qoladi.`}
        confirmLabel="Ha, o'chirilsin"
        variant="danger"
      />

      {/* Image Preview Modal for Banners */}
      <ImagePreviewModal
        isOpen={!!previewImageUrl}
        onClose={() => setPreviewImageUrl(null)}
        imageUrl={previewImageUrl?.url || null}
        title={previewImageUrl?.title}
        subtitle={previewImageUrl?.subtitle}
      />

    </div>
  );
}
