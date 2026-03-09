import React, { useState, useEffect } from 'react';
import { Fatura, Fornecedor, NotaCredito } from '../../types';

const API_BASE = 'http://localhost:3001/api';

// Cores para os gráficos
const COLORS = {
  primary: '#667eea',
  secondary: '#764ba2',
  success: '#27ae60',
  warning: '#f39c12',
  danger: '#e74c3c',
  info: '#3498db',
  light: '#ecf0f1',
  dark: '#2c3e50',
};

interface DashboardData {
  totalFaturasPagar: number;
  totalPagoMes: number;
  totalNotasCredito: number;
  valorTotalPagar: number;
  topFornecedores: { nome: string; valor: number }[];
  faturasAVencerSemana: Fatura[];
  faturasPorMes: { mes: string; total: number; pago: number; pendente: number }[];
  faturasPorFornecedor: { nome: string; valor: number; quantidade: number }[];
  distribuicaoEstado: { pago: number; pendente: number };
}

export default function DashboardFinanceiroTab() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [faturas, setFaturas] = useState<Fatura[]>([]);
  const [fornecedores, setFornecedores] = useState<Fornecedor[]>([]);
  const [notasCredito, setNotasCredito] = useState<NotaCredito[]>([]);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [faturasRes, fornecedoresRes, notasRes] = await Promise.all([
        fetch(`${API_BASE}/faturas`),
        fetch(`${API_BASE}/fornecedores`),
        fetch(`${API_BASE}/notas-credito`),
      ]);

      const faturasData = await faturasRes.json();
      const fornecedoresData = await fornecedoresRes.json();
      const notasData = await notasRes.json();

      setFaturas(faturasData);
      setFornecedores(fornecedoresData);
      setNotasCredito(notasData);

      processarDados(faturasData, fornecedoresData, notasData);
    } catch (err) {
      console.error('Erro ao carregar dados:', err);
    } finally {
      setLoading(false);
    }
  };

  const processarDados = (
    faturas: Fatura[],
    fornecedores: Fornecedor[],
    notasCredito: NotaCredito[]
  ) => {
    const hoje = new Date();
    const inicioMes = new Date(hoje.getFullYear(), hoje.getMonth(), 1);
    const fimSemana = new Date(hoje.getTime() + 7 * 24 * 60 * 60 * 1000);

    // Total de faturas por pagar
    const faturasPendentes = faturas.filter((f) => !f.pago);
    const totalFaturasPagar = faturasPendentes.length;
    const valorTotalPagar = faturasPendentes.reduce(
      (acc, f) => acc + parseFloat(f.valor.toString()),
      0
    );

    // Total pago este mês
    const faturasPagasMes = faturas.filter(
      (f) =>
        f.pago &&
        f.data_pagamento &&
        new Date(f.data_pagamento) >= inicioMes
    );
    const totalPagoMes = faturasPagasMes.reduce(
      (acc, f) => acc + parseFloat(f.valor.toString()),
      0
    );

    // Total de notas de crédito
    const totalNotasCredito = notasCredito.reduce(
      (acc, nc) => acc + parseFloat(nc.valor.toString()),
      0
    );

    // Top 5 fornecedores mais caros
    const fornecedorMap = new Map<string, number>();
    faturas.forEach((f) => {
      const valor = fornecedorMap.get(f.fornecedor_nome) || 0;
      fornecedorMap.set(
        f.fornecedor_nome,
        valor + parseFloat(f.valor.toString())
      );
    });
    const topFornecedores = Array.from(fornecedorMap.entries())
      .map(([nome, valor]) => ({ nome, valor }))
      .sort((a, b) => b.valor - a.valor)
      .slice(0, 5);

    // Faturas a vencer esta semana
    const faturasAVencerSemana = faturasPendentes.filter((f) => {
      if (!f.data_vencimento) return false;
      const vencimento = new Date(f.data_vencimento);
      return vencimento <= fimSemana && vencimento >= hoje;
    });

    // Faturas por mês (últimos 6 meses)
    const faturasPorMes: {
      mes: string;
      total: number;
      pago: number;
      pendente: number;
    }[] = [];
    for (let i = 5; i >= 0; i--) {
      const mes = new Date(hoje.getFullYear(), hoje.getMonth() - i, 1);
      const mesStr = mes.toLocaleDateString('pt-PT', {
        month: 'short',
        year: '2-digit',
      });
      const faturasMes = faturas.filter((f) => {
        const dataEmissao = new Date(f.data_emissao);
        return (
          dataEmissao.getMonth() === mes.getMonth() &&
          dataEmissao.getFullYear() === mes.getFullYear()
        );
      });
      const total = faturasMes.reduce(
        (acc, f) => acc + parseFloat(f.valor.toString()),
        0
      );
      const pago = faturasMes
        .filter((f) => f.pago)
        .reduce((acc, f) => acc + parseFloat(f.valor.toString()), 0);
      faturasPorMes.push({ mes: mesStr, total, pago, pendente: total - pago });
    }

    // Faturas por fornecedor (top 10)
    const fornecedorStats = new Map<
      string,
      { valor: number; quantidade: number }
    >();
    faturas.forEach((f) => {
      const stats = fornecedorStats.get(f.fornecedor_nome) || {
        valor: 0,
        quantidade: 0,
      };
      stats.valor += parseFloat(f.valor.toString());
      stats.quantidade++;
      fornecedorStats.set(f.fornecedor_nome, stats);
    });
    const faturasPorFornecedor = Array.from(fornecedorStats.entries())
      .map(([nome, stats]) => ({ nome, ...stats }))
      .sort((a, b) => b.valor - a.valor)
      .slice(0, 10);

    // Distribuição por estado
    const totalPago = faturas
      .filter((f) => f.pago)
      .reduce((acc, f) => acc + parseFloat(f.valor.toString()), 0);
    const totalPendente = faturas
      .filter((f) => !f.pago)
      .reduce((acc, f) => acc + parseFloat(f.valor.toString()), 0);

    setData({
      totalFaturasPagar,
      totalPagoMes,
      totalNotasCredito,
      valorTotalPagar,
      topFornecedores,
      faturasAVencerSemana,
      faturasPorMes,
      faturasPorFornecedor,
      distribuicaoEstado: { pago: totalPago, pendente: totalPendente },
    });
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

  // Componente de gráfico de barras simples
  const BarChart = ({
    data,
    maxValue,
  }: {
    data: { label: string; value: number; color: string }[];
    maxValue: number;
  }) => {
    return (
      <div style={styles.barChart}>
        {data.map((item, index) => (
          <div key={index} style={styles.barContainer}>
            <div style={styles.barLabel}>{item.label}</div>
            <div style={styles.barWrapper}>
              <div
                style={{
                  ...styles.bar,
                  width: `${(item.value / maxValue) * 100}%`,
                  backgroundColor: item.color,
                }}
              />
            </div>
            <div style={styles.barValue}>{formatarValor(item.value)}</div>
          </div>
        ))}
      </div>
    );
  };

  // Componente de gráfico de linhas simples
  const LineChart = ({
    data,
  }: {
    data: { label: string; pago: number; pendente: number }[];
  }) => {
    const maxValue = Math.max(
      ...data.map((d) => Math.max(d.pago, d.pendente))
    );
    const pointsPago = data.map((d, i) => ({
      x: (i / (data.length - 1)) * 100,
      y: 100 - (d.pago / maxValue) * 80,
    }));
    const pointsPendente = data.map((d, i) => ({
      x: (i / (data.length - 1)) * 100,
      y: 100 - (d.pendente / maxValue) * 80,
    }));

    const pathPago = pointsPago
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`)
      .join(' ');
    const pathPendente = pointsPendente
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`)
      .join(' ');

    return (
      <div style={styles.lineChartContainer}>
        <svg viewBox="0 0 100 100" style={styles.lineChartSvg}>
          {/* Grid lines */}
          {[0, 25, 50, 75, 100].map((y) => (
            <line
              key={y}
              x1="0"
              y1={y}
              x2="100"
              y2={y}
              stroke="#e0e0e0"
              strokeWidth="0.5"
            />
          ))}
          {/* Linha Pago */}
          <path
            d={pathPago}
            fill="none"
            stroke={COLORS.success}
            strokeWidth="2"
          />
          {/* Linha Pendente */}
          <path
            d={pathPendente}
            fill="none"
            stroke={COLORS.danger}
            strokeWidth="2"
          />
          {/* Pontos */}
          {pointsPago.map((p, i) => (
            <circle
              key={`pago-${i}`}
              cx={p.x}
              cy={p.y}
              r="2"
              fill={COLORS.success}
            />
          ))}
          {pointsPendente.map((p, i) => (
            <circle
              key={`pendente-${i}`}
              cx={p.x}
              cy={p.y}
              r="2"
              fill={COLORS.danger}
            />
          ))}
        </svg>
        <div style={styles.lineChartLabels}>
          {data.map((d, i) => (
            <span key={i} style={styles.lineChartLabel}>
              {d.label}
            </span>
          ))}
        </div>
        <div style={styles.lineChartLegend}>
          <span style={{ ...styles.legendItem, color: COLORS.success }}>
            ● Pago
          </span>
          <span style={{ ...styles.legendItem, color: COLORS.danger }}>
            ● Pendente
          </span>
        </div>
      </div>
    );
  };

  // Componente de gráfico de pizza
  const PieChart = ({
    data,
  }: {
    data: { label: string; value: number; color: string }[];
  }) => {
    const total = data.reduce((acc, d) => acc + d.value, 0);
    let currentAngle = 0;

    return (
      <div style={styles.pieChartContainer}>
        <svg viewBox="0 0 100 100" style={styles.pieChartSvg}>
          {data.map((d, i) => {
            const angle = (d.value / total) * 360;
            const startAngle = currentAngle;
            currentAngle += angle;
            const endAngle = currentAngle;

            const x1 = 50 + 40 * Math.cos((startAngle * Math.PI) / 180);
            const y1 = 50 + 40 * Math.sin((startAngle * Math.PI) / 180);
            const x2 = 50 + 40 * Math.cos((endAngle * Math.PI) / 180);
            const y2 = 50 + 40 * Math.sin((endAngle * Math.PI) / 180);

            const largeArc = angle > 180 ? 1 : 0;

            return (
              <path
                key={i}
                d={`M 50 50 L ${x1} ${y1} A 40 40 0 ${largeArc} 1 ${x2} ${y2} Z`}
                fill={d.color}
                stroke="white"
                strokeWidth="1"
              />
            );
          })}
        </svg>
        <div style={styles.pieChartLegend}>
          {data.map((d, i) => (
            <div key={i} style={styles.pieLegendItem}>
              <span
                style={{
                  ...styles.pieLegendColor,
                  backgroundColor: d.color,
                }}
              />
              <span>
                {d.label}: {formatarValor(d.value)}
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  };

  // Componente de gráfico de cascata
  const WaterfallChart = ({
    data,
  }: {
    data: { label: string; value: number; color: string }[];
  }) => {
    const maxValue = Math.max(...data.map((d) => Math.abs(d.value)));
    let cumulative = 0;

    return (
      <div style={styles.waterfallContainer}>
        {data.map((item, index) => {
          const height = (Math.abs(item.value) / maxValue) * 150;
          const isNegative = item.value < 0;
          const bottom = isNegative ? 150 - height + cumulative * (150 / maxValue) : cumulative * (150 / maxValue);
          cumulative += isNegative ? -Math.abs(item.value) : item.value;

          return (
            <div key={index} style={styles.waterfallItem}>
              <div
                style={{
                  ...styles.waterfallBar,
                  height: `${height}px`,
                  backgroundColor: item.color,
                  marginTop: isNegative ? 'auto' : `${150 - height - bottom}px`,
                }}
              />
              <div style={styles.waterfallLabel}>{item.label}</div>
              <div style={styles.waterfallValue}>
                {formatarValor(item.value)}
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  if (loading) {
    return (
      <div style={styles.container}>
        <div style={styles.loading}>🔄 A carregar dashboard...</div>
      </div>
    );
  }

  if (!data) {
    return (
      <div style={styles.container}>
        <div style={styles.error}>❌ Erro ao carregar dados</div>
      </div>
    );
  }

  return (
    <div style={styles.container}>
      <h2 style={styles.title}>📊 Dashboard Financeiro</h2>

      {/* KPIs Principais */}
      <div style={styles.kpiGrid}>
        <div style={{ ...styles.kpiCard, borderLeftColor: COLORS.danger }}>
          <div style={styles.kpiIcon}>💰</div>
          <div style={styles.kpiContent}>
            <div style={styles.kpiValue}>{data.totalFaturasPagar}</div>
            <div style={styles.kpiLabel}>Faturas por Pagar</div>
          </div>
        </div>

        <div style={{ ...styles.kpiCard, borderLeftColor: COLORS.success }}>
          <div style={styles.kpiIcon}>💵</div>
          <div style={styles.kpiContent}>
            <div style={styles.kpiValue}>{formatarValor(data.totalPagoMes)}</div>
            <div style={styles.kpiLabel}>Total Pago Este Mês</div>
          </div>
        </div>

        <div style={{ ...styles.kpiCard, borderLeftColor: COLORS.warning }}>
          <div style={styles.kpiIcon}>📝</div>
          <div style={styles.kpiContent}>
            <div style={styles.kpiValue}>
              {formatarValor(data.totalNotasCredito)}
            </div>
            <div style={styles.kpiLabel}>Total Notas de Crédito</div>
          </div>
        </div>

        <div style={{ ...styles.kpiCard, borderLeftColor: COLORS.info }}>
          <div style={styles.kpiIcon}>📋</div>
          <div style={styles.kpiContent}>
            <div style={styles.kpiValue}>
              {formatarValor(data.valorTotalPagar)}
            </div>
            <div style={styles.kpiLabel}>Valor Total a Pagar</div>
          </div>
        </div>
      </div>

      {/* Alertas de Faturas a Vencer */}
      {data.faturasAVencerSemana.length > 0 && (
        <div style={styles.alertBox}>
          <div style={styles.alertIcon}>⚠️</div>
          <div style={styles.alertContent}>
            <h4 style={styles.alertTitle}>
              Faturas a Vencer Esta Semana ({data.faturasAVencerSemana.length})
            </h4>
            <ul style={styles.alertList}>
              {data.faturasAVencerSemana.slice(0, 5).map((f) => (
                <li key={f.id} style={styles.alertItem}>
                  <strong>{f.fornecedor_nome}</strong> - {f.numero_fatura} (
                  {formatarValor(parseFloat(f.valor.toString()))}) - Vence em{' '}
                  {Math.ceil(
                    (new Date(f.data_vencimento!).getTime() -
                      new Date().getTime()) /
                      (1000 * 60 * 60 * 24)
                  )}{' '}
                  dias
                </li>
              ))}
            </ul>
            {data.faturasAVencerSemana.length > 5 && (
              <p style={styles.alertMore}>
                +{data.faturasAVencerSemana.length - 5} mais faturas...
              </p>
            )}
          </div>
        </div>
      )}

      {/* Gráficos */}
      <div style={styles.chartsGrid}>
        {/* Gráfico de Linhas - Evolução Mensal */}
        <div style={styles.chartCard}>
          <h3 style={styles.chartTitle}>📈 Evolução Mensal</h3>
          <LineChart
            data={data.faturasPorMes.map((m) => ({
              label: m.mes,
              pago: m.pago,
              pendente: m.pendente,
            }))}
          />
        </div>

        {/* Gráfico de Pizza - Distribuição por Estado */}
        <div style={styles.chartCard}>
          <h3 style={styles.chartTitle}>🥧 Distribuição por Estado</h3>
          <PieChart
            data={[
              {
                label: 'Pago',
                value: data.distribuicaoEstado.pago,
                color: COLORS.success,
              },
              {
                label: 'Pendente',
                value: data.distribuicaoEstado.pendente,
                color: COLORS.danger,
              },
            ]}
          />
        </div>

        {/* Gráfico de Barras - Top Fornecedores */}
        <div style={styles.chartCard}>
          <h3 style={styles.chartTitle}>🏢 Top 5 Fornecedores</h3>
          <BarChart
            data={data.topFornecedores.map((f) => ({
              label: f.nome.substring(0, 15),
              value: f.valor,
              color: COLORS.primary,
            }))}
            maxValue={data.topFornecedores[0]?.valor || 1}
          />
        </div>

        {/* Gráfico de Cascata - Fluxo de Caixa */}
        <div style={styles.chartCard}>
          <h3 style={styles.chartTitle}>🌊 Fluxo de Caixa</h3>
          <WaterfallChart
            data={[
              {
                label: 'Total Faturado',
                value:
                  data.distribuicaoEstado.pago + data.distribuicaoEstado.pendente,
                color: COLORS.info,
              },
              {
                label: 'Pago',
                value: -data.distribuicaoEstado.pago,
                color: COLORS.success,
              },
              {
                label: 'Notas Crédito',
                value: -data.totalNotasCredito,
                color: COLORS.warning,
              },
              {
                label: 'Saldo',
                value:
                  data.distribuicaoEstado.pendente - data.totalNotasCredito,
                color: COLORS.secondary,
              },
            ]}
          />
        </div>
      </div>

      {/* Tabela de Top Fornecedores */}
      <div style={styles.tableCard}>
        <h3 style={styles.chartTitle}>🏆 Top 5 Fornecedores Mais Caros</h3>
        <table style={styles.table}>
          <thead>
            <tr>
              <th style={styles.th}>#</th>
              <th style={styles.th}>Fornecedor</th>
              <th style={styles.th}>Valor Total</th>
              <th style={styles.th}>% do Total</th>
            </tr>
          </thead>
          <tbody>
            {data.topFornecedores.map((f, index) => {
              const totalGeral =
                data.distribuicaoEstado.pago + data.distribuicaoEstado.pendente;
              const percentual = totalGeral > 0 ? (f.valor / totalGeral) * 100 : 0;
              return (
                <tr key={index}>
                  <td style={styles.td}>
                    <span
                      style={{
                        ...styles.rank,
                        backgroundColor:
                          index === 0
                            ? '#FFD700'
                            : index === 1
                            ? '#C0C0C0'
                            : index === 2
                            ? '#CD7F32'
                            : COLORS.light,
                      }}
                    >
                      {index + 1}
                    </span>
                  </td>
                  <td style={styles.td}>{f.nome}</td>
                  <td style={{ ...styles.td, fontWeight: 600, color: COLORS.success }}>
                    {formatarValor(f.valor)}
                  </td>
                  <td style={styles.td}>
                    <div style={styles.progressBar}>
                      <div
                        style={{
                          ...styles.progressFill,
                          width: `${percentual}%`,
                        }}
                      />
                    </div>
                    {percentual.toFixed(1)}%
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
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
  loading: {
    textAlign: 'center',
    padding: '40px',
    color: 'white',
  },
  error: {
    textAlign: 'center',
    padding: '40px',
    color: '#e74c3c',
  },
  kpiGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
    gap: '15px',
    marginBottom: '20px',
  },
  kpiCard: {
    background: 'white',
    borderRadius: '12px',
    padding: '20px',
    display: 'flex',
    alignItems: 'center',
    gap: '15px',
    boxShadow: '0 4px 15px rgba(0,0,0,0.1)',
    borderLeft: '4px solid',
  },
  kpiIcon: {
    fontSize: '32px',
  },
  kpiContent: {
    flex: 1,
  },
  kpiValue: {
    fontSize: '24px',
    fontWeight: 700,
    color: '#333',
  },
  kpiLabel: {
    fontSize: '12px',
    color: '#666',
    marginTop: '4px',
  },
  alertBox: {
    background: '#fff3cd',
    border: '2px solid #f39c12',
    borderRadius: '12px',
    padding: '20px',
    marginBottom: '20px',
    display: 'flex',
    gap: '15px',
  },
  alertIcon: {
    fontSize: '28px',
  },
  alertContent: {
    flex: 1,
  },
  alertTitle: {
    margin: '0 0 10px 0',
    color: '#856404',
  },
  alertList: {
    margin: 0,
    paddingLeft: '20px',
  },
  alertItem: {
    marginBottom: '5px',
    color: '#856404',
  },
  alertMore: {
    margin: '10px 0 0 0',
    color: '#856404',
    fontStyle: 'italic',
  },
  chartsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))',
    gap: '20px',
    marginBottom: '20px',
  },
  chartCard: {
    background: 'white',
    borderRadius: '12px',
    padding: '20px',
    boxShadow: '0 4px 15px rgba(0,0,0,0.1)',
  },
  chartTitle: {
    margin: '0 0 15px 0',
    color: '#333',
    fontSize: '16px',
  },
  // Bar Chart Styles
  barChart: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
  },
  barContainer: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
  },
  barLabel: {
    width: '100px',
    fontSize: '12px',
    color: '#666',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  barWrapper: {
    flex: 1,
    height: '20px',
    backgroundColor: '#f0f0f0',
    borderRadius: '4px',
    overflow: 'hidden',
  },
  bar: {
    height: '100%',
    borderRadius: '4px',
    transition: 'width 0.3s ease',
  },
  barValue: {
    width: '80px',
    fontSize: '12px',
    fontWeight: 600,
    color: '#333',
    textAlign: 'right',
  },
  // Line Chart Styles
  lineChartContainer: {
    padding: '10px',
  },
  lineChartSvg: {
    width: '100%',
    height: '150px',
    overflow: 'visible',
  },
  lineChartLabels: {
    display: 'flex',
    justifyContent: 'space-between',
    marginTop: '10px',
    padding: '0 5px',
  },
  lineChartLabel: {
    fontSize: '10px',
    color: '#666',
  },
  lineChartLegend: {
    display: 'flex',
    justifyContent: 'center',
    gap: '20px',
    marginTop: '15px',
  },
  legendItem: {
    fontSize: '12px',
    fontWeight: 600,
  },
  // Pie Chart Styles
  pieChartContainer: {
    display: 'flex',
    alignItems: 'center',
    gap: '20px',
  },
  pieChartSvg: {
    width: '150px',
    height: '150px',
  },
  pieChartLegend: {
    flex: 1,
  },
  pieLegendItem: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    marginBottom: '8px',
    fontSize: '13px',
  },
  pieLegendColor: {
    width: '12px',
    height: '12px',
    borderRadius: '2px',
  },
  // Waterfall Styles
  waterfallContainer: {
    display: 'flex',
    justifyContent: 'space-around',
    alignItems: 'flex-end',
    height: '200px',
    padding: '10px',
  },
  waterfallItem: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    width: '80px',
  },
  waterfallBar: {
    width: '40px',
    borderRadius: '4px 4px 0 0',
    transition: 'all 0.3s ease',
  },
  waterfallLabel: {
    fontSize: '10px',
    color: '#666',
    textAlign: 'center',
    marginTop: '8px',
    height: '30px',
  },
  waterfallValue: {
    fontSize: '11px',
    fontWeight: 600,
    color: '#333',
    marginTop: '4px',
  },
  // Table Styles
  tableCard: {
    background: 'white',
    borderRadius: '12px',
    padding: '20px',
    boxShadow: '0 4px 15px rgba(0,0,0,0.1)',
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
  },
  th: {
    textAlign: 'left',
    padding: '12px',
    borderBottom: '2px solid #e0e0e0',
    color: '#666',
    fontSize: '13px',
    fontWeight: 600,
  },
  td: {
    padding: '12px',
    borderBottom: '1px solid #e0e0e0',
    fontSize: '13px',
  },
  rank: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '24px',
    height: '24px',
    borderRadius: '50%',
    fontWeight: 700,
    fontSize: '12px',
  },
  progressBar: {
    width: '100px',
    height: '8px',
    backgroundColor: '#f0f0f0',
    borderRadius: '4px',
    overflow: 'hidden',
    display: 'inline-block',
    marginRight: '8px',
  },
  progressFill: {
    height: '100%',
    backgroundColor: COLORS.primary,
    borderRadius: '4px',
    transition: 'width 0.3s ease',
  },
};
