# Development
FROM node:20-alpine AS development

WORKDIR /app

COPY package*.json ./
COPY tsconfig.json ./

RUN npm ci

COPY . .

RUN npm run build

# Production
FROM node:20-alpine AS production

WORKDIR /app

ENV NODE_ENV=production

COPY package*.json ./
RUN npm ci --only=production

COPY --from=development /app/dist ./dist
COPY --from=development /app/src/database/schema ./src/database/schema

EXPOSE 3000

CMD ["npm", "start"]
