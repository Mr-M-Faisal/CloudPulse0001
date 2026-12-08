FROM node:24-bookworm-slim AS tooling
WORKDIR /app
RUN npm install --global bun@1.4.5
COPY frontend/package.json frontend/bun.lock frontend/bunfig.toml ./frontend/
COPY frontend/tooling/patches/ ./frontend/tooling/patches/
COPY backend/package.json backend/bun.lock backend/bunfig.toml ./backend/

FROM tooling AS build
RUN bun install --cwd frontend --frozen-lockfile && bun install --cwd backend --frozen-lockfile
COPY . .
RUN bun run --cwd frontend build

FROM tooling AS production-deps
RUN bun install --cwd backend --frozen-lockfile --production

FROM node:24-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000
COPY --from=build --chown=node:node /app/frontend/.output ./.output
COPY --from=production-deps --chown=node:node /app/backend/node_modules ./backend/node_modules
COPY --chown=node:node backend ./backend
USER node
EXPOSE 3000
CMD ["node", ".output/server/index.mjs"]
