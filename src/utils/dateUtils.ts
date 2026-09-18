import { Student } from '../types';

/**
 * Returns epoch timestamp (ms) of when the student was created/added to the CRM.
 * Never falls back to regDate (Kelish kuni), ensuring future appointment dates
 * do not falsely appear newer than actual registrations.
 */
export function getStudentCreationTimestamp(student: Student): number {
  if (student.registeredAt && student.registeredAt.trim()) {
    const raw = student.registeredAt.trim();
    // 1. Direct parse (ISO string, e.g. 2026-09-18T14:22:00.000Z)
    const t = new Date(raw).getTime();
    if (!isNaN(t) && t > 0) {
      return t;
    }
    // 2. Format "DD.MM.YYYY | HH:mm" or "DD.MM.YYYY"
    if (raw.includes('.')) {
      const parts = raw.split('|').map(s => s.trim());
      const datePart = parts[0] || '';
      const timePart = parts[1] || '09:00';
      const [d, m, y] = datePart.split('.');
      if (d && m && y) {
        const year = y.length === 2 ? `20${y}` : y;
        const month = m.padStart(2, '0');
        const day = d.padStart(2, '0');
        const [hh, mm] = timePart.split(':');
        const parsed = new Date(`${year}-${month}-${day}T${(hh || '09').padStart(2, '0')}:${(mm || '00').padStart(2, '0')}:00`).getTime();
        if (!isNaN(parsed) && parsed > 0) {
          return parsed;
        }
      }
    }
  }
  return 0;
}

/**
 * Universal comparator: sorts students so that:
 * - Most recently added student is at the TOP (index 0)
 * - Older added students are below
 * - Oldest students are at the very bottom
 */
export function compareStudentsNewestFirst(a: Student, b: Student): number {
  const timeA = getStudentCreationTimestamp(a);
  const timeB = getStudentCreationTimestamp(b);

  // If both have timestamps and they differ, newer timestamp comes first (descending)
  if (timeA > 0 && timeB > 0 && timeA !== timeB) {
    return timeB - timeA;
  }

  // If one has a real registration timestamp and the other does not:
  if (timeA > 0 && timeB === 0) return -1;
  if (timeB > 0 && timeA === 0) return 1;

  // Secondary tie-breaker or fallback for legacy records:
  // Numeric ID descending (e.g. STD-1002 > STD-1001 > STD-2 > STD-1)
  const numA = parseInt(String(a.id || '').replace(/\D/g, ''), 10) || 0;
  const numB = parseInt(String(b.id || '').replace(/\D/g, ''), 10) || 0;
  if (numA !== numB) {
    return numB - numA;
  }

  // Final deterministic fallback
  return String(b.id || '').localeCompare(String(a.id || ''));
}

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
