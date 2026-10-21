import { Firestore, collection, doc, getDoc, setDoc } from 'firebase/firestore';
import { Student, AppNotification } from '../src/types';

const CHECK_INTERVAL_MS = 60 * 1000; // Har 1 daqiqada tekshirish
const UNHANDLED_THRESHOLD_MS = 15 * 60 * 1000; // 15 daqiqa
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000; // 7 kundan oshmagan yangi lidlar uchun

// Set of already generated unhandled notifications to avoid redundant Firestore reads
const sentUnhandledNotifIds = new Set<string>();

/**
 * Checks in-memory cached students for leads that have been waiting > 15 minutes
 * with no status update and no call outcome logged.
 */
export async function checkUnhandledLeads(db: Firestore, students: Student[]): Promise<number> {
  const now = Date.now();
  let generatedCount = 0;

  for (const student of students) {
    if (!student.id) continue;

    // Must be unhandled: initial status and no call action logged
    const isInitialStatus = !student.status || 
      student.status.includes('Yangi') || 
      ((student.status as any) === 'Yangi');

    const hasNoCallAction = !student.callStatus || student.callStatus === '';

    // If target lead, check if pending admin review
    const isTargetPending = student.targetLeadId && student.targetStatusState === 'pending_admin';

    // Must be in unhandled state
    if (!isInitialStatus && !isTargetPending) {
      continue;
    }
    if (!hasNoCallAction && !isTargetPending) {
      continue;
    }

    // Determine timestamp
    const dateStr = student.registeredAt || student.regDate;
    if (!dateStr) continue;

    const createdAtMs = new Date(dateStr).getTime();
    if (isNaN(createdAtMs)) continue;

    const ageMs = now - createdAtMs;

    // Has 15 minutes passed, but not older than 7 days?
    if (ageMs >= UNHANDLED_THRESHOLD_MS && ageMs <= MAX_AGE_MS) {
      const notifId = `notif_unhandled_${student.id}`;

      // In-memory check first (0ms)
      if (sentUnhandledNotifIds.has(notifId)) {
        continue;
      }

      try {
        const notifRef = doc(db, 'notifications', notifId);
        const existingSnap = await getDoc(notifRef);

        if (existingSnap.exists()) {
          sentUnhandledNotifIds.add(notifId);
          continue;
        }

        const newNotif: AppNotification = {
          id: notifId,
          type: 'unhandled_lead',
          title: 'Ishlov berilmagan murojaat',
          message: `${student.name || 'Murojaat'} murojaati 15 daqiqa davomida ko‘rib chiqilmadi.`,
          studentId: student.id,
          branchId: student.branchId || '',
          branchName: student.branchName || '',
          course: student.subject || student.course || '',
          source: student.source || '',
          read: false,
          createdAt: new Date().toISOString()
        };

        await setDoc(notifRef, newNotif);
        sentUnhandledNotifIds.add(notifId);
        generatedCount++;
        console.log(`[NOTIFICATIONS] Created 15-min unhandled alert for student: ${student.id} (${student.name})`);
      } catch (err: any) {
        console.warn(`[NOTIFICATIONS] Could not create unhandled alert for ${student.id}:`, err.message || err);
      }
    }
  }

  return generatedCount;
}

let schedulerTimer: NodeJS.Timeout | null = null;

export function startNotificationScheduler(db: Firestore, getStudents: () => Student[]): void {
  if (schedulerTimer) {
    clearInterval(schedulerTimer);
  }

  console.log('[NOTIFICATIONS] 15-Minute Unhandled Leads Scheduler started (interval: 60s)');

  // Initial run after 5s warmup
  setTimeout(() => {
    checkUnhandledLeads(db, getStudents()).catch(e => console.warn('[NOTIFICATIONS] Warmup check error:', e));
  }, 5000);

  // Periodic interval
  schedulerTimer = setInterval(() => {
    checkUnhandledLeads(db, getStudents()).catch(e => console.warn('[NOTIFICATIONS] Periodic check error:', e));
  }, CHECK_INTERVAL_MS);
}

export function stopNotificationScheduler(): void {
  if (schedulerTimer) {
    clearInterval(schedulerTimer);
    schedulerTimer = null;
  }
}
