import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { toNodeHandler } from 'better-auth/node';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';

import { auth, AUTH_PATH } from './auth/auth.js';
import { db } from './db/index.js';
import { syncScenarios } from './db/seed.js';
import scenariosRouter from './routes/scenarios.js';
import attemptsRouter from './routes/attempts.js';
import historyRouter from './routes/history.js';
import statsRouter from './routes/stats.js';
import { parseTrustedProxies, resolveClientIp } from './utils/client-ip.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173';
const IS_PROD = process.env.NODE_ENV === 'production';

/**
 * 反向代理信任設定：決定 req.ip 是誰（速率限制以它為鍵）。
 * - 未設定：正式環境信任 1 層（Coolify 的 Traefik 以 X-Forwarded-For 傳來它看到的對端 IP），
 *   開發環境不信任（直接連線）。前面有 Cloudflare 時維持預設即可，只需另外設 TRUSTED_PROXIES
 *   （見 resolveClientIp）。
 * - TRUST_PROXY=數字：信任的代理層數；TRUST_PROXY=CIDR 清單（逗號分隔）：只信任這些網段。
 *   僅在有多層代理、且沒有可信標頭可用時才需要調整；設錯會讓使用者互相誤擋。
 */
function resolveTrustProxy(): boolean | number | string[] {
  const raw = process.env.TRUST_PROXY?.trim();
  if (!raw) return IS_PROD ? 1 : false;
  if (/^\d+$/.test(raw)) return Number(raw);
  return raw.split(',').map((part) => part.trim()).filter(Boolean);
}

/** 啟動日誌用：把 trust proxy 設定轉成可讀文字，方便核對環境變數是否如預期套用。 */
function describeTrustProxy(value: boolean | number | string[]): string {
  if (typeof value === 'boolean') return value ? '全部信任' : '不信任（直連）';
  if (typeof value === 'number') return `${value} 層`;
  return `指定網段（${value.length} 個 CIDR）`;
}

const trustProxy = resolveTrustProxy();
const trustedProxies = parseTrustedProxies(process.env.TRUSTED_PROXIES);

app.disable('x-powered-by');
app.set('trust proxy', trustProxy);

// ---- 安全標頭（CSP、nosniff、frame 防護、Referrer-Policy、HSTS 等）----
// CSP 以 helmet 預設值為底：script 僅限同源、停用 object / 內嵌事件屬性。
// img 另外放行 https:（OAuth 大頭貼來自 Google / Meta / LINE 的 CDN）與 data:（favicon）。
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        ...helmet.contentSecurityPolicy.getDefaultDirectives(),
        'img-src': ["'self'", 'data:', 'https:'],
      },
    },
  })
);
// helmet 9 已移除 Permissions-Policy 中介層；本站用不到相機 / 麥克風 / 定位，自行明確停用
app.use((_req, res, next) => {
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
});

// ---- CORS：開發期前後端分離跨網域，需允許 cookie ----
app.use(
  cors({
    origin: [CLIENT_URL, process.env.BETTER_AUTH_URL || 'http://localhost:3000'],
    credentials: true,
  })
);

// ---- 真實 client IP（前面有 Cloudflare 時）----
// Cloudflare 把 visitor IP 放在 CF-Connecting-IP。確認請求確實經過 Cloudflare 之後，
// 把它寫成單一值的 X-Forwarded-For，後面的速率限制與 Better Auth 就都以真實 IP 為準。
app.use(resolveClientIp(trustedProxies));

// ---- 速率限制：所有 /api 共用一個寬鬆的 per-IP 上限 ----
// Better Auth 內建的限速只涵蓋 /api/auth/*，這裡補上其餘 API。
// 上限刻意放寬：教學現場常見多人共用同一個對外 IP（NAT），不能誤擋。
// 寫入型的 POST /api/attempts 另在該 router 以「每使用者」為鍵加嚴。
const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 600,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: '請求過於頻繁，請稍後再試' },
  skip: (req) => req.path === '/health',
});
app.use('/api', apiLimiter);

// ---- Better Auth handler（必須在 express.json 之前）----
app.all(`${AUTH_PATH}/*`, toNodeHandler(auth));

app.use(express.json());

// ---- 健康檢查（docker healthcheck / Coolify 用）----
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', time: Date.now() });
});

// ---- 業務 API ----
// /api/me 直接定義（避免 router 掛載與 trailing-slash 問題）
app.get('/api/me', async (req, res) => {
  try {
    const { fromNodeHeaders } = await import('better-auth/node');
    const session = await auth.api.getSession({ headers: fromNodeHeaders(req.headers) });
    if (!session) return res.json({ user: null });
    return res.json({ user: session.user });
  } catch (err) {
    console.error('[/api/me] 取得 session 失敗:', err);
    return res.status(500).json({ error: '內部錯誤' });
  }
});
app.use('/api/scenarios', scenariosRouter);
app.use('/api/attempts', attemptsRouter);
app.use('/api/history', historyRouter);
app.use('/api/stats', statsRouter);

// ---- 靜態檔：正式環境由 Express serve Vue build 產物 ----
if (IS_PROD) {
  const publicDir = resolve(__dirname, '..', 'public');
  if (existsSync(publicDir)) {
    // 只對 /assets 套用長快取（Vite build 產出的 JS/CSS/圖片檔名含 hash，
    // 內容變更時檔名會變，可安全長快取）。
    app.use('/assets', express.static(join(publicDir, 'assets'), {
      maxAge: '7d',
      immutable: true,
    }));
    // 其他靜態檔（如 favicon、robots.txt）：index: false 避免 static 攔截根路徑 /，
    // 讓 index.html 一律由下方的 SPA fallback 處理（不帶長快取，永遠取最新版）。
    app.use(express.static(publicDir, {
      index: false,
      maxAge: '5m',
    }));
    // SPA fallback：非 /api、/api/auth 路徑都回 index.html（含根路徑 /）
    app.get(/^(?!\/api\/).*/, (_req, res) => {
      res.sendFile(join(publicDir, 'index.html'));
    });
  } else {
    console.warn('[server] 正式環境但找不到 public/ 目錄，未啟用靜態檔服務。');
  }
}

// ---- 全域錯誤處理 ----
/** body-parser 等「用戶端請求本身有問題」的錯誤類型 → 應回傳的狀態碼 */
const CLIENT_ERROR_STATUS: Record<string, number> = {
  'entity.parse.failed': 400,
  'request.aborted': 400,
  'request.size.invalid': 400,
  'decode.failed': 400,
  'entity.too.large': 413,
  'parameters.too.many': 413,
  'encoding.unsupported': 415,
  'charset.unsupported': 415,
};

const CLIENT_ERROR_MESSAGES: Record<number, string> = {
  400: '請求內容格式錯誤',
  403: '請求驗證失敗',
  413: '請求內容過大',
  415: '不支援的內容編碼',
};

/** 回傳 4xx 代表請求本身有問題（非伺服器故障）；其餘回 null 當伺服器錯誤處理。 */
function clientErrorStatus(err: unknown): number | null {
  if (typeof err !== 'object' || err === null) return null;
  const e = err as { type?: unknown; status?: unknown; statusCode?: unknown; expose?: unknown };
  if (typeof e.type === 'string' && e.type in CLIENT_ERROR_STATUS) return CLIENT_ERROR_STATUS[e.type];
  // http-errors 風格、標示為可對外曝露的 4xx
  if (e.expose === true) {
    const status = typeof e.statusCode === 'number' ? e.statusCode : typeof e.status === 'number' ? e.status : NaN;
    if (Number.isInteger(status) && status >= 400 && status < 500) return status;
  }
  return null;
}

app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  // 標頭已送出就交給 Express 預設的錯誤處理（避免連線懸掛）
  if (res.headersSent) return _next(err);

  const clientStatus = clientErrorStatus(err);
  if (clientStatus) {
    // 只記類型與狀態碼：這類錯誤的 err.body / err.message 可能含使用者送來的原始內容，
    // 任何人都能藉此把任意文字寫進日誌，不可原樣記錄。
    const type = typeof (err as { type?: unknown }).type === 'string' ? (err as { type: string }).type : 'Error';
    console.warn(`[bad-request] ${clientStatus} ${type}`);
    return res.status(clientStatus).json({ error: CLIENT_ERROR_MESSAGES[clientStatus] ?? '請求無效' });
  }

  console.error('[unhandled]', err);
  res.status(500).json({ error: '伺服器錯誤' });
});

// ---- 啟動 ----
async function main() {
  // 題庫同步（冪等 upsert：新題插入、既有題更新內容，使用者紀錄不受影響）
  try {
    const { inserted, total } = syncScenarios(db);
    if (total === 0) {
      // loadSeedScenarios 已印出警告
    } else if (inserted > 0) {
      console.log(`[seed] 題庫同步：新插入 ${inserted} 題（種子檔共 ${total} 題）`);
    } else {
      console.log(`[seed] 題庫已是最新（${total} 題）`);
    }
  } catch (err) {
    console.error('[seed] 題庫同步失敗:', err);
  }

  app.listen(PORT, () => {
    console.log(`[server] 詐騙訓練網站 API 已啟動 → http://localhost:${PORT}`);
    console.log(`[server] 環境=${process.env.NODE_ENV || 'development'}`);
    // 代理設定設錯不會報錯，只會讓所有人共用同一個速率限制額度（登入路徑尤其明顯），
    // 啟動時印出實際生效值方便核對
    console.log(`[server] 反向代理信任：trust proxy=${describeTrustProxy(trustProxy)}`);
    console.log(
      `[server] 真實 client IP：${trustedProxies ? `Cloudflare（CF-Connecting-IP，信任 ${trustedProxies.length} 個網段）` : '未啟用（沒設 TRUSTED_PROXIES，以 X-Forwarded-For 為準）'}`,
    );
    if (!IS_PROD) console.log(`[server] 前端請打開 ${CLIENT_URL}`);
  });
}

main().catch((err) => {
  console.error('[server] 啟動失敗:', err);
  process.exit(1);
});
