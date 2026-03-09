#!/usr/bin/env node
/**
 * Script de configuração da base de dados PostgreSQL
 * Cria a base de dados e as tabelas necessárias
 */

const { Client } = require('pg');
const fs = require('fs');
const path = require('path');
const readline = require('readline');

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

function question(query) {
  return new Promise(resolve => rl.question(query, resolve));
}

async function setupDatabase() {
  console.log(`
╔══════════════════════════════════════════════════════════════╗
║                                                              ║
║         🗄️  CONFIGURAÇÃO DO POSTGRESQL - Meu Super Pro       ║
║                                                              ║
╚══════════════════════════════════════════════════════════════╝
`);

  // Criar diretórios necessários
  const dirs = [
    path.join(__dirname, '../config'),
    path.join(__dirname, '../backups'),
    path.join(__dirname, '../certificados'),
  ];
  
  dirs.forEach(dir => {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
      console.log(`📁 Diretório criado: ${dir}`);
    }
  });

  // Perguntar configurações
  const host = await question('Host do PostgreSQL (padrão: localhost): ') || 'localhost';
  const port = parseInt(await question('Porta (padrão: 5432): ')) || 5432;
  const database = await question('Nome da base de dados (padrão: meusuperpro): ') || 'meusuperpro';
  const user = await question('Utilizador (padrão: postgres): ') || 'postgres';
  const password = await question('Password: ');

  if (!password) {
    console.log('❌ Password é obrigatória!');
    rl.close();
    return;
  }

  // Guardar configuração
  const configDir = path.join(__dirname, '../config');
  if (!fs.existsSync(configDir)) {
    fs.mkdirSync(configDir, { recursive: true });
  }

  const config = {
    host,
    port,
    database,
    user,
    password
  };

  fs.writeFileSync(
    path.join(configDir, 'database.json'),
    JSON.stringify(config, null, 2)
  );

  console.log('\n📁 Configuração guardada em: config/database.json');

  // Testar conexão
  const client = new Client({
    host,
    port,
    database: 'postgres', // Conectar à base postgres para criar a nova
    user,
    password,
  });

  try {
    console.log('\n🔄 A testar conexão...');
    await client.connect();
    console.log('✅ Conexão estabelecida!');

    // Verificar se a base de dados existe
    const dbCheck = await client.query(
      'SELECT 1 FROM pg_database WHERE datname = $1',
      [database]
    );

    if (dbCheck.rows.length === 0) {
      console.log(`\n🆕 A criar base de dados '${database}'...`);
      await client.query(`CREATE DATABASE "${database}"`);
      console.log('✅ Base de dados criada!');
    } else {
      console.log(`\nℹ️ Base de dados '${database}' já existe`);
    }

    await client.end();

    // Conectar à nova base de dados e criar tabelas
    const dbClient = new Client({
      host,
      port,
      database,
      user,
      password,
    });

    await dbClient.connect();
    console.log('\n🔄 A criar tabelas...');

    // Criar extensão UUID se não existir
    await dbClient.query('CREATE EXTENSION IF NOT EXISTS "uuid-ossp"');

    // Criar tabelas
    await dbClient.query(`
      -- Tabela de utilizadores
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

      -- Tabela de fornecedores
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

      -- Tabela de faturas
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

      -- Tabela de notas de crédito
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

      -- Tabela de utilização de notas de crédito
      CREATE TABLE IF NOT EXISTS notas_credito_utilizacao (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        nota_credito_id UUID REFERENCES notas_credito(id) ON DELETE CASCADE,
        fatura_id UUID REFERENCES faturas(id) ON DELETE CASCADE,
        valor_utilizado DECIMAL(12,2) NOT NULL,
        data_utilizacao TIMESTAMP DEFAULT NOW()
      );

      -- Tabela de funcionários
      CREATE TABLE IF NOT EXISTS funcionarios (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        nome VARCHAR(200) NOT NULL,
        email VARCHAR(100),
        telefone VARCHAR(20),
        cargo VARCHAR(100),
        ativo BOOLEAN DEFAULT TRUE,
        created_at TIMESTAMP DEFAULT NOW()
      );

      -- Tabela de auditoria
      CREATE TABLE IF NOT EXISTS auditoria (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        utilizador_id UUID REFERENCES utilizadores(id),
        acao VARCHAR(100) NOT NULL,
        detalhes JSONB,
        ip_address INET,
        user_agent TEXT,
        created_at TIMESTAMP DEFAULT NOW()
      );

      -- Índices
      CREATE INDEX IF NOT EXISTS idx_faturas_fornecedor ON faturas(fornecedor_id);
      CREATE INDEX IF NOT EXISTS idx_faturas_numero ON faturas(numero_fatura);
      CREATE INDEX IF NOT EXISTS idx_faturas_data ON faturas(data_emissao);
      CREATE INDEX IF NOT EXISTS idx_notas_credito_fornecedor ON notas_credito(fornecedor_id);
      CREATE INDEX IF NOT EXISTS idx_notas_credito_numero ON notas_credito(numero_nota);
      CREATE INDEX IF NOT EXISTS idx_auditoria_utilizador ON auditoria(utilizador_id);
      CREATE INDEX IF NOT EXISTS idx_auditoria_data ON auditoria(created_at);
    `);

    console.log('✅ Tabelas criadas!');

    // Criar admin padrão
    const bcrypt = require('bcryptjs');
    const adminPassword = await bcrypt.hash('admin123', 10);

    await dbClient.query(`
      INSERT INTO utilizadores (id, nome, is_admin, password_hash)
      VALUES ('00000000-0000-0000-0000-000000000000', 'Admin', TRUE, $1)
      ON CONFLICT (id) DO NOTHING
    `, [adminPassword]);

    console.log('✅ Utilizador Admin criado (password: admin123)');

    // Criar estado inicial do backup
    const backupStatusPath = path.join(__dirname, '../config/backup-status.json');
    const backupStatus = {
      ultimoBackup: null,
      proximoBackup: null,
      backupPendente: true,
    };
    fs.writeFileSync(backupStatusPath, JSON.stringify(backupStatus, null, 2));

    // Criar configuração da app
    const appConfigPath = path.join(__dirname, '../config/app-config.json');
    const appConfig = {
      backup_pasta: path.join(__dirname, '../backups'),
      primeira_execucao: false,
    };
    fs.writeFileSync(appConfigPath, JSON.stringify(appConfig, null, 2));

    await dbClient.end();

    console.log(`
╔══════════════════════════════════════════════════════════════╗
║                                                              ║
║              ✅ CONFIGURAÇÃO CONCLUÍDA!                      ║
║                                                              ║
╠══════════════════════════════════════════════════════════════╣
║  🗄️  Base de dados: ${database.padEnd(39)}║
║  👤 Admin: admin / admin123                                  ║
║                                                              ║
║  🚀 Para iniciar a aplicação:                                ║
║     npm run server                                           ║
║     ou                                                       ║
║     Iniciar-MeuSuperPro.bat                                  ║
║                                                              ║
╚══════════════════════════════════════════════════════════════╝
`);

  } catch (err) {
    console.error('\n❌ Erro:', err.message);
    console.log('\n💡 Verifique se:');
    console.log('   - O PostgreSQL está instalado e em execução');
    console.log('   - O utilizador e password estão corretos');
    console.log('   - A porta está correta');
  }

  rl.close();
}

setupDatabase();
