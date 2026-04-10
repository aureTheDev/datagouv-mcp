FROM node:20-slim AS builder
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY tsconfig.json ./
COPY src/ ./src/
RUN npm run build

FROM node:20-slim AS runtime
WORKDIR /app
COPY package*.json ./
RUN npm install --omit=dev
COPY --from=builder /app/dist ./dist
# stdio transport : pas de port exposé
CMD ["node", "dist/main.js"]

# ── Bundler stage — builds the .mcpb zip ─────────────────────────────────────
FROM runtime AS bundler

RUN apt-get update && apt-get install -y zip && rm -rf /var/lib/apt/lists/*

WORKDIR /bundle

# Copy compiled code and production deps from runtime
RUN cp -r /app/dist . && cp -r /app/node_modules .

# Copy static assets
COPY manifest.json ./
COPY Dockerfile ./
COPY icon.png ./

RUN zip -r /datagouv-mcp.mcpb . \
      --exclude "*.map" \
      --exclude "node_modules/.cache/*"

# ── Bundle stage — exports only the archive (no symlinks on Windows host) ────
# Usage: docker build --target bundle --output . .
FROM scratch AS bundle
COPY --from=bundler /datagouv-mcp.mcpb /datagouv-mcp.mcpb
