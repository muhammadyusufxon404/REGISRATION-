import { Student } from '../types';

/**
 * Returns current timestamp as an ISO string for immutable registration records
 */
export function createCurrentRegistrationTimestamp(): string {
  return new Date().toISOString();
}

/**
 * Formats a YYYY-MM-DD date string to DD.MM.YYYY
 */
export function formatToUzbekDate(dateStr?: string): string {
  if (!dateStr) return '';
  const trimmed = dateStr.trim();
  if (trimmed.includes('.')) {
    // Already in DD.MM.YYYY or similar
    return trimmed.split(' ')[0].split('|')[0].trim();
  }
  if (trimmed.includes('-')) {
    const parts = trimmed.split('T')[0].split('-');
    if (parts.length === 3) {
      const [y, m, d] = parts;
      return `${d.padStart(2, '0')}.${m.padStart(2, '0')}.${y}`;
    }
  }
  return trimmed;
}

/**
 * Normalizes any date string (ISO, DD.MM.YYYY, YYYY-MM-DD) into standard YYYY-MM-DD
 */
export function normalizeToYMD(dateStr?: string): string {
  if (!dateStr) return '';
  const trimmed = dateStr.trim();
  if (trimmed.includes('.')) {
    const parts = trimmed.split(' ')[0].split('|')[0].split('.');
    if (parts.length === 3) {
      const day = parts[0].padStart(2, '0');
      const month = parts[1].padStart(2, '0');
      const year = parts[2].length === 2 ? `20${parts[2]}` : parts[2];
      return `${year}-${month}-${day}`;
    }
  }
  return trimmed.split('T')[0];
}

export interface RegistrationDateTimeInfo {
  ymd: string;        // '2026-09-08'
  date: string;       // '08.09.2026'
  time: string;       // '19:11'
  display: string;    // '08.09.2026 | 19:11'
}

/**
 * Extracts and formats immutable registration date & time from a student.
 * If registeredAt is missing (legacy record), safely falls back to regDate.
 */
export function getStudentRegistrationDateTime(student: Student): RegistrationDateTimeInfo {
  if (student.registeredAt && student.registeredAt.trim()) {
    const raw = student.registeredAt.trim();

    // Check if valid ISO / Date string
    const parsed = new Date(raw);
    if (!isNaN(parsed.getTime()) && raw.includes('T')) {
      const y = parsed.getFullYear();
      const m = String(parsed.getMonth() + 1).padStart(2, '0');
      const d = String(parsed.getDate()).padStart(2, '0');
      const hh = String(parsed.getHours()).padStart(2, '0');
      const mm = String(parsed.getMinutes()).padStart(2, '0');
      return {
        ymd: `${y}-${m}-${d}`,
        date: `${d}.${m}.${y}`,
        time: `${hh}:${mm}`,
        display: `${d}.${m}.${y} | ${hh}:${mm}`
      };
    }

    // Check if format is "08.09.2026 | 19:11" or "08.09.2026"
    if (raw.includes('.')) {
      const parts = raw.split('|').map(s => s.trim());
      const datePart = parts[0] || '';
      const timePart = parts[1] || '09:00';
      const [d, m, y] = datePart.split('.');
      const year = y && y.length === 2 ? `20${y}` : y || '2026';
      const month = m ? m.padStart(2, '0') : '01';
      const day = d ? d.padStart(2, '0') : '01';
      return {
        ymd: `${year}-${month}-${day}`,
        date: `${day}.${month}.${year}`,
        time: timePart,
        display: `${day}.${month}.${year} | ${timePart}`
      };
    }
  }

  // Fallback to student.regDate (Kelish kuni) for legacy records
  const fallbackYMD = normalizeToYMD(student.regDate) || new Date().toISOString().split('T')[0];
  const uzDate = formatToUzbekDate(fallbackYMD);
  return {
    ymd: fallbackYMD,
    date: uzDate,
    time: '09:00',
    display: `${uzDate} | 09:00`
  };
}

/**
 * Returns formatted "Kelish kuni" for display (DD.MM.YYYY)
 */
export function formatKelishKuni(dateStr?: string): string {
  if (!dateStr) return '—';
  return formatToUzbekDate(dateStr);
}
