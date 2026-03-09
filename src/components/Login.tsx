import React, { useState, useEffect } from 'react';
import { Utilizador } from '../types';

interface LoginProps {
  onLogin: (utilizador: Utilizador) => void;
}

const API_BASE = 'http://localhost:3001/api';

export default function Login({ onLogin }: LoginProps) {
  const [nome, setNome] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [utilizadores, setUtilizadores] = useState<{id: string, nome: string}[]>([]);
  const [carregandoUtilizadores, setCarregandoUtilizadores] = useState(true);

  // Carregar lista de utilizadores ao iniciar
  useEffect(() => {
    carregarUtilizadores();
  }, []);

  const carregarUtilizadores = async () => {
    try {
      const response = await fetch(`${API_BASE}/utilizadores`);
      if (response.ok) {
        const data = await response.json();
        setUtilizadores(data);
        // Selecionar o primeiro utilizador por padrão se houver
        if (data.length > 0) {
          setNome(data[0].nome);
        }
      }
    } catch (err) {
      console.error('Erro ao carregar utilizadores:', err);
    } finally {
      setCarregandoUtilizadores(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const response = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nome, password }),
      });

      const data = await response.json();

      if (response.ok && data.sucesso) {
        onLogin({
          id: data.utilizador.id,
          nome: data.utilizador.nome,
          is_admin: data.utilizador.isAdmin,
          webauthn_enabled: data.utilizador.webauthnEnabled,
          created_at: new Date().toISOString(),
        });
      } else {
        // Verificar se é erro de licença expirada
        if (data.erro === 'LICENCA_EXPIRADA') {
          setError(
            <div>
              <strong>🔒 Licença Expirada</strong>
              <p style={{ margin: '8px 0', fontSize: '13px' }}>
                {data.mensagem}
              </p>
              <p style={{ margin: '8px 0', fontSize: '12px' }}>
                📧 {data.suporte?.email}<br/>
                📞 {data.suporte?.telefone}
              </p>
            </div> as any
          );
        } else {
          setError(data.erro || data.mensagem || 'Erro ao iniciar sessão');
        }
      }
    } catch (err) {
      setError('Erro de conexão. Verifique se o servidor está em execução.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={styles.container}>
      <div style={styles.loginBox}>
        <div style={styles.logoSection}>
          <div style={styles.logo}>🏪</div>
          <h1 style={styles.title}>Meu Super Pro</h1>
          <p style={styles.subtitle}>Gestão de Faturas</p>
          <p style={styles.builtBy}>Developed By Maike Lopes</p>
        </div>

        {error && (
          <div style={styles.error}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div style={styles.formGroup}>
            <label style={styles.label}>Utilizador</label>
            <div style={styles.selectWrapper}>
              <select
                style={styles.select}
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                required
                disabled={carregandoUtilizadores}
              >
                {carregandoUtilizadores ? (
                  <option>🔄 A carregar...</option>
                ) : utilizadores.length === 0 ? (
                  <option>⚠️ Sem utilizadores</option>
                ) : (
                  utilizadores.map(u => (
                    <option key={u.id} value={u.nome}>
                      👤 {u.nome}
                    </option>
                  ))
                )}
              </select>
              <span style={styles.selectArrow}>▼</span>
            </div>
          </div>

          <div style={styles.formGroup}>
            <label style={styles.label}>Password</label>
            <input
              type="password"
              style={styles.input}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              required
            />
          </div>

          <button
            type="submit"
            style={styles.button}
            disabled={loading}
          >
            {loading ? '🔄 A entrar...' : '🔐 Entrar'}
          </button>
        </form>

        <div style={styles.info}>
          <p>💡 Utilizador padrão: <strong>Admin</strong></p>
          <p>🔒 Sistema seguro com PostgreSQL</p>
        </div>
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
  loginBox: {
    background: 'white',
    borderRadius: '20px',
    padding: '40px',
    width: '100%',
    maxWidth: '400px',
    boxShadow: '0 20px 60px rgba(0,0,0,0.3)',
  },
  logoSection: {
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
  builtBy: {
    color: '#999',
    fontSize: '12px',
    marginTop: '5px',
    fontStyle: 'italic',
  },
  error: {
    background: '#f8d7da',
    color: '#721c24',
    padding: '12px',
    borderRadius: '8px',
    marginBottom: '20px',
    textAlign: 'center',
  },
  formGroup: {
    marginBottom: '20px',
  },
  label: {
    display: 'block',
    marginBottom: '8px',
    color: '#333',
    fontWeight: 600,
    fontSize: '14px',
  },
  selectWrapper: {
    position: 'relative',
  },
  select: {
    width: '100%',
    padding: '12px 40px 12px 15px',
    border: '2px solid #e0e0e0',
    borderRadius: '8px',
    fontSize: '15px',
    backgroundColor: 'white',
    cursor: 'pointer',
    appearance: 'none',
    WebkitAppearance: 'none',
    MozAppearance: 'none',
  },
  selectArrow: {
    position: 'absolute',
    right: '15px',
    top: '50%',
    transform: 'translateY(-50%)',
    pointerEvents: 'none',
    color: '#666',
    fontSize: '12px',
  },
  input: {
    width: '100%',
    padding: '12px 15px',
    border: '2px solid #e0e0e0',
    borderRadius: '8px',
    fontSize: '15px',
    transition: 'border-color 0.2s',
  },
  button: {
    width: '100%',
    padding: '15px',
    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
    color: 'white',
    border: 'none',
    borderRadius: '8px',
    fontSize: '16px',
    fontWeight: 600,
    cursor: 'pointer',
    transition: 'transform 0.2s',
  },
  info: {
    marginTop: '25px',
    paddingTop: '20px',
    borderTop: '1px solid #e0e0e0',
    textAlign: 'center',
    fontSize: '13px',
    color: '#666',
  },
};
