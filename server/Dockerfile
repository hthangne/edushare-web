# Multi-stage Dockerfile (Non-root user — Nguyên tắc Least Privilege OWASP A05)
FROM node:22-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm ci

COPY prisma ./prisma
COPY scripts ./scripts
COPY tsconfig.json ./
COPY src ./src

# Sinh Prisma Client cho PostgreSQL và biên dịch TypeScript
RUN npx prisma generate --schema=./prisma/schema.prisma
RUN npm run build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

# Tạo tài khoản không đặc quyền (non-root)
RUN addgroup -S edushare && adduser -S edushare -G edushare

COPY --from=builder /app/package.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/dist ./dist

USER edushare
EXPOSE 4000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -qO- http://127.0.0.1:4000/api/v1/health || exit 1

CMD ["sh", "-c", "npx prisma db push --schema=./prisma/schema.prisma --skip-generate && node dist/main.js"]
