import React, { useState, useEffect } from 'react';
import Login from './components/Login';
import Dashboard from './components/Dashboard';
import SetupInicial from './components/SetupInicial';
import { Utilizador } from './types';

const API_BASE = 'http://localhost:3001/api';

function App() {
  const [utilizador, setUtilizador] = useState<Utilizador | null>(null);
  const [loading, setLoading] = useState(true);
  const [dbConnected, setDbConnected] = useState(false);
  const [primeiraExecucao, setPrimeiraExecucao] = useState(false);
  const [setupCompleto, setSetupCompleto] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  // Verificar conexão com a base de dados e estado da app ao iniciar
  useEffect(() => {
    checkHealth();
    const interval = setInterval(checkHealth, 10000);
    return () => clearInterval(interval);
  }, []);

  const checkHealth = async () => {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000);
      
      const response = await fetch(`${API_BASE}/health`, {
        signal: controller.signal,
      });
      
      clearTimeout(timeoutId);
      
      const data = await response.json();
      setDbConnected(data.database === 'connected');
      setPrimeiraExecucao(data.primeiraExecucao);
      setServerError(null);
      setLoading(false);
    } catch (err: any) {
      setDbConnected(false);
      setServerError(err.name === 'AbortError' 
        ? 'Timeout - Servidor não respondeu a tempo' 
        : 'Não foi possível ligar ao servidor'
      );
      setLoading(false);
    }
  };

  const handleLogin = (user: Utilizador) => {
    setUtilizador(user);
  };

  const handleLogout = () => {
    setUtilizador(null);
  };

  const handleSetupCompleto = () => {
    setSetupCompleto(true);
    setPrimeiraExecucao(false);
    checkHealth();
  };

  if (loading) {
    return (
      <div style={styles.loadingContainer}>
        <div style={styles.loadingBox}>
          <div style={styles.logo}>🏪</div>
          <h1>Meu Super Pro</h1>
          <p>🔄 A iniciar...</p>
        </div>
      </div>
    );
  }

  // Ecrã de Setup Inicial (primeira execução)
  if (primeiraExecucao && !setupCompleto) {
    return (
      <div style={styles.app}>
        <SetupInicial onSetupCompleto={handleSetupCompleto} />
      </div>
    );
  }

  if (!dbConnected) {
    return (
      <div style={styles.errorContainer}>
        <div style={styles.errorBox}>
          <div style={styles.errorIcon}>⚠️</div>
          <h2>Servidor Não Disponível</h2>
          
          {serverError && (
            <p style={styles.errorDetail}>{serverError}</p>
          )}
          
          <p>Não foi possível ligar ao servidor backend na porta 3001.</p>
          
          <div style={styles.errorHelp}>
            <p><strong>Verifique se:</strong></p>
            <ol style={styles.list}>
              <li>O servidor está em execução: <code>npm run server</code></li>
              <li>A porta 3001 está disponível</li>
              <li>Não há firewall a bloquear a ligação</li>
            </ol>
          </div>
          
          <div style={styles.buttonGroup}>
            <button onClick={checkHealth} style={styles.retryButton}>
              🔄 Tentar Novamente
            </button>
          </div>
          
          <div style={styles.tip}>
            <p>💡 <strong>Dica:</strong> Em Windows, execute <code>Iniciar-Servidor.bat</code></p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={styles.app}>
      {utilizador ? (
        <Dashboard utilizador={utilizador} onLogout={handleLogout} />
      ) : (
        <Login onLogin={handleLogin} />
      )}
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  app: {
    minHeight: '100vh',
  },
  loadingContainer: {
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
  },
  loadingBox: {
    background: 'white',
    padding: '40px',
    borderRadius: '20px',
    textAlign: 'center',
    boxShadow: '0 20px 60px rgba(0,0,0,0.3)',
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
  errorContainer: {
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
    padding: '20px',
  },
  errorBox: {
    background: 'white',
    padding: '40px',
    borderRadius: '20px',
    textAlign: 'center',
    boxShadow: '0 20px 60px rgba(0,0,0,0.3)',
    maxWidth: '500px',
  },
  errorIcon: {
    fontSize: '60px',
    marginBottom: '20px',
  },
  errorDetail: {
    color: '#e74c3c',
    fontWeight: 'bold',
    marginBottom: '10px',
  },
  errorHelp: {
    textAlign: 'left',
    background: '#f8f9fa',
    padding: '20px',
    borderRadius: '8px',
    margin: '20px 0',
    fontSize: '14px',
  },
  list: {
    marginTop: '10px',
    paddingLeft: '20px',
    lineHeight: '1.8',
  },
  buttonGroup: {
    display: 'flex',
    gap: '10px',
    justifyContent: 'center',
    marginTop: '20px',
  },
  retryButton: {
    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
    color: 'white',
    border: 'none',
    padding: '12px 24px',
    borderRadius: '8px',
    cursor: 'pointer',
    fontSize: '14px',
    fontWeight: 600,
  },
  tip: {
    marginTop: '20px',
    padding: '15px',
    background: '#e3f2fd',
    borderRadius: '8px',
    fontSize: '13px',
    color: '#1976d2',
  },
};

export default App;
