// Tipos principais da aplicação

export interface Utilizador {
  id: string;
  nome: string;
  email?: string;
  is_admin: boolean;
  webauthn_enabled: boolean;
  created_at: string;
}

export interface Fornecedor {
  id: string;
  nome: string;
  nif?: string;
  morada?: string;
  telefone?: string;
  email?: string;
  nib_iban?: string;
  created_at: string;
}

export interface Fatura {
  id: string;
  numero_fatura: string;
  fornecedor_id: string;
  fornecedor_nome?: string;
  valor: number;
  data_emissao: string;
  data_vencimento?: string;
  pago: boolean;
  forma_pagamento?: string;
  data_pagamento?: string;
  funcionario_id?: string;
  funcionario_nome?: string;
  assinatura_digital?: string;
  certificado_assinatura?: string;
  created_at: string;
}

export interface NotaCredito {
  id: string;
  numero_nota: string;
  fornecedor_id: string;
  fornecedor_nome?: string;
  fatura_id?: string;
  valor: number;
  valor_utilizado?: number;
  data: string;
  utilizada: boolean;
  created_at: string;
}

export interface NotaCreditoUtilizacao {
  id: string;
  nota_credito_id: string;
  fatura_id: string;
  valor_utilizado: number;
  data_utilizacao: string;
}

export interface Funcionario {
  id: string;
  nome: string;
  email?: string;
  telefone?: string;
  cargo?: string;
  ativo: boolean;
  created_at: string;
}

export interface AuditoriaLog {
  id: string;
  utilizador_id?: string;
  utilizador_nome?: string;
  acao: string;
  detalhes?: any;
  ip_address?: string;
  user_agent?: string;
  created_at: string;
}

export interface Certificado {
  nome: string;
  subject: string;
  issuer: string;
  validoDe: string;
  validoAte: string;
  arquivo: string;
}

export interface DatabaseConfig {
  host: string;
  port: number;
  database: string;
  user: string;
  password: string;
}

export interface AppConfig {
  backup_pasta?: string;
  primeira_execucao: boolean;
}

export interface AppState {
  utilizadorAtual: Utilizador | null;
  dbConnected: boolean;
  isLoading: boolean;
  error: string | null;
}

export interface BackupStatus {
  ultimoBackup: string | null;
  proximoBackup: string | null;
  backupPendente: boolean;
  pastaBackup?: string;
}

// Tipos de Licença
export type TipoLicenca = 'teste' | 'basico' | 'intermedio' | 'pro';

export interface Licenca {
  codigo: string;
  tipo: TipoLicenca;
  dataAtivacao: string;
  dataExpiracao: string;
  ativa: boolean;
  diasValidade: number;
}

export interface LicencaInfo {
  tipo: TipoLicenca;
  nome: string;
  dias: number;
  modulosPermitidos: string[];
}

export const LICENCAS_CONFIG: Record<TipoLicenca, LicencaInfo> = {
  teste: {
    tipo: 'teste',
    nome: 'Teste (1 mês)',
    dias: 30,
    modulosPermitidos: ['faturas', 'pagamentos'],
  },
  basico: {
    tipo: 'basico',
    nome: 'Básico (3 meses)',
    dias: 90,
    modulosPermitidos: ['faturas', 'pagamentos', 'notas-credito'],
  },
  intermedio: {
    tipo: 'intermedio',
    nome: 'Intermédio (6 meses)',
    dias: 180,
    modulosPermitidos: ['faturas', 'pagamentos', 'notas-credito', 'fornecedores'],
  },
  pro: {
    tipo: 'pro',
    nome: 'PRO (1 ano)',
    dias: 365,
    modulosPermitidos: ['faturas', 'pagamentos', 'notas-credito', 'fornecedores', 'relatorios', 'banco-horas'],
  },
};

export interface LicencaStatus {
  temLicenca: boolean;
  valida: boolean;
  estado: 'ativa' | 'prestes_expirar' | 'expirada' | 'sem_licenca';
  tipo?: TipoLicenca;
  nome?: string;
  diasRestantes: number;
  dataExpiracao?: string;
  modulos: string[];
}
