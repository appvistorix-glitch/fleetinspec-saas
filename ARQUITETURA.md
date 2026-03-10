# FleetInspec - Sistema de Vistoria Digital Veicular
## Documentação de Arquitetura

---

## 1. NOME DO PRODUTO

**FleetInspec** - Plataforma Inteligente de Vistoria e Gestão de Frotas

**Slogan:** "Controle total da sua frota, da entrada à saída"

---

## 2. VISÃO GERAL DO SISTEMA

FleetInspec é uma plataforma SaaS multi-tenant completa para gestão de vistorias veiculares, projetada para empresas que precisam controlar saída, retorno, uso, danos, avarias, documentos e responsabilidade sobre veículos.

### Diferenciais Competitivos:
- **Multi-tenant nativo:** Isolamento completo de dados por empresa
- **Checklists dinâmicos:** Construtor visual de formulários personalizados
- **Comparação inteligente:** Detecção automática de divergências entre vistorias
- **Evidência jurídica:** PDFs profissionais com assinaturas digitais e QR Code
- **Mobile-first:** Interface otimizada para uso em campo
- **Geolocalização:** Rastreamento de localização em cada vistoria

---

## 3. ARQUITETURA TÉCNICA

### 3.1 Stack Tecnológico

| Camada | Tecnologia | Justificativa |
|--------|------------|---------------|
| **Frontend** | React 18 + TypeScript + Vite | Performance, tipagem forte, HMR rápido |
| **UI/UX** | Tailwind CSS + shadcn/ui | Design system consistente, componentes acessíveis |
| **Backend** | Node.js + Express + TypeScript | Escalabilidade, ecossistema maduro |
| **ORM** | Prisma | Type-safe, migrations automáticas, excelente DX |
| **Banco de Dados** | PostgreSQL 15 | ACID compliance, JSON support, full-text search |
| **Autenticação** | JWT + Refresh Tokens | Stateless, escalável, seguro |
| **Uploads** | Multer + Sharp | Compressão de imagens, thumbnails |
| **PDF** | Puppeteer + HTML Templates | Layouts profissionais, alta qualidade |
| **Cache** | Redis (futuro) | Performance em dados frequentes |
| **Fila** | Bull/BullMQ (futuro) | Processamento assíncrono de relatórios |

### 3.2 Estrutura de Pastas

```
fleetinspec-saas/
├── backend/                          # API Node.js + Express
│   ├── src/
│   │   ├── config/                   # Configurações (DB, JWT, etc)
│   │   ├── controllers/              # Controllers REST
│   │   ├── middlewares/              # Auth, validation, error handling
│   │   ├── routes/                   # Definição de rotas
│   │   ├── services/                 # Lógica de negócio
│   │   ├── repositories/             # Acesso a dados (opcional)
│   │   ├── utils/                    # Helpers e utilitários
│   │   ├── types/                    # Tipos TypeScript
│   │   ├── templates/                # Templates de PDF
│   │   └── index.ts                  # Entry point
│   ├── prisma/
│   │   ├── schema.prisma             # Modelagem do banco
│   │   ├── migrations/               # Migrations geradas
│   │   └── seed.ts                   # Dados iniciais
│   ├── uploads/                      # Arquivos armazenados
│   ├── tests/                        # Testes
│   ├── package.json
│   └── tsconfig.json
│
├── frontend/                         # Aplicação React
│   ├── src/
│   │   ├── components/               # Componentes reutilizáveis
│   │   │   ├── ui/                   # Componentes base (shadcn)
│   │   │   └── common/               # Componentes customizados
│   │   ├── pages/                    # Páginas da aplicação
│   │   ├── hooks/                    # Custom React hooks
│   │   ├── contexts/                 # Context API
│   │   ├── services/                 # Chamadas à API
│   │   ├── types/                    # Tipos TypeScript
│   │   ├── utils/                    # Utilitários
│   │   ├── styles/                   # Estilos globais
│   │   └── App.tsx                   # Entry point
│   ├── public/                       # Assets estáticos
│   ├── package.json
│   └── tsconfig.json
│
├── docs/                             # Documentação
│   ├── API.md                        # Documentação da API
│   ├── MANUAL.md                     # Manual do usuário
│   └── DEPLOY.md                     # Guia de deploy
│
└── docker-compose.yml                # Orquestração local
```

### 3.3 Diagrama de Arquitetura

```
┌─────────────────────────────────────────────────────────────────────────┐
│                              CLIENTE                                     │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐                   │
│  │   Desktop    │  │   Tablet     │  │   Mobile     │                   │
│  │   (React)    │  │   (React)    │  │   (React)    │                   │
│  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘                   │
└─────────┼─────────────────┼─────────────────┼───────────────────────────┘
          │                 │                 │
          └─────────────────┼─────────────────┘
                            │ HTTPS
┌───────────────────────────▼─────────────────────────────────────────────┐
│                           NGINX / Load Balancer                          │
└───────────────────────────┬─────────────────────────────────────────────┘
                            │
┌───────────────────────────▼─────────────────────────────────────────────┐
│                         BACKEND (Node.js + Express)                      │
│  ┌─────────────┐ ┌─────────────┐ ┌─────────────┐ ┌─────────────┐        │
│  │   Auth      │ │   Tenancy   │ │   Business  │ │    Files    │        │
│  │   Module    │ │   Middleware│ │   Services  │ │   Service   │        │
│  └─────────────┘ └─────────────┘ └─────────────┘ └─────────────┘        │
│  ┌─────────────┐ ┌─────────────┐ ┌─────────────┐ ┌─────────────┐        │
│  │  Companies  │ │   Vehicles  │ │ Inspections │ │   Reports   │        │
│  │   Service   │ │   Service   │ │   Service   │ │   Service   │        │
│  └─────────────┘ └─────────────┘ └─────────────┘ └─────────────┘        │
└───────────────────────────┬─────────────────────────────────────────────┘
                            │
        ┌───────────────────┼───────────────────┐
        │                   │                   │
┌───────▼───────┐  ┌────────▼────────┐  ┌──────▼──────┐
│  PostgreSQL   │  │   File Storage  │  │    Redis    │
│   (Dados)     │  │  (Local/S3)     │  │   (Cache)   │
└───────────────┘  └─────────────────┘  └─────────────┘
```

---

## 4. MODELAGEM DE DADOS (Visão Geral)

### 4.1 Entidades Principais

```
┌─────────────────────────────────────────────────────────────────────────┐
│                         MULTI-TENANCY                                   │
├─────────────────────────────────────────────────────────────────────────┤
│  Tenant (Empresa)                                                        │
│  ├── Plano (Subscription)                                               │
│  ├── Configurações                                                       │
│  ├── Usuários (Users)                                                    │
│  ├── Filiais (Branches)                                                  │
│  ├── Veículos (Vehicles)                                                 │
│  ├── Checklists (ChecklistTemplates)                                     │
│  ├── Vistorias (Inspections)                                             │
│  ├── Avarias (Damages)                                                   │
│  ├── Documentos (Documents)                                              │
│  └── Logs de Auditoria (AuditLogs)                                       │
└─────────────────────────────────────────────────────────────────────────┘
```

### 4.2 Relacionamentos

- **Tenant** 1:N **Users** (usuários da empresa)
- **Tenant** 1:N **Branches** (filiais/unidades)
- **Tenant** 1:N **Vehicles** (veículos)
- **Tenant** 1:N **ChecklistTemplates** (modelos de checklist)
- **Tenant** 1:N **Inspections** (vistorias realizadas)
- **Branch** 1:N **Vehicles** (veículos por filial)
- **Branch** 1:N **Users** (usuários por filial)
- **Vehicle** 1:N **Inspections** (histórico de vistorias)
- **Vehicle** 1:N **Damages** (avarias do veículo)
- **Vehicle** 1:N **Documents** (documentos do veículo)
- **ChecklistTemplate** 1:N **Inspections** (vistorias usando o modelo)
- **Inspection** 1:N **InspectionResponses** (respostas do checklist)
- **Inspection** 1:N **InspectionPhotos** (fotos da vistoria)
- **Inspection** 1:N **InspectionVideos** (vídeos da vistoria)
- **Inspection** 1:N **Signatures** (assinaturas capturadas)
- **Inspection** 1:N **Damages** (avarias identificadas)
- **User** 1:N **Inspections** (vistorias realizadas pelo usuário)

---

## 5. SEGURANÇA E MULTI-TENANCY

### 5.1 Isolamento de Dados

```typescript
// Middleware de Tenancy
const tenancyMiddleware = async (req: Request, res: Response, next: NextFunction) => {
  const user = req.user; // Decodificado do JWT
  
  // Adiciona tenant_id em todas as queries
  req.tenantId = user.tenantId;
  req.userRole = user.role;
  
  // Super Admin pode acessar qualquer tenant via header
  if (user.role === 'SUPER_ADMIN' && req.headers['x-tenant-id']) {
    req.tenantId = req.headers['x-tenant-id'] as string;
  }
  
  next();
};

// Exemplo de query com filtro automático
const getVehicles = async (req: Request) => {
  return prisma.vehicle.findMany({
    where: { tenantId: req.tenantId }
  });
};
```

### 5.2 Hierarquia de Permissões

```
SUPER_ADMIN
├── Acesso a todos os tenants
├── Gerenciamento de planos
├── Métricas globais
└── Logs de auditoria

ADMIN (por tenant)
├── Todos os recursos da empresa
├── Gerenciamento de usuários
├── Configurações da empresa
└── Todos os relatórios

FLEET_MANAGER
├── Veículos (CRUD)
├── Vistorias (revisar/aprovar)
├── Avarias (gerenciar)
├── Relatórios gerenciais
└── Documentos (gerenciar)

INSPECTOR
├── Realizar vistorias
├── Tirar fotos/vídeos
├── Preencher checklists
└── Assinar digitalmente

DRIVER
├── Receber veículo
├── Devolver veículo
├── Assinar ciência
└── Checklist simplificado

AUDITOR (read-only)
├── Visualizar relatórios
├── Histórico de veículos
└── Documentos
```

---

## 6. FLUXOS PRINCIPAIS

### 6.1 Fluxo de Vistoria

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│   Iniciar   │────▶│  Selecionar │────▶│   Preencher │────▶│   Anexar    │
│   Vistoria  │     │   Veículo   │     │   Checklist │     │    Fotos    │
└─────────────┘     └─────────────┘     └─────────────┘     └──────┬──────┘
                                                                   │
┌─────────────┐     ┌─────────────┐     ┌─────────────┐           │
│   Gerar     │◀────│   Assinar   │◀────│   Revisar   │◀──────────┘
│    PDF      │     │  Digital    │     │             │
└─────────────┘     └─────────────┘     └─────────────┘
```

### 6.2 Fluxo de Comparação

```
Vistoria Atual ──┐
                 ├──▶ Comparador ──▶ Divergências ──▶ Relatório
Vistoria Base ───┘                    │
                                      ├── Danos novos
                                      ├── Danos resolvidos
                                      ├── KM diferente
                                      └── Itens alterados
```

---

## 7. PLANO DE IMPLEMENTAÇÃO

### Fase 1: Fundação (Semana 1-2)
- [x] Setup do projeto e arquitetura
- [x] Modelagem do banco de dados (Prisma)
- [x] Configuração de autenticação JWT
- [x] Middleware de multi-tenancy
- [x] Estrutura base do backend

### Fase 2: Core Backend (Semana 3-4)
- [x] CRUD de Empresas (Super Admin)
- [x] CRUD de Filiais
- [x] CRUD de Usuários com permissões
- [x] CRUD de Veículos completo
- [x] Sistema de checklists dinâmicos
- [x] Upload de arquivos com compressão

### Fase 3: Vistorias (Semana 5-6)
- [x] Módulo de vistorias digitais
- [x] Captura de fotos e vídeos
- [x] Assinatura digital
- [x] Geolocalização
- [x] Gestão de avarias
- [x] Comparação entre vistorias

### Fase 4: Relatórios e PDF (Semana 7)
- [x] Geração de PDFs profissionais
- [x] Templates de relatórios
- [x] QR Code de validação
- [x] Exportação Excel/CSV

### Fase 5: Frontend (Semana 8-10)
- [x] Setup React + TypeScript + Tailwind
- [x] Sistema de autenticação
- [x] Layout com sidebar e navegação
- [x] Dashboard com KPIs
- [x] Telas de cadastro
- [x] Interface de vistoria mobile-friendly
- [x] Visualizador de relatórios

### Fase 6: Demo e Documentação (Semana 11)
- [x] Dados seed para demonstração
- [x] Documentação técnica
- [x] Manual do usuário
- [x] Testes e ajustes

---

## 8. DECISÕES TÉCNICAS IMPORTANTES

### 8.1 Por que PostgreSQL?
- Suporte nativo a JSON para checklists flexíveis
- Full-text search para buscas em vistorias
- ACID compliance para integridade de dados
- Excelente performance com grandes volumes
- Extensões para geolocalização (PostGIS)

### 8.2 Por que Prisma?
- Type-safe queries eliminam erros em runtime
- Migrations automáticas e versionadas
- Excelente DX com autocomplete
- Suporte a relacionamentos complexos
- Cliente gerado automaticamente

### 8.3 Por que React + Vite?
- Build extremamente rápido (HMR instantâneo)
- Bundle otimizado para produção
- Ecossistema maduro de componentes
- TypeScript first-class citizen
- Fácil integração com PWA no futuro

### 8.4 Estratégia de Uploads
- **Desenvolvimento:** Armazenamento local estruturado
- **Produção:** AWS S3 ou similar
- **Compressão:** Sharp para imagens, FFmpeg para vídeos (futuro)
- **Organização:** `/uploads/{tenantId}/{vehicleId}/{inspectionId}/`

---

## 9. ESCALABILIDADE FUTURA

### Curto Prazo
- [ ] Cache Redis para sessões e dados frequentes
- [ ] Fila Bull para processamento de PDFs
- [ ] WebSockets para notificações em tempo real

### Médio Prazo
- [ ] App mobile nativo (React Native)
- [ ] Integração com OCR para documentos
- [ ] Machine Learning para detecção de danos

### Longo Prazo
- [ ] Microserviços para módulos específicos
- [ ] Multi-region deployment
- [ ] API pública para integrações

---

## 10. MÉTRICAS DE SUCESSO

### Técnicas
- Cobertura de testes > 80%
- Tempo de resposta API < 200ms (p95)
- Uptime > 99.9%
- Bundle frontend < 500KB (gzipped)

### Negócio
- Onboarding de nova empresa < 10 minutos
- Tempo de vistoria reduzido em 70%
- Disputas de responsabilidade reduzidas em 90%
- Satisfação do usuário (NPS) > 50

---

**Documento Version:** 1.0  
**Last Updated:** 2024  
**Author:** FleetInspec Architecture Team
