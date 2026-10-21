export type StudentStatus = 
  | '🟡 Yangi murojaat'
  | '🟠 Sinov darsiga keldi'
  | '🟢 O‘qishga qoldi'
  | '🔴 Rad etdi'
  | '⚪️ Keyinroq keladi';

export const STATUS_OPTIONS: StudentStatus[] = [
  '🟡 Yangi murojaat',
  '🟠 Sinov darsiga keldi',
  '🟢 O‘qishga qoldi',
  '🔴 Rad etdi',
  '⚪️ Keyinroq keladi'
];

export const LEAD_SOURCES = [
  'Telegram',
  'Instagram',
  'Do‘sti tavsiya qilgan',
  'MyFriend',
  'O‘qituvchini eshitib kelgan',
  'Magistrni o‘zi bilardi',
  'Boshqa...'
] as const;

export type LeadSource = typeof LEAD_SOURCES[number];

export const DEFAULT_BRANCH_ID = 'guliston1';
export const DEFAULT_BRANCH_NAME = 'Guliston 1-filial';

export interface Branch {
  id: string;          // e.g., 'guliston1', 'guliston2'
  name: string;        // e.g., 'Guliston 1-filial'
  username: string;    // e.g., 'guliston1'
  password: string;    // e.g., '7777'
  isActive: boolean;
  createdAt: string;   // YYYY-MM-DD
  address?: string;
  phone?: string;
}

export interface SuperAdminConfig {
  username: string;
  password: string;
  updatedAt?: string;
}

export const DEFAULT_ADMIN_CONFIG: SuperAdminConfig = {
  username: 'magistr',
  password: '7777'
};

export interface AuthSession {
  role: 'superadmin' | 'branch' | 'targetolog' | 'statistics_viewer';
  username: string;
  name?: string;
  branchId?: string;
  branchName?: string;
  targetologistId?: string;
  targetologistName?: string;
}

export interface StatisticsViewer {
  id: string;          // e.g., 'sv-1001'
  name: string;        // F.I.Sh
  username: string;    // Login
  password: string;    // Vaqtinchalik yoki o'rnatilgan parol
  role: 'statistics_viewer';
  isActive: boolean;
  createdAt: string;   // YYYY-MM-DD
  phone?: string;
}

export interface Targetologist {
  id: string;          // e.g., 'targ-1001'
  name: string;        // Ism-familiya
  username: string;    // Login
  password: string;    // Parol
  isActive: boolean;
  createdAt: string;   // YYYY-MM-DD
  phone?: string;
}

export type TargetologLeadStatus = 
  | 'Yangi'
  | 'O‘qishga qoldi'
  | 'Rad etdi'
  | 'Keyinroq keladi'
  | 'Ko‘tarmadi';

export const TARGETOLOG_LEAD_STATUSES: TargetologLeadStatus[] = [
  'Yangi',
  'O‘qishga qoldi',
  'Rad etdi',
  'Keyinroq keladi',
  'Ko‘tarmadi'
];

export const TARGETOLOG_COURSES = [
  'IELTS',
  'Ingliz tili',
  'Koreys tili',
  'Rus tili',
  'Nemis tili',
  'Turk tili',
  'Xitoy tili',
  'Boshqa'
] as const;

export type TargetologCourse = typeof TARGETOLOG_COURSES[number];

export interface RegistrationLink {
  id: string;                  // RL-1727400000
  slug: string;                // ielts-85
  title: string;               // "IELTS 8.5 reklama"
  course: string;              // "IELTS"
  branchId: string;            // "guliston1"
  branchName: string;          // "Guliston 1-filial"
  bannerUrl?: string;          // Banner image URL or base64
  bannerPreset?: string;       // Default preset id
  targetologistId: string;     // Targetolog ID
  targetologistName: string;   // Targetolog ismi
  targetologistUsername?: string;
  createdAt: string;           // ISO date-time
  date: string;                // YYYY-MM-DD
  isActive: boolean;           // Faol yoki nofaol
  totalVisits?: number;        // Landing page ko'rishlar soni
  totalSubmissions?: number;   // Jami ro'yxatdan o'tganlar soni
  clicksCount?: number;        // Alias for visits
  expiresAt?: string;          // Optional expiration timestamp
}

export type TargetLeadStatusState = 
  | 'pending_admin'      // Lid CRM'da ko'rinadi, status belgilash yopiq, INSTAGRAM ko'rsatiladi
  | 'ready_for_status'   // Admin «O‘qishga qoldi»ni bosgan, status belgilashga ruxsat ochilgan
  | 'status_assigned';   // Mas’ul xodim mavjud statuslardan birini tanlagan

export interface TargetologLead {
  id: string;                  // TL-1001
  name: string;                // Ism (majburiy)
  phone: string;               // Telefon raqami (majburiy)
  subject: string;             // Fan (majburiy)
  branchId: string;            // Biriktirilgan filial ID (majburiy)
  branchName: string;          // Biriktirilgan filial nomi (majburiy)
  comment?: string;            // Izoh (ixtiyoriy)
  createdAt: string;           // ISO date-time
  date: string;                // YYYY-MM-DD
  status: TargetologLeadStatus;// Status
  targetologistId: string;     // Targetolog ID
  targetologistName: string;   // Targetolog ismi
  targetologistUsername?: string;
  adminCallStatus?: string;    // Qo'ng'iroq holati
  adminComment?: string;       // Admin izohi suhbatdan keyin
  convertedStudentId?: string; // Asosiy bazaga o'tgan bo'lsa STD/TL ID
  convertedAt?: string;
  linkId?: string;             // Qaysi ro'yxatdan o'tish linki orqali kelgani
  linkSlug?: string;           // Link slug
  linkTitle?: string;          // Link nomi (masalan: "IELTS 8.5 reklama")
  source?: string;             // "Instagram / Target"

  // TARGET INTEGRATION FIELDS
  targetStatusState?: TargetLeadStatusState;
  adminConfirmed?: boolean;
  adminConfirmedAt?: string;
  adminConfirmedBy?: string;
}

export type CallStatus = 
  | '🟢 Keladi'
  | '🔴 Ko‘tarmadi'
  | '🟡 Ochiq chiqdi';

export const CALL_STATUS_OPTIONS: CallStatus[] = [
  '🟢 Keladi',
  '🔴 Ko‘tarmadi',
  '🟡 Ochiq chiqdi'
];

export interface Student {
  id: string;          // ID: STD-1001 yoki TL-172932...
  name: string;        // Ism-familya
  age: number;         // Yosh
  phone: string;       // Telefon 1
  phone2: string;      // Telefon 2
  subject: string;     // Fan
  teacher: string;     // Ustoz
  group: string;       // Guruh
  regDate: string;     // Kelish kuni (YYYY-MM-DD)
  registeredAt?: string; // Registratsiya qilingan aniq sana va vaqt (ISO yoki 08.09.2026 | 19:11, o'zgarmas)
  source?: string;     // Kursga qanday kelgani (Telegram, Instagram, Do'sti tavsiya qilgan, etc.)
  callStatus?: CallStatus | string; // Qo'ng'iroq holati: 🟢 Keladi, 🔴 Ko‘tarmadi, 🟡 Ochiq chiqdi
  callComment?: string; // Qo'ng'iroq kommentariyasi (masalan: "Bugun soat 18:00 da keladi")
  status: StudentStatus; // Status (tanlash orqali)
  comment?: string;    // Sharh / Izoh
  branchId?: string;   // Filial ID (agar yo'q bo'lsa avtomatik guliston1)
  branchName?: string; // Filial nomi
  targetologistId?: string; // Agar targetolog lididan kelgan bo'lsa
  targetologistName?: string; // Targetolog ismi

  // TARGET INTEGRATION FIELDS (CRM <-> Targetolog integratsiyasi)
  targetLeadId?: string;       // Bog'langan target lidining noyob IDsi
  targetStatusState?: TargetLeadStatusState; // 'pending_admin' | 'ready_for_status' | 'status_assigned'
  adminConfirmed?: boolean;    // Admin «O‘qishga qoldi»ni tasdiqlaganmi
  adminConfirmedAt?: string;   // Tasdiqlangan vaqt
  adminConfirmedBy?: string;   // Tasdiqlagan admin

  // Backward-compatibility properties
  parentPhone?: string;
  course?: string;
}

export interface Reminder {
  id: string;
  title: string;
  studentName?: string;
  dueDate: string;
  priority: 'yuqori' | 'orta' | 'past';
  completed: boolean;
  createdAt: string;
  branchId?: string;   // Filial ID
}

export interface TelegramUser {
  id: string;
  name: string;
  telegramId: string;
  role: string;
  active: boolean;
  createdAt: string;
  lastBotMessageId?: number;
  lastBotContentMessageId?: number;
  lastBotMenuAnchorId?: number;
}

export interface TelegramBotConfig {
  botToken: string;
  rahbarChatId?: string; // backwards compatibility
  isActive: boolean;
  botUsername?: string;
  botFirstName?: string;
  lastTestedAt?: string;
  lastDailyReportSentAt?: string;
  lastMorningRemindersSentAt?: string;
  notifyOnNewStudent?: boolean; // Real-time alert to leaders when student registered
  notifyDailyReportAt2359?: boolean; // Automatic 23:59 summary report
  notifyMorningDigestAt0900?: boolean; // Morning 09:00 task & reminder digest
  pollingStatus?: 'running' | 'idle' | 'error' | 'standby' | 'conflict_backoff';
  lastHeartbeatAt?: string;
  updatedAt?: string;
}

export const DEFAULT_TELEGRAM_CONFIG: TelegramBotConfig = {
  botToken: '',
  rahbarChatId: '',
  isActive: false,
  botUsername: '',
  botFirstName: '',
  notifyOnNewStudent: true,
  notifyDailyReportAt2359: true,
  notifyMorningDigestAt0900: true
};

// ==========================================
// NOTIFICATIONS SYSTEM (Bildirishnomalar tizimi)
// ==========================================
export type NotificationType = 
  | 'new_lead'            // Yangi murojaat kelganda
  | 'unhandled_lead'      // 15 daqiqa davomida ishlov berilmagan murojaat
  | 'student_registered'  // Yangi o'quvchi ro'yxatdan o'tganda (O'qishga qoldi)
  | 'status_changed'      // Murojaat statusi o'zgarganda
  | 'system';             // Tizim xabarnomasi

export interface AppNotification {
  id: string;             // Noyob kalit (masalan notif_new_STD-123 yoki notif_unhandled_TL-456)
  type: NotificationType;
  title: string;          // Sarlavha (masalan: "Yangi murojaat", "Ishlov berilmagan murojaat")
  message: string;        // Xabar matni
  studentId?: string;     // Bog'langan murojaat / o'quvchi IDsi
  branchId?: string;      // Filial ID
  branchName?: string;    // Filial nomi
  course?: string;        // Kurs / Fan
  source?: string;        // Manba (Telegram, Instagram, ...)
  oldStatus?: string;     // Eski status (status_changed bo'lsa)
  newStatus?: string;     // Yangi status (status_changed bo'lsa)
  read: boolean;          // O'qilganlik holati
  readAt?: string;        // O'qilgan vaqt
  createdAt: string;      // Yaratilgan vaqt (ISO format)
}
