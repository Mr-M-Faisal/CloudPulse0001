FROM node:24-bookworm-slim AS tooling
WORKDIR /app
RUN npm install --global bun@1.4.5
COPY package.json bun.lock bunfig.toml ./
COPY .github/patches/ ./.github/patches/

FROM tooling AS build
RUN bun install --frozen-lockfile
COPY . .
RUN bun run build

FROM tooling AS production-deps
RUN bun install --frozen-lockfile --production

FROM node:24-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000
COPY --from=build --chown=node:node /app/frontend/.output ./.output
COPY --from=production-deps --chown=node:node /app/node_modules ./node_modules
COPY --chown=node:node backend ./backend
COPY --chown=node:node package.json ./
USER node
EXPOSE 3000
CMD ["node", ".output/server/index.mjs"]
