# FleetInspec - Sistema de Vistoria Digital Veicular

<p align="center">
  <img src="https://via.placeholder.com/200x200?text=FleetInspec" alt="FleetInspec Logo" width="200"/>
</p>

<p align="center">
  <strong>Plataforma completa de gestão de vistorias e controle de frotas</strong>
</p>

<p align="center">
  <a href="#recursos">Recursos</a> •
  <a href="#tecnologias">Tecnologias</a> •
  <a href="#instalação">Instalação</a> •
  <a href="#uso">Uso</a> •
  <a href="#documentação">Documentação</a>
</p>

---

## 📋 Índice

- [Sobre](#sobre)
- [Recursos](#recursos)
- [Tecnologias](#tecnologias)
- [Arquitetura](#arquitetura)
- [Instalação](#instalação)
- [Configuração](#configuração)
- [Uso](#uso)
- [API](#api)
- [Perfis de Usuário](#perfis-de-usuário)
- [Módulos](#módulos)
- [Screenshots](#screenshots)
- [Roadmap](#roadmap)
- [Contribuição](#contribuição)
- [Licença](#licença)

---

## 🎯 Sobre

**FleetInspec** é uma plataforma SaaS multi-tenant completa para gestão de vistorias veiculares, projetada para empresas que precisam controlar saída, retorno, uso, danos, avarias, documentos e responsabilidade sobre veículos.

### Público-alvo:
- 🚗 Locadoras de veículos
- 🚛 Empresas com frota própria
- 🏢 Empresas que disponibilizam veículos para funcionários
- 🔧 Terceirizadas de manutenção de frota
- 📦 Operações logísticas
- 🏛️ Empresas que precisam de evidência jurídica

---

## ✨ Recursos

### Core
- ✅ **Multi-tenant**: Isolamento completo de dados por empresa
- ✅ **Autenticação JWT**: Segurança com tokens de acesso e refresh
- ✅ **Autorização RBAC**: Perfis e permissões granulares
- ✅ **API REST**: Documentada e versionada
- ✅ **Dashboard**: KPIs e métricas em tempo real

### Vistorias
- ✅ **Checklists dinâmicos**: Construtor visual de formulários
- ✅ **Múltiplos tipos**: Entrega, devolução, transferência, manutenção, etc
- ✅ **Fotos e vídeos**: Anexos com geolocalização
- ✅ **Assinatura digital**: Captura de assinatura do vistoriador e condutor
- ✅ **Geolocalização**: Rastreamento de localização da vistoria
- ✅ **Comparação inteligente**: Detecção automática de divergências

### Gestão
- ✅ **Cadastro de veículos**: Dados completos com histórico
- ✅ **Controle de avarias**: Status, custos, reparos
- ✅ **Documentos**: CRLV, seguro, contratos com alertas de vencimento
- ✅ **Filiais/unidades**: Gestão multi-unidade
- ✅ **Usuários e equipes**: Perfis diferenciados

### Relatórios
- ✅ **PDF profissional**: Layout corporativo com QR Code
- ✅ **Exportação**: Excel/CSV
- ✅ **Histórico completo**: Timeline do veículo
- ✅ **Evidência jurídica**: Validação e autenticidade

---

## 🛠 Tecnologias

### Backend
| Tecnologia | Versão | Descrição |
|------------|--------|-----------|
| Node.js | 18+ | Runtime JavaScript |
| Express | 4.18+ | Framework web |
| TypeScript | 5.3+ | Tipagem estática |
| Prisma | 5.7+ | ORM |
| PostgreSQL | 15+ | Banco de dados |
| JWT | 9.0+ | Autenticação |
| bcryptjs | 2.4+ | Hash de senhas |

### Frontend
| Tecnologia | Versão | Descrição |
|------------|--------|-----------|
| React | 18+ | Biblioteca UI |
| TypeScript | 5.3+ | Tipagem estática |
| Vite | 5.3+ | Build tool |
| Tailwind CSS | 3.4+ | Framework CSS |
| shadcn/ui | - | Componentes UI |
| React Router | 6.24+ | Roteamento |
| Axios | 1.7+ | HTTP client |

---

## 🏗 Arquitetura

```
fleetinspec-saas/
├── backend/                 # API Node.js + Express
│   ├── src/
│   │   ├── config/         # Configurações
│   │   ├── controllers/    # Controllers REST
│   │   ├── middlewares/    # Middlewares
│   │   ├── routes/         # Rotas
│   │   ├── services/       # Lógica de negócio
│   │   ├── utils/          # Utilitários
│   │   └── types/          # Tipos TypeScript
│   ├── prisma/
│   │   ├── schema.prisma   # Modelagem do banco
│   │   └── seed.ts         # Dados iniciais
│   └── package.json
│
├── frontend/                # Aplicação React
│   ├── src/
│   │   ├── components/     # Componentes
│   │   ├── pages/          # Páginas
│   │   ├── hooks/          # Custom hooks
│   │   ├── services/       # Serviços API
│   │   ├── types/          # Tipos TypeScript
│   │   └── App.tsx         # Entry point
│   └── package.json
│
└── docs/                    # Documentação
```

---

## 🚀 Instalação

### Pré-requisitos
- Node.js 18+
- PostgreSQL 15+
- npm ou yarn

### 1. Clone o repositório

```bash
git clone https://github.com/seu-usuario/fleetinspec-saas.git
cd fleetinspec-saas
```

### 2. Configure o Backend

```bash
cd backend

# Instale as dependências
npm install

# Configure as variáveis de ambiente
cp .env.example .env
# Edite o arquivo .env com suas configurações

# Execute as migrations
npx prisma migrate dev

# Popule o banco com dados iniciais
npx prisma db seed

# Inicie o servidor
npm run dev
```

### 3. Configure o Frontend

```bash
cd ../frontend

# Instale as dependências
npm install

# Configure as variáveis de ambiente
echo "VITE_API_URL=http://localhost:3001/api" > .env

# Inicie o servidor de desenvolvimento
npm run dev
```

### 4. Acesse a aplicação

- Frontend: http://localhost:5173
- Backend API: http://localhost:3001/api
- Documentação API: http://localhost:3001/api/health

---

## ⚙️ Configuração

### Variáveis de Ambiente - Backend

```env
# Database
DATABASE_URL="postgresql://user:password@localhost:5432/fleetinspec"

# JWT
JWT_SECRET="your-super-secret-key"
JWT_REFRESH_SECRET="your-refresh-secret-key"

# Server
PORT=3001
NODE_ENV="development"

# Uploads
UPLOAD_DIR="./uploads"
MAX_FILE_SIZE="10485760"
```

### Variáveis de Ambiente - Frontend

```env
VITE_API_URL="http://localhost:3001/api"
```

---

## 📖 Uso

### Credenciais de Demo

| Perfil | Email | Senha |
|--------|-------|-------|
| Super Admin | superadmin@fleetinspec.com | Admin@123 |
| Admin | admin@fleetdemo.com | Admin@123 |
| Gestor | gestor@fleetdemo.com | User@123 |
| Vistoriador | vistoriador@fleetdemo.com | User@123 |
| Motorista | motorista@fleetdemo.com | User@123 |

### Fluxo Básico

1. **Login**: Acesse com suas credenciais
2. **Dashboard**: Visualize métricas e atividades recentes
3. **Veículos**: Cadastre e gerencie sua frota
4. **Vistorias**: Realize vistorias com checklist digital
5. **Avarias**: Registre e acompanhe reparos
6. **Relatórios**: Gere PDFs profissionais

---

## 🔌 API

### Endpoints Principais

| Método | Endpoint | Descrição |
|--------|----------|-----------|
| POST | /api/auth/login | Autenticação |
| GET | /api/auth/me | Dados do usuário |
| GET | /api/dashboard | Dashboard data |
| GET | /api/vehicles | Listar veículos |
| POST | /api/vehicles | Criar veículo |
| GET | /api/inspections | Listar vistorias |
| POST | /api/inspections | Criar vistoria |
| GET | /api/damages | Listar avarias |
| GET | /api/checklists | Listar checklists |

### Autenticação

Todas as rotas protegidas requerem o header:

```
Authorization: Bearer <access_token>
```

---

## 👥 Perfis de Usuário

| Perfil | Permissões |
|--------|------------|
| **SUPER_ADMIN** | Acesso total, gerencia todas as empresas |
| **ADMIN** | Gerencia sua empresa, usuários, configurações |
| **FLEET_MANAGER** | Gerencia veículos, vistorias, avarias |
| **INSPECTOR** | Realiza vistorias, registra avarias |
| **DRIVER** | Recebe e devolve veículos |
| **AUDITOR** | Acesso somente leitura a relatórios |

---

## 📦 Módulos

### 1. Dashboard
- KPIs em tempo real
- Gráficos e estatísticas
- Atividades recentes
- Alertas e notificações

### 2. Veículos
- Cadastro completo
- Histórico de vistorias
- Controle de documentos
- Status operacional

### 3. Vistorias
- Checklists dinâmicos
- Fotos e vídeos
- Assinatura digital
- Comparação entre vistorias

### 4. Avarias
- Registro de danos
- Controle de reparos
- Custos estimados/reais
- Responsabilização

### 5. Checklists
- Construtor visual
- Tipos de resposta
- Regras condicionais
- Fotos obrigatórias

### 6. Relatórios
- PDF profissional
- QR Code de validação
- Exportação Excel/CSV
- Evidência jurídica

---

## 📸 Screenshots

<p align="center">
  <em>Em breve</em>
</p>

---

## 🗺 Roadmap

### Curto Prazo
- [ ] Cache Redis
- [ ] Fila de processamento
- [ ] Notificações em tempo real
- [ ] App mobile PWA

### Médio Prazo
- [ ] App nativo (React Native)
- [ ] OCR para documentos
- [ ] Integração com rastreadores
- [ ] API pública

### Longo Prazo
- [ ] Machine Learning para detecção de danos
- [ ] Microserviços
- [ ] Multi-region
- [ ] Marketplace de integrações

---

## 🤝 Contribuição

1. Fork o projeto
2. Crie sua feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit suas mudanças (`git commit -m 'Add some AmazingFeature'`)
4. Push para a branch (`git push origin feature/AmazingFeature`)
5. Abra um Pull Request

---

## 📄 Licença

Este projeto está licenciado sob a licença MIT - veja o arquivo [LICENSE](LICENSE) para detalhes.

---

## 👨‍💻 Autor

**FleetInspec Team**

- Website: [fleetinspec.com](https://fleetinspec.com)
- Email: contato@fleetinspec.com

---

<p align="center">
  <strong>Desenvolvido com ❤️ para simplificar a gestão de frotas</strong>
</p>
