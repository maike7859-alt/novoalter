import React, { useState, useEffect } from 'react';
import { Funcionario } from '../../types';

const API_BASE = 'http://localhost:3001/api';

interface FuncionariosTabProps {
  utilizador: { id: string; isAdmin: boolean };
}

export default function FuncionariosTab({ utilizador }: FuncionariosTabProps) {
  const [funcionarios, setFuncionarios] = useState<Funcionario[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingFuncionario, setEditingFuncionario] = useState<Funcionario | null>(null);
  
  // Form state
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [telefone, setTelefone] = useState('');
  const [cargo, setCargo] = useState('');
  const [ativo, setAtivo] = useState(true);

  useEffect(() => {
    loadFuncionarios();
  }, []);

  const loadFuncionarios = async () => {
    setLoading(true);
    try {
      const response = await fetch(`${API_BASE}/funcionarios`);
      setFuncionarios(await response.json());
    } catch (err) {
      console.error('Erro ao carregar funcionários:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    try {
      const url = editingFuncionario 
        ? `${API_BASE}/funcionarios/${editingFuncionario.id}`
        : `${API_BASE}/funcionarios`;
      const method = editingFuncionario ? 'PUT' : 'POST';
      
      const body = editingFuncionario 
        ? { nome, email, telefone, cargo, ativo }
        : { nome, email, telefone, cargo };
      
      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      if (response.ok) {
        alert(editingFuncionario ? '✅ Funcionário atualizado!' : '✅ Funcionário adicionado!');
        setShowForm(false);
        resetForm();
        setEditingFuncionario(null);
        loadFuncionarios();
      } else {
        const data = await response.json();
        alert('❌ Erro: ' + data.erro);
      }
    } catch (err) {
      alert('❌ Erro ao guardar funcionário');
    }
  };

  const handleEditar = (funcionario: Funcionario) => {
    setEditingFuncionario(funcionario);
    setNome(funcionario.nome);
    setEmail(funcionario.email || '');
    setTelefone(funcionario.telefone || '');
    setCargo(funcionario.cargo || '');
    setAtivo(funcionario.ativo);
    setShowForm(true);
  };

  const handleApagar = async (funcionario: Funcionario) => {
    const msg = `⚠️ TEM A CERTEZA QUE DESEJA APAGAR?\n\n` +
                `Funcionário: ${funcionario.nome}\n` +
                `${funcionario.cargo ? `Cargo: ${funcionario.cargo}\n` : ''}` +
                `\n❌ Esta ação não pode ser desfeita!`;
    
    if (!confirm(msg)) return;

    try {
      const response = await fetch(`${API_BASE}/funcionarios/${funcionario.id}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        alert('✅ Funcionário apagado com sucesso!');
        loadFuncionarios();
      } else {
        const data = await response.json();
        alert('❌ Erro: ' + data.erro);
      }
    } catch (err) {
      alert('❌ Erro ao apagar funcionário');
    }
  };

  const resetForm = () => {
    setNome('');
    setEmail('');
    setTelefone('');
    setCargo('');
    setAtivo(true);
  };

  const cancelarEdicao = () => {
    setShowForm(false);
    setEditingFuncionario(null);
    resetForm();
  };

  if (loading) {
    return <div style={styles.loading}>🔄 A carregar...</div>;
  }

  return (
    <div style={styles.container}>
      {/* Header */}
      <div style={styles.header}>
        <h2 style={styles.title}>👥 Gestão de Funcionários</h2>
        <button onClick={() => setShowForm(!showForm)} style={styles.buttonPrimary}>
          {showForm ? '❌ Cancelar' : '➕ Novo Funcionário'}
        </button>
      </div>

      {/* Formulário */}
      {showForm && (
        <div style={styles.card}>
          <h3 style={styles.cardTitle}>
            {editingFuncionario ? '✏️ Editar Funcionário' : 'Novo Funcionário'}
          </h3>
          <form onSubmit={handleSubmit}>
            <div style={styles.formGrid}>
              <div style={styles.formGroup}>
                <label style={styles.label}>Nome *</label>
                <input
                  type="text"
                  style={styles.input}
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  placeholder="Nome do funcionário"
                  required
                />
              </div>

              <div style={styles.formGroup}>
                <label style={styles.label}>Cargo</label>
                <input
                  type="text"
                  style={styles.input}
                  value={cargo}
                  onChange={(e) => setCargo(e.target.value)}
                  placeholder="Ex: Caixa, Gerente, etc."
                />
              </div>

              <div style={styles.formGroup}>
                <label style={styles.label}>Telefone</label>
                <input
                  type="tel"
                  style={styles.input}
                  value={telefone}
                  onChange={(e) => setTelefone(e.target.value)}
                  placeholder="999999999"
                />
              </div>

              <div style={styles.formGroup}>
                <label style={styles.label}>Email</label>
                <input
                  type="email"
                  style={styles.input}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="email@exemplo.com"
                />
              </div>
            </div>

            {editingFuncionario && (
              <div style={styles.checkboxGroup}>
                <input
                  type="checkbox"
                  id="ativo"
                  checked={ativo}
                  onChange={(e) => setAtivo(e.target.checked)}
                />
                <label htmlFor="ativo">Funcionário Ativo</label>
              </div>
            )}

            <div style={styles.formButtons}>
              <button type="submit" style={styles.buttonSuccess}>
                💾 {editingFuncionario ? 'Atualizar' : 'Guardar'} Funcionário
              </button>
              {editingFuncionario && (
                <button type="button" onClick={cancelarEdicao} style={styles.buttonSecondary}>
                  ❌ Cancelar
                </button>
              )}
            </div>
          </form>
        </div>
      )}

      {/* Lista */}
      <div style={styles.card}>
        <h3 style={styles.cardTitle}>Funcionários ({funcionarios.length})</h3>
        
        {funcionarios.length === 0 ? (
          <p style={styles.empty}>Nenhum funcionário registado</p>
        ) : (
          <div style={styles.tableContainer}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th>Nome</th>
                  <th>Cargo</th>
                  <th>Telefone</th>
                  <th>Email</th>
                  <th>Estado</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {funcionarios.map(funcionario => (
                  <tr key={funcionario.id}>
                    <td>{funcionario.nome}</td>
                    <td>{funcionario.cargo || '-'}</td>
                    <td>{funcionario.telefone || '-'}</td>
                    <td>{funcionario.email || '-'}</td>
                    <td>
                      <span style={{
                        ...styles.badge,
                        backgroundColor: funcionario.ativo ? '#d4edda' : '#f8d7da',
                        color: funcionario.ativo ? '#155724' : '#721c24',
                      }}>
                        {funcionario.ativo ? '✅ Ativo' : '❌ Inativo'}
                      </span>
                    </td>
                    <td>
                      <div style={styles.actions}>
                        <button
                          onClick={() => handleEditar(funcionario)}
                          style={styles.buttonSmallEdit}
                          title="Editar funcionário"
                        >
                          ✏️
                        </button>
                        <button
                          onClick={() => handleApagar(funcionario)}
                          style={styles.buttonSmallDanger}
                          title="Apagar funcionário"
                        >
                          🗑️
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    animation: 'fadeIn 0.3s ease-out',
  },
  loading: {
    textAlign: 'center',
    padding: '40px',
    color: 'white',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '20px',
  },
  title: {
    color: 'white',
    margin: 0,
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
  buttonSuccess: {
    background: '#27ae60',
    color: 'white',
    border: 'none',
    padding: '12px 24px',
    borderRadius: '8px',
    cursor: 'pointer',
    fontSize: '14px',
    fontWeight: 600,
  },
  buttonSecondary: {
    background: '#95a5a6',
    color: 'white',
    border: 'none',
    padding: '12px 24px',
    borderRadius: '8px',
    cursor: 'pointer',
    fontSize: '14px',
    fontWeight: 600,
  },
  buttonSmallDanger: {
    background: '#e74c3c',
    color: 'white',
    border: 'none',
    padding: '5px 10px',
    borderRadius: '4px',
    cursor: 'pointer',
    fontSize: '12px',
  },
  buttonSmallEdit: {
    background: '#3498db',
    color: 'white',
    border: 'none',
    padding: '5px 10px',
    borderRadius: '4px',
    cursor: 'pointer',
    fontSize: '12px',
    marginRight: '5px',
  },
  card: {
    background: 'white',
    borderRadius: '12px',
    padding: '25px',
    marginBottom: '20px',
    boxShadow: '0 4px 15px rgba(0,0,0,0.1)',
  },
  cardTitle: {
    marginTop: 0,
    marginBottom: '20px',
    color: '#333',
  },
  formGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
    gap: '15px',
    marginBottom: '15px',
  },
  formGroup: {
    marginBottom: '15px',
  },
  formButtons: {
    display: 'flex',
    gap: '10px',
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
  checkboxGroup: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    marginBottom: '15px',
  },
  tableContainer: {
    overflowX: 'auto',
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
  },
  badge: {
    padding: '4px 10px',
    borderRadius: '12px',
    fontSize: '12px',
    fontWeight: 600,
  },
  actions: {
    display: 'flex',
    gap: '5px',
  },
  empty: {
    textAlign: 'center',
    color: '#999',
    padding: '40px',
  },
};
