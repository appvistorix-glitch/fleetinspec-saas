# Backend Dockerfile
FROM node:20-alpine

# Instala dependências do sistema
RUN apk add --no-cache openssl

# Define diretório de trabalho
WORKDIR /app

# Copia arquivos de dependências
COPY package*.json ./
COPY prisma ./prisma/

# Instala dependências
RUN npm ci

# Gera o cliente Prisma
RUN npx prisma generate

# Copia o restante do código
COPY . .

# Compila o TypeScript
RUN npm run build

# Expõe a porta
EXPOSE 3001

# Comando de inicialização
CMD ["sh", "-c", "npx prisma migrate deploy && npx prisma db seed && npm start"]
