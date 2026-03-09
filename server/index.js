/**
 * Meu Super Pro - Backend Server
 * Express + PostgreSQL + WebAuthn + Certificados Digitais
 */

const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const { Pool } = require('pg');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const forge = require('node-forge');

// WebAuthn
const {
  generateRegistrationOptions,
  verifyRegistrationResponse,
  generateAuthenticationOptions,
  verifyAuthenticationResponse,
} = require('@simplewebauthn/server');

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.static(path.join(__dirname, '../dist')));

// ==================== CONFIGURAÇÃO ====================
const CONFIG_DIR = path.join(__dirname, '../config');
const BACKUP_DIR_DEFAULT = path.join(__dirname, '../backups');
const CERTIFICADOS_DIR = path.join(__dirname, '../certificados');

if (!fs.existsSync(CONFIG_DIR)) fs.mkdirSync(CONFIG_DIR, { recursive: true });
if (!fs.existsSync(CERTIFICADOS_DIR)) fs.mkdirSync(CERTIFICADOS_DIR, { recursive: true });

// ==================== SISTEMA DE LICENÇAS ====================
const LICENCAS_CONFIG = {
  teste: { nome: 'Teste', dias: 30, modulos: ['faturas', 'pagamentos'] },
  basico: { nome: 'Básico', dias: 90, modulos: ['faturas', 'pagamentos', 'notas-credito'] },
  intermedio: { nome: 'Intermédio', dias: 180, modulos: ['faturas', 'pagamentos', 'notas-credito', 'fornecedores'] },
  pro: { nome: 'PRO', dias: 365, modulos: ['faturas', 'pagamentos', 'notas-credito', 'fornecedores', 'relatorios', 'banco-horas'] },
};

const licencaPath = path.join(CONFIG_DIR, 'licenca.json');
let licencaAtual = null;

// Carregar licença existente
function carregarLicenca() {
  if (fs.existsSync(licencaPath)) {
    try {
      licencaAtual = JSON.parse(fs.readFileSync(licencaPath, 'utf8'));
      console.log('✅ Licença carregada:', licencaAtual.tipo);
    } catch (e) {
      console.error('❌ Erro ao carregar licença:', e.message);
      licencaAtual = null;
    }
  }
}

// Guardar licença
function guardarLicenca(licenca) {
  fs.writeFileSync(licencaPath, JSON.stringify(licenca, null, 2));
  licencaAtual = licenca;
}

// Gerar código de licença aleatório (formato: MSP-XXXXX-XXXXX-XXXXX)
function gerarCodigoLicenca() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const segmento = () => Array.from({ length: 5 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
  return `MSP-${segmento()}-${segmento()}-${segmento()}`;
}

// Criar nova licença
function criarLicenca(tipo) {
  const config = LICENCAS_CONFIG[tipo];
  if (!config) return null;
  
  const agora = new Date();
  const expiracao = new Date(agora.getTime() + config.dias * 24 * 60 * 60 * 1000);
  
  return {
    codigo: gerarCodigoLicenca(),
    tipo: tipo,
    nome: config.nome,
    dataAtivacao: agora.toISOString(),
    dataExpiracao: expiracao.toISOString(),
    ativa: true,
    diasValidade: config.dias,
    modulos: config.modulos,
  };
}

// Validar licença
function validarLicenca(licenca) {
  if (!licenca || !licenca.ativa) return { valida: false, motivo: 'inativa' };
  
  const agora = new Date();
  const expiracao = new Date(licenca.dataExpiracao);
  
  if (agora > expiracao) {
    return { valida: false, motivo: 'expirada', dataExpiracao: licenca.dataExpiracao };
  }
  
  const diasRestantes = Math.ceil((expiracao.getTime() - agora.getTime()) / (1000 * 60 * 60 * 24));
  const diasAviso = 7;
  
  return {
    valida: true,
    diasRestantes,
    prestesAExpirar: diasRestantes <= diasAviso,
    tipo: licenca.tipo,
    nome: licenca.nome,
    modulos: licenca.modulos || LICENCAS_CONFIG[licenca.tipo]?.modulos || [],
  };
}

// Verificar se módulo é permitido
function moduloPermitido(modulo, licenca) {
  if (!licenca) return false;
  const modulos = licenca.modulos || LICENCAS_CONFIG[licenca.tipo]?.modulos || [];
  return modulos.includes(modulo);
}

// Obter estado da licença para o frontend
function getLicencaStatus() {
  if (!licencaAtual) {
    return { temLicenca: false, valida: false, estado: 'sem_licenca' };
  }
  
  const validacao = validarLicenca(licencaAtual);
  
  return {
    temLicenca: true,
    valida: validacao.valida,
    estado: validacao.valida 
      ? (validacao.prestesAExpirar ? 'prestes_expirar' : 'ativa')
      : 'expirada',
    tipo: licencaAtual.tipo,
    nome: licencaAtual.nome,
    diasRestantes: validacao.diasRestantes || 0,
    dataExpiracao: licencaAtual.dataExpiracao,
    modulos: validacao.modulos,
  };
}

// Carregar licença ao iniciar
carregarLicenca();

// Configuração da app
const appConfigPath = path.join(CONFIG_DIR, 'app-config.json');
let appConfig = {
  backup_pasta: BACKUP_DIR_DEFAULT,
  primeira_execucao: true,
};

if (fs.existsSync(appConfigPath)) {
  try {
    appConfig = { ...appConfig, ...JSON.parse(fs.readFileSync(appConfigPath, 'utf8')) };
  } catch (e) {}
}

function salvarAppConfig() {
  fs.writeFileSync(appConfigPath, JSON.stringify(appConfig, null, 2));
}

// Configuração do PostgreSQL
let dbConfig = {
  host: 'localhost',
  port: 5432,
  database: 'meusuperpro',
  user: 'postgres',
  password: 'postgres',
};

const configPath = path.join(CONFIG_DIR, 'database.json');
if (fs.existsSync(configPath)) {
  try {
    const customConfig = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    dbConfig = { ...dbConfig, ...customConfig };
    console.log('✅ Configuração do PostgreSQL carregada');
  } catch (e) {
    console.warn('⚠️ Erro ao carregar configuração:', e.message);
  }
}

let pool = null;
let dbConnected = false;

function initPool() {
  if (pool) return pool;
  
  pool = new Pool({
    host: dbConfig.host,
    port: dbConfig.port,
    database: dbConfig.database,
    user: dbConfig.user,
    password: dbConfig.password,
    max: 20,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000,
  });

  pool.on('error', (err) => {
    console.error('❌ Erro no pool PostgreSQL:', err);
    dbConnected = false;
  });

  return pool;
}

async function testConnection() {
  try {
    const client = await initPool().connect();
    const result = await client.query('SELECT NOW()');
    client.release();
    dbConnected = true;
    return true;
  } catch (err) {
    dbConnected = false;
    return false;
  }
}

// ==================== BACKUP ====================
const BACKUP_DIR = appConfig.backup_pasta || BACKUP_DIR_DEFAULT;
if (!fs.existsSync(BACKUP_DIR)) {
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
}

let backupStatus = {
  ultimoBackup: null,
  proximoBackup: null,
  backupPendente: false,
  pastaBackup: BACKUP_DIR,
};

const backupStatusPath = path.join(CONFIG_DIR, 'backup-status.json');
if (fs.existsSync(backupStatusPath)) {
  try {
    backupStatus = { ...backupStatus, ...JSON.parse(fs.readFileSync(backupStatusPath, 'utf8')) };
  } catch (e) {}
}

function salvarBackupStatus() {
  fs.writeFileSync(backupStatusPath, JSON.stringify(backupStatus, null, 2));
}

function verificarBackupNecessario() {
  if (!backupStatus.ultimoBackup) return true;
  const ultimo = new Date(backupStatus.ultimoBackup);
  const agora = new Date();
  const diffDias = Math.floor((agora.getTime() - ultimo.getTime()) / (1000 * 60 * 60 * 24));
  return diffDias >= 3;
}

async function realizarBackupAutomatico() {
  if (!dbConnected) return { sucesso: false, erro: 'Base de dados não conectada' };
  
  const pastaBackup = backupStatus.pastaBackup || BACKUP_DIR;
  if (!fs.existsSync(pastaBackup)) {
    fs.mkdirSync(pastaBackup, { recursive: true });
  }
  
  try {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const nomeFicheiro = `backup-auto-${timestamp}.json`;
    const caminho = path.join(pastaBackup, nomeFicheiro);
    
    const [utilizadores, fornecedores, faturas, notasCredito, funcionarios] = await Promise.all([
      pool.query('SELECT * FROM utilizadores'),
      pool.query('SELECT * FROM fornecedores'),
      pool.query('SELECT * FROM faturas'),
      pool.query('SELECT * FROM notas_credito'),
      pool.query('SELECT * FROM funcionarios'),
    ]);
    
    const backup = {
      versao: '3.0',
      data: new Date().toISOString(),
      tipo: 'automatico',
      dados: {
        utilizadores: utilizadores.rows,
        fornecedores: fornecedores.rows,
        faturas: faturas.rows,
        notasCredito: notasCredito.rows,
        funcionarios: funcionarios.rows,
      },
    };
    
    fs.writeFileSync(caminho, JSON.stringify(backup, null, 2));
    
    backupStatus.ultimoBackup = new Date().toISOString();
    backupStatus.proximoBackup = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString();
    backupStatus.backupPendente = false;
    salvarBackupStatus();
    
    console.log('✅ Backup automático realizado:', nomeFicheiro);
    return { sucesso: true, ficheiro: nomeFicheiro };
  } catch (err) {
    console.error('❌ Erro no backup automático:', err);
    return { sucesso: false, erro: err.message };
  }
}

// Verificar backup a cada hora
setInterval(async () => {
  if (verificarBackupNecessario()) {
    backupStatus.backupPendente = true;
    salvarBackupStatus();
  }
}, 60 * 60 * 1000);

// ==================== WEBAUTHN CONFIG ====================
const rpName = 'Meu Super Pro';
const rpID = 'localhost';
const origin = `http://localhost:${PORT}`;

const webauthnCredentials = new Map();
const webauthnChallenges = new Map();

// ==================== CERTIFICADOS DIGITAIS ====================
function gerarCertificadoTeste() {
  const keys = forge.pki.rsa.generateKeyPair(2048);
  const cert = forge.pki.createCertificate();
  
  cert.publicKey = keys.publicKey;
  cert.serialNumber = '01';
  cert.validity.notBefore = new Date();
  cert.validity.notAfter = new Date();
  cert.validity.notAfter.setFullYear(cert.validity.notBefore.getFullYear() + 1);
  
  const attrs = [
    { name: 'commonName', value: 'Meu Super Pro' },
    { name: 'countryName', value: 'PT' },
    { name: 'stateOrProvinceName', value: 'Lisboa' },
    { name: 'localityName', value: 'Lisboa' },
    { name: 'organizationName', value: 'Meu Super Pro Lda' },
    { name: 'organizationalUnitName', value: 'Gestao de Faturas' },
  ];
  
  cert.setSubject(attrs);
  cert.setIssuer(attrs);
  cert.sign(keys.privateKey);
  
  const certPem = forge.pki.certificateToPem(cert);
  const keyPem = forge.pki.privateKeyToPem(keys.privateKey);
  
  fs.writeFileSync(path.join(CERTIFICADOS_DIR, 'teste_cert.pem'), certPem);
  fs.writeFileSync(path.join(CERTIFICADOS_DIR, 'teste_key.pem'), keyPem);
  
  return { cert: certPem, key: keyPem };
}

function assinarFatura(dadosFatura, certificadoPath, chavePath) {
  try {
    const certPem = fs.readFileSync(certificadoPath, 'utf8');
    const keyPem = fs.readFileSync(chavePath, 'utf8');
    
    const cert = forge.pki.certificateFromPem(certPem);
    const privateKey = forge.pki.privateKeyFromPem(keyPem);
    
    const dadosString = JSON.stringify(dadosFatura);
    const md = forge.md.sha256.create();
    md.update(dadosString, 'utf8');
    
    const assinatura = privateKey.sign(md);
    const assinaturaBase64 = forge.util.encode64(assinatura);
    
    return {
      sucesso: true,
      assinatura: assinaturaBase64,
      certificado: certPem,
      dataAssinatura: new Date().toISOString(),
      algoritmo: 'SHA256withRSA',
    };
  } catch (err) {
    return { sucesso: false, erro: err.message };
  }
}

// ==================== ROTAS API ====================

// Health check
app.get('/api/health', async (req, res) => {
  const dbStatus = await testConnection();
  res.json({
    status: dbStatus ? 'ok' : 'error',
    database: dbStatus ? 'connected' : 'disconnected',
    backup: backupStatus,
    primeiraExecucao: appConfig.primeira_execucao,
    licenca: getLicencaStatus(),
    timestamp: new Date().toISOString(),
  });
});

// ==================== CONFIGURAÇÃO APP ====================

app.get('/api/config/app', (req, res) => {
  res.json({
    primeira_execucao: appConfig.primeira_execucao,
    backup_pasta: backupStatus.pastaBackup,
  });
});

app.post('/api/config/primeira-execucao', async (req, res) => {
  const { host, port, database, user, password, adminNome, adminPassword } = req.body;
  
  // Testar conexão
  const testPool = new Pool({
    host, port: parseInt(port), database: 'postgres', user, password,
    connectionTimeoutMillis: 5000,
  });
  
  try {
    const client = await testPool.connect();
    
    // Criar base de dados se não existir
    const dbCheck = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [database]);
    if (dbCheck.rows.length === 0) {
      await client.query(`CREATE DATABASE "${database}"`);
    }
    await client.end();
    
    // Guardar configuração
    dbConfig = { host, port: parseInt(port), database, user, password };
    fs.writeFileSync(configPath, JSON.stringify(dbConfig, null, 2));
    
    // Reiniciar pool
    if (pool) { await pool.end(); pool = null; }
    await testConnection();
    
    // Criar tabelas
    await inicializarTabelas();
    
    // Criar admin
    const adminHash = await bcrypt.hash(adminPassword, 10);
    await pool.query(
      'INSERT INTO utilizadores (id, nome, is_admin, password_hash) VALUES ($1, $2, TRUE, $3) ON CONFLICT (id) DO UPDATE SET password_hash = $3',
      ['00000000-0000-0000-0000-000000000000', adminNome, adminHash]
    );
    
    // Marcar primeira execução como concluída
    appConfig.primeira_execucao = false;
    salvarAppConfig();
    
    res.json({ sucesso: true, mensagem: 'Configuração inicial concluída' });
  } catch (err) {
    await testPool.end();
    res.status(400).json({ erro: err.message });
  }
});

async function inicializarTabelas() {
  await pool.query('CREATE EXTENSION IF NOT EXISTS "uuid-ossp"');
  
  await pool.query(`
    CREATE TABLE IF NOT EXISTS utilizadores (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      nome VARCHAR(100) NOT NULL,
      email VARCHAR(100) UNIQUE,
      password_hash VARCHAR(255),
      is_admin BOOLEAN DEFAULT FALSE,
      webauthn_enabled BOOLEAN DEFAULT FALSE,
      webauthn_credential_id BYTEA,
      webauthn_public_key BYTEA,
      created_at TIMESTAMP DEFAULT NOW(),
      updated_at TIMESTAMP DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS fornecedores (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      nome VARCHAR(200) NOT NULL,
      nif VARCHAR(20),
      morada TEXT,
      telefone VARCHAR(20),
      email VARCHAR(100),
      nib_iban VARCHAR(50),
      created_at TIMESTAMP DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS faturas (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      numero_fatura VARCHAR(50) NOT NULL,
      fornecedor_id UUID REFERENCES fornecedores(id) ON DELETE CASCADE,
      valor DECIMAL(12,2) NOT NULL,
      data_emissao DATE DEFAULT CURRENT_DATE,
      data_vencimento DATE,
      pago BOOLEAN DEFAULT FALSE,
      forma_pagamento VARCHAR(50),
      data_pagamento DATE,
      funcionario_id UUID REFERENCES utilizadores(id),
      assinatura_digital TEXT,
      certificado_assinatura TEXT,
      created_at TIMESTAMP DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS notas_credito (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      numero_nota VARCHAR(50) NOT NULL,
      fornecedor_id UUID REFERENCES fornecedores(id) ON DELETE CASCADE,
      fatura_id UUID REFERENCES faturas(id) ON DELETE SET NULL,
      valor DECIMAL(12,2) NOT NULL,
      valor_utilizado DECIMAL(12,2) DEFAULT 0,
      data DATE DEFAULT CURRENT_DATE,
      utilizada BOOLEAN DEFAULT FALSE,
      created_at TIMESTAMP DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS notas_credito_utilizacao (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      nota_credito_id UUID REFERENCES notas_credito(id) ON DELETE CASCADE,
      fatura_id UUID REFERENCES faturas(id) ON DELETE CASCADE,
      valor_utilizado DECIMAL(12,2) NOT NULL,
      data_utilizacao TIMESTAMP DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS funcionarios (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      nome VARCHAR(200) NOT NULL,
      email VARCHAR(100),
      telefone VARCHAR(20),
      cargo VARCHAR(100),
      ativo BOOLEAN DEFAULT TRUE,
      created_at TIMESTAMP DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS banco_horas (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      funcionario_id UUID REFERENCES funcionarios(id) ON DELETE CASCADE,
      funcionario_nome VARCHAR(200) NOT NULL,
      data DATE DEFAULT CURRENT_DATE,
      tipo VARCHAR(20) NOT NULL CHECK (tipo IN ('entrada', 'saida')),
      horas INTEGER NOT NULL CHECK (horas >= 0 AND horas <= 23),
      minutos INTEGER NOT NULL CHECK (minutos >= 0 AND minutos <= 59),
      total_minutos INTEGER NOT NULL,
      observacao TEXT,
      saldo_minutos INTEGER DEFAULT 0,
      created_at TIMESTAMP DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_banco_horas_funcionario ON banco_horas(funcionario_id);
    CREATE INDEX IF NOT EXISTS idx_banco_horas_data ON banco_horas(data);

    CREATE TABLE IF NOT EXISTS auditoria (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      utilizador_id UUID REFERENCES utilizadores(id),
      acao VARCHAR(100) NOT NULL,
      detalhes JSONB,
      ip_address INET,
      user_agent TEXT,
      created_at TIMESTAMP DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_faturas_fornecedor ON faturas(fornecedor_id);
    CREATE INDEX IF NOT EXISTS idx_faturas_numero ON faturas(numero_fatura);
    CREATE INDEX IF NOT EXISTS idx_faturas_data ON faturas(data_emissao);
    CREATE INDEX IF NOT EXISTS idx_notas_credito_fornecedor ON notas_credito(fornecedor_id);
    CREATE INDEX IF NOT EXISTS idx_notas_credito_numero ON notas_credito(numero_nota);
    CREATE INDEX IF NOT EXISTS idx_auditoria_utilizador ON auditoria(utilizador_id);
    CREATE INDEX IF NOT EXISTS idx_auditoria_data ON auditoria(created_at);
  `);
}

app.post('/api/db/init', async (req, res) => {
  if (!dbConnected) return res.status(503).json({ erro: 'Base de dados não conectada' });
  try {
    await inicializarTabelas();
    res.json({ sucesso: true, mensagem: 'Tabelas inicializadas' });
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
});

// ==================== BACKUP ENDPOINTS ====================

app.get('/api/backup/status', (req, res) => {
  res.json({
    ...backupStatus,
    necessario: verificarBackupNecessario(),
  });
});

app.post('/api/backup/pasta', (req, res) => {
  const { pasta } = req.body;
  if (!pasta) return res.status(400).json({ erro: 'Pasta é obrigatória' });
  
  try {
    if (!fs.existsSync(pasta)) {
      fs.mkdirSync(pasta, { recursive: true });
    }
    
    backupStatus.pastaBackup = pasta;
    appConfig.backup_pasta = pasta;
    salvarBackupStatus();
    salvarAppConfig();
    
    res.json({ sucesso: true, pasta });
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
});

app.post('/api/backup/realizar', async (req, res) => {
  const resultado = await realizarBackupAutomatico();
  res.json(resultado);
});

app.get('/api/backup/listar', (req, res) => {
  try {
    const pasta = backupStatus.pastaBackup || BACKUP_DIR;
    if (!fs.existsSync(pasta)) return res.json([]);
    
    const ficheiros = fs.readdirSync(pasta)
      .filter(f => f.endsWith('.json'))
      .map(f => {
        const stats = fs.statSync(path.join(pasta, f));
        return {
          nome: f,
          data: stats.mtime,
          tamanho: stats.size,
        };
      })
      .sort((a, b) => new Date(b.data).getTime() - new Date(a.data).getTime());
    
    res.json(ficheiros);
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
});

app.get('/api/backup/export', async (req, res) => {
  if (!dbConnected) return res.status(503).json({ erro: 'Base de dados não conectada' });
  
  try {
    const [utilizadores, fornecedores, faturas, notasCredito, funcionarios] = await Promise.all([
      pool.query('SELECT * FROM utilizadores'),
      pool.query('SELECT * FROM fornecedores'),
      pool.query('SELECT * FROM faturas'),
      pool.query('SELECT * FROM notas_credito'),
      pool.query('SELECT * FROM funcionarios'),
    ]);
    
    const backup = {
      versao: '3.0',
      data: new Date().toISOString(),
      tipo: 'manual',
      dados: {
        utilizadores: utilizadores.rows,
        fornecedores: fornecedores.rows,
        faturas: faturas.rows,
        notasCredito: notasCredito.rows,
        funcionarios: funcionarios.rows,
      },
    };
    
    res.json(backup);
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
});

app.post('/api/backup/import', async (req, res) => {
  if (!dbConnected) return res.status(503).json({ erro: 'Base de dados não conectada' });
  
  const { dados } = req.body;
  
  try {
    await pool.query('BEGIN');
    
    await pool.query('DELETE FROM notas_credito_utilizacao');
    await pool.query('DELETE FROM notas_credito');
    await pool.query('DELETE FROM faturas');
    await pool.query('DELETE FROM fornecedores');
    await pool.query('DELETE FROM funcionarios');
    await pool.query('DELETE FROM auditoria');
    await pool.query('DELETE FROM utilizadores WHERE id != $1', ['00000000-0000-0000-0000-000000000000']);
    
    for (const u of dados.utilizadores) {
      if (u.id !== '00000000-0000-0000-0000-000000000000') {
        await pool.query(
          'INSERT INTO utilizadores (id, nome, email, password_hash, is_admin, created_at) VALUES ($1, $2, $3, $4, $5, $6)',
          [u.id, u.nome, u.email, u.password_hash, u.is_admin, u.created_at]
        );
      }
    }
    
    for (const f of dados.fornecedores) {
      await pool.query(
        'INSERT INTO fornecedores (id, nome, nif, morada, telefone, email, nib_iban, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)',
        [f.id, f.nome, f.nif, f.morada, f.telefone, f.email, f.nib_iban, f.created_at]
      );
    }
    
    for (const f of dados.faturas) {
      await pool.query(
        'INSERT INTO faturas (id, numero_fatura, fornecedor_id, valor, data_emissao, data_vencimento, pago, forma_pagamento, data_pagamento, funcionario_id, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)',
        [f.id, f.numero_fatura, f.fornecedor_id, f.valor, f.data_emissao, f.data_vencimento, f.pago, f.forma_pagamento, f.data_pagamento, f.funcionario_id, f.created_at]
      );
    }
    
    for (const nc of dados.notasCredito) {
      await pool.query(
        'INSERT INTO notas_credito (id, numero_nota, fornecedor_id, fatura_id, valor, valor_utilizado, data, utilizada, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)',
        [nc.id, nc.numero_nota, nc.fornecedor_id, nc.fatura_id, nc.valor, nc.valor_utilizado || 0, nc.data, nc.utilizada, nc.created_at]
      );
    }
    
    if (dados.funcionarios) {
      for (const f of dados.funcionarios) {
        await pool.query(
          'INSERT INTO funcionarios (id, nome, email, telefone, cargo, ativo, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7)',
          [f.id, f.nome, f.email, f.telefone, f.cargo, f.ativo !== false, f.created_at]
        );
      }
    }
    
    await pool.query('COMMIT');
    
    res.json({ sucesso: true, mensagem: 'Backup restaurado com sucesso' });
  } catch (err) {
    await pool.query('ROLLBACK');
    res.status(500).json({ erro: err.message });
  }
});

// Importar backup HTML (de outro programa)
app.post('/api/backup/import-html', async (req, res) => {
  if (!dbConnected) return res.status(503).json({ erro: 'Base de dados não conectada' });
  
  const { htmlContent } = req.body;
  
  try {
    // Extrair dados do HTML - procurar por JSON embutido ou dados em tabelas
    const dadosExtraidos = {
      funcionarios: [],
      fornecedores: [],
      faturas: [],
      notasCredito: [],
    };
    
    // Tentar encontrar JSON embutido no HTML (formato do Meu Super: script id="dadosBackup")
    const jsonMatch = htmlContent.match(/<script id="dadosBackup" type="application\/json">(.*?)<\/script>/s);
    if (jsonMatch) {
      const dados = JSON.parse(jsonMatch[1]);
      
      // Mapear funcionários (formato do outro programa)
      if (dados.funcionarios) {
        dadosExtraidos.funcionarios = dados.funcionarios.map(f => ({
          id: f.id || uuidv4(),
          nome: f.nome,
          email: f.email || '',
          telefone: f.telefone || '',
          cargo: f.cargo || '',
          ativo: true,
        }));
      }
      
      // Mapear fornecedores
      if (dados.fornecedores) {
        dadosExtraidos.fornecedores = dados.fornecedores.map(f => ({
          id: f.id || uuidv4(),
          nome: f.nome,
          nif: f.nif || '',
          morada: f.morada || '',
          telefone: f.telefone || '',
          email: f.email || '',
          nib_iban: f.nib_iban || '',
        }));
      }
      
      // Mapear faturas (formato do outro programa: numeroFatura, fornecedorId, etc)
      if (dados.faturas) {
        dadosExtraidos.faturas = dados.faturas.map(f => ({
          id: f.id || uuidv4(),
          numero_fatura: f.numeroFatura || f.numero_fatura,
          fornecedor_id: f.fornecedorId || f.fornecedor_id,
          fornecedor_nome: f.fornecedorNome || f.fornecedor_nome,
          valor: parseFloat(f.valor) || 0,
          data_emissao: f.data ? f.data.split('T')[0] : (f.data_emissao || new Date().toISOString().split('T')[0]),
          data_vencimento: f.dataVencimento ? f.dataVencimento.split('T')[0] : f.data_vencimento,
          pago: f.pago || false,
          forma_pagamento: f.formaPagamento || f.forma_pagamento || '',
        }));
      }
      
      // Mapear notas de crédito
      if (dados.notasCredito) {
        dadosExtraidos.notasCredito = dados.notasCredito.map(nc => ({
          id: nc.id || uuidv4(),
          numero_nota: nc.numeroNota || nc.numero_nota,
          fornecedor_id: nc.fornecedorId || nc.fornecedor_id,
          fornecedor_nome: nc.fornecedorNome || nc.fornecedor_nome,
          valor: parseFloat(nc.valor) || 0,
          data: nc.data ? nc.data.split('T')[0] : new Date().toISOString().split('T')[0],
          utilizada: nc.utilizada || false,
        }));
      }
    }
    
    // Tentar formato alternativo (script id="dados-backup")
    if (dadosExtraidos.funcionarios.length === 0) {
      const jsonMatchAlt = htmlContent.match(/<script id="dados-backup" type="application\/json">(.*?)<\/script>/s);
      if (jsonMatchAlt) {
        const dados = JSON.parse(jsonMatchAlt[1]);
        dadosExtraidos.funcionarios = dados.funcionarios || [];
        dadosExtraidos.fornecedores = dados.fornecedores || [];
        dadosExtraidos.faturas = dados.faturas || [];
        dadosExtraidos.notasCredito = dados.notasCredito || [];
      }
    }
    
    // Procurar por tabelas de funcionários (fallback)
    if (dadosExtraidos.funcionarios.length === 0) {
      const tabelaFuncionarios = htmlContent.match(/<table[^>]*class="[^"]*funcionarios[^"]*"[^>]*>([\s\S]*?)<\/table>/i);
      if (tabelaFuncionarios) {
        const linhas = tabelaFuncionarios[1].match(/<tr[^>]*>([\s\S]*?)<\/tr>/gi) || [];
        for (let i = 1; i < linhas.length; i++) {
          const colunas = linhas[i].match(/<td[^>]*>([\s\S]*?)<\/td>/gi) || [];
          if (colunas.length >= 2) {
            dadosExtraidos.funcionarios.push({
              id: uuidv4(),
              nome: colunas[0].replace(/<[^>]+>/g, '').trim(),
              email: colunas[1] ? colunas[1].replace(/<[^>]+>/g, '').trim() : '',
              telefone: colunas[2] ? colunas[2].replace(/<[^>]+>/g, '').trim() : '',
              cargo: colunas[3] ? colunas[3].replace(/<[^>]+>/g, '').trim() : '',
              ativo: true,
            });
          }
        }
      }
    }
    
    // Procurar por tabelas de fornecedores (fallback)
    if (dadosExtraidos.fornecedores.length === 0) {
      const tabelaFornecedores = htmlContent.match(/<table[^>]*class="[^"]*fornecedores[^"]*"[^>]*>([\s\S]*?)<\/table>/i);
      if (tabelaFornecedores) {
        const linhas = tabelaFornecedores[1].match(/<tr[^>]*>([\s\S]*?)<\/tr>/gi) || [];
        for (let i = 1; i < linhas.length; i++) {
          const colunas = linhas[i].match(/<td[^>]*>([\s\S]*?)<\/td>/gi) || [];
          if (colunas.length >= 2) {
            dadosExtraidos.fornecedores.push({
              id: uuidv4(),
              nome: colunas[0].replace(/<[^>]+>/g, '').trim(),
              nif: colunas[1] ? colunas[1].replace(/<[^>]+>/g, '').trim() : '',
              morada: colunas[2] ? colunas[2].replace(/<[^>]+>/g, '').trim() : '',
              telefone: colunas[3] ? colunas[3].replace(/<[^>]+>/g, '').trim() : '',
              email: colunas[4] ? colunas[4].replace(/<[^>]+>/g, '').trim() : '',
              nib_iban: colunas[5] ? colunas[5].replace(/<[^>]+>/g, '').trim() : '',
            });
          }
        }
      }
    }
    
    res.json({ 
      sucesso: true, 
      mensagem: 'Dados extraídos do HTML',
      dados: dadosExtraidos,
    });
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
});

app.post('/api/backup/import-html-confirmar', async (req, res) => {
  if (!dbConnected) return res.status(503).json({ erro: 'Base de dados não conectada' });
  
  const { dados } = req.body;
  
  try {
    await pool.query('BEGIN');
    
    const resultados = {
      funcionarios: 0,
      fornecedores: 0,
      faturas: 0,
      notasCredito: 0,
    };
    
    // Importar fornecedores primeiro (necessários para faturas e notas)
    if (dados.fornecedores && dados.fornecedores.length > 0) {
      for (const f of dados.fornecedores) {
        const result = await pool.query(
          `INSERT INTO fornecedores (id, nome, nif, morada, telefone, email, nib_iban) 
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           ON CONFLICT (id) DO UPDATE SET 
           nome = EXCLUDED.nome, nif = EXCLUDED.nif, morada = EXCLUDED.morada, 
           telefone = EXCLUDED.telefone, email = EXCLUDED.email, nib_iban = EXCLUDED.nib_iban
           RETURNING id`,
          [f.id || uuidv4(), f.nome, f.nif, f.morada, f.telefone, f.email, f.nib_iban]
        );
        if (result.rows.length > 0) resultados.fornecedores++;
      }
    }
    
    // Importar funcionários
    if (dados.funcionarios && dados.funcionarios.length > 0) {
      for (const f of dados.funcionarios) {
        const result = await pool.query(
          `INSERT INTO funcionarios (id, nome, email, telefone, cargo, ativo) 
           VALUES ($1, $2, $3, $4, $5, $6)
           ON CONFLICT (id) DO UPDATE SET 
           nome = EXCLUDED.nome, email = EXCLUDED.email, telefone = EXCLUDED.telefone, cargo = EXCLUDED.cargo
           RETURNING id`,
          [f.id || uuidv4(), f.nome, f.email, f.telefone, f.cargo, f.ativo !== false]
        );
        if (result.rows.length > 0) resultados.funcionarios++;
      }
    }
    
    // Importar faturas - procurar fornecedor pelo nome
    if (dados.faturas && dados.faturas.length > 0) {
      for (const f of dados.faturas) {
        // Procurar fornecedor pelo nome
        const fornResult = await pool.query('SELECT id FROM fornecedores WHERE nome = $1', [f.fornecedor_nome]);
        const fornecedorId = fornResult.rows.length > 0 ? fornResult.rows[0].id : null;
        
        if (fornecedorId) {
          const result = await pool.query(
            `INSERT INTO faturas (id, numero_fatura, fornecedor_id, valor, data_emissao, data_vencimento, pago) 
             VALUES ($1, $2, $3, $4, $5, $6, $7)
             ON CONFLICT DO NOTHING
             RETURNING id`,
            [f.id || uuidv4(), f.numero_fatura, fornecedorId, f.valor, f.data_emissao || new Date(), f.data_vencimento, false]
          );
          if (result.rows.length > 0) resultados.faturas++;
        }
      }
    }
    
    // Importar notas de crédito - procurar fornecedor pelo nome
    if (dados.notasCredito && dados.notasCredito.length > 0) {
      for (const nc of dados.notasCredito) {
        // Procurar fornecedor pelo nome
        const fornResult = await pool.query('SELECT id FROM fornecedores WHERE nome = $1', [nc.fornecedor_nome]);
        const fornecedorId = fornResult.rows.length > 0 ? fornResult.rows[0].id : null;
        
        if (fornecedorId) {
          const result = await pool.query(
            `INSERT INTO notas_credito (id, numero_nota, fornecedor_id, valor, data, utilizada) 
             VALUES ($1, $2, $3, $4, $5, $6)
             ON CONFLICT DO NOTHING
             RETURNING id`,
            [nc.id || uuidv4(), nc.numero_nota, fornecedorId, nc.valor, nc.data || new Date(), false]
          );
          if (result.rows.length > 0) resultados.notasCredito++;
        }
      }
    }
    
    await pool.query('COMMIT');
    
    res.json({ 
      sucesso: true, 
      mensagem: `Importação concluída! Fornecedores: ${resultados.fornecedores}, Funcionários: ${resultados.funcionarios}, Faturas: ${resultados.faturas}, Notas de Crédito: ${resultados.notasCredito}`,
      resultados,
    });
  } catch (err) {
    await pool.query('ROLLBACK');
    res.status(500).json({ erro: err.message });
  }
});

// ==================== WEBAUTHN ENDPOINTS ====================

app.post('/api/webauthn/register/begin', async (req, res) => {
  const { userId, userName } = req.body;
  
  const options = await generateRegistrationOptions({
    rpName,
    rpID,
    userID: Buffer.from(userId),
    userName,
    attestationType: 'none',
    authenticatorSelection: {
      residentKey: 'preferred',
      userVerification: 'preferred',
      authenticatorAttachment: 'platform',
    },
  });
  
  webauthnChallenges.set(userId, options.challenge);
  res.json(options);
});

app.post('/api/webauthn/register/finish', async (req, res) => {
  const { userId, response } = req.body;
  
  const expectedChallenge = webauthnChallenges.get(userId);
  if (!expectedChallenge) {
    return res.status(400).json({ erro: 'Challenge não encontrado' });
  }
  
  try {
    const verification = await verifyRegistrationResponse({
      response,
      expectedChallenge,
      expectedOrigin: origin,
      expectedRPID: rpID,
    });
    
    if (verification.verified) {
      webauthnCredentials.set(userId, {
        credentialID: verification.registrationInfo?.credentialID,
        credentialPublicKey: verification.registrationInfo?.credentialPublicKey,
        counter: verification.registrationInfo?.counter,
      });
      webauthnChallenges.delete(userId);
      
      res.json({ sucesso: true, verified: true });
    } else {
      res.status(400).json({ erro: 'Verificação falhou' });
    }
  } catch (err) {
    res.status(400).json({ erro: err.message });
  }
});

app.post('/api/webauthn/authenticate/begin', async (req, res) => {
  const { userId } = req.body;
  
  const credential = webauthnCredentials.get(userId);
  const allowCredentials = credential ? [{
    id: credential.credentialID,
    type: 'public-key',
  }] : [];
  
  const options = await generateAuthenticationOptions({
    rpID,
    allowCredentials,
    userVerification: 'preferred',
  });
  
  webauthnChallenges.set(userId, options.challenge);
  res.json(options);
});

app.post('/api/webauthn/authenticate/finish', async (req, res) => {
  const { userId, response } = req.body;
  
  const expectedChallenge = webauthnChallenges.get(userId);
  if (!expectedChallenge) {
    return res.status(400).json({ erro: 'Challenge não encontrado' });
  }
  
  const credential = webauthnCredentials.get(userId);
  if (!credential) {
    return res.status(400).json({ erro: 'Credencial não encontrada' });
  }
  
  try {
    const verification = await verifyAuthenticationResponse({
      response,
      expectedChallenge,
      expectedOrigin: origin,
      expectedRPID: rpID,
      authenticator: credential,
    });
    
    if (verification.verified) {
      credential.counter = verification.authenticationInfo?.newCounter;
      webauthnChallenges.delete(userId);
      res.json({ sucesso: true, verified: true });
    } else {
      res.status(400).json({ erro: 'Verificação falhou' });
    }
  } catch (err) {
    res.status(400).json({ erro: err.message });
  }
});

app.get('/api/webauthn/has-credential/:userId', (req, res) => {
  const { userId } = req.params;
  res.json({ hasCredential: webauthnCredentials.has(userId) });
});

// ==================== CERTIFICADOS ENDPOINTS ====================

app.get('/api/certificados', (req, res) => {
  try {
    const certificados = [];
    
    if (fs.existsSync(CERTIFICADOS_DIR)) {
      const files = fs.readdirSync(CERTIFICADOS_DIR);
      
      files.forEach(file => {
        if (file.endsWith('_cert.pem')) {
          const nome = file.replace('_cert.pem', '');
          const certPath = path.join(CERTIFICADOS_DIR, file);
          
          try {
            const certPem = fs.readFileSync(certPath, 'utf8');
            const cert = forge.pki.certificateFromPem(certPem);
            
            certificados.push({
              nome,
              subject: cert.subject.getField('CN')?.value || 'Desconhecido',
              issuer: cert.issuer.getField('CN')?.value || 'Desconhecido',
              validoDe: cert.validity.notBefore,
              validoAte: cert.validity.notAfter,
              arquivo: file,
            });
          } catch (e) {}
        }
      });
    }
    
    res.json(certificados);
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
});

app.post('/api/certificados/assinar', (req, res) => {
  const { dadosFatura, certificadoNome } = req.body;
  
  const certPath = path.join(CERTIFICADOS_DIR, `${certificadoNome}_cert.pem`);
  const keyPath = path.join(CERTIFICADOS_DIR, `${certificadoNome}_key.pem`);
  
  if (!fs.existsSync(certPath) || !fs.existsSync(keyPath)) {
    return res.status(404).json({ erro: 'Certificado não encontrado' });
  }
  
  const resultado = assinarFatura(dadosFatura, certPath, keyPath);
  res.json(resultado);
});

app.post('/api/certificados/gerar-teste', (req, res) => {
  try {
    gerarCertificadoTeste();
    res.json({ sucesso: true, mensagem: 'Certificado de teste gerado' });
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
});

// ==================== UTILIZADORES ENDPOINTS ====================

app.post('/api/auth/login', async (req, res) => {
  const { nome, password } = req.body;
  
  if (!dbConnected) {
    return res.status(503).json({ erro: 'Base de dados não conectada' });
  }
  
  try {
    const result = await pool.query('SELECT * FROM utilizadores WHERE nome = $1', [nome]);
    
    if (result.rows.length === 0) {
      return res.status(401).json({ erro: 'Utilizador não encontrado' });
    }
    
    const user = result.rows[0];
    
    // Verificar se o utilizador tem password definida
    if (!user.password_hash) {
      return res.status(401).json({ erro: 'Este utilizador não tem password definida. Contacte o administrador.' });
    }
    
    const validPassword = await bcrypt.compare(password, user.password_hash);
    if (!validPassword) {
      return res.status(401).json({ erro: 'Password incorreta' });
    }
    
    // Verificar licença - bloquear utilizadores não-admin se licença expirada
    const statusLicenca = getLicencaStatus();
    if (!statusLicenca.valida && !user.is_admin) {
      return res.status(403).json({ 
        erro: 'LICENCA_EXPIRADA',
        mensagem: 'Licença expirada. Contacte o suporte para mais informações.',
        suporte: {
          email: 'maike.lopes.7@gmail.com',
          telefone: '964689412'
        }
      });
    }
    
    await pool.query(
      'INSERT INTO auditoria (utilizador_id, acao, detalhes) VALUES ($1, $2, $3)',
      [user.id, 'LOGIN', JSON.stringify({ metodo: 'password', licencaValida: statusLicenca.valida })]
    );
    
    res.json({
      sucesso: true,
      utilizador: {
        id: user.id,
        nome: user.nome,
        isAdmin: user.is_admin,
        webauthnEnabled: user.webauthn_enabled,
      },
      licenca: statusLicenca,
    });
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
});

app.post('/api/auth/verificar-password', async (req, res) => {
  const { userId, password } = req.body;
  
  if (!dbConnected) return res.status(503).json({ erro: 'Base de dados não conectada' });
  
  try {
    const result = await pool.query('SELECT password_hash FROM utilizadores WHERE id = $1', [userId]);
    if (result.rows.length === 0) return res.status(404).json({ erro: 'Utilizador não encontrado' });
    
    const validPassword = await bcrypt.compare(password, result.rows[0].password_hash);
    res.json({ valido: validPassword });
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
});

app.post('/api/auth/alterar-password', async (req, res) => {
  const { userId, passwordAtual, novaPassword } = req.body;
  
  if (!dbConnected) return res.status(503).json({ erro: 'Base de dados não conectada' });
  
  try {
    const result = await pool.query('SELECT password_hash FROM utilizadores WHERE id = $1', [userId]);
    if (result.rows.length === 0) return res.status(404).json({ erro: 'Utilizador não encontrado' });
    
    const validPassword = await bcrypt.compare(passwordAtual, result.rows[0].password_hash);
    if (!validPassword) return res.status(401).json({ erro: 'Password atual incorreta' });
    
    const newHash = await bcrypt.hash(novaPassword, 10);
    await pool.query('UPDATE utilizadores SET password_hash = $1 WHERE id = $2', [newHash, userId]);
    
    await pool.query(
      'INSERT INTO auditoria (utilizador_id, acao, detalhes) VALUES ($1, $2, $3)',
      [userId, 'ALTERAR_PASSWORD', JSON.stringify({})]
    );
    
    res.json({ sucesso: true, mensagem: 'Password alterada com sucesso' });
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
});

app.get('/api/utilizadores', async (req, res) => {
  if (!dbConnected) return res.status(503).json({ erro: 'Base de dados não conectada' });
  
  try {
    const result = await pool.query('SELECT id, nome, email, is_admin, webauthn_enabled, created_at FROM utilizadores ORDER BY nome');
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
});

app.post('/api/utilizadores', async (req, res) => {
  if (!dbConnected) return res.status(503).json({ erro: 'Base de dados não conectada' });
  
  const { nome, email, password, isAdmin } = req.body;
  
  try {
    const passwordHash = password ? await bcrypt.hash(password, 10) : null;
    
    const result = await pool.query(
      'INSERT INTO utilizadores (nome, email, password_hash, is_admin) VALUES ($1, $2, $3, $4) RETURNING id, nome, email, is_admin',
      [nome, email, passwordHash, isAdmin || false]
    );
    
    res.json({ sucesso: true, utilizador: result.rows[0] });
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
});

app.delete('/api/utilizadores/:id', async (req, res) => {
  if (!dbConnected) return res.status(503).json({ erro: 'Base de dados não conectada' });
  
  const { id } = req.params;
  if (id === '00000000-0000-0000-0000-000000000000') {
    return res.status(400).json({ erro: 'Não pode apagar o utilizador Admin principal' });
  }
  
  try {
    await pool.query('DELETE FROM auditoria WHERE utilizador_id = $1', [id]);
    await pool.query('DELETE FROM utilizadores WHERE id = $1', [id]);
    res.json({ sucesso: true });
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
});

// ==================== FUNCIONÁRIOS ENDPOINTS ====================

app.get('/api/funcionarios', async (req, res) => {
  if (!dbConnected) return res.status(503).json({ erro: 'Base de dados não conectada' });
  
  try {
    const result = await pool.query('SELECT * FROM funcionarios ORDER BY nome');
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
});

app.post('/api/funcionarios', async (req, res) => {
  if (!dbConnected) return res.status(503).json({ erro: 'Base de dados não conectada' });
  
  const { nome, email, telefone, cargo } = req.body;
  
  try {
    const result = await pool.query(
      'INSERT INTO funcionarios (nome, email, telefone, cargo, ativo) VALUES ($1, $2, $3, $4, TRUE) RETURNING *',
      [nome, email, telefone, cargo]
    );
    
    res.json({ sucesso: true, funcionario: result.rows[0] });
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
});

app.put('/api/funcionarios/:id', async (req, res) => {
  if (!dbConnected) return res.status(503).json({ erro: 'Base de dados não conectada' });
  
  const { id } = req.params;
  const { nome, email, telefone, cargo, ativo } = req.body;
  
  try {
    const result = await pool.query(
      'UPDATE funcionarios SET nome = $1, email = $2, telefone = $3, cargo = $4, ativo = $5 WHERE id = $6 RETURNING *',
      [nome, email, telefone, cargo, ativo, id]
    );
    
    res.json({ sucesso: true, funcionario: result.rows[0] });
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
});

app.delete('/api/funcionarios/:id', async (req, res) => {
  if (!dbConnected) return res.status(503).json({ erro: 'Base de dados não conectada' });
  
  const { id } = req.params;
  
  try {
    await pool.query('DELETE FROM funcionarios WHERE id = $1', [id]);
    res.json({ sucesso: true });
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
});

// ==================== BANCO DE HORAS ENDPOINTS ====================

// Listar todos os registos de banco de horas
app.get('/api/banco-horas', async (req, res) => {
  if (!dbConnected) return res.status(503).json({ erro: 'Base de dados não conectada' });
  
  const { funcionarioId, mes, ano } = req.query;
  
  try {
    let query = 'SELECT * FROM banco_horas WHERE 1=1';
    const params = [];
    let paramCount = 0;
    
    if (funcionarioId) {
      paramCount++;
      query += ` AND funcionario_id = $${paramCount}`;
      params.push(funcionarioId);
    }
    
    if (mes !== undefined && ano) {
      paramCount++;
      query += ` AND EXTRACT(MONTH FROM data) = $${paramCount}`;
      params.push(parseInt(mes) + 1);
      
      paramCount++;
      query += ` AND EXTRACT(YEAR FROM data) = $${paramCount}`;
      params.push(parseInt(ano));
    }
    
    query += ' ORDER BY data DESC, created_at DESC';
    
    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
});

// Obter saldo de um funcionário
app.get('/api/banco-horas/saldo/:funcionarioId', async (req, res) => {
  if (!dbConnected) return res.status(503).json({ erro: 'Base de dados não conectada' });
  
  const { funcionarioId } = req.params;
  
  try {
    const result = await pool.query(
      'SELECT COALESCE(SUM(total_minutos * CASE WHEN tipo = $1 THEN 1 ELSE -1 END), 0) as saldo_minutos FROM banco_horas WHERE funcionario_id = $2',
      ['entrada', funcionarioId]
    );
    
    const saldoMinutos = parseInt(result.rows[0].saldo_minutos) || 0;
    const horas = Math.floor(Math.abs(saldoMinutos) / 60);
    const minutos = Math.abs(saldoMinutos) % 60;
    const sinal = saldoMinutos < 0 ? '-' : '+';
    
    res.json({
      saldo_minutos: saldoMinutos,
      saldo_formatado: `${sinal}${horas}h ${minutos}m`,
    });
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
});

// Adicionar registo de banco de horas
app.post('/api/banco-horas', async (req, res) => {
  if (!dbConnected) return res.status(503).json({ erro: 'Base de dados não conectada' });
  
  const { funcionarioId, funcionarioNome, data, tipo, horas, minutos, observacao } = req.body;
  
  if (!funcionarioId || !tipo || horas === undefined || minutos === undefined) {
    return res.status(400).json({ erro: 'Campos obrigatórios em falta' });
  }
  
  if (!['entrada', 'saida'].includes(tipo)) {
    return res.status(400).json({ erro: 'Tipo deve ser "entrada" ou "saida"' });
  }
  
  const totalMinutos = (parseInt(horas) * 60) + parseInt(minutos);
  
  try {
    // Calcular saldo acumulado
    const saldoResult = await pool.query(
      'SELECT COALESCE(SUM(total_minutos * CASE WHEN tipo = $1 THEN 1 ELSE -1 END), 0) as saldo FROM banco_horas WHERE funcionario_id = $2',
      ['entrada', funcionarioId]
    );
    
    const saldoAtual = parseInt(saldoResult.rows[0].saldo) || 0;
    const novoSaldo = tipo === 'entrada' 
      ? saldoAtual + totalMinutos 
      : saldoAtual - totalMinutos;
    
    const result = await pool.query(
      `INSERT INTO banco_horas (funcionario_id, funcionario_nome, data, tipo, horas, minutos, total_minutos, observacao, saldo_minutos) 
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING *`,
      [funcionarioId, funcionarioNome, data || new Date(), tipo, horas, minutos, totalMinutos, observacao || '', novoSaldo]
    );
    
    res.json({ sucesso: true, registo: result.rows[0] });
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
});

// Apagar registo de banco de horas
app.delete('/api/banco-horas/:id', async (req, res) => {
  if (!dbConnected) return res.status(503).json({ erro: 'Base de dados não conectada' });
  
  const { id } = req.params;
  
  try {
    await pool.query('DELETE FROM banco_horas WHERE id = $1', [id]);
    res.json({ sucesso: true });
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
});

// Relatório de banco de horas por funcionário
app.get('/api/banco-horas/relatorio/funcionario/:funcionarioId', async (req, res) => {
  if (!dbConnected) return res.status(503).json({ erro: 'Base de dados não conectada' });
  
  const { funcionarioId } = req.params;
  const { mes, ano } = req.query;
  
  try {
    // Obter nome do funcionário
    const funcResult = await pool.query('SELECT nome FROM funcionarios WHERE id = $1', [funcionarioId]);
    const funcionarioNome = funcResult.rows[0]?.nome || 'Desconhecido';
    
    // Obter registos do período
    let query = `SELECT * FROM banco_horas 
                 WHERE funcionario_id = $1 
                 AND EXTRACT(MONTH FROM data) = $2 
                 AND EXTRACT(YEAR FROM data) = $3
                 ORDER BY data DESC, created_at DESC`;
    
    const result = await pool.query(query, [funcionarioId, parseInt(mes) + 1, parseInt(ano)]);
    
    // Calcular totais
    const totalEntrada = result.rows
      .filter(r => r.tipo === 'entrada')
      .reduce((acc, r) => acc + parseInt(r.total_minutos), 0);
    
    const totalSaida = result.rows
      .filter(r => r.tipo === 'saida')
      .reduce((acc, r) => acc + parseInt(r.total_minutos), 0);
    
    const saldo = totalEntrada - totalSaida;
    
    res.json({
      funcionario: { id: funcionarioId, nome: funcionarioNome },
      periodo: { mes: parseInt(mes) + 1, ano: parseInt(ano) },
      registos: result.rows,
      resumo: {
        total_entrada_minutos: totalEntrada,
        total_saida_minutos: totalSaida,
        saldo_minutos: saldo,
        total_entrada_formatado: `${Math.floor(totalEntrada / 60)}h ${totalEntrada % 60}m`,
        total_saida_formatado: `${Math.floor(totalSaida / 60)}h ${totalSaida % 60}m`,
        saldo_formatado: `${saldo >= 0 ? '+' : '-'}${Math.floor(Math.abs(saldo) / 60)}h ${Math.abs(saldo) % 60}m`,
      },
    });
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
});

// Relatório geral de banco de horas
app.get('/api/banco-horas/relatorio/geral', async (req, res) => {
  if (!dbConnected) return res.status(503).json({ erro: 'Base de dados não conectada' });
  
  const { mes, ano } = req.query;
  
  try {
    // Obter todos os funcionários com registos no período
    const funcionariosResult = await pool.query(
      `SELECT DISTINCT f.id, f.nome, f.cargo 
       FROM funcionarios f
       INNER JOIN banco_horas bh ON f.id = bh.funcionario_id
       WHERE EXTRACT(MONTH FROM bh.data) = $1 AND EXTRACT(YEAR FROM bh.data) = $2
       ORDER BY f.nome`,
      [parseInt(mes) + 1, parseInt(ano)]
    );
    
    const funcionarios = [];
    
    for (const func of funcionariosResult.rows) {
      const registosResult = await pool.query(
        `SELECT * FROM banco_horas 
         WHERE funcionario_id = $1 
         AND EXTRACT(MONTH FROM data) = $2 
         AND EXTRACT(YEAR FROM data) = $3
         ORDER BY data DESC`,
        [func.id, parseInt(mes) + 1, parseInt(ano)]
      );
      
      const totalEntrada = registosResult.rows
        .filter(r => r.tipo === 'entrada')
        .reduce((acc, r) => acc + parseInt(r.total_minutos), 0);
      
      const totalSaida = registosResult.rows
        .filter(r => r.tipo === 'saida')
        .reduce((acc, r) => acc + parseInt(r.total_minutos), 0);
      
      funcionarios.push({
        ...func,
        registos: registosResult.rows,
        total_entrada_minutos: totalEntrada,
        total_saida_minutos: totalSaida,
        saldo_minutos: totalEntrada - totalSaida,
      });
    }
    
    // Totais gerais
    const totalEntradaGeral = funcionarios.reduce((acc, f) => acc + f.total_entrada_minutos, 0);
    const totalSaidaGeral = funcionarios.reduce((acc, f) => acc + f.total_saida_minutos, 0);
    
    res.json({
      periodo: { mes: parseInt(mes) + 1, ano: parseInt(ano) },
      funcionarios,
      resumo_geral: {
        total_funcionarios: funcionarios.length,
        total_entrada_minutos: totalEntradaGeral,
        total_saida_minutos: totalSaidaGeral,
        saldo_geral_minutos: totalEntradaGeral - totalSaidaGeral,
      },
    });
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
});

// ==================== FORNECEDORES ENDPOINTS ====================

app.get('/api/fornecedores', async (req, res) => {
  if (!dbConnected) return res.status(503).json({ erro: 'Base de dados não conectada' });
  
  try {
    const result = await pool.query('SELECT * FROM fornecedores ORDER BY nome');
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
});

app.get('/api/fornecedores/:id', async (req, res) => {
  if (!dbConnected) return res.status(503).json({ erro: 'Base de dados não conectada' });
  
  const { id } = req.params;
  
  try {
    const result = await pool.query('SELECT * FROM fornecedores WHERE id = $1', [id]);
    if (result.rows.length === 0) return res.status(404).json({ erro: 'Fornecedor não encontrado' });
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
});

app.post('/api/fornecedores', async (req, res) => {
  if (!dbConnected) return res.status(503).json({ erro: 'Base de dados não conectada' });
  
  const { nome, nif, morada, telefone, email, nib_iban } = req.body;
  
  try {
    const result = await pool.query(
      'INSERT INTO fornecedores (nome, nif, morada, telefone, email, nib_iban) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *',
      [nome, nif, morada, telefone, email, nib_iban]
    );
    
    res.json({ sucesso: true, fornecedor: result.rows[0] });
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
});

// Criar fornecedor simplificado (apenas nome) - para licenças teste/basico
app.post('/api/fornecedores/simplificado', async (req, res) => {
  if (!dbConnected) return res.status(503).json({ erro: 'Base de dados não conectada' });
  
  const { nome } = req.body;
  
  if (!nome || !nome.trim()) {
    return res.status(400).json({ erro: 'Nome do fornecedor é obrigatório' });
  }
  
  try {
    const result = await pool.query(
      'INSERT INTO fornecedores (nome, nif, morada, telefone, email, nib_iban) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *',
      [nome.trim(), null, null, null, null, null]
    );
    
    res.json({ sucesso: true, id: result.rows[0].id, fornecedor: result.rows[0] });
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
});

app.put('/api/fornecedores/:id', async (req, res) => {
  if (!dbConnected) return res.status(503).json({ erro: 'Base de dados não conectada' });
  
  const { id } = req.params;
  const { nome, nif, morada, telefone, email, nib_iban } = req.body;
  
  try {
    const result = await pool.query(
      'UPDATE fornecedores SET nome = $1, nif = $2, morada = $3, telefone = $4, email = $5, nib_iban = $6 WHERE id = $7 RETURNING *',
      [nome, nif, morada, telefone, email, nib_iban, id]
    );
    
    res.json({ sucesso: true, fornecedor: result.rows[0] });
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
});

app.delete('/api/fornecedores/:id', async (req, res) => {
  if (!dbConnected) return res.status(503).json({ erro: 'Base de dados não conectada' });

  const { id } = req.params;

  try {
    await pool.query('DELETE FROM fornecedores WHERE id = $1', [id]);
    res.json({ sucesso: true });
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
});

// ==================== FATURAS ENDPOINTS ====================

app.get('/api/faturas/verificar/:fornecedorId/:numero', async (req, res) => {
  if (!dbConnected) return res.status(503).json({ erro: 'Base de dados não conectada' });
  
  const { fornecedorId, numero } = req.params;
  
  try {
    const result = await pool.query(
      'SELECT id FROM faturas WHERE fornecedor_id = $1 AND LOWER(numero_fatura) = LOWER($2)',
      [fornecedorId, numero]
    );
    
    res.json({ existe: result.rows.length > 0 });
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
});

app.get('/api/faturas', async (req, res) => {
  if (!dbConnected) return res.status(503).json({ erro: 'Base de dados não conectada' });
  
  const { fornecedorId, mes, ano, estado } = req.query;
  
  let query = `
    SELECT f.*, fn.nome as fornecedor_nome 
    FROM faturas f 
    JOIN fornecedores fn ON f.fornecedor_id = fn.id
    WHERE 1=1
  `;
  const params = [];
  let paramCount = 0;
  
  if (fornecedorId) {
    paramCount++;
    query += ` AND f.fornecedor_id = $${paramCount}`;
    params.push(fornecedorId);
  }
  
  if (mes !== undefined && ano) {
    paramCount++;
    query += ` AND EXTRACT(MONTH FROM f.data_emissao) = $${paramCount}`;
    params.push(parseInt(mes) + 1);
    
    paramCount++;
    query += ` AND EXTRACT(YEAR FROM f.data_emissao) = $${paramCount}`;
    params.push(parseInt(ano));
  }
  
  if (estado === 'pagas') {
    query += ` AND f.pago = TRUE`;
  } else if (estado === 'pendentes') {
    query += ` AND f.pago = FALSE`;
  }
  
  query += ` ORDER BY f.data_emissao DESC`;
  
  try {
    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
});

app.post('/api/faturas', async (req, res) => {
  if (!dbConnected) return res.status(503).json({ erro: 'Base de dados não conectada' });
  
  const {
    numeroFatura,
    fornecedorId,
    valor,
    dataEmissao,
    dataVencimento,
    pago,
    formaPagamento,
    funcionarioId,
  } = req.body;
  
  try {
    const existe = await pool.query(
      'SELECT id FROM faturas WHERE fornecedor_id = $1 AND LOWER(numero_fatura) = LOWER($2)',
      [fornecedorId, numeroFatura]
    );
    
    if (existe.rows.length > 0) {
      return res.status(400).json({ 
        erro: 'FATURA_DUPLICADA',
        mensagem: `Já existe uma fatura com o número "${numeroFatura}" para este fornecedor.` 
      });
    }
    
    const result = await pool.query(
      `INSERT INTO faturas 
       (numero_fatura, fornecedor_id, valor, data_emissao, data_vencimento, pago, forma_pagamento, data_pagamento, funcionario_id) 
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) 
       RETURNING *`,
      [
        numeroFatura,
        fornecedorId,
        valor,
        dataEmissao || new Date(),
        dataVencimento,
        pago || false,
        formaPagamento,
        pago ? new Date() : null,
        funcionarioId,
      ]
    );
    
    res.json({ sucesso: true, fatura: result.rows[0] });
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
});

app.get('/api/faturas/notas-credito-disponiveis/:fornecedorId', async (req, res) => {
  if (!dbConnected) return res.status(503).json({ erro: 'Base de dados não conectada' });
  
  const { fornecedorId } = req.params;
  
  try {
    const result = await pool.query(
      `SELECT * FROM notas_credito 
       WHERE fornecedor_id = $1 AND utilizada = FALSE 
       ORDER BY data DESC`,
      [fornecedorId]
    );
    
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
});

app.put('/api/faturas/:id/pagar', async (req, res) => {
  if (!dbConnected) return res.status(503).json({ erro: 'Base de dados não conectada' });
  
  const { id } = req.params;
  const { formaPagamento, notasCreditoIds, valoresNotas } = req.body;
  
  console.log(`[PAGAR FATURA] Dados recebidos:`, {
    faturaId: id,
    formaPagamento,
    notasCreditoIds,
    valoresNotas
  });
  
  try {
    await pool.query('BEGIN');
    
    const faturaResult = await pool.query('SELECT valor, fornecedor_id FROM faturas WHERE id = $1', [id]);
    if (faturaResult.rows.length === 0) {
      await pool.query('ROLLBACK');
      return res.status(404).json({ erro: 'Fatura não encontrada' });
    }
    
    const valorFatura = parseFloat(faturaResult.rows[0].valor);
    const fornecedorId = faturaResult.rows[0].fornecedor_id;
    
    // Marcar fatura como paga
    const result = await pool.query(
      'UPDATE faturas SET pago = TRUE, forma_pagamento = $1, data_pagamento = CURRENT_DATE WHERE id = $2 RETURNING *',
      [formaPagamento, id]
    );
    
    let totalNotasUtilizadas = 0;
    let valorRestanteFatura = valorFatura; // Valor da fatura que ainda precisa ser pago
    
    // Processar notas de crédito
    if (notasCreditoIds && notasCreditoIds.length > 0) {
      for (let i = 0; i < notasCreditoIds.length; i++) {
        const notaId = notasCreditoIds[i];
        const valorNota = valoresNotas && valoresNotas[i] ? parseFloat(valoresNotas[i]) : null;
        
        const notaResult = await pool.query('SELECT numero_nota, valor, valor_utilizado FROM notas_credito WHERE id = $1', [notaId]);
        if (notaResult.rows.length > 0) {
          const nota = notaResult.rows[0];
          const valorDisponivel = parseFloat(nota.valor) - parseFloat(nota.valor_utilizado || 0);
          
          // Calcular valor a usar:
          // 1. Se valor específico foi passado, usar esse
          // 2. Senão, usar o mínimo entre: valor disponível na nota OU valor restante da fatura
          let valorAUsar;
          if (valorNota !== null) {
            valorAUsar = valorNota;
          } else {
            valorAUsar = Math.min(valorDisponivel, valorRestanteFatura);
          }
          
          const novoValorUtilizado = parseFloat(nota.valor_utilizado || 0) + valorAUsar;
          
          // Diminuir o valor restante da fatura
          valorRestanteFatura -= valorAUsar;
          
          console.log(`[NOTA CREDITO] Processando nota ${nota.numero_nota}:`, {
            notaId,
            valorNotaRecebido: valorNota,
            valorOriginal: nota.valor,
            valorUtilizadoAnterior: nota.valor_utilizado,
            valorDisponivel,
            valorAUsar,
            novoValorUtilizado,
            vaiCriarRestante: novoValorUtilizado < parseFloat(nota.valor)
          });
          
          // Registrar utilização
          await pool.query(
            'INSERT INTO notas_credito_utilizacao (nota_credito_id, fatura_id, valor_utilizado) VALUES ($1, $2, $3)',
            [notaId, id, valorAUsar]
          );
          
          totalNotasUtilizadas += valorAUsar;
          
          // Se ainda há valor restante, criar nova nota
          if (novoValorUtilizado < parseFloat(nota.valor)) {
            const valorRestante = parseFloat(nota.valor) - novoValorUtilizado;
            const numeroNotaOriginal = nota.numero_nota;
            
            console.log(`[NOTA CREDITO] Criando nota restante para ${numeroNotaOriginal}:`, {
              valorOriginal: nota.valor,
              novoValorUtilizado,
              valorRestante,
              fornecedorId
            });
            
            // Gerar novo número para a nota restante
            const novoNumero = `${numeroNotaOriginal}-RESTANTE`;
            
            try {
              const insertResult = await pool.query(
                'INSERT INTO notas_credito (numero_nota, fornecedor_id, valor, data, utilizada) VALUES ($1, $2, $3, CURRENT_DATE, FALSE) RETURNING *',
                [novoNumero, fornecedorId, valorRestante]
              );
              console.log(`[NOTA CREDITO] Nova nota criada com sucesso:`, insertResult.rows[0]);
            } catch (insertErr) {
              console.error(`[NOTA CREDITO] Erro ao criar nota restante:`, insertErr.message);
              throw insertErr;
            }
          } else {
            console.log(`[NOTA CREDITO] Nota ${nota.numero_nota} utilizada na totalidade. Sem valor restante.`);
          }
          
          // Marcar nota original como utilizada com o valor efetivamente usado
          // Se houve valor restante, uma nova nota foi criada com esse valor
          await pool.query(
            'UPDATE notas_credito SET utilizada = TRUE, fatura_id = $1, valor_utilizado = $2 WHERE id = $3',
            [id, novoValorUtilizado, notaId]
          );
        }
      }
    }
    
    await pool.query('COMMIT');
    
    console.log(`[PAGAR FATURA] Pagamento concluído com sucesso. Total notas utilizadas: ${totalNotasUtilizadas}`);
    
    res.json({ 
      sucesso: true, 
      fatura: result.rows[0],
      totalNotasUtilizadas,
    });
  } catch (err) {
    await pool.query('ROLLBACK');
    res.status(500).json({ erro: err.message });
  }
});

app.delete('/api/faturas/:id', async (req, res) => {
  if (!dbConnected) return res.status(503).json({ erro: 'Base de dados não conectada' });
  
  const { id } = req.params;
  
  try {
    const fatura = await pool.query('SELECT numero_fatura FROM faturas WHERE id = $1', [id]);
    
    if (fatura.rows.length === 0) {
      return res.status(404).json({ erro: 'Fatura não encontrada' });
    }
    
    // Libertar notas de crédito associadas
    await pool.query(
      'UPDATE notas_credito SET utilizada = FALSE, fatura_id = NULL WHERE fatura_id = $1',
      [id]
    );
    
    await pool.query('DELETE FROM faturas WHERE id = $1', [id]);
    
    res.json({ 
      sucesso: true, 
      mensagem: `Fatura ${fatura.rows[0].numero_fatura} apagada com sucesso` 
    });
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
});

// ==================== NOTAS DE CRÉDITO ENDPOINTS ====================

app.get('/api/notas-credito/verificar/:fornecedorId/:numero', async (req, res) => {
  if (!dbConnected) return res.status(503).json({ erro: 'Base de dados não conectada' });
  
  const { fornecedorId, numero } = req.params;
  
  try {
    const result = await pool.query(
      'SELECT id FROM notas_credito WHERE fornecedor_id = $1 AND LOWER(numero_nota) = LOWER($2)',
      [fornecedorId, numero]
    );
    
    res.json({ existe: result.rows.length > 0 });
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
});

app.get('/api/notas-credito', async (req, res) => {
  if (!dbConnected) return res.status(503).json({ erro: 'Base de dados não conectada' });
  
  try {
    const result = await pool.query(
      `SELECT nc.*, fn.nome as fornecedor_nome 
       FROM notas_credito nc 
       JOIN fornecedores fn ON nc.fornecedor_id = fn.id 
       ORDER BY nc.data DESC`
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
});

app.post('/api/notas-credito', async (req, res) => {
  if (!dbConnected) return res.status(503).json({ erro: 'Base de dados não conectada' });
  
  const { numeroNota, fornecedorId, valor, data } = req.body;
  
  try {
    const existe = await pool.query(
      'SELECT id FROM notas_credito WHERE fornecedor_id = $1 AND LOWER(numero_nota) = LOWER($2)',
      [fornecedorId, numeroNota]
    );
    
    if (existe.rows.length > 0) {
      return res.status(400).json({ 
        erro: 'NOTA_DUPLICADA',
        mensagem: `Já existe uma nota de crédito com o número "${numeroNota}" para este fornecedor.` 
      });
    }
    
    const result = await pool.query(
      'INSERT INTO notas_credito (numero_nota, fornecedor_id, valor, data) VALUES ($1, $2, $3, $4) RETURNING *',
      [numeroNota, fornecedorId, valor, data || new Date()]
    );
    
    res.json({ sucesso: true, notaCredito: result.rows[0] });
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
});

app.delete('/api/notas-credito/:id', async (req, res) => {
  if (!dbConnected) return res.status(503).json({ erro: 'Base de dados não conectada' });
  
  const { id } = req.params;
  
  try {
    const nota = await pool.query('SELECT numero_nota, utilizada FROM notas_credito WHERE id = $1', [id]);
    
    if (nota.rows.length === 0) {
      return res.status(404).json({ erro: 'Nota de crédito não encontrada' });
    }
    
    if (nota.rows[0].utilizada) {
      return res.status(400).json({ 
        erro: 'NOTA_UTILIZADA',
        mensagem: 'Não é possível apagar uma nota de crédito já utilizada.' 
      });
    }
    
    await pool.query('DELETE FROM notas_credito WHERE id = $1', [id]);
    
    res.json({ 
      sucesso: true, 
      mensagem: `Nota de crédito ${nota.rows[0].numero_nota} apagada com sucesso` 
    });
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
});

// ==================== RELATÓRIOS ENDPOINTS ====================

app.get('/api/relatorios/avenca-fornecedor', async (req, res) => {
  if (!dbConnected) return res.status(503).json({ erro: 'Base de dados não conectada' });
  
  const { fornecedorId, mes, ano, estado } = req.query;
  
  if (!fornecedorId) {
    return res.status(400).json({ erro: 'fornecedorId é obrigatório' });
  }
  
  try {
    // Obter dados do fornecedor
    const fornecedorResult = await pool.query('SELECT * FROM fornecedores WHERE id = $1', [fornecedorId]);
    const fornecedor = fornecedorResult.rows[0] || null;
    
    // Obter faturas
    let query = `
      SELECT f.*, fn.nome as fornecedor_nome 
      FROM faturas f 
      JOIN fornecedores fn ON f.fornecedor_id = fn.id
      WHERE f.fornecedor_id = $1 
      AND EXTRACT(MONTH FROM f.data_emissao) = $2 
      AND EXTRACT(YEAR FROM f.data_emissao) = $3
    `;
    
    if (estado === 'pagas') {
      query += ` AND f.pago = TRUE`;
    } else if (estado === 'pendentes') {
      query += ` AND f.pago = FALSE`;
    }
    
    query += ` ORDER BY f.data_emissao`;
    
    const faturasResult = await pool.query(query, [
      fornecedorId,
      parseInt(mes) + 1,
      parseInt(ano),
    ]);
    
    // Obter notas de crédito disponíveis do fornecedor
    const notasResult = await pool.query(
      `SELECT * FROM notas_credito 
       WHERE fornecedor_id = $1 AND utilizada = FALSE`,
      [fornecedorId]
    );
    
    const faturas = faturasResult.rows;
    const notasCredito = notasResult.rows;
    
    // Calcular totais
    const totalFaturas = faturas.length;
    const total = faturas.reduce((acc, f) => acc + parseFloat(f.valor), 0);
    const totalPago = faturas.filter(f => f.pago).reduce((acc, f) => acc + parseFloat(f.valor), 0);
    const totalNotasCredito = notasCredito.reduce((acc, nc) => acc + parseFloat(nc.valor), 0);
    const totalPendente = total - totalPago;
    const totalPendenteComAbate = Math.max(0, totalPendente - totalNotasCredito);
    
    res.json({
      fornecedor,
      faturas,
      notasCredito,
      resumo: {
        totalFaturas,
        total,
        totalPago,
        totalNotasCredito,
        totalPendente,
        totalPendenteComAbate,
      },
    });
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
});

app.get('/api/relatorios/avenca-geral', async (req, res) => {
  if (!dbConnected) return res.status(503).json({ erro: 'Base de dados não conectada' });
  
  const { mes, ano, estado } = req.query;
  
  try {
    let query = `
      SELECT f.*, fn.nome as fornecedor_nome 
      FROM faturas f 
      JOIN fornecedores fn ON f.fornecedor_id = fn.id
      WHERE EXTRACT(MONTH FROM f.data_emissao) = $1 
      AND EXTRACT(YEAR FROM f.data_emissao) = $2
    `;
    
    if (estado === 'pagas') {
      query += ` AND f.pago = TRUE`;
    } else if (estado === 'pendentes') {
      query += ` AND f.pago = FALSE`;
    }
    
    query += ` ORDER BY fn.nome, f.data_emissao`;
    
    const result = await pool.query(query, [parseInt(mes) + 1, parseInt(ano)]);
    
    const total = result.rows.reduce((acc, f) => acc + parseFloat(f.valor), 0);
    const totalPago = result.rows.filter(f => f.pago).reduce((acc, f) => acc + parseFloat(f.valor), 0);
    const totalPendente = total - totalPago;
    
    // Agrupar por fornecedor
    const porFornecedor = {};
    result.rows.forEach(f => {
      if (!porFornecedor[f.fornecedor_nome]) {
        porFornecedor[f.fornecedor_nome] = {
          faturas: [],
          total: 0,
        };
      }
      porFornecedor[f.fornecedor_nome].faturas.push(f);
      porFornecedor[f.fornecedor_nome].total += parseFloat(f.valor);
    });
    
    res.json({
      faturas: result.rows,
      porFornecedor,
      resumo: {
        totalFaturas: result.rows.length,
        total,
        totalPago,
        totalPendente,
      },
    });
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
});

// ==================== LICENÇAS ENDPOINTS ====================

// Obter estado atual da licença
app.get('/api/licenca/status', (req, res) => {
  res.json(getLicencaStatus());
});

// Gerar nova licença (apenas admin)
app.post('/api/licenca/gerar', async (req, res) => {
  const { tipo } = req.body;
  
  if (!LICENCAS_CONFIG[tipo]) {
    return res.status(400).json({ erro: 'Tipo de licença inválido' });
  }
  
  const novaLicenca = criarLicenca(tipo);
  guardarLicenca(novaLicenca);
  
  res.json({
    sucesso: true,
    licenca: {
      codigo: novaLicenca.codigo,
      tipo: novaLicenca.tipo,
      nome: novaLicenca.nome,
      dataAtivacao: novaLicenca.dataAtivacao,
      dataExpiracao: novaLicenca.dataExpiracao,
      diasValidade: novaLicenca.diasValidade,
    },
  });
});

// Ativar licença com código
app.post('/api/licenca/ativar', (req, res) => {
  const { codigo } = req.body;
  
  if (!licencaAtual || licencaAtual.codigo !== codigo) {
    return res.status(400).json({ erro: 'Código de licença inválido' });
  }
  
  const validacao = validarLicenca(licencaAtual);
  
  res.json({
    sucesso: true,
    mensagem: `Licença ${licencaAtual.nome} ativada com sucesso!`,
    licenca: {
      tipo: licencaAtual.tipo,
      nome: licencaAtual.nome,
      dataExpiracao: licencaAtual.dataExpiracao,
      diasRestantes: validacao.diasRestantes,
      modulos: validacao.modulos,
    },
  });
});

// Verificar se módulo é permitido
app.get('/api/licenca/modulo/:modulo', (req, res) => {
  const { modulo } = req.params;
  const permitido = moduloPermitido(modulo, licencaAtual);
  res.json({ permitido, modulo });
});

// Obter módulos permitidos
app.get('/api/licenca/modulos', (req, res) => {
  if (!licencaAtual) {
    return res.json({ modulos: [], temLicenca: false });
  }
  const modulos = licencaAtual.modulos || LICENCAS_CONFIG[licencaAtual.tipo]?.modulos || [];
  res.json({ modulos, temLicenca: true, tipo: licencaAtual.tipo });
});

// ==================== CONFIGURAÇÃO DB ====================

app.get('/api/config/database', (req, res) => {
  res.json({
    host: dbConfig.host,
    port: dbConfig.port,
    database: dbConfig.database,
    user: dbConfig.user,
  });
});

app.post('/api/config/database', async (req, res) => {
  const { host, port, database, user, password } = req.body;
  
  if (!host || !port || !database || !user || !password) {
    return res.status(400).json({ erro: 'Todos os campos são obrigatórios' });
  }
  
  const testPool = new Pool({
    host, port, database, user, password,
    connectionTimeoutMillis: 5000,
  });
  
  try {
    const client = await testPool.connect();
    await client.query('SELECT NOW()');
    client.release();
    await testPool.end();
    
    dbConfig = { host, port: parseInt(port), database, user, password };
    fs.writeFileSync(configPath, JSON.stringify(dbConfig, null, 2));
    
    if (pool) {
      await pool.end();
      pool = null;
    }
    
    await testConnection();
    
    res.json({ sucesso: true, mensagem: 'Configuração guardada com sucesso' });
  } catch (err) {
    await testPool.end();
    res.status(400).json({ erro: 'Erro ao conectar: ' + err.message });
  }
});

// ==================== SERVE FRONTEND ====================

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../dist/index.html'));
});

// ==================== START SERVER ====================

async function startServer() {
  await testConnection();
  
  const testCertPath = path.join(CERTIFICADOS_DIR, 'teste_cert.pem');
  if (!fs.existsSync(testCertPath)) {
    gerarCertificadoTeste();
  }
  
  app.listen(PORT, () => {
    console.log(`
╔══════════════════════════════════════════════════════════════╗
║                                                              ║
║           🏪 MEU SUPER PRO - Servidor Iniciado               ║
║                                                              ║
╠══════════════════════════════════════════════════════════════╣
║  📡 API: http://localhost:${PORT}                             ║
║  🗄️  PostgreSQL: ${dbConnected ? '✅ Conectado' : '❌ Desconectado'}                    ║
║  🔐 WebAuthn: Ativo                                          ║
║  💾 Backup Auto: ${verificarBackupNecessario() ? '⚠️ Pendente' : '✅ OK'}              ║
║                                                              ║
╚══════════════════════════════════════════════════════════════╝
    `);
  });
}

startServer();
