// =====================================================
// TIPOS DE AUTENTICAÇÃO
// =====================================================

export interface User {
  id: string;
  nome: string;
  email: string;
  telefone?: string;
  cpf?: string;
  fotoUrl?: string;
  perfil: 'SUPER_ADMIN' | 'ADMIN' | 'FLEET_MANAGER' | 'INSPECTOR' | 'DRIVER' | 'AUDITOR';
  status: 'ATIVO' | 'INATIVO' | 'BLOQUEADO' | 'PENDENTE';
  ultimoAcesso?: string;
  tenantId?: string;
  branchId?: string;
  tenant?: Tenant;
  branch?: Branch;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface LoginCredentials {
  email: string;
  senha: string;
}

export interface AuthResponse {
  user: User;
  tokens: AuthTokens;
}

// =====================================================
// TIPOS DE EMPRESA (TENANT)
// =====================================================

export interface Tenant {
  id: string;
  razaoSocial: string;
  nomeFantasia: string;
  cnpj: string;
  email: string;
  telefone?: string;
  logoUrl?: string;
  plano: 'TRIAL' | 'BASICO' | 'PROFISSIONAL' | 'EMPRESARIAL';
  status: 'ATIVO' | 'SUSPENSO' | 'CANCELADO' | 'PENDENTE';
  limiteUsuarios: number;
  limiteVeiculos: number;
  limiteArmazenamentoGb: number;
  armazenamentoUsadoMb: number;
  cidade?: string;
  estado?: string;
  _count?: {
    users: number;
    vehicles: number;
    inspections: number;
  };
}

// =====================================================
// TIPOS DE FILIAL
// =====================================================

export interface Branch {
  id: string;
  nome: string;
  codigo?: string;
  cep?: string;
  logradouro?: string;
  numero?: string;
  complemento?: string;
  bairro?: string;
  cidade?: string;
  estado?: string;
  telefone?: string;
  email?: string;
  gestor?: User;
  observacoes?: string;
  _count?: {
    users: number;
    vehicles: number;
  };
}

// =====================================================
// TIPOS DE VEÍCULO
// =====================================================

export interface Vehicle {
  id: string;
  placa: string;
  renavam?: string;
  chassi?: string;
  numeroPatrimonio?: string;
  marca: string;
  modelo: string;
  versao?: string;
  anoFabricacao: number;
  anoModelo: number;
  cor: string;
  combustivel: 'GASOLINA' | 'ETANOL' | 'FLEX' | 'DIESEL' | 'GNV' | 'ELETRICO' | 'HIBRIDO';
  categoria: 'PASSEIO' | 'SUV' | 'CAMINHONETE' | 'CAMINHAO' | 'MOTO' | 'VAN' | 'ONIBUS' | 'TRATOR' | 'IMPLEMENTO' | 'OUTROS';
  tipo: 'LEVE' | 'MEDIO' | 'PESADO' | 'MOTO';
  quilometragemAtual: number;
  hodometro?: number;
  statusOperacional: 'DISPONIVEL' | 'EM_USO' | 'EM_MANUTENCAO' | 'BLOQUEADO' | 'SINISTRADO' | 'RESERVADO' | 'INATIVO';
  statusDisponibilidade: 'ATIVO' | 'INATIVO';
  branch?: Branch;
  branchId?: string;
  dataAquisicao?: string;
  valorAquisicao?: number;
  vencimentoLicenciamento?: string;
  vencimentoSeguro?: string;
  vencimentoVistoriaObrigatoria?: string;
  fotoFrontalUrl?: string;
  fotoTraseiraUrl?: string;
  fotoLateralEsquerdaUrl?: string;
  fotoLateralDireitaUrl?: string;
  observacoes?: string;
  _count?: {
    inspections: number;
    damages: number;
    documents: number;
  };
}

// =====================================================
// TIPOS DE CHECKLIST
// =====================================================

export interface ChecklistItem {
  id: string;
  pergunta: string;
  descricao?: string;
  ordem: number;
  tipoResposta: 'SIM_NAO' | 'CONFORME_NAO_CONFORME' | 'TEXTO_CURTO' | 'TEXTO_LONGO' | 'NUMERO' | 'DATA' | 'HORA' | 'FOTO' | 'MULTIPLAS_FOTOS' | 'VIDEO' | 'SELECAO_UNICA' | 'MULTIPLA_ESCOLHA' | 'ASSINATURA' | 'GEOLOCALIZACAO' | 'HODOMETRO' | 'UPLOAD_DOCUMENTO';
  obrigatorio: boolean;
  peso: number;
  opcoes?: Array<{ valor: string; label: string }>;
  fotoObrigatoria: boolean;
  maxFotos: number;
  observacaoObrigatoria: boolean;
  observacaoCondicional: boolean;
}

export interface ChecklistSection {
  id: string;
  nome: string;
  descricao?: string;
  ordem: number;
  obrigatoria: boolean;
  items: ChecklistItem[];
}

export interface ChecklistTemplate {
  id: string;
  nome: string;
  descricao?: string;
  tipoVistoria: string;
  tipoVeiculo: string[];
  ativo: boolean;
  padrao: boolean;
  versao: number;
  sections: ChecklistSection[];
  _count?: {
    inspections: number;
  };
}

// =====================================================
// TIPOS DE VISTORIA
// =====================================================

export interface InspectionResponse {
  id: string;
  itemId: string;
  item?: ChecklistItem;
  resposta: string;
  respostaTexto?: string;
  observacoes?: string;
  fotos?: string[];
  conforme?: boolean;
}

export interface InspectionPhoto {
  id: string;
  categoria: string;
  url: string;
  thumbnailUrl?: string;
  descricao?: string;
}

export interface InspectionSignature {
  id: string;
  tipo: 'VISTORIADOR' | 'CONDUTOR' | 'RESPONSAVEL' | 'TESTEMUNHA';
  assinadoPorNome: string;
  url: string;
  dataAssinatura: string;
}

export interface Inspection {
  id: string;
  protocolo: string;
  tipo: 'ENTREGA' | 'DEVOLUCAO' | 'ENTRADA' | 'SAIDA' | 'TRANSFERENCIA' | 'PRE_USO_DIARIO' | 'CHECKLIST_ROTINA' | 'POS_SINISTRO' | 'MANUTENCAO' | 'AUDITORIA_INTERNA' | 'EXTRAORDINARIA' | 'ENCERRAMENTO_CONTRATO';
  status: 'RASCUNHO' | 'EM_ANDAMENTO' | 'AGUARDANDO_APROVACAO' | 'APROVADA' | 'REPROVADA' | 'CANCELADA' | 'CONCLUIDA';
  vehicle?: Vehicle;
  vehicleId: string;
  template?: ChecklistTemplate;
  templateId: string;
  vistoriador?: User;
  vistoriadorId: string;
  condutor?: User;
  condutorNomeExterno?: string;
  condutorCpfExterno?: string;
  kmInicial?: number;
  kmFinal?: number;
  nivelCombustivel?: 'VAZIO' | 'UM_QUARTO' | 'METADE' | 'TRES_QUARTOS' | 'CHEIO';
  latitude?: number;
  longitude?: number;
  endereco?: string;
  dataInicio: string;
  dataFim?: string;
  score?: number;
  resultado?: 'APROVADO' | 'REPROVADO' | 'APROVADO_COM_RESSALVAS' | 'PENDENTE';
  observacoesGerais?: string;
  responses?: InspectionResponse[];
  photos?: InspectionPhoto[];
  signatures?: InspectionSignature[];
  damages?: Damage[];
  pdfUrl?: string;
  _count?: {
    damages: number;
    photos: number;
  };
}

// =====================================================
// TIPOS DE AVARIA
// =====================================================

export interface DamagePhoto {
  id: string;
  url: string;
  thumbnailUrl?: string;
  descricao?: string;
}

export interface Damage {
  id: string;
  codigo: string;
  tipo: 'ARRANHAO' | 'AMASSADO' | 'QUEBRADO' | 'FALTANDO' | 'RASGADO' | 'MANCHA' | 'FURO' | 'TRINCA' | 'CORROSAO' | 'DESGASTE' | 'OUTROS';
  localizacao: string;
  lado?: 'ESQUERDO' | 'DIREITO' | 'CENTRO';
  descricao: string;
  severidade: 'LEVE' | 'MODERADO' | 'GRAVE' | 'CRITICO';
  status: 'NOVA' | 'EM_ANALISE' | 'APROVADA' | 'EM_REPARO' | 'FINALIZADA' | 'RECUSADA';
  vehicle?: Vehicle;
  inspection?: Inspection;
  identificadoPor?: User;
  dataIdentificacao: string;
  responsavelTipo?: 'CONDUTOR' | 'EMPRESA' | 'TERCEIRO' | 'SEGURADORA' | 'NAO_IDENTIFICADO';
  responsavelNome?: string;
  custoEstimado?: number;
  custoReal?: number;
  oficinaNome?: string;
  oficinaContato?: string;
  dataReparo?: string;
  observacoes?: string;
  photos?: DamagePhoto[];
  _count?: {
    photos: number;
  };
}

// =====================================================
// TIPOS DE DOCUMENTO
// =====================================================

export interface Document {
  id: string;
  tipo: 'CRLV' | 'SEGURO' | 'CONTRATO' | 'TERMO_RESPONSABILIDADE' | 'LAUDO' | 'NOTA_FISCAL' | 'COMPROVANTE' | 'CERTIFICADO' | 'OUTROS';
  titulo: string;
  numero?: string;
  descricao?: string;
  url: string;
  nomeArquivo: string;
  tamanhoBytes: number;
  mimeType: string;
  dataEmissao?: string;
  dataValidade?: string;
  status: 'ATIVO' | 'VENCIDO' | 'CANCELADO' | 'PENDENTE';
  vehicle?: Vehicle;
  observacoes?: string;
}

// =====================================================
// TIPOS DE DASHBOARD
// =====================================================

export interface DashboardKPIs {
  veiculos: {
    total: number;
    disponiveis: number;
    emUso: number;
    emManutencao: number;
    bloqueados: number;
  };
  vistorias: {
    total: number;
    hoje: number;
    mesAtual: number;
    pendentes: number;
  };
  avarias: {
    novas: number;
    emReparo: number;
    total: number;
  };
  documentos: {
    vencidos: number;
    vencendo30Dias: number;
  };
  usuarios: {
    total: number;
  };
}

export interface DashboardData {
  kpis: DashboardKPIs;
  vistoriasRecentes: Inspection[];
  avariasRecentes: Damage[];
  veiculosTopOcorrencias: Array<Vehicle & { totalAvarias: number; totalVistorias: number }>;
  vistoriadoresRanking: Array<{ id: string; nome: string; fotoUrl?: string; totalVistorias: number }>;
}

// =====================================================
// TIPOS DE API
// =====================================================

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  message?: string;
  error?: {
    code: string;
    message: string;
    details?: Record<string, string[]>;
  };
  meta?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext?: boolean;
    hasPrev?: boolean;
  };
}

export interface PaginationParams {
  page?: number;
  limit?: number;
  search?: string;
}

// =====================================================
// TIPOS DE NOTIFICAÇÃO
// =====================================================

export interface Notification {
  id: string;
  tipo: string;
  titulo: string;
  mensagem: string;
  lida: boolean;
  dataLeitura?: string;
  entidadeTipo?: string;
  entidadeId?: string;
  link?: string;
  dataCriacao: string;
}
