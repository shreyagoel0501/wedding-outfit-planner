FROM node:24-alpine

WORKDIR /app

# The DATABASE_URL below is NOT a real secret — it is a dummy placeholder that only
# satisfies prisma.config.ts during `prisma generate` (postinstall), which needs the
# env var to exist but never connects to a database. The real URL is injected by
# docker-compose.yml at runtime.
ARG DATABASE_URL="postgresql://placeholder:placeholder@localhost:5432/placeholder"
ENV DATABASE_URL=$DATABASE_URL

COPY package.json package-lock.json prisma.config.ts ./
COPY prisma ./prisma

RUN npm ci

COPY . .

RUN npm run build

EXPOSE 3000

CMD ["sh", "-c", "npx prisma migrate deploy && npm start"]
