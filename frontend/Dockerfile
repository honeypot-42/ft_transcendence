# --- Base stage ---
FROM node:24-alpine AS base
WORKDIR /app

# --- Development stage ---
FROM base AS dev
COPY package*.json ./
RUN npm ci
COPY . .
EXPOSE 3000
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0", "--port", "3000"]

# --- Build stage ---
FROM dev AS build
RUN npm run build

# --- Production / Evaluation stage ---
FROM node:24-alpine AS prod
WORKDIR /app
RUN npm install -g serve@14.2.4 && npm cache clean --force
COPY --from=build --chown=node:node /app/dist ./dist
USER node
EXPOSE 3000
CMD ["serve", "-s", "dist", "-l", "3000"]