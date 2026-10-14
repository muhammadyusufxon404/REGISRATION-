import * as XLSX from 'xlsx';
import { Student, Reminder, STATUS_OPTIONS } from '../types';
import { 
  getStudentRegistrationDateTime, 
  normalizeToYMD, 
  formatToUzbekDate, 
  formatKelishKuni,
  compareStudentsNewestFirst
} from './dateUtils';

export { formatToUzbekDate, normalizeToYMD };

/**
 * Returns today's date in YYYY-MM-DD format (local timezone)
 */
export function getTodayDate(): string {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Calculates 7-day date threshold in YYYY-MM-DD format (local timezone)
 */
export function getSevenDaysAgoDate(): string {
  const d = new Date();
  d.setDate(d.getDate() - 7);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export interface DailyStatsResult {
  selectedYMD: string;
  uzbekDate: string;
  dailyStudents: Student[];
  total: number;
  statusCounts: {
    yangi: number;
    sinovda: number;
    keldi: number;
    oqishgaKirdi: number;
    rad: number;
    keyinroq: number;
  };
  sourceCounts: {
    telegram: number;
    instagram: number;
    dosti: number;
    myFriend: number;
    oqituvchi: number;
    magistrOzi: number;
    boshqa: number;
  };
}

/**
 * Computes daily registration statistics for a given date based on REGISTRATSIYA timestamp
 */
export function getDailyRegistrationStats(students: Student[], targetDateYMD?: string): DailyStatsResult {
  const selectedYMD = targetDateYMD ? normalizeToYMD(targetDateYMD) : getTodayDate();
  const uzbekDate = formatToUzbekDate(selectedYMD);

  // Filter students by exact REGISTRATION date (not Kelish kuni!)
  const dailyStudents = students.filter(s => {
    const regInfo = getStudentRegistrationDateTime(s);
    return regInfo.ymd === selectedYMD;
  });

  // Sort newest registration first
  dailyStudents.sort(compareStudentsNewestFirst);

  let yangiCount = 0;
  let sinovdaCount = 0;
  let keldiCount = 0;
  let oqishgaKirdiCount = 0;
  let radCount = 0;
  let keyinroqCount = 0;

  dailyStudents.forEach(s => {
    const st = s.status || '🟡 Yangi murojaat';
    if (st === '🟡 Yangi murojaat') {
      yangiCount++;
    } else if (st === '🟠 Sinov darsiga keldi') {
      sinovdaCount++;
      keldiCount++;
    } else if (st === '🟢 O‘qishga qoldi') {
      oqishgaKirdiCount++;
      keldiCount++;
    } else if (st === '🔴 Rad etdi') {
      radCount++;
    } else if (st === '⚪️ Keyinroq keladi') {
      keyinroqCount++;
    } else {
      yangiCount++;
    }
  });

  let telegramCount = 0;
  let instagramCount = 0;
  let dostiCount = 0;
  let myFriendCount = 0;
  let oqituvchiCount = 0;
  let magistrOziCount = 0;
  let boshqaCount = 0;

  dailyStudents.forEach(s => {
    const src = (s.source || '').trim();
    const srcLower = src.toLowerCase();
    if (src === 'Telegram') {
      telegramCount++;
    } else if (src === 'Instagram') {
      instagramCount++;
    } else if (src.includes('Do‘sti') || src.includes("Do'sti")) {
      dostiCount++;
    } else if (src === 'MyFriend' || srcLower === 'myfriend' || srcLower === 'my friend') {
      myFriendCount++;
    } else if (src.includes('O‘qituvchi') || src.includes("O'qituvchi")) {
      oqituvchiCount++;
    } else if (src.includes('Magistr') || src.includes('o‘zi bilardi') || src.includes("o'zi bilardi")) {
      magistrOziCount++;
    } else {
      boshqaCount++;
    }
  });

  return {
    selectedYMD,
    uzbekDate,
    dailyStudents,
    total: dailyStudents.length,
    statusCounts: {
      yangi: yangiCount,
      sinovda: sinovdaCount,
      keldi: keldiCount,
      oqishgaKirdi: oqishgaKirdiCount,
      rad: radCount,
      keyinroq: keyinroqCount
    },
    sourceCounts: {
      telegram: telegramCount,
      instagram: instagramCount,
      dosti: dostiCount,
      myFriend: myFriendCount,
      oqituvchi: oqituvchiCount,
      magistrOzi: magistrOziCount,
      boshqa: boshqaCount
    }
  };
}

/**
 * Exports 1-Day Statistics & Students to a formatted Excel file (.xlsx)
 * strictly formatted per requirements:
 * Header:
 * MAGISTR CRM
 * KUNLIK YANGI MUROJAATLAR
 * Sana: 08.09.2026
 * Jami yangi murojaatlar: 24 ta
 * Status bo‘yicha: ...
 * MUROJAAT MANBALARI: ...
 * Columns: №, O‘quvchi, Telefon, Fan, Ustoz, Guruh, Kelish kuni, Registratsiya sanasi, Registratsiya vaqti, Qanday keldi, Status, Izoh
 * ("Xodim" ustuni bo'lmasin)
 */
export function exportDailyStatsToExcel(students: Student[], targetDate?: string) {
  const stats = getDailyRegistrationStats(students, targetDate);
  const { uzbekDate, total, statusCounts, sourceCounts, dailyStudents } = stats;

  // Build rows array matching the requested structure
  const reportRows: any[][] = [
    ['MAGISTR CRM'],
    ['KUNLIK YANGI MUROJAATLAR'],
    [''],
    [`Sana: ${uzbekDate}`],
    [`Jami yangi murojaatlar: ${total} ta`],
    [''],
    ['Status bo‘yicha:'],
    [`Yangi — ${statusCounts.yangi} ta`],
    [`Sinovda — ${statusCounts.sinovda} ta`],
    [`Keldi — ${statusCounts.keldi} ta`],
    [`O‘qishga kirdi — ${statusCounts.oqishgaKirdi} ta`],
    [`Rad etdi — ${statusCounts.rad} ta`],
    ...(statusCounts.keyinroq > 0 ? [[`Keyinroq keladi — ${statusCounts.keyinroq} ta`]] : []),
    [''],
    ['MUROJAAT MANBALARI'],
    [`Telegram — ${sourceCounts.telegram} ta`],
    [`Instagram — ${sourceCounts.instagram} ta`],
    [`Do‘sti tavsiya qilgan — ${sourceCounts.dosti} ta`],
    [`MyFriend — ${sourceCounts.myFriend} ta`],
    [`O‘qituvchini eshitib kelgan — ${sourceCounts.oqituvchi} ta`],
    [`Magistrni o‘zi bilardi — ${sourceCounts.magistrOzi} ta`],
    [`Boshqa — ${sourceCounts.boshqa} ta`],
    [''],
    ['--- KUNLIK O‘QUVCHILAR RO‘YXATI ---'],
    [
      '№',
      'O‘quvchi',
      'Telefon',
      'Fan',
      'Ustoz',
      'Guruh',
      'Kelish kuni',
      'Registratsiya sanasi',
      'Registratsiya vaqti',
      'Qanday keldi',
      'Qo‘ng‘iroq',
      'Qo‘ng‘iroq izohi',
      'Status',
      'Izoh'
    ],
    ...dailyStudents.map((s, idx) => {
      const regInfo = getStudentRegistrationDateTime(s);
      return [
        idx + 1,
        s.name,
        s.phone,
        s.subject || s.course || '—',
        s.teacher || '—',
        s.group || '—',
        formatKelishKuni(s.regDate),
        regInfo.date,
        regInfo.time,
        s.source || 'Ko‘rsatilmagan',
        s.callStatus || '—',
        s.callComment || '',
        s.status || '🟡 Yangi murojaat',
        s.comment || ''
      ];
    })
  ];

  const wsMain = XLSX.utils.aoa_to_sheet(reportRows);
  wsMain['!cols'] = [
    { wch: 6 },   // №
    { wch: 26 },  // O‘quvchi
    { wch: 18 },  // Telefon
    { wch: 20 },  // Fan
    { wch: 20 },  // Ustoz
    { wch: 14 },  // Guruh
    { wch: 16 },  // Kelish kuni
    { wch: 20 },  // Registratsiya sanasi
    { wch: 18 },  // Registratsiya vaqti
    { wch: 26 },  // Qanday keldi
    { wch: 18 },  // Qo'ng'iroq
    { wch: 30 },  // Qo'ng'iroq izohi
    { wch: 24 },  // Status
    { wch: 32 }   // Izoh
  ];

  // Secondary Clean Table Sheet (for convenient Excel filtering/sorting)
  const cleanTableHeader = [
    '№',
    'O‘quvchi',
    'Telefon',
    'Fan',
    'Ustoz',
    'Guruh',
    'Kelish kuni',
    'Registratsiya sanasi',
    'Registratsiya vaqti',
    'Qanday keldi',
    'Qo‘ng‘iroq',
    'Qo‘ng‘iroq izohi',
    'Status',
    'Izoh'
  ];

  const cleanTableData = dailyStudents.map((s, idx) => {
    const regInfo = getStudentRegistrationDateTime(s);
    return [
      idx + 1,
      s.name,
      s.phone,
      s.subject || s.course || '—',
      s.teacher || '—',
      s.group || '—',
      formatKelishKuni(s.regDate),
      regInfo.date,
      regInfo.time,
      s.source || 'Ko‘rsatilmagan',
      s.callStatus || '—',
      s.callComment || '',
      s.status || '🟡 Yangi murojaat',
      s.comment || ''
    ];
  });

  const wsCleanTable = XLSX.utils.aoa_to_sheet([cleanTableHeader, ...cleanTableData]);
  wsCleanTable['!cols'] = wsMain['!cols'];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, wsMain, `Kunlik Hisobot (${uzbekDate})`);
  XLSX.utils.book_append_sheet(wb, wsCleanTable, `O'quvchilar Ro'yxati (${total})`);

  const fileName = `Kunlik_Yangi_Murojaatlar_${uzbekDate.replace(/\./g, '_')}.xlsx`;
  XLSX.writeFile(wb, fileName);
}

/**
 * Exports 1-Week (7 Days) Statistics & Students to a formatted Excel file (.xlsx)
 */
export function exportWeeklyStatsToExcel(students: Student[], reminders: Reminder[] = []) {
  const sevenDaysAgo = getSevenDaysAgoDate();
  const todayStr = getTodayDate();
  const uzToday = formatToUzbekDate(todayStr);
  const uzSevenDaysAgo = formatToUzbekDate(sevenDaysAgo);

  // Filter students registered in the last 7 days
  const weeklyStudents = students.filter(s => {
    const reg = getStudentRegistrationDateTime(s);
    return reg.ymd >= sevenDaysAgo;
  });

  // Sort newest registration first
  weeklyStudents.sort(compareStudentsNewestFirst);

  const weeklyStatusCounts: Record<string, number> = {};
  STATUS_OPTIONS.forEach(opt => {
    weeklyStatusCounts[opt] = 0;
  });

  weeklyStudents.forEach(s => {
    const status = s.status || '🟡 Yangi murojaat';
    weeklyStatusCounts[status] = (weeklyStatusCounts[status] || 0) + 1;
  });

  const weeklyTotal = weeklyStudents.length;

  const statsRows = [
    ['MAGISTR CRM — 1-HAFTALIK HISOBOT VA STATISTIKA'],
    ['Hisobot sanasi:', uzToday],
    ['Hisobga olingan davr:', `${uzSevenDaysAgo} dan ${uzToday} gacha (So'nggi 7 kun)`],
    ['Jami murojaatlar:', weeklyTotal],
    [''],
    ['--- STATUSLAR BO\'YICHA TAQSIMOT (7 KUN) ---', 'Soni'],
    ...STATUS_OPTIONS.map(status => [status, weeklyStatusCounts[status] || 0]),
  ];

  const wsStats = XLSX.utils.aoa_to_sheet(statsRows);
  wsStats['!cols'] = [{ wch: 45 }, { wch: 20 }];

  const weeklyHeader = [
    '№', 'O‘quvchi', 'Telefon', 'Fan', 'Ustoz', 'Guruh', 'Kelish kuni', 'Registratsiya sanasi', 'Registratsiya vaqti', 'Qanday keldi', 'Qo‘ng‘iroq', 'Qo‘ng‘iroq izohi', 'Status', 'Izoh'
  ];

  const weeklyData = weeklyStudents.map((s, idx) => {
    const reg = getStudentRegistrationDateTime(s);
    return [
      idx + 1,
      s.name,
      s.phone,
      s.subject || s.course || '—',
      s.teacher || '—',
      s.group || '—',
      formatKelishKuni(s.regDate),
      reg.date,
      reg.time,
      s.source || 'Ko‘rsatilmagan',
      s.callStatus || '—',
      s.callComment || '',
      s.status || '🟡 Yangi murojaat',
      s.comment || ''
    ];
  });

  const wsWeeklyList = XLSX.utils.aoa_to_sheet([weeklyHeader, ...weeklyData]);
  wsWeeklyList['!cols'] = [
    { wch: 6 }, { wch: 26 }, { wch: 18 }, { wch: 20 }, { wch: 20 }, { wch: 14 }, { wch: 16 }, { wch: 20 }, { wch: 18 }, { wch: 26 }, { wch: 18 }, { wch: 30 }, { wch: 24 }, { wch: 32 }
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, wsStats, '1-Haftalik Statistika');
  XLSX.utils.book_append_sheet(wb, wsWeeklyList, `7-Kunlik O'quvchilar (${weeklyTotal})`);

  XLSX.writeFile(wb, `1_Haftalik_Statistika_${uzToday.replace(/\./g, '_')}.xlsx`);
}

/**
 * Exports all students database to Excel (.xlsx)
 */
export function exportAllStudentsToExcel(students: Student[]) {
  const todayStr = getTodayDate();
  const uzToday = formatToUzbekDate(todayStr);

  // Sort students newest registration first
  const sortedStudents = [...students].sort(compareStudentsNewestFirst);

  const header = [
    '№', 'O‘quvchi', 'Telefon', 'Fan', 'Ustoz', 'Guruh', 'Kelish kuni', 'Registratsiya sanasi', 'Registratsiya vaqti', 'Qanday keldi', 'Qo‘ng‘iroq', 'Qo‘ng‘iroq izohi', 'Status', 'Izoh'
  ];

  const data = sortedStudents.map((s, idx) => {
    const reg = getStudentRegistrationDateTime(s);
    return [
      idx + 1,
      s.name,
      s.phone,
      s.subject || s.course || '—',
      s.teacher || '—',
      s.group || '—',
      formatKelishKuni(s.regDate),
      reg.date,
      reg.time,
      s.source || 'Ko‘rsatilmagan',
      s.callStatus || '—',
      s.callComment || '',
      s.status || '🟡 Yangi murojaat',
      s.comment || ''
    ];
  });

  const ws = XLSX.utils.aoa_to_sheet([header, ...data]);
  ws['!cols'] = [
    { wch: 6 }, { wch: 26 }, { wch: 18 }, { wch: 20 }, { wch: 20 }, { wch: 14 }, { wch: 16 }, { wch: 20 }, { wch: 18 }, { wch: 26 }, { wch: 18 }, { wch: 30 }, { wch: 24 }, { wch: 32 }
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, `Barcha O'quvchilar (${students.length})`);

  XLSX.writeFile(wb, `Barcha_Oquvchilar_Baza_${uzToday.replace(/\./g, '_')}.xlsx`);
}
