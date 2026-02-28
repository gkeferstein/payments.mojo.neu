# Next.js Frontend Dockerfile
# Multi-stage build for Next.js standalone output

# Stage 1: Dependencies & Build
FROM node:20-alpine AS builder
WORKDIR /app

# Install jq and update npm to stable version (10.x)
RUN apk add --no-cache jq && \
    npm install -g npm@10

# Copy package files and .npmrc for GitHub Packages
# Build context is order-hub-admin directory, so paths are relative to that
COPY package.json ./
COPY .npmrc /root/.npmrc
COPY .npmrc ./.npmrc

# Install dependencies using npm install
# Remove package-lock.json if it exists (may reference local workspaces)
# Use NPM_TOKEN from build args if available
ARG NPM_TOKEN
RUN if [ -n "$NPM_TOKEN" ]; then \
      echo "//npm.pkg.github.com/:_authToken=$NPM_TOKEN" >> .npmrc; \
      echo "//npm.pkg.github.com/:_authToken=$NPM_TOKEN" >> /root/.npmrc; \
    fi && \
    rm -f package-lock.json && \
    echo "npm version: $(npm --version)" && \
    npm install --legacy-peer-deps

# Copy source files
COPY src ./src
COPY public ./public
COPY next.config.mjs ./
COPY tsconfig.json ./
COPY tailwind.config.js ./
COPY postcss.config.mjs ./
COPY components.json ./

# Set environment variables for build
ARG NEXT_PUBLIC_API_URL=https://dev.payments.mojo-institut.de/api/v1
ARG NEXT_PUBLIC_AUTH_URL=https://auth.mojo-institut.de
ARG NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY
ENV NEXT_PUBLIC_API_URL=${NEXT_PUBLIC_API_URL}
ENV NEXT_PUBLIC_AUTH_URL=${NEXT_PUBLIC_AUTH_URL}
ENV NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=${NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY}
ENV NEXT_TELEMETRY_DISABLED=1

# Build Next.js application
# Set NODE_ENV for build
ENV NODE_ENV=production
# Build Next.js - Build muss erfolgreich sein, sonst schlägt Image-Erstellung fehl
RUN npx next build

# Stage 2: Runner
FROM node:20-alpine AS runner
WORKDIR /app

ENV NEXT_TELEMETRY_DISABLED=1
ENV NODE_ENV=production

# Create non-root user
RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs

# Copy package.json for npm start
COPY --from=builder /app/package.json ./

# Copy all node_modules
COPY --from=builder /app/node_modules ./node_modules

# Copy built Next.js files
COPY --from=builder /app/.next ./.next

# Copy public files
COPY --from=builder /app/public ./public

# Set correct permissions
RUN chown -R nextjs:nodejs /app

USER nextjs

# Expose port
EXPOSE 3000

ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

# Start Next.js server using npm start
CMD ["npm", "start"]
