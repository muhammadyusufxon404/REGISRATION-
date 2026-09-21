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
  role: 'superadmin' | 'branch';
  username: string;
  branchId?: string;
  branchName?: string;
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
  id: string;          // ID: STD-1001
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

