import { Student, Branch, StudentStatus, STATUS_OPTIONS, DEFAULT_BRANCH_ID, Reminder } from '../src/types';

// Helper to get Tashkent date string (YYYY-MM-DD)
export function getTashkentDateString(dateObj: Date = new Date()): string {
  // Format in Asia/Tashkent (UTC+5)
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Tashkent',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  });
  return formatter.format(dateObj); // YYYY-MM-DD
}

// Helper to format date in Uzbek human readable form: "18-sentabr, 2026"
export function formatUzbekHumanDate(ymd: string): string {
  if (!ymd) return '';
  const [y, m, d] = ymd.split('-');
  const monthNames = [
    'yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun',
    'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'
  ];
  const mIndex = parseInt(m, 10) - 1;
  const monthName = monthNames[mIndex] || m;
  return `${parseInt(d, 10)}-${monthName}, ${y}`;
}

export function formatUzbekShortDate(ymd: string): string {
  if (!ymd) return '';
  const [y, m, d] = ymd.split('-');
  return `${d}.${m}.${y}`;
}

// Extract YMD from student registration
export function getStudentRegYMD(student: Student): string {
  if (student.registeredAt && student.registeredAt.trim()) {
    const raw = student.registeredAt.trim();
    if (raw.includes('T')) {
      return raw.split('T')[0];
    }
    if (raw.includes('.')) {
      const parts = raw.split('|')[0].trim().split('.');
      if (parts.length === 3) {
        const d = parts[0].padStart(2, '0');
        const m = parts[1].padStart(2, '0');
        const y = parts[2].length === 2 ? `20${parts[2]}` : parts[2];
        return `${y}-${m}-${d}`;
      }
    }
    const d = new Date(raw);
    if (!isNaN(d.getTime())) {
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    }
  }

  if (student.regDate && student.regDate.trim()) {
    const raw = student.regDate.trim();
    if (raw.includes('-')) return raw.split('T')[0];
    if (raw.includes('.')) {
      const parts = raw.split('.');
      if (parts.length === 3) {
        const d = parts[0].padStart(2, '0');
        const m = parts[1].padStart(2, '0');
        const y = parts[2].length === 2 ? `20${parts[2]}` : parts[2];
        return `${y}-${m}-${d}`;
      }
    }
  }
  return '';
}

// Filter students by period
export type PeriodType = 'today' | 'yesterday' | '7days' | '30days' | 'custom' | 'all';

export function filterStudentsByPeriod(
  students: Student[],
  period: PeriodType,
  customDateYMD?: string
): { filtered: Student[]; periodTitle: string; selectedDateYMD?: string } {
  const todayYMD = getTashkentDateString();
  const todayDate = new Date(`${todayYMD}T00:00:00Z`);

  switch (period) {
    case 'today': {
      const filtered = students.filter(s => getStudentRegYMD(s) === todayYMD);
      return {
        filtered,
        periodTitle: `Bugun (${formatUzbekShortDate(todayYMD)})`,
        selectedDateYMD: todayYMD
      };
    }
    case 'yesterday': {
      const yDate = new Date(todayDate);
      yDate.setUTCDate(yDate.getUTCDate() - 1);
      const yesterdayYMD = yDate.toISOString().split('T')[0];
      const filtered = students.filter(s => getStudentRegYMD(s) === yesterdayYMD);
      return {
        filtered,
        periodTitle: `Kecha (${formatUzbekShortDate(yesterdayYMD)})`,
        selectedDateYMD: yesterdayYMD
      };
    }
    case '7days': {
      const sevenDaysAgo = new Date(todayDate);
      sevenDaysAgo.setUTCDate(sevenDaysAgo.getUTCDate() - 6);
      const sevenDaysYMD = sevenDaysAgo.toISOString().split('T')[0];
      const filtered = students.filter(s => {
        const ymd = getStudentRegYMD(s);
        return ymd >= sevenDaysYMD && ymd <= todayYMD;
      });
      return {
        filtered,
        periodTitle: `Oxirgi 7 kun (${formatUzbekShortDate(sevenDaysYMD)} — ${formatUzbekShortDate(todayYMD)})`
      };
    }
    case '30days': {
      const thirtyDaysAgo = new Date(todayDate);
      thirtyDaysAgo.setUTCDate(thirtyDaysAgo.getUTCDate() - 29);
      const thirtyDaysYMD = thirtyDaysAgo.toISOString().split('T')[0];
      const filtered = students.filter(s => {
        const ymd = getStudentRegYMD(s);
        return ymd >= thirtyDaysYMD && ymd <= todayYMD;
      });
      return {
        filtered,
        periodTitle: `Oxirgi 30 kun (${formatUzbekShortDate(thirtyDaysYMD)} — ${formatUzbekShortDate(todayYMD)})`
      };
    }
    case 'custom': {
      const target = customDateYMD || todayYMD;
      const filtered = students.filter(s => getStudentRegYMD(s) === target);
      return {
        filtered,
        periodTitle: `${formatUzbekShortDate(target)} sanasi`,
        selectedDateYMD: target
      };
    }
    case 'all':
    default:
      return {
        filtered: students,
        periodTitle: 'Barcha davr'
      };
  }
}

export interface StatusItemStat {
  rawStatus: string;
  displayLabel: string;
  emoji: string;
  count: number;
  percentage: number;
}

export interface GroupedBranchStats {
  branchId: string;
  branchName: string;
  totalStudents: number;
  statuses: StatusItemStat[];
}

export interface OverallStatsResult {
  periodTitle: string;
  totalStudents: number;
  branches: GroupedBranchStats[];
  overallStatuses: StatusItemStat[];
}

// Canonical display emoji and label mapping for standard CRM statuses
// Telegram botda faqat quyidagi 5 ta holat bo'ladi:
// 1. 🆕 Yangi murojaatlar
// 2. 🔵 Sinov darsida
// 3. 🟢 O‘qishga qoldi
// 4. 🔴 Rad etdi
// 5. 🟡 Keyinroq keladi
export const CRM_STATUS_CONFIG = [
  { key: 'yangi', label: 'Yangi murojaatlar', emoji: '🆕' },
  { key: 'sinov', label: 'Sinov darsida', emoji: '🔵' },
  { key: 'oqishga_qoldi', label: 'O‘qishga qoldi', emoji: '🟢' },
  { key: 'rad', label: 'Rad etdi', emoji: '🔴' },
  { key: 'keyinroq', label: 'Keyinroq keladi', emoji: '🟡' },
] as const;

export type CRMStatusKey = typeof CRM_STATUS_CONFIG[number]['key'];

/**
 * Maps any raw student status string from CRM database to the exact 5 CRM categories
 */
export function classifyStudentStatus(s: Student): CRMStatusKey {
  const status = (s.status || '').trim();

  // 1. O'qishga qoldi ('🟢 O‘qishga qoldi')
  if (
    status === '🟢 O‘qishga qoldi' ||
    status.includes('qoldi') ||
    status.includes('Qoldi') ||
    status.toLowerCase().includes('oqishga') ||
    status.toLowerCase().includes('o‘qishga')
  ) {
    return 'oqishga_qoldi';
  }

  // 2. Sinov darsida ('🟠 Sinov darsiga keldi')
  if (
    status === '🟠 Sinov darsiga keldi' ||
    status.toLowerCase().includes('sinov')
  ) {
    return 'sinov';
  }

  // 3. Rad etdi ('🔴 Rad etdi')
  if (
    status === '🔴 Rad etdi' ||
    status.toLowerCase().includes('rad')
  ) {
    return 'rad';
  }

  // 4. Keyinroq keladi ('⚪️ Keyinroq keladi')
  if (
    status === '⚪️ Keyinroq keladi' ||
    status.toLowerCase().includes('keyinroq')
  ) {
    return 'keyinroq';
  }

  // 5. Default is Yangi murojaatlar ('🟡 Yangi murojaat')
  return 'yangi';
}

export function computeStatusBreakdown(studentList: Student[]): StatusItemStat[] {
  const total = studentList.length;
  const counts: Record<CRMStatusKey, number> = {
    yangi: 0,
    sinov: 0,
    oqishga_qoldi: 0,
    rad: 0,
    keyinroq: 0
  };

  studentList.forEach(s => {
    const key = classifyStudentStatus(s);
    counts[key] = (counts[key] || 0) + 1;
  });

  return CRM_STATUS_CONFIG.map(cfg => {
    const count = counts[cfg.key] || 0;
    // status soni / jami murojaat * 100
    const percentage = total > 0 ? Number(((count / total) * 100).toFixed(1)) : 0.0;
    return {
      rawStatus: cfg.key,
      displayLabel: cfg.label,
      emoji: cfg.emoji,
      count,
      percentage
    };
  });
}

// Generate comprehensive stats across branches and overall
export function calculateCRMStats(
  students: Student[],
  branches: Branch[],
  period: PeriodType = 'today',
  customDateYMD?: string,
  filterBranchId?: string
): OverallStatsResult {
  const { filtered, periodTitle } = filterStudentsByPeriod(students, period, customDateYMD);

  // Group branches
  // Create a map of active branches
  const branchMap = new Map<string, string>();
  if (branches && branches.length > 0) {
    branches.forEach(b => {
      branchMap.set(b.id, b.name);
    });
  }
  // Ensure default branch exists
  if (!branchMap.has(DEFAULT_BRANCH_ID)) {
    branchMap.set(DEFAULT_BRANCH_ID, 'Guliston 1-filial');
  }

  // Also include any branch IDs found in students
  filtered.forEach(s => {
    const bId = s.branchId || DEFAULT_BRANCH_ID;
    if (!branchMap.has(bId)) {
      branchMap.set(bId, s.branchName || bId);
    }
  });

  // Calculate per branch
  const branchStatsList: GroupedBranchStats[] = [];

  branchMap.forEach((branchName, branchId) => {
    if (filterBranchId && filterBranchId !== 'all' && branchId !== filterBranchId) {
      return;
    }

    const branchStudents = filtered.filter(s => (s.branchId || DEFAULT_BRANCH_ID) === branchId);
    const statuses = computeStatusBreakdown(branchStudents);

    branchStatsList.push({
      branchId,
      branchName,
      totalStudents: branchStudents.length,
      statuses
    });
  });

  // Sort branches: branches with most students first
  branchStatsList.sort((a, b) => b.totalStudents - a.totalStudents);

  // Overall calculations
  const effectiveStudents = filterBranchId && filterBranchId !== 'all'
    ? filtered.filter(s => (s.branchId || DEFAULT_BRANCH_ID) === filterBranchId)
    : filtered;

  const overallStatuses = computeStatusBreakdown(effectiveStudents);

  return {
    periodTitle,
    totalStudents: effectiveStudents.length,
    branches: branchStatsList,
    overallStatuses
  };
}

// -------------------------------------------------------------
// TELEGRAM MESSAGE FORMATTERS
// -------------------------------------------------------------

/**
 * Requirement #4 & #5 & #6:
 * Formats statistics by branch and overall summary
 */
export function formatFullStatsTelegramMessage(stats: OverallStatsResult): string {
  return formatAllBranchesSummaryTelegramMessage(stats);
}

/**
 * Requirement #3 & #4 & #8:
 * BARCHA FILIALLAR STATISTIKASI
 */
export function formatAllBranchesSummaryTelegramMessage(stats: OverallStatsResult): string {
  const lines: string[] = [];

  lines.push(`🌐 <b>BARCHA FILIALLAR STATISTIKASI</b>`);
  lines.push(`📅 <b>Davr:</b> ${stats.periodTitle}`);
  lines.push(`━━━━━━━━━━━━━━━━━━`);
  lines.push(`📋 Jami murojaat: <b>${stats.totalStudents} ta</b>\n`);

  stats.overallStatuses.forEach(st => {
    lines.push(`${st.emoji} ${st.displayLabel}: <b>${st.count} ta</b> <i>(${st.percentage}%)</i>`);
  });

  if (stats.branches.length > 0) {
    lines.push(`━━━━━━━━━━━━━━━━━━`);
    lines.push(`🏢 <b>Filiallar kesimida jami:</b>`);
    stats.branches.forEach(br => {
      lines.push(`• ${br.branchName}: <b>${br.totalStudents} ta</b>`);
    });
  }

  lines.push(`━━━━━━━━━━━━━━━━━━`);

  return lines.join('\n');
}

/**
 * Requirement #1 & #2 & #3 & #4:
 * Formats single branch statistics matching CRM dashboard exactly
 */
export function formatSingleBranchTelegramMessage(
  branchName: string,
  stats: OverallStatsResult
): string {
  const lines: string[] = [];
  const br = stats.branches.find(b => b.branchName.toLowerCase() === branchName.toLowerCase()) || stats.branches[0];

  lines.push(`🏢 <b>${branchName.toUpperCase()}</b>`);
  lines.push(`📅 <b>Davr:</b> ${stats.periodTitle}`);
  lines.push(`━━━━━━━━━━━━━━━━━━`);

  const total = br ? br.totalStudents : 0;
  lines.push(`📋 Jami murojaat: <b>${total} ta</b>\n`);

  if (br && br.statuses.length > 0) {
    br.statuses.forEach(st => {
      lines.push(`${st.emoji} ${st.displayLabel}: <b>${st.count} ta</b> <i>(${st.percentage}%)</i>`);
    });
  } else {
    lines.push(`<i>Ushbu filialda ushbu davr uchun murojaatlar topilmadi.</i>`);
  }
  lines.push(`━━━━━━━━━━━━━━━━━━`);

  return lines.join('\n');
}

// -------------------------------------------------------------
// SOURCES (MANBALAR) STATS LOGIC
// -------------------------------------------------------------
export interface SourceItemStat {
  sourceName: string;
  emoji: string;
  count: number;
  percentage: number;
}

export interface CRMSourcesResult {
  periodTitle: string;
  totalStudents: number;
  branchName?: string;
  sources: SourceItemStat[];
  branches: { branchId: string; branchName: string; totalStudents: number }[];
}

export const CANONICAL_SOURCES = [
  'Telegram',
  'Instagram',
  'Do‘sti tavsiya qilgan',
  'MyFriend',
  'O‘qituvchini eshitib kelgan',
  'MAGISTRni o‘zi bilardi',
  'Boshqa'
] as const;

export function normalizeLeadSource(rawSource?: string): string {
  if (!rawSource) return 'Boshqa';
  const trimmed = rawSource.trim();
  if (!trimmed) return 'Boshqa';

  // 1. Check if it starts with "boshqa" or contains "boshqa:" (case-insensitive)
  // Consolidates: "Boshqa", "Boshqa: eski o‘quvchi", "Boshqa: qidirib kelgan", "Boshqa: Nasiba", "Boshqa: banner", "Boshqa: do‘stlaridan eshitib kelgan", etc.
  if (/^boshqa\b/i.test(trimmed) || /^boshqa:/i.test(trimmed) || trimmed.toLowerCase().startsWith('boshqa')) {
    return 'Boshqa';
  }

  const s = trimmed.toLowerCase();

  // 2. Telegram
  if (s.includes('telegram')) return 'Telegram';

  // 3. Instagram
  if (s.includes('instagram')) return 'Instagram';

  // 4. Do‘sti tavsiya qilgan
  if (s.includes('do‘st') || s.includes("do'st") || s.includes('do`st') || s.includes('dost') || s.includes('tavsiya')) {
    return 'Do‘sti tavsiya qilgan';
  }

  // 5. MyFriend
  if (s === 'myfriend' || s.includes('myfriend') || s.includes('my friend')) {
    return 'MyFriend';
  }

  // 6. O‘qituvchini eshitib kelgan
  if (s.includes('o‘qituvchi') || s.includes("o'qituvchi") || s.includes('o`qituvchi') || s.includes('ustoz') || s.includes('eshitib')) {
    return 'O‘qituvchini eshitib kelgan';
  }

  // 7. MAGISTRni o‘zi bilardi
  if (s.includes('magistr') || s.includes('o‘zi bilardi') || s.includes("o'zi bilardi") || s.includes('o`zi bilardi')) {
    return 'MAGISTRni o‘zi bilardi';
  }

  // Standard external social platforms
  if (s.includes('facebook')) return 'Facebook';
  if (s.includes('tiktok')) return 'TikTok';
  if (s.includes('youtube')) return 'YouTube';

  // Any other custom notes entered in the text box belong under "Boshqa"
  return 'Boshqa';
}

export function getSourceEmoji(sourceName: string): string {
  const s = (sourceName || '').trim().toLowerCase();
  if (s.includes('telegram')) return '📱';
  if (s.includes('instagram')) return '📸';
  if (s.includes('do‘st') || s.includes("do'st") || s.includes('tavsiya')) return '👥';
  if (s.includes('myfriend') || s.includes('my friend')) return '🤝';
  if (s.includes('o‘qituvchi') || s.includes("o'qituvchi") || s.includes('ustoz')) return '👨‍🏫';
  if (s.includes('magistr')) return '🏫';
  if (s.includes('boshqa')) return '📝';
  if (s.includes('facebook')) return '🌐';
  if (s.includes('tiktok')) return '🎵';
  if (s.includes('youtube')) return '🎥';

  // Check if string already starts with an emoji
  const match = (sourceName || '').trim().match(/^(\p{Emoji_Presentation}|\p{Extended_Pictographic})/u);
  if (match) return match[0];

  return '📌';
}

export function computeSourcesBreakdown(studentList: Student[]): SourceItemStat[] {
  const total = studentList.length;
  const countMap = new Map<string, number>();

  studentList.forEach(s => {
    const canonical = normalizeLeadSource(s.source);
    countMap.set(canonical, (countMap.get(canonical) || 0) + 1);
  });

  const result: SourceItemStat[] = [];
  countMap.forEach((count, sourceName) => {
    if (count > 0) {
      const percentage = total > 0 ? Number(((count / total) * 100).toFixed(1)) : 0.0;
      result.push({
        sourceName,
        emoji: getSourceEmoji(sourceName),
        count,
        percentage
      });
    }
  });

  // Sort: highest count first. If equal, respect canonical order
  result.sort((a, b) => {
    if (b.count !== a.count) return b.count - a.count;
    const indexA = CANONICAL_SOURCES.indexOf(a.sourceName as any);
    const indexB = CANONICAL_SOURCES.indexOf(b.sourceName as any);
    if (indexA !== -1 && indexB !== -1) return indexA - indexB;
    return a.sourceName.localeCompare(b.sourceName);
  });

  return result;
}

export function calculateCRMSources(
  students: Student[],
  branches: Branch[],
  period: PeriodType = 'all',
  customDateYMD?: string,
  filterBranchId?: string
): CRMSourcesResult {
  const { filtered, periodTitle } = filterStudentsByPeriod(students, period, customDateYMD);

  const branchMap = new Map<string, string>();
  if (branches && branches.length > 0) {
    branches.filter(b => b.isActive !== false).forEach(b => branchMap.set(b.id, b.name));
  }
  if (!branchMap.has(DEFAULT_BRANCH_ID)) {
    branchMap.set(DEFAULT_BRANCH_ID, 'Guliston 1-filial');
  }

  filtered.forEach(s => {
    const bId = s.branchId || DEFAULT_BRANCH_ID;
    if (!branchMap.has(bId)) {
      branchMap.set(bId, s.branchName || bId);
    }
  });

  const branchesSummary: { branchId: string; branchName: string; totalStudents: number }[] = [];
  branchMap.forEach((name, id) => {
    const bCount = filtered.filter(s => (s.branchId || DEFAULT_BRANCH_ID) === id).length;
    branchesSummary.push({ branchId: id, branchName: name, totalStudents: bCount });
  });

  const effectiveStudents = filterBranchId && filterBranchId !== 'all'
    ? filtered.filter(s => (s.branchId || DEFAULT_BRANCH_ID) === filterBranchId)
    : filtered;

  const branchName = filterBranchId && filterBranchId !== 'all'
    ? branchMap.get(filterBranchId) || filterBranchId
    : undefined;

  const sources = computeSourcesBreakdown(effectiveStudents);

  return {
    periodTitle,
    totalStudents: effectiveStudents.length,
    branchName,
    sources,
    branches: branchesSummary
  };
}

export function formatSourcesTelegramMessage(
  data: CRMSourcesResult
): string {
  const lines: string[] = [];

  if (data.branchName) {
    lines.push(`🏢 <b>${data.branchName.toUpperCase()} MANBALARI</b>`);
  } else {
    lines.push(`📌 <b>BARCHA FILIALLAR MANBALARI</b>`);
  }

  lines.push(`📅 <b>Davr:</b> ${data.periodTitle}`);
  lines.push(`━━━━━━━━━━━━━━━━━━`);

  if (data.sources.length > 0) {
    data.sources.forEach(src => {
      lines.push(`${src.emoji} ${src.sourceName}: <b>${src.count} ta</b> — <b>${src.percentage.toFixed(1)}%</b>`);
    });
  } else {
    lines.push(`<i>Ushbu davrda hech qanday murojaat qayd etilmagan.</i>`);
  }

  lines.push(`━━━━━━━━━━━━━━━━━━`);
  lines.push(`📋 Jami: <b>${data.totalStudents} ta</b>`);

  return lines.join('\n');
}

/**
 * Main reply keyboard for Telegram Bot
 */
export const BOT_MAIN_MENU_KEYBOARD = {
  keyboard: [
    [{ text: '📊 Statistika' }, { text: '📌 Manba' }],
    [{ text: '📅 Kunlik hisobot' }, { text: '🏢 Filiallar' }],
    [{ text: '📈 Umumiy ko‘rsatkich' }, { text: '🔄 Yangilash' }]
  ],
  resize_keyboard: true,
  is_persistent: true,
  input_field_placeholder: 'Kerakli bo‘limni tanlang...'
};

/**
 * Instant notification when a new student is registered
 */
export function formatNewStudentNotification(student: Student, branchName: string): string {
  const lines: string[] = [];
  lines.push(`🆕 <b>YANGI O‘QUVCHI RO‘YXATGA OLINDI!</b>`);
  lines.push(`━━━━━━━━━━━━━━━━━━`);
  lines.push(`👤 <b>F.I.SH:</b> ${student.name}`);
  lines.push(`📞 <b>Telefon 1:</b> ${student.phone}`);
  if (student.phone2) {
    lines.push(`📞 <b>Telefon 2:</b> ${student.phone2}`);
  }
  lines.push(`🏢 <b>Filial:</b> ${branchName}`);
  if (student.subject) {
    lines.push(`📚 <b>Yo‘nalish / Fan:</b> ${student.subject}`);
  }
  lines.push(`📌 <b>Holat:</b> ${student.status || '🟡 Yangi murojaat'}`);
  if (student.source) {
    lines.push(`🌐 <b>Manba:</b> ${student.source}`);
  }
  if (student.comment) {
    lines.push(`📝 <b>Izoh:</b> ${student.comment}`);
  }
  lines.push(`🕒 <b>Vaqti:</b> ${student.registeredAt || getTashkentDateString()}`);
  lines.push(`━━━━━━━━━━━━━━━━━━`);
  lines.push(`<i>🤖 MAGISTR CRM tezkor bildirishnomasi</i>`);
  return lines.join('\n');
}

/**
 * Morning 09:00 task & reminder digest
 */
export function formatMorningRemindersMessage(reminders: Reminder[], todayYMD: string): string {
  const uzDate = formatUzbekHumanDate(todayYMD);
  const lines: string[] = [];

  lines.push(`🌅 <b>XAYRLI TONG! BUGUNGI VAZIFALAR (09:00)</b>`);
  lines.push(`📅 <b>${uzDate}</b>`);
  lines.push(`━━━━━━━━━━━━━━━━━━`);

  const activeReminders = reminders.filter(r => !r.completed && !(r as any).isDeleted);
  const todayTasks = activeReminders.filter(r => r.dueDate === todayYMD);
  const overdueTasks = activeReminders.filter(r => r.dueDate < todayYMD);

  if (todayTasks.length === 0 && overdueTasks.length === 0) {
    lines.push(`✅ <i>Bugungi kun uchun kechiktirilgan yoki kutilayotgan shoshilinch vazifalar mavjud emas. Barcha eslatmalar o'z vaqtida bajarilgan!</i>`);
  } else {
    if (overdueTasks.length > 0) {
      lines.push(`⚠️ <b>MUDDATI O'TGAN VAZIFALAR (${overdueTasks.length} ta):</b>`);
      overdueTasks.slice(0, 10).forEach(t => {
        const studentInfo = t.studentName ? ` (👤 ${t.studentName})` : '';
        lines.push(`🔴 <b>${t.title}</b>${studentInfo} — <i>Muddati: ${t.dueDate}</i>`);
      });
      if (overdueTasks.length > 10) {
        lines.push(`<i>... va yana ${overdueTasks.length - 10} ta muddatidan o'tgan vazifa</i>`);
      }
      lines.push(``);
    }

    if (todayTasks.length > 0) {
      lines.push(`📋 <b>BUGUN BAJARILISHI KERAK (${todayTasks.length} ta):</b>`);
      todayTasks.slice(0, 15).forEach(t => {
        const priorityIcon = t.priority === 'yuqori' ? '⚡️' : (t.priority === 'orta' ? '📌' : '▫️');
        const studentInfo = t.studentName ? ` (👤 ${t.studentName})` : '';
        lines.push(`${priorityIcon} <b>${t.title}</b>${studentInfo}`);
      });
      if (todayTasks.length > 15) {
        lines.push(`<i>... va yana ${todayTasks.length - 15} ta bugungi vazifa</i>`);
      }
    }
  }

  lines.push(`━━━━━━━━━━━━━━━━━━`);
  lines.push(`<i>CRM dagi eslatmalar va qayta aloqaga chiqishlar doimiy nazoratda!</i>`);
  return lines.join('\n');
}

/**
 * On-demand reminders list for "📋 Bugungi vazifalar" button
 */
export function formatRemindersListMessage(reminders: Reminder[], todayYMD: string): string {
  const active = reminders.filter(r => !(r as any).isDeleted);
  const todayTasks = active.filter(r => !r.completed && r.dueDate === todayYMD);
  const overdueTasks = active.filter(r => !r.completed && r.dueDate < todayYMD);
  const completedToday = active.filter(r => r.completed && r.dueDate === todayYMD);

  const lines: string[] = [];
  lines.push(`📋 <b>BUGUNGI VAZIFALAR VA ESLATMALAR</b>`);
  lines.push(`📅 <b>Sana:</b> ${formatUzbekShortDate(todayYMD)}`);
  lines.push(`━━━━━━━━━━━━━━━━━━`);

  if (todayTasks.length === 0 && overdueTasks.length === 0 && completedToday.length === 0) {
    lines.push(`<i>Hozircha bugun uchun kiritilgan eslatmalar mavjud emas.</i>`);
  } else {
    if (overdueTasks.length > 0) {
      lines.push(`⚠️ <b>Kechikkan vazifalar (${overdueTasks.length} ta):</b>`);
      overdueTasks.slice(0, 8).forEach(t => {
        lines.push(`🔴 ${t.title}${t.studentName ? ` (👤 ${t.studentName})` : ''} — <i>${t.dueDate}</i>`);
      });
      lines.push(``);
    }

    if (todayTasks.length > 0) {
      lines.push(`⏳ <b>Bugun kutilayotgan vazifalar (${todayTasks.length} ta):</b>`);
      todayTasks.slice(0, 10).forEach(t => {
        lines.push(`🟡 ${t.title}${t.studentName ? ` (👤 ${t.studentName})` : ''}`);
      });
      lines.push(``);
    }

    if (completedToday.length > 0) {
      lines.push(`✅ <b>Bugun bajarilgan (${completedToday.length} ta):</b>`);
      completedToday.slice(0, 5).forEach(t => {
        lines.push(`🟢 <s>${t.title}</s>${t.studentName ? ` (${t.studentName})` : ''}`);
      });
    }
  }

  lines.push(`━━━━━━━━━━━━━━━━━━`);
  return lines.join('\n');
}

/**
 * Period selection inline keyboard
 */
export const PERIOD_SELECTION_KEYBOARD = {
  inline_keyboard: [
    [
      { text: '📅 Bugun', callback_data: 'stat_period:today' },
      { text: '📅 Kecha', callback_data: 'stat_period:yesterday' }
    ],
    [
      { text: '🗓 Oxirgi 7 kun', callback_data: 'stat_period:7days' },
      { text: '🗓 Oxirgi 30 kun', callback_data: 'stat_period:30days' }
    ],
    [
      { text: '🌐 Barcha davr', callback_data: 'stat_period:all' }
    ]
  ]
};

/**
 * Requirement #11:
 * Formats Today's Quick Report (📅 Kunlik hisobot)
 */
export function formatTodayQuickReportMessage(stats: OverallStatsResult, todayYMD: string): string {
  const lines: string[] = [];
  const uzDate = formatUzbekShortDate(todayYMD);

  lines.push(`📅 <b>BUGUNGI STATISTIKA (${uzDate})</b>`);
  lines.push(`━━━━━━━━━━━━━━━━━━`);
  lines.push(`📋 Jami murojaat: <b>${stats.totalStudents} ta</b>\n`);

  stats.overallStatuses.forEach(st => {
    lines.push(`${st.emoji} ${st.displayLabel}: <b>${st.count} ta</b> <i>(${st.percentage}%)</i>`);
  });

  if (stats.branches.length > 0) {
    lines.push(`━━━━━━━━━━━━━━━━━━`);
    lines.push(`🏢 <b>Filiallar kesimida:</b>`);
    stats.branches.forEach(b => {
      lines.push(`• ${b.branchName}: <b>${b.totalStudents} ta</b>`);
    });
  }
  lines.push(`━━━━━━━━━━━━━━━━━━`);

  return lines.join('\n');
}

/**
 * Requirement #7 & #14:
 * Formats the strict 23:59 automatic daily report
 */
export function format2359DailyReportMessage(
  students: Student[],
  branches: Branch[],
  targetDateYMD: string
): string {
  const uzbekHumanDate = formatUzbekHumanDate(targetDateYMD);
  const stats = calculateCRMStats(students, branches, 'custom', targetDateYMD);

  const lines: string[] = [];

  lines.push(`━━━━━━━━━━━━━━━━━━`);
  lines.push(`📊 <b>MAGISTR KUNLIK HISOBOT</b>`);
  lines.push(`📅 <b>${uzbekHumanDate}</b>`);
  lines.push(`━━━━━━━━━━━━━━━━━━`);

  stats.branches.forEach((br) => {
    lines.push(``);
    lines.push(`🏢 <b>${br.branchName.toUpperCase()}</b>`);
    lines.push(`📋 Jami murojaat: <b>${br.totalStudents} ta</b>\n`);

    br.statuses.forEach(st => {
      lines.push(`${st.emoji} ${st.displayLabel}: <b>${st.count} ta</b> <i>(${st.percentage}%)</i>`);
    });

    lines.push(`──────────────────`);
  });

  lines.push(``);
  lines.push(`📈 <b>UMUMIY NATIJA</b>`);
  lines.push(`📋 Jami murojaat: <b>${stats.totalStudents} ta</b>\n`);

  stats.overallStatuses.forEach(st => {
    lines.push(`${st.emoji} ${st.displayLabel}: <b>${st.count} ta</b> <i>(${st.percentage}%)</i>`);
  });

  lines.push(`━━━━━━━━━━━━━━━━━━`);
  lines.push(`<i>🤖 MAGISTR CRM tizimidan avtomatik kunlik hisobot</i>`);

  return lines.join('\n');
}

/**
 * Welcome greeting for Rahbar
 */
export function formatWelcomeMessage(): string {
  return `👋 <b>Assalomu alaykum!</b>\n\nMAGISTR Registratsiya CRM hisobot botiga xush kelibsiz.\n\nQuyidagi menyu orqali barcha filiallar statistikasi va kunlik hisobotlarni real-time ko‘rishingiz mumkin:`;
}

/**
 * Unauthorized user response
 */
export function formatUnauthorizedMessage(): string {
  return `❌ <b>Sizda ushbu botdan foydalanish huquqi mavjud emas.</b>\n\nUshbu bot faqat MAGISTR Registratsiya CRM rahbariyati uchun mo‘ljallangan. Agar siz rahbar bo‘lsangiz, Super Admin CRM tizimida Telegram ID'ingizni ro‘yxatdan o‘tkazishi lozim.`;
}
