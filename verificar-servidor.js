#!/usr/bin/env node
/**
 * Script para verificar se o servidor está em execução
 */

const http = require('http');

const options = {
  hostname: 'localhost',
  port: 3001,
  path: '/api/health',
  method: 'GET',
  timeout: 5000,
};

console.log('🔍 A verificar servidor em http://localhost:3001...\n');

const req = http.request(options, (res) => {
  let data = '';
  
  res.on('data', (chunk) => {
    data += chunk;
  });
  
  res.on('end', () => {
    try {
      const response = JSON.parse(data);
      console.log('✅ Servidor está em execução!');
      console.log(`   Status: ${response.status}`);
      console.log(`   Base de dados: ${response.database}`);
      console.log(`   Timestamp: ${response.timestamp}`);
      process.exit(0);
    } catch (e) {
      console.log('⚠️ Servidor respondeu mas com dados inválidos');
      process.exit(1);
    }
  });
});

req.on('error', (e) => {
  console.log('❌ Servidor NÃO está em execução!');
  console.log(`   Erro: ${e.message}`);
  console.log('\n💡 Para iniciar o servidor, execute:');
  console.log('   npm run server');
  console.log('\n   ou em Windows:');
  console.log('   Iniciar-Servidor.bat');
  process.exit(1);
});

req.on('timeout', () => {
  console.log('❌ Timeout - Servidor não respondeu a tempo');
  req.destroy();
  process.exit(1);
});

req.end();
