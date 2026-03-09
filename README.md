# Meu Super Pro v2.0

Sistema de gestão de faturas para supermercados com PostgreSQL, WebAuthn e Certificados Digitais.

## ⚠️ IMPORTANTE - COMO INICIAR

O sistema requer **DOIS processos** em execução simultânea:

### 1️⃣ Servidor Backend (Porta 3001)
```bash
npm run server
```

### 2️⃣ Frontend (Porta 5173) - EM OUTRO TERMINAL
```bash
npm run dev
```

---

## 🚀 Instruções de Instalação

### 1. Extrair o arquivo

```bash
tar -xzf meu-super-pro-v2.tar.gz
cd meu-super-main
```

### 2. Instalar dependências

```bash
npm install
```

### 3. Configurar PostgreSQL

**Opção A - Script automático:**
```bash
npm run setup-db
```

**Opção B - Manual:**
Edite o ficheiro `config/database.json` com as suas credenciais.

### 4. Iniciar o sistema

**ABRA DOIS TERMINAIS:**

**Terminal 1 - Servidor:**
```bash
npm run server
```

**Terminal 2 - Frontend:**
```bash
npm run dev
```

### 5. Aceder à aplicação

Abra o navegador em: http://localhost:5173

---

## 🪟 Windows - Ficheiros Batch

Use os ficheiros batch incluídos:

1. **Instalar.bat** - Instala dependências
2. **Iniciar-Servidor.bat** - Inicia o servidor backend
3. **Iniciar-MeuSuperPro.bat** - Inicia o frontend

**IMPORTANTE:** Execute o `Iniciar-Servidor.bat` PRIMEIRO, depois o `Iniciar-MeuSuperPro.bat`

---

## ❌ Erros Comuns

### "Servidor Não Disponível" / "ERR_CONNECTION_REFUSED"

**Causa:** O servidor backend não está em execução.

**Solução:**
1. Abra um terminal separado
2. Execute: `npm run server`
3. Aguarde ver "Servidor Iniciado"
4. Só depois execute `npm run dev` noutro terminal

### "Failed to resolve import react/jsx-dev-runtime"

**Causa:** Dependências não instaladas.

**Solução:**
```bash
npm install
```

### "Cannot find module"

**Solução:**
```bash
rm -rf node_modules
npm install
```

---

## 📋 Funcionalidades

### ✅ Novas Funcionalidades v2.0

1. **Validação de Faturas/Notas Duplicadas**
2. **Avença por Fornecedor Melhorada**
3. **Pagamento com Notas de Crédito**
4. **Confirmação ao Apagar**
5. **Backup Automático**
6. **Gestão de Funcionários**
7. **Campos Adicionais Fornecedores**
8. **Notas de Crédito Parciais**
9. **Importar Backup HTML**
10. **Relatórios PDF Completos**
11. **Alteração de Password**
12. **Setup Inicial**

---

## 🔧 Estrutura do Projeto

```
meu-super-main/
├── server/
│   └── index.js          # Servidor Express (porta 3001)
├── src/
│   ├── components/       # Componentes React
│   ├── types/            # Tipos TypeScript
│   └── main.tsx          # Entry point React
├── scripts/
│   └── setup-database.js # Configuração da BD
├── package.json
├── vite.config.ts
└── index.html
```

---

## 🔑 Credenciais Padrão

- **Utilizador:** Admin
- **Password:** admin123

---

## 📝 Comandos Úteis

```bash
# Verificar se servidor está em execução
node verificar-servidor.js

# Iniciar apenas servidor
npm run server

# Iniciar apenas frontend
npm run dev

# Iniciar ambos (se tiver concurrently)
npm start
```

---

## 📞 Suporte

Para questões ou problemas, consulte o código fonte.

## 📄 Licença

MIT
