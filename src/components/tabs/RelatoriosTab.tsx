import React, { useState, useEffect } from 'react';
import { Fornecedor, Fatura, NotaCredito } from '../../types';

const API_BASE = 'http://localhost:3001/api';

export default function RelatoriosTab() {
  const [fornecedores, setFornecedores] = useState<Fornecedor[]>([]);
  const [tipoRelatorio, setTipoRelatorio] = useState<'fornecedor' | 'geral'>('fornecedor');
  const [fornecedorId, setFornecedorId] = useState('');
  const [mes, setMes] = useState(new Date().getMonth());
  const [ano, setAno] = useState(new Date().getFullYear());
  const [estado, setEstado] = useState<'todas' | 'pagas' | 'pendentes'>('todas');
  const [resultado, setResultado] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const meses = [
    'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
  ];

  useEffect(() => {
    loadFornecedores();
  }, []);

  const loadFornecedores = async () => {
    try {
      const response = await fetch(`${API_BASE}/fornecedores`);
      setFornecedores(await response.json());
    } catch (err) {
      console.error('Erro ao carregar fornecedores:', err);
    }
  };

  const gerarRelatorio = async () => {
    setLoading(true);
    try {
      const endpoint = tipoRelatorio === 'fornecedor'
        ? `${API_BASE}/relatorios/avenca-fornecedor?fornecedorId=${fornecedorId}&mes=${mes}&ano=${ano}&estado=${estado}`
        : `${API_BASE}/relatorios/avenca-geral?mes=${mes}&ano=${ano}&estado=${estado}`;

      const response = await fetch(endpoint);
      const data = await response.json();
      setResultado(data);
    } catch (err) {
      alert('❌ Erro ao gerar relatório');
    } finally {
      setLoading(false);
    }
  };

  const gerarPDF = () => {
    if (!resultado) return;

    const fornecedor = tipoRelatorio === 'fornecedor' && fornecedorId
      ? fornecedores.find(f => f.id === fornecedorId)
      : null;

    const fornecedorNome = fornecedor?.nome || 'Todos os Fornecedores';

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8">
        <title>Relatório - ${fornecedorNome} - ${meses[mes]} ${ano}</title>
        <style>
          body { font-family: Arial, sans-serif; margin: 40px; }
          h1 { color: #333; border-bottom: 2px solid #667eea; padding-bottom: 10px; }
          h2 { color: #666; font-size: 16px; }
          .header { text-align: center; margin-bottom: 30px; }
          .fornecedor-info { background: #f8f9fa; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #667eea; }
          .fornecedor-info h3 { margin-top: 0; color: #667eea; }
          .fornecedor-dados { display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; }
          .fornecedor-dado { font-size: 13px; }
          .fornecedor-dado strong { color: #333; }
          .resumo { display: flex; gap: 20px; margin: 20px 0; flex-wrap: wrap; }
          .resumo-item { background: #f5f5f5; padding: 15px; border-radius: 8px; text-align: center; min-width: 120px; }
          .resumo-label { font-size: 12px; color: #666; display: block; }
          .resumo-valor { font-size: 18px; font-weight: bold; color: #333; display: block; margin-top: 5px; }
          .notas-credito { background: #fff3cd; padding: 15px; border-radius: 8px; margin: 15px 0; }
          table { width: 100%; border-collapse: collapse; margin-top: 20px; }
          th { background: #667eea; color: white; padding: 10px; text-align: left; }
          td { padding: 10px; border-bottom: 1px solid #ddd; }
          .valor { font-weight: bold; color: #27ae60; }
          .pago { color: #27ae60; }
          .pendente { color: #e74c3c; }
          .footer { margin-top: 30px; text-align: center; font-size: 12px; color: #999; border-top: 1px solid #ddd; padding-top: 20px; }
          @media print { .no-print { display: none; } }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>🏪 Meu Super Pro</h1>
          <h2>${tipoRelatorio === 'fornecedor' ? 'Relatório por Fornecedor' : 'Relatório Geral'}</h2>
          <p><strong>${fornecedorNome}</strong></p>
          <p>${meses[mes]} de ${ano}</p>
        </div>

        ${fornecedor ? `
        <div class="fornecedor-info">
          <h3>📋 Dados do Fornecedor</h3>
          <div class="fornecedor-dados">
            <div class="fornecedor-dado"><strong>Nome:</strong> ${fornecedor.nome || '-'}</div>
            <div class="fornecedor-dado"><strong>NIF:</strong> ${fornecedor.nif || '-'}</div>
            <div class="fornecedor-dado"><strong>Telefone:</strong> ${fornecedor.telefone || '-'}</div>
            <div class="fornecedor-dado"><strong>Email:</strong> ${fornecedor.email || '-'}</div>
            <div class="fornecedor-dado"><strong>NIB/IBAN:</strong> ${fornecedor.nib_iban || '-'}</div>
            <div class="fornecedor-dado"><strong>Morada:</strong> ${fornecedor.morada || '-'}</div>
          </div>
        </div>
        ` : ''}

        <div class="resumo">
          <div class="resumo-item">
            <span class="resumo-label">Total Faturas</span>
            <span class="resumo-valor">${resultado.resumo.totalFaturas}</span>
          </div>
          <div class="resumo-item">
            <span class="resumo-label">Total</span>
            <span class="resumo-valor">${formatarValor(resultado.resumo.total)}</span>
          </div>
          <div class="resumo-item">
            <span class="resumo-label">Total Pago</span>
            <span class="resumo-valor" style="color: #27ae60;">${formatarValor(resultado.resumo.totalPago)}</span>
          </div>
          ${resultado.resumo.totalNotasCredito !== undefined ? `
          <div class="resumo-item">
            <span class="resumo-label">Notas de Crédito</span>
            <span class="resumo-valor" style="color: #f39c12;">${formatarValor(resultado.resumo.totalNotasCredito)}</span>
          </div>
          ` : ''}
          <div class="resumo-item">
            <span class="resumo-label">Pendente</span>
            <span class="resumo-valor" style="color: #e74c3c;">${formatarValor(resultado.resumo.totalPendente)}</span>
          </div>
          ${resultado.resumo.totalPendenteComAbate !== undefined ? `
          <div class="resumo-item" style="background: #d4edda;">
            <span class="resumo-label">Pendente c/ Abate</span>
            <span class="resumo-valor" style="color: #155724;">${formatarValor(resultado.resumo.totalPendenteComAbate)}</span>
          </div>
          ` : ''}
        </div>

        ${resultado.notasCredito && resultado.notasCredito.length > 0 ? `
        <div class="notas-credito">
          <h3>📝 Notas de Crédito Disponíveis</h3>
          <ul>
            ${resultado.notasCredito.map((nc: NotaCredito) => `
              <li>${nc.numero_nota} - ${formatarValor(nc.valor)}</li>
            `).join('')}
          </ul>
        </div>
        ` : ''}

        <table>
          <thead>
            <tr>
              <th>Número</th>
              <th>Fornecedor</th>
              <th>Valor</th>
              <th>Emissão</th>
              <th>Vencimento</th>
              <th>Estado</th>
            </tr>
          </thead>
          <tbody>
            ${resultado.faturas.map((f: Fatura) => `
              <tr>
                <td>${f.numero_fatura}</td>
                <td>${f.fornecedor_nome}</td>
                <td class="valor">${formatarValor(f.valor)}</td>
                <td>${formatarData(f.data_emissao)}</td>
                <td>${f.data_vencimento ? formatarData(f.data_vencimento) : '-'}</td>
                <td class="${f.pago ? 'pago' : 'pendente'}">${f.pago ? '✅ Pago' : '❌ Pendente'}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>

        <div class="footer">
          <p>Meu Super Pro - Relatório gerado em ${new Date().toLocaleString('pt-PT')}</p>
          <p>Documento gerado automaticamente pelo sistema</p>
        </div>

        <div class="no-print" style="text-align: center; margin-top: 30px;">
          <button onclick="window.print()" style="padding: 10px 20px; font-size: 16px; cursor: pointer;">🖨️ Imprimir / Guardar PDF</button>
        </div>
      </body>
      </html>
    `;

    const janela = window.open('', '_blank');
    if (janela) {
      janela.document.write(html);
      janela.document.close();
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

  return (
    <div style={styles.container}>
      <h2 style={styles.title}>📊 Relatórios</h2>

      {/* Filtros */}
      <div style={styles.card}>
        <div style={styles.filtrosGrid}>
          <div style={styles.formGroup}>
            <label style={styles.label}>Tipo de Relatório</label>
            <select
              style={styles.select}
              value={tipoRelatorio}
              onChange={(e) => setTipoRelatorio(e.target.value as any)}
            >
              <option value="fornecedor">📄 Relatório por Fornecedor</option>
              <option value="geral">📊 Relatório Geral</option>
            </select>
          </div>

          {tipoRelatorio === 'fornecedor' && (
            <div style={styles.formGroup}>
              <label style={styles.label}>Fornecedor</label>
              <select
                style={styles.select}
                value={fornecedorId}
                onChange={(e) => setFornecedorId(e.target.value)}
              >
                <option value="">Selecione</option>
                {fornecedores.map(f => (
                  <option key={f.id} value={f.id}>{f.nome}</option>
                ))}
              </select>
            </div>
          )}

          <div style={styles.formGroup}>
            <label style={styles.label}>Mês</label>
            <select
              style={styles.select}
              value={mes}
              onChange={(e) => setMes(parseInt(e.target.value))}
            >
              {meses.map((m, i) => (
                <option key={i} value={i}>{m}</option>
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
              {[ano - 2, ano - 1, ano, ano + 1, ano + 2].map(a => (
                <option key={a} value={a}>{a}</option>
              ))}
            </select>
          </div>

          <div style={styles.formGroup}>
            <label style={styles.label}>Estado</label>
            <select
              style={styles.select}
              value={estado}
              onChange={(e) => setEstado(e.target.value as any)}
            >
              <option value="todas">📋 Todas</option>
              <option value="pagas">✅ Apenas Pagas</option>
              <option value="pendentes">❌ Apenas Pendentes</option>
            </select>
          </div>
        </div>

        <button
          onClick={gerarRelatorio}
          style={styles.buttonPrimary}
          disabled={loading || (tipoRelatorio === 'fornecedor' && !fornecedorId)}
        >
          {loading ? '🔄 A gerar...' : '📊 Gerar Relatório'}
        </button>
      </div>

      {/* Resultado */}
      {resultado && (
        <div style={styles.card} className="printable">
          <div style={styles.relatorioHeader}>
            <div>
              <h3 style={styles.relatorioTitle}>
                {tipoRelatorio === 'fornecedor' ? '📄 Relatório por Fornecedor' : '📊 Relatório Geral'}
              </h3>
              <p style={styles.relatorioPeriodo}>
                {meses[mes]} de {ano}
              </p>
            </div>
            <button onClick={gerarPDF} style={styles.buttonPDF}>
              📄 Gerar PDF
            </button>
          </div>

          {/* Resumo */}
          <div style={styles.resumo}>
            <div style={styles.resumoItem}>
              <span style={styles.resumoLabel}>Total de Faturas</span>
              <span style={styles.resumoValor}>{resultado.resumo.totalFaturas}</span>
            </div>
            <div style={styles.resumoItem}>
              <span style={styles.resumoLabel}>Total</span>
              <span style={styles.resumoValor}>{formatarValor(resultado.resumo.total)}</span>
            </div>
            <div style={styles.resumoItem}>
              <span style={styles.resumoLabel}>Total Pago</span>
              <span style={{ ...styles.resumoValor, color: '#27ae60' }}>
                {formatarValor(resultado.resumo.totalPago)}
              </span>
            </div>
            
            {resultado.resumo.totalNotasCredito !== undefined && (
              <div style={styles.resumoItem}>
                <span style={styles.resumoLabel}>Notas de Crédito Disp.</span>
                <span style={{ ...styles.resumoValor, color: '#f39c12' }}>
                  {formatarValor(resultado.resumo.totalNotasCredito)}
                </span>
              </div>
            )}
            
            <div style={styles.resumoItem}>
              <span style={styles.resumoLabel}>Total Pendente</span>
              <span style={{ ...styles.resumoValor, color: '#e74c3c' }}>
                {formatarValor(resultado.resumo.totalPendente)}
              </span>
            </div>
            
            {resultado.resumo.totalPendenteComAbate !== undefined && (
              <div style={{...styles.resumoItem, background: '#d4edda'}}>
                <span style={styles.resumoLabel}>Pendente c/ Abate NC</span>
                <span style={{ ...styles.resumoValor, color: '#155724' }}>
                  {formatarValor(resultado.resumo.totalPendenteComAbate)}
                </span>
              </div>
            )}
          </div>

          {/* Notas de Crédito Disponíveis */}
          {resultado.notasCredito && resultado.notasCredito.length > 0 && (
            <div style={styles.notasCreditoSection}>
              <h4>📝 Notas de Crédito Disponíveis</h4>
              <div style={styles.notasList}>
                {resultado.notasCredito.map((nc: NotaCredito) => (
                  <div key={nc.id} style={styles.notaItem}>
                    <span>{nc.numero_nota}</span>
                    <span style={styles.notaValor}>{formatarValor(nc.valor)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Tabela de Faturas */}
          {resultado.faturas.length > 0 ? (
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
                  </tr>
                </thead>
                <tbody>
                  {resultado.faturas.map((fatura: Fatura) => (
                    <tr key={fatura.id}>
                      <td>{fatura.numero_fatura}</td>
                      <td>{fatura.fornecedor_nome}</td>
                      <td style={styles.valor}>{formatarValor(fatura.valor)}</td>
                      <td>{formatarData(fatura.data_emissao)}</td>
                      <td>{fatura.data_vencimento ? formatarData(fatura.data_vencimento) : '-'}</td>
                      <td>
                        <span style={{
                          ...styles.badge,
                          backgroundColor: fatura.pago ? '#d4edda' : '#f8d7da',
                          color: fatura.pago ? '#155724' : '#721c24',
                        }}>
                          {fatura.pago ? '✅ Pago' : '❌ Pendente'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p style={styles.empty}>Nenhuma fatura encontrada para o período selecionado</p>
          )}
        </div>
      )}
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
  card: {
    background: 'white',
    borderRadius: '12px',
    padding: '25px',
    marginBottom: '20px',
    boxShadow: '0 4px 15px rgba(0,0,0,0.1)',
  },
  filtrosGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
    gap: '15px',
    marginBottom: '20px',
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
  buttonPDF: {
    background: '#e74c3c',
    color: 'white',
    border: 'none',
    padding: '10px 20px',
    borderRadius: '8px',
    cursor: 'pointer',
    fontSize: '14px',
    fontWeight: 600,
  },
  relatorioHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '25px',
    paddingBottom: '15px',
    borderBottom: '2px solid #e0e0e0',
  },
  relatorioTitle: {
    margin: 0,
    color: '#333',
  },
  relatorioPeriodo: {
    color: '#666',
    marginTop: '5px',
  },
  resumo: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
    gap: '15px',
    marginBottom: '25px',
  },
  resumoItem: {
    background: '#f8f9fa',
    padding: '15px',
    borderRadius: '8px',
    textAlign: 'center',
  },
  resumoLabel: {
    display: 'block',
    fontSize: '12px',
    color: '#666',
    marginBottom: '5px',
  },
  resumoValor: {
    display: 'block',
    fontSize: '18px',
    fontWeight: 700,
    color: '#333',
  },
  notasCreditoSection: {
    background: '#fff3cd',
    padding: '15px',
    borderRadius: '8px',
    marginBottom: '20px',
  },
  notasList: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '10px',
    marginTop: '10px',
  },
  notaItem: {
    background: 'white',
    padding: '8px 12px',
    borderRadius: '4px',
    display: 'flex',
    justifyContent: 'space-between',
    gap: '15px',
    fontSize: '13px',
  },
  notaValor: {
    fontWeight: 600,
    color: '#f39c12',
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
  empty: {
    textAlign: 'center',
    color: '#999',
    padding: '40px',
  },
};
