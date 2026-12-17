FROM node:20-slim

# Prisma 引擎需要 openssl
RUN apt-get update && apt-get install -y openssl && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm install

COPY prisma ./prisma
RUN npx prisma generate

COPY . .

EXPOSE 3000

# 启动时先应用迁移，再启动服务
CMD ["sh", "-c", "npx prisma migrate deploy && node src/index.js"]
