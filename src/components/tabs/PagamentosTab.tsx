import React, { useState, useEffect } from 'react';
import { Fatura, Fornecedor, NotaCredito, Utilizador } from '../../types';

interface PagamentosTabProps {
  utilizador: Utilizador;
}

const API_BASE = 'http://localhost:3001/api';

export default function PagamentosTab({ utilizador }: PagamentosTabProps) {
  const [fornecedores, setFornecedores] = useState<Fornecedor[]>([]);
  const [faturas, setFaturas] = useState<Fatura[]>([]);
  const [notasCredito, setNotasCredito] = useState<NotaCredito[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Filtros
  const [fornecedorId, setFornecedorId] = useState('');
  const [mes, setMes] = useState(new Date().getMonth());
  const [ano, setAno] = useState(new Date().getFullYear());
  
  // Pagamento
  const [faturaSelecionada, setFaturaSelecionada] = useState<Fatura | null>(null);
  const [formaPagamento, setFormaPagamento] = useState('');
  const [notasSelecionadas, setNotasSelecionadas] = useState<string[]>([]);
  const [showPagarModal, setShowPagarModal] = useState(false);
  const [processandoPagamento, setProcessandoPagamento] = useState(false);

  const meses = [
    'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
  ];

  useEffect(() => {
    carregarFornecedores();
  }, []);

  useEffect(() => {
    if (fornecedorId) {
      carregarFaturasENotas();
    }
  }, [fornecedorId, mes, ano]);

  const carregarFornecedores = async () => {
    try {
      const response = await fetch(`${API_BASE}/fornecedores`);
      const data = await response.json();
      setFornecedores(data);
    } catch (err) {
      console.error('Erro ao carregar fornecedores:', err);
    } finally {
      setLoading(false);
    }
  };

  const carregarFaturasENotas = async () => {
    if (!fornecedorId) return;
    
    setLoading(true);
    try {
      // Carregar faturas pendentes do fornecedor no mês/ano selecionado
      const [faturasRes, notasRes] = await Promise.all([
        fetch(`${API_BASE}/faturas?fornecedorId=${fornecedorId}&mes=${mes}&ano=${ano}&estado=pendentes`),
        fetch(`${API_BASE}/faturas/notas-credito-disponiveis/${fornecedorId}`),
      ]);
      
      setFaturas(await faturasRes.json());
      setNotasCredito(await notasRes.json());
    } catch (err) {
      console.error('Erro ao carregar dados:', err);
    } finally {
      setLoading(false);
    }
  };

  const abrirModalPagar = (fatura: Fatura) => {
    setFaturaSelecionada(fatura);
    setShowPagarModal(true);
    setNotasSelecionadas([]);
    setFormaPagamento('');
  };

  const handlePagar = async () => {
    if (!faturaSelecionada || !formaPagamento) {
      alert('❌ Selecione a forma de pagamento');
      return;
    }

    setProcessandoPagamento(true);
    try {
      const response = await fetch(`${API_BASE}/faturas/${faturaSelecionada.id}/pagar`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          formaPagamento,
          notasCreditoIds: notasSelecionadas,
        }),
      });

      if (response.ok) {
        const data = await response.json();
        const totalNotas = data.totalNotasUtilizadas || 0;
        
        let msg = '✅ Fatura paga com sucesso!';
        if (totalNotas > 0) {
          msg += `\n💰 Notas de crédito utilizadas: ${formatarValor(totalNotas)}`;
        }
        alert(msg);
        
        setShowPagarModal(false);
        setFaturaSelecionada(null);
        setFormaPagamento('');
        setNotasSelecionadas([]);
        carregarFaturasENotas();
      } else {
        const data = await response.json();
        alert('❌ Erro: ' + data.erro);
      }
    } catch (err) {
      alert('❌ Erro ao processar pagamento');
    } finally {
      setProcessandoPagamento(false);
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
    return notasCredito
      .filter(nc => notasSelecionadas.includes(nc.id))
      .reduce((acc, nc) => acc + parseFloat(nc.valor), 0);
  };

  const calcularValorFinal = () => {
    if (!faturaSelecionada) return 0;
    const totalNotas = calcularTotalNotasSelecionadas();
    return Math.max(0, parseFloat(faturaSelecionada.valor) - totalNotas);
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

  const anos = Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - 2 + i);

  if (loading && fornecedores.length === 0) {
    return <div style={styles.loading}>🔄 A carregar...</div>;
  }

  return (
    <div style={styles.container}>
      <h2 style={styles.title}>💳 Pagamento de Faturas</h2>

      {/* Filtros */}
      <div style={styles.card}>
        <h3 style={styles.cardTitle}>📋 Selecionar Faturas</h3>
        
        <div style={styles.filtrosGrid}>
          <div style={styles.formGroup}>
            <label style={styles.label}>Fornecedor *</label>
            <select
              style={styles.select}
              value={fornecedorId}
              onChange={(e) => setFornecedorId(e.target.value)}
            >
              <option value="">Selecione um fornecedor</option>
              {fornecedores.map(f => (
                <option key={f.id} value={f.id}>{f.nome}</option>
              ))}
            </select>
          </div>

          <div style={styles.formGroup}>
            <label style={styles.label}>Mês</label>
            <select
              style={styles.select}
              value={mes}
              onChange={(e) => setMes(parseInt(e.target.value))}
            >
              {meses.map((m, index) => (
                <option key={index} value={index}>{m}</option>
              ))}
            </select>
          </div>

          <div style={styles.formGroup}>
            <label style={styles.label}>Ano</label>
            <select
              style={styles.select}
              value={ano}
              onChange={(e) => setAno(parseInt(e.target.value))}
            >
              {anos.map(a => (
                <option key={a} value={a}>{a}</option>
              ))}
            </select>
          </div>
        </div>

        <button 
          onClick={carregarFaturasENotas} 
          style={styles.buttonPrimary}
          disabled={!fornecedorId}
        >
          🔍 Pesquisar Faturas
        </button>
      </div>

      {/* Resumo das Notas de Crédito Disponíveis */}
      {fornecedorId && notasCredito.length > 0 && (
        <div style={{...styles.card, background: '#e8f5e9'}}>
          <h3 style={styles.cardTitle}>📄 Notas de Crédito Disponíveis</h3>
          <div style={styles.notasGrid}>
            {notasCredito.map(nota => (
              <div key={nota.id} style={styles.notaCard}>
                <span style={styles.notaNumero}>{nota.numero_nota}</span>
                <span style={styles.notaValor}>{formatarValor(nota.valor)}</span>
              </div>
            ))}
          </div>
          <div style={styles.totalNotas}>
            <strong>Total disponível:</strong> {formatarValor(notasCredito.reduce((acc, nc) => acc + parseFloat(nc.valor), 0))}
          </div>
        </div>
      )}

      {/* Lista de Faturas */}
      {fornecedorId && (
        <div style={styles.card}>
          <h3 style={styles.cardTitle}>
            📋 Faturas Pendentes 
            {faturas.length > 0 && <span style={styles.contador}>({faturas.length})</span>}
          </h3>
          
          {loading ? (
            <p style={styles.empty}>🔄 A carregar...</p>
          ) : faturas.length === 0 ? (
            <p style={styles.empty}>Nenhuma fatura pendente para este período</p>
          ) : (
            <div style={styles.tableContainer}>
              <table style={styles.table}>
                <thead>
                  <tr>
                    <th>Número</th>
                    <th>Valor</th>
                    <th>Emissão</th>
                    <th>Vencimento</th>
                    <th>Estado</th>
                    <th>Ação</th>
                  </tr>
                </thead>
                <tbody>
                  {faturas.map(fatura => {
                    const status = getStatusFatura(fatura);
                    return (
                      <tr key={fatura.id}>
                        <td>{fatura.numero_fatura}</td>
                        <td style={styles.valor}>{formatarValor(fatura.valor)}</td>
                        <td>{formatarData(fatura.data_emissao)}</td>
                        <td>{fatura.data_vencimento ? formatarData(fatura.data_vencimento) : '-'}</td>
                        <td>
                          <span style={{ ...styles.badge, backgroundColor: status.color + '20', color: status.color }}>
                            {status.text}
                          </span>
                        </td>
                        <td>
                          <button
                            onClick={() => abrirModalPagar(fatura)}
                            style={styles.buttonPagar}
                          >
                            💳 Pagar
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          
          {faturas.length > 0 && (
            <div style={styles.resumo}>
              <strong>Total a pagar:</strong> {formatarValor(faturas.reduce((acc, f) => acc + parseFloat(f.valor), 0))}
            </div>
          )}
        </div>
      )}

      {/* Modal de Pagamento */}
      {showPagarModal && faturaSelecionada && (
        <div style={styles.modalOverlay}>
          <div style={styles.modal}>
            <h3>💳 Confirmar Pagamento</h3>
            
            <div style={styles.faturaInfo}>
              <p><strong>Fatura:</strong> {faturaSelecionada.numero_fatura}</p>
              <p><strong>Fornecedor:</strong> {faturaSelecionada.fornecedor_nome}</p>
              <p style={styles.valorGrande}>{formatarValor(faturaSelecionada.valor)}</p>
            </div>

            {/* Notas de Crédito Disponíveis */}
            {notasCredito.length > 0 && (
              <div style={styles.notasSection}>
                <h4>📄 Notas de Crédito para Abater</h4>
                <p style={styles.notasInfo}>Selecione as notas para abater no valor:</p>
                
                {notasCredito.map(nota => (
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
                    <p><strong>Valor final a pagar:</strong> {formatarValor(calcularValorFinal())}</p>
                  </div>
                )}
              </div>
            )}

            <div style={styles.formGroup}>
              <label style={styles.label}>Forma de Pagamento *</label>
              <select
                style={styles.select}
                value={formaPagamento}
                onChange={(e) => setFormaPagamento(e.target.value)}
                required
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
              <button 
                onClick={handlePagar} 
                style={styles.buttonSuccess}
                disabled={!formaPagamento || processandoPagamento}
              >
                {processandoPagamento ? '🔄 A processar...' : '✅ Confirmar Pagamento'}
              </button>
              <button
                onClick={() => {
                  setShowPagarModal(false);
                  setFaturaSelecionada(null);
                  setNotasSelecionadas([]);
                  setFormaPagamento('');
                }}
                style={styles.buttonSecondary}
                disabled={processandoPagamento}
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
  title: {
    color: 'white',
    marginBottom: '20px',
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
  filtrosGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
    gap: '15px',
    marginBottom: '20px',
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
  buttonPrimary: {
    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
    color: 'white',
    border: 'none',
    padding: '12px 24px',
    borderRadius: '8px',
    cursor: 'pointer',
    fontSize: '14px',
    fontWeight: 600,
  },
  buttonPagar: {
    background: '#27ae60',
    color: 'white',
    border: 'none',
    padding: '8px 16px',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '13px',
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
  },
  notasGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))',
    gap: '10px',
    marginBottom: '15px',
  },
  notaCard: {
    background: 'white',
    padding: '12px',
    borderRadius: '8px',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '5px',
    boxShadow: '0 2px 5px rgba(0,0,0,0.1)',
  },
  notaNumero: {
    fontSize: '13px',
    fontWeight: 600,
    color: '#333',
  },
  notaValor: {
    fontSize: '14px',
    color: '#27ae60',
    fontWeight: 600,
  },
  totalNotas: {
    marginTop: '10px',
    paddingTop: '10px',
    borderTop: '1px solid #c8e6c9',
    fontSize: '16px',
    color: '#2e7d32',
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
  contador: {
    color: '#666',
    fontWeight: 'normal',
  },
  empty: {
    textAlign: 'center',
    color: '#999',
    padding: '40px',
  },
  resumo: {
    marginTop: '20px',
    paddingTop: '15px',
    borderTop: '2px solid #e0e0e0',
    fontSize: '16px',
    color: '#333',
    textAlign: 'right',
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
  },
  faturaInfo: {
    background: '#f8f9fa',
    padding: '15px',
    borderRadius: '8px',
    marginBottom: '20px',
  },
  valorGrande: {
    fontSize: '24px',
    fontWeight: 700,
    color: '#27ae60',
    marginTop: '10px',
  },
  notasSection: {
    background: '#f8f9fa',
    padding: '15px',
    borderRadius: '8px',
    marginBottom: '20px',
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
  modalButtons: {
    display: 'flex',
    gap: '10px',
    justifyContent: 'center',
    marginTop: '20px',
  },
};
