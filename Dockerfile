# Order Hub - Dockerfile
# Multi-stage build for optimized image size

# Stage 1: Build
FROM node:20-alpine AS builder

# Build-Arguments für Traceability
ARG GIT_COMMIT
ARG BUILD_DATE
ARG GIT_BRANCH

WORKDIR /app

# Copy package files
COPY package*.json ./
COPY tsconfig.json ./
COPY knexfile.js ./

# Copy .npmrc for GitHub Packages authentication (created in CI before build)
# Kopiere in beide Verzeichnisse: /app (Projekt) und /root (User)
COPY .npmrc .npmrc
COPY .npmrc /root/.npmrc

# Install dependencies
# Skip puppeteer download during build (will be installed in production if needed)
ENV PUPPETEER_SKIP_DOWNLOAD=true
# Force npm install to ensure all dependencies are installed (invalidate cache if package.json changes)
RUN cat .npmrc | sed 's/\(authToken=\)[^$]*/\1***/' && npm install --legacy-peer-deps && npm list sanitize-html || (echo "ERROR: sanitize-html not installed!" && exit 1)

# Copy source code
COPY src ./src

# Build TypeScript - Build must succeed for image to be valid
RUN npm run build

# Stage 2: Production
FROM node:20-alpine

# Build-Arguments für Labels (müssen auch hier definiert werden)
ARG GIT_COMMIT
ARG BUILD_DATE
ARG GIT_BRANCH

# Set timezone to UTC+1 (Europe/Berlin)
RUN apk add --no-cache tzdata && \
    cp /usr/share/zoneinfo/Europe/Berlin /etc/localtime && \
    echo "Europe/Berlin" > /etc/timezone

ENV TZ=Europe/Berlin

WORKDIR /app
COPY package*.json ./
COPY knexfile.js ./

# Copy .npmrc for GitHub Packages authentication (created in CI before build)
# Kopiere in beide Verzeichnisse: /app (Projekt) und /root (User)
COPY .npmrc .npmrc
COPY .npmrc /root/.npmrc

# Force reinstall by using BUILD_DATE in cache key
RUN echo "Build Date: ${BUILD_DATE}" && cat .npmrc | sed 's/\(authToken=\)[^$]*/\1***/' && npm install --only=production --legacy-peer-deps && npm cache clean --force && (npm list sanitize-html >/dev/null 2>&1 || (echo "ERROR: sanitize-html not installed in production!" && echo "Installed packages:" && npm list --depth=0 2>&1 | head -30 && exit 1))

# Copy built files from builder
COPY --from=builder /app/dist ./dist

# Remove .d.ts files from migrations (if they exist)
RUN find /app/dist/infrastructure/database/migrations -name "*.d.ts" -type f -delete 2>/dev/null || true

# Copy docs directory (for plugin downloads)
COPY docs ./docs

# Create non-root user
RUN addgroup -g 1001 -S nodejs && \
    adduser -S nodejs -u 1001

# Change ownership
RUN chown -R nodejs:nodejs /app

# Labels für Traceability
LABEL git.commit="${GIT_COMMIT}" \
      build.date="${BUILD_DATE}" \
      git.branch="${GIT_BRANCH}"

USER nodejs

# Expose port
EXPOSE 3000

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=60s --retries=5 \
  CMD node -e "require('http').get('http://localhost:3000/health', (r) => {process.exit(r.statusCode === 200 ? 0 : 1)}).on('error', () => process.exit(1))"

# Start application
CMD ["node", "dist/index.js"]
