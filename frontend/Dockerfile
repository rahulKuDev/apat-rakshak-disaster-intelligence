FROM node:20-alpine AS base

# Install pnpm globally
RUN npm install -g pnpm@8.15.5

# Install dependencies only when needed
FROM base AS deps
WORKDIR /app
COPY package*.json ./
# Install only production dependencies for deps stage
# Note: Capacitor is excluded as it's only needed for mobile builds
RUN pnpm install --frozen-lockfile --only=prod --prefer-offline 2>/dev/null || npm ci --prefer-offline

# Rebuild the source code only when needed
FROM base AS builder
WORKDIR /app

# Copy package files first for layer caching
COPY package*.json ./

# Install all dependencies (including dev dependencies)
RUN pnpm install --frozen-lockfile --prefer-offline 2>/dev/null || npm ci --prefer-offline

# Copy source files
COPY . .

# Remove Capacitor Android package to prevent Docker BuildKit conflicts
# This package is only needed for mobile builds, not web builds
# and can cause symlink/copy issues with Docker BuildKit
RUN rm -rf node_modules/@capacitor/android

ENV NEXT_TELEMETRY_DISABLED=1
RUN pnpm run build

# Production image, copy all the files and run next
FROM base AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

# Create non-root user
RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs

# Copy build output and dependencies
# Use relative paths for better cross-platform compatibility
COPY --from=builder /app/public ./public
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/package-lock.json* ./package-lock.json* 2>/dev/null || true

# Fix ownership for all copied files
RUN chown -R nextjs:nodejs /app

USER nextjs

EXPOSE 3000

ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

# Start the Next.js production server
CMD ["node", "node_modules/next/dist/bin/next", "start"]