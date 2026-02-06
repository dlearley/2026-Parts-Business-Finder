FROM node:20-alpine

WORKDIR /app

COPY apps/api/package*.json ./apps/api/
RUN cd apps/api && npm install

COPY apps/api ./apps/api
COPY .env.example .env

EXPOSE 3000

CMD ["sh", "-c", "cd apps/api && npm run start"]
