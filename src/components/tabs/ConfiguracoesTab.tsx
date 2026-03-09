import React, { useState, useEffect } from 'react';
import { Utilizador, DatabaseConfig, LicencaStatus, TipoLicenca, LICENCAS_CONFIG } from '../../types';

interface ConfiguracoesTabProps {
  utilizador: Utilizador;
}

const API_BASE = 'http://localhost:3001/api';

export default function ConfiguracoesTab({ utilizador }: ConfiguracoesTabProps) {
  const [dbConfig, setDbConfig] = useState<Partial<DatabaseConfig>>({});
  const [utilizadores, setUtilizadores] = useState<Utilizador[]>([]);
  const [backups, setBackups] = useState<any[]>([]);
  const [backupStatus, setBackupStatus] = useState<any>(null);
  const [showDbForm, setShowDbForm] = useState(false);
  const [showUserForm, setShowUserForm] = useState(false);
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [showAdminPasswordForm, setShowAdminPasswordForm] = useState(false);
  const [showBackupPastaForm, setShowBackupPastaForm] = useState(false);
  const [realizandoBackup, setRealizandoBackup] = useState(false);
  const [importandoHTML, setImportandoHTML] = useState(false);
  
  // Form DB
  const [host, setHost] = useState('');
  const [port, setPort] = useState('5432');
  const [database, setDatabase] = useState('');
  const [user, setUser] = useState('');
  const [password, setPassword] = useState('');
  
  // Form User
  const [novoUserNome, setNovoUserNome] = useState('');
  const [novoUserEmail, setNovoUserEmail] = useState('');
  const [novoUserPassword, setNovoUserPassword] = useState('');
  const [novoUserAdmin, setNovoUserAdmin] = useState(false);
  
  // Form Password (própria)
  const [passwordAtual, setPasswordAtual] = useState('');
  const [novaPassword, setNovaPassword] = useState('');
  const [confirmarPassword, setConfirmarPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState('');
  
  // Form Admin Password (alterar de outros utilizadores)
  const [userSelecionado, setUserSelecionado] = useState('');
  const [novaPasswordAdmin, setNovaPasswordAdmin] = useState('');
  const [confirmarPasswordAdmin, setConfirmarPasswordAdmin] = useState('');
  const [adminPasswordError, setAdminPasswordError] = useState('');
  const [adminPasswordSuccess, setAdminPasswordSuccess] = useState('');
  
  // Form Backup Pasta
  const [pastaBackup, setPastaBackup] = useState('');
  
  // Licença
  const [licencaStatus, setLicencaStatus] = useState<LicencaStatus | null>(null);
  const [licencaGerada, setLicencaGerada] = useState<any>(null);
  const [codigoAtivacao, setCodigoAtivacao] = useState('');
  const [gerandoLicenca, setGerandoLicenca] = useState(false);
  const [ativandoLicenca, setAtivandoLicenca] = useState(false);

  useEffect(() => {
    loadData();
    loadLicencaStatus();
  }, []);

  const loadData = async () => {
    try {
      const [configRes, usersRes, backupsRes, statusRes] = await Promise.all([
        fetch(`${API_BASE}/config/database`),
        fetch(`${API_BASE}/utilizadores`),
        fetch(`${API_BASE}/backup/listar`),
        fetch(`${API_BASE}/backup/status`),
      ]);
      
      const config = await configRes.json();
      setDbConfig(config);
      setHost(config.host);
      setPort(config.port.toString());
      setDatabase(config.database);
      setUser(config.user);
      
      setUtilizadores(await usersRes.json());
      setBackups(await backupsRes.json());
      const status = await statusRes.json();
      setBackupStatus(status);
      setPastaBackup(status.pastaBackup || '');
    } catch (err) {
      console.error('Erro ao carregar dados:', err);
    }
  };
  
  const loadLicencaStatus = async () => {
    try {
      const response = await fetch(`${API_BASE}/licenca/status`);
      const data = await response.json();
      setLicencaStatus(data);
    } catch (err) {
      console.error('Erro ao carregar status da licença:', err);
    }
  };
  
  const gerarLicenca = async (tipo: TipoLicenca) => {
    setGerandoLicenca(true);
    try {
      const response = await fetch(`${API_BASE}/licenca/gerar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tipo }),
      });
      
      const data = await response.json();
      if (data.sucesso) {
        setLicencaGerada(data.licenca);
        loadLicencaStatus();
      } else {
        alert('❌ Erro: ' + data.erro);
      }
    } catch (err) {
      alert('❌ Erro ao gerar licença');
    } finally {
      setGerandoLicenca(false);
    }
  };
  
  const ativarLicenca = async () => {
    if (!codigoAtivacao.trim()) {
      alert('⚠️ Introduza o código de licença');
      return;
    }
    
    setAtivandoLicenca(true);
    try {
      const response = await fetch(`${API_BASE}/licenca/ativar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ codigo: codigoAtivacao }),
      });
      
      const data = await response.json();
      if (data.sucesso) {
        alert('✅ ' + data.mensagem);
        setCodigoAtivacao('');
        loadLicencaStatus();
      } else {
        alert('❌ Erro: ' + data.erro);
      }
    } catch (err) {
      alert('❌ Erro ao ativar licença');
    } finally {
      setAtivandoLicenca(false);
    }
  };

  const salvarDbConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    
    try {
      const response = await fetch(`${API_BASE}/config/database`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          host,
          port: parseInt(port),
          database,
          user,
          password,
        }),
      });

      if (response.ok) {
        alert('✅ Configuração guardada! Reinicie a aplicação.');
        setShowDbForm(false);
      } else {
        const data = await response.json();
        alert('❌ Erro: ' + data.erro);
      }
    } catch (err) {
      alert('❌ Erro ao guardar configuração');
    }
  };

  const criarUtilizador = async (e: React.FormEvent) => {
    e.preventDefault();
    
    try {
      const response = await fetch(`${API_BASE}/utilizadores`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nome: novoUserNome,
          email: novoUserEmail,
          password: novoUserPassword,
          isAdmin: novoUserAdmin,
        }),
      });

      if (response.ok) {
        alert('✅ Utilizador criado!');
        setShowUserForm(false);
        resetUserForm();
        loadData();
      } else {
        const data = await response.json();
        alert('❌ Erro: ' + data.erro);
      }
    } catch (err) {
      alert('❌ Erro ao criar utilizador');
    }
  };

  const resetUserForm = () => {
    setNovoUserNome('');
    setNovoUserEmail('');
    setNovoUserPassword('');
    setNovoUserAdmin(false);
  };

  // Alterar própria password
  const alterarPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError('');
    setPasswordSuccess('');
    
    if (novaPassword !== confirmarPassword) {
      setPasswordError('❌ As passwords não coincidem!');
      return;
    }
    
    if (novaPassword.length < 6) {
      setPasswordError('❌ A nova password deve ter pelo menos 6 caracteres!');
      return;
    }
    
    try {
      const response = await fetch(`${API_BASE}/auth/alterar-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: utilizador.id,
          passwordAtual,
          novaPassword,
        }),
      });

      const data = await response.json();

      if (response.ok) {
        setPasswordSuccess('✅ Password alterada com sucesso!');
        setPasswordAtual('');
        setNovaPassword('');
        setConfirmarPassword('');
        setTimeout(() => setShowPasswordForm(false), 2000);
      } else {
        setPasswordError('❌ ' + data.erro);
      }
    } catch (err) {
      setPasswordError('❌ Erro ao alterar password');
    }
  };

  // Admin alterar password de outro utilizador
  const alterarPasswordAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminPasswordError('');
    setAdminPasswordSuccess('');
    
    if (!userSelecionado) {
      setAdminPasswordError('❌ Selecione um utilizador!');
      return;
    }
    
    if (novaPasswordAdmin !== confirmarPasswordAdmin) {
      setAdminPasswordError('❌ As passwords não coincidem!');
      return;
    }
    
    if (novaPasswordAdmin.length < 6) {
      setAdminPasswordError('❌ A nova password deve ter pelo menos 6 caracteres!');
      return;
    }
    
    try {
      const response = await fetch(`${API_BASE}/auth/admin/alterar-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: userSelecionado,
          novaPassword: novaPasswordAdmin,
        }),
      });

      const data = await response.json();

      if (response.ok) {
        setAdminPasswordSuccess('✅ Password alterada com sucesso!');
        setUserSelecionado('');
        setNovaPasswordAdmin('');
        setConfirmarPasswordAdmin('');
        setTimeout(() => setShowAdminPasswordForm(false), 2000);
      } else {
        setAdminPasswordError('❌ ' + data.erro);
      }
    } catch (err) {
      setAdminPasswordError('❌ Erro ao alterar password');
    }
  };

  const salvarPastaBackup = async (e: React.FormEvent) => {
    e.preventDefault();
    
    try {
      const response = await fetch(`${API_BASE}/backup/pasta`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pasta: pastaBackup }),
      });

      if (response.ok) {
        alert('✅ Pasta de backup configurada!');
        setShowBackupPastaForm(false);
        loadData();
      } else {
        const data = await response.json();
        alert('❌ Erro: ' + data.erro);
      }
    } catch (err) {
      alert('❌ Erro ao configurar pasta');
    }
  };

  const realizarBackupManual = async () => {
    setRealizandoBackup(true);
    try {
      const response = await fetch(`${API_BASE}/backup/realizar`, {
        method: 'POST',
      });
      const data = await response.json();
      
      if (data.sucesso) {
        alert('✅ Backup realizado com sucesso!\nFicheiro: ' + data.ficheiro);
        loadData();
      } else {
        alert('❌ Erro: ' + data.erro);
      }
    } catch (err) {
      alert('❌ Erro ao realizar backup');
    } finally {
      setRealizandoBackup(false);
    }
  };

  const exportarBackup = async () => {
    try {
      const response = await fetch(`${API_BASE}/backup/export`);
      const data = await response.json();
      
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `meu-super-pro-backup-${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      
      alert('✅ Backup exportado!');
    } catch (err) {
      alert('❌ Erro ao exportar backup');
    }
  };

  const importarBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const msg = '⚠️ ATENÇÃO!\n\n' +
                'Esta ação irá SUBSTITUIR todos os dados existentes.\n' +
                'Tem a certeza que deseja continuar?';
    
    if (!confirm(msg)) {
      e.target.value = '';
      return;
    }

    try {
      const text = await file.text();
      const data = JSON.parse(text);
      
      const response = await fetch(`${API_BASE}/backup/import`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dados: data.dados }),
      });

      if (response.ok) {
        alert('✅ Backup importado com sucesso!');
        loadData();
      } else {
        const result = await response.json();
        alert('❌ Erro: ' + result.erro);
      }
    } catch (err) {
      alert('❌ Erro ao importar backup');
    } finally {
      e.target.value = '';
    }
  };

  const importarBackupHTML = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setImportandoHTML(true);
    
    try {
      const htmlContent = await file.text();
      
      const response = await fetch(`${API_BASE}/backup/import-html`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ htmlContent }),
      });

      const data = await response.json();

      if (data.sucesso) {
        const { funcionarios = [], fornecedores = [], faturas = [], notasCredito = [] } = data.dados || {};
        
        const totalDados = funcionarios.length + fornecedores.length + faturas.length + notasCredito.length;
        
        if (totalDados === 0) {
          alert('ℹ️ Não foram encontrados dados no ficheiro HTML.');
          setImportandoHTML(false);
          e.target.value = '';
          return;
        }
        
        const mensagem = `Foram encontrados os seguintes dados no ficheiro HTML:\n\n` +
          `🏢 Fornecedores: ${fornecedores.length}\n` +
          `👥 Funcionários: ${funcionarios.length}\n` +
          `📝 Faturas: ${faturas.length}\n` +
          `📄 Notas de Crédito: ${notasCredito.length}\n\n` +
          `Deseja importar todos estes dados?`;
        
        const confirmar = confirm(mensagem);
        
        if (confirmar) {
          const responseConfirm = await fetch(`${API_BASE}/backup/import-html-confirmar`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ dados: data.dados }),
          });
          
          if (responseConfirm.ok) {
            const resultado = await responseConfirm.json();
            alert('✅ ' + resultado.mensagem);
          } else {
            alert('❌ Erro ao importar dados');
          }
        }
      } else {
        alert('❌ Erro ao processar ficheiro HTML: ' + data.erro);
      }
    } catch (err) {
      alert('❌ Erro ao importar ficheiro HTML');
    } finally {
      setImportandoHTML(false);
      e.target.value = '';
    }
  };

  const inicializarDB = async () => {
    const msg = '⚠️ ATENÇÃO!\n\n' +
                'Isto irá criar/alterar as tabelas na base de dados.\n' +
                'Dados existentes não serão apagados.\n\n' +
                'Deseja continuar?';
    
    if (!confirm(msg)) return;

    try {
      const response = await fetch(`${API_BASE}/db/init`, {
        method: 'POST',
      });

      if (response.ok) {
        alert('✅ Base de dados inicializada!');
      } else {
        const data = await response.json();
        alert('❌ Erro: ' + data.erro);
      }
    } catch (err) {
      alert('❌ Erro ao inicializar base de dados');
    }
  };

  const formatarTamanho = (bytes: number) => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  };

  const diasDesdeBackup = () => {
    if (!backupStatus?.ultimoBackup) return null;
    const ultimo = new Date(backupStatus.ultimoBackup);
    const agora = new Date();
    return Math.floor((agora.getTime() - ultimo.getTime()) / (1000 * 60 * 60 * 24));
  };

  const dias = diasDesdeBackup();
  const backupAtrasado = dias === null || dias >= 3;

  if (!utilizador.is_admin) {
    return (
      <div style={styles.container}>
        <div style={styles.accessDenied}>
          <h2>⛔ Acesso Negado</h2>
          <p>Apenas administradores podem aceder às configurações.</p>
        </div>
      </div>
    );
  }

  return (
    <div style={styles.container}>
      <h2 style={styles.title}>⚙️ Configurações</h2>

      {/* Estado do Backup */}
      <div style={{...styles.card, background: backupAtrasado ? '#fff3cd' : '#d4edda'}}>
        <h3 style={styles.cardTitle}>💾 Estado do Backup</h3>
        
        <div style={styles.backupStatus}>
          <div>
            <p><strong>Último backup:</strong> {backupStatus?.ultimoBackup 
              ? new Date(backupStatus.ultimoBackup).toLocaleString('pt-PT')
              : 'Nunca'}</p>
            {dias !== null && <p><strong>Dias desde último backup:</strong> {dias}</p>}
            {backupStatus?.pastaBackup && (
              <p><strong>Pasta:</strong> {backupStatus.pastaBackup}</p>
            )}
          </div>
          
          <div style={styles.backupActions}>
            <button 
              onClick={realizarBackupManual} 
              style={styles.buttonBackup}
              disabled={realizandoBackup}
            >
              {realizandoBackup ? '🔄 A realizar...' : '💾 Backup Agora'}
            </button>
          </div>
        </div>

        {backupAtrasado && (
          <div style={styles.backupWarning}>
            ⚠️ <strong>Backup obrigatório!</strong> Já passaram {dias || 'vários'} dias desde o último backup.
          </div>
        )}

        {/* Configurar Pasta de Backup */}
        <div style={styles.backupConfigSection}>
          <button 
            onClick={() => setShowBackupPastaForm(!showBackupPastaForm)}
            style={styles.buttonSecondary}
          >
            📁 Configurar Pasta de Backup
          </button>
          
          {showBackupPastaForm && (
            <form onSubmit={salvarPastaBackup} style={styles.pastaForm}>
              <input
                type="text"
                style={styles.input}
                value={pastaBackup}
                onChange={(e) => setPastaBackup(e.target.value)}
                placeholder="C:\\Backups\\MeuSuperPro"
                required
              />
              <button type="submit" style={styles.buttonSmallSuccess}>
                💾 Guardar
              </button>
            </form>
          )}
        </div>

        {/* Lista de Backups */}
        {backups.length > 0 && (
          <div style={styles.backupsList}>
            <h4>Backups Disponíveis:</h4>
            {backups.slice(0, 5).map((backup, index) => (
              <div key={index} style={styles.backupItem}>
                <span>{backup.nome}</span>
                <span style={styles.backupInfo}>
                  {new Date(backup.data).toLocaleDateString('pt-PT')} - {formatarTamanho(backup.tamanho)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Base de Dados */}
      <div style={styles.card}>
        <div style={styles.cardHeader}>
          <h3 style={styles.cardTitle}>🗄️ Base de Dados PostgreSQL</h3>
          <button onClick={() => setShowDbForm(!showDbForm)} style={styles.buttonSecondary}>
            {showDbForm ? 'Cancelar' : 'Editar'}
          </button>
        </div>

        {showDbForm ? (
          <form onSubmit={salvarDbConfig}>
            <div style={styles.formGrid}>
              <div style={styles.formGroup}>
                <label style={styles.label}>Host</label>
                <input
                  type="text"
                  style={styles.input}
                  value={host}
                  onChange={(e) => setHost(e.target.value)}
                  required
                />
              </div>
              <div style={styles.formGroup}>
                <label style={styles.label}>Porta</label>
                <input
                  type="number"
                  style={styles.input}
                  value={port}
                  onChange={(e) => setPort(e.target.value)}
                  required
                />
              </div>
              <div style={styles.formGroup}>
                <label style={styles.label}>Base de Dados</label>
                <input
                  type="text"
                  style={styles.input}
                  value={database}
                  onChange={(e) => setDatabase(e.target.value)}
                  required
                />
              </div>
              <div style={styles.formGroup}>
                <label style={styles.label}>Utilizador</label>
                <input
                  type="text"
                  style={styles.input}
                  value={user}
                  onChange={(e) => setUser(e.target.value)}
                  required
                />
              </div>
              <div style={styles.formGroup}>
                <label style={styles.label}>Password</label>
                <input
                  type="password"
                  style={styles.input}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
            </div>
            <button type="submit" style={styles.buttonPrimary}>
              💾 Guardar Configuração
            </button>
          </form>
        ) : (
          <div style={styles.infoGrid}>
            <div><strong>Host:</strong> {dbConfig.host}</div>
            <div><strong>Porta:</strong> {dbConfig.port}</div>
            <div><strong>Base de Dados:</strong> {dbConfig.database}</div>
            <div><strong>Utilizador:</strong> {dbConfig.user}</div>
          </div>
        )}

        <div style={styles.actions}>
          <button onClick={inicializarDB} style={styles.buttonWarning}>
            🔄 Inicializar Tabelas
          </button>
        </div>
      </div>

      {/* Utilizadores */}
      <div style={styles.card}>
        <div style={styles.cardHeader}>
          <h3 style={styles.cardTitle}>👥 Gestão de Utilizadores</h3>
          <button onClick={() => setShowUserForm(!showUserForm)} style={styles.buttonSecondary}>
            {showUserForm ? 'Cancelar' : '➕ Novo'}
          </button>
        </div>

        {showUserForm && (
          <form onSubmit={criarUtilizador} style={styles.formNovoUser}>
            <div style={styles.formGrid}>
              <div style={styles.formGroup}>
                <label style={styles.label}>Nome</label>
                <input
                  type="text"
                  style={styles.input}
                  value={novoUserNome}
                  onChange={(e) => setNovoUserNome(e.target.value)}
                  required
                />
              </div>
              <div style={styles.formGroup}>
                <label style={styles.label}>Email</label>
                <input
                  type="email"
                  style={styles.input}
                  value={novoUserEmail}
                  onChange={(e) => setNovoUserEmail(e.target.value)}
                />
              </div>
              <div style={styles.formGroup}>
                <label style={styles.label}>Password</label>
                <input
                  type="password"
                  style={styles.input}
                  value={novoUserPassword}
                  onChange={(e) => setNovoUserPassword(e.target.value)}
                  required
                />
              </div>
            </div>
            <div style={styles.checkboxGroup}>
              <input
                type="checkbox"
                id="isAdmin"
                checked={novoUserAdmin}
                onChange={(e) => setNovoUserAdmin(e.target.checked)}
              />
              <label htmlFor="isAdmin">Administrador</label>
            </div>
            <button type="submit" style={styles.buttonSuccess}>
              💾 Criar Utilizador
            </button>
          </form>
        )}

        <div style={styles.usersList}>
          {utilizadores.map(u => (
            <div key={u.id} style={styles.userItem}>
              <span>{u.nome}</span>
              {u.is_admin && <span style={styles.adminBadge}>👑 Admin</span>}
              {u.webauthn_enabled && <span style={styles.webauthnBadge}>🔐 WebAuthn</span>}
            </div>
          ))}
        </div>
      </div>

      {/* Alterar Password (Própria) */}
      <div style={styles.card}>
        <div style={styles.cardHeader}>
          <h3 style={styles.cardTitle}>🔑 Alterar a Minha Password</h3>
          <button onClick={() => setShowPasswordForm(!showPasswordForm)} style={styles.buttonSecondary}>
            {showPasswordForm ? 'Cancelar' : '✏️ Alterar'}
          </button>
        </div>

        {showPasswordForm && (
          <form onSubmit={alterarPassword} style={styles.formNovoUser}>
            {passwordError && <div style={styles.errorBox}>{passwordError}</div>}
            {passwordSuccess && <div style={styles.successBox}>{passwordSuccess}</div>}
            
            <div style={styles.formGrid}>
              <div style={styles.formGroup}>
                <label style={styles.label}>Password Atual</label>
                <input
                  type="password"
                  style={styles.input}
                  value={passwordAtual}
                  onChange={(e) => setPasswordAtual(e.target.value)}
                  required
                />
              </div>
              <div style={styles.formGroup}>
                <label style={styles.label}>Nova Password</label>
                <input
                  type="password"
                  style={styles.input}
                  value={novaPassword}
                  onChange={(e) => setNovaPassword(e.target.value)}
                  required
                  minLength={6}
                />
              </div>
              <div style={styles.formGroup}>
                <label style={styles.label}>Confirmar Nova Password</label>
                <input
                  type="password"
                  style={styles.input}
                  value={confirmarPassword}
                  onChange={(e) => setConfirmarPassword(e.target.value)}
                  required
                />
              </div>
            </div>
            <button type="submit" style={styles.buttonSuccess}>
              🔑 Alterar Password
            </button>
          </form>
        )}
      </div>

      {/* Admin - Alterar Password de Outros Utilizadores */}
      <div style={{...styles.card, border: '2px solid #9c27b0'}}>
        <div style={styles.cardHeader}>
          <h3 style={{...styles.cardTitle, color: '#9c27b0'}}>👑 Admin - Alterar Password de Utilizadores</h3>
          <button onClick={() => setShowAdminPasswordForm(!showAdminPasswordForm)} style={styles.buttonSecondary}>
            {showAdminPasswordForm ? 'Cancelar' : '✏️ Alterar'}
          </button>
        </div>

        <p style={styles.adminInfo}>
          ⚠️ Como administrador, pode alterar a password de qualquer utilizador sem precisar da password atual.
        </p>

        {showAdminPasswordForm && (
          <form onSubmit={alterarPasswordAdmin} style={{...styles.formNovoUser, background: '#f3e5f5'}}>
            {adminPasswordError && <div style={styles.errorBox}>{adminPasswordError}</div>}
            {adminPasswordSuccess && <div style={styles.successBox}>{adminPasswordSuccess}</div>}
            
            <div style={styles.formGrid}>
              <div style={styles.formGroup}>
                <label style={styles.label}>Selecionar Utilizador *</label>
                <select
                  style={styles.select}
                  value={userSelecionado}
                  onChange={(e) => setUserSelecionado(e.target.value)}
                  required
                >
                  <option value="">-- Selecione um utilizador --</option>
                  {utilizadores.map(u => (
                    <option key={u.id} value={u.id}>
                      {u.nome} {u.is_admin ? '(Admin)' : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div style={styles.formGroup}>
                <label style={styles.label}>Nova Password *</label>
                <input
                  type="password"
                  style={styles.input}
                  value={novaPasswordAdmin}
                  onChange={(e) => setNovaPasswordAdmin(e.target.value)}
                  required
                  minLength={6}
                  placeholder="Mínimo 6 caracteres"
                />
              </div>
              <div style={styles.formGroup}>
                <label style={styles.label}>Confirmar Nova Password *</label>
                <input
                  type="password"
                  style={styles.input}
                  value={confirmarPasswordAdmin}
                  onChange={(e) => setConfirmarPasswordAdmin(e.target.value)}
                  required
                  placeholder="Repita a nova password"
                />
              </div>
            </div>
            <button type="submit" style={{...styles.buttonSuccess, background: '#9c27b0'}}>
              👑 Alterar Password do Utilizador
            </button>
          </form>
        )}
      </div>

      {/* Backup e Restauração */}
      <div style={styles.card}>
        <h3 style={styles.cardTitle}>💾 Backup e Restauração</h3>
        
        <div style={styles.backupActionsGrid}>
          <button onClick={exportarBackup} style={styles.buttonPrimary}>
            📥 Exportar Backup
          </button>
          
          <label style={styles.fileInputLabel}>
            📤 Importar Backup
            <input
              type="file"
              accept=".json"
              onChange={importarBackup}
              style={styles.fileInput}
            />
          </label>
        </div>

        <div style={styles.htmlImportSection}>
          <h4>📄 Importar de HTML (outro programa)</h4>
          <p style={styles.htmlImportInfo}>
            Importe todos os dados (fornecedores, funcionários, faturas e notas de crédito) de ficheiros HTML gerados por outro programa.
          </p>
          <label style={styles.fileInputLabel}>
            {importandoHTML ? '🔄 A importar...' : '📄 Importar HTML'}
            <input
              type="file"
              accept=".html,.htm"
              onChange={importarBackupHTML}
              style={styles.fileInput}
              disabled={importandoHTML}
            />
          </label>
        </div>

        <div style={styles.backupInfo}>
          <p>ℹ️ <strong>Informações importantes:</strong></p>
          <ul style={styles.list}>
            <li>Os backups são realizados automaticamente a cada 3 dias</li>
            <li>Os backups incluem: utilizadores, fornecedores, faturas, notas de crédito e funcionários</li>
            <li>A importação de backup JSON <strong>substitui todos os dados existentes</strong></li>
            <li>A importação HTML adiciona fornecedores, funcionários, faturas e notas de crédito</li>
          </ul>
        </div>
      </div>

      {/* Gestão de Licenças */}
      <div style={styles.card}>
        <h3 style={styles.cardTitle}>🔐 Gestão de Licenças</h3>
        
        {/* Estado Atual da Licença */}
        <div style={{
          ...styles.licencaStatusBox,
          backgroundColor: licencaStatus?.valida 
            ? (licencaStatus.estado === 'prestes_expirar' ? '#fff3cd' : '#d4edda')
            : '#f8d7da'
        }}>
          <h4 style={styles.licencaStatusTitle}>
            {licencaStatus?.valida 
              ? (licencaStatus.estado === 'prestes_expirar' ? '⚠️ Licença Prestes a Expirar' : '✅ Licença Ativa')
              : '❌ Licença Inválida ou Expirada'
            }
          </h4>
          {licencaStatus?.temLicenca ? (
            <div style={styles.licencaInfo}>
              <p><strong>Tipo:</strong> {licencaStatus.nome}</p>
              <p><strong>Dias restantes:</strong> {licencaStatus.diasRestantes}</p>
              {licencaStatus.dataExpiracao && (
                <p><strong>Expira em:</strong> {new Date(licencaStatus.dataExpiracao).toLocaleDateString('pt-PT')}</p>
              )}
              <p><strong>Módulos permitidos:</strong></p>
              <div style={styles.modulosList}>
                {licencaStatus.modulos?.map((modulo, idx) => (
                  <span key={idx} style={styles.moduloTag}>
                    {modulo === 'faturas' && '📝 Faturas'}
                    {modulo === 'pagamentos' && '💳 Pagamentos'}
                    {modulo === 'notas-credito' && '📄 Notas de Crédito'}
                    {modulo === 'fornecedores' && '🏢 Fornecedores'}
                    {modulo === 'relatorios' && '📊 Relatórios'}
                    {modulo === 'banco-horas' && '⏱️ Banco de Horas'}
                  </span>
                ))}
              </div>
            </div>
          ) : (
            <p style={styles.licencaWarning}>Nenhuma licença ativa. Gere uma nova licença abaixo.</p>
          )}
        </div>

        {/* Gerar Nova Licença */}
        <div style={styles.licencaSection}>
          <h4 style={styles.licencaSectionTitle}>🆕 Gerar Nova Licença</h4>
          <div style={styles.licencaButtons}>
            <button 
              onClick={() => gerarLicenca('teste')} 
              style={{...styles.licencaButton, backgroundColor: '#6c757d'}}
              disabled={gerandoLicenca}
            >
              {gerandoLicenca ? '🔄 A gerar...' : '🧪 Teste (1 mês)'}
            </button>
            <button 
              onClick={() => gerarLicenca('basico')} 
              style={{...styles.licencaButton, backgroundColor: '#17a2b8'}}
              disabled={gerandoLicenca}
            >
              {gerandoLicenca ? '🔄 A gerar...' : '🔷 Básico (3 meses)'}
            </button>
            <button 
              onClick={() => gerarLicenca('intermedio')} 
              style={{...styles.licencaButton, backgroundColor: '#fd7e14'}}
              disabled={gerandoLicenca}
            >
              {gerandoLicenca ? '🔄 A gerar...' : '🔶 Intermédio (6 meses)'}
            </button>
            <button 
              onClick={() => gerarLicenca('pro')} 
              style={{...styles.licencaButton, backgroundColor: '#28a745'}}
              disabled={gerandoLicenca}
            >
              {gerandoLicenca ? '🔄 A gerar...' : '💎 PRO (1 ano)'}
            </button>
          </div>
          
          {/* Licença Gerada */}
          {licencaGerada && (
            <div style={styles.licencaGeradaBox}>
              <h5 style={styles.licencaGeradaTitle}>✅ Licença Gerada com Sucesso!</h5>
              <div style={styles.licencaCodigoBox}>
                <label style={styles.licencaCodigoLabel}>Código da Licença:</label>
                <input 
                  type="text" 
                  value={licencaGerada.codigo} 
                  readOnly 
                  style={styles.licencaCodigoInput}
                />
                <button 
                  onClick={() => navigator.clipboard.writeText(licencaGerada.codigo)}
                  style={styles.licencaCopyButton}
                >
                  📋 Copiar
                </button>
              </div>
              <div style={styles.licencaDetalhes}>
                <p><strong>Tipo:</strong> {licencaGerada.nome}</p>
                <p><strong>Válida por:</strong> {licencaGerada.diasValidade} dias</p>
                <p><strong>Ativada em:</strong> {new Date(licencaGerada.dataAtivacao).toLocaleDateString('pt-PT')}</p>
                <p><strong>Expira em:</strong> {new Date(licencaGerada.dataExpiracao).toLocaleDateString('pt-PT')}</p>
              </div>
            </div>
          )}
        </div>

        {/* Ativar Licença */}
        <div style={styles.licencaSection}>
          <h4 style={styles.licencaSectionTitle}>🔓 Ativar Licença</h4>
          <div style={styles.licencaAtivarBox}>
            <input
              type="text"
              placeholder="Introduza o código de licença (ex: MSP-XXXXX-XXXXX-XXXXX)"
              value={codigoAtivacao}
              onChange={(e) => setCodigoAtivacao(e.target.value)}
              style={styles.licencaAtivarInput}
            />
            <button 
              onClick={ativarLicenca} 
              style={styles.licencaAtivarButton}
              disabled={ativandoLicenca}
            >
              {ativandoLicenca ? '🔄 A ativar...' : '🔓 Ativar Licença'}
            </button>
          </div>
        </div>

        {/* Informações sobre Tipos de Licença */}
        <div style={styles.licencaInfoBox}>
          <h4 style={styles.licencaSectionTitle}>📋 Tipos de Licença</h4>
          <div style={styles.licencaTiposGrid}>
            <div style={styles.licencaTipoCard}>
              <h5 style={styles.licencaTipoTitle}>🧪 Teste (1 mês)</h5>
              <ul style={styles.licencaTipoList}>
                <li>✅ Faturas</li>
                <li>✅ Pagamentos</li>
                <li>❌ Notas de Crédito</li>
                <li>❌ Fornecedores</li>
                <li>❌ Relatórios</li>
                <li>❌ Banco de Horas</li>
              </ul>
            </div>
            <div style={styles.licencaTipoCard}>
              <h5 style={styles.licencaTipoTitle}>🔷 Básico (3 meses)</h5>
              <ul style={styles.licencaTipoList}>
                <li>✅ Faturas</li>
                <li>✅ Pagamentos</li>
                <li>✅ Notas de Crédito</li>
                <li>❌ Fornecedores</li>
                <li>❌ Relatórios</li>
                <li>❌ Banco de Horas</li>
              </ul>
            </div>
            <div style={styles.licencaTipoCard}>
              <h5 style={styles.licencaTipoTitle}>🔶 Intermédio (6 meses)</h5>
              <ul style={styles.licencaTipoList}>
                <li>✅ Faturas</li>
                <li>✅ Pagamentos</li>
                <li>✅ Notas de Crédito</li>
                <li>✅ Fornecedores</li>
                <li>❌ Relatórios</li>
                <li>❌ Banco de Horas</li>
              </ul>
            </div>
            <div style={styles.licencaTipoCard}>
              <h5 style={styles.licencaTipoTitle}>💎 PRO (1 ano)</h5>
              <ul style={styles.licencaTipoList}>
                <li>✅ Faturas</li>
                <li>✅ Pagamentos</li>
                <li>✅ Notas de Crédito</li>
                <li>✅ Fornecedores</li>
                <li>✅ Relatórios</li>
                <li>✅ Banco de Horas</li>
              </ul>
            </div>
          </div>
        </div>

        <div style={styles.licencaSuporte}>
          <p><strong>📞 Suporte:</strong></p>
          <p>📧 E-mail: maike.lopes.7@gmail.com</p>
          <p>📱 Telefone: 964689412</p>
        </div>
      </div>

      {/* Informações */}
      <div style={styles.infoBox}>
        <h4>ℹ️ Informações do Sistema</h4>
        <p><strong>Versão:</strong> 3.1 </p>
        <p><strong>Stack:</strong> Electron + React + PostgreSQL</p>
        <p><strong>Segurança:</strong> WebAuthn + Certificados Digitais</p>
        <p><strong>Conformidade:</strong> Legislação portuguesa (DL 363/2010)</p>
      </div>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    animation: 'fadeIn 0.3s ease-out',
  },
  title: {
    color: 'white',
    marginBottom: '20px',
  },
  accessDenied: {
    background: 'white',
    padding: '40px',
    borderRadius: '12px',
    textAlign: 'center',
    color: '#e74c3c',
  },
  card: {
    background: 'white',
    borderRadius: '12px',
    padding: '25px',
    marginBottom: '20px',
    boxShadow: '0 4px 15px rgba(0,0,0,0.1)',
  },
  cardHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '20px',
  },
  cardTitle: {
    margin: 0,
    color: '#333',
  },
  adminInfo: {
    fontSize: '13px',
    color: '#666',
    marginBottom: '15px',
    fontStyle: 'italic',
  },
  buttonPrimary: {
    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
    color: 'white',
    border: 'none',
    padding: '10px 20px',
    borderRadius: '8px',
    cursor: 'pointer',
    fontSize: '14px',
    fontWeight: 600,
  },
  buttonSecondary: {
    background: '#ecf0f1',
    color: '#333',
    border: 'none',
    padding: '8px 16px',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '13px',
  },
  buttonSuccess: {
    background: '#27ae60',
    color: 'white',
    border: 'none',
    padding: '10px 20px',
    borderRadius: '8px',
    cursor: 'pointer',
    fontSize: '14px',
    fontWeight: 600,
  },
  buttonSmallSuccess: {
    background: '#27ae60',
    color: 'white',
    border: 'none',
    padding: '8px 16px',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '13px',
  },
  buttonBackup: {
    background: '#27ae60',
    color: 'white',
    border: 'none',
    padding: '12px 24px',
    borderRadius: '8px',
    cursor: 'pointer',
    fontSize: '14px',
    fontWeight: 600,
  },
  buttonWarning: {
    background: '#f39c12',
    color: 'white',
    border: 'none',
    padding: '10px 20px',
    borderRadius: '8px',
    cursor: 'pointer',
    fontSize: '14px',
    marginTop: '15px',
  },
  backupStatus: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '15px',
  },
  backupActions: {
    display: 'flex',
    gap: '10px',
  },
  backupWarning: {
    background: '#f8d7da',
    color: '#721c24',
    padding: '12px',
    borderRadius: '6px',
    marginTop: '15px',
  },
  backupConfigSection: {
    marginTop: '15px',
    paddingTop: '15px',
    borderTop: '1px solid #e0e0e0',
  },
  pastaForm: {
    display: 'flex',
    gap: '10px',
    marginTop: '10px',
  },
  backupsList: {
    marginTop: '20px',
    paddingTop: '15px',
    borderTop: '1px solid #e0e0e0',
  },
  backupItem: {
    display: 'flex',
    justifyContent: 'space-between',
    padding: '8px',
    background: '#f8f9fa',
    borderRadius: '4px',
    marginBottom: '5px',
    fontSize: '13px',
  },
  formGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
    gap: '15px',
    marginBottom: '15px',
  },
  formGroup: {
    marginBottom: '10px',
  },
  label: {
    display: 'block',
    marginBottom: '5px',
    fontWeight: 600,
    color: '#333',
    fontSize: '14px',
  },
  input: {
    width: '100%',
    padding: '10px',
    border: '2px solid #e0e0e0',
    borderRadius: '6px',
    fontSize: '14px',
  },
  select: {
    width: '100%',
    padding: '10px',
    border: '2px solid #e0e0e0',
    borderRadius: '6px',
    fontSize: '14px',
    backgroundColor: 'white',
  },
  checkboxGroup: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    marginBottom: '15px',
  },
  infoGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
    gap: '10px',
    color: '#666',
  },
  actions: {
    marginTop: '15px',
  },
  formNovoUser: {
    background: '#f8f9fa',
    padding: '20px',
    borderRadius: '8px',
    marginBottom: '20px',
  },
  usersList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
  },
  userItem: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '12px',
    background: '#f8f9fa',
    borderRadius: '6px',
  },
  adminBadge: {
    background: '#9c27b0',
    color: 'white',
    padding: '3px 8px',
    borderRadius: '12px',
    fontSize: '11px',
  },
  webauthnBadge: {
    background: '#27ae60',
    color: 'white',
    padding: '3px 8px',
    borderRadius: '12px',
    fontSize: '11px',
  },
  backupActionsGrid: {
    display: 'flex',
    gap: '15px',
    marginBottom: '15px',
  },
  fileInputLabel: {
    background: '#ecf0f1',
    color: '#333',
    padding: '10px 20px',
    borderRadius: '8px',
    cursor: 'pointer',
    fontSize: '14px',
    fontWeight: 600,
    display: 'inline-block',
  },
  fileInput: {
    display: 'none',
  },
  htmlImportSection: {
    marginTop: '20px',
    padding: '15px',
    background: '#e3f2fd',
    borderRadius: '8px',
  },
  htmlImportInfo: {
    fontSize: '13px',
    color: '#666',
    marginBottom: '10px',
  },
  backupInfo: {
    marginTop: '20px',
    padding: '15px',
    background: '#fff3cd',
    borderRadius: '8px',
    color: '#856404',
    fontSize: '13px',
  },
  list: {
    marginTop: '10px',
    paddingLeft: '20px',
  },
  errorBox: {
    background: '#f8d7da',
    color: '#721c24',
    padding: '10px',
    borderRadius: '6px',
    marginBottom: '15px',
  },
  successBox: {
    background: '#d4edda',
    color: '#155724',
    padding: '10px',
    borderRadius: '6px',
    marginBottom: '15px',
  },
  infoBox: {
    background: '#e3f2fd',
    padding: '20px',
    borderRadius: '12px',
    color: '#1976d2',
  },
  // Licença Styles
  licencaStatusBox: {
    padding: '20px',
    borderRadius: '8px',
    marginBottom: '20px',
  },
  licencaStatusTitle: {
    margin: '0 0 15px 0',
    fontSize: '16px',
  },
  licencaInfo: {
    fontSize: '14px',
  },
  licencaWarning: {
    color: '#856404',
    fontStyle: 'italic',
  },
  modulosList: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '8px',
    marginTop: '8px',
  },
  moduloTag: {
    background: 'rgba(255,255,255,0.7)',
    padding: '4px 10px',
    borderRadius: '12px',
    fontSize: '12px',
  },
  licencaSection: {
    marginTop: '20px',
    paddingTop: '20px',
    borderTop: '1px solid #e0e0e0',
  },
  licencaSectionTitle: {
    margin: '0 0 15px 0',
    fontSize: '14px',
    color: '#333',
  },
  licencaButtons: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '10px',
  },
  licencaButton: {
    color: 'white',
    border: 'none',
    padding: '10px 16px',
    borderRadius: '8px',
    cursor: 'pointer',
    fontSize: '13px',
    fontWeight: 600,
  },
  licencaGeradaBox: {
    marginTop: '20px',
    padding: '20px',
    background: '#d4edda',
    borderRadius: '8px',
    border: '2px solid #28a745',
  },
  licencaGeradaTitle: {
    margin: '0 0 15px 0',
    color: '#155724',
    fontSize: '16px',
  },
  licencaCodigoBox: {
    display: 'flex',
    gap: '10px',
    alignItems: 'center',
    marginBottom: '15px',
  },
  licencaCodigoLabel: {
    fontWeight: 600,
    color: '#333',
    fontSize: '14px',
  },
  licencaCodigoInput: {
    flex: 1,
    padding: '12px',
    border: '2px solid #28a745',
    borderRadius: '6px',
    fontSize: '16px',
    fontFamily: 'monospace',
    fontWeight: 700,
    textAlign: 'center',
    backgroundColor: 'white',
  },
  licencaCopyButton: {
    background: '#6c757d',
    color: 'white',
    border: 'none',
    padding: '10px 16px',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '13px',
  },
  licencaDetalhes: {
    fontSize: '13px',
    color: '#155724',
  },
  licencaAtivarBox: {
    display: 'flex',
    gap: '10px',
  },
  licencaAtivarInput: {
    flex: 1,
    padding: '12px',
    border: '2px solid #e0e0e0',
    borderRadius: '6px',
    fontSize: '14px',
    fontFamily: 'monospace',
  },
  licencaAtivarButton: {
    background: '#28a745',
    color: 'white',
    border: 'none',
    padding: '12px 24px',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '14px',
    fontWeight: 600,
  },
  licencaInfoBox: {
    marginTop: '20px',
    padding: '20px',
    background: '#f8f9fa',
    borderRadius: '8px',
  },
  licencaTiposGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
    gap: '15px',
  },
  licencaTipoCard: {
    background: 'white',
    padding: '15px',
    borderRadius: '8px',
    border: '1px solid #e0e0e0',
  },
  licencaTipoTitle: {
    margin: '0 0 10px 0',
    fontSize: '14px',
    color: '#333',
  },
  licencaTipoList: {
    margin: 0,
    paddingLeft: '20px',
    fontSize: '13px',
    color: '#666',
  },
  licencaSuporte: {
    marginTop: '20px',
    padding: '15px',
    background: '#e3f2fd',
    borderRadius: '8px',
    fontSize: '13px',
    color: '#1976d2',
  },
};
