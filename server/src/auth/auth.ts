import { betterAuth } from 'better-auth';
import Database from 'better-sqlite3';
import { Kysely, SqliteDialect } from 'kysely';
import { dirname, resolve } from 'node:path';
import { mkdirSync } from 'node:fs';

import { ensureAuthSchema } from './schema.js';

const IS_PROD = process.env.NODE_ENV === 'production';

/** 開發用預設密鑰：只在非正式環境生效（見 resolveSecret）。 */
const DEV_SECRET = 'dev-only-insecure-secret-change-me';

/**
 * Better Auth 的簽名密鑰。
 * session cookie 與 cookie cache 都用它簽名——拿到密鑰就能偽造登入狀態，
 * 所以正式環境若缺少或太弱，直接讓啟動失敗，不要默默改用原始碼內的預設值。
 */
function resolveSecret(): string {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (IS_PROD && (!secret || secret.length < 32 || secret === DEV_SECRET)) {
    throw new Error('[auth] 正式環境必須設定 BETTER_AUTH_SECRET（至少 32 字元的隨機字串，不可為預設值）');
  }
  if (!secret) console.warn('[auth] 未設定 BETTER_AUTH_SECRET，開發環境使用預設密鑰');
  return secret || DEV_SECRET;
}

const baseURL = process.env.BETTER_AUTH_URL || 'http://localhost:3000';

/**
 * 正式環境的網址若不是 https，而網站實際上以 https 提供，瀏覽器送出的 Origin 會被
 * Better Auth 的 Origin 檢查擋下（INVALID_ORIGIN），登入一定失敗。
 * 這在設定時不會報錯，啟動時講清楚，免得只能從外部測才發現。
 */
function warnIfBaseUrlIsNotHttps(url: string): void {
  let hostname = '';
  try {
    hostname = new URL(url).hostname;
  } catch {
    /* 格式錯誤交給 Better Auth 處理 */
  }
  const isLoopback = hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]' || hostname === '::1';
  if (IS_PROD && !url.startsWith('https://') && !isLoopback) {
    console.warn(
      `[auth] 警告：BETTER_AUTH_URL 是 ${url}。網站若以 https:// 提供，登入會被 Origin 檢查擋下；` +
        '有 CDN 負責 HTTPS 時請把對外網址設成 https（docker-compose.coolify.yml 用 PUBLIC_URL）',
    );
  }
}
warnIfBaseUrlIsNotHttps(baseURL);

/**
 * Better Auth 實例。
 *
 * - database：用同一顆 SQLite（但給 Better Auth 專屬連線，避免與業務連線的 WAL pragma 衝突）
 * - socialProviders：只註冊「有設憑證」的 provider，未設憑證會自動跳過
 * - session：cookie-based DB session（預設），HttpOnly + SameSite=Lax，SPA 適用
 *
 * 注意：Better Auth 會自動建立 user / account / session / verification 四張表。
 */
function buildSocialProviders() {
  const providers: Record<string, { clientId: string; clientSecret: string; scope?: string[] }> = {};

  // Google
  if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
    providers.google = {
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    };
  }

  // Facebook
  if (process.env.FACEBOOK_CLIENT_ID && process.env.FACEBOOK_CLIENT_SECRET) {
    providers.facebook = {
      clientId: process.env.FACEBOOK_CLIENT_ID,
      clientSecret: process.env.FACEBOOK_CLIENT_SECRET,
    };
  }

  // LINE（台灣重點）
  if (process.env.LINE_CHANNEL_ID && process.env.LINE_CHANNEL_SECRET) {
    providers.line = {
      clientId: process.env.LINE_CHANNEL_ID,
      clientSecret: process.env.LINE_CHANNEL_SECRET,
      // LINE 預設只給 profile；email 需額外申請審核，故不依賴 email
      scope: ['profile', 'openid'],
    };
  }

  // Instagram（透過 Meta / Instagram API with Instagram Login）
  if (process.env.INSTAGRAM_CLIENT_ID && process.env.INSTAGRAM_CLIENT_SECRET) {
    providers.instagram = {
      clientId: process.env.INSTAGRAM_CLIENT_ID,
      clientSecret: process.env.INSTAGRAM_CLIENT_SECRET,
    };
  }

  return providers;
}

export const auth = betterAuth({
  database: {
    /**
     * 給 Better Auth 一條獨立的 SQLite 連線，指向同一個檔案。
     * 開啟 WAL 後多連線共存沒問題。
     *
     * better-auth 1.7 起，{ db, type } 的 db 必須是 Kysely 實例
     * （內部改用 kysely-adapter），raw better-sqlite3 要先用 SqliteDialect 包一層。
     */
    db: new Kysely({
      dialect: new SqliteDialect({
        database: (() => {
          const dbPath = resolve(process.env.DB_PATH || './data/app.db');
          mkdirSync(dirname(dbPath), { recursive: true });
          const conn = new Database(dbPath);
          // better-auth 1.7 對缺表/缺欄位會直接拒絕啟動（舊版是自動建表），
          // 冪等補齊 schema，確保舊 volume DB 也能無痛升級。
          ensureAuthSchema(conn);
          return conn;
        })(),
      }),
    }),
    type: 'sqlite',
  },
  baseURL,
  secret: resolveSecret(),
  socialProviders: buildSocialProviders(),
  session: {
    // cookie session；cookie 預設 HttpOnly、SameSite=Lax
    cookieCache: {
      enabled: true,
      maxAge: 5 * 60, // 5 分鐘
    },
  },
  // 標準 trustedOrigins：允許前端開發網域的跨站請求帶 cookie
  trustedOrigins: [
    process.env.CLIENT_URL || 'http://localhost:5173',
    process.env.BETTER_AUTH_URL || 'http://localhost:3000',
  ],
});

// 路徑輔助：Better Auth 的 handler 掛在 /api/auth/*
export const AUTH_PATH = '/api/auth';
