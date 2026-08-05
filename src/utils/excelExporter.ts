import * as XLSX from 'xlsx';
import { Student, Reminder, StudentStatus, STATUS_OPTIONS } from '../types';

/**
 * Calculates 7-day date threshold in YYYY-MM-DD format
 */
export function getSevenDaysAgoDate(): string {
  const d = new Date();
  d.setDate(d.getDate() - 7);
  return d.toISOString().split('T')[0];
}

/**
 * Exports 1-Week (7 Days) Statistics & Students to a formatted Excel file (.xlsx)
 */
export function exportWeeklyStatsToExcel(students: Student[], reminders: Reminder[] = []) {
  const sevenDaysAgo = getSevenDaysAgoDate();
  const todayStr = new Date().toISOString().split('T')[0];

  // Filter students created or registered in the last 7 days
  const weeklyStudents = students.filter(s => {
    if (!s.regDate) return false;
    return s.regDate >= sevenDaysAgo;
  });

  // Calculate status counts for weekly students
  const weeklyStatusCounts: Record<string, number> = {};
  STATUS_OPTIONS.forEach(opt => {
    weeklyStatusCounts[opt] = 0;
  });

  weeklyStudents.forEach(s => {
    const status = s.status || '🟡 Yangi murojaat';
    weeklyStatusCounts[status] = (weeklyStatusCounts[status] || 0) + 1;
  });

  const weeklyTotal = weeklyStudents.length;
  const weeklyEnrolled = weeklyStatusCounts['🟢 O‘qishga qoldi'] || 0;
  const weeklyTrial = weeklyStatusCounts['🟠 Sinov darsiga keldi'] || 0;
  const weeklyNew = weeklyStatusCounts['🟡 Yangi murojaat'] || 0;
  const weeklyRejected = weeklyStatusCounts['🔴 Rad etdi'] || 0;
  const weeklyLater = weeklyStatusCounts['⚪️ Keyinroq keladi'] || 0;
  const weeklyConversion = weeklyTotal > 0 ? Math.round((weeklyEnrolled / weeklyTotal) * 100) : 0;

  // Teacher distribution for weekly students
  const weeklyTeachers: Record<string, number> = {};
  weeklyStudents.forEach(s => {
    const teacher = s.teacher?.trim() || 'Biriktirilmagan';
    weeklyTeachers[teacher] = (weeklyTeachers[teacher] || 0) + 1;
  });

  // Subject distribution for weekly students
  const weeklySubjects: Record<string, number> = {};
  weeklyStudents.forEach(s => {
    const subj = (s.subject || s.course)?.trim() || 'Ko\'rsatilmagan';
    weeklySubjects[subj] = (weeklySubjects[subj] || 0) + 1;
  });

  // --- SHEET 1: 1-HAFTALIK HISOBOT & STATISTIKA ---
  const statsRows = [
    ['MAGISTR CRM — 1-HAFTALIK HISOBOT VA STATISTIKA'],
    ['Hisobot sanasi:', todayStr],
    ['Hisobga olingan davr:', `${sevenDaysAgo} dan ${todayStr} gacha (So'nggi 7 kun)`],
    [''],
    ['--- UMUMIY HAFTALIK KO\'RSATKICHLAR ---', ''],
    ['So\'nggi 7 kundagi jami murojaatlar:', weeklyTotal],
    ['O\'qishga qolganlar (Muvaffaqiyat):', weeklyEnrolled],
    ['Sinov darsidagilar:', weeklyTrial],
    ['Yangi kelgan murojaatlar:', weeklyNew],
    ['Rad etganlar:', weeklyRejected],
    ['Keyinroq keladiganlar:', weeklyLater],
    ['Haftalik konversiya darajasi:', `${weeklyConversion}%`],
    [''],
    ['--- STATUSLAR BO\'YICHA TAQSIMOT (7 KUN) ---', 'Soni', 'Ulushi (%)'],
    ...STATUS_OPTIONS.map(status => {
      const count = weeklyStatusCounts[status] || 0;
      const pct = weeklyTotal > 0 ? ((count / weeklyTotal) * 100).toFixed(1) + '%' : '0%';
      return [status, count, pct];
    }),
    [''],
    ['--- FANTAR BO\'YICHA TAQSIMOT (7 KUN) ---', 'Murojaatlar soni'],
    ...Object.entries(weeklySubjects).map(([subj, count]) => [subj, count]),
    [''],
    ['--- USTOZLAR BO\'YICHA TAQSIMOT (7 KUN) ---', 'Murojaatlar soni'],
    ...Object.entries(weeklyTeachers).map(([t, count]) => [t, count]),
  ];

  const wsStats = XLSX.utils.aoa_to_sheet(statsRows);
  wsStats['!cols'] = [{ wch: 45 }, { wch: 25 }, { wch: 20 }];

  // --- SHEET 2: 7-KUNLIK O'QUVCHILAR RO'YXATI ---
  const weeklyStudentsHeader = [
    '№', 'ID', 'Ism-Familya', 'Yosh', 'Telefon 1', 'Telefon 2 (Ota-ona)', 'Fan / Kurs', 'Ustoz', 'Guruh', 'Ro\'yxatga olingan sana', 'Status', 'Izoh'
  ];

  const weeklyStudentsData = weeklyStudents.map((s, idx) => [
    idx + 1,
    s.id,
    s.name,
    s.age || '',
    s.phone,
    s.phone2 || s.parentPhone || '',
    s.subject || s.course || '',
    s.teacher || '',
    s.group || '',
    s.regDate || '',
    s.status || '🟡 Yangi murojaat',
    s.comment || ''
  ]);

  const wsWeeklyList = XLSX.utils.aoa_to_sheet([weeklyStudentsHeader, ...weeklyStudentsData]);
  wsWeeklyList['!cols'] = [
    { wch: 5 }, { wch: 12 }, { wch: 25 }, { wch: 8 }, { wch: 18 }, { wch: 18 }, { wch: 15 }, { wch: 20 }, { wch: 12 }, { wch: 16 }, { wch: 24 }, { wch: 30 }
  ];

  // --- SHEET 3: BARCHA O'QUVCHILAR (JAMI BAZA) ---
  const allStudentsHeader = [
    '№', 'ID', 'Ism-Familya', 'Yosh', 'Telefon 1', 'Telefon 2 (Ota-ona)', 'Fan / Kurs', 'Ustoz', 'Guruh', 'Ro\'yxatga olingan sana', 'Status', 'Izoh'
  ];

  const allStudentsData = students.map((s, idx) => [
    idx + 1,
    s.id,
    s.name,
    s.age || '',
    s.phone,
    s.phone2 || s.parentPhone || '',
    s.subject || s.course || '',
    s.teacher || '',
    s.group || '',
    s.regDate || '',
    s.status || '🟡 Yangi murojaat',
    s.comment || ''
  ]);

  const wsAllList = XLSX.utils.aoa_to_sheet([allStudentsHeader, ...allStudentsData]);
  wsAllList['!cols'] = wsWeeklyList['!cols'];

  // Combine into Workbook
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, wsStats, '1-Haftalik Statistika');
  XLSX.utils.book_append_sheet(wb, wsWeeklyList, `7-Kunlik O'quvchilar (${weeklyTotal})`);
  XLSX.utils.book_append_sheet(wb, wsAllList, `Barcha Baza (${students.length})`);

  // Download
  const fileName = `1_Haftalik_Statistika_${todayStr}.xlsx`;
  XLSX.writeFile(wb, fileName);
}

/**
 * Exports all students database to Excel (.xlsx)
 */
export function exportAllStudentsToExcel(students: Student[]) {
  const todayStr = new Date().toISOString().split('T')[0];

  const header = [
    '№', 'ID', 'Ism-Familya', 'Yosh', 'Telefon 1', 'Telefon 2 (Ota-ona)', 'Fan / Kurs', 'Ustoz', 'Guruh', 'Ro\'yxatga olingan sana', 'Status', 'Izoh'
  ];

  const data = students.map((s, idx) => [
    idx + 1,
    s.id,
    s.name,
    s.age || '',
    s.phone,
    s.phone2 || s.parentPhone || '',
    s.subject || s.course || '',
    s.teacher || '',
    s.group || '',
    s.regDate || '',
    s.status || '🟡 Yangi murojaat',
    s.comment || ''
  ]);

  const ws = XLSX.utils.aoa_to_sheet([header, ...data]);
  ws['!cols'] = [
    { wch: 5 }, { wch: 12 }, { wch: 25 }, { wch: 8 }, { wch: 18 }, { wch: 18 }, { wch: 15 }, { wch: 20 }, { wch: 12 }, { wch: 16 }, { wch: 24 }, { wch: 30 }
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, `Barcha O'quvchilar (${students.length})`);

  XLSX.writeFile(wb, `Barcha_Oquvchilar_Baza_${todayStr}.xlsx`);
}
