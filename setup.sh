#!/bin/bash

# FleetInspec - Script de Setup
# Este script configura o ambiente de desenvolvimento completo

set -e

echo "🚀 FleetInspec - Setup Inicial"
echo "================================"

# Cores
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Verifica dependências
check_dependency() {
    if ! command -v $1 &> /dev/null; then
        echo -e "${RED}❌ $1 não encontrado. Por favor, instale $1.${NC}"
        exit 1
    fi
    echo -e "${GREEN}✅ $1 encontrado${NC}"
}

echo ""
echo "📋 Verificando dependências..."
check_dependency "node"
check_dependency "npm"
check_dependency "psql"

# Verifica versão do Node.js
NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 18 ]; then
    echo -e "${RED}❌ Node.js 18+ é necessário. Versão atual: $(node -v)${NC}"
    exit 1
fi

echo ""
echo "📦 Configurando Backend..."
cd backend

# Instala dependências
echo "Instalando dependências do backend..."
npm install

# Configura variáveis de ambiente
if [ ! -f .env ]; then
    echo "Criando arquivo .env..."
    cp .env.example .env 2>/dev/null || echo "Arquivo .env.example não encontrado"
fi

# Executa migrations
echo "Executando migrations..."
npx prisma generate

# Pergunta se deseja criar o banco de dados
echo ""
read -p "Deseja criar o banco de dados e executar as migrations? (s/n) " -n 1 -r
echo
if [[ $REPLY =~ ^[Ss]$ ]]; then
    read -p "Digite a URL do banco de dados (pressione Enter para usar padrão): " db_url
    if [ ! -z "$db_url" ]; then
        export DATABASE_URL="$db_url"
    fi
    npx prisma migrate dev --name init
    
    # Seed
    echo ""
    read -p "Deseja popular o banco com dados de demonstração? (s/n) " -n 1 -r
    echo
    if [[ $REPLY =~ ^[Ss]$ ]]; then
        npx prisma db seed
    fi
fi

cd ..

echo ""
echo "📦 Configurando Frontend..."
cd frontend

# Instala dependências
echo "Instalando dependências do frontend..."
npm install

# Configura variáveis de ambiente
if [ ! -f .env ]; then
    echo "Criando arquivo .env..."
    echo "VITE_API_URL=http://localhost:3001/api" > .env
fi

cd ..

echo ""
echo "================================"
echo -e "${GREEN}✅ Setup concluído com sucesso!${NC}"
echo ""
echo "🚀 Para iniciar o projeto:"
echo ""
echo "1. Inicie o backend:"
echo "   cd backend && npm run dev"
echo ""
echo "2. Em outro terminal, inicie o frontend:"
echo "   cd frontend && npm run dev"
echo ""
echo "3. Acesse a aplicação:"
echo "   Frontend: http://localhost:5173"
echo "   Backend:  http://localhost:3001"
echo ""
echo "📧 Credenciais de demo:"
echo "   Super Admin: superadmin@fleetinspec.com / Admin@123"
echo "   Admin: admin@fleetdemo.com / Admin@123"
echo ""
echo "================================"
