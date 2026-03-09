import React, { useState, useEffect } from 'react';
import { Fatura, Fornecedor, NotaCredito, Utilizador, LicencaStatus } from '../../types';

interface FaturasTabProps {
  utilizador: Utilizador;
  licencaStatus?: LicencaStatus | null;
}

const API_BASE = 'http://localhost:3001/api';

export default function FaturasTab({ utilizador, licencaStatus }: FaturasTabProps) {
  const [faturas, setFaturas] = useState<Fatura[]>([]);
  const [fornecedores, setFornecedores] = useState<Fornecedor[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [showPagarModal, setShowPagarModal] = useState(false);
  const [showConfirmarApagar, setShowConfirmarApagar] = useState(false);
  const [faturaSelecionada, setFaturaSelecionada] = useState<Fatura | null>(null);
  const [notasCreditoDisponiveis, setNotasCreditoDisponiveis] = useState<NotaCredito[]>([]);
  const [notasSelecionadas, setNotasSelecionadas] = useState<string[]>([]);
  const [erroDuplicado, setErroDuplicado] = useState('');
  const [senhaConfirmacao, setSenhaConfirmacao] = useState('');
  const [erroSenha, setErroSenha] = useState('');
  
  // Form state
  const [fornecedorId, setFornecedorId] = useState('');
  const [numeroFatura, setNumeroFatura] = useState('');
  const [valor, setValor] = useState('');
  const [dataVencimento, setDataVencimento] = useState('');
  const [pago, setPago] = useState(false);
  const [formaPagamento, setFormaPagamento] = useState('');
  
  // Pagamento
  const [formaPagamentoPagar, setFormaPagamentoPagar] = useState('');
  
  // Modal criar fornecedor (para licenças teste/basico)
  const [showCriarFornecedorModal, setShowCriarFornecedorModal] = useState(false);
  const [novoFornecedorNome, setNovoFornecedorNome] = useState('');
  const [criandoFornecedor, setCriandoFornecedor] = useState(false);
  
  // Verificar se pode criar fornecedor (licença teste ou basico)
  const podeCriarFornecedorSimplificado = (): boolean => {
    if (!licencaStatus || !licencaStatus.valida) return false;
    return licencaStatus.tipo === 'teste' || licencaStatus.tipo === 'basico';
  };

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [faturasRes, fornecedoresRes] = await Promise.all([
        fetch(`${API_BASE}/faturas`),
        fetch(`${API_BASE}/fornecedores`),
      ]);
      
      setFaturas(await faturasRes.json());
      setFornecedores(await fornecedoresRes.json());
    } catch (err) {
      console.error('Erro ao carregar dados:', err);
    } finally {
      setLoading(false);
    }
  };

  // Verificar se fatura já existe ao digitar
  const verificarFaturaExistente = async (numero: string, fornId: string) => {
    if (!numero || !fornId) return;
    
    try {
      const response = await fetch(`${API_BASE}/faturas/verificar/${fornId}/${numero}`);
      const data = await response.json();
      
      if (data.existe) {
        setErroDuplicado(`⚠️ Já existe uma fatura com o número "${numero}" para este fornecedor!`);
      } else {
        setErroDuplicado('');
      }
    } catch (err) {
      console.error('Erro ao verificar fatura:', err);
    }
  };

  const handleNumeroChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const valor = e.target.value;
    setNumeroFatura(valor);
    if (fornecedorId) {
      verificarFaturaExistente(valor, fornecedorId);
    }
  };

  const handleFornecedorChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const valor = e.target.value;
    setFornecedorId(valor);
    if (numeroFatura) {
      verificarFaturaExistente(numeroFatura, valor);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (erroDuplicado) {
      alert('❌ Não pode guardar: ' + erroDuplicado);
      return;
    }
    
    try {
      const response = await fetch(`${API_BASE}/faturas`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          numeroFatura,
          fornecedorId,
          valor: parseFloat(valor),
          dataVencimento: dataVencimento || null,
          pago,
          formaPagamento: pago ? formaPagamento : '',
          funcionarioId: utilizador.id,
        }),
      });

      const data = await response.json();

      if (response.ok) {
        alert('✅ Fatura criada com sucesso!');
        setShowForm(false);
        resetForm();
        loadData();
      } else {
        if (data.erro === 'FATURA_DUPLICADA') {
          alert('❌ ' + data.mensagem);
        } else {
          alert('❌ Erro: ' + data.erro);
        }
      }
    } catch (err) {
      alert('❌ Erro ao criar fatura');
    }
  };

  const abrirModalPagar = async (fatura: Fatura) => {
    setFaturaSelecionada(fatura);
    setShowPagarModal(true);
    setNotasSelecionadas([]);
    
    // Carregar notas de crédito disponíveis
    try {
      const response = await fetch(`${API_BASE}/faturas/notas-credito-disponiveis/${fatura.fornecedor_id}`);
      const data = await response.json();
      setNotasCreditoDisponiveis(data);
    } catch (err) {
      console.error('Erro ao carregar notas de crédito:', err);
      setNotasCreditoDisponiveis([]);
    }
  };

  const handlePagar = async () => {
    if (!faturaSelecionada || !formaPagamentoPagar) return;

    try {
      const response = await fetch(`${API_BASE}/faturas/${faturaSelecionada.id}/pagar`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          formaPagamento: formaPagamentoPagar,
          notasCreditoIds: notasSelecionadas,
        }),
      });

      if (response.ok) {
        const data = await response.json();
        const totalNotas = data.totalNotasUtilizadas || 0;
        
        let msg = '✅ Fatura marcada como paga!';
        if (totalNotas > 0) {
          msg += `\n💰 Notas de crédito utilizadas: ${formatarValor(totalNotas)}`;
        }
        alert(msg);
        
        setShowPagarModal(false);
        setFaturaSelecionada(null);
        setFormaPagamentoPagar('');
        setNotasSelecionadas([]);
        loadData();
      } else {
        const data = await response.json();
        alert('❌ Erro: ' + data.erro);
      }
    } catch (err) {
      alert('❌ Erro ao pagar fatura');
    }
  };

  const iniciarApagar = (fatura: Fatura) => {
    setFaturaSelecionada(fatura);
    setShowConfirmarApagar(true);
    setSenhaConfirmacao('');
    setErroSenha('');
  };

  const confirmarApagar = async () => {
    if (!faturaSelecionada || !senhaConfirmacao) return;

    try {
      // Verificar senha
      const responseVerify = await fetch(`${API_BASE}/auth/verificar-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: utilizador.id,
          password: senhaConfirmacao,
        }),
      });

      const dataVerify = await responseVerify.json();
      
      if (!dataVerify.valido) {
        setErroSenha('❌ Senha incorreta!');
        return;
      }

      // Apagar fatura
      const response = await fetch(`${API_BASE}/faturas/${faturaSelecionada.id}`, {
        method: 'DELETE',
      });

      const data = await response.json();

      if (response.ok) {
        alert('✅ ' + data.mensagem);
        setShowConfirmarApagar(false);
        setFaturaSelecionada(null);
        setSenhaConfirmacao('');
        loadData();
      } else {
        alert('❌ Erro: ' + data.erro);
      }
    } catch (err) {
      alert('❌ Erro ao apagar fatura');
    }
  };

  const toggleNotaCredito = (notaId: string) => {
    setNotasSelecionadas(prev => 
      prev.includes(notaId) 
        ? prev.filter(id => id !== notaId)
        : [...prev, notaId]
    );
  };

  const calcularTotalNotasSelecionadas = () => {
    return notasCreditoDisponiveis
      .filter(nc => notasSelecionadas.includes(nc.id))
      .reduce((acc, nc) => acc + parseFloat(nc.valor), 0);
  };

  const resetForm = () => {
    setFornecedorId('');
    setNumeroFatura('');
    setValor('');
    setDataVencimento('');
    setPago(false);
    setFormaPagamento('');
    setErroDuplicado('');
  };
  
  // Criar fornecedor simplificado (apenas nome) - para licenças teste/basico
  const handleCriarFornecedor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!novoFornecedorNome.trim()) {
      alert('❌ Digite o nome do fornecedor');
      return;
    }
    
    setCriandoFornecedor(true);
    try {
      const response = await fetch(`${API_BASE}/fornecedores/simplificado`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nome: novoFornecedorNome.trim() }),
      });
      
      const data = await response.json();
      
      if (response.ok) {
        alert('✅ Fornecedor criado com sucesso!');
        setNovoFornecedorNome('');
        setShowCriarFornecedorModal(false);
        // Recarregar lista de fornecedores
        loadData();
        // Selecionar o novo fornecedor
        if (data.id) {
          setFornecedorId(data.id);
        }
      } else {
        alert('❌ Erro: ' + (data.erro || 'Erro ao criar fornecedor'));
      }
    } catch (err) {
      alert('❌ Erro ao criar fornecedor');
    } finally {
      setCriandoFornecedor(false);
    }
  };

  const formatarValor = (valor: number) => {
    return new Intl.NumberFormat('pt-PT', {
      style: 'currency',
      currency: 'EUR',
    }).format(valor);
  };

  const formatarData = (data: string) => {
    return new Date(data).toLocaleDateString('pt-PT');
  };

  const getStatusFatura = (fatura: Fatura) => {
    if (fatura.pago) return { text: 'Pago', color: '#27ae60' };
    if (!fatura.data_vencimento) return { text: 'Pendente', color: '#f39c12' };
    
    const hoje = new Date();
    const vencimento = new Date(fatura.data_vencimento);
    
    if (vencimento < hoje) return { text: 'Vencido', color: '#e74c3c' };
    
    const diff = Math.ceil((vencimento.getTime() - hoje.getTime()) / (1000 * 60 * 60 * 24));
    if (diff <= 5) return { text: `Vence em ${diff} dias`, color: '#f39c12' };
    
    return { text: 'Pendente', color: '#3498db' };
  };

  if (loading) {
    return <div style={styles.loading}>🔄 A carregar...</div>;
  }

  return (
    <div style={styles.container}>
      {/* Botão Nova Fatura */}
      <div style={styles.header}>
        <h2 style={styles.title}>📝 Gestão de Faturas</h2>
        <button onClick={() => setShowForm(!showForm)} style={styles.buttonPrimary}>
          {showForm ? '❌ Cancelar' : '➕ Nova Fatura'}
        </button>
      </div>

      {/* Formulário Nova Fatura */}
      {showForm && (
        <div style={styles.card}>
          <h3 style={styles.cardTitle}>Nova Fatura</h3>
          
          {erroDuplicado && (
            <div style={styles.errorBox}>
              {erroDuplicado}
            </div>
          )}
          
          <form onSubmit={handleSubmit}>
            <div style={styles.formGrid}>
              <div style={styles.formGroup}>
                <label style={styles.label}>Fornecedor *</label>
                <div style={styles.fornecedorSelectGroup}>
                  <select
                    style={{...styles.select, flex: 1}}
                    value={fornecedorId}
                    onChange={handleFornecedorChange}
                    required
                  >
                    <option value="">Selecione</option>
                    {fornecedores.map(f => (
                      <option key={f.id} value={f.id}>{f.nome}</option>
                    ))}
                  </select>
                  {podeCriarFornecedorSimplificado() && (
                    <button
                      type="button"
                      onClick={() => setShowCriarFornecedorModal(true)}
                      style={styles.buttonNovoFornecedor}
                      title="Criar novo fornecedor"
                    >
                      ➕ Novo
                    </button>
                  )}
                </div>
              </div>

              <div style={styles.formGroup}>
                <label style={styles.label}>Número da Fatura *</label>
                <input
                  type="text"
                  style={{...styles.input, borderColor: erroDuplicado ? '#e74c3c' : '#e0e0e0'}}
                  value={numeroFatura}
                  onChange={handleNumeroChange}
                  placeholder="Ex: FT-2024-001"
                  required
                />
              </div>

              <div style={styles.formGroup}>
                <label style={styles.label}>Valor (€) *</label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  style={styles.input}
                  value={valor}
                  onChange={(e) => setValor(e.target.value)}
                  placeholder="0.00"
                  required
                />
              </div>

              <div style={styles.formGroup}>
                <label style={styles.label}>Data de Vencimento</label>
                <input
                  type="date"
                  style={styles.input}
                  value={dataVencimento}
                  onChange={(e) => setDataVencimento(e.target.value)}
                />
              </div>
            </div>

            <div style={styles.checkboxGroup}>
              <input
                type="checkbox"
                id="pago"
                checked={pago}
                onChange={(e) => setPago(e.target.checked)}
              />
              <label htmlFor="pago">Já foi pago?</label>
            </div>

            {pago && (
              <div style={styles.formGroup}>
                <label style={styles.label}>Forma de Pagamento</label>
                <select
                  style={styles.select}
                  value={formaPagamento}
                  onChange={(e) => setFormaPagamento(e.target.value)}
                  required={pago}
                >
                  <option value="">Selecione</option>
                  <option value="Dinheiro">💵 Dinheiro</option>
                  <option value="Multibanco">💳 Multibanco</option>
                  <option value="MBWay">📱 MBWay</option>
                  <option value="Transferencia">🏦 Transferência Bancária</option>
                  <option value="Cheque">📄 Cheque</option>
                </select>
              </div>
            )}

            <button 
              type="submit" 
              style={styles.buttonSuccess}
              disabled={!!erroDuplicado}
            >
              💾 Guardar Fatura
            </button>
          </form>
        </div>
      )}

      {/* Lista de Faturas */}
      <div style={styles.card}>
        <h3 style={styles.cardTitle}>📋 Faturas Registadas ({faturas.length})</h3>
        
        {faturas.length === 0 ? (
          <p style={styles.empty}>Nenhuma fatura registada</p>
        ) : (
          <div style={styles.tableContainer}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th>Número</th>
                  <th>Fornecedor</th>
                  <th>Valor</th>
                  <th>Emissão</th>
                  <th>Vencimento</th>
                  <th>Estado</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {faturas.map(fatura => {
                  const status = getStatusFatura(fatura);
                  return (
                    <tr key={fatura.id}>
                      <td>{fatura.numero_fatura}</td>
                      <td>{fatura.fornecedor_nome}</td>
                      <td style={styles.valor}>{formatarValor(fatura.valor)}</td>
                      <td>{formatarData(fatura.data_emissao)}</td>
                      <td>{fatura.data_vencimento ? formatarData(fatura.data_vencimento) : '-'}</td>
                      <td>
                        <span style={{ ...styles.badge, backgroundColor: status.color + '20', color: status.color }}>
                          {status.text}
                        </span>
                      </td>
                      <td>
                        <div style={styles.actions}>
                          {!fatura.pago && (
                            <button
                              onClick={() => abrirModalPagar(fatura)}
                              style={styles.buttonSmallSuccess}
                            >
                              💳 Pagar
                            </button>
                          )}
                          <button
                            onClick={() => iniciarApagar(fatura)}
                            style={styles.buttonSmallDanger}
                          >
                            🗑️
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Criar Fornecedor Simplificado */}
      {showCriarFornecedorModal && (
        <div style={styles.modalOverlay}>
          <div style={styles.modal}>
            <h3>➕ Novo Fornecedor</h3>
            <p style={styles.modalSubtext}>Crie um fornecedor rapidamente (apenas nome)</p>
            
            <form onSubmit={handleCriarFornecedor}>
              <div style={styles.formGroup}>
                <label style={styles.label}>Nome do Fornecedor *</label>
                <input
                  type="text"
                  style={styles.input}
                  value={novoFornecedorNome}
                  onChange={(e) => setNovoFornecedorNome(e.target.value)}
                  placeholder="Ex: Fornecedor XYZ"
                  autoFocus
                  required
                />
              </div>
              
              <div style={styles.modalButtons}>
                <button 
                  type="submit" 
                  style={styles.buttonSuccess}
                  disabled={criandoFornecedor}
                >
                  {criandoFornecedor ? '🔄 A criar...' : '✅ Criar Fornecedor'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowCriarFornecedorModal(false);
                    setNovoFornecedorNome('');
                  }}
                  style={styles.buttonSecondary}
                >
                  Cancelar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Pagar */}
      {showPagarModal && faturaSelecionada && (
        <div style={styles.modalOverlay}>
          <div style={styles.modal}>
            <h3>💳 Pagar Fatura</h3>
            <p><strong>{faturaSelecionada.numero_fatura}</strong></p>
            <p>{faturaSelecionada.fornecedor_nome}</p>
            <p style={styles.valorGrande}>{formatarValor(faturaSelecionada.valor)}</p>
            
            {/* Notas de Crédito Disponíveis */}
            {notasCreditoDisponiveis.length > 0 && (
              <div style={styles.notasSection}>
                <h4>📝 Notas de Crédito Disponíveis</h4>
                <p style={styles.notasInfo}>Selecione as notas para abater no valor:</p>
                
                {notasCreditoDisponiveis.map(nota => (
                  <div key={nota.id} style={styles.notaItem}>
                    <label style={styles.notaLabel}>
                      <input
                        type="checkbox"
                        checked={notasSelecionadas.includes(nota.id)}
                        onChange={() => toggleNotaCredito(nota.id)}
                      />
                      <span>{nota.numero_nota} - {formatarValor(nota.valor)}</span>
                    </label>
                  </div>
                ))}
                
                {notasSelecionadas.length > 0 && (
                  <div style={styles.resumoNotas}>
                    <p><strong>Total a abater:</strong> {formatarValor(calcularTotalNotasSelecionadas())}</p>
                    <p><strong>Valor final:</strong> {formatarValor(
                      Math.max(0, parseFloat(faturaSelecionada.valor) - calcularTotalNotasSelecionadas())
                    )}</p>
                  </div>
                )}
              </div>
            )}
            
            <div style={styles.formGroup}>
              <label style={styles.label}>Forma de Pagamento</label>
              <select
                style={styles.select}
                value={formaPagamentoPagar}
                onChange={(e) => setFormaPagamentoPagar(e.target.value)}
              >
                <option value="">Selecione</option>
                <option value="Dinheiro">💵 Dinheiro</option>
                <option value="Multibanco">💳 Multibanco</option>
                <option value="MBWay">📱 MBWay</option>
                <option value="Transferencia">🏦 Transferência Bancária</option>
                <option value="Cheque">📄 Cheque</option>
              </select>
            </div>

            <div style={styles.modalButtons}>
              <button onClick={handlePagar} style={styles.buttonSuccess}>
                ✅ Confirmar Pagamento
              </button>
              <button
                onClick={() => {
                  setShowPagarModal(false);
                  setFaturaSelecionada(null);
                  setNotasSelecionadas([]);
                }}
                style={styles.buttonSecondary}
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Confirmar Apagar */}
      {showConfirmarApagar && faturaSelecionada && (
        <div style={styles.modalOverlay}>
          <div style={styles.modal}>
            <div style={styles.modalIcon}>⚠️</div>
            <h3>Confirmar Eliminação</h3>
            <p>Tem a certeza que deseja apagar a fatura?</p>
            <p><strong>{faturaSelecionada.numero_fatura}</strong></p>
            <p>{faturaSelecionada.fornecedor_nome}</p>
            <p style={styles.valorGrande}>{formatarValor(faturaSelecionada.valor)}</p>
            
            <div style={styles.confirmarBox}>
              <p style={styles.confirmarText}>Digite a sua senha para confirmar:</p>
              <input
                type="password"
                style={{...styles.input, borderColor: erroSenha ? '#e74c3c' : '#e0e0e0'}}
                value={senhaConfirmacao}
                onChange={(e) => {
                  setSenhaConfirmacao(e.target.value);
                  setErroSenha('');
                }}
                placeholder="Sua senha"
                autoFocus
              />
              {erroSenha && <p style={styles.erroSenha}>{erroSenha}</p>}
            </div>

            <div style={styles.modalButtons}>
              <button onClick={confirmarApagar} style={styles.buttonDanger}>
                🗑️ Confirmar Eliminação
              </button>
              <button
                onClick={() => {
                  setShowConfirmarApagar(false);
                  setFaturaSelecionada(null);
                  setSenhaConfirmacao('');
                  setErroSenha('');
                }}
                style={styles.buttonSecondary}
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}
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
  buttonDanger: {
    background: '#e74c3c',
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
  },
  buttonSmallSuccess: {
    background: '#27ae60',
    color: 'white',
    border: 'none',
    padding: '5px 10px',
    borderRadius: '4px',
    cursor: 'pointer',
    fontSize: '12px',
    marginRight: '5px',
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
  errorBox: {
    background: '#f8d7da',
    color: '#721c24',
    padding: '12px',
    borderRadius: '8px',
    marginBottom: '15px',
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
  label: {
    display: 'block',
    marginBottom: '5px',
    fontWeight: 600,
    color: '#333',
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
  valor: {
    fontWeight: 600,
    color: '#27ae60',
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
  modalOverlay: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.5)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1000,
  },
  modal: {
    background: 'white',
    padding: '30px',
    borderRadius: '12px',
    width: '90%',
    maxWidth: '500px',
    maxHeight: '90vh',
    overflowY: 'auto',
    textAlign: 'center',
  },
  modalIcon: {
    fontSize: '48px',
    marginBottom: '10px',
  },
  valorGrande: {
    fontSize: '24px',
    fontWeight: 700,
    color: '#27ae60',
    margin: '15px 0',
  },
  notasSection: {
    background: '#f8f9fa',
    padding: '15px',
    borderRadius: '8px',
    marginBottom: '15px',
    textAlign: 'left',
  },
  notasInfo: {
    fontSize: '13px',
    color: '#666',
    marginBottom: '10px',
  },
  notaItem: {
    padding: '8px',
    background: 'white',
    borderRadius: '4px',
    marginBottom: '5px',
  },
  notaLabel: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    cursor: 'pointer',
  },
  resumoNotas: {
    marginTop: '15px',
    padding: '10px',
    background: '#d4edda',
    borderRadius: '4px',
    color: '#155724',
  },
  confirmarBox: {
    margin: '20px 0',
    textAlign: 'left',
  },
  confirmarText: {
    fontSize: '14px',
    color: '#666',
    marginBottom: '10px',
  },
  erroSenha: {
    color: '#e74c3c',
    fontSize: '13px',
    marginTop: '5px',
  },
  modalButtons: {
    display: 'flex',
    gap: '10px',
    justifyContent: 'center',
    marginTop: '20px',
  },
  fornecedorSelectGroup: {
    display: 'flex',
    gap: '10px',
    alignItems: 'center',
  },
  buttonNovoFornecedor: {
    background: '#3498db',
    color: 'white',
    border: 'none',
    padding: '10px 15px',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '13px',
    fontWeight: 600,
    whiteSpace: 'nowrap',
  },
  modalSubtext: {
    color: '#666',
    fontSize: '14px',
    marginBottom: '20px',
  },
};
