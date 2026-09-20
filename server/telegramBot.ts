import { initializeApp, getApps, getApp } from 'firebase/app';
import { 
  getFirestore, collection, doc, onSnapshot, getDocs, getDoc, setDoc, updateDoc, deleteDoc, setLogLevel
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import { 
  Student, Branch, TelegramBotConfig, TelegramUser, Reminder,
  DEFAULT_TELEGRAM_CONFIG, DEFAULT_BRANCH_ID 
} from '../src/types';
import { 
  calculateCRMStats, 
  formatFullStatsTelegramMessage, 
  formatAllBranchesSummaryTelegramMessage,
  formatSingleBranchTelegramMessage, 
  formatTodayQuickReportMessage, 
  format2359DailyReportMessage, 
  formatWelcomeMessage, 
  formatUnauthorizedMessage,
  formatMorningRemindersMessage,
  formatNewStudentNotification,
  formatRemindersListMessage,
  getTashkentDateString,
  PeriodType,
  BOT_MAIN_MENU_KEYBOARD 
} from './botLogic';

// Silence transient internal SDK connection logs
setLogLevel('silent');

// Initialize Firebase for Server with official getFirestore
const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

// In-Memory Live Cache of CRM state
let cachedStudents: Student[] = [];
let cachedBranches: Branch[] = [];
let cachedTelegramUsers: TelegramUser[] = [];
let cachedReminders: Reminder[] = [];
let cachedSuperAdminPassword = '7777';
let botConfig: TelegramBotConfig = { ...DEFAULT_TELEGRAM_CONFIG };
let knownStudentIds = new Set<string>();
let isInitialStudentsLoaded = false;

// Telegram Bot Polling & Watchdog State
let isPollingActive = false;
let pollingAbortController: AbortController | null = null;
let lastUpdateId = 0;
let lastPollHeartbeat = Date.now();
let watchdogInterval: NodeJS.Timeout | null = null;
let scheduledJobsInterval: NodeJS.Timeout | null = null;
let userStates = new Map<string, { waitingForCustomDate?: boolean; selectedPeriod?: PeriodType }>();

// Telegram API helpers with AbortSignal timeout to prevent hangs
async function callTelegramApi(method: string, token: string, body?: any, timeoutMs = 35000): Promise<any> {
  const url = `https://api.telegram.org/bot${token}/${method}`;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal
    });
    clearTimeout(timeoutId);
    const data = await res.json();
    return data;
  } catch (err: any) {
    clearTimeout(timeoutId);
    if (err.name === 'AbortError') {
      return { ok: false, description: `Request timed out (${timeoutMs}ms)` };
    }
    return { ok: false, description: err instanceof Error ? err.message : String(err) };
  }
}

export async function verifyTelegramBotToken(token: string): Promise<{ ok: boolean; username?: string; firstName?: string; error?: string }> {
  if (!token || !token.trim()) {
    return { ok: false, error: "Bot tokeni kiritilmagan" };
  }
  const res = await callTelegramApi('getMe', token.trim());
  if (res && res.ok && res.result) {
    return {
      ok: true,
      username: res.result.username ? `@${res.result.username}` : undefined,
      firstName: res.result.first_name || 'MAGISTR CRM Bot',
    };
  }
  return { ok: false, error: res?.description || "Bot tokeni yaroqsiz yoki noto'g'ri" };
}

export async function sendTelegramMessage(
  token: string,
  chatId: string | number,
  text: string,
  replyMarkup?: any
): Promise<{ ok: boolean; messageId?: number; error?: string }> {
  if (!token || !chatId) {
    return { ok: false, error: "Token yoki Chat ID yetishmayapti" };
  }
  const payload: any = {
    chat_id: chatId,
    text,
    parse_mode: 'HTML',
    disable_web_page_preview: true,
  };
  if (replyMarkup) {
    payload.reply_markup = replyMarkup;
  }

  const res = await callTelegramApi('sendMessage', token, payload);
  if (res && res.ok && res.result) {
    return { ok: true, messageId: res.result.message_id };
  }
  return { ok: false, error: res?.description || "Xabar yuborishda xatolik yuz berdi" };
}

// Keyboards
export function getMainMenuReplyKeyboard() {
  return BOT_MAIN_MENU_KEYBOARD;
}

export function getPeriodInlineKeyboard() {
  return {
    inline_keyboard: [
      [
        { text: '📅 Bugun', callback_data: 'period:today' },
        { text: '📅 Kecha', callback_data: 'period:yesterday' }
      ],
      [
        { text: '🗓 Oxirgi 7 kun', callback_data: 'period:7days' },
        { text: '🗓 Oxirgi 30 kun', callback_data: 'period:30days' }
      ],
      [
        { text: '📅 Sana tanlash', callback_data: 'period:custom_date' }
      ]
    ]
  };
}

export function getBranchSelectionKeyboardForPeriod(branches: Branch[], period: PeriodType) {
  const keyboard: any[][] = [
    [{ text: '🌐 Barcha filiallar', callback_data: `pbranch:${period}:all` }]
  ];

  const uniqueBranches = new Map<string, string>();
  if (branches && branches.length > 0) {
    branches.forEach(b => {
      uniqueBranches.set(b.id, b.name);
    });
  }
  if (!uniqueBranches.has(DEFAULT_BRANCH_ID)) {
    uniqueBranches.set(DEFAULT_BRANCH_ID, 'Guliston 1-filial');
  }

  uniqueBranches.forEach((name, id) => {
    keyboard.push([{ text: `🏢 ${name}`, callback_data: `pbranch:${period}:${id}` }]);
  });

  return { inline_keyboard: keyboard };
}

export function getBranchesInlineKeyboard(branches: Branch[]) {
  const keyboard: any[][] = [
    [{ text: '🌐 Barcha filiallar', callback_data: 'branch:all' }]
  ];

  const uniqueBranches = new Map<string, string>();
  if (branches && branches.length > 0) {
    branches.forEach(b => {
      uniqueBranches.set(b.id, b.name);
    });
  }
  if (!uniqueBranches.has(DEFAULT_BRANCH_ID)) {
    uniqueBranches.set(DEFAULT_BRANCH_ID, 'Guliston 1-filial');
  }

  uniqueBranches.forEach((name, id) => {
    keyboard.push([{ text: `🏢 ${name}`, callback_data: `branch:${id}` }]);
  });

  return { inline_keyboard: keyboard };
}

// -------------------------------------------------------------
// INCOMING MESSAGE & CALLBACK HANDLER
// -------------------------------------------------------------
export async function handleTelegramUpdate(update: any, token: string) {
  const message = update.message;
  const callbackQuery = update.callback_query;

  const fromUser = message?.from || callbackQuery?.from;
  const chatId = message?.chat?.id || callbackQuery?.message?.chat?.id;

  if (!fromUser || !chatId) return;

  const senderId = String(fromUser.id).trim();

  // 1. Strict Server-Side Multi-User Authorization Check
  const authorizedUser = cachedTelegramUsers.find(
    u => String(u.telegramId).trim() === senderId
  );

  if (!authorizedUser || !authorizedUser.active) {
    console.warn(`[TELEGRAM_BOT] Unauthorized access attempt from Telegram ID: ${senderId} (User found: ${Boolean(authorizedUser)}, active: ${authorizedUser?.active})`);
    await sendTelegramMessage(token, chatId, formatUnauthorizedMessage());
    if (callbackQuery) {
      await callTelegramApi('answerCallbackQuery', token, {
        callback_query_id: callbackQuery.id,
        text: 'Sizda ushbu botdan foydalanish huquqi mavjud emas.',
        show_alert: true
      });
    }
    return;
  }

  // 2. Handle Callback Queries (Inline Buttons)
  if (callbackQuery) {
    const data: string = callbackQuery.data || '';
    await callTelegramApi('answerCallbackQuery', token, { callback_query_id: callbackQuery.id });

    // Period selection -> show branch choice (Req #6)
    if (data.startsWith('period:')) {
      const period = data.replace('period:', '') as PeriodType | 'custom_date';
      if (period === 'custom_date') {
        userStates.set(senderId, { waitingForCustomDate: true });
        await sendTelegramMessage(
          token,
          chatId,
          `📅 <b>Iltimos, kerakli sanani kiriting:</b>\n\nMasalan: <code>18.09.2026</code> yoki <code>2026-09-18</code>`,
          {
            inline_keyboard: [
              [{ text: '❌ Bekor qilish', callback_data: 'period:today' }]
            ]
          }
        );
        return;
      }

      // Prompt to choose branch for this period (Requirement #6: "Keyin: Filialni tanlang")
      const branchKeyboard = getBranchSelectionKeyboardForPeriod(cachedBranches, period);
      await sendTelegramMessage(
        token,
        chatId,
        `🏢 <b>Filialni tanlang:</b>\n\nTanlangan davr uchun barcha filiallar hisobotini ko‘rish yoki alohida filialni tanlang:`,
        branchKeyboard
      );
      return;
    }

    // Branch selection within a period (pbranch:<period>:<branchId>)
    if (data.startsWith('pbranch:')) {
      const parts = data.split(':');
      const period = (parts[1] || 'today') as PeriodType;
      const branchId = parts[2] || 'all';

      if (branchId === 'all') {
        const stats = calculateCRMStats(cachedStudents, cachedBranches, period);
        const text = formatAllBranchesSummaryTelegramMessage(stats);
        await sendTelegramMessage(token, chatId, text, getPeriodInlineKeyboard());
      } else {
        const branchObj = cachedBranches.find(b => b.id === branchId);
        const branchName = branchObj ? branchObj.name : (branchId === DEFAULT_BRANCH_ID ? 'Guliston 1-filial' : branchId);
        const stats = calculateCRMStats(cachedStudents, cachedBranches, period, undefined, branchId);
        const text = formatSingleBranchTelegramMessage(branchName, stats);
        await sendTelegramMessage(token, chatId, text, getBranchSelectionKeyboardForPeriod(cachedBranches, period));
      }
      return;
    }

    // Direct branch query
    if (data.startsWith('branch:')) {
      const branchId = data.replace('branch:', '');
      if (branchId === 'all') {
        const stats = calculateCRMStats(cachedStudents, cachedBranches, 'today');
        const text = formatAllBranchesSummaryTelegramMessage(stats);
        await sendTelegramMessage(token, chatId, text, getPeriodInlineKeyboard());
      } else {
        const branchObj = cachedBranches.find(b => b.id === branchId);
        const branchName = branchObj ? branchObj.name : (branchId === DEFAULT_BRANCH_ID ? 'Guliston 1-filial' : branchId);
        const stats = calculateCRMStats(cachedStudents, cachedBranches, 'today', undefined, branchId);
        const text = formatSingleBranchTelegramMessage(branchName, stats);
        await sendTelegramMessage(token, chatId, text, getBranchesInlineKeyboard(cachedBranches));
      }
      return;
    }
  }

  // 3. Handle Regular Messages
  if (message && message.text) {
    const text = message.text.trim();

    // Check if user is in "waiting for custom date" state
    const state = userStates.get(senderId);
    if (state?.waitingForCustomDate) {
      userStates.delete(senderId);
      // Try to parse user date input (support 18.09.2026 or 2026-09-18)
      let parsedYMD = '';
      if (text.includes('.')) {
        const parts = text.split('.');
        if (parts.length === 3) {
          const d = parts[0].padStart(2, '0');
          const m = parts[1].padStart(2, '0');
          const y = parts[2].length === 2 ? `20${parts[2]}` : parts[2];
          parsedYMD = `${y}-${m}-${d}`;
        }
      } else if (text.includes('-')) {
        const parts = text.split('-');
        if (parts.length === 3) {
          parsedYMD = text;
        }
      }

      if (parsedYMD) {
        const stats = calculateCRMStats(cachedStudents, cachedBranches, 'custom', parsedYMD);
        const report = formatAllBranchesSummaryTelegramMessage(stats);
        await sendTelegramMessage(token, chatId, report, getPeriodInlineKeyboard());
        return;
      } else {
        await sendTelegramMessage(
          token,
          chatId,
          `⚠️ Sana formati noto‘g‘ri kiritildi. Iltimos, <code>18.09.2026</code> formatida yozing.`
        );
      }
    }

    // Command: /start
    if (text === '/start') {
      await sendTelegramMessage(
        token, 
        chatId, 
        `👋 <b>Assalomu alaykum, ${authorizedUser.name}!</b>\n\n` + formatWelcomeMessage(), 
        getMainMenuReplyKeyboard()
      );
      return;
    }

    // Button: 📊 Statistika
    if (text === '📊 Statistika') {
      await sendTelegramMessage(
        token,
        chatId,
        `📅 <b>Davrni tanlang:</b>\n\nQuyidagi tugmalardan birini tanlang:`,
        getPeriodInlineKeyboard()
      );
      return;
    }

    // Button: 📅 Kunlik hisobot
    if (text === '📅 Kunlik hisobot') {
      const todayYMD = getTashkentDateString();
      const stats = calculateCRMStats(cachedStudents, cachedBranches, 'today');
      const report = formatTodayQuickReportMessage(stats, todayYMD);
      await sendTelegramMessage(token, chatId, report, getMainMenuReplyKeyboard());
      return;
    }

    // Button: 🏢 Filiallar
    if (text === '🏢 Filiallar') {
      await sendTelegramMessage(
        token,
        chatId,
        `🏢 <b>Filialni tanlang:</b>\n\nQaysi filial bo‘yicha statistika kerak bo‘lsa, tegishli tugmani bosing:`,
        getBranchesInlineKeyboard(cachedBranches)
      );
      return;
    }

    // Button: 📈 Umumiy ko‘rsatkich
    if (text === '📈 Umumiy ko‘rsatkich') {
      const stats = calculateCRMStats(cachedStudents, cachedBranches, 'all');
      const report = formatFullStatsTelegramMessage(stats);
      await sendTelegramMessage(token, chatId, report, getMainMenuReplyKeyboard());
      return;
    }

    // Button: 📋 Bugungi vazifalar / Command: /reminders
    if (text === '📋 Bugungi vazifalar' || text === '/reminders' || text === '📋 Eslatmalar') {
      const todayYMD = getTashkentDateString();
      const report = formatRemindersListMessage(cachedReminders, todayYMD);
      await sendTelegramMessage(token, chatId, report, getMainMenuReplyKeyboard());
      return;
    }

    // Button: 🔄 Yangilash
    if (text === '🔄 Yangilash') {
      const todayYMD = getTashkentDateString();
      const stats = calculateCRMStats(cachedStudents, cachedBranches, 'today');
      const report = `✅ <b>Ma'lumotlar yangilandi!</b>\n\n` + formatTodayQuickReportMessage(stats, todayYMD);
      await sendTelegramMessage(token, chatId, report, getMainMenuReplyKeyboard());
      return;
    }

    // Fallback: Show Main Menu
    await sendTelegramMessage(
      token,
      chatId,
      `Quyidagi menyu tugmalaridan birini tanlang:`,
      getMainMenuReplyKeyboard()
    );
  }
}

// -------------------------------------------------------------
// 24/7 RESILIENT LONG POLLING LOOP WITH TIMEOUT & WATCHDOG
// -------------------------------------------------------------
async function runPollingLoop() {
  if (isPollingActive) return;
  if (!botConfig.isActive || !botConfig.botToken) {
    botConfig.pollingStatus = 'idle';
    return;
  }

  isPollingActive = true;
  botConfig.pollingStatus = 'running';
  pollingAbortController = new AbortController();
  lastPollHeartbeat = Date.now();
  botConfig.lastHeartbeatAt = new Date().toISOString();

  console.log(`[TELEGRAM_BOT] 24/7 Polling started for token: ...${botConfig.botToken.slice(-6)}`);

  // Delete any lingering webhook cleanly so getUpdates functions reliably
  try {
    await callTelegramApi('deleteWebhook', botConfig.botToken, { drop_pending_updates: false }, 10000);
  } catch (e) {
    console.warn('[TELEGRAM_BOT] deleteWebhook warning:', e);
  }

  let consecutiveErrors = 0;

  while (isPollingActive) {
    if (!botConfig.isActive || !botConfig.botToken) {
      break;
    }

    try {
      lastPollHeartbeat = Date.now();
      botConfig.lastHeartbeatAt = new Date().toISOString();

      const res = await callTelegramApi('getUpdates', botConfig.botToken, {
        offset: lastUpdateId + 1,
        timeout: 15,
        limit: 50,
      }, 25000);

      lastPollHeartbeat = Date.now();
      botConfig.lastHeartbeatAt = new Date().toISOString();

      if (res && res.ok && Array.isArray(res.result)) {
        consecutiveErrors = 0;
        botConfig.pollingStatus = 'running';

        for (const update of res.result) {
          lastUpdateId = Math.max(lastUpdateId, update.update_id);
          try {
            await handleTelegramUpdate(update, botConfig.botToken);
          } catch (updateErr) {
            console.error('[TELEGRAM_BOT] Error handling update:', updateErr);
          }
        }
      } else if (res && !res.ok) {
        consecutiveErrors++;
        const desc = String(res.description || '');
        console.warn(`[TELEGRAM_BOT] getUpdates non-ok (${res.error_code || '?'}) ${desc}`);

        if (res.error_code === 409 || desc.includes('Conflict')) {
          // Another polling or lingering session - wait cleanly
          await new Promise(r => setTimeout(r, 4000));
        } else if (res.error_code === 401 || desc.includes('Unauthorized')) {
          console.error('[TELEGRAM_BOT] 401 Token invalid. Pausing 30s');
          botConfig.pollingStatus = 'error';
          await new Promise(r => setTimeout(r, 30000));
        } else {
          const delay = Math.min(10000, 2000 * consecutiveErrors);
          await new Promise(r => setTimeout(r, delay));
        }
      }
    } catch (err: any) {
      consecutiveErrors++;
      if (err.name !== 'AbortError') {
        console.error('[TELEGRAM_BOT] Polling iteration error:', err.message || err);
      }
      const delay = Math.min(10000, 2000 * consecutiveErrors);
      await new Promise(r => setTimeout(r, delay));
    }
  }

  isPollingActive = false;
  if (!botConfig.isActive) {
    botConfig.pollingStatus = 'idle';
  }
  console.log('[TELEGRAM_BOT] Polling stopped.');
}

export function stopBotPolling() {
  if (pollingAbortController) {
    pollingAbortController.abort();
    pollingAbortController = null;
  }
  isPollingActive = false;
  botConfig.pollingStatus = 'idle';
}

export function restartBotPolling() {
  stopBotPolling();
  if (botConfig.isActive && botConfig.botToken) {
    setTimeout(() => {
      runPollingLoop().catch(e => console.error('[TELEGRAM_BOT] Polling loop start error:', e));
    }, 500);
  }
}

// -------------------------------------------------------------
// 24/7 WATCHDOG SUPERVISOR
// Ensures bot polling never dies or hangs silently
// -------------------------------------------------------------
export function startWatchdog() {
  if (watchdogInterval) return;

  watchdogInterval = setInterval(() => {
    try {
      if (botConfig.isActive && botConfig.botToken) {
        const now = Date.now();
        // If not polling, start it
        if (!isPollingActive) {
          console.log('[TELEGRAM_WATCHDOG] Bot is active but polling is inactive. Starting polling...');
          runPollingLoop().catch(e => console.error('[TELEGRAM_WATCHDOG] Start error:', e));
        } 
        // If polling appears hung (no heartbeat for > 70 seconds)
        else if (now - lastPollHeartbeat > 70000) {
          console.warn('[TELEGRAM_WATCHDOG] Polling loop appears hung (>70s). Force-restarting...');
          restartBotPolling();
        }
      } else {
        if (isPollingActive) {
          stopBotPolling();
        }
      }
    } catch (e) {
      console.error('[TELEGRAM_WATCHDOG] Error in watchdog tick:', e);
    }
  }, 15000); // Check every 15 seconds
}

// -------------------------------------------------------------
// TIMELY SCHEDULED JOBS (FUNKSIYALAR O'Z VAQTIDA BAJARILSIN)
// 1. 23:59 - Automatic Daily Executive Summary
// 2. 09:00 - Morning Tasks & Reminders Digest
// -------------------------------------------------------------
export async function trigger2359DailyReportExecution(targetYMD: string): Promise<number> {
  const activeUsers = cachedTelegramUsers.filter(u => u.active && u.telegramId);
  if (activeUsers.length === 0 || !botConfig.botToken) {
    return 0;
  }

  const reportText = format2359DailyReportMessage(
    cachedStudents,
    cachedBranches,
    targetYMD
  );

  const sendPromises = activeUsers.map(u => 
    sendTelegramMessage(
      botConfig.botToken,
      u.telegramId,
      reportText,
      getMainMenuReplyKeyboard()
    )
  );

  const results = await Promise.allSettled(sendPromises);
  const successfulCount = results.filter(r => r.status === 'fulfilled' && (r.value as any).ok).length;

  botConfig.lastDailyReportSentAt = targetYMD;

  try {
    const settingRef = doc(db, 'system_settings', 'telegram_bot');
    await setDoc(settingRef, { lastDailyReportSentAt: targetYMD }, { merge: true });
  } catch (e) {
    console.warn('[SCHEDULED_JOBS] Failed to persist lastDailyReportSentAt:', e);
  }

  console.log(`[SCHEDULED_JOBS] 23:59 Daily Report delivered to ${successfulCount}/${activeUsers.length} users.`);
  return successfulCount;
}

export async function triggerMorningDigestExecution(targetYMD: string): Promise<number> {
  const activeUsers = cachedTelegramUsers.filter(u => u.active && u.telegramId);
  if (activeUsers.length === 0 || !botConfig.botToken) {
    return 0;
  }

  const digestText = formatMorningRemindersMessage(cachedReminders, targetYMD);

  const sendPromises = activeUsers.map(u => 
    sendTelegramMessage(
      botConfig.botToken,
      u.telegramId,
      digestText,
      getMainMenuReplyKeyboard()
    )
  );

  const results = await Promise.allSettled(sendPromises);
  const successfulCount = results.filter(r => r.status === 'fulfilled' && (r.value as any).ok).length;

  botConfig.lastMorningRemindersSentAt = targetYMD;

  try {
    const settingRef = doc(db, 'system_settings', 'telegram_bot');
    await setDoc(settingRef, { lastMorningRemindersSentAt: targetYMD }, { merge: true });
  } catch (e) {
    console.warn('[SCHEDULED_JOBS] Failed to persist lastMorningRemindersSentAt:', e);
  }

  console.log(`[SCHEDULED_JOBS] 09:00 Morning Digest delivered to ${successfulCount}/${activeUsers.length} users.`);
  return successfulCount;
}

export function startScheduledJobs() {
  if (scheduledJobsInterval) return;

  scheduledJobsInterval = setInterval(async () => {
    try {
      if (!botConfig.isActive || !botConfig.botToken) {
        return;
      }

      // Check current time in Asia/Tashkent (UTC+5)
      const now = new Date();
      const timeFormatter = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Tashkent',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
      });
      const timeStr = timeFormatter.format(now); // e.g. "23:59", "09:00"
      const todayYMD = getTashkentDateString(now);

      // 1. Nightly 23:59 Daily Report
      if (
        timeStr === '23:59' && 
        botConfig.notifyDailyReportAt2359 !== false &&
        botConfig.lastDailyReportSentAt !== todayYMD
      ) {
        console.log(`[SCHEDULED_JOBS] Triggering 23:59 Daily Report for ${todayYMD}`);
        await trigger2359DailyReportExecution(todayYMD);
      }

      // 2. Morning 09:00 Tasks & Reminders Digest
      if (
        timeStr === '09:00' && 
        botConfig.notifyMorningDigestAt0900 !== false &&
        botConfig.lastMorningRemindersSentAt !== todayYMD
      ) {
        console.log(`[SCHEDULED_JOBS] Triggering 09:00 Morning Tasks Digest for ${todayYMD}`);
        await triggerMorningDigestExecution(todayYMD);
      }

    } catch (err) {
      console.error('[SCHEDULED_JOBS] Error in scheduled jobs interval:', err);
    }
  }, 10000); // Check every 10 seconds for exact minute timing
}

// -------------------------------------------------------------
// REAL-TIME NEW STUDENT NOTIFICATION TO LEADERS
// -------------------------------------------------------------
async function broadcastNewStudentNotification(student: Student) {
  if (!botConfig.isActive || !botConfig.botToken || botConfig.notifyOnNewStudent === false) {
    return;
  }
  const activeUsers = cachedTelegramUsers.filter(u => u.active && u.telegramId);
  if (activeUsers.length === 0) return;

  const branchObj = cachedBranches.find(b => b.id === (student.branchId || DEFAULT_BRANCH_ID));
  const branchName = branchObj ? branchObj.name : 'Guliston 1-filial';

  const alertText = formatNewStudentNotification(student, branchName);

  for (const user of activeUsers) {
    sendTelegramMessage(
      botConfig.botToken,
      user.telegramId,
      alertText,
      getMainMenuReplyKeyboard()
    ).catch(e => console.warn('[TELEGRAM_ALERT] Failed sending new student alert:', user.telegramId, e));
  }
}

// -------------------------------------------------------------
// FIRESTORE REAL-TIME SYNC & IMMEDIATE INITIAL LOAD
// -------------------------------------------------------------
async function loadInitialDataFromFirestore() {
  try {
    console.log('[TELEGRAM_BOT] Loading initial CRM data from Firestore for 24/7 operations...');

    // 1. Load config
    const cfgSnap = await getDoc(doc(db, 'system_settings', 'telegram_bot'));
    if (cfgSnap.exists()) {
      botConfig = { ...DEFAULT_TELEGRAM_CONFIG, ...(cfgSnap.data() as TelegramBotConfig) };
      console.log(`[TELEGRAM_BOT] Config loaded: active=${botConfig.isActive}, username=${botConfig.botUsername || 'None'}`);
    }

    // 2. Load users
    const usersSnap = await getDocs(collection(db, 'telegram_users'));
    const uList: TelegramUser[] = [];
    usersSnap.forEach(d => uList.push(d.data() as TelegramUser));
    cachedTelegramUsers = uList;

    // 3. Load branches
    const branchSnap = await getDocs(collection(db, 'branches'));
    const bList: Branch[] = [];
    branchSnap.forEach(d => bList.push(d.data() as Branch));
    cachedBranches = bList;

    // 4. Load students
    const studentSnap = await getDocs(collection(db, 'students'));
    const sList: Student[] = [];
    studentSnap.forEach(d => {
      const st = d.data() as Student;
      sList.push(st);
      if (st.id) knownStudentIds.add(st.id);
    });
    cachedStudents = sList;
    isInitialStudentsLoaded = true;

    // 5. Load reminders
    const remSnap = await getDocs(collection(db, 'reminders'));
    const rList: Reminder[] = [];
    remSnap.forEach(d => rList.push(d.data() as Reminder));
    cachedReminders = rList;

    console.log(`[TELEGRAM_BOT] Initial boot data ready: ${cachedStudents.length} students, ${cachedBranches.length} branches, ${cachedTelegramUsers.length} users, ${cachedReminders.length} reminders.`);

    // Start polling immediately if active
    if (botConfig.isActive && botConfig.botToken) {
      restartBotPolling();
    }
  } catch (err: any) {
    console.warn('[TELEGRAM_BOT] Initial data load warning (real-time listeners will populate):', err.message || err);
  }
}

export function initializeBotSync() {
  // Load initial data immediately on server boot
  loadInitialDataFromFirestore().catch(e => console.error('[TELEGRAM_BOT] Error in loadInitialDataFromFirestore:', e));

  // 1. Listen to Students (Real-Time)
  try {
    const studentsCol = collection(db, 'students');
    onSnapshot(studentsCol, (snap) => {
      const list: Student[] = [];
      const newAdditions: Student[] = [];

      snap.forEach(d => {
        const student = d.data() as Student;
        list.push(student);
        if (student.id && !knownStudentIds.has(student.id)) {
          knownStudentIds.add(student.id);
          if (isInitialStudentsLoaded) {
            newAdditions.push(student);
          }
        }
      });

      cachedStudents = list;
      console.log(`[TELEGRAM_BOT] Real-time students synced: ${list.length} records`);

      // Alert leaders about newly registered student
      if (isInitialStudentsLoaded && newAdditions.length > 0) {
        newAdditions.forEach(st => {
          broadcastNewStudentNotification(st).catch(e => console.error('[TELEGRAM_BOT] New student alert error:', e));
        });
      }
    }, (err) => {
      console.warn('[TELEGRAM_BOT] Firestore students listener warning:', err.message);
    });
  } catch (e) {
    console.error('[TELEGRAM_BOT] Error setting up students listener:', e);
  }

  // 2. Listen to Branches
  try {
    const branchesCol = collection(db, 'branches');
    onSnapshot(branchesCol, (snap) => {
      const list: Branch[] = [];
      snap.forEach(d => list.push(d.data() as Branch));
      cachedBranches = list;
      console.log(`[TELEGRAM_BOT] Real-time branches synced: ${list.length} branches`);
    }, (err) => {
      console.warn('[TELEGRAM_BOT] Firestore branches listener warning:', err.message);
    });
  } catch (e) {
    console.error('[TELEGRAM_BOT] Error setting up branches listener:', e);
  }

  // 3. Listen to Authorized Telegram Users
  try {
    const usersCol = collection(db, 'telegram_users');
    onSnapshot(usersCol, async (snap) => {
      const list: TelegramUser[] = [];
      snap.forEach(d => list.push(d.data() as TelegramUser));
      cachedTelegramUsers = list;
      console.log(`[TELEGRAM_BOT] Real-time authorized users synced: ${list.length} users`);
    }, (err) => {
      console.warn('[TELEGRAM_BOT] Firestore telegram_users listener warning:', err.message);
    });
  } catch (e) {
    console.error('[TELEGRAM_BOT] Error setting up telegram_users listener:', e);
  }

  // 4. Listen to Reminders
  try {
    const remCol = collection(db, 'reminders');
    onSnapshot(remCol, (snap) => {
      const list: Reminder[] = [];
      snap.forEach(d => list.push(d.data() as Reminder));
      cachedReminders = list;
      console.log(`[TELEGRAM_BOT] Real-time reminders synced: ${list.length} reminders`);
    }, (err) => {
      console.warn('[TELEGRAM_BOT] Firestore reminders listener warning:', err.message);
    });
  } catch (e) {
    console.error('[TELEGRAM_BOT] Error setting up reminders listener:', e);
  }

  // 5. Listen to Super Admin credentials
  try {
    const adminDoc = doc(db, 'system_settings', 'superadmin');
    onSnapshot(adminDoc, (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        if (data && data.password) {
          cachedSuperAdminPassword = data.password;
          console.log('[TELEGRAM_BOT] Real-time superadmin credentials synced');
        }
      }
    }, (err) => {
      console.warn('[TELEGRAM_BOT] Firestore superadmin listener warning:', err.message);
    });
  } catch (e) {
    console.error('[TELEGRAM_BOT] Error setting up superadmin listener:', e);
  }

  // 6. Listen to Telegram Bot Settings
  try {
    const configDoc = doc(db, 'system_settings', 'telegram_bot');
    onSnapshot(configDoc, (snap) => {
      if (snap.exists()) {
        const data = snap.data() as TelegramBotConfig;
        const prevToken = botConfig.botToken;
        const prevActive = botConfig.isActive;

        botConfig = {
          ...DEFAULT_TELEGRAM_CONFIG,
          ...data,
        };

        console.log(`[TELEGRAM_BOT] Config updated from Firestore. Active: ${botConfig.isActive}, Username: ${botConfig.botUsername || 'None'}`);

        if (prevToken !== botConfig.botToken || prevActive !== botConfig.isActive) {
          restartBotPolling();
        }
      }
    }, (err) => {
      console.warn('[TELEGRAM_BOT] Firestore telegram_bot config listener warning:', err.message);
    });
  } catch (e) {
    console.error('[TELEGRAM_BOT] Error setting up config listener:', e);
  }

  // 7. Start 24/7 Watchdog Supervisor
  startWatchdog();

  // 8. Start Timely Scheduled Jobs (23:59 report & 09:00 morning digest)
  startScheduledJobs();
}

// -------------------------------------------------------------
// PUBLIC GETTERS & SETTERS FOR EXPRESS SERVER
// -------------------------------------------------------------
export function getBotConfig(): TelegramBotConfig {
  return botConfig;
}

export function getCachedStudents(): Student[] {
  return cachedStudents;
}

export function getCachedBranches(): Branch[] {
  return cachedBranches;
}

export function getCachedTelegramUsers(): TelegramUser[] {
  return cachedTelegramUsers;
}

export function getCachedSuperAdminPassword(): string {
  return cachedSuperAdminPassword;
}

export async function updateBotConfigLocallyAndRemote(newConfig: Partial<TelegramBotConfig>): Promise<TelegramBotConfig> {
  botConfig = {
    ...botConfig,
    ...newConfig,
    updatedAt: new Date().toISOString()
  };

  try {
    const configDoc = doc(db, 'system_settings', 'telegram_bot');
    await setDoc(configDoc, botConfig, { merge: true });
  } catch (e) {
    console.error('[TELEGRAM_BOT] Failed to save config to Firestore:', e);
  }

  restartBotPolling();
  return botConfig;
}

// User CRUD operations
export async function addTelegramUser(user: { name: string; telegramId: string; role?: string; active?: boolean }): Promise<{ success: boolean; user?: TelegramUser; error?: string }> {
  const cleanId = String(user.telegramId || '').trim();
  const cleanName = String(user.name || '').trim();

  if (!cleanName) {
    return { success: false, error: "❌ Foydalanuvchi ismi kiritilishi shart." };
  }
  if (!cleanId || !/^\d+$/.test(cleanId)) {
    return { success: false, error: "❌ Telegram ID noto‘g‘ri." };
  }

  // Requirement #7: "Bir xil Telegram ID qayta qo‘shilmasin: ⚠️ Ushbu Telegram ID allaqachon tizimga qo‘shilgan."
  const existing = cachedTelegramUsers.find(u => String(u.telegramId).trim() === cleanId);
  if (existing) {
    return { success: false, error: "⚠️ Ushbu Telegram ID allaqachon tizimga qo‘shilgan." };
  }

  const docId = `tg_user_${cleanId}`;
  const newUser: TelegramUser = {
    id: docId,
    name: cleanName,
    telegramId: cleanId,
    role: user.role && user.role.trim() ? user.role.trim() : 'Rahbar',
    active: user.active !== undefined ? Boolean(user.active) : true,
    createdAt: new Date().toISOString().split('T')[0]
  };

  try {
    await setDoc(doc(db, 'telegram_users', docId), newUser);
    return { success: true, user: newUser };
  } catch (err: any) {
    console.error('[TELEGRAM_BOT] Error adding user:', err);
    return { success: false, error: err.message || "Foydalanuvchini saqlashda xatolik yuz berdi." };
  }
}

export async function updateTelegramUser(id: string, updates: Partial<TelegramUser>): Promise<{ success: boolean; user?: TelegramUser; error?: string }> {
  if (!id) return { success: false, error: "Foydalanuvchi IDsi ko‘rsatilmadi" };

  if (updates.name !== undefined && !String(updates.name).trim()) {
    return { success: false, error: "❌ Foydalanuvchi ismi kiritilishi shart." };
  }

  if (updates.telegramId !== undefined) {
    const cleanId = String(updates.telegramId).trim();
    if (!cleanId || !/^\d+$/.test(cleanId)) {
      return { success: false, error: "❌ Telegram ID noto‘g‘ri." };
    }
    // Check collision
    const existing = cachedTelegramUsers.find(u => u.id !== id && String(u.telegramId).trim() === cleanId);
    if (existing) {
      return { success: false, error: "⚠️ Ushbu Telegram ID allaqachon tizimga qo‘shilgan." };
    }
  }

  try {
    const userRef = doc(db, 'telegram_users', id);
    await setDoc(userRef, updates, { merge: true });
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || "Foydalanuvchini saqlashda xatolik yuz berdi." };
  }
}

export async function toggleTelegramUserActive(id: string): Promise<{ success: boolean; active?: boolean; error?: string }> {
  const user = cachedTelegramUsers.find(u => u.id === id);
  if (!user) return { success: false, error: "Foydalanuvchi topilmadi" };

  const newActiveState = !user.active;
  try {
    const userRef = doc(db, 'telegram_users', id);
    await updateDoc(userRef, { active: newActiveState });
    return { success: true, active: newActiveState };
  } catch (err: any) {
    return { success: false, error: err.message || "Holatni o‘zgartirishda xatolik" };
  }
}

export async function deleteTelegramUser(id: string): Promise<{ success: boolean; error?: string }> {
  if (!id) return { success: false, error: "ID ko‘rsatilmadi" };
  try {
    const userRef = doc(db, 'telegram_users', id);
    await deleteDoc(userRef);
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || "O‘chirishda xatolik" };
  }
}

// Test message sending
export async function sendTestMessageToUsers(targetTelegramId?: string): Promise<{ ok: boolean; count?: number; error?: string }> {
  if (!botConfig.botToken) {
    return { ok: false, error: "Telegram Bot Token kiritilmagan!" };
  }

  let targets: TelegramUser[] = [];
  if (targetTelegramId) {
    const found = cachedTelegramUsers.find(u => String(u.telegramId).trim() === String(targetTelegramId).trim());
    if (found) {
      targets = [found];
    } else {
      targets = [{
        id: 'direct',
        name: 'Foydalanuvchi',
        telegramId: targetTelegramId.trim(),
        role: 'Rahbar',
        active: true,
        createdAt: ''
      }];
    }
  } else {
    targets = cachedTelegramUsers.filter(u => u.active && u.telegramId);
  }

  if (targets.length === 0) {
    return { ok: false, error: "Test xabar yuborish uchun faol Telegram foydalanuvchisi topilmadi. Avval rahbar Telegram ID sini qo‘shing!" };
  }

  let successCount = 0;
  let lastError = '';

  for (const user of targets) {
    const testText = 
`👋 <b>Assalomu alaykum, Hurmatli ${user.name}!</b>\n\n` +
`Bu <b>MAGISTR Registratsiya CRM</b> tizimidan test xabari.\n\n` +
`✅ Telegram bot muvaffaqiyatli ulandi va sizning akkauntingizga ruxsat berildi!\n\n` +
`Siz endi istalgan vaqtda quyidagi menyu tugmalari orqali barcha filiallar statistikasi va kunlik hisobotlarni real-time ko‘rib borishingiz mumkin. Shuningdek, har kuni soat <b>23:59 da</b> avtomatik kunlik hisobot yuboriladi.`;

    const res = await sendTelegramMessage(
      botConfig.botToken,
      user.telegramId,
      testText,
      getMainMenuReplyKeyboard()
    );

    if (res.ok) {
      successCount++;
    } else {
      lastError = res.error || "Xabar yetkazilmadi";
    }
  }

  if (successCount > 0) {
    botConfig.lastTestedAt = new Date().toISOString();
    try {
      const configDoc = doc(db, 'system_settings', 'telegram_bot');
      await setDoc(configDoc, { lastTestedAt: botConfig.lastTestedAt }, { merge: true });
    } catch (e) {}
    return { ok: true, count: successCount };
  }

  return { ok: false, error: lastError || "Xabar yuborishda xatolik yuz berdi" };
}

export function getCachedReminders(): Reminder[] {
  return cachedReminders;
}

// Manual trigger 23:59 Daily Report
export async function triggerManual2359DailyReport(targetTelegramId?: string): Promise<{ ok: boolean; count?: number; error?: string }> {
  if (!botConfig.botToken) {
    return { ok: false, error: "Bot token sozlanmagan!" };
  }

  let targets: TelegramUser[] = [];
  if (targetTelegramId) {
    const found = cachedTelegramUsers.find(u => String(u.telegramId).trim() === String(targetTelegramId).trim());
    if (found) targets = [found];
    else targets = [{ id: 'direct', name: 'Rahbar', telegramId: targetTelegramId, role: 'Rahbar', active: true, createdAt: '' }];
  } else {
    targets = cachedTelegramUsers.filter(u => u.active && u.telegramId);
  }

  if (targets.length === 0) {
    return { ok: false, error: "Faol rahbarlar ro‘yxati bo‘sh!" };
  }

  const todayYMD = getTashkentDateString();
  const reportText = format2359DailyReportMessage(
    cachedStudents,
    cachedBranches,
    todayYMD
  );

  let successCount = 0;
  let lastError = '';

  for (const user of targets) {
    const res = await sendTelegramMessage(
      botConfig.botToken,
      user.telegramId,
      reportText,
      getMainMenuReplyKeyboard()
    );
    if (res.ok) successCount++;
    else lastError = res.error || '';
  }

  if (successCount > 0) {
    return { ok: true, count: successCount };
  }
  return { ok: false, error: lastError || "Hisobot yuborishda xatolik" };
}

// Manual trigger 09:00 Morning Reminders Digest
export async function triggerManualMorningReminders(targetTelegramId?: string): Promise<{ ok: boolean; count?: number; error?: string }> {
  if (!botConfig.botToken) {
    return { ok: false, error: "Bot token sozlanmagan!" };
  }

  let targets: TelegramUser[] = [];
  if (targetTelegramId) {
    const found = cachedTelegramUsers.find(u => String(u.telegramId).trim() === String(targetTelegramId).trim());
    if (found) targets = [found];
    else targets = [{ id: 'direct', name: 'Rahbar', telegramId: targetTelegramId, role: 'Rahbar', active: true, createdAt: '' }];
  } else {
    targets = cachedTelegramUsers.filter(u => u.active && u.telegramId);
  }

  if (targets.length === 0) {
    return { ok: false, error: "Faol rahbarlar ro‘yxati bo‘sh!" };
  }

  const todayYMD = getTashkentDateString();
  const digestText = formatMorningRemindersMessage(cachedReminders, todayYMD);

  let successCount = 0;
  let lastError = '';

  for (const user of targets) {
    const res = await sendTelegramMessage(
      botConfig.botToken,
      user.telegramId,
      digestText,
      getMainMenuReplyKeyboard()
    );
    if (res.ok) successCount++;
    else lastError = res.error || '';
  }

  if (successCount > 0) {
    return { ok: true, count: successCount };
  }
  return { ok: false, error: lastError || "Eslatmalar yuborishda xatolik" };
}

// 24/7 Diagnostics info for Admin Dashboard
export function getBotDiagnostics() {
  const activeUsers = cachedTelegramUsers.filter(u => u.active && u.telegramId);
  const now = Date.now();
  const secondsSinceHeartbeat = Math.round((now - lastPollHeartbeat) / 1000);

  return {
    uptime: process.uptime(),
    isPollingActive,
    pollingStatus: botConfig.pollingStatus || (isPollingActive ? 'running' : 'idle'),
    secondsSinceHeartbeat,
    lastHeartbeatAt: botConfig.lastHeartbeatAt,
    lastPollHeartbeat,
    watchdogActive: watchdogInterval !== null,
    scheduledJobsActive: scheduledJobsInterval !== null,
    botConfig: {
      isActive: botConfig.isActive,
      botUsername: botConfig.botUsername,
      botFirstName: botConfig.botFirstName,
      notifyOnNewStudent: botConfig.notifyOnNewStudent !== false,
      notifyDailyReportAt2359: botConfig.notifyDailyReportAt2359 !== false,
      notifyMorningDigestAt0900: botConfig.notifyMorningDigestAt0900 !== false,
      lastDailyReportSentAt: botConfig.lastDailyReportSentAt,
      lastMorningRemindersSentAt: botConfig.lastMorningRemindersSentAt,
    },
    counts: {
      students: cachedStudents.length,
      branches: cachedBranches.length,
      reminders: cachedReminders.length,
      totalTelegramUsers: cachedTelegramUsers.length,
      activeTelegramUsers: activeUsers.length
    }
  };
}

// Webhook update processor for dual Webhook + Long-polling support
export async function handleTelegramWebhookUpdate(update: any): Promise<boolean> {
  if (!botConfig.botToken) return false;
  try {
    await handleTelegramUpdate(update, botConfig.botToken);
    return true;
  } catch (e) {
    console.error('[TELEGRAM_WEBHOOK] Error handling webhook update:', e);
    return false;
  }
}
