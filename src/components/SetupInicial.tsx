import React, { useState } from 'react';

interface SetupInicialProps {
  onSetupCompleto: () => void;
}

const API_BASE = 'http://localhost:3001/api';

export default function SetupInicial({ onSetupCompleto }: SetupInicialProps) {
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  
  // Configuração da base de dados
  const [dbHost, setDbHost] = useState('localhost');
  const [dbPort, setDbPort] = useState('5432');
  const [dbName, setDbName] = useState('meusuperpro');
  const [dbUser, setDbUser] = useState('postgres');
  const [dbPassword, setDbPassword] = useState('');
  
  // Configuração do admin
  const [adminNome, setAdminNome] = useState('Admin');
  const [adminPassword, setAdminPassword] = useState('');
  const [confirmarPassword, setConfirmarPassword] = useState('');

  const validarDB = () => {
    if (!dbHost || !dbPort || !dbName || !dbUser || !dbPassword) {
      setError('Todos os campos da base de dados são obrigatórios');
      return false;
    }
    return true;
  };

  const validarAdmin = () => {
    if (!adminNome || !adminPassword) {
      setError('Nome e password do administrador são obrigatórios');
      return false;
    }
    if (adminPassword !== confirmarPassword) {
      setError('As passwords não coincidem');
      return false;
    }
    if (adminPassword.length < 6) {
      setError('A password deve ter pelo menos 6 caracteres');
      return false;
    }
    return true;
  };

  const handleNext = () => {
    setError('');
    if (step === 1 && validarDB()) {
      setStep(2);
    }
  };

  const handleBack = () => {
    setError('');
    setStep(1);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    
    if (!validarAdmin()) return;
    
    setLoading(true);
    
    try {
      const response = await fetch(`${API_BASE}/config/primeira-execucao`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          host: dbHost,
          port: parseInt(dbPort),
          database: dbName,
          user: dbUser,
          password: dbPassword,
          adminNome,
          adminPassword,
        }),
      });

      const data = await response.json();

      if (response.ok) {
        alert('✅ Configuração inicial concluída com sucesso!\n\nPode agora iniciar sessão com:\nUtilizador: ' + adminNome + '\nPassword: (a que definiu)');
        onSetupCompleto();
      } else {
        setError('❌ Erro: ' + data.erro);
      }
    } catch (err) {
      setError('❌ Erro ao configurar. Verifique se o PostgreSQL está em execução.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={styles.container}>
      <div style={styles.setupBox}>
        <div style={styles.header}>
          <div style={styles.logo}>🏪</div>
          <h1 style={styles.title}>Meu Super Pro</h1>
          <p style={styles.subtitle}>Configuração Inicial</p>
        </div>

        {/* Progresso */}
        <div style={styles.progress}>
          <div style={styles.progressStep}>
            <div style={step >= 1 ? styles.stepActive : styles.step}>1</div>
            <span style={styles.stepLabel}>Base de Dados</span>
          </div>
          <div style={styles.progressLine} />
          <div style={styles.progressStep}>
            <div style={step >= 2 ? styles.stepActive : styles.step}>2</div>
            <span style={styles.stepLabel}>Administrador</span>
          </div>
        </div>

        {error && (
          <div style={styles.error}>
            {error}
          </div>
        )}

        {step === 1 && (
          <div style={styles.stepContent}>
            <h2 style={styles.stepTitle}>🗄️ Configuração da Base de Dados</h2>
            <p style={styles.stepDescription}>
              Configure a ligação ao PostgreSQL. Se a base de dados não existir, será criada automaticamente.
            </p>

            <div style={styles.formGrid}>
              <div style={styles.formGroup}>
                <label style={styles.label}>Host *</label>
                <input
                  type="text"
                  style={styles.input}
                  value={dbHost}
                  onChange={(e) => setDbHost(e.target.value)}
                  placeholder="localhost"
                  required
                />
              </div>

              <div style={styles.formGroup}>
                <label style={styles.label}>Porta *</label>
                <input
                  type="number"
                  style={styles.input}
                  value={dbPort}
                  onChange={(e) => setDbPort(e.target.value)}
                  placeholder="5432"
                  required
                />
              </div>

              <div style={styles.formGroup}>
                <label style={styles.label}>Nome da Base de Dados *</label>
                <input
                  type="text"
                  style={styles.input}
                  value={dbName}
                  onChange={(e) => setDbName(e.target.value)}
                  placeholder="meusuperpro"
                  required
                />
              </div>

              <div style={styles.formGroup}>
                <label style={styles.label}>Utilizador *</label>
                <input
                  type="text"
                  style={styles.input}
                  value={dbUser}
                  onChange={(e) => setDbUser(e.target.value)}
                  placeholder="postgres"
                  required
                />
              </div>

              <div style={styles.formGroup}>
                <label style={styles.label}>Password *</label>
                <input
                  type="password"
                  style={styles.input}
                  value={dbPassword}
                  onChange={(e) => setDbPassword(e.target.value)}
                  placeholder="Password do PostgreSQL"
                  required
                />
              </div>
            </div>

            <div style={styles.infoBox}>
              <p>💡 <strong>Dica:</strong> Se não tiver o PostgreSQL instalado, pode:</p>
              <ul style={styles.list}>
                <li>Instalar o PostgreSQL de <a href="https://www.postgresql.org/download/" target="_blank" rel="noopener noreferrer">postgresql.org</a></li>
                <li>Usar o instalador automático incluído (Instalar.bat)</li>
              </ul>
            </div>

            <button onClick={handleNext} style={styles.buttonPrimary}>
              Próximo →
            </button>
          </div>
        )}

        {step === 2 && (
          <form onSubmit={handleSubmit} style={styles.stepContent}>
            <h2 style={styles.stepTitle}>👤 Criar Administrador</h2>
            <p style={styles.stepDescription}>
              Crie o utilizador administrador principal do sistema.
            </p>

            <div style={styles.formGrid}>
              <div style={styles.formGroup}>
                <label style={styles.label}>Nome do Administrador *</label>
                <input
                  type="text"
                  style={styles.input}
                  value={adminNome}
                  onChange={(e) => setAdminNome(e.target.value)}
                  placeholder="Admin"
                  required
                />
              </div>

              <div style={styles.formGroup}>
                <label style={styles.label}>Password *</label>
                <input
                  type="password"
                  style={styles.input}
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  placeholder="Mínimo 6 caracteres"
                  minLength={6}
                  required
                />
              </div>

              <div style={styles.formGroup}>
                <label style={styles.label}>Confirmar Password *</label>
                <input
                  type="password"
                  style={styles.input}
                  value={confirmarPassword}
                  onChange={(e) => setConfirmarPassword(e.target.value)}
                  placeholder="Repita a password"
                  required
                />
              </div>
            </div>

            <div style={styles.buttonsRow}>
              <button type="button" onClick={handleBack} style={styles.buttonSecondary}>
                ← Voltar
              </button>
              <button 
                type="submit" 
                style={styles.buttonPrimary}
                disabled={loading}
              >
                {loading ? '🔄 A configurar...' : '✅ Concluir Configuração'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '20px',
    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
  },
  setupBox: {
    background: 'white',
    borderRadius: '20px',
    padding: '40px',
    width: '100%',
    maxWidth: '600px',
    boxShadow: '0 20px 60px rgba(0,0,0,0.3)',
  },
  header: {
    textAlign: 'center',
    marginBottom: '30px',
  },
  logo: {
    width: '80px',
    height: '80px',
    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
    borderRadius: '20px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '40px',
    margin: '0 auto 20px',
  },
  title: {
    color: '#333',
    fontSize: '28px',
    marginBottom: '5px',
  },
  subtitle: {
    color: '#666',
    fontSize: '16px',
  },
  progress: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: '30px',
  },
  progressStep: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
  },
  step: {
    width: '40px',
    height: '40px',
    borderRadius: '50%',
    background: '#e0e0e0',
    color: '#666',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontWeight: 'bold',
    fontSize: '16px',
  },
  stepActive: {
    width: '40px',
    height: '40px',
    borderRadius: '50%',
    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
    color: 'white',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontWeight: 'bold',
    fontSize: '16px',
  },
  stepLabel: {
    fontSize: '12px',
    color: '#666',
    marginTop: '5px',
  },
  progressLine: {
    width: '60px',
    height: '2px',
    background: '#e0e0e0',
    margin: '0 10px',
    marginBottom: '20px',
  },
  stepContent: {
    animation: 'fadeIn 0.3s ease-out',
  },
  stepTitle: {
    color: '#333',
    fontSize: '20px',
    marginBottom: '10px',
  },
  stepDescription: {
    color: '#666',
    fontSize: '14px',
    marginBottom: '20px',
  },
  error: {
    background: '#f8d7da',
    color: '#721c24',
    padding: '12px',
    borderRadius: '8px',
    marginBottom: '20px',
  },
  formGrid: {
    display: 'grid',
    gap: '15px',
    marginBottom: '20px',
  },
  formGroup: {
    display: 'flex',
    flexDirection: 'column',
  },
  label: {
    fontSize: '14px',
    fontWeight: 600,
    color: '#333',
    marginBottom: '5px',
  },
  input: {
    padding: '12px 15px',
    border: '2px solid #e0e0e0',
    borderRadius: '8px',
    fontSize: '15px',
  },
  infoBox: {
    background: '#e3f2fd',
    padding: '15px',
    borderRadius: '8px',
    marginBottom: '20px',
    fontSize: '13px',
    color: '#1976d2',
  },
  list: {
    marginTop: '10px',
    paddingLeft: '20px',
  },
  buttonPrimary: {
    width: '100%',
    padding: '15px',
    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
    color: 'white',
    border: 'none',
    borderRadius: '8px',
    fontSize: '16px',
    fontWeight: 600,
    cursor: 'pointer',
  },
  buttonSecondary: {
    padding: '15px 30px',
    background: '#ecf0f1',
    color: '#333',
    border: 'none',
    borderRadius: '8px',
    fontSize: '16px',
    cursor: 'pointer',
  },
  buttonsRow: {
    display: 'flex',
    gap: '10px',
  },
};
