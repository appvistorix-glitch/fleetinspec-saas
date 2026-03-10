# Frontend Dockerfile
# Build stage
FROM node:20-alpine AS builder

# Define diretório de trabalho
WORKDIR /app

# Copia arquivos de dependências
COPY package*.json ./

# Instala dependências
RUN npm ci

# Copia o restante do código
COPY . .

# Compila a aplicação
RUN npm run build

# Production stage
FROM nginx:alpine

# Copia os arquivos de build
COPY --from=builder /app/dist /usr/share/nginx/html

# Copia configuração do nginx
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Expõe a porta
EXPOSE 80

# Comando de inicialização
CMD ["nginx", "-g", "daemon off;"]
