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
export function getStatusPresentation(status: string): { label: string; emoji: string } {
  const s = (status || '').trim();
  if (s.includes('O‘qishga qoldi') || s.includes('O\'qishga qoldi') || s.toLowerCase().includes('qoldi')) {
    return { label: 'Keldi', emoji: '🟢' };
  }
  if (s.includes('Keyinroq keladi') || s.toLowerCase().includes('keyinroq')) {
    return { label: 'Keyinroq keladi', emoji: '🟡' };
  }
  if (s.includes('Rad etdi') || s.toLowerCase().includes('rad')) {
    return { label: 'Rad etdi', emoji: '🔴' };
  }
  if (s.includes('Sinov darsiga') || s.toLowerCase().includes('sinov')) {
    return { label: 'Sinovda', emoji: '🔵' };
  }
  if (s.includes('Bog‘lanilmadi') || s.includes('Bog\'lanilmadi') || s.toLowerCase().includes('bog')) {
    return { label: 'Bog‘lanilmadi', emoji: '⚪' };
  }
  if (s.includes('Yangi murojaat') || s.toLowerCase().includes('yangi')) {
    return { label: 'Yangi murojaat', emoji: '🟡' };
  }

  // Dynamic fallback for any newly added CRM statuses
  let emoji = '📌';
  if (s.startsWith('🟢') || s.startsWith('🟡') || s.startsWith('🔴') || s.startsWith('🔵') || s.startsWith('⚪') || s.startsWith('🟠')) {
    emoji = s.slice(0, 2);
    return { label: s.slice(2).trim(), emoji };
  }
  return { label: s || 'Noma‘lum', emoji };
}

// Order of priority for display in reports
const STATUS_PRIORITY_ORDER: string[] = [
  'Keldi',
  'Keyinroq keladi',
  'Rad etdi',
  'Sinovda',
  'Bog‘lanilmadi',
  'Yangi murojaat'
];

export function computeStatusBreakdown(studentList: Student[]): StatusItemStat[] {
  const total = studentList.length;
  const countMap = new Map<string, { count: number; rawStatuses: Set<string>; emoji: string; label: string }>();

  studentList.forEach(s => {
    const raw = s.status || '🟡 Yangi murojaat';
    const { label, emoji } = getStatusPresentation(raw);
    const key = label;

    if (!countMap.has(key)) {
      countMap.set(key, { count: 0, rawStatuses: new Set(), emoji, label });
    }
    const item = countMap.get(key)!;
    item.count += 1;
    item.rawStatuses.add(raw);
  });

  // Ensure standard categories appear if there are students, or keep what exists
  STATUS_PRIORITY_ORDER.forEach(label => {
    if (!countMap.has(label)) {
      const defaultEmoji = getStatusPresentation(label).emoji;
      countMap.set(label, { count: 0, rawStatuses: new Set([label]), emoji: defaultEmoji, label });
    }
  });

  const result: StatusItemStat[] = [];
  countMap.forEach(({ count, emoji, label }) => {
    const percentage = total > 0 ? Number(((count / total) * 100).toFixed(1)) : 0.0;
    result.push({
      rawStatus: label,
      displayLabel: label,
      emoji,
      count,
      percentage
    });
  });

  // Sort by defined priority
  result.sort((a, b) => {
    const idxA = STATUS_PRIORITY_ORDER.indexOf(a.displayLabel);
    const idxB = STATUS_PRIORITY_ORDER.indexOf(b.displayLabel);
    if (idxA !== -1 && idxB !== -1) return idxA - idxB;
    if (idxA !== -1) return -1;
    if (idxB !== -1) return 1;
    return b.count - a.count;
  });

  return result;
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
  const lines: string[] = [];

  lines.push(`📊 <b>MAGISTR REGISTRATSIYA STATISTIKASI</b>`);
  lines.push(`📅 <b>Davr:</b> ${stats.periodTitle}`);
  lines.push(`━━━━━━━━━━━━━━━━━━`);

  // Filiallar bo'yicha
  if (stats.branches.length > 0) {
    stats.branches.forEach((br, idx) => {
      lines.push(``);
      lines.push(`🏢 <b>${br.branchName.toUpperCase()}</b>`);
      lines.push(`🆕 Yangi murojaatlar: <b>${br.totalStudents} ta</b>`);
      lines.push(``);
      lines.push(`Holatlar:`);

      br.statuses.forEach(st => {
        lines.push(`${st.emoji} ${st.displayLabel}: <b>${st.count} ta — ${st.percentage.toFixed(1)}%</b>`);
      });

      if (idx < stats.branches.length - 1) {
        lines.push(`──────────────────`);
      }
    });
  } else {
    lines.push(``);
    lines.push(`<i>Ushbu davrda hech qanday murojaat qayd etilmagan.</i>`);
  }

  // Umumiy ko'rsatkich
  lines.push(``);
  lines.push(`━━━━━━━━━━━━━━━━━━`);
  lines.push(`📈 <b>UMUMIY KO‘RSATKICH</b>`);
  lines.push(`🆕 Jami murojaatlar: <b>${stats.totalStudents} ta</b>`);
  lines.push(``);

  stats.overallStatuses.forEach(st => {
    lines.push(`${st.emoji} ${st.displayLabel}: <b>${st.count} ta — ${st.percentage.toFixed(1)}%</b>`);
  });
  lines.push(`━━━━━━━━━━━━━━━━━━`);

  return lines.join('\n');
}

/**
 * Requirement #8:
 * BARCHA FILIALLARNI BIR VAQTDA KO‘RISH
 * Har bir filial soni, keyin JAMI, keyin umumiy statuslar foizlari bilan.
 */
export function formatAllBranchesSummaryTelegramMessage(stats: OverallStatsResult): string {
  const lines: string[] = [];

  lines.push(`🌐 <b>BARCHA FILIALLAR HISOBOTI</b>`);
  lines.push(`📅 <b>Davr:</b> ${stats.periodTitle}`);
  lines.push(`━━━━━━━━━━━━━━━━━━`);

  stats.branches.forEach(br => {
    lines.push(`🏢 <b>${br.branchName.toUpperCase()}</b>`);
    lines.push(`<b>${br.totalStudents} ta murojaat</b>\n`);
  });

  lines.push(`📊 <b>JAMI</b>`);
  lines.push(`<b>${stats.totalStudents} ta murojaat</b>\n`);
  lines.push(`━━━━━━━━━━━━━━━━━━`);
  lines.push(`Umumiy statuslar bo‘yicha taqsimot:`);

  stats.overallStatuses.forEach(st => {
    lines.push(`${st.emoji} ${st.displayLabel}: <b>${st.count} ta — ${st.percentage.toFixed(1)}%</b>`);
  });
  lines.push(`━━━━━━━━━━━━━━━━━━`);

  return lines.join('\n');
}

/**
 * Requirement #10 & #7:
 * Formats single branch statistics
 */
export function formatSingleBranchTelegramMessage(
  branchName: string,
  stats: OverallStatsResult
): string {
  const lines: string[] = [];
  const br = stats.branches.find(b => b.branchName.toLowerCase() === branchName.toLowerCase()) || stats.branches[0];

  lines.push(`🏢 <b>${branchName.toUpperCase()} FILIALI</b>`);
  lines.push(`📅 <b>Davr:</b> ${stats.periodTitle}`);
  lines.push(`━━━━━━━━━━━━━━━━━━`);

  if (br) {
    lines.push(`🆕 Yangi murojaatlar: <b>${br.totalStudents} ta</b>\n`);
    lines.push(`Holatlar bo‘yicha taqsimot:`);
    br.statuses.forEach(st => {
      lines.push(`${st.emoji} ${st.displayLabel}: <b>${st.count} ta — ${st.percentage.toFixed(1)}%</b>`);
    });
  } else {
    lines.push(`<i>Bu filialda ushbu davr uchun murojaatlar topilmadi.</i>`);
  }
  lines.push(`━━━━━━━━━━━━━━━━━━`);

  return lines.join('\n');
}

/**
 * Main reply keyboard for Telegram Bot
 */
export const BOT_MAIN_MENU_KEYBOARD = {
  keyboard: [
    [{ text: '📊 Statistika' }, { text: '📅 Kunlik hisobot' }],
    [{ text: '🏢 Filiallar' }, { text: '📈 Umumiy ko‘rsatkich' }],
    [{ text: '📋 Bugungi vazifalar' }, { text: '🔄 Yangilash' }]
  ],
  resize_keyboard: true,
  is_persistent: true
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

  lines.push(`📅 <b>BUGUNGI HISOBOT (${uzDate})</b>`);
  lines.push(`━━━━━━━━━━━━━━━━━━`);

  stats.branches.forEach(b => {
    lines.push(`🏢 <b>${b.branchName}</b> — <b>${b.totalStudents} ta</b> murojaat`);
  });

  lines.push(``);
  lines.push(`📊 <b>Jami — ${stats.totalStudents} ta murojaat</b>`);
  lines.push(`━━━━━━━━━━━━━━━━━━`);
  lines.push(`Holatlar bo‘yicha taqsimot:`);

  stats.overallStatuses.forEach(st => {
    lines.push(`${st.emoji} ${st.displayLabel}: <b>${st.count} ta — ${st.percentage.toFixed(1)}%</b>`);
  });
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
    lines.push(`🆕 Yangi murojaat: <b>${br.totalStudents} ta</b>`);
    lines.push(``);

    br.statuses.forEach(st => {
      // Format short label for 23:59 message as specified in requirement
      let shortLabel = st.displayLabel;
      if (shortLabel === 'Keyinroq keladi') shortLabel = 'Keyinroq';
      lines.push(`${st.emoji} ${shortLabel}: <b>${st.count} ta — ${st.percentage.toFixed(1)}%</b>`);
    });

    lines.push(``);
    lines.push(`━━━━━━━━━━━━━━━━━━`);
  });

  lines.push(``);
  lines.push(`📈 <b>UMUMIY</b>`);
  lines.push(`🆕 Jami: <b>${stats.totalStudents} ta</b>`);

  stats.overallStatuses.forEach(st => {
    let shortLabel = st.displayLabel;
    if (shortLabel === 'Keyinroq keladi') shortLabel = 'Keyinroq';
    lines.push(`${st.emoji} ${shortLabel}: <b>${st.count} ta — ${st.percentage.toFixed(1)}%</b>`);
  });

  lines.push(``);
  lines.push(`━━━━━━━━━━━━━━━━━━`);
  lines.push(`<i>🤖 MAGISTR CRM tizimidan avtomatik kunlik xulosa (23:59)</i>`);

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
