FROM node:22-alpine AS base
WORKDIR /app

FROM base AS dev
# The avatars volume copies this owner, so the non-root user can write in it
RUN mkdir -p /data/avatars && chown node:node /data/avatars
COPY package.json package-lock.json ./
# owner of /app so 'nest start --watch' can write dist/ as non-root user
RUN npm ci && chown node:node /app

USER node
EXPOSE 3001
CMD ["npm", "run", "start:dev"]

FROM base AS build
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:22-alpine AS prod
ENV NODE_ENV=production
WORKDIR /app
RUN mkdir -p /data/avatars && chown node:node /data/avatars
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --omit=optional && npm cache clean --force
COPY --from=build /app/dist ./dist
USER node
EXPOSE 3001
CMD ["node", "dist/main"]
