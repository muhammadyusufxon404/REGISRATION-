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
  calculateCRMSources,
  formatSourcesTelegramMessage,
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
let currentPollingEpoch = 0;
let isGetUpdatesInFlight = false;
let lastUpdateId = 0;
let lastPollHeartbeat = Date.now();
let watchdogInterval: NodeJS.Timeout | null = null;
let scheduledJobsInterval: NodeJS.Timeout | null = null;
let restartDebounceTimer: NodeJS.Timeout | null = null;
let userStates = new Map<string, { 
  waitingForCustomDate?: boolean; 
  selectedPeriod?: PeriodType;
  waitingForSourceCustomDate?: boolean;
  sourceBranchId?: string;
}>();

// Tracking the anchor message ID that provides the persistent Reply Keyboard per user/chat
export const userMenuAnchorMessageId = new Map<string, number>();

// Tracking the active interactive content message ID (with inline_keyboard) per user/chat
export const userContentMessageId = new Map<string, number>();

// Backward compatibility map
export const userLastBotMessageId = userContentMessageId;

// Deduplication state to prevent duplicate processing of updates and rapid button clicks
const processedUpdateIds = new Set<number>();
const processedCallbackQueryIds = new Set<string>();
const userLastCallbackClick = new Map<string, number>(); // senderId:data -> timestamp
const sentAlertsInMemory = new Set<string>(); // studentId -> alert already sent

// Unique identifier for this process/replica to coordinate leader polling in Railway
export const BOT_INSTANCE_ID = process.env.RAILWAY_REPLICA_ID || 
  process.env.RAILWAY_DEPLOYMENT_ID || 
  process.env.HOSTNAME || 
  `inst_${process.pid}_${Math.random().toString(36).substring(2, 8)}`;

let isHoldingLease = false;
let isLifecycleInitialized = false;

// Environment detection helpers to ensure Telegram Polling runs ONLY in production Railway
export function isRailwayEnvironment(): boolean {
  return Boolean(
    process.env.RAILWAY_ENVIRONMENT || 
    process.env.RAILWAY_PROJECT_ID || 
    process.env.RAILWAY_SERVICE_ID || 
    process.env.RAILWAY_DEPLOYMENT_ID || 
    process.env.RAILWAY_STATIC_URL || 
    process.env.RAILWAY_PUBLIC_DOMAIN || 
    process.env.RAILWAY_GIT_COMMIT_SHA
  );
}

export function isDevOrPreviewEnvironment(): boolean {
  // Google Cloud Run preview container in AI Studio
  if (process.env.K_SERVICE && process.env.K_SERVICE.includes('ais-')) {
    return true;
  }
  // Local development outside Railway
  if (process.env.NODE_ENV === 'development' && !isRailwayEnvironment()) {
    return true;
  }
  return false;
}

export function shouldRunTelegramPolling(): boolean {
  // 1. Explicit kill-switch override
  if (process.env.DISABLE_TELEGRAM_BOT === 'true' || process.env.DISABLE_TELEGRAM_POLLING === 'true') {
    return false;
  }
  // 2. Explicit opt-in override
  if (process.env.ENABLE_TELEGRAM_BOT === 'true' || process.env.ENABLE_TELEGRAM_POLLING === 'true') {
    return true;
  }

  // 3. AI Studio / Preview dev server MUST NEVER poll Telegram
  // This is the #1 root cause of 409 Conflict with Railway production instance!
  if (isDevOrPreviewEnvironment()) {
    return false;
  }

  // 4. Railway production or standard production deployment
  if (isRailwayEnvironment() || process.env.NODE_ENV === 'production') {
    return true;
  }

  return false;
}

// Resolve effective Telegram Bot Token:
// 1. Super Admin configured token from CRM / Firestore settings
// 2. Fallback to Railway Environment Variables (BOT_TOKEN or TELEGRAM_BOT_TOKEN)
export function getEffectiveBotToken(): string {
  if (botConfig.botToken && botConfig.botToken.trim().length > 5) {
    return botConfig.botToken.trim();
  }
  const envToken = (process.env.BOT_TOKEN || process.env.TELEGRAM_BOT_TOKEN || '').trim();
  return envToken;
}

// Sleep helper with AbortSignal to wake up immediately on shutdown/restart
function sleepWithSignal(ms: number, signal?: AbortSignal | null): Promise<void> {
  return new Promise((resolve) => {
    if (!signal || signal.aborted) {
      resolve();
      return;
    }
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      resolve();
    };
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

// Distributed lease in Firestore to ensure only ONE instance/replica polls in Railway
async function tryAcquireOrRenewLease(): Promise<boolean> {
  try {
    const leaseRef = doc(db, 'system_settings', 'telegram_bot_lease');
    const snap = await getDoc(leaseRef);
    const now = Date.now();
    const LEASE_DURATION_MS = 25000;

    if (snap.exists()) {
      const data = snap.data();
      const leaseExpiresAt = Number(data.leaseExpiresAt || 0);
      const isExpired = leaseExpiresAt < now;
      const isCurrentHolder = data.holderId === BOT_INSTANCE_ID;

      if (!isCurrentHolder && !isExpired) {
        // Another replica/instance currently holds the active lease
        if (isHoldingLease) {
          console.log(`[TELEGRAM_BOT] Relinquishing polling lease to active leader ${data.holderId}`);
          isHoldingLease = false;
        }
        return false;
      }
    }

    await setDoc(leaseRef, {
      holderId: BOT_INSTANCE_ID,
      renewedAt: now,
      leaseExpiresAt: now + LEASE_DURATION_MS,
      instanceInfo: {
        pid: process.pid,
        railwayReplica: process.env.RAILWAY_REPLICA_ID || null,
        hostname: process.env.HOSTNAME || null
      }
    }, { merge: true });

    if (!isHoldingLease) {
      console.log(`[TELEGRAM_BOT] Instance [${BOT_INSTANCE_ID}] acquired single polling leader lease.`);
      isHoldingLease = true;
    }
    return true;
  } catch (err: any) {
    console.warn('[TELEGRAM_BOT] Firestore lease notice:', err.message || err);
    return true;
  }
}

async function releaseLease(): Promise<void> {
  if (!isHoldingLease) return;
  try {
    isHoldingLease = false;
    const leaseRef = doc(db, 'system_settings', 'telegram_bot_lease');
    const snap = await getDoc(leaseRef);
    if (snap.exists() && snap.data()?.holderId === BOT_INSTANCE_ID) {
      await deleteDoc(leaseRef);
      console.log(`[TELEGRAM_BOT] Instance [${BOT_INSTANCE_ID}] cleanly released polling lease.`);
    }
  } catch (e) {
    // Suppress release error during shutdown
  } finally {
    isHoldingLease = false;
  }
}

// Telegram API helpers with AbortSignal timeout to prevent hangs
async function callTelegramApi(
  method: string, 
  token: string, 
  body?: any, 
  timeoutMs = 35000, 
  externalSignal?: AbortSignal | null
): Promise<any> {
  const cleanToken = token ? token.trim() : '';
  if (!cleanToken) {
    return { ok: false, error_code: 401, description: 'No bot token provided' };
  }
  const url = `https://api.telegram.org/bot${cleanToken}/${method}`;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      clearTimeout(timeoutId);
      return { ok: false, error_code: 499, description: 'Request aborted' };
    }
    externalSignal.addEventListener('abort', onExternalAbort, { once: true });
  }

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
    if (err.name === 'AbortError' || controller.signal.aborted) {
      return { ok: false, error_code: 499, description: `Request aborted or timed out (${timeoutMs}ms)` };
    }
    return { ok: false, description: err instanceof Error ? err.message : String(err) };
  } finally {
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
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

export async function editTelegramMessageText(
  token: string,
  chatId: string | number,
  messageId: number,
  text: string,
  replyMarkup?: any
): Promise<{ ok: boolean; messageId?: number; error?: string }> {
  if (!token || !chatId || !messageId) {
    return { ok: false, error: "Token, Chat ID yoki Message ID yetishmayapti" };
  }
  const payload: any = {
    chat_id: chatId,
    message_id: messageId,
    text,
    parse_mode: 'HTML',
    disable_web_page_preview: true,
  };
  if (replyMarkup) {
    payload.reply_markup = replyMarkup;
  }

  const res = await callTelegramApi('editMessageText', token, payload);
  if (res && res.ok && res.result) {
    const newMsgId = res.result.message_id;
    await setContentMessageId(chatId, newMsgId);
    return { ok: true, messageId: newMsgId };
  }

  // If message text was not modified, it's considered successful
  if (res && res.description && res.description.toLowerCase().includes('message is not modified')) {
    await setContentMessageId(chatId, messageId);
    return { ok: true, messageId };
  }

  // Return failure so caller can cleanly send a new content message without touching the reply keyboard anchor
  console.warn('[TELEGRAM_BOT] editMessageText failed:', res?.description);
  return { ok: false, error: res?.description || 'editMessageText failed' };
}

// -------------------------------------------------------------
// MESSAGE LIFECYCLE MANAGEMENT: DECOUPLED REPLY KEYBOARD & CONTENT
// Ensures the 6 main menu buttons (Reply Keyboard) NEVER disappear
// while interactive content is updated smoothly via editMessageText
// -------------------------------------------------------------
export async function deleteTelegramMessage(
  token: string,
  chatId: string | number,
  messageId: number
): Promise<boolean> {
  if (!token || !chatId || !messageId) return false;
  try {
    const res = await callTelegramApi('deleteMessage', token, {
      chat_id: chatId,
      message_id: messageId
    }, 6000);
    return Boolean(res && res.ok);
  } catch (err) {
    // Non-fatal: if message was already deleted or doesn't exist, proceed smoothly
    return false;
  }
}

// ---- Anchor Message (Reply Keyboard: 📊 Statistika, 📌 Manba, 📅 Kunlik hisobot, 🏢 Filiallar, 📈 Umumiy ko‘rsatkich, 🔄 Yangilash) ----
export function getMenuAnchorMessageId(userIdOrChatId: string | number): number | undefined {
  const key = String(userIdOrChatId).trim();
  const mem = userMenuAnchorMessageId.get(key);
  if (mem) return mem;

  const user = cachedTelegramUsers.find(
    u => String(u.telegramId).trim() === key || u.id === key
  );
  if (user?.lastBotMenuAnchorId) {
    userMenuAnchorMessageId.set(key, user.lastBotMenuAnchorId);
    return user.lastBotMenuAnchorId;
  }
  return undefined;
}

export async function setMenuAnchorMessageId(
  userIdOrChatId: string | number,
  messageId: number
): Promise<void> {
  const key = String(userIdOrChatId).trim();
  userMenuAnchorMessageId.set(key, messageId);

  const user = cachedTelegramUsers.find(
    u => String(u.telegramId).trim() === key || u.id === key
  );
  if (user) {
    user.lastBotMenuAnchorId = messageId;
    userMenuAnchorMessageId.set(String(user.telegramId).trim(), messageId);
    if (user.id) {
      try {
        await setDoc(doc(db, 'telegram_users', user.id), { lastBotMenuAnchorId: messageId }, { merge: true });
      } catch (err: any) {}
    }
  }
}

// ---- Content Message (Active interactive view with inline_keyboard) ----
export function getContentMessageId(userIdOrChatId: string | number): number | undefined {
  const key = String(userIdOrChatId).trim();
  const mem = userContentMessageId.get(key);
  if (mem) return mem;

  const user = cachedTelegramUsers.find(
    u => String(u.telegramId).trim() === key || u.id === key
  );
  const msgId = user?.lastBotContentMessageId || user?.lastBotMessageId;
  if (msgId) {
    userContentMessageId.set(key, msgId);
    return msgId;
  }
  return undefined;
}

export async function setContentMessageId(
  userIdOrChatId: string | number,
  messageId: number
): Promise<void> {
  const key = String(userIdOrChatId).trim();
  userContentMessageId.set(key, messageId);

  const user = cachedTelegramUsers.find(
    u => String(u.telegramId).trim() === key || u.id === key
  );
  if (user) {
    user.lastBotContentMessageId = messageId;
    user.lastBotMessageId = messageId;
    userContentMessageId.set(String(user.telegramId).trim(), messageId);
    if (user.id) {
      try {
        await setDoc(doc(db, 'telegram_users', user.id), { 
          lastBotContentMessageId: messageId,
          lastBotMessageId: messageId 
        }, { merge: true });
      } catch (err: any) {}
    }
  }
}

// Backward compatibility accessors
export function getLastBotMessageId(userIdOrChatId: string | number): number | undefined {
  return getContentMessageId(userIdOrChatId);
}

export async function setLastBotMessageId(
  userIdOrChatId: string | number,
  messageId: number
): Promise<void> {
  return setContentMessageId(userIdOrChatId, messageId);
}

/**
 * Ensures the persistent Reply Keyboard anchor message is active in the chat.
 * This message holds BOT_MAIN_MENU_KEYBOARD so the 6 bottom buttons never disappear.
 */
export async function ensureMenuAnchorMessage(
  token: string,
  chatId: string | number,
  userId: string,
  userName?: string
): Promise<number | undefined> {
  const existingAnchorId = getMenuAnchorMessageId(chatId) || getMenuAnchorMessageId(userId);
  if (existingAnchorId) {
    return existingAnchorId;
  }

  const welcomeText = `🤖 <b>MAGISTR Registratsiya CRM</b>\n\nQuyidagi doimiy menyu orqali barcha filiallar statistikasi, manbalar va hisobotlarni real-time ko‘rishingiz mumkin:`;
  const res = await sendTelegramMessage(token, chatId, welcomeText, getMainMenuReplyKeyboard());
  if (res.ok && res.messageId) {
    await setMenuAnchorMessageId(chatId, res.messageId);
    await setMenuAnchorMessageId(userId, res.messageId);
    return res.messageId;
  }
  return undefined;
}

/**
 * Updates the interactive content message in-place using editMessageText.
 * If editing fails or no content message exists, cleanly sends a new content message.
 * NEVER deletes or replaces the Reply Keyboard anchor message!
 */
export async function updateOrSendContentMessage(
  token: string,
  chatId: string | number,
  userId: string,
  text: string,
  inlineKeyboard?: any
): Promise<number | undefined> {
  // 1. Ensure the bottom Reply Keyboard anchor is active
  await ensureMenuAnchorMessage(token, chatId, userId);

  // 2. Try to edit the active content message in-place
  const activeContentId = getContentMessageId(chatId) || getContentMessageId(userId);
  if (activeContentId) {
    const editRes = await editTelegramMessageText(token, chatId, activeContentId, text, inlineKeyboard);
    if (editRes.ok) {
      return activeContentId;
    }
  }

  // 3. If editing failed or content message doesn't exist, send a new one
  if (activeContentId) {
    try { await deleteTelegramMessage(token, chatId, activeContentId); } catch (e) {}
  }
  const sendRes = await sendTelegramMessage(token, chatId, text, inlineKeyboard);
  if (sendRes.ok && sendRes.messageId) {
    await setContentMessageId(chatId, sendRes.messageId);
    await setContentMessageId(userId, sendRes.messageId);
    return sendRes.messageId;
  }
  return undefined;
}

export async function sendOrReplaceBotMenuMessage(
  token: string,
  chatId: string | number,
  userId: string,
  text: string,
  replyMarkup?: any,
  specificOldMessageId?: number
): Promise<{ ok: boolean; messageId?: number; error?: string }> {
  // If this is a ReplyKeyboardMarkup call (e.g. from /start or fallback), send as anchor
  if (replyMarkup && replyMarkup.keyboard) {
    const res = await sendTelegramMessage(token, chatId, text, replyMarkup);
    if (res.ok && res.messageId) {
      await setMenuAnchorMessageId(chatId, res.messageId);
      await setMenuAnchorMessageId(userId, res.messageId);
    }
    return res;
  }

  // Otherwise, route through updateOrSendContentMessage
  const msgId = await updateOrSendContentMessage(token, chatId, userId, text, replyMarkup);
  return { ok: Boolean(msgId), messageId: msgId };
}

// Keyboards
export function getMainMenuReplyKeyboard() {
  return BOT_MAIN_MENU_KEYBOARD;
}

export function getPeriodHumanTitle(period: string): string {
  switch (period) {
    case 'today': return 'Bugungi';
    case 'yesterday': return 'Kechagi';
    case '7days': return 'Oxirgi 7 kunlik';
    case '30days': return 'Oxirgi 30 kunlik';
    case 'all': return 'Barcha davr';
    default: return 'Tanlangan davr';
  }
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
        { text: '🌐 Barcha davr', callback_data: 'period:all' },
        { text: '📆 Boshqa sana', callback_data: 'period:custom_date' }
      ]
    ]
  };
}

export function getBranchSelectionKeyboardForPeriod(branches: Branch[], period: string) {
  const keyboard: any[][] = [];

  const uniqueBranches = new Map<string, string>();
  if (branches && branches.length > 0) {
    branches.filter(b => b.isActive !== false).forEach(b => {
      uniqueBranches.set(b.id, b.name);
    });
  }
  if (!uniqueBranches.has(DEFAULT_BRANCH_ID)) {
    uniqueBranches.set(DEFAULT_BRANCH_ID, 'Guliston 1-filial');
  }

  const branchEntries = Array.from(uniqueBranches.entries());
  for (let i = 0; i < branchEntries.length; i += 2) {
    const row: any[] = [];
    row.push({ text: `🏢 ${branchEntries[i][1]}`, callback_data: `branch:${branchEntries[i][0]}:${period}` });
    if (i + 1 < branchEntries.length) {
      row.push({ text: `🏢 ${branchEntries[i + 1][1]}`, callback_data: `branch:${branchEntries[i + 1][0]}:${period}` });
    }
    keyboard.push(row);
  }

  // 🌐 Barcha filiallar
  keyboard.push([
    { text: '🌐 Barcha filiallar', callback_data: `branch:all:${period}` }
  ]);

  // ⬅️ Orqaga (Period selection menu)
  keyboard.push([
    { text: '⬅️ Orqaga', callback_data: 'nav:periods' }
  ]);

  return { inline_keyboard: keyboard };
}

export function getBranchStatsResultKeyboard(period: string, currentBranchId: string) {
  return {
    inline_keyboard: [
      [
        { text: '⬅️ Orqaga', callback_data: `period:${period}` },
        { text: '🔄 Yangilash', callback_data: `branch:${currentBranchId}:${period}` }
      ],
      [
        { text: '📅 Davrni o‘zgartirish', callback_data: 'nav:periods' }
      ]
    ]
  };
}

export function getBranchesInlineKeyboard(branches: Branch[]) {
  return getBranchSelectionKeyboardForPeriod(branches, 'today');
}

export function getSourceBranchSelectionKeyboard(branches: Branch[], period: string = 'all') {
  const keyboard: any[][] = [];

  const uniqueBranches = new Map<string, string>();
  if (branches && branches.length > 0) {
    branches.filter(b => b.isActive !== false).forEach(b => {
      uniqueBranches.set(b.id, b.name);
    });
  }
  if (!uniqueBranches.has(DEFAULT_BRANCH_ID)) {
    uniqueBranches.set(DEFAULT_BRANCH_ID, 'Guliston 1-filial');
  }

  const branchEntries = Array.from(uniqueBranches.entries());
  for (let i = 0; i < branchEntries.length; i += 2) {
    const row: any[] = [];
    row.push({ text: `🏢 ${branchEntries[i][1]}`, callback_data: `src_br:${branchEntries[i][0]}:${period}` });
    if (i + 1 < branchEntries.length) {
      row.push({ text: `🏢 ${branchEntries[i + 1][1]}`, callback_data: `src_br:${branchEntries[i + 1][0]}:${period}` });
    }
    keyboard.push(row);
  }

  // 🌐 Barcha filiallar
  keyboard.push([
    { text: '🌐 Barcha filiallar', callback_data: `src_br:all:${period}` }
  ]);

  // ⬅️ Orqaga (Asosiy menyu)
  keyboard.push([
    { text: '⬅️ Orqaga', callback_data: 'nav:main' }
  ]);

  return { inline_keyboard: keyboard };
}

export function getSourceReportKeyboard(branchId: string, currentPeriod: string) {
  return {
    inline_keyboard: [
      [
        { text: '📅 Bugun', callback_data: `src_br:${branchId}:today` },
        { text: '📅 Kecha', callback_data: `src_br:${branchId}:yesterday` },
        { text: '🗓 7 kun', callback_data: `src_br:${branchId}:7days` }
      ],
      [
        { text: '🗓 30 kun', callback_data: `src_br:${branchId}:30days` },
        { text: '🌐 Barcha davr', callback_data: `src_br:${branchId}:all` },
        { text: '📆 Sana tanlash', callback_data: `src_date:${branchId}` }
      ],
      [
        { text: '⬅️ Orqaga', callback_data: `src_back:${currentPeriod}` },
        { text: '🔄 Yangilash', callback_data: `src_br:${branchId}:${currentPeriod}` }
      ],
      [
        { text: '🏠 Asosiy menyu', callback_data: 'nav:main' }
      ]
    ]
  };
}

// -------------------------------------------------------------
// INCOMING MESSAGE & CALLBACK HANDLER
// -------------------------------------------------------------
export async function handleTelegramUpdate(update: any, token: string) {
  if (!update || typeof update !== 'object') return;

  // Requirement #10: Deduplicate update_id to prevent duplicate handling
  if (update.update_id) {
    if (processedUpdateIds.has(update.update_id)) {
      console.log(`[TELEGRAM_BOT] Duplicate update_id ${update.update_id} skipped.`);
      return;
    }
    processedUpdateIds.add(update.update_id);
    if (processedUpdateIds.size > 5000) {
      const firstVal = processedUpdateIds.values().next().value;
      if (firstVal) processedUpdateIds.delete(firstVal);
    }
  }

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
      try {
        await callTelegramApi('answerCallbackQuery', token, {
          callback_query_id: callbackQuery.id,
          text: 'Sizda ushbu botdan foydalanish huquqi mavjud emas.',
          show_alert: true
        });
      } catch (e) {
        // Non-fatal
      }
    }
    return;
  }

  // 2. Handle Callback Queries (Inline Buttons)
  if (callbackQuery) {
    // Requirement #11: callback_query.answer() must be called for every callback
    try {
      await callTelegramApi('answerCallbackQuery', token, {
        callback_query_id: callbackQuery.id
      }, 4000);
    } catch (e) {
      // Non-fatal
    }

    // Requirement #10: Callback query ID deduplication
    if (processedCallbackQueryIds.has(callbackQuery.id)) {
      return;
    }
    processedCallbackQueryIds.add(callbackQuery.id);
    if (processedCallbackQueryIds.size > 2000) {
      const firstKey = processedCallbackQueryIds.values().next().value;
      if (firstKey) processedCallbackQueryIds.delete(firstKey);
    }

    // Requirement #12: Debounce rapid repeated button clicks by the same user
    const data: string = callbackQuery.data || '';
    const clickKey = `${senderId}:${data}`;
    const now = Date.now();
    const lastClickTime = userLastCallbackClick.get(clickKey) || 0;
    if (now - lastClickTime < 1000) {
      console.log(`[TELEGRAM_BOT] Rapid duplicate click ignored for user ${senderId} on ${data}`);
      return;
    }
    userLastCallbackClick.set(clickKey, now);

    const oldMsgId = callbackQuery.message?.message_id;

    // Return to Period Selection screen (⬅️ Orqaga or 📅 Davrni o‘zgartirish)
    if (data === 'nav:periods') {
      const text = `📊 <b>MAGISTR REGISTRATSIYA STATISTIKASI</b>\n\n📅 <b>Davrni tanlang:</b>\nStatistikani ko‘rish uchun kerakli davrni tanlang:`;
      const keyboard = getPeriodInlineKeyboard();
      if (oldMsgId) {
        const editRes = await editTelegramMessageText(token, chatId, oldMsgId, text, keyboard);
        if (editRes.ok) return;
      }
      await updateOrSendContentMessage(token, chatId, senderId, text, keyboard);
      return;
    }

    // Period selection -> show branch choice (Req #4: Bugungi statistika -> Filiallar -> Orqaga)
    if (data.startsWith('period:')) {
      const period = data.replace('period:', '') as PeriodType | 'custom_date';
      if (period === 'custom_date') {
        userStates.set(senderId, { waitingForCustomDate: true });
        const text = `📅 <b>Iltimos, kerakli sanani kiriting:</b>\n\nMasalan: <code>18.09.2026</code> yoki <code>2026-09-18</code>`;
        const keyboard = {
          inline_keyboard: [
            [{ text: '⬅️ Orqaga', callback_data: 'nav:periods' }]
          ]
        };
        if (oldMsgId) {
          const editRes = await editTelegramMessageText(token, chatId, oldMsgId, text, keyboard);
          if (editRes.ok) return;
        }
        await updateOrSendContentMessage(token, chatId, senderId, text, keyboard);
        return;
      }

      const periodTitle = getPeriodHumanTitle(period);
      const text = `📊 <b>${periodTitle.toUpperCase()} STATISTIKA</b>\n\n🏢 <b>Filialni tanlang:</b>\nHisobotni ko‘rish uchun filialni yoki barcha filiallarni tanlang:`;
      const branchKeyboard = getBranchSelectionKeyboardForPeriod(cachedBranches, period);
      if (oldMsgId) {
        const editRes = await editTelegramMessageText(token, chatId, oldMsgId, text, branchKeyboard);
        if (editRes.ok) return;
      }
      await updateOrSendContentMessage(token, chatId, senderId, text, branchKeyboard);
      return;
    }

    // Branch selection within a period (branch:<branchId>:<period> or pbranch:<period>:<branchId>)
    if (data.startsWith('branch:') || data.startsWith('pbranch:')) {
      let branchId = 'all';
      let period: PeriodType = 'today';

      if (data.startsWith('pbranch:')) {
        const parts = data.replace('pbranch:', '').split(':');
        period = (parts[0] || 'today') as PeriodType;
        branchId = parts[1] || 'all';
      } else {
        const parts = data.replace('branch:', '').split(':');
        branchId = parts[0] || 'all';
        period = (parts[1] || 'today') as PeriodType;
      }

      let text: string;
      if (branchId === 'all') {
        const stats = calculateCRMStats(cachedStudents, cachedBranches, period);
        text = formatAllBranchesSummaryTelegramMessage(stats);
      } else {
        const branchObj = cachedBranches.find(b => b.id === branchId);
        const branchName = branchObj ? branchObj.name : (branchId === DEFAULT_BRANCH_ID ? 'Guliston 1-filial' : branchId);
        const stats = calculateCRMStats(cachedStudents, cachedBranches, period, undefined, branchId);
        text = formatSingleBranchTelegramMessage(branchName, stats);
      }

      const keyboard = getBranchStatsResultKeyboard(period, branchId);
      if (oldMsgId) {
        const editRes = await editTelegramMessageText(token, chatId, oldMsgId, text, keyboard);
        if (editRes.ok) return;
      }
      await updateOrSendContentMessage(token, chatId, senderId, text, keyboard);
      return;
    }

    // Return to Main Menu
    if (data === 'nav:main') {
      const text = `📊 <b>MAGISTR REGISTRATSIYA CRM</b>\n\nQuyidagi menyu orqali barcha filiallar statistikasi, manbalar va kunlik hisobotlarni real-time ko‘rishingiz mumkin:`;
      const keyboard = getPeriodInlineKeyboard();
      if (oldMsgId) {
        const editRes = await editTelegramMessageText(token, chatId, oldMsgId, text, keyboard);
        if (editRes.ok) return;
      }
      await updateOrSendContentMessage(token, chatId, senderId, text, keyboard);
      return;
    }

    // Refresh reminders list
    if (data === 'nav:reminders') {
      const todayYMD = getTashkentDateString();
      const report = formatRemindersListMessage(cachedReminders, todayYMD);
      const keyboard = {
        inline_keyboard: [
          [{ text: '🔄 Yangilash', callback_data: 'nav:reminders' }]
        ]
      };
      if (oldMsgId) {
        const editRes = await editTelegramMessageText(token, chatId, oldMsgId, report, keyboard);
        if (editRes.ok) return;
      }
      await updateOrSendContentMessage(token, chatId, senderId, report, keyboard);
      return;
    }

    // Sources branch selection (src_br:<branchId>:<period>)
    if (data.startsWith('src_br:')) {
      const parts = data.replace('src_br:', '').split(':');
      const branchId = parts[0] || 'all';
      const period = (parts[1] || 'all') as PeriodType;

      const sourcesResult = calculateCRMSources(cachedStudents, cachedBranches, period, undefined, branchId);
      const text = formatSourcesTelegramMessage(sourcesResult);
      const keyboard = getSourceReportKeyboard(branchId, period);

      if (oldMsgId) {
        const editRes = await editTelegramMessageText(token, chatId, oldMsgId, text, keyboard);
        if (editRes.ok) return;
      }
      await updateOrSendContentMessage(token, chatId, senderId, text, keyboard);
      return;
    }

    // Sources custom date prompt (src_date:<branchId>)
    if (data.startsWith('src_date:')) {
      const branchId = data.replace('src_date:', '') || 'all';
      userStates.set(senderId, { waitingForSourceCustomDate: true, sourceBranchId: branchId });
      const text = `📅 <b>Iltimos, kerakli sanani kiriting:</b>\n\nMasalan: <code>18.09.2026</code> yoki <code>2026-09-18</code>`;
      const keyboard = {
        inline_keyboard: [
          [{ text: '⬅️ Orqaga', callback_data: `src_br:${branchId}:all` }]
        ]
      };
      if (oldMsgId) {
        const editRes = await editTelegramMessageText(token, chatId, oldMsgId, text, keyboard);
        if (editRes.ok) return;
      }
      await updateOrSendContentMessage(token, chatId, senderId, text, keyboard);
      return;
    }

    // Sources back button (src_back:<period>)
    if (data.startsWith('src_back')) {
      const period = data.replace('src_back:', '') || 'all';
      const text = `📌 <b>MANBA STATISTIKASI</b>\n\nQaysi filial bo‘yicha manbalarni ko‘rmoqchisiz?\nKerakli filialni yoki barcha filiallarni tanlang:`;
      const keyboard = getSourceBranchSelectionKeyboard(cachedBranches, period);
      if (oldMsgId) {
        const editRes = await editTelegramMessageText(token, chatId, oldMsgId, text, keyboard);
        if (editRes.ok) return;
      }
      await updateOrSendContentMessage(token, chatId, senderId, text, keyboard);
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
        await updateOrSendContentMessage(token, chatId, senderId, report, getBranchStatsResultKeyboard('custom', 'all'));
        return;
      } else {
        await updateOrSendContentMessage(
          token,
          chatId,
          senderId,
          `⚠️ Sana formati noto‘g‘ri kiritildi. Iltimos, <code>18.09.2026</code> formatida yozing.`,
          {
            inline_keyboard: [
              [{ text: '❌ Bekor qilish', callback_data: 'period:today' }]
            ]
          }
        );
        return;
      }
    }

    // Check if user is in "waiting for source custom date" state
    if (state?.waitingForSourceCustomDate) {
      const branchId = state.sourceBranchId || 'all';
      userStates.delete(senderId);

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
        const sourcesResult = calculateCRMSources(cachedStudents, cachedBranches, 'custom', parsedYMD, branchId);
        const report = formatSourcesTelegramMessage(sourcesResult);
        const keyboard = getSourceReportKeyboard(branchId, 'custom');
        await updateOrSendContentMessage(token, chatId, senderId, report, keyboard);
        return;
      } else {
        await updateOrSendContentMessage(
          token,
          chatId,
          senderId,
          `⚠️ Sana formati noto‘g‘ri kiritildi. Iltimos, <code>18.09.2026</code> formatida yozing.`,
          {
            inline_keyboard: [
              [{ text: '❌ Bekor qilish', callback_data: `src_br:${branchId}:all` }]
            ]
          }
        );
        return;
      }
    }

    // Command: /start
    if (text === '/start') {
      // 1. Delete previous content message if any so we start clean
      const oldContentId = getContentMessageId(chatId) || getContentMessageId(senderId);
      if (oldContentId) {
        try { await deleteTelegramMessage(token, chatId, oldContentId); } catch (e) {}
      }

      // 2. Delete previous anchor message if any so we re-send the reply keyboard freshly
      const oldAnchorId = getMenuAnchorMessageId(chatId) || getMenuAnchorMessageId(senderId);
      if (oldAnchorId) {
        try { await deleteTelegramMessage(token, chatId, oldAnchorId); } catch (e) {}
      }

      // 3. Send welcome message with the persistent Reply Keyboard (ReplyKeyboardMarkup)
      const welcomeText = `👋 <b>Assalomu alaykum, ${authorizedUser.name}!</b>\n\n` + formatWelcomeMessage();
      const anchorRes = await sendTelegramMessage(token, chatId, welcomeText, getMainMenuReplyKeyboard());
      if (anchorRes.ok && anchorRes.messageId) {
        await setMenuAnchorMessageId(chatId, anchorRes.messageId);
        await setMenuAnchorMessageId(senderId, anchorRes.messageId);
      }

      // 4. Send initial interactive content message with inline buttons (InlineKeyboardMarkup)
      const textMsg = `📊 <b>MAGISTR STATISTIKA PANELI</b>\n\nQuyidagi bo‘limlardan birini tanlang yoki davr bo‘yicha ko‘ring:`;
      const keyboard = getPeriodInlineKeyboard();
      const contentRes = await sendTelegramMessage(token, chatId, textMsg, keyboard);
      if (contentRes.ok && contentRes.messageId) {
        await setContentMessageId(chatId, contentRes.messageId);
        await setContentMessageId(senderId, contentRes.messageId);
      }
      return;
    }

    // Button: 📊 Statistika
    if (text === '📊 Statistika' || text === '/stat' || text === 'statistika') {
      const textMsg = `📅 <b>Davrni tanlang:</b>\n\nQuyidagi tugmalardan birini tanlang:`;
      const keyboard = getPeriodInlineKeyboard();
      await updateOrSendContentMessage(token, chatId, senderId, textMsg, keyboard);
      return;
    }

    // Button: 📌 Manba
    if (text === '📌 Manba' || text === '/manba' || text === 'manba' || text.toLowerCase() === 'manba') {
      const textMsg = `📌 <b>MANBA STATISTIKASI</b>\n\nQaysi filial bo‘yicha manbalarni ko‘rmoqchisiz?\nKerakli filialni yoki barcha filiallarni tanlang:`;
      const keyboard = getSourceBranchSelectionKeyboard(cachedBranches, 'all');
      await updateOrSendContentMessage(token, chatId, senderId, textMsg, keyboard);
      return;
    }

    // Button: 📅 Kunlik hisobot
    if (text === '📅 Kunlik hisobot' || text === '📅 Bugungi hisobot' || text === '/today') {
      const todayYMD = getTashkentDateString();
      const stats = calculateCRMStats(cachedStudents, cachedBranches, 'today');
      const report = formatTodayQuickReportMessage(stats, todayYMD);
      const keyboard = getBranchStatsResultKeyboard('today', 'all');
      await updateOrSendContentMessage(token, chatId, senderId, report, keyboard);
      return;
    }

    // Button: 🏢 Filiallar
    if (text === '🏢 Filiallar' || text === '/branches') {
      const textMsg = `🏢 <b>Filialni tanlang:</b>\n\nQaysi filial bo‘yicha statistika kerak bo‘lsa, tegishli tugmani bosing:`;
      const keyboard = getBranchSelectionKeyboardForPeriod(cachedBranches, 'today');
      await updateOrSendContentMessage(token, chatId, senderId, textMsg, keyboard);
      return;
    }

    // Button: 📈 Umumiy ko‘rsatkich
    if (text === '📈 Umumiy ko‘rsatkich' || text === '/overall') {
      const stats = calculateCRMStats(cachedStudents, cachedBranches, 'all');
      const report = formatAllBranchesSummaryTelegramMessage(stats);
      const keyboard = getBranchStatsResultKeyboard('all', 'all');
      await updateOrSendContentMessage(token, chatId, senderId, report, keyboard);
      return;
    }

    // Button: 📋 Bugungi vazifalar / Command: /reminders
    if (text === '📋 Bugungi vazifalar' || text === '/reminders' || text === '📋 Eslatmalar') {
      const todayYMD = getTashkentDateString();
      const report = formatRemindersListMessage(cachedReminders, todayYMD);
      await updateOrSendContentMessage(token, chatId, senderId, report, {
        inline_keyboard: [
          [{ text: '🔄 Yangilash', callback_data: 'nav:reminders' }]
        ]
      });
      return;
    }

    // Button: 🔄 Yangilash
    if (text === '🔄 Yangilash' || text === '/refresh') {
      const todayYMD = getTashkentDateString();
      const stats = calculateCRMStats(cachedStudents, cachedBranches, 'today');
      const report = `✅ <b>Ma'lumotlar yangilandi!</b>\n\n` + formatTodayQuickReportMessage(stats, todayYMD);
      const keyboard = getBranchStatsResultKeyboard('today', 'all');
      await updateOrSendContentMessage(token, chatId, senderId, report, keyboard);
      return;
    }

    // Fallback: Ensure keyboard and update content message
    const fallbackText = `Quyidagi doimiy menyu orqali barcha filiallar statistikasi, manbalar va hisobotlarni real-time ko‘rishingiz mumkin:`;
    await updateOrSendContentMessage(token, chatId, senderId, fallbackText, getPeriodInlineKeyboard());
  }
}

// -------------------------------------------------------------
// 24/7 SINGLE-INSTANCE LONG POLLING LOOP WITH DISTRIBUTED LEASE
// -------------------------------------------------------------
async function runPollingLoop() {
  if (!shouldRunTelegramPolling()) {
    isPollingActive = false;
    botConfig.pollingStatus = 'idle';
    return;
  }

  const token = getEffectiveBotToken();
  if (!token) {
    botConfig.pollingStatus = 'idle';
    return;
  }

  // Prevent multiple concurrent loops in the same Node.js process
  if (isPollingActive) {
    return;
  }

  // Monotonic epoch counter to supersede and invalidate any prior loop immediately
  const epoch = ++currentPollingEpoch;
  isPollingActive = true;
  pollingAbortController = new AbortController();
  lastPollHeartbeat = Date.now();
  botConfig.lastHeartbeatAt = new Date().toISOString();
  botConfig.pollingStatus = 'running';

  console.log(`[TELEGRAM_BOT] [Instance: ${BOT_INSTANCE_ID}] Starting single 24/7 polling loop (epoch #${epoch}) for token: ...${token.slice(-6)}`);

  // Delete any lingering webhook cleanly once so getUpdates functions reliably
  try {
    await callTelegramApi('deleteWebhook', token, { drop_pending_updates: false }, 10000, pollingAbortController.signal);
  } catch (e) {
    // Non-fatal
  }

  let consecutiveErrors = 0;
  let consecutive409Errors = 0;
  let lastLeaseRenewal = 0;

  while (isPollingActive && epoch === currentPollingEpoch) {
    const activeToken = getEffectiveBotToken();
    if (!botConfig.isActive || !activeToken || !shouldRunTelegramPolling()) {
      break;
    }

    try {
      // 1. Lease / Leader check every 10 seconds to coordinate across Railway replicas/processes
      const now = Date.now();
      if (now - lastLeaseRenewal > 10000) {
        const hasLease = await tryAcquireOrRenewLease();
        if (!hasLease) {
          botConfig.pollingStatus = 'standby';
          // Another instance is holding the lease (e.g. during Railway rolling deploy or multi-instance)
          await sleepWithSignal(6000, pollingAbortController.signal);
          continue;
        }
        lastLeaseRenewal = Date.now();
      }

      // 2. Prevent parallel getUpdates requests
      if (isGetUpdatesInFlight) {
        await sleepWithSignal(1000, pollingAbortController.signal);
        continue;
      }

      lastPollHeartbeat = Date.now();
      botConfig.lastHeartbeatAt = new Date().toISOString();
      isGetUpdatesInFlight = true;

      let res: any = null;
      try {
        res = await callTelegramApi('getUpdates', activeToken, {
          offset: lastUpdateId + 1,
          timeout: 15,
          limit: 50,
        }, 25000, pollingAbortController.signal);
      } finally {
        isGetUpdatesInFlight = false;
      }

      // If epoch changed while waiting for getUpdates, exit this loop immediately
      if (epoch !== currentPollingEpoch || !isPollingActive) {
        break;
      }

      lastPollHeartbeat = Date.now();
      botConfig.lastHeartbeatAt = new Date().toISOString();

      if (res && res.ok && Array.isArray(res.result)) {
        consecutiveErrors = 0;
        consecutive409Errors = 0;
        botConfig.pollingStatus = 'running';

        for (const update of res.result) {
          if (epoch !== currentPollingEpoch || !isPollingActive) break;
          lastUpdateId = Math.max(lastUpdateId, update.update_id);
          try {
            await handleTelegramUpdate(update, activeToken);
          } catch (updateErr) {
            console.error('[TELEGRAM_BOT] Error handling update:', updateErr);
          }
        }
      } else if (res && !res.ok) {
        consecutiveErrors++;
        const desc = String(res.description || '');

        if (res.error_code === 409 || desc.includes('Conflict')) {
          consecutive409Errors++;
          console.warn(`[TELEGRAM_BOT] 409 Conflict: Another bot instance or lingering connection detected (attempt #${consecutive409Errors}).`);
          botConfig.pollingStatus = 'conflict_backoff';

          // Force terminate hanging webhook or old long-poll on Telegram server
          try {
            await callTelegramApi('deleteWebhook', activeToken, { drop_pending_updates: false }, 8000, pollingAbortController.signal);
            await callTelegramApi('getUpdates', activeToken, { offset: -1, limit: 1, timeout: 0 }, 4000, pollingAbortController.signal);
          } catch {}

          // If another instance holds the lease or conflicts repeatedly, release lease and stand by
          if (consecutive409Errors >= 3) {
            console.warn('[TELEGRAM_BOT] Multiple 409s detected. Yielding leader lease to other instance...');
            await releaseLease();
          }

          const backoffMs = Math.min(25000, 5000 * consecutive409Errors);
          await sleepWithSignal(backoffMs, pollingAbortController.signal);
          continue;
        } else if (res.error_code === 401 || desc.includes('Unauthorized')) {
          console.error('[TELEGRAM_BOT] 401 Token invalid. Pausing for 30s');
          botConfig.pollingStatus = 'error';
          await sleepWithSignal(30000, pollingAbortController.signal);
        } else if (res.error_code === 499 || desc.includes('aborted')) {
          // Normal abort during shutdown or restart
          break;
        } else {
          const delay = Math.min(10000, 2000 * consecutiveErrors);
          await sleepWithSignal(delay, pollingAbortController.signal);
        }
      }
    } catch (err: any) {
      consecutiveErrors++;
      if (err.name !== 'AbortError' && !String(err.message).includes('aborted')) {
        console.error('[TELEGRAM_BOT] Polling iteration error:', err.message || err);
      }
      const delay = Math.min(10000, 2000 * consecutiveErrors);
      await sleepWithSignal(delay, pollingAbortController.signal);
    }
  }

  // Loop cleanup
  if (epoch === currentPollingEpoch) {
    isPollingActive = false;
    botConfig.pollingStatus = 'idle';
    await releaseLease();
    console.log(`[TELEGRAM_BOT] [Instance: ${BOT_INSTANCE_ID}] Polling loop (epoch #${epoch}) stopped cleanly.`);
  }
}

// Clean asynchronous stop that aborts in-flight request and releases distributed lease
export async function stopBotPollingAsync(): Promise<void> {
  currentPollingEpoch++; // Instantly invalidates any running loop
  isPollingActive = false;
  if (pollingAbortController) {
    try {
      pollingAbortController.abort();
    } catch {}
    pollingAbortController = null;
  }
  botConfig.pollingStatus = 'idle';

  await releaseLease();

  // Wait briefly for in-flight getUpdates to exit
  let waitTicks = 0;
  while (isGetUpdatesInFlight && waitTicks < 25) {
    await new Promise(r => setTimeout(r, 100));
    waitTicks++;
  }

  // Cancel any waiting long-poll request on Telegram servers using timeout=0
  const token = getEffectiveBotToken();
  if (token) {
    try {
      await callTelegramApi('getUpdates', token, { offset: -1, limit: 1, timeout: 0 }, 4000);
    } catch {}
  }
}

export function stopBotPolling() {
  stopBotPollingAsync().catch(e => console.error('[TELEGRAM_BOT] Error in stopBotPolling:', e));
}

// Debounced restart to avoid race conditions when multiple events occur in quick succession
export function restartBotPolling() {
  if (!shouldRunTelegramPolling()) {
    isPollingActive = false;
    botConfig.pollingStatus = 'idle';
    return;
  }

  if (restartDebounceTimer) {
    clearTimeout(restartDebounceTimer);
  }
  restartDebounceTimer = setTimeout(async () => {
    restartDebounceTimer = null;
    await stopBotPollingAsync();
    const token = getEffectiveBotToken();
    if (botConfig.isActive && token && shouldRunTelegramPolling()) {
      runPollingLoop().catch(e => console.error('[TELEGRAM_BOT] Polling loop start error:', e));
    }
  }, 350);
}

// Unified lifecycle supervisor: ensures polling, watchdog, and cron jobs start EXACTLY ONCE
export function startTelegramPollingLifecycle() {
  if (!shouldRunTelegramPolling()) {
    console.log(`[TELEGRAM_BOT] [Instance: ${BOT_INSTANCE_ID}] Polling is DISABLED in this environment (${isDevOrPreviewEnvironment() ? 'AI Studio Dev/Preview' : 'Development'}). Polling runs exclusively on Railway production.`);
    botConfig.pollingStatus = 'idle';
    return;
  }

  if (isLifecycleInitialized) {
    console.log('[TELEGRAM_BOT] Polling lifecycle already initialized. Skipping duplicate startup call.');
    return;
  }
  isLifecycleInitialized = true;

  console.log(`[TELEGRAM_BOT] [Instance: ${BOT_INSTANCE_ID}] Initializing single 24/7 Railway production polling lifecycle...`);

  // Start Watchdog Supervisor (checks heartbeat and auto-recovers hung loops)
  startWatchdog();

  // Start Timely Scheduled Cron Jobs (23:59 report & 09:00 morning digest)
  startScheduledJobs();

  // Start the single polling loop
  restartBotPolling();
}

// Unified export for bot lifecycle start
export function startTelegramBot() {
  startTelegramPollingLifecycle();
}

// -------------------------------------------------------------
// 24/7 WATCHDOG SUPERVISOR
// Ensures bot polling never dies or hangs silently
// -------------------------------------------------------------
export function startWatchdog() {
  if (watchdogInterval) return;

  watchdogInterval = setInterval(() => {
    try {
      if (!shouldRunTelegramPolling()) {
        if (isPollingActive) {
          stopBotPolling();
        }
        return;
      }

      const token = getEffectiveBotToken();
      if (botConfig.isActive && token) {
        const now = Date.now();
        // If not polling and not in standby, start it
        if (!isPollingActive && botConfig.pollingStatus !== 'standby') {
          console.log('[TELEGRAM_WATCHDOG] Bot is active but polling is inactive. Starting single polling loop...');
          runPollingLoop().catch(e => console.error('[TELEGRAM_WATCHDOG] Start error:', e));
        } 
        // If polling appears hung (> 90 seconds without heartbeat)
        else if (now - lastPollHeartbeat > 90000 && !isGetUpdatesInFlight && isPollingActive) {
          console.warn('[TELEGRAM_WATCHDOG] Polling loop appears hung (>90s). Restarting cleanly...');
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
  const activeToken = getEffectiveBotToken();
  if (activeUsers.length === 0 || !activeToken) {
    return 0;
  }

  const reportText = format2359DailyReportMessage(
    cachedStudents,
    cachedBranches,
    targetYMD
  );

  const sendPromises = activeUsers.map(u => 
    sendTelegramMessage(
      activeToken,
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
  const activeToken = getEffectiveBotToken();
  if (activeUsers.length === 0 || !activeToken) {
    return 0;
  }

  const digestText = formatMorningRemindersMessage(cachedReminders, targetYMD);

  const sendPromises = activeUsers.map(u => 
    sendTelegramMessage(
      activeToken,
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
      const activeToken = getEffectiveBotToken();
      if (!botConfig.isActive || !activeToken) {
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
  const studentId = student.id || (student as any)._id;
  if (!studentId) return;

  // 1. Only run notifications in production environment when holding the leader lease
  if (!shouldRunTelegramPolling()) {
    console.log(`[TELEGRAM_ALERT] Skipping new student alert on non-polling environment for ${studentId}`);
    return;
  }

  if (!isHoldingLease) {
    console.log(`[TELEGRAM_ALERT] Standby replica skipping new student alert for ${studentId}`);
    return;
  }

  const activeToken = getEffectiveBotToken();
  if (!botConfig.isActive || !activeToken || botConfig.notifyOnNewStudent === false) {
    return;
  }

  // 2. In-memory deduplication
  if (sentAlertsInMemory.has(studentId)) {
    console.log(`[TELEGRAM_ALERT] Alert already sent for student ${studentId} (in-memory deduplication)`);
    return;
  }
  sentAlertsInMemory.add(studentId);

  // 3. Firestore persistent deduplication lock
  try {
    const alertDocRef = doc(db, 'system_settings', `alert_${studentId}`);
    const alertSnap = await getDoc(alertDocRef);
    if (alertSnap.exists()) {
      console.log(`[TELEGRAM_ALERT] Alert already exists in Firestore for student ${studentId}. Skipping.`);
      return;
    }
    await setDoc(alertDocRef, {
      studentId,
      studentName: student.name || '',
      sentAt: new Date().toISOString(),
      sentByInstance: BOT_INSTANCE_ID
    });
  } catch (err: any) {
    console.warn('[TELEGRAM_ALERT] Firestore alert lock warning:', err.message);
  }

  const activeUsers = cachedTelegramUsers.filter(u => u.active && u.telegramId);
  if (activeUsers.length === 0) return;

  const branchObj = cachedBranches.find(b => b.id === (student.branchId || DEFAULT_BRANCH_ID));
  const branchName = branchObj ? branchObj.name : 'Guliston 1-filial';

  const alertText = formatNewStudentNotification(student, branchName);

  for (const user of activeUsers) {
    try {
      const res = await sendTelegramMessage(
        activeToken,
        user.telegramId,
        alertText,
        getMainMenuReplyKeyboard()
      );
      if (res.ok && res.messageId) {
        await setLastBotMessageId(user.telegramId, res.messageId);
      }
    } catch (e) {
      console.warn('[TELEGRAM_ALERT] Failed sending new student alert to:', user.telegramId, e);
    }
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

    // 1.1 Railway Environment Variable Token fallback
    const envToken = (process.env.BOT_TOKEN || process.env.TELEGRAM_BOT_TOKEN || '').trim();
    if (!botConfig.botToken && envToken) {
      botConfig.botToken = envToken;
      if (botConfig.isActive === undefined || botConfig.isActive === false) {
        botConfig.isActive = true;
      }
      console.log('[TELEGRAM_BOT] Bot token auto-configured from Railway Environment Variables.');
    }

    // 2. Load users
    const usersSnap = await getDocs(collection(db, 'telegram_users'));
    const uList: TelegramUser[] = [];
    usersSnap.forEach(d => {
      const u = d.data() as TelegramUser;
      uList.push(u);
      if (u.lastBotMessageId && u.telegramId) {
        userLastBotMessageId.set(String(u.telegramId).trim(), u.lastBotMessageId);
      }
    });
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
  } catch (err: any) {
    console.warn('[TELEGRAM_BOT] Initial data load warning (real-time listeners will populate):', err.message || err);
  }
}

export function initializeBotSync() {
  // Load initial data immediately on server boot, then initiate single polling lifecycle
  loadInitialDataFromFirestore()
    .then(() => {
      startTelegramPollingLifecycle();
    })
    .catch(e => console.error('[TELEGRAM_BOT] Error in loadInitialDataFromFirestore:', e));

  // 1. Listen to Students (Real-Time)
  try {
    const studentsCol = collection(db, 'students');
    onSnapshot(studentsCol, (snap) => {
      const list: Student[] = [];
      const newAdditions: Student[] = [];

      snap.docChanges().forEach((change) => {
        if (change.type === 'added') {
          const student = change.doc.data() as Student;
          const studentId = student.id || change.doc.id;
          if (isInitialStudentsLoaded && studentId && !knownStudentIds.has(studentId)) {
            knownStudentIds.add(studentId);
            newAdditions.push(student);
          } else if (studentId) {
            knownStudentIds.add(studentId);
          }
        }
      });

      snap.forEach(d => {
        const student = d.data() as Student;
        list.push(student);
        if (student.id) knownStudentIds.add(student.id);
        knownStudentIds.add(d.id);
      });

      cachedStudents = list;
      console.log(`[TELEGRAM_BOT] Real-time students synced: ${list.length} records`);

      // Alert leaders about newly registered student (guaranteed exactly once)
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
      snap.forEach(d => {
        const u = d.data() as TelegramUser;
        list.push(u);
        if (u.lastBotMessageId && u.telegramId) {
          userLastBotMessageId.set(String(u.telegramId).trim(), u.lastBotMessageId);
        }
      });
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
    let isFirstConfigSnapshot = true;
    onSnapshot(configDoc, (snap) => {
      if (snap.exists()) {
        const data = snap.data() as TelegramBotConfig;
        const prevToken = botConfig.botToken;
        const prevActive = botConfig.isActive;

        botConfig = {
          ...DEFAULT_TELEGRAM_CONFIG,
          ...data,
        };

        const envToken = (process.env.BOT_TOKEN || process.env.TELEGRAM_BOT_TOKEN || '').trim();
        if (!botConfig.botToken && envToken) {
          botConfig.botToken = envToken;
          if (botConfig.isActive === undefined) {
            botConfig.isActive = true;
          }
        }

        console.log(`[TELEGRAM_BOT] Config updated from Firestore. Active: ${botConfig.isActive}, Username: ${botConfig.botUsername || 'None'}`);

        // Avoid duplicate boot-time restarts; only restart if token or active status changed and in production
        if (!isFirstConfigSnapshot && shouldRunTelegramPolling()) {
          if (prevToken !== botConfig.botToken || prevActive !== botConfig.isActive) {
            console.log('[TELEGRAM_BOT] Bot token or active status changed. Restarting polling loop cleanly...');
            restartBotPolling();
          }
        }
        isFirstConfigSnapshot = false;
      }
    }, (err) => {
      console.warn('[TELEGRAM_BOT] Firestore telegram_bot config listener warning:', err.message);
    });
  } catch (e) {
    console.error('[TELEGRAM_BOT] Error setting up config listener:', e);
  }
}

// -------------------------------------------------------------
// PUBLIC GETTERS & SETTERS FOR EXPRESS SERVER
// -------------------------------------------------------------
export function getBotConfig(): TelegramBotConfig {
  const effectiveToken = getEffectiveBotToken();
  return {
    ...botConfig,
    botToken: effectiveToken || botConfig.botToken,
    isActive: botConfig.isActive || Boolean(effectiveToken)
  };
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
  // Stop existing polling cleanly before applying new configuration
  await stopBotPollingAsync();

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

  // Restart cleanly with updated token/active status
  restartBotPolling();
  return getBotConfig();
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
  const activeToken = getEffectiveBotToken();
  if (!activeToken) {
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
      activeToken,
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
  const activeToken = getEffectiveBotToken();
  if (!activeToken) {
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
      activeToken,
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
  const activeToken = getEffectiveBotToken();
  if (!activeToken) {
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
      activeToken,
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
  const isPollingAllowed = shouldRunTelegramPolling();
  const isRailway = isRailwayEnvironment();
  const isDev = isDevOrPreviewEnvironment();

  return {
    uptime: process.uptime(),
    instanceId: BOT_INSTANCE_ID,
    environment: isRailway ? 'railway_production' : (isDev ? 'development_preview' : 'production'),
    isPollingAllowed,
    isLeader: isHoldingLease,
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
  const activeToken = getEffectiveBotToken();
  if (!activeToken) return false;
  try {
    await handleTelegramUpdate(update, activeToken);
    return true;
  } catch (e) {
    console.error('[TELEGRAM_WEBHOOK] Error handling webhook update:', e);
    return false;
  }
}
