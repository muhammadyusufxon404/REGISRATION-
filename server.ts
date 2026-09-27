import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import { createServer as createViteServer } from 'vite';
import { 
  initializeBotSync, 
  stopBotPollingAsync,
  getBotConfig, 
  updateBotConfigLocallyAndRemote, 
  verifyTelegramBotToken, 
  sendTestMessageToUsers, 
  triggerManual2359DailyReport,
  triggerManualMorningReminders,
  getBotDiagnostics,
  handleTelegramWebhookUpdate,
  handleTelegramUpdate, 
  getCachedStudents, 
  getCachedBranches,
  getCachedTelegramUsers,
  getCachedReminders,
  getCachedSuperAdminPassword,
  addTelegramUser,
  updateTelegramUser,
  toggleTelegramUserActive,
  deleteTelegramUser
} from './server/telegramBot';
import { 
  calculateCRMStats, 
  formatFullStatsTelegramMessage, 
  formatAllBranchesSummaryTelegramMessage,
  formatTodayQuickReportMessage, 
  formatSingleBranchTelegramMessage,
  formatWelcomeMessage, 
  formatUnauthorizedMessage, 
  formatRemindersListMessage,
  getTashkentDateString,
  BOT_MAIN_MENU_KEYBOARD,
  PERIOD_SELECTION_KEYBOARD
} from './server/botLogic';
import { DEFAULT_ADMIN_CONFIG } from './src/types';

async function startServer() {
  const app = express();
  const server = http.createServer(app);
  const PORT = 3000;

  // JSON Body Parser with error handling
  app.use(express.json());

  // Initialize Telegram Bot sync with Firestore & Cron
  initializeBotSync();

  // -----------------------------------------------------------
  // API ROUTES (Always return application/json)
  // -----------------------------------------------------------

  // Set explicit JSON header on all /api routes
  app.use('/api', (req, res, next) => {
    res.setHeader('Content-Type', 'application/json');
    next();
  });

  // Health check
  app.get('/api/health', (req, res) => {
    res.json({ success: true, status: 'ok', timestamp: new Date().toISOString() });
  });

  // Public Telegram Status
  app.get('/api/telegram/status', (req, res) => {
    try {
      const config = getBotConfig();
      const users = getCachedTelegramUsers();
      const activeUsersCount = users.filter(u => u.active).length;
      const diag = getBotDiagnostics();

      res.json({
        success: true,
        ok: true,
        isActive: Boolean(config.isActive),
        botConfigured: Boolean(config.isActive && config.botToken),
        botTokenConfigured: Boolean(config.botToken && config.botToken.length > 5),
        botUsername: config.botUsername || '',
        botFirstName: config.botFirstName || '',
        usersCount: users.length,
        activeUsersCount,
        lastTestedAt: config.lastTestedAt || null,
        lastDailyReportSentAt: config.lastDailyReportSentAt || null,
        environment: diag.environment,
        isPollingAllowed: diag.isPollingAllowed,
        isPollingActive: diag.isPollingActive,
        pollingStatus: diag.pollingStatus,
        isLeader: diag.isLeader,
        instanceId: diag.instanceId,
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message || "Status yuklanmadi" });
    }
  });

  // Super Admin Authorization helper (checks headers, token, body, and synced Firestore password)
  function isSuperAdminAuthorized(req: express.Request): boolean {
    const adminRoleHeader = req.headers['x-admin-role'];
    const authHeader = req.headers['authorization'];
    const body = req.body || {};
    const query = req.query || {};

    if (
      adminRoleHeader === 'superadmin' || 
      body.role === 'superadmin' || 
      body.adminRole === 'superadmin'
    ) {
      return true;
    }

    if (authHeader === 'Bearer superadmin' || authHeader === 'Bearer 7777') {
      return true;
    }

    const givenPass = body.adminAuth || body.password || query.adminAuth;
    const currentSuperAdminPass = getCachedSuperAdminPassword();

    if (givenPass && (
      givenPass === 'superadmin' ||
      givenPass === '7777' ||
      givenPass === DEFAULT_ADMIN_CONFIG.password ||
      givenPass === currentSuperAdminPass
    )) {
      return true;
    }

    return false;
  }

  // Requirement #11: GET /api/telegram/settings
  // Har doim to'g'ri JSON qaytaradi, HTML qaytmasligi kafolatlangan!
  app.get('/api/telegram/settings', (req, res) => {
    try {
      const config = getBotConfig();
      const users = getCachedTelegramUsers();
      const hasToken = Boolean(config.botToken && config.botToken.length > 5);
      const maskedToken = config.botToken 
        ? (config.botToken.length > 10 
            ? `${config.botToken.slice(0, 6)}••••••••${config.botToken.slice(-4)}` 
            : '••••••••••••')
        : '';

      return res.json({
        success: true,
        ok: true,
        botConfigured: Boolean(config.isActive && hasToken),
        botTokenConfigured: hasToken,
        botTokenMasked: maskedToken,
        isActive: Boolean(config.isActive),
        botUsername: config.botUsername || '',
        botFirstName: config.botFirstName || '',
        lastTestedAt: config.lastTestedAt || null,
        lastDailyReportSentAt: config.lastDailyReportSentAt || null,
        users: users
      });
    } catch (err: any) {
      console.error('[API] Error in GET /api/telegram/settings:', err);
      return res.status(500).json({
        success: false,
        error: "Telegram settings could not be loaded"
      });
    }
  });

  // POST /api/telegram/settings/get - Super Admin credentialed full details
  app.post('/api/telegram/settings/get', (req, res) => {
    try {
      if (!isSuperAdminAuthorized(req)) {
        return res.status(403).json({ success: false, ok: false, error: "Ruxsat etilmagan: Faqat Super Admin kira oladi" });
      }

      const config = getBotConfig();
      const users = getCachedTelegramUsers();
      const hasToken = Boolean(config.botToken && config.botToken.length > 5);
      const maskedToken = config.botToken 
        ? (config.botToken.length > 10 
            ? `${config.botToken.slice(0, 6)}••••••••${config.botToken.slice(-4)}` 
            : '••••••••••••')
        : '';

      return res.json({
        success: true,
        ok: true,
        settings: {
          botToken: maskedToken,
          botTokenMasked: maskedToken,
          hasToken,
          isActive: Boolean(config.isActive),
          botUsername: config.botUsername || '',
          botFirstName: config.botFirstName || '',
          lastTestedAt: config.lastTestedAt || null,
          lastDailyReportSentAt: config.lastDailyReportSentAt || null,
          users
        }
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message || "Sozlamalarni olishda xatolik" });
    }
  });

  // POST /api/telegram/settings - Save / Update bot credentials (Super Admin only)
  app.post('/api/telegram/settings', async (req, res) => {
    try {
      const { 
        botToken, 
        isActive,
        notifyOnNewStudent,
        notifyDailyReportAt2359,
        notifyMorningDigestAt0900
      } = req.body || {};

      if (!isSuperAdminAuthorized(req)) {
        return res.status(403).json({ success: false, ok: false, error: "Ruxsat etilmagan: Faqat Super Admin sozlamalarni o'zgartira oladi" });
      }

      const currentConfig = getBotConfig();
      let finalToken = currentConfig.botToken || '';
      let botUsername = currentConfig.botUsername || '';
      let botFirstName = currentConfig.botFirstName || '';

      // Only re-verify and update token if a new real unmasked token is provided
      if (botToken && botToken.trim() && !botToken.includes('••••')) {
        finalToken = botToken.trim();
        const verifyRes = await verifyTelegramBotToken(finalToken);
        if (!verifyRes.ok && isActive) {
          return res.status(400).json({ 
            success: false, 
            ok: false, 
            error: `Telegram bot tokeni yaroqsiz: ${verifyRes.error || "Ulanib bo'lmadi"}` 
          });
        }
        botUsername = verifyRes.username || '';
        botFirstName = verifyRes.firstName || '';
      }

      const updated = await updateBotConfigLocallyAndRemote({
        botToken: finalToken,
        isActive: Boolean(isActive),
        botUsername,
        botFirstName,
        ...(notifyOnNewStudent !== undefined && { notifyOnNewStudent: Boolean(notifyOnNewStudent) }),
        ...(notifyDailyReportAt2359 !== undefined && { notifyDailyReportAt2359: Boolean(notifyDailyReportAt2359) }),
        ...(notifyMorningDigestAt0900 !== undefined && { notifyMorningDigestAt0900: Boolean(notifyMorningDigestAt0900) }),
      });

      return res.json({
        success: true,
        ok: true,
        message: "Telegram bot sozlamalari muvaffaqiyatli saqlandi",
        settings: {
          ...updated,
          botToken: updated.botToken 
            ? `${updated.botToken.slice(0, 6)}••••••••${updated.botToken.slice(-4)}` 
            : '',
          hasToken: Boolean(updated.botToken)
        }
      });
    } catch (err: any) {
      console.error('[API] Error in POST /api/telegram/settings:', err);
      return res.status(500).json({ success: false, error: err.message || "Saqlashda xatolik" });
    }
  });

  // -----------------------------------------------------------
  // TELEGRAM USERS CRUD ENDPOINTS (Requirement #1, #2, #3, #4, #5, #6)
  // -----------------------------------------------------------

  // GET /api/telegram/users - List all users
  app.get('/api/telegram/users', (req, res) => {
    try {
      const users = getCachedTelegramUsers();
      res.json({ success: true, users });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message || "Foydalanuvchilarni yuklashda xatolik" });
    }
  });

  // POST /api/telegram/users - Add user
  app.post('/api/telegram/users', async (req, res) => {
    try {
      const { name, telegramId, role, active } = req.body || {};
      if (!isSuperAdminAuthorized(req)) {
        return res.status(403).json({ success: false, error: "Ruxsat etilmagan: Faqat Super Admin foydalanuvchi qo‘sha oladi" });
      }

      const result = await addTelegramUser({ name, telegramId, role, active });
      if (!result.success) {
        return res.status(400).json(result);
      }
      return res.json(result);
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message || "Qo'shishda server xatoligi" });
    }
  });

  // PUT /api/telegram/users/:id - Edit user
  app.put('/api/telegram/users/:id', async (req, res) => {
    try {
      const { id } = req.params;
      const { name, telegramId, role, active } = req.body || {};
      if (!isSuperAdminAuthorized(req)) {
        return res.status(403).json({ success: false, error: "Ruxsat etilmagan: Faqat Super Admin foydalanuvchini tahrirlay oladi" });
      }

      const result = await updateTelegramUser(id, { name, telegramId, role, active });
      if (!result.success) {
        return res.status(400).json(result);
      }
      return res.json(result);
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // PATCH /api/telegram/users/:id/toggle - Toggle active/blocked status
  app.patch('/api/telegram/users/:id/toggle', async (req, res) => {
    try {
      const { id } = req.params;
      if (!isSuperAdminAuthorized(req)) {
        return res.status(403).json({ success: false, error: "Ruxsat etilmagan: Faqat Super Admin holatni o‘zgartira oladi" });
      }

      const result = await toggleTelegramUserActive(id);
      if (!result.success) {
        return res.status(400).json(result);
      }
      return res.json(result);
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // DELETE /api/telegram/users/:id - Delete user
  app.delete('/api/telegram/users/:id', async (req, res) => {
    try {
      const { id } = req.params;
      if (!isSuperAdminAuthorized(req)) {
        return res.status(403).json({ success: false, error: "Ruxsat etilmagan: Faqat Super Admin foydalanuvchini o‘chira oladi" });
      }

      const result = await deleteTelegramUser(id);
      if (!result.success) {
        return res.status(400).json(result);
      }
      return res.json(result);
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // POST /api/telegram/connect - Activate Bot
  app.post('/api/telegram/connect', async (req, res) => {
    try {
      if (!isSuperAdminAuthorized(req)) {
        return res.status(403).json({ success: false, error: "Ruxsat etilmagan" });
      }

      const current = getBotConfig();
      if (!current.botToken) {
        return res.status(400).json({ success: false, error: "Bot tokeni kiritilmagan!" });
      }

      const verifyRes = await verifyTelegramBotToken(current.botToken);
      if (!verifyRes.ok) {
        return res.status(400).json({ success: false, error: `Botni ulab bo'lmadi: ${verifyRes.error}` });
      }

      const updated = await updateBotConfigLocallyAndRemote({
        isActive: true,
        botUsername: verifyRes.username,
        botFirstName: verifyRes.firstName
      });

      return res.json({
        success: true,
        ok: true,
        message: "Telegram bot muvaffaqiyatli ulandi va faollashtirildi!",
        settings: updated
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // POST /api/telegram/disconnect - Deactivate Bot
  app.post('/api/telegram/disconnect', async (req, res) => {
    try {
      if (!isSuperAdminAuthorized(req)) {
        return res.status(403).json({ success: false, error: "Ruxsat etilmagan" });
      }

      const updated = await updateBotConfigLocallyAndRemote({
        isActive: false
      });

      return res.json({
        success: true,
        ok: true,
        message: "Telegram bot muvaffaqiyatli uzildi (Faol emas holatiga o'tkazildi)",
        settings: updated
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // POST /api/telegram/test - Send test message
  app.post('/api/telegram/test', async (req, res) => {
    try {
      const { telegramId } = req.body || {};
      if (!isSuperAdminAuthorized(req)) {
        return res.status(403).json({ success: false, error: "Ruxsat etilmagan" });
      }

      const testRes = await sendTestMessageToUsers(telegramId);
      if (testRes.ok) {
        return res.json({ 
          success: true, 
          ok: true, 
          message: telegramId 
            ? `${telegramId} ID egasiga test xabari muvaffaqiyatli yuborildi!` 
            : `Barcha faol rahbarlarga (${testRes.count} ta) test xabari yuborildi!` 
        });
      } else {
        return res.status(400).json({ success: false, error: testRes.error || "Xabar yuborishda xatolik" });
      }
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // POST /api/telegram/send-daily-report - Trigger manual daily report
  app.post('/api/telegram/send-daily-report', async (req, res) => {
    try {
      const { telegramId } = req.body || {};
      if (!isSuperAdminAuthorized(req)) {
        return res.status(403).json({ success: false, error: "Ruxsat etilmagan" });
      }

      const reportRes = await triggerManual2359DailyReport(telegramId);
      if (reportRes.ok) {
        return res.json({ 
          success: true, 
          ok: true, 
          message: `Kunlik hisobot muvaffaqiyatli yuborildi (${reportRes.count} ta faol rahbar)!` 
        });
      } else {
        return res.status(400).json({ success: false, error: reportRes.error || "Hisobot yuborishda xatolik" });
      }
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // POST /api/telegram/send-morning-reminders - Trigger manual morning reminders digest
  app.post('/api/telegram/send-morning-reminders', async (req, res) => {
    try {
      const { telegramId } = req.body || {};
      if (!isSuperAdminAuthorized(req)) {
        return res.status(403).json({ success: false, error: "Ruxsat etilmagan" });
      }

      const reportRes = await triggerManualMorningReminders(telegramId);
      if (reportRes.ok) {
        return res.json({ 
          success: true, 
          ok: true, 
          message: `Eslatmalar xabarnomasi muvaffaqiyatli yuborildi (${reportRes.count} ta faol rahbar)!` 
        });
      } else {
        return res.status(400).json({ success: false, error: reportRes.error || "Eslatmalarni yuborishda xatolik" });
      }
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // GET /api/telegram/diagnostics - 24/7 Bot Health and Uptime Diagnostics
  app.get('/api/telegram/diagnostics', (req, res) => {
    try {
      const diag = getBotDiagnostics();
      return res.json({ success: true, diagnostics: diag });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // POST /api/telegram/webhook - Telegram Webhook Receiver (Dual polling/webhook architecture)
  app.post('/api/telegram/webhook', async (req, res) => {
    try {
      const update = req.body;
      if (update && typeof update === 'object') {
        handleTelegramWebhookUpdate(update).catch(e => console.error('[WEBHOOK] Process error:', e));
      }
      return res.json({ ok: true });
    } catch (err: any) {
      return res.json({ ok: false, error: err.message });
    }
  });

  // In-Browser Telegram Simulator Endpoint
  app.post('/api/telegram/simulate', (req, res) => {
    try {
      const { senderId, text, callbackData } = req.body || {};
      const cleanSenderId = String(senderId || '').trim();

      const users = getCachedTelegramUsers();
      const authorizedUser = users.find(u => String(u.telegramId).trim() === cleanSenderId);

      // Strict Server-side Authorization Check
      if (!authorizedUser || !authorizedUser.active) {
        return res.json({
          success: true,
          ok: true,
          authorized: false,
          response: formatUnauthorizedMessage(),
          replyMarkup: null
        });
      }

      const students = getCachedStudents();
      const branches = getCachedBranches();

      // Handle callback queries
      if (callbackData) {
        if (callbackData.startsWith('period:')) {
          const period = callbackData.replace('period:', '');
          const stats = calculateCRMStats(students, branches, period as any);
          return res.json({
            success: true,
            ok: true,
            authorized: true,
            response: formatAllBranchesSummaryTelegramMessage(stats),
            type: 'stats'
          });
        }

        if (callbackData.startsWith('branch:')) {
          const branchId = callbackData.replace('branch:', '');
          if (branchId === 'all') {
            const stats = calculateCRMStats(students, branches, 'today');
            return res.json({
              success: true,
              ok: true,
              authorized: true,
              response: formatAllBranchesSummaryTelegramMessage(stats),
              type: 'stats'
            });
          } else {
            const bObj = branches.find(b => b.id === branchId);
            const bName = bObj ? bObj.name : (branchId === 'guliston1' ? 'Guliston 1-filial' : branchId);
            const stats = calculateCRMStats(students, branches, 'today', undefined, branchId);
            return res.json({
              success: true,
              ok: true,
              authorized: true,
              response: formatSingleBranchTelegramMessage(bName, stats),
              type: 'branch'
            });
          }
        }
      }

      // Handle text commands
      const command = (text || '').trim();
      if (command === '/start') {
        return res.json({
          success: true,
          ok: true,
          authorized: true,
          response: `👋 <b>Assalomu alaykum, ${authorizedUser.name}!</b>\n\n` + formatWelcomeMessage(),
          type: 'menu'
        });
      }

      if (command === '📊 Statistika') {
        return res.json({
          success: true,
          ok: true,
          authorized: true,
          response: `📅 <b>Davrni tanlang:</b>\n\nQuyidagi davrlardan birini tanlang:`,
          type: 'period_selector'
        });
      }

      if (command === '📅 Kunlik hisobot') {
        const todayYMD = getTashkentDateString();
        const stats = calculateCRMStats(students, branches, 'today');
        return res.json({
          success: true,
          ok: true,
          authorized: true,
          response: formatTodayQuickReportMessage(stats, todayYMD),
          type: 'quick_report'
        });
      }

      if (command === '🏢 Filiallar') {
        return res.json({
          success: true,
          ok: true,
          authorized: true,
          response: `🏢 <b>Filialni tanlang:</b>\n\nQaysi filial statistikasi kerak?`,
          type: 'branches_selector',
          branches: branches.map(b => ({ id: b.id, name: b.name }))
        });
      }

      if (command === '📈 Umumiy ko‘rsatkich') {
        const stats = calculateCRMStats(students, branches, 'all');
        return res.json({
          success: true,
          ok: true,
          authorized: true,
          response: formatFullStatsTelegramMessage(stats),
          type: 'stats'
        });
      }

      if (command === '📋 Bugungi vazifalar' || command === '/reminders' || command === '📋 Eslatmalar') {
        const todayYMD = getTashkentDateString();
        const reminders = getCachedReminders();
        return res.json({
          success: true,
          ok: true,
          authorized: true,
          response: formatRemindersListMessage(reminders, todayYMD),
          type: 'reminders'
        });
      }

      if (command === '🔄 Yangilash') {
        const todayYMD = getTashkentDateString();
        const stats = calculateCRMStats(students, branches, 'today');
        return res.json({
          success: true,
          ok: true,
          authorized: true,
          response: `✅ <b>Ma'lumotlar yangilandi!</b>\n\n` + formatTodayQuickReportMessage(stats, todayYMD),
          type: 'quick_report'
        });
      }

      return res.json({
        success: true,
        ok: true,
        authorized: true,
        response: `Quyidagi menyu tugmalaridan birini tanlang.`,
        type: 'menu'
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // CATCH-ALL FOR ANY /api ROUTE NOT FOUND (Prevents HTML response on API calls)
  app.all('/api/*', (req, res) => {
    res.status(404).json({
      success: false,
      error: `API endpoint topilmadi: ${req.method} ${req.originalUrl}`
    });
  });

  // -----------------------------------------------------------
  // VITE OR STATIC SERVING
  // -----------------------------------------------------------
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { 
        middlewareMode: true,
        hmr: {
          server: server
        }
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    // Robust dist resolution for Railway container runs
    const possibleDistPaths = [
      path.resolve(process.cwd(), 'dist'),
      path.resolve(__dirname),
      path.resolve(__dirname, 'dist'),
      path.resolve(__dirname, '..', 'dist')
    ];
    let distPath = path.resolve(process.cwd(), 'dist');
    for (const p of possibleDistPaths) {
      if (fs.existsSync(path.join(p, 'index.html'))) {
        distPath = p;
        break;
      }
    }

    console.log(`[MAGISTR_CRM] Serving static production files from: ${distPath}`);
    app.use(express.static(distPath));

    // Explicit SPA handling for /register routes and direct URLs
    app.get(['/register', '/register/*', '/register/:slug'], (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });

    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`[MAGISTR_CRM] Full-stack Server running on http://0.0.0.0:${PORT}`);
  });
}

// Global process error handlers for 24/7 uptime resilience
process.on('unhandledRejection', (reason, promise) => {
  console.error('[SERVER] Unhandled Rejection at:', promise, 'reason:', reason);
});
process.on('uncaughtException', (err) => {
  console.error('[SERVER] Uncaught Exception:', err);
});

// Graceful shutdown handling for Railway redeploys and container restarts
async function handleGracefulShutdown(signal: string) {
  console.log(`[SERVER] Received ${signal}. Starting graceful shutdown...`);
  try {
    await stopBotPollingAsync();
    console.log('[SERVER] Telegram bot polling cleanly stopped and lease released.');
  } catch (err) {
    console.error('[SERVER] Error stopping telegram bot polling on shutdown:', err);
  }
  process.exit(0);
}

process.on('SIGTERM', () => handleGracefulShutdown('SIGTERM'));
process.on('SIGINT', () => handleGracefulShutdown('SIGINT'));

startServer();
