import React, { useState, useEffect, useMemo } from 'react';
import { 
  Student, StudentStatus, STATUS_OPTIONS, LEAD_SOURCES, Reminder, 
  Branch, AuthSession, SuperAdminConfig, DEFAULT_BRANCH_ID, DEFAULT_BRANCH_NAME, DEFAULT_ADMIN_CONFIG,
  Targetologist, TargetologLead, TargetologLeadStatus, RegistrationLink, StatisticsViewer,
  AppNotification
} from './types';
import { INITIAL_STUDENTS, INITIAL_REMINDERS } from './initialData';
import ExcelTable from './components/ExcelTable';
import TopStats from './components/TopStats';
import RemindersSection from './components/RemindersSection';
import BranchManagementModal from './components/BranchManagementModal';
import AuthLoginModal from './components/AuthLoginModal';
import DailyReportModal from './components/DailyReportModal';
import TargetologLeadsView from './components/TargetologLeadsView';
import RegistrationLandingPage from './components/RegistrationLandingPage';
import RegistrationLinksView from './components/RegistrationLinksView';
import NotificationBell from './components/NotificationBell';
import StudentDetailModal from './components/StudentDetailModal';
import ModalOverlay from './components/ModalOverlay';
import { 
  FileSpreadsheet, UserPlus, X, Calendar, User, Phone, Check, UserCheck, Clock, Trash2, Cloud, CloudOff, Loader2, BookOpen, GraduationCap, Tag, AlertTriangle, Download, RefreshCw, ShieldCheck, Lock, LogOut, Bell,
  Building2, ChevronDown, Sparkles, Share2, Bot, Target, Link as LinkIcon, BarChart3, Activity
} from 'lucide-react';
import { 
  collection, onSnapshot, doc, setDoc, updateDoc, deleteDoc, writeBatch, getDocs,
  query, where, limit, getDoc
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType, resolvedFirebaseConfig } from './firebase';
import { exportDailyStatsToExcel, exportWeeklyStatsToExcel, exportAllStudentsToExcel } from './utils/excelExporter';
import { compareStudentsNewestFirst } from './utils/dateUtils';
import { AdminLoginModal, AdminPanelModal } from './components/AdminPanel';
import { TelegramBotModal } from './components/TelegramBotModal';
import { playNotificationSound } from './utils/audioUtils';
import { showBrowserNotification } from './utils/browserNotification';
import { safeFetchJson } from './lib/api';
import defaultPromoBanner from './assets/images/magistr_promo_banner_1790488526595.webp';
import defaultIeltsBanner from './assets/images/magistr_ielts_banner_1790488540012.webp';

const LINK_CACHE_PREFIX = 'magistr_cached_link_v1_';

const CACHE_KEYS = {
  STUDENTS: 'magistr_cached_students_v3',
  REMINDERS: 'magistr_cached_reminders_v3',
  BRANCHES: 'magistr_cached_branches_v3',
  TARGETOLOG_LEADS: 'magistr_cached_targetolog_leads_v3',
  TARGETOLOGISTS: 'magistr_cached_targetologists_v3',
  REGISTRATION_LINKS: 'magistr_cached_registration_links_v3',
  STATISTICS_VIEWERS: 'magistr_cached_statistics_viewers_v3',
};

const FIRESTORE_UPGRADE_URL = `https://console.firebase.google.com/project/${resolvedFirebaseConfig.projectId}/firestore/databases/${resolvedFirebaseConfig.firestoreDatabaseId}/data?openUpgradeDialog=true`;

function getInitialPublicLink(rawSlug: string): RegistrationLink {
  const clean = rawSlug.trim();
  const lower = clean.toLowerCase();

  // 1. Instant check from local cache (0ms retrieval)
  try {
    const cachedStr = localStorage.getItem(`${LINK_CACHE_PREFIX}${clean}`) || localStorage.getItem(`${LINK_CACHE_PREFIX}${lower}`);
    if (cachedStr) {
      const parsed = JSON.parse(cachedStr);
      if (parsed && (parsed.slug || parsed.id)) {
        return parsed as RegistrationLink;
      }
    }
  } catch (e) {}

  // 2. High-fidelity instant inferrence so UI is NEVER blank and NEVER blocks
  const isIelts = lower.includes('ielts');
  const isKorean = lower.includes('koreys') || lower.includes('korean') || lower.includes('topik');
  const isRussian = lower.includes('rus') || lower.includes('russian');
  const isEnglish = lower.includes('ingliz') || lower.includes('english') || lower.includes('cefr');

  const course = isIelts 
    ? 'IELTS' 
    : (isKorean ? 'Koreys tili' : (isRussian ? 'Rus tili' : (isEnglish ? 'Ingliz tili' : 'IELTS')));

  const title = isIelts 
    ? 'IELTS 8+ Tayyorgarlik' 
    : `${course} kursi bo‘yicha qabul`;

  return {
    id: `instant-${lower}`,
    slug: clean,
    title,
    course,
    branchId: DEFAULT_BRANCH_ID,
    branchName: DEFAULT_BRANCH_NAME,
    targetologistId: 'targ-1',
    targetologistName: 'Bosh Targetolog',
    targetologistUsername: 'targetolog',
    bannerUrl: isIelts ? defaultIeltsBanner : defaultPromoBanner,
    createdAt: new Date().toISOString(),
    date: new Date().toISOString().split('T')[0],
    isActive: true,
    totalVisits: 0,
    totalSubmissions: 0
  };
}

export default function App() {
  // Core Database synced with real-time Firestore with offline localStorage persistence
  const [students, setStudents] = useState<Student[]>(() => {
    try {
      const stored = localStorage.getItem(CACHE_KEYS.STUDENTS);
      if (stored) return JSON.parse(stored);
    } catch (e) {}
    return [];
  });
  const [reminders, setReminders] = useState<Reminder[]>(() => {
    try {
      const stored = localStorage.getItem(CACHE_KEYS.REMINDERS);
      if (stored) return JSON.parse(stored);
    } catch (e) {}
    return [];
  });
  const [branches, setBranches] = useState<Branch[]>(() => {
    try {
      const stored = localStorage.getItem(CACHE_KEYS.BRANCHES);
      if (stored) return JSON.parse(stored);
    } catch (e) {}
    return [];
  });
  const [targetologLeads, setTargetologLeads] = useState<TargetologLead[]>(() => {
    try {
      const stored = localStorage.getItem(CACHE_KEYS.TARGETOLOG_LEADS);
      if (stored) return JSON.parse(stored);
    } catch (e) {}
    return [];
  });
  const [targetologists, setTargetologists] = useState<Targetologist[]>(() => {
    try {
      const stored = localStorage.getItem(CACHE_KEYS.TARGETOLOGISTS);
      if (stored) return JSON.parse(stored);
    } catch (e) {}
    return [];
  });
  const [registrationLinks, setRegistrationLinks] = useState<RegistrationLink[]>(() => {
    try {
      const stored = localStorage.getItem(CACHE_KEYS.REGISTRATION_LINKS);
      if (stored) return JSON.parse(stored);
    } catch (e) {}
    return [];
  });
  const [statisticsViewers, setStatisticsViewers] = useState<StatisticsViewer[]>(() => {
    try {
      const stored = localStorage.getItem(CACHE_KEYS.STATISTICS_VIEWERS);
      if (stored) return JSON.parse(stored);
    } catch (e) {}
    return [];
  });
  const [notifications, setNotifications] = useState<AppNotification[]>(() => {
    try {
      const stored = localStorage.getItem('magistr_cached_notifications_v1');
      if (stored) return JSON.parse(stored);
    } catch (e) {}
    return [];
  });
  const [loading, setLoading] = useState<boolean>(() => {
    try {
      const stored = localStorage.getItem(CACHE_KEYS.STUDENTS);
      if (stored && JSON.parse(stored).length > 0) return false;
    } catch (e) {}
    return true;
  });
  const [dbStatus, setDbStatus] = useState<'connecting' | 'online' | 'offline'>('connecting');
  const [isQuotaExceeded, setIsQuotaExceeded] = useState<boolean>(false);

  // Public registration landing page detection from Meta Ads
  const [publicLinkSlug, setPublicLinkSlug] = useState<string | null>(() => {
    try {
      const path = window.location.pathname;
      const match = path.match(/^\/register\/([^/?#]+)/i);
      if (match && match[1]) {
        return decodeURIComponent(match[1]).trim().replace(/\/+$/, '');
      }

      const params = new URLSearchParams(window.location.search);
      const q = params.get('register') || params.get('link') || params.get('reg');
      if (q) {
        return decodeURIComponent(q).trim().replace(/\/+$/, '');
      }

      const hash = window.location.hash;
      const hashMatch = hash.match(/^#\/?register\/([^/?#]+)/i);
      if (hashMatch && hashMatch[1]) {
        return decodeURIComponent(hashMatch[1]).trim().replace(/\/+$/, '');
      }
    } catch (e) {
      console.error("[MAGISTR_DEBUG] Error parsing registration URL:", e);
    }
    return null;
  });

  // Dedicated states for Public Link Resolution (instant 0ms render with background sync)
  const [publicMatchedLink, setPublicMatchedLink] = useState<RegistrationLink | null>(() => {
    return publicLinkSlug ? getInitialPublicLink(publicLinkSlug) : null;
  });
  const [isLinkSyncing, setIsLinkSyncing] = useState<boolean>(() => Boolean(publicLinkSlug));
  const [publicLinkErrorCode, setPublicLinkErrorCode] = useState<string | null>(null);
  const [publicLinkErrorMessage, setPublicLinkErrorMessage] = useState<string>('');
  const [showDebugDetails, setShowDebugDetails] = useState<boolean>(false);

  // Branch & Multi-Tenant Session State
  const [session, setSession] = useState<AuthSession | null>(() => {
    try {
      localStorage.removeItem('magistr_crm_session');
      const stored = sessionStorage.getItem('magistr_crm_session');
      if (stored) return JSON.parse(stored);
    } catch (e) {}
    return null;
  });

  const [showAuthModal, setShowAuthModal] = useState<boolean>(false);
  const [showBranchModal, setShowBranchModal] = useState<boolean>(false);
  const [selectedBranchFilter, setSelectedBranchFilter] = useState<string>('all');
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);

  // Admin panel state & Auth
  const [isAdminLoggedIn, setIsAdminLoggedIn] = useState<boolean>(() => {
    return session?.role === 'superadmin';
  });
  const [showAdminLoginModal, setShowAdminLoginModal] = useState<boolean>(false);
  const [showAdminPanelModal, setShowAdminPanelModal] = useState<boolean>(false);
  const [showTelegramBotModal, setShowTelegramBotModal] = useState<boolean>(false);
  const [telegramBotStatus, setTelegramBotStatus] = useState<{
    isActive: boolean;
    hasToken: boolean;
    hasRahbarId: boolean;
    botUsername?: string;
  } | null>(null);

  // Sync Telegram Bot Status periodically
  useEffect(() => {
    const fetchStatus = async () => {
      const res = await safeFetchJson<any>('/api/telegram/status');
      if (res.ok && res.data) {
        setTelegramBotStatus({
          isActive: !!res.data.isActive,
          hasToken: !!res.data.botTokenConfigured,
          hasRahbarId: !!(res.data.usersCount > 0),
          botUsername: res.data.botUsername
        });
      }
    };

    fetchStatus();
    const timer = setInterval(fetchStatus, 15000);
    return () => clearInterval(timer);
  }, []);

  // Dynamic Super Admin Credentials (synced with Firestore system_settings/superadmin)
  const [adminConfig, setAdminConfig] = useState<SuperAdminConfig>(() => {
    try {
      const stored = localStorage.getItem('magistr_admin_config');
      if (stored) return JSON.parse(stored);
    } catch (e) {}
    return DEFAULT_ADMIN_CONFIG;
  });

  // Sync session with isAdminLoggedIn
  useEffect(() => {
    setIsAdminLoggedIn(session?.role === 'superadmin');
    try {
      if (session) {
        sessionStorage.setItem('magistr_crm_session', JSON.stringify(session));
      } else {
        sessionStorage.removeItem('magistr_crm_session');
      }
    } catch (e) {}
  }, [session]);

  const handleLoginSuccess = (newSession: AuthSession) => {
    setSession(newSession);
    if (newSession.role === 'superadmin') {
      setIsAdminLoggedIn(true);
      sessionStorage.setItem('magistr_admin_logged_in', 'true');
      setActiveMainTab('murojaatlar');
    } else if (newSession.role === 'targetolog') {
      setIsAdminLoggedIn(false);
      sessionStorage.removeItem('magistr_admin_logged_in');
      setActiveMainTab('targetolog_lidlari');
    } else {
      setIsAdminLoggedIn(false);
      sessionStorage.removeItem('magistr_admin_logged_in');
      setSelectedBranchFilter(newSession.branchId || DEFAULT_BRANCH_ID);
      setActiveMainTab('murojaatlar');
    }
    setShowAuthModal(false);
  };

  const handleLogout = () => {
    sessionStorage.removeItem('magistr_admin_logged_in');
    sessionStorage.removeItem('magistr_crm_session');
    localStorage.removeItem('magistr_crm_session');
    setIsAdminLoggedIn(false);
    setShowAdminPanelModal(false);
    setShowBranchModal(false);
    setShowAuthModal(false);
    setSession(null);
  };

  // Dynamic Admin login handler
  const handleAdminLogin = (u: string, p: string): boolean => {
    const targetUser = (adminConfig?.username || DEFAULT_ADMIN_CONFIG.username).trim().toLowerCase();
    const targetPass = (adminConfig?.password || DEFAULT_ADMIN_CONFIG.password).trim();
    if (u.trim().toLowerCase() === targetUser && p.trim() === targetPass) {
      handleLoginSuccess({ role: 'superadmin', username: adminConfig?.username || DEFAULT_ADMIN_CONFIG.username });
      setShowAdminLoginModal(false);
      setShowAdminPanelModal(true);
      return true;
    }
    return false;
  };

  const handleAdminLogout = () => {
    handleLogout();
  };

  const handleUpdateAdminConfig = async (newConfig: SuperAdminConfig): Promise<boolean> => {
    try {
      const configRef = doc(db, 'system_settings', 'superadmin');
      await setDoc(configRef, newConfig, { merge: true });
      setAdminConfig(newConfig);
      try {
        localStorage.setItem('magistr_admin_config', JSON.stringify(newConfig));
      } catch (e) {}
      if (session?.role === 'superadmin') {
        setSession({ ...session, username: newConfig.username });
      }
      return true;
    } catch (err) {
      console.error("Super Admin sozlamalarini saqlashda xatolik:", err);
      // Fallback local persistence
      setAdminConfig(newConfig);
      try {
        localStorage.setItem('magistr_admin_config', JSON.stringify(newConfig));
      } catch (e) {}
      if (session?.role === 'superadmin') {
        setSession({ ...session, username: newConfig.username });
      }
      return true;
    }
  };

  // Clear data confirmation modal state
  const [showClearModal, setShowClearModal] = useState<boolean>(false);
  const [isClearing, setIsClearing] = useState<boolean>(false);

  // Top Statistics & Reminders Filter state
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<string>('all');
  const [showRemindersPanel, setShowRemindersPanel] = useState<boolean>(true);
  const [activeMainTab, setActiveMainTab] = useState<'murojaatlar' | 'eslatmalar' | 'targetolog_lidlari' | 'targetolog_linklari'>(() => {
    return session?.role === 'targetolog' ? 'targetolog_lidlari' : 'murojaatlar';
  });

  useEffect(() => {
    if (session?.role === 'targetolog') {
      if (activeMainTab !== 'targetolog_lidlari' && activeMainTab !== 'targetolog_linklari') {
        setActiveMainTab('targetolog_lidlari');
      }
    } else if (session?.role === 'branch') {
      if (activeMainTab === 'targetolog_linklari') {
        setActiveMainTab('murojaatlar');
      }
    }
  }, [session, activeMainTab]);

  // Real-time clock state
  const [currentTime, setCurrentTime] = useState<string>("");

  // Daily Report Modal state
  const [showDailyReportModal, setShowDailyReportModal] = useState<boolean>(false);

  // Student modal manual addition state
  const [showStudentModal, setShowStudentModal] = useState(false);
  const [studentToDelete, setStudentToDelete] = useState<Student | null>(null);
  const [newStudent, setNewStudent] = useState<Omit<Student, 'id'>>({
    name: '',
    age: 16,
    phone: '',
    phone2: '',
    subject: '',
    teacher: '',
    group: '',
    regDate: new Date().toISOString().split('T')[0],
    status: '🟡 Yangi murojaat',
    comment: '',
    source: 'Telegram'
  });
  const [modalSource, setModalSource] = useState<string>('Telegram');
  const [modalCustomSource, setModalCustomSource] = useState<string>('');
  const [modalBranchId, setModalBranchId] = useState<string>(DEFAULT_BRANCH_ID);

  useEffect(() => {
    if (session?.role === 'branch' && session.branchId) {
      setModalBranchId(session.branchId);
    } else if (selectedBranchFilter !== 'all') {
      setModalBranchId(selectedBranchFilter);
    } else {
      setModalBranchId(DEFAULT_BRANCH_ID);
    }
  }, [session, selectedBranchFilter]);

  // Load and listen to Firestore real-time updates for Students (CRM only)
  useEffect(() => {
    if (publicLinkSlug) {
      setLoading(false);
      return;
    }

    const colRef = collection(db, 'students');
    const unsubscribe = onSnapshot(colRef, (snapshot) => {
      const list: Student[] = [];
      snapshot.forEach((docSnap) => {
        list.push(docSnap.data() as Student);
      });
      
      // Strict newest first: eng yangi qo'shilgan o'quvchi doimo eng tepada
      list.sort(compareStudentsNewestFirst);
      setStudents(list);
      try {
        localStorage.setItem(CACHE_KEYS.STUDENTS, JSON.stringify(list));
      } catch (e) {}
      setLoading(false);
      setDbStatus('online');
      setIsQuotaExceeded(false);
    }, (error) => {
      const isQuota = error?.message?.toLowerCase().includes('quota') || String(error).toLowerCase().includes('quota');
      if (isQuota) {
        setIsQuotaExceeded(true);
        console.warn("Firestore students subscription: Daily read quota exceeded. Running in offline cache mode.");
      } else {
        console.error("Firestore real-time subscription error: ", error);
      }
      setDbStatus('offline');
      setLoading(false);
    });

    return () => unsubscribe();
  }, [publicLinkSlug]);

  // Load and listen to Firestore real-time updates for Reminders (CRM only)
  useEffect(() => {
    if (publicLinkSlug) return;

    const colRef = collection(db, 'reminders');
    const unsubscribe = onSnapshot(colRef, (snapshot) => {
      const list: Reminder[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data() as Reminder;
        // Automatically purge any legacy demo/sample reminders from Firestore
        if (
          docSnap.id.startsWith('rem-') ||
          data.id?.startsWith('rem-') ||
          data.studentName === 'Jasurbek Alimov' ||
          data.studentName === 'Malika Sharipova' ||
          data.studentName === 'Sardor Komilov'
        ) {
          deleteDoc(doc(db, 'reminders', docSnap.id)).catch(() => {});
        } else {
          list.push(data);
        }
      });
      
      setReminders(list);
      try {
        localStorage.setItem(CACHE_KEYS.REMINDERS, JSON.stringify(list));
      } catch (e) {}
      setIsQuotaExceeded(false);
    }, (error) => {
      const isQuota = error?.message?.toLowerCase().includes('quota') || String(error).toLowerCase().includes('quota');
      if (isQuota) {
        setIsQuotaExceeded(true);
        console.warn("Firestore reminders subscription: Daily read quota exceeded.");
      } else {
        console.error("Firestore reminders subscription error: ", error);
      }
    });

    return () => unsubscribe();
  }, [publicLinkSlug]);

  // Load and listen to Firestore real-time updates for Branches (CRM only)
  useEffect(() => {
    if (publicLinkSlug) return;

    const colRef = collection(db, 'branches');
    const unsubscribe = onSnapshot(colRef, async (snapshot) => {
      const list: Branch[] = [];
      snapshot.forEach((docSnap) => {
        list.push({ ...docSnap.data(), id: docSnap.id } as Branch);
      });

      if (list.length === 0) {
        const defaultBranch: Branch = {
          id: DEFAULT_BRANCH_ID,
          name: DEFAULT_BRANCH_NAME,
          username: 'guliston1',
          password: '7777',
          isActive: true,
          createdAt: new Date().toISOString().split('T')[0],
          address: 'Guliston shahri'
        };
        try {
          await setDoc(doc(db, 'branches', DEFAULT_BRANCH_ID), defaultBranch);
        } catch (e) {
          console.error("Default branch initialization error:", e);
        }
        setBranches([defaultBranch]);
        try {
          localStorage.setItem(CACHE_KEYS.BRANCHES, JSON.stringify([defaultBranch]));
        } catch (e) {}
      } else {
        setBranches(list);
        try {
          localStorage.setItem(CACHE_KEYS.BRANCHES, JSON.stringify(list));
        } catch (e) {}
      }
      setIsQuotaExceeded(false);
    }, (error) => {
      const isQuota = error?.message?.toLowerCase().includes('quota') || String(error).toLowerCase().includes('quota');
      if (isQuota) {
        setIsQuotaExceeded(true);
        console.warn("Firestore branches subscription: Daily read quota exceeded.");
      } else {
        console.error("Firestore branches subscription error: ", error);
      }
    });

    return () => unsubscribe();
  }, [publicLinkSlug]);

  // Load and listen to Firestore real-time updates for Super Admin Credentials (CRM only)
  useEffect(() => {
    if (publicLinkSlug) return;

    const unsub = onSnapshot(doc(db, 'system_settings', 'superadmin'), (snap) => {
      if (snap.exists()) {
        const data = snap.data() as SuperAdminConfig;
        if (data.username && data.password) {
          setAdminConfig(data);
          try {
            localStorage.setItem('magistr_admin_config', JSON.stringify(data));
          } catch (e) {}
        }
      }
    }, (error) => {
      const isQuota = error?.message?.toLowerCase().includes('quota') || String(error).toLowerCase().includes('quota');
      if (isQuota) {
        setIsQuotaExceeded(true);
      } else {
        console.error("Firestore system_settings subscription error: ", error);
      }
    });

    return () => unsub();
  }, [publicLinkSlug]);

  // Load and listen to Firestore real-time updates for Targetolog Leads (CRM only)
  useEffect(() => {
    if (publicLinkSlug) return;

    const colRef = collection(db, 'targetolog_leads');
    const unsubscribe = onSnapshot(colRef, (snapshot) => {
      const list: TargetologLead[] = [];
      snapshot.forEach((docSnap) => {
        list.push({ ...docSnap.data(), id: docSnap.id } as TargetologLead);
      });
      // Sort newest first
      list.sort((a, b) => {
        const timeA = new Date(a.createdAt || a.date).getTime();
        const timeB = new Date(b.createdAt || b.date).getTime();
        return timeB - timeA;
      });
      setTargetologLeads(list);
      try {
        localStorage.setItem(CACHE_KEYS.TARGETOLOG_LEADS, JSON.stringify(list));
      } catch (e) {}
      setIsQuotaExceeded(false);
    }, (error) => {
      const isQuota = error?.message?.toLowerCase().includes('quota') || String(error).toLowerCase().includes('quota');
      if (isQuota) {
        setIsQuotaExceeded(true);
        console.warn("Firestore targetolog_leads subscription: Daily read quota exceeded.");
      } else {
        console.error("Firestore targetolog_leads subscription error: ", error);
      }
    });

    return () => unsubscribe();
  }, [publicLinkSlug]);

  // Automatic sync: Mavjud bo'lgan target lidlarini avtomatik Murojaatlar bazasiga biriktirish va statuslarini sinxronlashtirish
  useEffect(() => {
    if (loading || targetologLeads.length === 0) return;

    const missingLeads = targetologLeads.filter(
      lead => !students.some(s => s.id === lead.id || s.targetLeadId === lead.id)
    );

    // Also check leads whose status in targetolog_leads does not match students table (e.g. 'Rad etdi' vs '🔴 Rad etdi')
    const outOfSyncLeads = targetologLeads.filter(lead => {
      const matched = students.find(s => s.id === lead.id || s.targetLeadId === lead.id);
      if (!matched) return false;
      if (lead.status === 'Rad etdi' && matched.status !== '🔴 Rad etdi') return true;
      if (lead.status === 'Yangi' && matched.status === '🔴 Rad etdi') return true;
      return false;
    });

    if (missingLeads.length > 0 || outOfSyncLeads.length > 0) {
      const batch = writeBatch(db);

      missingLeads.forEach(lead => {
        const isApproved = lead.status === 'O‘qishga qoldi' || lead.adminConfirmed;
        const isRejected = lead.status === 'Rad etdi';
        const studentDoc: Record<string, any> = {
          id: lead.id,
          targetLeadId: lead.id,
          name: lead.name || '',
          age: 16,
          phone: lead.phone || '',
          phone2: lead.phone || '',
          subject: lead.subject || '',
          teacher: '',
          group: '',
          regDate: lead.date || lead.createdAt?.split('T')[0] || new Date().toISOString().split('T')[0],
          registeredAt: lead.createdAt || new Date().toISOString(),
          source: 'Instagram',
          status: isRejected ? '🔴 Rad etdi' : (isApproved ? '🟢 O‘qishga qoldi' : '🟡 Yangi murojaat'),
          targetStatusState: isApproved ? 'ready_for_status' : (isRejected ? 'status_assigned' : 'pending_admin'),
          adminConfirmed: !!isApproved,
          callStatus: isRejected ? '🔴 Ko‘tarmadi' : undefined,
          branchId: lead.branchId || DEFAULT_BRANCH_ID,
          branchName: lead.branchName || DEFAULT_BRANCH_NAME,
          targetologistId: lead.targetologistId || '',
          targetologistName: lead.targetologistName || '',
          comment: lead.comment ? `[Targetolog: ${lead.targetologistName}]: ${lead.comment}` : `[Targetolog: ${lead.targetologistName || 'Targetolog'}]`
        };
        batch.set(doc(db, 'students', lead.id), cleanFirestoreData(studentDoc));
      });

      outOfSyncLeads.forEach(lead => {
        const studentRef = doc(db, 'students', lead.id);
        if (lead.status === 'Rad etdi') {
          batch.update(studentRef, {
            status: '🔴 Rad etdi',
            targetStatusState: 'status_assigned',
            callStatus: '🔴 Ko‘tarmadi'
          });
        } else if (lead.status === 'Yangi') {
          batch.update(studentRef, {
            status: '🟡 Yangi murojaat',
            targetStatusState: 'pending_admin'
          });
        }
      });

      batch.commit().catch(e => console.warn("Auto-sync target leads error:", e));
    }
  }, [targetologLeads, students, loading]);

  // Load and listen to Firestore real-time updates for Targetologists (CRM only)
  useEffect(() => {
    if (publicLinkSlug) return;

    const colRef = collection(db, 'targetologists');
    const unsubscribe = onSnapshot(colRef, async (snapshot) => {
      const list: Targetologist[] = [];
      snapshot.forEach((docSnap) => {
        list.push({ ...docSnap.data(), id: docSnap.id } as Targetologist);
      });

      if (list.length === 0) {
        const defaultTargetologist: Targetologist = {
          id: 'targ-1',
          name: 'Bosh Targetolog',
          username: 'targetolog',
          password: '7777',
          isActive: true,
          createdAt: new Date().toISOString().split('T')[0]
        };
        try {
          await setDoc(doc(db, 'targetologists', 'targ-1'), defaultTargetologist);
        } catch (e) {
          console.error("Default targetologist initialization error:", e);
        }
        setTargetologists([defaultTargetologist]);
        try {
          localStorage.setItem(CACHE_KEYS.TARGETOLOGISTS, JSON.stringify([defaultTargetologist]));
        } catch (e) {}
      } else {
        setTargetologists(list);
        try {
          localStorage.setItem(CACHE_KEYS.TARGETOLOGISTS, JSON.stringify(list));
        } catch (e) {}
      }
      setIsQuotaExceeded(false);
    }, (error) => {
      const isQuota = error?.message?.toLowerCase().includes('quota') || String(error).toLowerCase().includes('quota');
      if (isQuota) {
        setIsQuotaExceeded(true);
        console.warn("Firestore targetologists subscription: Daily read quota exceeded.");
      } else {
        console.error("Firestore targetologists subscription error: ", error);
      }
    });

    return () => unsubscribe();
  }, [publicLinkSlug]);

  // Load and listen to Firestore real-time updates for Registration Links (CRM only)
  useEffect(() => {
    if (publicLinkSlug) return;

    const colRef = collection(db, 'registration_links');
    const unsubscribe = onSnapshot(colRef, async (snapshot) => {
      const list: RegistrationLink[] = [];
      snapshot.forEach((docSnap) => {
        list.push({ ...docSnap.data(), id: docSnap.id } as RegistrationLink);
      });

      if (list.length === 0) {
        const sampleLink: RegistrationLink = {
          id: 'RL-1001',
          slug: 'ielts-85',
          title: 'IELTS 8+ Tayyorgarlik',
          course: 'IELTS',
          branchId: DEFAULT_BRANCH_ID,
          branchName: DEFAULT_BRANCH_NAME,
          targetologistId: 'targ-1',
          targetologistName: 'Bosh Targetolog',
          targetologistUsername: 'targetolog',
          bannerUrl: defaultIeltsBanner,
          createdAt: new Date().toISOString(),
          date: new Date().toISOString().split('T')[0],
          isActive: true,
          totalVisits: 0,
          totalSubmissions: 0
        };
        try {
          await setDoc(doc(db, 'registration_links', 'RL-1001'), sampleLink);
        } catch (e) {
          console.error("Default registration link init error:", e);
        }
        setRegistrationLinks([sampleLink]);
        try {
          localStorage.setItem(CACHE_KEYS.REGISTRATION_LINKS, JSON.stringify([sampleLink]));
        } catch (e) {}
      } else {
        list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        setRegistrationLinks(list);
        try {
          localStorage.setItem(CACHE_KEYS.REGISTRATION_LINKS, JSON.stringify(list));
        } catch (e) {}
      }
      setIsQuotaExceeded(false);
    }, (error) => {
      const isQuota = error?.message?.toLowerCase().includes('quota') || String(error).toLowerCase().includes('quota');
      if (isQuota) {
        setIsQuotaExceeded(true);
        console.warn("Firestore registration_links subscription: Daily read quota exceeded.");
      } else {
        console.error("Firestore registration_links subscription error: ", error);
      }
    });

    return () => unsubscribe();
  }, [publicLinkSlug]);

  // Load and listen to Firestore real-time updates for Statistics Viewers (CRM only)
  useEffect(() => {
    if (publicLinkSlug) return;

    const colRef = collection(db, 'statistics_viewers');
    const unsubscribe = onSnapshot(colRef, (snapshot) => {
      const list: StatisticsViewer[] = [];
      snapshot.forEach((docSnap) => {
        list.push({ ...docSnap.data(), id: docSnap.id } as StatisticsViewer);
      });

      list.sort((a, b) => new Date(b.createdAt || '').getTime() - new Date(a.createdAt || '').getTime());
      setStatisticsViewers(list);
      try {
        localStorage.setItem(CACHE_KEYS.STATISTICS_VIEWERS, JSON.stringify(list));
      } catch (e) {}
      setIsQuotaExceeded(false);
    }, (error) => {
      const isQuota = error?.message?.toLowerCase().includes('quota') || String(error).toLowerCase().includes('quota');
      if (isQuota) {
        setIsQuotaExceeded(true);
        console.warn("Firestore statistics_viewers subscription: Daily read quota exceeded.");
      } else {
        console.error("Firestore statistics_viewers subscription error: ", error);
      }
    });

    return () => unsubscribe();
  }, [publicLinkSlug]);

  // Load and listen to Firestore real-time updates for Notifications (CRM only)
  useEffect(() => {
    if (publicLinkSlug) return;

    let isFirstLoad = true;
    const colRef = collection(db, 'notifications');
    const unsubscribe = onSnapshot(colRef, (snapshot) => {
      const list: AppNotification[] = [];
      const newIncoming: AppNotification[] = [];

      snapshot.docChanges().forEach((change) => {
        if (change.type === 'added') {
          const item = change.doc.data() as AppNotification;
          if (!isFirstLoad && !item.read) {
            newIncoming.push(item);
          }
        }
      });

      snapshot.forEach((docSnap) => {
        list.push({ ...docSnap.data(), id: docSnap.id } as AppNotification);
      });

      // Sort newest first
      list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

      setNotifications(list);
      try {
        localStorage.setItem('magistr_cached_notifications_v1', JSON.stringify(list));
      } catch (e) {}

      // Play audio chime and display OS browser pop-up for newly incoming notifications
      if (!isFirstLoad && newIncoming.length > 0) {
        const latest = newIncoming[0];
        const soundType = latest.type === 'student_registered' ? 'success' : latest.type === 'unhandled_lead' ? 'reminder' : 'alert';
        playNotificationSound(soundType);

        showBrowserNotification({
          title: latest.title,
          body: latest.message,
          tag: latest.id,
          onClick: () => {
            if (latest.studentId) {
              const matched = students.find(s => s.id === latest.studentId || s.targetLeadId === latest.studentId);
              if (matched) setSelectedStudent(matched);
            }
          }
        });
      }

      isFirstLoad = false;
    }, (error) => {
      console.warn("Firestore notifications subscription warning:", error);
    });

    return () => unsubscribe();
  }, [publicLinkSlug, students]);

  // Dedicated Effect: Public Registration Link Lookup with parallel query, caching, and instant render
  useEffect(() => {
    if (!publicLinkSlug) {
      setIsLinkSyncing(false);
      return;
    }

    const cleanSlug = publicLinkSlug.trim();
    const lowerSlug = cleanSlug.toLowerCase();

    console.log("[MAGISTR_DEBUG] =========================================");
    console.log("[MAGISTR_DEBUG] Registration slug:", cleanSlug);
    console.log("[MAGISTR_DEBUG] Background syncing link document from Firestore...");

    let isSubscribed = true;

    async function loadLink() {
      setIsLinkSyncing(true);
      try {
        const colRef = collection(db, 'registration_links');

        // Parallel Query Execution (Single network roundtrip!)
        const queryPromises: Promise<any>[] = [
          getDocs(query(colRef, where('slug', '==', cleanSlug), limit(1))),
          getDoc(doc(db, 'registration_links', cleanSlug))
        ];
        if (lowerSlug !== cleanSlug) {
          queryPromises.push(getDocs(query(colRef, where('slug', '==', lowerSlug), limit(1))));
        }

        const results = await Promise.allSettled(queryPromises);
        let matched: RegistrationLink | null = null;

        // Check exact slug query result
        if (results[0].status === 'fulfilled' && !results[0].value.empty) {
          const docSnap = results[0].value.docs[0];
          matched = { ...docSnap.data(), id: docSnap.id } as RegistrationLink;
          console.log("[MAGISTR_DEBUG] Matched via parallel exact slug query:", matched.slug);
        }

        // Check doc ID get result
        if (!matched && results[1].status === 'fulfilled' && results[1].value.exists()) {
          matched = { ...results[1].value.data(), id: results[1].value.id } as RegistrationLink;
          console.log("[MAGISTR_DEBUG] Matched via parallel doc ID lookup:", matched.id);
        }

        // Check lowercase query result
        if (!matched && results[2] && results[2].status === 'fulfilled' && !results[2].value.empty) {
          const docSnap = results[2].value.docs[0];
          matched = { ...docSnap.data(), id: docSnap.id } as RegistrationLink;
          console.log("[MAGISTR_DEBUG] Matched via parallel lowercase slug query:", matched.slug);
        }

        // Default starter link fallback for "ielts-85" if collection is fresh
        if (!matched && (lowerSlug === 'ielts-85' || lowerSlug === 'rl-1001')) {
          const sampleLink: RegistrationLink = {
            id: 'RL-1001',
            slug: 'ielts-85',
            title: 'IELTS 8+ Tayyorgarlik',
            course: 'IELTS',
            branchId: DEFAULT_BRANCH_ID,
            branchName: DEFAULT_BRANCH_NAME,
            targetologistId: 'targ-1',
            targetologistName: 'Bosh Targetolog',
            targetologistUsername: 'targetolog',
            bannerUrl: defaultIeltsBanner,
            createdAt: new Date().toISOString(),
            date: new Date().toISOString().split('T')[0],
            isActive: true,
            totalVisits: 1,
            totalSubmissions: 0
          };
          try {
            await setDoc(doc(db, 'registration_links', 'RL-1001'), sampleLink);
            matched = sampleLink;
          } catch (seedErr) {
            matched = sampleLink;
          }
        }

        if (!isSubscribed) return;

        if (!matched) {
          console.warn("[MAGISTR_DEBUG] Query result: LINK_NOT_FOUND for slug:", cleanSlug);
          setPublicLinkErrorCode('LINK_NOT_FOUND');
          setPublicLinkErrorMessage(`«${cleanSlug}» havolasi topilmadi. Havola nomi yoki manzilini tekshiring.`);
          setIsLinkSyncing(false);
          return;
        }

        // Active status check
        if (matched.isActive === false) {
          console.warn("[MAGISTR_DEBUG] Query result: LINK_INACTIVE for slug:", cleanSlug);
          setPublicLinkErrorCode('LINK_INACTIVE');
          setPublicLinkErrorMessage("Ushbu ro‘yxatdan o‘tish kampaniyasi to‘xtatilgan yoki faol emas.");
          setPublicMatchedLink(matched);
          setIsLinkSyncing(false);
          return;
        }

        // Expiration check (only if explicitly set)
        if ((matched as any).expiresAt) {
          const expiryTime = new Date((matched as any).expiresAt).getTime();
          const nowTime = Date.now();
          if (!isNaN(expiryTime) && nowTime > expiryTime) {
            console.warn("[MAGISTR_DEBUG] Query result: EXPIRED_LINK for slug:", cleanSlug);
            setPublicLinkErrorCode('EXPIRED_LINK');
            setPublicLinkErrorMessage(`Ushbu ro‘yxatdan o‘tish muddati yakunlangan (${new Date((matched as any).expiresAt).toLocaleDateString('uz-UZ')}).`);
            setPublicMatchedLink(matched);
            setIsLinkSyncing(false);
            return;
          }
        }

        console.log("[MAGISTR_DEBUG] Link ready and cached! Course:", matched.course, "Branch:", matched.branchName);
        console.log("[MAGISTR_DEBUG] =========================================");
        
        // Update state & cache
        setPublicMatchedLink(matched);
        setPublicLinkErrorCode(null);
        setPublicLinkErrorMessage('');
        setIsLinkSyncing(false);

        try {
          localStorage.setItem(`${LINK_CACHE_PREFIX}${cleanSlug}`, JSON.stringify(matched));
          localStorage.setItem(`${LINK_CACHE_PREFIX}${lowerSlug}`, JSON.stringify(matched));
        } catch (e) {}

        // Increment visit count asynchronously in Firestore
        try {
          const docRef = doc(db, 'registration_links', matched.id);
          updateDoc(docRef, {
            totalVisits: (matched.totalVisits || 0) + 1
          }).catch(() => {});
        } catch (e) {}

      } catch (err: any) {
        if (!isSubscribed) return;
        setIsLinkSyncing(false);
        const errMsg = err?.message || String(err);
        const isQuota = errMsg.toLowerCase().includes('quota');
        if (isQuota) {
          console.warn("[MAGISTR_DEBUG] Firestore daily read quota reached during link lookup. Using instant local template.");
          setIsQuotaExceeded(true);
          setPublicLinkErrorCode(null);
          setPublicLinkErrorMessage('');
          return;
        }

        console.error("[MAGISTR_DEBUG] Firestore query error during link lookup:", err);
        if (
          errMsg.includes('permission-denied') || 
          errMsg.includes('PERMISSION_DENIED') || 
          errMsg.includes('Missing or insufficient permissions')
        ) {
          setPublicLinkErrorCode('FIREBASE_PERMISSION_DENIED');
          setPublicLinkErrorMessage("Firebase Security Rules xatosi: Ro'yxatdan o'tish linkini o'qish uchun ruxsat berilmagan.");
        } else if (errMsg.includes('offline') || errMsg.includes('unavailable')) {
          setPublicLinkErrorCode('FIREBASE_CONFIG_ERROR');
          setPublicLinkErrorMessage("Firebase serveriga ulanib bo'lmadi. Aloqani tekshiring.");
        } else {
          setPublicLinkErrorCode('FIREBASE_CONFIG_ERROR');
          setPublicLinkErrorMessage(errMsg);
        }
      }
    }

    loadLink();

    return () => {
      isSubscribed = false;
    };
  }, [publicLinkSlug]);

  // Utility to remove undefined fields before sending to Firestore
  const cleanFirestoreData = (data: Record<string, any>): Record<string, any> => {
    const result: Record<string, any> = {};
    for (const [key, value] of Object.entries(data)) {
      if (value !== undefined) {
        result[key] = value;
      }
    }
    return result;
  };

  // Targetolog Leads CRUD Handlers
  const handleAddTargetologLead = async (
    data: Omit<TargetologLead, 'id' | 'createdAt' | 'status' | 'date'>
  ): Promise<boolean> => {
    try {
      const nowIso = new Date().toISOString();
      const todayYMD = nowIso.split('T')[0];
      const leadId = `TL-${Date.now()}`;

      if (!data.branchId) {
        alert("Filialni tanlang! Filialsiz lid saqlanmaydi.");
        return false;
      }

      const branchId = data.branchId;
      const bObj = branches.find(b => b.id === branchId);
      const branchName = data.branchName || bObj?.name || branchId;

      // 1. Targetolog lid yozuvi (Target bo'limi uchun)
      const newLead: Record<string, any> = {
        id: leadId,
        name: data.name.trim(),
        phone: data.phone.trim(),
        subject: data.subject.trim(),
        branchId,
        branchName,
        createdAt: nowIso,
        date: todayYMD,
        status: 'Yangi',
        targetStatusState: 'pending_admin',
        adminConfirmed: false,
        source: 'Instagram',
        targetologistId: data.targetologistId,
        targetologistName: data.targetologistName,
        targetologistUsername: data.targetologistUsername || ''
      };
      if (data.comment && data.comment.trim()) {
        newLead.comment = data.comment.trim();
      }

      // 2. CRM Murojaatlar yozuvi (Bitta lid, bitta noyob ID, avtomatik sinxron)
      const newStudent: Record<string, any> = {
        id: leadId,
        targetLeadId: leadId,
        name: data.name.trim(),
        age: 16,
        phone: data.phone.trim(),
        phone2: data.phone.trim(),
        subject: data.subject.trim(),
        teacher: '',
        group: '',
        regDate: todayYMD,
        registeredAt: nowIso,
        source: 'Instagram',
        status: '🟡 Yangi murojaat',
        targetStatusState: 'pending_admin', // Admin tasdiqlashini kutmoqda (status bloklangan)
        adminConfirmed: false,
        branchId,
        branchName,
        targetologistId: data.targetologistId,
        targetologistName: data.targetologistName,
        comment: data.comment ? `[Targetolog: ${data.targetologistName}]: ${data.comment.trim()}` : `[Targetolog: ${data.targetologistName}]`
      };

      const batch = writeBatch(db);
      batch.set(doc(db, 'targetolog_leads', leadId), cleanFirestoreData(newLead));
      batch.set(doc(db, 'students', leadId), cleanFirestoreData(newStudent));

      // Barcha adminlarga «Yangi murojaat» bildirishnomasi
      const notifId = `notif_new_${leadId}`;
      const newNotif: AppNotification = {
        id: notifId,
        type: 'new_lead',
        title: 'Yangi murojaat',
        message: `Yangi murojaat kelib tushdi. Ism: ${newLead.name}. Telefon: ${newLead.phone}. Manba: Instagram. Filial: ${branchName}.`,
        studentId: leadId,
        branchId,
        branchName,
        course: newLead.subject,
        source: 'Instagram',
        read: false,
        createdAt: nowIso
      };
      batch.set(doc(db, 'notifications', notifId), cleanFirestoreData(newNotif));

      await batch.commit();

      return true;
    } catch (err) {
      console.error("Error adding targetolog lead:", err);
      handleFirestoreError(err, OperationType.CREATE, 'targetolog_leads');
      return false;
    }
  };

  const handleUpdateTargetologLead = async (
    id: string, 
    fields: Partial<TargetologLead>
  ): Promise<boolean> => {
    try {
      const cleanedFields = cleanFirestoreData(fields);
      await updateDoc(doc(db, 'targetolog_leads', id), cleanedFields);

      // If status, name, phone, subject, or branch changed, sync to student doc too
      const linkedStudent = students.find(s => s.id === id || s.targetLeadId === id);
      if (linkedStudent) {
        const studentSync: Partial<Student> = {};
        if (fields.name) studentSync.name = fields.name;
        if (fields.phone) {
          studentSync.phone = fields.phone;
          studentSync.phone2 = fields.phone;
        }
        if (fields.subject) studentSync.subject = fields.subject;
        if (fields.branchId) {
          studentSync.branchId = fields.branchId;
          studentSync.branchName = fields.branchName;
        }
        if (fields.status) {
          if (fields.status === 'Rad etdi') {
            studentSync.status = '🔴 Rad etdi';
            studentSync.targetStatusState = 'status_assigned';
            studentSync.callStatus = '🔴 Ko‘tarmadi';
          } else if (fields.status === 'Yangi') {
            studentSync.status = '🟡 Yangi murojaat';
            studentSync.targetStatusState = 'pending_admin';
          } else if (fields.status === 'Keyinroq keladi') {
            studentSync.status = '⚪️ Keyinroq keladi';
            studentSync.targetStatusState = 'status_assigned';
          } else if (fields.status === 'Ko‘tarmadi') {
            studentSync.callStatus = '🔴 Ko‘tarmadi';
          }
        }
        if (Object.keys(studentSync).length > 0) {
          await updateDoc(doc(db, 'students', linkedStudent.id), cleanFirestoreData(studentSync));
        }
      }

      return true;
    } catch (err) {
      console.error("Error updating targetolog lead:", err);
      handleFirestoreError(err, OperationType.UPDATE, `targetolog_leads/${id}`);
      return false;
    }
  };

  const handleDeleteTargetologLead = async (id: string): Promise<boolean> => {
    try {
      const batch = writeBatch(db);
      batch.delete(doc(db, 'targetolog_leads', id));

      // Also clean corresponding linked student in Murojaatlar
      const linkedStudent = students.find(s => s.id === id || s.targetLeadId === id);
      if (linkedStudent) {
        batch.delete(doc(db, 'students', linkedStudent.id));
      }
      await batch.commit();

      return true;
    } catch (err) {
      console.error("Error deleting targetolog lead:", err);
      handleFirestoreError(err, OperationType.DELETE, `targetolog_leads/${id}`);
      return false;
    }
  };

  const handleAdminSetStatus = async (
    leadId: string, 
    status: TargetologLeadStatus, 
    adminComment?: string
  ): Promise<boolean> => {
    try {
      const updateData: Record<string, any> = {
        status
      };
      if (adminComment && adminComment.trim()) {
        updateData.adminComment = adminComment.trim();
      }
      await updateDoc(doc(db, 'targetolog_leads', leadId), cleanFirestoreData(updateData));

      // Directly sync to linked student document in students collection!
      const linkedStudent = students.find(s => s.id === leadId || s.targetLeadId === leadId);
      const studentDocId = linkedStudent ? linkedStudent.id : leadId;
      const studentRef = doc(db, 'students', studentDocId);

      const studentSync: Partial<Student> = {};
      if (status === 'Rad etdi') {
        studentSync.status = '🔴 Rad etdi';
        studentSync.targetStatusState = 'status_assigned';
        studentSync.callStatus = '🔴 Ko‘tarmadi';
      } else if (status === 'Yangi') {
        studentSync.status = '🟡 Yangi murojaat';
        studentSync.targetStatusState = 'pending_admin';
      } else if (status === 'Keyinroq keladi') {
        studentSync.status = '⚪️ Keyinroq keladi';
        studentSync.targetStatusState = 'status_assigned';
      } else if (status === 'Ko‘tarmadi') {
        studentSync.callStatus = '🔴 Ko‘tarmadi';
      }

      if (adminComment && adminComment.trim()) {
        studentSync.callComment = adminComment.trim();
      }

      if (linkedStudent) {
        await updateDoc(studentRef, cleanFirestoreData(studentSync));
      } else {
        await setDoc(studentRef, cleanFirestoreData({
          id: leadId,
          targetLeadId: leadId,
          status: status === 'Rad etdi' ? '🔴 Rad etdi' : '🟡 Yangi murojaat',
          targetStatusState: status === 'Rad etdi' ? 'status_assigned' : 'pending_admin',
          source: 'Instagram',
          ...studentSync
        }), { merge: true });
      }

      return true;
    } catch (err) {
      console.error("Error updating targetolog lead status:", err);
      handleFirestoreError(err, OperationType.UPDATE, `targetolog_leads/${leadId}`);
      return false;
    }
  };

  // 3-BOSQICH: Admin Target bo'limida «O'qishga qoldi» tugmasini bosdi
  // Yangi murojaat yaratilmaydi! Faqat mavjud lidning status belgilash ruxsati ochiladi ('ready_for_status')
  const handleConvertTargetologLeadToStudent = async (
    lead: TargetologLead, 
    branchId: string, 
    adminComment?: string
  ): Promise<boolean> => {
    // Faqat vakolatli admin tasdiqlay oladi
    if (session?.role !== 'superadmin' && session?.role !== 'branch') {
      alert("Xatolik: Faqat admin «O‘qishga qoldi» tasdiqlashini amalga oshira oladi!");
      return false;
    }

    try {
      const targetBranchId = lead.branchId || branchId || DEFAULT_BRANCH_ID;
      const branchInfo = getActiveBranchInfo(targetBranchId);
      const nowIso = new Date().toISOString();

      const batch = writeBatch(db);

      // 1. Targetolog lidi holatini yangilash
      const leadRef = doc(db, 'targetolog_leads', lead.id);
      const leadUpdatePayload: Record<string, any> = {
        status: 'O‘qishga qoldi',
        targetStatusState: 'ready_for_status',
        adminConfirmed: true,
        adminConfirmedAt: nowIso,
        adminConfirmedBy: session.username,
        convertedStudentId: lead.id,
        convertedAt: nowIso,
        branchId: branchInfo.id,
        branchName: branchInfo.name
      };
      if (adminComment && adminComment.trim()) {
        leadUpdatePayload.adminComment = adminComment.trim();
      }
      batch.update(leadRef, cleanFirestoreData(leadUpdatePayload));

      // 2. Murojaatlar bo'limidagi mavjud bog'langan student yozuvini yangilash (Status ruxsatini ochish)
      const linkedStudent = students.find(s => s.id === lead.id || s.targetLeadId === lead.id);
      const studentDocId = linkedStudent ? linkedStudent.id : lead.id;
      const studentRef = doc(db, 'students', studentDocId);

      if (linkedStudent) {
        // Dublikat yaratilmaydi: faqat mavjud lidning status belgilash ruxsati ochiladi
        const studentUpdatePayload: Record<string, any> = {
          targetStatusState: 'ready_for_status',
          adminConfirmed: true,
          adminConfirmedAt: nowIso,
          adminConfirmedBy: session.username,
          source: 'Instagram'
        };
        if (adminComment && adminComment.trim()) {
          studentUpdatePayload.callComment = adminComment.trim();
          studentUpdatePayload.callStatus = '🟢 Keladi';
        }
        batch.update(studentRef, cleanFirestoreData(studentUpdatePayload));
      } else {
        // Eski lidlar uchun bitta student yaratiladi (bitta lid ikki marta yaratilmaydi)
        const freshStudent: Record<string, any> = {
          id: lead.id,
          targetLeadId: lead.id,
          name: lead.name || '',
          age: 16,
          phone: lead.phone || '',
          phone2: lead.phone || '',
          subject: lead.subject || '',
          teacher: '',
          group: '',
          regDate: lead.date || nowIso.split('T')[0],
          registeredAt: lead.createdAt || nowIso,
          source: 'Instagram',
          status: '🟡 Yangi murojaat',
          targetStatusState: 'ready_for_status',
          adminConfirmed: true,
          adminConfirmedAt: nowIso,
          adminConfirmedBy: session.username,
          callStatus: '🟢 Keladi',
          callComment: adminComment && adminComment.trim() ? adminComment.trim() : "Targetolog lidi orqali admin tasdiqladi",
          comment: lead.comment ? `[Targetolog: ${lead.targetologistName}]: ${lead.comment}` : `[Targetolog: ${lead.targetologistName}]`,
          branchId: branchInfo.id,
          branchName: branchInfo.name,
          targetologistId: lead.targetologistId,
          targetologistName: lead.targetologistName
        };
        batch.set(studentRef, cleanFirestoreData(freshStudent));
      }

      // Barcha adminlarga «Yangi o‘quvchi ro‘yxatdan o‘tdi» bildirishnomasi
      const notifId = `notif_reg_${lead.id}_${Date.now()}`;
      const regNotif: AppNotification = {
        id: notifId,
        type: 'student_registered',
        title: 'Yangi o‘quvchi ro‘yxatdan o‘tdi',
        message: `${lead.name} ro‘yxatdan o‘tdi. Filial: ${branchInfo.name}. Kurs: ${lead.subject || 'Kurs'}.`,
        studentId: lead.id,
        branchId: branchInfo.id,
        branchName: branchInfo.name,
        course: lead.subject,
        source: 'Instagram',
        read: false,
        createdAt: nowIso
      };
      batch.set(doc(db, 'notifications', notifId), cleanFirestoreData(regNotif));

      await batch.commit();
      return true;
    } catch (err) {
      console.error("Error confirming targetolog lead to student:", err);
      handleFirestoreError(err, OperationType.WRITE, 'targetolog_leads_convert');
      return false;
    }
  };

  // Targetologists Accounts CRUD Handlers
  const handleAddTargetologist = async (
    data: Omit<Targetologist, 'id' | 'createdAt'>
  ): Promise<boolean> => {
    try {
      const cleanUser = data.username.trim().toLowerCase();
      const existing = targetologists.find(t => t.username.toLowerCase() === cleanUser);
      if (existing) {
        alert(`"${cleanUser}" loginli targetolog allaqachon mavjud! Boshqa login tanlang.`);
        return false;
      }
      const id = cleanUser.replace(/[^a-z0-9_-]/g, '') || `targ-${Date.now()}`;
      const newTarg: Targetologist = {
        ...data,
        id,
        createdAt: new Date().toISOString().split('T')[0]
      };
      await setDoc(doc(db, 'targetologists', id), newTarg);
      return true;
    } catch (err) {
      console.error("Error adding targetologist:", err);
      handleFirestoreError(err, OperationType.CREATE, 'targetologists');
      return false;
    }
  };

  const handleUpdateTargetologist = async (id: string, data: Partial<Targetologist>): Promise<boolean> => {
    try {
      await updateDoc(doc(db, 'targetologists', id), data);
      return true;
    } catch (err) {
      console.error("Error updating targetologist:", err);
      handleFirestoreError(err, OperationType.UPDATE, `targetologists/${id}`);
      return false;
    }
  };

  const handleDeleteTargetologist = async (id: string): Promise<boolean> => {
    try {
      await deleteDoc(doc(db, 'targetologists', id));
      return true;
    } catch (err) {
      console.error("Error deleting targetologist:", err);
      handleFirestoreError(err, OperationType.DELETE, `targetologists/${id}`);
      return false;
    }
  };

  // Registration Links CRUD Handlers
  const handleCreateRegistrationLink = async (
    data: Omit<RegistrationLink, 'id' | 'createdAt' | 'date'>
  ): Promise<boolean> => {
    try {
      const id = `RL-${Date.now()}`;
      const nowIso = new Date().toISOString();
      const todayYMD = nowIso.split('T')[0];

      const newLink: Record<string, any> = {
        ...data,
        id,
        createdAt: nowIso,
        date: todayYMD,
        totalVisits: 0,
        totalSubmissions: 0
      };

      await setDoc(doc(db, 'registration_links', id), cleanFirestoreData(newLink));
      return true;
    } catch (err: any) {
      console.error("Error creating registration link:", err);
      const errStr = err?.message || String(err);
      if (errStr.includes('exceeds the maximum allowed size') || errStr.includes('1,048,576 bytes')) {
        alert("Xatolik: Tanlangan banner rasmining hajmi juda katta bo'lganligi sababli saqlanmadi (baza cheklovi 1MB). Iltimos, boshqa rasm tanlang yoki standart bannerdan foydalaning.");
      } else {
        alert("Link yaratishda xatolik yuz berdi: " + errStr);
      }
      return false;
    }
  };

  const handleUpdateRegistrationLink = async (
    id: string,
    data: Partial<RegistrationLink>
  ): Promise<boolean> => {
    try {
      await updateDoc(doc(db, 'registration_links', id), cleanFirestoreData(data));
      return true;
    } catch (err: any) {
      console.error("Error updating registration link:", err);
      const errStr = err?.message || String(err);
      if (errStr.includes('exceeds the maximum allowed size') || errStr.includes('1,048,576 bytes')) {
        alert("Xatolik: Banner rasmining hajmi juda katta bo'lganligi sababli saqlanmadi. Iltimos, kichikroq rasm tanlang.");
      } else {
        alert("Linkni yangilashda xatolik yuz berdi: " + errStr);
      }
      return false;
    }
  };

  const handleDeleteRegistrationLink = async (id: string): Promise<boolean> => {
    try {
      await deleteDoc(doc(db, 'registration_links', id));
      return true;
    } catch (err) {
      console.error("Error deleting registration link:", err);
      handleFirestoreError(err, OperationType.DELETE, `registration_links/${id}`);
      return false;
    }
  };

  // Statistics Viewers CRUD Handlers (Super Admin creates and controls accounts)
  const handleAddStatisticsViewer = async (
    data: Omit<StatisticsViewer, 'id' | 'createdAt'>
  ): Promise<boolean> => {
    try {
      const cleanUser = data.username.trim().toLowerCase();
      const id = cleanUser.replace(/[^a-z0-9_-]/g, '') || `sv-${Date.now()}`;
      const nowIso = new Date().toISOString();
      const newViewer: StatisticsViewer = {
        ...data,
        id,
        username: cleanUser,
        role: 'statistics_viewer',
        createdAt: nowIso
      };

      await setDoc(doc(db, 'statistics_viewers', id), cleanFirestoreData(newViewer));
      setStatisticsViewers(prev => {
        const next = [newViewer, ...prev.filter(v => v.id !== id)];
        try {
          localStorage.setItem(CACHE_KEYS.STATISTICS_VIEWERS, JSON.stringify(next));
        } catch (e) {}
        return next;
      });
      return true;
    } catch (err) {
      console.error("Error creating statistics viewer:", err);
      const cleanUser = data.username.trim().toLowerCase();
      const id = cleanUser.replace(/[^a-z0-9_-]/g, '') || `sv-${Date.now()}`;
      const nowIso = new Date().toISOString();
      const newViewer: StatisticsViewer = {
        ...data,
        id,
        username: cleanUser,
        role: 'statistics_viewer',
        createdAt: nowIso
      };
      setStatisticsViewers(prev => {
        const next = [newViewer, ...prev.filter(v => v.id !== id)];
        try {
          localStorage.setItem(CACHE_KEYS.STATISTICS_VIEWERS, JSON.stringify(next));
        } catch (e) {}
        return next;
      });
      return true;
    }
  };

  const handleUpdateStatisticsViewer = async (
    id: string,
    data: Partial<StatisticsViewer>
  ): Promise<boolean> => {
    try {
      await updateDoc(doc(db, 'statistics_viewers', id), cleanFirestoreData(data));
      setStatisticsViewers(prev => {
        const next = prev.map(v => v.id === id ? { ...v, ...data } : v);
        try {
          localStorage.setItem(CACHE_KEYS.STATISTICS_VIEWERS, JSON.stringify(next));
        } catch (e) {}
        return next;
      });
      return true;
    } catch (err) {
      console.error("Error updating statistics viewer:", err);
      setStatisticsViewers(prev => {
        const next = prev.map(v => v.id === id ? { ...v, ...data } : v);
        try {
          localStorage.setItem(CACHE_KEYS.STATISTICS_VIEWERS, JSON.stringify(next));
        } catch (e) {}
        return next;
      });
      return true;
    }
  };

  const handleDeleteStatisticsViewer = async (id: string): Promise<boolean> => {
    try {
      await deleteDoc(doc(db, 'statistics_viewers', id));
      setStatisticsViewers(prev => {
        const next = prev.filter(v => v.id !== id);
        try {
          localStorage.setItem(CACHE_KEYS.STATISTICS_VIEWERS, JSON.stringify(next));
        } catch (e) {}
        return next;
      });
      return true;
    } catch (err) {
      console.error("Error deleting statistics viewer:", err);
      setStatisticsViewers(prev => {
        const next = prev.filter(v => v.id !== id);
        try {
          localStorage.setItem(CACHE_KEYS.STATISTICS_VIEWERS, JSON.stringify(next));
        } catch (e) {}
        return next;
      });
      return true;
    }
  };

  // Public Landing Page Lead Submission Handler (with duplicate check)
  const handlePublicLeadRegistration = async (
    leadData: Omit<TargetologLead, 'id' | 'createdAt' | 'status' | 'date'>
  ): Promise<{ success: boolean; isDuplicate?: boolean; message?: string }> => {
    try {
      const cleanPhoneDigits = leadData.phone.replace(/\D/g, '');

      // Duplicate check: check if phone already submitted for this link
      const isDuplicate = targetologLeads.some(l => {
        const existingDigits = l.phone.replace(/\D/g, '');
        const samePhone = existingDigits === cleanPhoneDigits;
        const sameLink = (l.linkId && l.linkId === leadData.linkId) || (l.linkSlug && l.linkSlug === leadData.linkSlug);
        return samePhone && sameLink;
      });

      if (isDuplicate) {
        return { success: true, isDuplicate: true };
      }

      const leadId = `TL-${Date.now()}`;
      const nowIso = new Date().toISOString();
      const todayYMD = nowIso.split('T')[0];

      const newLead: Record<string, any> = {
        id: leadId,
        name: leadData.name.trim(),
        phone: leadData.phone.trim(),
        subject: leadData.subject.trim(),
        branchId: leadData.branchId,
        branchName: leadData.branchName,
        createdAt: nowIso,
        date: todayYMD,
        status: 'Yangi',
        targetStatusState: 'pending_admin',
        adminConfirmed: false,
        source: 'Instagram',
        linkId: leadData.linkId || '',
        linkSlug: leadData.linkSlug || '',
        linkTitle: leadData.linkTitle || '',
        targetologistId: leadData.targetologistId,
        targetologistName: leadData.targetologistName,
        targetologistUsername: leadData.targetologistUsername || '',
        comment: leadData.comment || `[Meta Ads: "${leadData.linkTitle || 'Instagram'}"] orqali ro'yxatdan o'tdi`
      };

      // CRM Murojaatlar yozuvi (bitta lid, bitta ID, INSTAGRAM belgisi, status bloklangan)
      const newStudent: Record<string, any> = {
        id: leadId,
        targetLeadId: leadId,
        name: leadData.name.trim(),
        age: 16,
        phone: leadData.phone.trim(),
        phone2: leadData.phone.trim(),
        subject: leadData.subject.trim(),
        teacher: '',
        group: '',
        regDate: todayYMD,
        registeredAt: nowIso,
        source: 'Instagram',
        status: '🟡 Yangi murojaat',
        targetStatusState: 'pending_admin',
        adminConfirmed: false,
        branchId: leadData.branchId,
        branchName: leadData.branchName,
        targetologistId: leadData.targetologistId,
        targetologistName: leadData.targetologistName,
        comment: leadData.comment || `[Meta Ads: "${leadData.linkTitle || 'Instagram'}"] orqali ro'yxatdan o'tdi`
      };

      const batch = writeBatch(db);
      batch.set(doc(db, 'targetolog_leads', leadId), cleanFirestoreData(newLead));
      batch.set(doc(db, 'students', leadId), cleanFirestoreData(newStudent));

      // Barcha adminlarga «Yangi murojaat» bildirishnomasi
      const notifId = `notif_new_${leadId}`;
      const newNotif: AppNotification = {
        id: notifId,
        type: 'new_lead',
        title: 'Yangi murojaat',
        message: `Yangi murojaat kelib tushdi. Ism: ${newLead.name}. Telefon: ${newLead.phone}. Manba: Instagram. Filial: ${leadData.branchName}.`,
        studentId: leadId,
        branchId: leadData.branchId,
        branchName: leadData.branchName,
        course: newLead.subject,
        source: 'Instagram',
        read: false,
        createdAt: nowIso
      };
      batch.set(doc(db, 'notifications', notifId), cleanFirestoreData(newNotif));

      await batch.commit();

      // Increment submission count on registration_links
      if (leadData.linkId) {
        const linkDocRef = doc(db, 'registration_links', leadData.linkId);
        try {
          const currentLink = registrationLinks.find(l => l.id === leadData.linkId);
          await updateDoc(linkDocRef, {
            totalSubmissions: (currentLink?.totalSubmissions || 0) + 1
          });
        } catch (e) {
          console.warn("Could not increment totalSubmissions:", e);
        }
      }

      return { success: true };
    } catch (err: any) {
      console.error("Public registration error:", err);
      // Emergency offline buffer for leads during quota exhaustion or network drop
      try {
        const fallbackLeads = JSON.parse(localStorage.getItem('magistr_emergency_leads') || '[]');
        fallbackLeads.push({
          name: leadData.name.trim(),
          phone: leadData.phone.trim(),
          subject: leadData.subject.trim(),
          branchId: leadData.branchId,
          branchName: leadData.branchName,
          date: new Date().toISOString(),
          comment: leadData.comment || `[Meta Ads: "${leadData.linkTitle}"] orqali saqlandi (offline queue)`
        });
        localStorage.setItem('magistr_emergency_leads', JSON.stringify(fallbackLeads));
      } catch (e) {}

      const isQuota = err?.message?.toLowerCase().includes('quota') || String(err).toLowerCase().includes('quota');
      if (isQuota) {
        return { success: true, message: "Arizangiz qabul qilindi! Tez orada mutaxassislarimiz bog'lanishadi." };
      }
      return { success: false, message: "Serverda vaqtinchalik xatolik yuz berdi. Qaytadan urinib ko'ring." };
    }
  };

  // Branch CRUD handlers
  const handleAddBranch = async (data: Omit<Branch, 'id' | 'createdAt'>): Promise<boolean> => {
    try {
      const cleanUser = data.username.trim().toLowerCase();
      const existing = branches.find(b => b.username.toLowerCase() === cleanUser);
      if (existing) {
        alert(`"${cleanUser}" loginli filial allaqachon mavjud! Boshqa login tanlang.`);
        return false;
      }
      const id = cleanUser.replace(/[^a-z0-9_-]/g, '') || `branch-${Date.now()}`;
      const newBranch: Branch = {
        ...data,
        id,
        createdAt: new Date().toISOString().split('T')[0]
      };
      await setDoc(doc(db, 'branches', id), newBranch);
      return true;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'branches');
      return false;
    }
  };

  const handleUpdateBranch = async (id: string, data: Partial<Branch>): Promise<boolean> => {
    try {
      await updateDoc(doc(db, 'branches', id), data);
      return true;
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `branches/${id}`);
      return false;
    }
  };

  const handleDeleteBranch = async (id: string): Promise<boolean> => {
    try {
      if (id === DEFAULT_BRANCH_ID || id === 'guliston1') {
        alert("Guliston 1-filiali asosiy filial bo'lganligi sababli o'chirib bo'lmaydi!");
        return false;
      }
      await deleteDoc(doc(db, 'branches', id));
      return true;
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `branches/${id}`);
      return false;
    }
  };

  // Migrate legacy data (assign branchId = 'guliston1' to all existing records)
  const handleMigrateLegacyData = async () => {
    try {
      let updatedStudents = 0;
      let updatedReminders = 0;
      const batch = writeBatch(db);

      students.forEach(s => {
        if (!s.branchId) {
          const docRef = doc(db, 'students', s.id);
          batch.update(docRef, { 
            branchId: DEFAULT_BRANCH_ID, 
            branchName: DEFAULT_BRANCH_NAME 
          });
          updatedStudents++;
        }
      });

      reminders.forEach(r => {
        if (!r.branchId) {
          const docRef = doc(db, 'reminders', r.id);
          batch.update(docRef, { 
            branchId: DEFAULT_BRANCH_ID 
          });
          updatedReminders++;
        }
      });

      if (updatedStudents > 0 || updatedReminders > 0) {
        await batch.commit();
      }
      return { updatedStudents, updatedReminders };
    } catch (e) {
      console.error("Migration error:", e);
      return { updatedStudents: 0, updatedReminders: 0 };
    }
  };

  // Multi-tenant isolated datasets (always ordered newest first)
  const visibleStudents = useMemo(() => {
    if (!session) return [];
    let filtered: Student[] = [];
    if (session.role === 'superadmin' || session.role === 'statistics_viewer') {
      if (selectedBranchFilter === 'all') filtered = [...students];
      else filtered = students.filter(s => (s.branchId || DEFAULT_BRANCH_ID) === selectedBranchFilter);
    } else {
      // Branch login sees strictly their own branch data
      const activeId = session.branchId || DEFAULT_BRANCH_ID;
      filtered = students.filter(s => (s.branchId || DEFAULT_BRANCH_ID) === activeId);
    }
    return filtered.sort(compareStudentsNewestFirst);
  }, [students, session, selectedBranchFilter]);

  const visibleReminders = useMemo(() => {
    if (!session) return [];
    if (session.role === 'superadmin' || session.role === 'statistics_viewer') {
      if (selectedBranchFilter === 'all') return reminders;
      return reminders.filter(r => (r.branchId || DEFAULT_BRANCH_ID) === selectedBranchFilter);
    }
    const activeId = session.branchId || DEFAULT_BRANCH_ID;
    return reminders.filter(r => (r.branchId || DEFAULT_BRANCH_ID) === activeId);
  }, [reminders, session, selectedBranchFilter]);

  // Determine which branch a new record should be assigned to
  const getActiveBranchInfo = (overrideBranchId?: string) => {
    if (overrideBranchId) {
      const b = branches.find(br => br.id === overrideBranchId);
      return {
        id: overrideBranchId,
        name: b?.name || DEFAULT_BRANCH_NAME
      };
    }
    if (session && session.role === 'branch' && session.branchId) {
      const b = branches.find(br => br.id === session.branchId);
      return {
        id: session.branchId,
        name: session.branchName || b?.name || DEFAULT_BRANCH_NAME
      };
    }
    if (session && session.role === 'superadmin') {
      if (selectedBranchFilter !== 'all') {
        const b = branches.find(br => br.id === selectedBranchFilter);
        return {
          id: selectedBranchFilter,
          name: b?.name || DEFAULT_BRANCH_NAME
        };
      }
    }
    return {
      id: DEFAULT_BRANCH_ID,
      name: DEFAULT_BRANCH_NAME
    };
  };

  const seedInitialData = async () => {
    try {
      const batch = writeBatch(db);
      INITIAL_STUDENTS.forEach((student) => {
        const docRef = doc(db, 'students', student.id);
        batch.set(docRef, {
          id: student.id,
          name: student.name || '',
          age: Number(student.age) || 16,
          phone: student.phone || '',
          phone2: student.phone2 || student.parentPhone || '',
          subject: student.subject || student.course || '',
          teacher: student.teacher || '',
          group: student.group || '',
          regDate: student.regDate || new Date().toISOString().split('T')[0],
          status: student.status || '🟡 Yangi murojaat',
          comment: student.comment || '',
          branchId: DEFAULT_BRANCH_ID,
          branchName: DEFAULT_BRANCH_NAME
        });
      });
      await batch.commit();
      setDbStatus('online');
    } catch (err) {
      console.error("Error seeding initial data to Firestore: ", err);
      setDbStatus('offline');
    } finally {
      setLoading(false);
    }
  };

  const seedInitialReminders = async () => {
    try {
      const batch = writeBatch(db);
      INITIAL_REMINDERS.forEach((rem) => {
        const docRef = doc(db, 'reminders', rem.id);
        batch.set(docRef, {
          ...rem,
          branchId: DEFAULT_BRANCH_ID
        });
      });
      await batch.commit();
    } catch (err) {
      console.error("Error seeding initial reminders: ", err);
    }
  };

  // Clear all data from Firestore database
  const handleClearAllData = async () => {
    try {
      setIsClearing(true);
      localStorage.setItem('magistr_crm_cleared', 'true');

      // 1. Delete all student documents from Firestore
      const studentSnap = await getDocs(collection(db, 'students'));
      if (!studentSnap.empty) {
        const batch1 = writeBatch(db);
        studentSnap.docs.forEach((d) => batch1.delete(d.ref));
        await batch1.commit();
      }

      // 2. Delete all reminder documents from Firestore
      const remSnap = await getDocs(collection(db, 'reminders'));
      if (!remSnap.empty) {
        const batch2 = writeBatch(db);
        remSnap.docs.forEach((r) => batch2.delete(r.ref));
        await batch2.commit();
      }

      setStudents([]);
      setReminders([]);
      setShowClearModal(false);
    } catch (error) {
      console.error("Error clearing database: ", error);
      handleFirestoreError(error, OperationType.DELETE, 'clear_all_database');
      alert("Ma'lumotlarni tozalashda xatolik yuz berdi.");
    } finally {
      setIsClearing(false);
    }
  };

  // Restore demo/sample data to Firestore
  const handleRestoreSampleData = async () => {
    try {
      setIsClearing(true);
      localStorage.removeItem('magistr_crm_cleared');
      await seedInitialData();
      await seedInitialReminders();
      setShowClearModal(false);
    } catch (error) {
      console.error("Error restoring sample data: ", error);
    } finally {
      setIsClearing(false);
    }
  };

  // Excel Exports & Reports
  const handleExportDailyStats = () => {
    setShowDailyReportModal(true);
  };

  const handleExportWeeklyStats = () => {
    exportWeeklyStatsToExcel(visibleStudents, reminders);
  };

  const handleExportAllStudents = () => {
    exportAllStudentsToExcel(visibleStudents);
  };

  // Handle live clock
  useEffect(() => {
    const getFormattedDate = () => {
      const now = new Date();
      return now.toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + 
        " | " + now.toLocaleDateString('uz-UZ', { day: 'numeric', month: 'long', year: 'numeric' });
    };
    setCurrentTime(getFormattedDate());
    const minTimer = setInterval(() => {
      setCurrentTime(getFormattedDate());
    }, 1000);
    return () => clearInterval(minTimer);
  }, []);

  // CRUD Actions modifying live Firestore
  const handleAddStudent = async (studentData: Omit<Student, 'id'>) => {
    if (session?.role === 'statistics_viewer') {
      alert("Xatolik: Statistika kuzatuvchisi yangi o'quvchi qo'shish huquqiga ega emas!");
      return;
    }

    try {
      const maxIdValue = students.reduce((max, s) => {
        const parts = s.id.split('-');
        const num = parts[1] ? parseInt(parts[1], 10) : 1000;
        return num > max ? num : max;
      }, 1000);

      const generatedId = `STD-${maxIdValue + 1}`;
      const branchInfo = getActiveBranchInfo(studentData.branchId);

      const freshStudent: Student = {
        id: generatedId,
        name: studentData.name || '',
        age: Number(studentData.age) || 16,
        phone: studentData.phone || '',
        phone2: studentData.phone2 || '',
        subject: studentData.subject || '',
        teacher: studentData.teacher || '',
        group: studentData.group || '',
        regDate: studentData.regDate || new Date().toISOString().split('T')[0],
        registeredAt: studentData.registeredAt || new Date().toISOString(),
        source: studentData.source || 'Telegram',
        callStatus: studentData.callStatus || '',
        callComment: studentData.callComment || '',
        status: studentData.status || '🟡 Yangi murojaat',
        comment: studentData.comment || '',
        branchId: branchInfo.id,
        branchName: branchInfo.name
      };

      const docRef = doc(db, 'students', generatedId);
      await setDoc(docRef, freshStudent);

      // Barcha adminlarga «Yangi murojaat» bildirishnomasi
      const notifId = `notif_new_${generatedId}`;
      const newNotif: AppNotification = {
        id: notifId,
        type: 'new_lead',
        title: 'Yangi murojaat',
        message: `Yangi murojaat kelib tushdi. Ism: ${freshStudent.name}. Telefon: ${freshStudent.phone}. Manba: ${freshStudent.source}. Filial: ${branchInfo.name}.`,
        studentId: generatedId,
        branchId: branchInfo.id,
        branchName: branchInfo.name,
        course: freshStudent.subject,
        source: freshStudent.source,
        read: false,
        createdAt: freshStudent.registeredAt || new Date().toISOString()
      };
      setDoc(doc(db, 'notifications', notifId), cleanFirestoreData(newNotif)).catch(e => console.warn("Could not save new lead notification:", e));
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `students`);
    }
  };

  const handleUpdateStudent = async (id: string, updatedFields: Partial<Student>) => {
    if (session?.role === 'statistics_viewer') {
      alert("Xatolik: Statistika kuzatuvchisi ma'lumotlarni tahrirlash huquqiga ega emas!");
      return;
    }

    const existingStudent = students.find(s => s.id === id);

    // Xavfsizlik: Admin Target bo'limida tasdiqlamaguncha statusni o'zgartirish qat'iyan taqiqlanadi
    if (
      existingStudent?.targetLeadId && 
      existingStudent?.targetStatusState === 'pending_admin' && 
      updatedFields.status !== undefined && 
      updatedFields.status !== existingStudent.status
    ) {
      alert("Xatolik: Ushbu lid uchun admin Target bo‘limida «O‘qishga qoldi» tugmasini bosmaguncha status belgilash bloklangan!");
      return;
    }

    try {
      const docRef = doc(db, 'students', id);
      const cleanedFields: Partial<Student> = {};
      
      if (updatedFields.name !== undefined) cleanedFields.name = updatedFields.name;
      if (updatedFields.age !== undefined) cleanedFields.age = Number(updatedFields.age) || 16;
      if (updatedFields.phone !== undefined) cleanedFields.phone = updatedFields.phone;
      if (updatedFields.phone2 !== undefined) cleanedFields.phone2 = updatedFields.phone2;
      if (updatedFields.subject !== undefined) cleanedFields.subject = updatedFields.subject;
      if (updatedFields.teacher !== undefined) cleanedFields.teacher = updatedFields.teacher;
      if (updatedFields.group !== undefined) cleanedFields.group = updatedFields.group;
      if (updatedFields.regDate !== undefined) cleanedFields.regDate = updatedFields.regDate;
      if (updatedFields.source !== undefined) cleanedFields.source = updatedFields.source;
      if (updatedFields.callStatus !== undefined) cleanedFields.callStatus = updatedFields.callStatus;
      if (updatedFields.callComment !== undefined) cleanedFields.callComment = updatedFields.callComment;
      if (updatedFields.status !== undefined) cleanedFields.status = updatedFields.status;
      if (updatedFields.comment !== undefined) cleanedFields.comment = updatedFields.comment;
      if (updatedFields.branchId !== undefined) {
        cleanedFields.branchId = updatedFields.branchId;
        const b = branches.find(br => br.id === updatedFields.branchId);
        if (b) cleanedFields.branchName = b.name;
      }
      if (updatedFields.targetLeadId !== undefined) cleanedFields.targetLeadId = updatedFields.targetLeadId;
      if (updatedFields.targetStatusState !== undefined) cleanedFields.targetStatusState = updatedFields.targetStatusState;
      else if (existingStudent?.targetLeadId && existingStudent?.targetStatusState === 'ready_for_status' && updatedFields.status) {
        cleanedFields.targetStatusState = 'status_assigned';
      }
      if (updatedFields.adminConfirmed !== undefined) cleanedFields.adminConfirmed = updatedFields.adminConfirmed;
      if (updatedFields.adminConfirmedAt !== undefined) cleanedFields.adminConfirmedAt = updatedFields.adminConfirmedAt;
      if (updatedFields.adminConfirmedBy !== undefined) cleanedFields.adminConfirmedBy = updatedFields.adminConfirmedBy;
      await updateDoc(docRef, cleanedFields);

      // Status o'zgarganda bildirishnoma yuborish (C: Ro'yxatdan o'tganda, D: Status o'zgarganda)
      if (existingStudent && updatedFields.status && updatedFields.status !== existingStudent.status) {
        const isRegistered = updatedFields.status.includes('O‘qishga qoldi') || updatedFields.status.includes("O'qishga qoldi");
        const notifId = isRegistered ? `notif_reg_${id}_${Date.now()}` : `notif_status_${id}_${Date.now()}`;

        const statusNotif: AppNotification = {
          id: notifId,
          type: isRegistered ? 'student_registered' : 'status_changed',
          title: isRegistered ? 'Yangi o‘quvchi ro‘yxatdan o‘tdi' : 'Murojaat statusi o‘zgardi',
          message: isRegistered
            ? `${existingStudent.name} ro‘yxatdan o‘tdi. Filial: ${existingStudent.branchName || 'Filial'}. Kurs: ${existingStudent.subject || existingStudent.course || 'Kurs'}.`
            : `${existingStudent.name} statusi "${existingStudent.status}" dan "${updatedFields.status}" ga o‘zgartirildi.`,
          studentId: id,
          branchId: existingStudent.branchId || '',
          branchName: existingStudent.branchName || '',
          course: existingStudent.subject || existingStudent.course || '',
          source: existingStudent.source || '',
          oldStatus: existingStudent.status,
          newStatus: updatedFields.status,
          read: false,
          createdAt: new Date().toISOString()
        };
        setDoc(doc(db, 'notifications', notifId), cleanFirestoreData(statusNotif)).catch(e => console.warn("Could not save status notification:", e));
      }

      // Agar target lid bo'lsa, Target bo'limidagi yozuv bilan ham sinxronlashtirish
      if (existingStudent?.targetLeadId) {
        const leadRef = doc(db, 'targetolog_leads', existingStudent.targetLeadId);
        const leadSync: Record<string, any> = {};
        if (cleanedFields.targetStatusState) leadSync.targetStatusState = cleanedFields.targetStatusState;
        if (cleanedFields.name) leadSync.name = cleanedFields.name;
        if (cleanedFields.phone) leadSync.phone = cleanedFields.phone;
        if (cleanedFields.subject) leadSync.subject = cleanedFields.subject;
        if (cleanedFields.branchId) {
          leadSync.branchId = cleanedFields.branchId;
          leadSync.branchName = cleanedFields.branchName;
        }
        if (Object.keys(leadSync).length > 0) {
          updateDoc(leadRef, cleanFirestoreData(leadSync)).catch(() => {});
        }
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `students/${id}`);
    }
  };

  const handleDeleteStudent = async (id: string) => {
    if (session?.role === 'statistics_viewer') {
      alert("Xatolik: Statistika kuzatuvchisi o'quvchilarni o'chirish huquqiga ega emas!");
      return;
    }

    try {
      await deleteDoc(doc(db, 'students', id));
      if (studentToDelete && studentToDelete.id === id) {
        setStudentToDelete(null);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `students/${id}`);
    }
  };

  const handleImportStudents = async (imported: Student[]) => {
    try {
      const batch = writeBatch(db);
      const existingIds = new Set(students.map(s => s.id));
      const branchInfo = getActiveBranchInfo();
      
      imported.forEach((imp, idx) => {
        let finalId = imp.id;
        if (!finalId || existingIds.has(finalId)) {
          finalId = `STD-${2000 + idx + students.length}`;
        }
        
        const docRef = doc(db, 'students', finalId);
        batch.set(docRef, {
          id: finalId,
          name: imp.name || '',
          age: Number(imp.age) || 16,
          phone: imp.phone || '',
          phone2: imp.phone2 || imp.parentPhone || '',
          subject: imp.subject || imp.course || '',
          teacher: imp.teacher || '',
          group: imp.group || '',
          regDate: imp.regDate || new Date().toISOString().split('T')[0],
          registeredAt: imp.registeredAt || new Date().toISOString(),
          source: imp.source || 'Telegram',
          status: imp.status || '🟡 Yangi murojaat',
          comment: imp.comment || '',
          branchId: imp.branchId || branchInfo.id,
          branchName: imp.branchName || branchInfo.name
        });
      });
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'students_import_batch');
    }
  };

  // Reminders CRUD handlers
  const handleAddReminder = async (remData: Omit<Reminder, 'id' | 'createdAt'>) => {
    try {
      const id = `REM-${Date.now()}`;
      const branchInfo = getActiveBranchInfo(remData.branchId);

      const newRem: Reminder = {
        ...remData,
        studentName: remData.studentName || '',
        id,
        createdAt: new Date().toISOString().split('T')[0],
        branchId: branchInfo.id
      };
      // Clean undefined fields for Firestore
      const cleanRem = Object.fromEntries(
        Object.entries(newRem).filter(([_, v]) => v !== undefined)
      );
      await setDoc(doc(db, 'reminders', id), cleanRem);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'reminders');
    }
  };

  const handleToggleReminder = async (id: string, completed: boolean) => {
    try {
      const existing = reminders.find(r => r.id === id);
      if (existing) {
        await updateDoc(doc(db, 'reminders', id), { completed });
      } else if (id.startsWith('student-auto-')) {
        const studentId = id.replace('student-auto-', '');
        const student = students.find(s => s.id === studentId);
        if (student) {
          const autoRem: Reminder = {
            id,
            title: `[Registratsiya] Kelishi/bog'lanishi kerak: ${student.name} - ${student.subject || 'Fan'} (${student.phone})`,
            studentName: student.name,
            dueDate: student.regDate || new Date().toISOString().split('T')[0],
            priority: student.status === '🟡 Yangi murojaat' ? 'yuqori' : 'orta',
            completed,
            createdAt: new Date().toISOString().split('T')[0],
            branchId: student.branchId || DEFAULT_BRANCH_ID
          };
          await setDoc(doc(db, 'reminders', id), autoRem);
        }
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `reminders/${id}`);
    }
  };

  const handleDeleteReminder = async (id: string) => {
    try {
      setReminders((prev) => prev.filter((r) => r.id !== id));
      if (id.startsWith('student-auto-')) {
        const studentId = id.replace('student-auto-', '');
        const student = students.find(s => s.id === studentId);
        await setDoc(doc(doc(db, 'reminders', id).parent, id), {
          id,
          title: 'DELETED',
          dueDate: '1970-01-01',
          completed: true,
          isDeleted: true,
          createdAt: new Date().toISOString().split('T')[0],
          branchId: student?.branchId || DEFAULT_BRANCH_ID
        });
      } else {
        await deleteDoc(doc(db, 'reminders', id));
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `reminders/${id}`);
    }
  };

  const handleClearAllReminders = async () => {
    try {
      const remSnap = await getDocs(collection(db, 'reminders'));
      if (!remSnap.empty) {
        const batch = writeBatch(db);
        remSnap.docs.forEach((r) => batch.delete(r.ref));
        await batch.commit();
      }
      setReminders([]);
    } catch (error) {
      console.error("Error clearing all reminders: ", error);
      handleFirestoreError(error, OperationType.DELETE, 'clear_all_reminders');
    }
  };

  const handleModalStudentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStudent.name.trim() || !newStudent.phone.trim() || !newStudent.phone2.trim()) {
      alert("Iltimos, ism-familiya, telefon 1 va telefon 2 (ikkinchi telefon) raqamlarini to'liq kiriting!");
      return;
    }

    const targetBranchId = session.role === 'branch' ? (session.branchId || DEFAULT_BRANCH_ID) : (modalBranchId || DEFAULT_BRANCH_ID);
    const branchObj = branches.find(b => b.id === targetBranchId);

    const finalSource = modalSource === 'Boshqa...'
      ? (modalCustomSource.trim() ? `Boshqa: ${modalCustomSource.trim()}` : 'Boshqa')
      : modalSource;

    handleAddStudent({
      ...newStudent,
      source: finalSource,
      registeredAt: new Date().toISOString(),
      branchId: targetBranchId,
      branchName: branchObj?.name || DEFAULT_BRANCH_NAME
    });
    
    // Reset modal state
    setNewStudent({
      name: '',
      age: 16,
      phone: '',
      phone2: '',
      subject: '',
      teacher: '',
      group: '',
      regDate: new Date().toISOString().split('T')[0],
      status: '🟡 Yangi murojaat',
      comment: '',
      source: 'Telegram'
    });
    setModalSource('Telegram');
    setModalCustomSource('');
    setShowStudentModal(false);
  };

  // Helper for date normalization
  const normalizeDateStr = (dateStr?: string) => {
    if (!dateStr) return '';
    const trimmed = dateStr.trim();
    if (trimmed.includes('.')) {
      const parts = trimmed.split('.');
      if (parts.length === 3) {
        const day = parts[0].padStart(2, '0');
        const month = parts[1].padStart(2, '0');
        const year = parts[2].length === 2 ? `20${parts[2]}` : parts[2];
        return `${year}-${month}-${day}`;
      }
    }
    return trimmed.split('T')[0];
  };

  const todayStr = new Date().toISOString().split('T')[0];

  const activeManualCount = visibleReminders.filter(r => !r.completed && !(r as any).isDeleted && r.title !== 'DELETED').length;
  const activeStudentCount = visibleStudents.filter(s => {
    const autoId = `student-auto-${s.id}`;
    const override = visibleReminders.find(r => r.id === autoId);
    if (override) {
      return !override.completed && !(override as any).isDeleted && override.title !== 'DELETED';
    }
    const isCompleted = s.status === '🟢 O‘qishga qoldi' || s.status === '🔴 Rad etdi';
    const formattedRegDate = normalizeDateStr(s.regDate);
    return !isCompleted && Boolean(formattedRegDate);
  }).length;

  const activeRemindersCount = activeManualCount + activeStudentCount;
  
  // Isolated targetologist leads per branch for branch admin
  const visibleTargetologLeads = useMemo(() => {
    if (!session) return [];
    if (session.role === 'branch' && session.branchId) {
      return targetologLeads.filter(l => (l.branchId || DEFAULT_BRANCH_ID) === session.branchId);
    }
    return targetologLeads;
  }, [targetologLeads, session]);

  const unhandledTargetologCount = visibleTargetologLeads.filter(l => l.status === 'Yangi').length;

  // Isolated notifications per role/branch
  const visibleNotifications = useMemo(() => {
    if (!session) return [];
    if (session.role === 'superadmin') return notifications;
    if (session.role === 'branch' && session.branchId) {
      return notifications.filter(n => !n.branchId || n.branchId === session.branchId || n.branchId === 'all');
    }
    return notifications;
  }, [notifications, session]);

  const handleMarkNotificationAsRead = async (id: string) => {
    try {
      await updateDoc(doc(db, 'notifications', id), {
        read: true,
        readAt: new Date().toISOString()
      });
    } catch (e) {
      console.warn("Could not mark notification as read:", e);
    }
  };

  const handleMarkAllNotificationsAsRead = async () => {
    try {
      const unreadList = visibleNotifications.filter(n => !n.read);
      if (unreadList.length === 0) return;
      const batch = writeBatch(db);
      const nowIso = new Date().toISOString();
      unreadList.forEach(n => {
        batch.update(doc(db, 'notifications', n.id), {
          read: true,
          readAt: nowIso
        });
      });
      await batch.commit();
    } catch (e) {
      console.warn("Could not mark all notifications as read:", e);
    }
  };

  const handleDeleteNotification = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'notifications', id));
    } catch (e) {
      console.warn("Could not delete notification:", e);
    }
  };

  const handleClearAllNotifications = async () => {
    if (visibleNotifications.length === 0) return;
    if (!window.confirm("Barcha bildirishnomalarni tozalashni tasdiqlaysizmi?")) return;
    try {
      const batch = writeBatch(db);
      visibleNotifications.forEach(n => {
        batch.delete(doc(db, 'notifications', n.id));
      });
      await batch.commit();
    } catch (e) {
      console.warn("Could not clear all notifications:", e);
    }
  };

  const handleSelectStudentFromNotification = (studentId: string) => {
    const found = students.find(s => s.id === studentId || s.targetLeadId === studentId);
    if (found) {
      setSelectedStudent(found);
    } else {
      getDoc(doc(db, 'students', studentId)).then(snap => {
        if (snap.exists()) {
          setSelectedStudent({ ...snap.data(), id: snap.id } as Student);
        }
      }).catch(() => {});
    }
  };

  // When accessing a public registration link from Meta Ads
  if (publicLinkSlug) {
    if (publicMatchedLink && !publicLinkErrorCode) {
      return (
        <RegistrationLandingPage 
          link={publicMatchedLink} 
          onRegisterLead={handlePublicLeadRegistration} 
          isSyncing={isLinkSyncing}
        />
      );
    }

    // Link not found, inactive, expired, or permission error
    const isNotFound = publicLinkErrorCode === 'LINK_NOT_FOUND';
    const isInactive = publicLinkErrorCode === 'LINK_INACTIVE';
    const isExpired = publicLinkErrorCode === 'EXPIRED_LINK';
    const isPermission = publicLinkErrorCode === 'FIREBASE_PERMISSION_DENIED';
    const isConfig = publicLinkErrorCode === 'FIREBASE_CONFIG_ERROR';

    return (
      <div className="min-h-screen bg-[#0A1128] flex items-center justify-center p-4 text-white text-center font-sans">
        <div className="max-w-md w-full bg-white text-slate-900 rounded-3xl p-6 sm:p-8 space-y-4 shadow-2xl">
          <div className={`w-16 h-16 rounded-2xl flex items-center justify-center mx-auto ${
            isPermission || isConfig ? 'bg-rose-100 text-rose-600' : 'bg-amber-100 text-amber-600'
          }`}>
            {isPermission || isConfig ? <AlertTriangle className="w-8 h-8" /> : <BookOpen className="w-8 h-8" />}
          </div>

          <h2 className="text-2xl font-black text-[#0A1128]">MAGISTR Ta'lim Markazi</h2>

          <div className="text-sm font-semibold text-slate-700 space-y-1">
            {isExpired ? (
              <p className="text-amber-800 font-bold">Ushbu ro‘yxatdan o‘tish havolasining muddati yakunlangan.</p>
            ) : isInactive ? (
              <p className="text-amber-800 font-bold">Ushbu reklama kampaniyasi vaqtincha to‘xtatilgan.</p>
            ) : isPermission ? (
              <p className="text-rose-700 font-bold">Ma'lumotlar bazasiga kirish ruxsati berilmadi.</p>
            ) : isConfig ? (
              <p className="text-rose-700 font-bold">Firebase serveriga ulanishda xatolik yuz berdi.</p>
            ) : (
              <p className="text-slate-600">
                Kechirasiz, «<span className="font-mono text-indigo-700 font-bold">{publicLinkSlug}</span>» havolasi topilmadi.
              </p>
            )}
            
            {publicLinkErrorMessage && (
              <p className="text-xs text-slate-500 font-medium pt-1">
                {publicLinkErrorMessage}
              </p>
            )}
          </div>

          {/* Quick contact banner */}
          <div className="p-3 bg-blue-50 border border-blue-200 rounded-2xl text-xs font-bold text-blue-950 flex items-center justify-center gap-2">
            <Phone className="w-3.5 h-3.5 text-blue-700" />
            <span>Markaz bilan bog‘lanish: +998 90 123 45 67</span>
          </div>

          {/* Technical Diagnostics Collapsible (Requirement 6 & 11) */}
          <div className="pt-2 border-t border-slate-100 text-left">
            <button
              type="button"
              onClick={() => setShowDebugDetails(!showDebugDetails)}
              className="text-[11px] font-bold text-slate-400 hover:text-slate-600 flex items-center justify-between w-full py-1 transition"
            >
              <span>Texnik ma'lumotlar (Debug)</span>
              <span className="font-mono text-[10px] uppercase bg-slate-100 px-1.5 py-0.5 rounded text-slate-600 font-bold">
                {publicLinkErrorCode || 'UNKNOWN'}
              </span>
            </button>
            
            {showDebugDetails && (
              <div className="mt-2 p-3 bg-slate-900 text-slate-300 rounded-xl text-[10px] font-mono space-y-1 overflow-x-auto select-all">
                <div><span className="text-amber-400">Slug:</span> {publicLinkSlug}</div>
                <div><span className="text-amber-400">Status:</span> {publicLinkErrorCode || 'NOT_FOUND'}</div>
                <div><span className="text-amber-400">Firebase Project:</span> {resolvedFirebaseConfig.projectId}</div>
                <div><span className="text-amber-400">Database ID:</span> {resolvedFirebaseConfig.firestoreDatabaseId}</div>
                <div><span className="text-amber-400">Collection:</span> registration_links</div>
                <div><span className="text-amber-400">Current Origin:</span> {window.location.origin}</div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 pt-2">
            <button
              onClick={() => window.location.reload()}
              className="w-full py-2.5 bg-slate-100 text-slate-800 font-bold text-xs rounded-xl hover:bg-slate-200 transition flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Qayta urinish</span>
            </button>
            <a
              href="/"
              onClick={() => setPublicLinkSlug(null)}
              className="w-full py-2.5 bg-[#0A1128] text-white font-extrabold text-xs rounded-xl shadow-md hover:bg-slate-800 transition flex items-center justify-center gap-1.5"
            >
              <span>Bosh sahifa</span>
            </a>
          </div>
        </div>
      </div>
    );
  }

  // When entering the site, require login & password first before showing anything
  if (!session) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
        <AuthLoginModal
          isOpen={true}
          branches={branches}
          targetologists={targetologists}
          adminConfig={adminConfig}
          onLoginSuccess={handleLoginSuccess}
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F9FC] text-[#0F172A] flex flex-col font-sans select-text">
      
      {/* Main Viewport Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        
        {/* Top Header Bar */}
        <header className="px-4 md:px-6 py-3 border-b border-slate-200 bg-white/95 backdrop-blur-md flex flex-wrap justify-between items-center gap-4 sticky top-0 z-[30] layer-nav shadow-2xs">
          
          {/* Left Side: Brand, Identity badge, & Main Navigation Tabs */}
          <div className="flex flex-wrap items-center gap-3 md:gap-4">
            {/* Brand Logo */}
            <div className="font-bold tracking-tight text-lg flex items-center gap-2 text-slate-900 pr-3 border-r border-slate-200">
              <div className="w-8 h-8 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600 shadow-2xs">
                <BookOpen className="w-4.5 h-4.5" />
              </div>
              <span className="font-mono text-base tracking-wider font-extrabold text-slate-900">MAGISTR CRM</span>
            </div>

            {/* Role / Branch Identity & Switcher */}
            {session.role === 'targetolog' ? (
              <div className="flex items-center gap-2 bg-indigo-50 border border-indigo-200 px-3 py-1 rounded-xl shadow-2xs">
                <Target className="w-4 h-4 text-indigo-600 shrink-0" />
                <div>
                  <div className="text-xs font-black text-indigo-950 leading-tight">
                    {session.targetologistName || 'Bosh Targetolog'}
                  </div>
                  <div className="text-[10px] text-indigo-600 font-mono">
                    Login: {session.username} (Targetolog)
                  </div>
                </div>
              </div>
            ) : session.role === 'superadmin' ? (
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1.5 bg-slate-100 px-2 py-1 rounded-xl border border-slate-200">
                  <Building2 className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                  <select
                    value={selectedBranchFilter}
                    onChange={(e) => setSelectedBranchFilter(e.target.value)}
                    className="bg-transparent text-xs font-bold text-slate-800 pr-1 py-0.5 focus:outline-none cursor-pointer"
                    id="header-branch-filter-select"
                  >
                    <option value="all">🌐 Barcha filiallar ({students.length})</option>
                    {branches.map(b => (
                      <option key={b.id} value={b.id}>🏢 {b.name}</option>
                    ))}
                  </select>
                </div>

                <button
                  onClick={() => setShowBranchModal(true)}
                  className="px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-2xs"
                  id="btn-header-manage-branches"
                  title="Filiallarni boshqarish"
                >
                  <Building2 className="w-3.5 h-3.5 text-indigo-600" />
                  <span className="hidden sm:inline">Filiallar</span>
                  <span className="pill bg-indigo-100 text-indigo-800 text-[10px]">{branches.length}</span>
                </button>
              </div>
            ) : session.role === 'statistics_viewer' ? (
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-2 bg-purple-50 border border-purple-200 px-3 py-1 rounded-xl shadow-2xs">
                  <BarChart3 className="w-4 h-4 text-purple-600 shrink-0" />
                  <div>
                    <div className="text-xs font-black text-purple-950 leading-tight">
                      {session.name || 'Statistika kuzatuvchisi'}
                    </div>
                    <div className="text-[10px] text-purple-600 font-mono">
                      Login: {session.username} (Faqat ko‘rish)
                    </div>
                  </div>
                </div>

                {/* Filial tanlash: barcha filiallar yoki alohida filial */}
                <div className="flex items-center gap-1.5 bg-slate-100 px-2 py-1 rounded-xl border border-slate-200">
                  <Building2 className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                  <select
                    value={selectedBranchFilter}
                    onChange={(e) => setSelectedBranchFilter(e.target.value)}
                    className="bg-transparent text-xs font-bold text-slate-800 pr-1 py-0.5 focus:outline-none cursor-pointer"
                    id="header-branch-filter-select-viewer"
                    title="Filiallar bo'yicha saralash"
                  >
                    <option value="all">🌐 Barcha filiallar ({students.length})</option>
                    {branches.map(b => (
                      <option key={b.id} value={b.id}>🏢 {b.name}</option>
                    ))}
                  </select>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2 bg-blue-50 border border-blue-200 px-3 py-1 rounded-xl shadow-2xs">
                <Building2 className="w-4 h-4 text-blue-600 shrink-0" />
                <div>
                  <div className="text-xs font-black text-blue-950 leading-tight">
                    {session.branchName || 'Guliston 1-filial'}
                  </div>
                  <div className="text-[10px] text-blue-600 font-mono">
                    Login: {session.username}
                  </div>
                </div>
              </div>
            )}

            {/* Nav Tabs */}
            {session.role === 'targetolog' ? (
              <nav className="flex items-center gap-2">
                <button
                  onClick={() => setActiveMainTab('targetolog_lidlari')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
                    activeMainTab === 'targetolog_lidlari'
                      ? 'bg-indigo-600 text-white shadow-2xs'
                      : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200'
                  }`}
                >
                  <Target className="w-4 h-4" />
                  <span>Targetolog lidlari</span>
                  <span className={`pill text-[10px] ${activeMainTab === 'targetolog_lidlari' ? 'bg-white/20 text-white' : 'bg-indigo-100 text-indigo-800'} font-mono`}>
                    {targetologLeads.filter(l => l.targetologistId === session.targetologistId || l.targetologistUsername === session.username).length}
                  </span>
                </button>

                <button
                  onClick={() => setActiveMainTab('targetolog_linklari')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
                    activeMainTab === 'targetolog_linklari'
                      ? 'bg-indigo-600 text-white shadow-2xs'
                      : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200'
                  }`}
                  id="nav-targetolog-linklari-targ"
                >
                  <LinkIcon className="w-4 h-4" />
                  <span>Ro‘yxatdan o‘tish linklari</span>
                  <span className={`pill text-[10px] ${activeMainTab === 'targetolog_linklari' ? 'bg-white/20 text-white' : 'bg-indigo-100 text-indigo-800'} font-mono`}>
                    {registrationLinks.filter(l => l.targetologistId === session.targetologistId || l.targetologistUsername === session.username).length}
                  </span>
                </button>
              </nav>
            ) : session.role === 'statistics_viewer' ? (
              <nav className="flex items-center gap-2">
                <button
                  onClick={() => setActiveMainTab('murojaatlar')}
                  className="px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-2 bg-purple-50 text-purple-700 border border-purple-200 shadow-2xs"
                  id="nav-murojaatlar-viewer"
                >
                  <FileSpreadsheet className="w-4 h-4 text-purple-600" />
                  <span>Murojaatlar & Statistika</span>
                  <span className="pill bg-purple-100 text-purple-800">{visibleStudents.length}</span>
                </button>
              </nav>
            ) : (
              <nav className="flex items-center gap-2">
                <button
                  onClick={() => setActiveMainTab('murojaatlar')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-2 transition cursor-pointer ${
                    activeMainTab === 'murojaatlar'
                      ? 'bg-blue-50 text-blue-600 font-bold border border-blue-200 shadow-2xs'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                  id="nav-murojaatlar"
                >
                  <FileSpreadsheet className="w-4 h-4 text-blue-600" />
                  <span>Murojaatlar</span>
                  <span className="pill pill-blue">{visibleStudents.length}</span>
                </button>

                <button
                  onClick={() => setActiveMainTab('targetolog_lidlari')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-2 transition cursor-pointer ${
                    activeMainTab === 'targetolog_lidlari'
                      ? 'bg-indigo-50 text-indigo-700 font-bold border border-indigo-200 shadow-2xs'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                  id="nav-targetolog-lidlari"
                >
                  <Target className="w-4 h-4 text-indigo-600" />
                  <span>Targetolog lidlari</span>
                  {unhandledTargetologCount > 0 ? (
                    <span className="px-1.5 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-500 text-white animate-pulse">
                      {unhandledTargetologCount} yangi
                    </span>
                  ) : (
                    <span className="pill bg-indigo-100 text-indigo-700">{targetologLeads.length}</span>
                  )}
                </button>

                {session.role === 'superadmin' && (
                  <button
                    onClick={() => setActiveMainTab('targetolog_linklari')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-2 transition cursor-pointer ${
                      activeMainTab === 'targetolog_linklari'
                        ? 'bg-indigo-50 text-indigo-700 font-bold border border-indigo-200 shadow-2xs'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                    id="nav-targetolog-linklari-admin"
                  >
                    <LinkIcon className="w-4 h-4 text-indigo-600" />
                    <span>Ro‘yxatdan o‘tish linklari</span>
                    <span className="pill bg-indigo-100 text-indigo-700">{registrationLinks.length}</span>
                  </button>
                )}

                <button
                  onClick={() => setActiveMainTab('eslatmalar')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-2 transition cursor-pointer ${
                    activeMainTab === 'eslatmalar'
                      ? 'bg-blue-50 text-blue-600 font-bold border border-blue-200 shadow-2xs'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                  id="nav-eslatmalar"
                >
                  <Bell className={`w-4 h-4 ${activeRemindersCount > 0 ? 'text-amber-500 animate-bounce' : 'text-slate-500'}`} />
                  <span>Eslatmalar</span>
                  <span className={`pill ${activeRemindersCount > 0 ? 'bg-amber-50 text-amber-600 border border-amber-200' : 'pill-blue'}`}>
                    {activeRemindersCount}
                  </span>
                </button>

                <button
                  onClick={() => setShowStudentModal(true)}
                  className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-blue-600 text-white hover:bg-blue-700 transition flex items-center gap-1.5 cursor-pointer shadow-xs ml-1"
                  id="btn-sidebar-add-student"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>+ Yangi Murojaat</span>
                </button>
              </nav>
            )}
          </div>

          {/* Right Side: Admin Status, Auth Controls, Clock & Connection Status */}
          <div className="flex flex-wrap items-center gap-2.5">
            {session.role === 'targetolog' ? (
              <div className="flex items-center gap-2">
                <button
                  onClick={handleLogout}
                  className="px-3 py-1.5 text-slate-700 hover:text-rose-600 hover:bg-rose-50 border border-slate-200 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                  title="Chiqish"
                  id="btn-header-targetolog-logout"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Chiqish</span>
                </button>
              </div>
            ) : session.role === 'statistics_viewer' ? (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowDailyReportModal(true)}
                  className="px-3 py-1.5 text-xs font-bold bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 rounded-xl transition flex items-center gap-1.5 cursor-pointer shadow-2xs"
                  id="btn-header-viewer-report"
                  title="1-Kunlik Registratsiya Hisoboti"
                >
                  <BarChart3 className="w-3.5 h-3.5 text-purple-600" />
                  <span>Kunlik Hisobot</span>
                </button>
                <button
                  onClick={handleLogout}
                  className="px-3 py-1.5 text-slate-600 hover:text-rose-600 hover:bg-rose-50 border border-slate-200 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                  title="Chiqish"
                  id="btn-header-viewer-logout"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Chiqish</span>
                </button>
              </div>
            ) : isAdminLoggedIn ? (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowTelegramBotModal(true)}
                  className={`px-3 py-1.5 text-xs font-bold rounded-xl flex items-center gap-1.5 transition shadow-2xs cursor-pointer border ${
                    telegramBotStatus?.isActive
                      ? 'bg-sky-50 text-sky-800 border-sky-300 hover:bg-sky-100'
                      : 'bg-slate-100 text-slate-700 border-slate-300 hover:bg-slate-200'
                  }`}
                  id="btn-header-telegram-bot"
                  title="Telegram Bot Sozlamalari (Faqat Super Admin)"
                >
                  <Bot className={`w-4 h-4 ${telegramBotStatus?.isActive ? 'text-sky-600' : 'text-slate-500'}`} />
                  <span className="hidden sm:inline">Telegram Bot</span>
                  {telegramBotStatus?.isActive ? (
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" title="Bot faol" />
                  ) : (
                    <span className="w-2 h-2 rounded-full bg-slate-400" title="Bot faol emas" />
                  )}
                </button>

                <button
                  onClick={() => setShowAdminPanelModal(true)}
                  className="px-3 py-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center gap-2 hover:bg-emerald-100 transition shadow-2xs cursor-pointer"
                  id="btn-sidebar-admin-panel"
                >
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  <span>Admin: {adminConfig.username}</span>
                  <span className="text-[10px] text-emerald-700 font-bold font-mono bg-emerald-100 px-1.5 py-0.5 rounded-md">FAOL</span>
                </button>
                <button
                  onClick={handleLogout}
                  className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition cursor-pointer border border-transparent hover:border-rose-200"
                  title="Chiqish"
                  id="btn-header-logout"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowAuthModal(true)}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700 hover:text-slate-900 bg-slate-50 border border-slate-200 rounded-xl flex items-center gap-1.5 hover:bg-slate-100 transition shadow-2xs cursor-pointer"
                  id="btn-header-auth-login"
                >
                  <Lock className="w-3.5 h-3.5 text-slate-500" />
                  <span>Filial almashtirish</span>
                </button>
                <button
                  onClick={handleLogout}
                  className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition cursor-pointer border border-transparent hover:border-rose-200"
                  title="Chiqish"
                  id="btn-header-logout"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Bildirishnomalar Hub (Bell & Dropdown) */}
            {session.role !== 'targetolog' && (
              <NotificationBell
                notifications={visibleNotifications}
                onMarkAsRead={handleMarkNotificationAsRead}
                onMarkAllAsRead={handleMarkAllNotificationsAsRead}
                onDeleteNotification={handleDeleteNotification}
                onClearAll={handleClearAllNotifications}
                onSelectStudent={handleSelectStudentFromNotification}
              />
            )}

            <div className="meta bg-slate-100 px-3 py-1 rounded-lg border border-slate-200 text-slate-700 font-mono font-semibold hidden lg:block text-xs">
              {currentTime || "14:39:20 | 2026 M07 31"}
            </div>
            
            <div className={`pill ${dbStatus === 'online' ? 'pill-blue' : dbStatus === 'connecting' ? 'bg-amber-50 text-amber-600 border border-amber-200' : 'bg-rose-50 text-rose-600 border border-rose-200'}`}>
              {dbStatus === 'online' ? 'ONLINE' : dbStatus === 'connecting' ? 'CONNECTING' : 'OFFLINE'}
            </div>
          </div>
        </header>

        {/* Dynamic Page Views Container */}
        <main className="flex-1 p-4 md:p-6 space-y-6 overflow-y-auto">
          {/* Quota Exceeded Friendly Notification Banner */}
          {isQuotaExceeded && (
            <section className="bg-gradient-to-r from-amber-500/10 via-amber-500/15 to-amber-500/10 border border-amber-300 rounded-2xl p-4 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4 animate-fade-in">
              <div className="flex items-start gap-3.5">
                <div className="p-2.5 bg-amber-100 text-amber-700 rounded-xl shrink-0 border border-amber-200 shadow-2xs">
                  <AlertTriangle className="w-5 h-5 text-amber-600 animate-pulse" />
                </div>
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="font-bold text-sm text-amber-950">
                      Firestore bepul kunlik o‘qish limiti (Free daily read quota) to‘ldi
                    </h4>
                    <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-amber-200 text-amber-900 rounded-md">
                      Oflayn Kesh Rejimi
                    </span>
                  </div>
                  <p className="text-xs text-amber-800 leading-relaxed max-w-3xl">
                    Firebase Spark (bepul) tarifining kunlik 50,000 ta so‘rov limiti bugun uchun tugagan. CRM ma’lumotlari mahalliy kesh (offline cache) orqali to‘liq saqlanib ko‘rsatilmoqda. Limit ertaga avtomatik yangilanadi yoki Blaze tarifiga o‘tib cheklovsiz ishlashingiz mumkin.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0 self-end md:self-center">
                <button
                  onClick={() => {
                    setIsQuotaExceeded(false);
                    setDbStatus('connecting');
                    window.location.reload();
                  }}
                  className="px-3 py-1.5 text-xs font-semibold text-amber-900 bg-amber-100 hover:bg-amber-200 border border-amber-300 rounded-xl transition flex items-center gap-1.5 cursor-pointer"
                  title="Qayta ulanishga urinish"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Qayta tekshirish</span>
                </button>
                <a
                  href={FIRESTORE_UPGRADE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3.5 py-1.5 text-xs font-bold text-white bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-700 hover:to-amber-800 rounded-xl transition shadow-xs flex items-center gap-1.5"
                >
                  <span>Limitni kengaytirish</span>
                  <span className="text-[10px] opacity-80">↗</span>
                </a>
              </div>
            </section>
          )}

          {activeMainTab === 'targetolog_linklari' && (session.role === 'superadmin' || session.role === 'targetolog') ? (
            <section className="animate-fade-in space-y-4">
              <RegistrationLinksView 
                links={registrationLinks}
                leads={targetologLeads}
                branches={branches}
                currentSession={session}
                targetologists={targetologists}
                onCreateLink={handleCreateRegistrationLink}
                onUpdateLink={handleUpdateRegistrationLink}
                onDeleteLink={handleDeleteRegistrationLink}
              />
            </section>
          ) : activeMainTab === 'targetolog_lidlari' ? (
            <section className="animate-fade-in space-y-4">
              <TargetologLeadsView 
                leads={visibleTargetologLeads}
                targetologists={targetologists}
                branches={branches}
                currentSession={session}
                registrationLinks={registrationLinks}
                onNavigateToLinks={
                  (session.role === 'superadmin' || session.role === 'targetolog')
                    ? () => setActiveMainTab('targetolog_linklari')
                    : undefined
                }
                onAddLead={handleAddTargetologLead}
                onUpdateLead={handleUpdateTargetologLead}
                onDeleteLead={handleDeleteTargetologLead}
                onConvertToStudent={handleConvertTargetologLeadToStudent}
                onAdminSetStatus={handleAdminSetStatus}
              />
            </section>
          ) : activeMainTab === 'eslatmalar' ? (
            <section className="animate-fade-in space-y-4">
              <RemindersSection 
                reminders={visibleReminders}
                students={visibleStudents}
                onAddReminder={handleAddReminder}
                onToggleReminder={handleToggleReminder}
                onDeleteReminder={handleDeleteReminder}
                onClearAllReminders={handleClearAllReminders}
                onClose={() => setActiveMainTab('murojaatlar')}
                isFullPage={true}
              />
            </section>
          ) : (
            <>
              {/* Top Analytical Metric Cards */}
              <section className="animate-fade-in">
                <TopStats 
                  students={visibleStudents}
                  selectedStatusFilter={selectedStatusFilter}
                  onSelectStatusFilter={setSelectedStatusFilter}
                  onExportDailyStats={handleExportDailyStats}
                  onExportWeeklyStats={handleExportWeeklyStats}
                  onExportAllStudents={handleExportAllStudents}
                  onClearAllData={() => setShowClearModal(true)}
                  readOnly={session?.role === 'statistics_viewer'}
                />
              </section>

              {/* Core Spreadsheet Table */}
              <section className="animate-fade-in">
                <ExcelTable 
                  students={visibleStudents}
                  onAddStudent={handleAddStudent}
                  onUpdateStudent={handleUpdateStudent}
                  onDeleteStudent={handleDeleteStudent}
                  onImportStudents={handleImportStudents}
                  selectedStatusFilter={selectedStatusFilter}
                  onSelectStatusFilter={setSelectedStatusFilter}
                  onExportDailyStats={handleExportDailyStats}
                  onExportWeeklyStats={handleExportWeeklyStats}
                  onExportAllStudents={handleExportAllStudents}
                  readOnly={session?.role === 'statistics_viewer'}
                />
              </section>
            </>
          )}
        </main>

        {/* Footer Bar */}
        <footer className="px-4 md:px-6 py-3 border-t border-slate-200 bg-white text-xs text-slate-500 flex flex-col sm:flex-row justify-between items-center gap-2 select-none shadow-2xs">
          <div>© 2026 MAGISTR CRM SYSTEM • Version 4.3.0</div>
          <div className="flex items-center gap-4 font-mono text-[11px]">
            <span>DATABASE: <strong className="text-blue-600">STABLE</strong></span>
            <span>SYNC: <strong className="text-emerald-600">CONNECTED</strong></span>
          </div>
        </footer>
      </div>

      {/* Manual Advanced Student Addition Overlay Modal */}
      <ModalOverlay
        isOpen={showStudentModal}
        onClose={() => setShowStudentModal(false)}
        maxWidth="max-w-xl"
      >
        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full overflow-hidden animate-slide-up my-auto">
            
            <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <div className="flex items-center gap-2">
                <UserCheck className="w-5 h-5 text-blue-600" />
                <h3 className="text-md font-bold text-slate-800">Yangi Murojaat va O'quvchi Qo'shish</h3>
              </div>
              <button 
                onClick={() => setShowStudentModal(false)}
                className="p-1 hover:bg-slate-200 text-slate-400 hover:text-slate-600 rounded-lg transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleModalStudentSubmit} className="p-6 space-y-4">
              
              {/* Branch Selection or Indicator */}
              {session.role === 'superadmin' ? (
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Qaysi filialga biriktiriladi? *</label>
                  <div className="relative">
                    <Building2 className="absolute left-3 top-2.5 h-4.5 w-4.5 text-slate-400" />
                    <select
                      value={modalBranchId}
                      onChange={(e) => setModalBranchId(e.target.value)}
                      className="w-full text-sm bg-slate-50 border border-slate-200 focus:border-blue-500 focus:bg-white rounded-lg pl-9 pr-3 py-2 text-slate-800 focus:outline-none transition font-medium cursor-pointer"
                      id="modal-student-branch-select"
                    >
                      {branches.map(b => (
                        <option key={b.id} value={b.id}>🏢 {b.name} ({b.username})</option>
                      ))}
                    </select>
                  </div>
                </div>
              ) : (
                <div className="bg-blue-50 border border-blue-200/80 rounded-xl p-2.5 flex items-center justify-between text-xs text-blue-900">
                  <div className="flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-blue-600" />
                    <span>Filial: <strong>{session.branchName || DEFAULT_BRANCH_NAME}</strong></span>
                  </div>
                  <span className="pill pill-blue font-mono">login: {session.username}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-600 mb-1">Ism-familya *</label>
                  <div className="relative">
                    <User className="absolute left-3 top-2.5 h-4.5 w-4.5 text-slate-400" />
                    <input
                      type="text"
                      required
                      placeholder="Masalan: Jasur Ergashev"
                      value={newStudent.name}
                      onChange={(e) => setNewStudent(prev => ({ ...prev, name: e.target.value }))}
                      className="w-full text-sm bg-slate-50 border border-slate-200 focus:border-blue-500 focus:bg-white rounded-lg pl-9 pr-3 py-2 text-slate-800 focus:outline-none transition"
                      id="modal-student-name"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Yosh</label>
                  <input
                    type="number"
                    min="3"
                    max="100"
                    placeholder="16"
                    value={newStudent.age}
                    onChange={(e) => setNewStudent(prev => ({ ...prev, age: parseInt(e.target.value, 10) || 16 }))}
                    className="w-full text-sm bg-slate-50 border border-slate-200 focus:border-blue-500 focus:bg-white rounded-lg px-3 py-2 text-slate-800 focus:outline-none transition"
                    id="modal-student-age"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Telefon 1 <span className="text-rose-500 font-bold">*</span>
                  </label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-2.5 h-4.5 w-4.5 text-slate-400" />
                    <input
                      type="text"
                      required
                      placeholder="+998 (99) 987-65-43"
                      value={newStudent.phone}
                      onChange={(e) => setNewStudent(prev => ({ ...prev, phone: e.target.value }))}
                      className="w-full text-sm bg-slate-50 border border-slate-200 focus:border-blue-500 focus:bg-white rounded-lg pl-9 pr-3 py-2 text-slate-800 focus:outline-none transition font-mono"
                      id="modal-student-phone"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Telefon 2 <span className="text-rose-500 font-bold">* (Majburiy)</span>
                  </label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-2.5 h-4.5 w-4.5 text-slate-400" />
                    <input
                      type="text"
                      required
                      placeholder="+998 (90) 111-22-33"
                      value={newStudent.phone2}
                      onChange={(e) => setNewStudent(prev => ({ ...prev, phone2: e.target.value }))}
                      className="w-full text-sm bg-slate-50 border border-slate-200 focus:border-blue-500 focus:bg-white rounded-lg pl-9 pr-3 py-2 text-slate-800 focus:outline-none transition font-mono"
                      id="modal-student-phone2"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Fan</label>
                  <div className="relative">
                    <BookOpen className="absolute left-3 top-2.5 h-4.5 w-4.5 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Ingliz tili"
                      value={newStudent.subject}
                      onChange={(e) => setNewStudent(prev => ({ ...prev, subject: e.target.value }))}
                      className="w-full text-sm bg-slate-50 border border-slate-200 focus:border-blue-500 focus:bg-white rounded-lg pl-9 pr-3 py-2 text-slate-800 focus:outline-none transition"
                      id="modal-student-subject"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Ustoz</label>
                  <div className="relative">
                    <GraduationCap className="absolute left-3 top-2.5 h-4.5 w-4.5 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Mr. Jasurbek"
                      value={newStudent.teacher}
                      onChange={(e) => setNewStudent(prev => ({ ...prev, teacher: e.target.value }))}
                      className="w-full text-sm bg-slate-50 border border-slate-200 focus:border-blue-500 focus:bg-white rounded-lg pl-9 pr-3 py-2 text-slate-800 focus:outline-none transition"
                      id="modal-student-teacher"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Guruh</label>
                  <input
                    type="text"
                    placeholder="IELTS-12"
                    value={newStudent.group}
                    onChange={(e) => setNewStudent(prev => ({ ...prev, group: e.target.value }))}
                    className="w-full text-sm bg-slate-50 border border-slate-200 focus:border-blue-500 focus:bg-white rounded-lg px-3 py-2 text-slate-800 focus:outline-none transition font-semibold"
                    id="modal-student-group"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Kelish kuni *</label>
                  <div className="relative">
                    <Calendar className="absolute left-3 top-2.5 h-4.5 w-4.5 text-slate-400" />
                    <input
                      type="date"
                      required
                      value={newStudent.regDate}
                      onChange={(e) => setNewStudent(prev => ({ ...prev, regDate: e.target.value }))}
                      className="w-full text-sm bg-slate-50 border border-slate-200 focus:border-blue-500 focus:bg-white rounded-lg pl-9 pr-3 py-2 text-slate-800 focus:outline-none transition"
                      id="modal-student-regdate"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Status *</label>
                  <div className="relative">
                    <Tag className="absolute left-3 top-2.5 h-4.5 w-4.5 text-slate-400" />
                    <select
                      value={newStudent.status}
                      onChange={(e) => setNewStudent(prev => ({ ...prev, status: e.target.value as StudentStatus }))}
                      className="w-full text-sm bg-slate-50 border border-slate-200 focus:border-blue-500 focus:bg-white rounded-lg pl-9 pr-3 py-2 text-slate-800 focus:outline-none transition font-medium cursor-pointer"
                      id="modal-student-status"
                    >
                      {STATUS_OPTIONS.map(opt => (
                        <option key={opt} value={opt}>{opt}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Kursga qanday keldi field */}
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Kursga qanday keldi? *</label>
                <div className="relative">
                  <Share2 className="absolute left-3 top-2.5 h-4.5 w-4.5 text-slate-400" />
                  <select
                    value={modalSource}
                    onChange={(e) => {
                      setModalSource(e.target.value);
                      if (e.target.value !== 'Boshqa...') {
                        setModalCustomSource('');
                      }
                    }}
                    className="w-full text-sm bg-slate-50 border border-slate-200 focus:border-blue-500 focus:bg-white rounded-lg pl-9 pr-3 py-2 text-slate-800 focus:outline-none transition font-medium cursor-pointer"
                    id="modal-student-source"
                  >
                    {LEAD_SOURCES.map(ls => (
                      <option key={ls} value={ls}>{ls}</option>
                    ))}
                  </select>
                </div>

                {modalSource === 'Boshqa...' && (
                  <div className="mt-2">
                    <label className="block text-[11px] font-bold text-blue-700 mb-1">Qanday kelganini yozing *</label>
                    <input
                      type="text"
                      required
                      placeholder="Masalan: Tashqi reklama, Banner orqali kelgan"
                      value={modalCustomSource}
                      onChange={(e) => setModalCustomSource(e.target.value)}
                      className="w-full text-xs bg-slate-50 border border-blue-300 focus:bg-white rounded-lg px-3 py-2 text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500 transition"
                      id="modal-student-custom-source"
                    />
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Sharh / Izoh</label>
                <textarea
                  placeholder="Sinov darslari va qo'shimcha eslatmalar..."
                  value={newStudent.comment}
                  onChange={(e) => setNewStudent(prev => ({ ...prev, comment: e.target.value }))}
                  rows={2}
                  className="w-full text-xs bg-slate-50 border border-slate-200 focus:border-blue-500 focus:bg-white rounded-lg px-3 py-2 text-slate-800 focus:outline-none transition"
                  id="modal-student-comment"
                />
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowStudentModal(false)}
                  className="px-4 py-2 border border-slate-200 text-slate-600 text-sm font-semibold rounded-lg hover:bg-slate-50 transition"
                >
                  Bekor qilish
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg transition inline-flex items-center gap-1.5 shadow-sm"
                  id="modal-student-submit-btn"
                >
                  <Check className="w-4 h-4" /> CRM Bazasiga Saqlash
                </button>
              </div>

            </form>

          </div>
      </ModalOverlay>

      {/* Custom Student Deletion Confirmation Overlay Modal */}
      <ModalOverlay
        isOpen={!!studentToDelete}
        onClose={() => setStudentToDelete(null)}
        maxWidth="max-w-md"
      >
        {studentToDelete && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full overflow-hidden animate-slide-up my-auto">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-rose-50 text-rose-800">
              <div className="flex items-center gap-2">
                <Trash2 className="w-5 h-5 text-rose-600 animate-pulse" />
                <h3 className="text-md font-bold">O'quvchini ro'yxatdan o'chirish</h3>
              </div>
              <button 
                onClick={() => setStudentToDelete(null)}
                className="p-1 hover:bg-rose-100 text-rose-500 rounded-lg transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <p className="text-sm text-slate-700 leading-relaxed">
                Haqiqatan ham <strong className="text-slate-950 font-bold">{studentToDelete.name}</strong> (ID: {studentToDelete.id}) ismli o'quvchini tizimdan o'chirib tashlamoqchimisiz?
              </p>
              
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs text-slate-600 space-y-2">
                <div><span className="font-semibold text-slate-400">Fan:</span> <span className="font-semibold text-slate-800">{studentToDelete.subject || studentToDelete.course || '—'}</span></div>
                <div><span className="font-semibold text-slate-400">Telefon 1:</span> <span className="font-mono text-slate-800">{studentToDelete.phone || '—'}</span></div>
                <div><span className="font-semibold text-slate-400">Status:</span> <span className="font-semibold text-slate-800">{studentToDelete.status || '—'}</span></div>
              </div>
              
              <p className="text-xs text-red-500 font-semibold bg-rose-50/50 p-2.5 rounded-lg border border-rose-100/30">
                ⚠️ Diqqat: Ushbu ma'lumot bulutli ma'lumotlar bazasidan (Firebase) o'chiriladi.
              </p>
            </div>

            <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setStudentToDelete(null)}
                className="px-4 py-2 border border-slate-200 text-slate-600 text-sm font-semibold rounded-lg hover:bg-slate-100 transition cursor-pointer"
              >
                Bekor qilish
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await deleteDoc(doc(db, 'students', studentToDelete.id));
                    setStudentToDelete(null);
                  } catch (error) {
                    handleFirestoreError(error, OperationType.DELETE, `students/${studentToDelete.id}`);
                  }
                }}
                className="px-5 py-2 bg-red-600 hover:bg-red-700 text-white text-sm font-semibold rounded-lg transition shadow-sm inline-flex items-center gap-1.5 cursor-pointer"
                id="btn-confirm-delete-student"
              >
                <Trash2 className="w-4 h-4" /> Ha, o'chirilsin
              </button>
            </div>
          </div>
        )}
      </ModalOverlay>

      {/* Clear Database Confirmation Modal */}
      <ModalOverlay
        isOpen={showClearModal}
        onClose={() => setShowClearModal(false)}
        maxWidth="max-w-md"
      >
        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full overflow-hidden animate-slide-up p-6 space-y-5 my-auto">
          <div className="flex items-center gap-3 text-rose-600">
            <div className="p-3 bg-rose-100 rounded-full">
              <AlertTriangle className="w-6 h-6 text-rose-600" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900">Barcha ma'lumotlarni tozalash</h3>
              <p className="text-xs text-slate-500">Ushbu amal bazadagi barcha murojaatlarni o'chirib tashlaydi</p>
            </div>
          </div>

          <p className="text-sm text-slate-700 bg-slate-50 p-3.5 rounded-xl border border-slate-200 leading-relaxed">
            Haqiqatan ham bazadagi barcha <strong>{students.length} ta</strong> o'quvchi va eslamalarni bulutli bazadan tozalab tashlamoqchimisiz?
          </p>

          <div className="flex flex-col gap-2 pt-2">
            <button
              type="button"
              onClick={handleClearAllData}
              disabled={isClearing}
              className="w-full py-2.5 px-4 bg-rose-600 hover:bg-rose-700 text-white font-bold text-sm rounded-xl transition flex items-center justify-center gap-2 shadow-sm cursor-pointer disabled:opacity-50"
              id="btn-confirm-clear-database"
            >
              {isClearing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
              {isClearing ? "Tozalanmoqda..." : "Ha, barcha ma'lumotlarni tozalash"}
            </button>

            <button
              type="button"
              onClick={handleRestoreSampleData}
              disabled={isClearing}
              className="w-full py-2 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs rounded-xl transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              id="btn-restore-demo-data"
            >
              <RefreshCw className="w-3.5 h-3.5 text-slate-500" />
              Namuna (demo) ma'lumotlarni yuklash
            </button>

            <button
              type="button"
              onClick={() => setShowClearModal(false)}
              disabled={isClearing}
              className="w-full py-2 px-4 text-slate-500 hover:text-slate-800 text-xs font-medium transition cursor-pointer"
            >
              Bekor qilish
            </button>
          </div>
        </div>
      </ModalOverlay>

      {/* Admin Login Modal */}
      <AdminLoginModal
        isOpen={showAdminLoginModal}
        onClose={() => setShowAdminLoginModal(false)}
        onLoginSuccess={handleAdminLogin}
      />

      {/* General Multi-Branch / Super Admin Auth Modal */}
      <AuthLoginModal
        isOpen={showAuthModal}
        onClose={() => setShowAuthModal(false)}
        branches={branches}
        targetologists={targetologists}
        statisticsViewers={statisticsViewers}
        adminConfig={adminConfig}
        onLoginSuccess={handleLoginSuccess}
      />

      {/* Admin Panel Modal with Branches Tab & Security Settings */}
      <AdminPanelModal
        isOpen={showAdminPanelModal}
        onClose={() => setShowAdminPanelModal(false)}
        students={students}
        reminders={reminders}
        adminConfig={adminConfig}
        isAdminLoggedIn={isAdminLoggedIn}
        onLogin={handleAdminLogin}
        onLogout={handleAdminLogout}
        onClearAllData={() => {
          setShowClearModal(true);
        }}
        onRestoreSampleData={handleRestoreSampleData}
        onExportDailyStats={handleExportDailyStats}
        onExportWeeklyStats={handleExportWeeklyStats}
        onExportAllStudents={handleExportAllStudents}
        dbStatus={dbStatus}
        branches={branches}
        onAddBranch={handleAddBranch}
        onUpdateBranch={handleUpdateBranch}
        onDeleteBranch={handleDeleteBranch}
        targetologists={targetologists}
        onAddTargetologist={handleAddTargetologist}
        onUpdateTargetologist={handleUpdateTargetologist}
        onDeleteTargetologist={handleDeleteTargetologist}
        statisticsViewers={statisticsViewers}
        onAddStatisticsViewer={handleAddStatisticsViewer}
        onUpdateStatisticsViewer={handleUpdateStatisticsViewer}
        onDeleteStatisticsViewer={handleDeleteStatisticsViewer}
        onMigrateLegacyData={handleMigrateLegacyData}
        onUpdateAdminConfig={handleUpdateAdminConfig}
        onOpenTelegramModal={() => setShowTelegramBotModal(true)}
      />

      {/* Telegram Bot Sozlamalari Modali (Faqat Super Admin) */}
      <TelegramBotModal
        isOpen={showTelegramBotModal}
        onClose={() => setShowTelegramBotModal(false)}
        isAdmin={isAdminLoggedIn}
        adminPassword={adminConfig.password}
        students={students}
        branches={branches}
        onConfigUpdated={async () => {
          const res = await safeFetchJson<any>('/api/telegram/status');
          if (res.ok && res.data) {
            setTelegramBotStatus({
              isActive: !!res.data.isActive,
              hasToken: !!res.data.botTokenConfigured,
              hasRahbarId: !!(res.data.usersCount > 0),
              botUsername: res.data.botUsername
            });
          }
        }}
      />

      {/* Standalone Branch Management Modal */}
      <BranchManagementModal
        isOpen={showBranchModal}
        onClose={() => setShowBranchModal(false)}
        branches={branches}
        adminUsername={adminConfig.username}
        students={students}
        reminders={reminders}
        onAddBranch={handleAddBranch}
        onUpdateBranch={handleUpdateBranch}
        onDeleteBranch={handleDeleteBranch}
        onSelectBranchFilter={(bId) => {
          setSelectedBranchFilter(bId);
          setShowBranchModal(false);
        }}
        onMigrateLegacyData={handleMigrateLegacyData}
      />

      {/* 1-Kunlik Registratsiya Hisoboti Modali */}
      {showDailyReportModal && (
        <DailyReportModal
          students={visibleStudents}
          onClose={() => setShowDailyReportModal(false)}
        />
      )}

      {/* Student Detail Modal (Opened from notification, direct link, or search) */}
      {selectedStudent && (
        <StudentDetailModal
          student={selectedStudent}
          onClose={() => setSelectedStudent(null)}
          onUpdateStudent={handleUpdateStudent}
          onDeleteStudent={handleDeleteStudent}
          readOnly={session?.role === 'statistics_viewer'}
        />
      )}
    </div>
  );
}
