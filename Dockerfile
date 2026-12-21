# ============================================
# 正式環境 Dockerfile（單容器）
# ============================================
# Build：client(Vite) + server(TS) → 統一輸出
# Run：Express 同時 serve API + 靜態 Vue + SQLite
#
# 兩個 stage 都用 alpine（musl），確保 better-sqlite3 native binary 一致。

# ===== Stage 1: builder =====
# Node 24 = 目前 Active LTS（Node 26 要 2026/10 才進 LTS）。
# 兩個 stage 都用 alpine（musl），確保 better-sqlite3 native binary 一致。
FROM node:24-alpine AS builder

# better-sqlite3 需要 native build tools
RUN apk add --no-cache python3 make g++

WORKDIR /app

# 先複製 manifests 以利用 Docker layer cache
# （lockfile 不加萬用字元：缺了就讓建置直接失敗，而不是在沒有 lockfile 的情況下繼續安裝）
COPY package.json package-lock.json* ./
COPY server/package.json server/package-lock.json ./server/
COPY client/package.json client/package-lock.json ./client/

# 安裝依賴（含 dev，build 用），一律依 lockfile（npm ci）。
# lockfile 與 package.json 不同步時直接建置失敗，不退回 npm install——
# 以免裝到未經稽核、與 lockfile 不同的版本。
# 注意：根目錄 package.json 僅含 concurrently（本機 dev 用），正式容器不需要，不安裝。
RUN cd server && npm ci --legacy-peer-deps
RUN cd client && npm ci

# 複製原始碼
COPY . .

# 建置：client（輸出到 server/public）+ server（輸出到 server/dist）
RUN cd client && npm run build
RUN cd server && npm run build

# ===== Stage 2: production =====
FROM node:24-alpine AS production

# dumb-init 處理 PID 1 signal；wget 給 healthcheck
RUN apk add --no-cache dumb-init wget

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000
ENV DB_PATH=/app/data/app.db

# 只安裝 server 的 production 依賴（同樣只依 lockfile，不退回 npm install）
COPY --chown=node:node server/package.json server/package-lock.json ./server/
# npm ci 需在 root 下執行（寫入 node_modules/.cache 等），之後再 chown
RUN cd server && npm ci --omit=dev --legacy-peer-deps \
    && npm cache clean --force \
    && chown -R node:node /app/server

# 資安掃描（Trivy）掃的是整個 image：node 基礎映像檔內建的 npm 自己捆綁了
# undici 6.x、brace-expansion 等舊版依賴（屬 npm 內部依賴，與本 app 無關，
# package-lock / npm audit 都看不到）。runtime 只執行 node（CMD 與 healthcheck
# 都不用 npm），依賴裝完後直接移除 npm/npx 與 cache，消除掃描來源並縮小映像檔。
RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx /root/.npm

# 從 builder 複製產物（server/package.json 上面已 COPY，不重複）；直接以 node 所有權複製
COPY --from=builder --chown=node:node /app/server/dist ./server/dist
COPY --from=builder --chown=node:node /app/server/public ./server/public
COPY --from=builder --chown=node:node /app/scripts ./scripts

# 建立 SQLite 資料目錄（給 volume 掛載），並移交所有權給非 root 使用者
RUN mkdir -p /app/data && chown -R node:node /app/data

EXPOSE 3000

# 以非 root 使用者執行（node:24-alpine 內建 uid 1000 的 node 使用者）
USER node

ENTRYPOINT ["dumb-init", "--"]
CMD ["node", "server/dist/index.js"]
