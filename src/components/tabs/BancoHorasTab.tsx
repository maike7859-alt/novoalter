import React, { useState, useEffect } from 'react';
import { Funcionario } from '../../types';

interface BancoHorasRegisto {
  id: string;
  funcionario_id: string;
  funcionario_nome: string;
  data: string;
  tipo: 'entrada' | 'saida';
  horas: number;
  minutos: number;
  total_minutos: number;
  observacao: string;
  saldo_minutos: number;
  created_at: string;
}

interface DashboardBancoHorasData {
  totalFuncionarios: number;
  totalEntradaMes: number;
  totalSaidaMes: number;
  saldoGeral: number;
  topFuncionariosSaldo: { nome: string; saldo: number; cargo?: string }[];
  movimentacoesRecentes: BancoHorasRegisto[];
  saldoPorFuncionario: { nome: string; entrada: number; saida: number; saldo: number }[];
  distribuicaoTipo: { entrada: number; saida: number };
}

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

export default function BancoHorasTab() {
  const [funcionarios, setFuncionarios] = useState<Funcionario[]>([]);
  const [registos, setRegistos] = useState<BancoHorasRegisto[]>([]);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [dbConectado, setDbConectado] = useState<boolean | null>(null);
  const [activeSection, setActiveSection] = useState<'dashboard' | 'movimentacoes' | 'relatorio-geral' | 'relatorio-funcionario'>('dashboard');
  const [dashboardData, setDashboardData] = useState<DashboardBancoHorasData | null>(null);
  
  // Form novo funcionário
  const [novoFuncionarioNome, setNovoFuncionarioNome] = useState('');
  const [novoFuncionarioCargo, setNovoFuncionarioCargo] = useState('');
  
  // Form movimentação
  const [funcionarioSelecionado, setFuncionarioSelecionado] = useState('');
  const [tipoMovimentacao, setTipoMovimentacao] = useState<'entrada' | 'saida'>('entrada');
  const [horas, setHoras] = useState('');
  const [minutos, setMinutos] = useState('');
  const [observacao, setObservacao] = useState('');
  const [dataMovimentacao, setDataMovimentacao] = useState(new Date().toISOString().split('T')[0]);
  
  // Filtros relatório
  const [mesSelecionado, setMesSelecionado] = useState(new Date().getMonth());
  const [anoSelecionado, setAnoSelecionado] = useState(new Date().getFullYear());
  const [funcionarioRelatorio, setFuncionarioRelatorio] = useState('');
  
  // Dados relatório
  const [dadosRelatorio, setDadosRelatorio] = useState<any>(null);

  const meses = [
    'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
  ];

  const anos = Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - 2 + i);

  useEffect(() => {
    verificarConexao();
  }, []);

  // Verificar se a base de dados está conectada
  const verificarConexao = async () => {
    try {
      const response = await fetch(`${API_BASE}/health`);
      const data = await response.json();
      
      setDbConectado(data.database === 'connected');
      
      if (data.database === 'connected') {
        carregarFuncionarios();
        carregarRegistos();
      } else {
        setErro('⚠️ Base de dados não conectada. Verifique a configuração em Configurações > Base de Dados.');
        setLoading(false);
      }
    } catch (err) {
      console.error('Erro ao verificar conexão:', err);
      setDbConectado(false);
      setErro('⚠️ Não foi possível conectar ao servidor. Verifique se o servidor está em execução (npm run server).');
      setLoading(false);
    }
  };

  const carregarFuncionarios = async () => {
    try {
      setErro(null);
      const response = await fetch(`${API_BASE}/funcionarios`);
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.erro || `Erro ${response.status}`);
      }
      
      const data = await response.json();
      setFuncionarios(data);
    } catch (err: any) {
      console.error('Erro ao carregar funcionários:', err);
      setErro(`Erro ao carregar funcionários: ${err.message}`);
    }
  };

  const carregarRegistos = async () => {
    setLoading(true);
    setErro(null);
    
    try {
      const response = await fetch(`${API_BASE}/banco-horas`);
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        
        // Verificar se é erro de tabela não existente
        if (errorData.erro && errorData.erro.includes('relation') && errorData.erro.includes('does not exist')) {
          setErro('⚠️ A tabela de banco de horas não existe. Clique em "Inicializar Tabelas" em Configurações.');
        } else {
          throw new Error(errorData.erro || `Erro ${response.status}`);
        }
        
        setRegistos([]);
        return;
      }
      
      const data = await response.json();
      setRegistos(data);
      processarDashboardData(data, funcionarios);
    } catch (err: any) {
      console.error('Erro ao carregar registos:', err);
      setErro(`Erro ao carregar registos: ${err.message}`);
      setRegistos([]);
    } finally {
      setLoading(false);
    }
  };

  // Processar dados para o dashboard
  const processarDashboardData = (registos: BancoHorasRegisto[], funcionarios: Funcionario[]) => {
    const hoje = new Date();
    const inicioMes = new Date(hoje.getFullYear(), hoje.getMonth(), 1);

    // Total de funcionários
    const totalFuncionarios = funcionarios.length;

    // Movimentações do mês atual
    const registosMes = registos.filter((r) => {
      const dataRegisto = new Date(r.data);
      return dataRegisto >= inicioMes;
    });

    // Total de entrada e saída no mês
    const totalEntradaMes = registosMes
      .filter((r) => r.tipo === 'entrada')
      .reduce((acc, r) => acc + r.total_minutos, 0);
    
    const totalSaidaMes = registosMes
      .filter((r) => r.tipo === 'saida')
      .reduce((acc, r) => acc + r.total_minutos, 0);

    // Saldo geral (último saldo de cada funcionário)
    const saldoPorFuncMap = new Map<string, number>();
    registos.forEach((r) => {
      saldoPorFuncMap.set(r.funcionario_id, r.saldo_minutos);
    });
    const saldoGeral = Array.from(saldoPorFuncMap.values()).reduce((acc, s) => acc + s, 0);

    // Top 5 funcionários com maior saldo
    const saldoFuncionarios = Array.from(saldoPorFuncMap.entries())
      .map(([funcId, saldo]) => {
        const func = funcionarios.find((f) => f.id === funcId);
        return {
          nome: func?.nome || 'Desconhecido',
          cargo: func?.cargo,
          saldo,
        };
      })
      .sort((a, b) => b.saldo - a.saldo)
      .slice(0, 5);

    // Movimentações recentes (últimas 10)
    const movimentacoesRecentes = [...registos]
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .slice(0, 10);

    // Saldo por funcionário (últimos 10)
    const saldoPorFuncionario = Array.from(saldoPorFuncMap.entries())
      .map(([funcId, saldo]) => {
        const func = funcionarios.find((f) => f.id === funcId);
        const registosFunc = registos.filter((r) => r.funcionario_id === funcId);
        const entrada = registosFunc
          .filter((r) => r.tipo === 'entrada')
          .reduce((acc, r) => acc + r.total_minutos, 0);
        const saida = registosFunc
          .filter((r) => r.tipo === 'saida')
          .reduce((acc, r) => acc + r.total_minutos, 0);
        return {
          nome: func?.nome || 'Desconhecido',
          entrada,
          saida,
          saldo,
        };
      })
      .sort((a, b) => b.saldo - a.saldo)
      .slice(0, 10);

    // Distribuição por tipo (total)
    const totalEntrada = registos
      .filter((r) => r.tipo === 'entrada')
      .reduce((acc, r) => acc + r.total_minutos, 0);
    const totalSaida = registos
      .filter((r) => r.tipo === 'saida')
      .reduce((acc, r) => acc + r.total_minutos, 0);

    setDashboardData({
      totalFuncionarios,
      totalEntradaMes,
      totalSaidaMes,
      saldoGeral,
      topFuncionariosSaldo: saldoFuncionarios,
      movimentacoesRecentes,
      saldoPorFuncionario,
      distribuicaoTipo: { entrada: totalEntrada, saida: totalSaida },
    });
  };

  const adicionarFuncionario = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!novoFuncionarioNome.trim()) return;

    try {
      const response = await fetch(`${API_BASE}/funcionarios`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nome: novoFuncionarioNome,
          cargo: novoFuncionarioCargo,
        }),
      });

      if (response.ok) {
        alert('✅ Funcionário adicionado com sucesso!');
        setNovoFuncionarioNome('');
        setNovoFuncionarioCargo('');
        carregarFuncionarios();
      } else {
        const errorData = await response.json().catch(() => ({}));
        alert('❌ Erro ao adicionar funcionário: ' + (errorData.erro || 'Erro desconhecido'));
      }
    } catch (err: any) {
      alert('❌ Erro ao adicionar funcionário: ' + err.message);
    }
  };

  const adicionarMovimentacao = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!funcionarioSelecionado || !horas || !minutos) {
      alert('❌ Preencha todos os campos obrigatórios');
      return;
    }

    const func = funcionarios.find(f => f.id === funcionarioSelecionado);
    if (!func) return;

    try {
      const response = await fetch(`${API_BASE}/banco-horas`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          funcionarioId: funcionarioSelecionado,
          funcionarioNome: func.nome,
          data: dataMovimentacao,
          tipo: tipoMovimentacao,
          horas: parseInt(horas),
          minutos: parseInt(minutos),
          observacao,
        }),
      });

      if (response.ok) {
        alert(`✅ ${tipoMovimentacao === 'entrada' ? 'Horas adicionadas' : 'Horas subtraídas'} com sucesso!`);
        setHoras('');
        setMinutos('');
        setObservacao('');
        carregarRegistos();
      } else {
        const errorData = await response.json().catch(() => ({}));
        alert('❌ Erro ao registar movimentação: ' + (errorData.erro || 'Erro desconhecido'));
      }
    } catch (err: any) {
      alert('❌ Erro ao registar movimentação: ' + err.message);
    }
  };

  const apagarRegisto = async (id: string) => {
    if (!confirm('Tem a certeza que deseja apagar este registo?')) return;

    try {
      const response = await fetch(`${API_BASE}/banco-horas/${id}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        alert('✅ Registo apagado com sucesso!');
        carregarRegistos();
      } else {
        const errorData = await response.json().catch(() => ({}));
        alert('❌ Erro ao apagar registo: ' + (errorData.erro || 'Erro desconhecido'));
      }
    } catch (err: any) {
      alert('❌ Erro ao apagar registo: ' + err.message);
    }
  };

  const gerarRelatorioGeral = async () => {
    try {
      const response = await fetch(
        `${API_BASE}/banco-horas/relatorio/geral?mes=${mesSelecionado}&ano=${anoSelecionado}`
      );
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        alert('❌ Erro ao gerar relatório: ' + (errorData.erro || 'Erro desconhecido'));
        return;
      }
      
      const data = await response.json();
      setDadosRelatorio(data);
      setActiveSection('relatorio-geral');
    } catch (err: any) {
      alert('❌ Erro ao gerar relatório: ' + err.message);
    }
  };

  const gerarRelatorioFuncionario = async () => {
    if (!funcionarioRelatorio) {
      alert('❌ Selecione um funcionário');
      return;
    }

    try {
      const response = await fetch(
        `${API_BASE}/banco-horas/relatorio/funcionario/${funcionarioRelatorio}?mes=${mesSelecionado}&ano=${anoSelecionado}`
      );
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        alert('❌ Erro ao gerar relatório: ' + (errorData.erro || 'Erro desconhecido'));
        return;
      }
      
      const data = await response.json();
      setDadosRelatorio(data);
      setActiveSection('relatorio-funcionario');
    } catch (err: any) {
      alert('❌ Erro ao gerar relatório: ' + err.message);
    }
  };

  const imprimirRelatorio = () => {
    window.print();
  };

  const formatarTempo = (minutos: number) => {
    const h = Math.floor(Math.abs(minutos) / 60);
    const m = Math.abs(minutos) % 60;
    const sinal = minutos < 0 ? '-' : '+';
    return `${sinal}${h}h ${m}m`;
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
            <div style={styles.barValue}>{formatarTempo(item.value)}</div>
          </div>
        ))}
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
                strokeWidth="2"
              />
            );
          })}
        </svg>
        <div style={styles.pieChartLegend}>
          {data.map((d, i) => (
            <div key={i} style={styles.legendItem}>
              <span style={{ ...styles.legendColor, backgroundColor: d.color }} />
              <span>{d.label}: {formatarTempo(d.value)}</span>
            </div>
          ))}
        </div>
      </div>
    );
  };

  // Dashboard de Banco de Horas
  const renderDashboard = () => {
    if (!dashboardData) {
      return (
        <div style={styles.card}>
          <p style={styles.empty}>🔄 A carregar dashboard...</p>
        </div>
      );
    }

    const maxSaldo = Math.max(...dashboardData.saldoPorFuncionario.map((f) => Math.abs(f.saldo)), 1);

    return (
      <>
        {/* Cards de Resumo */}
        <div style={styles.cardsGrid}>
          <div style={{ ...styles.summaryCard, borderLeftColor: COLORS.primary }}>
            <div style={styles.summaryIcon}>👥</div>
            <div style={styles.summaryContent}>
              <span style={styles.summaryValue}>{dashboardData.totalFuncionarios}</span>
              <span style={styles.summaryLabel}>Colaboradores</span>
            </div>
          </div>
          
          <div style={{ ...styles.summaryCard, borderLeftColor: COLORS.success }}>
            <div style={styles.summaryIcon}>➕</div>
            <div style={styles.summaryContent}>
              <span style={styles.summaryValue}>{formatarTempo(dashboardData.totalEntradaMes)}</span>
              <span style={styles.summaryLabel}>Entrada este mês</span>
            </div>
          </div>
          
          <div style={{ ...styles.summaryCard, borderLeftColor: COLORS.danger }}>
            <div style={styles.summaryIcon}>➖</div>
            <div style={styles.summaryContent}>
              <span style={styles.summaryValue}>{formatarTempo(dashboardData.totalSaidaMes)}</span>
              <span style={styles.summaryLabel}>Saída este mês</span>
            </div>
          </div>
          
          <div style={{ ...styles.summaryCard, borderLeftColor: dashboardData.saldoGeral >= 0 ? COLORS.success : COLORS.danger }}>
            <div style={styles.summaryIcon}>⚖️</div>
            <div style={styles.summaryContent}>
              <span style={{ ...styles.summaryValue, color: dashboardData.saldoGeral >= 0 ? COLORS.success : COLORS.danger }}>
                {formatarTempo(dashboardData.saldoGeral)}
              </span>
              <span style={styles.summaryLabel}>Saldo Geral</span>
            </div>
          </div>
        </div>

        {/* Gráficos */}
        <div style={styles.chartsGrid}>
          {/* Top Funcionários com Saldo */}
          <div style={styles.chartCard}>
            <h3 style={styles.chartTitle}>🏆 Top Colaboradores - Saldo</h3>
            <BarChart
              data={dashboardData.topFuncionariosSaldo.map((f) => ({
                label: f.nome.split(' ')[0],
                value: f.saldo,
                color: f.saldo >= 0 ? COLORS.success : COLORS.danger,
              }))}
              maxValue={maxSaldo}
            />
          </div>

          {/* Distribuição Entrada/Saída */}
          <div style={styles.chartCard}>
            <h3 style={styles.chartTitle}>📊 Distribuição Total</h3>
            <PieChart
              data={[
                { label: 'Entrada', value: dashboardData.distribuicaoTipo.entrada, color: COLORS.success },
                { label: 'Saída', value: dashboardData.distribuicaoTipo.saida, color: COLORS.danger },
              ]}
            />
          </div>
        </div>

        {/* Movimentações Recentes */}
        <div style={styles.card}>
          <h3 style={styles.cardTitle}>🕐 Movimentações Recentes</h3>
          {dashboardData.movimentacoesRecentes.length === 0 ? (
            <p style={styles.empty}>Nenhuma movimentação registada</p>
          ) : (
            <div style={styles.tableContainer}>
              <table style={styles.table}>
                <thead>
                  <tr>
                    <th>Data</th>
                    <th>Colaborador</th>
                    <th>Tipo</th>
                    <th>Tempo</th>
                    <th>Observação</th>
                    <th>Saldo</th>
                  </tr>
                </thead>
                <tbody>
                  {dashboardData.movimentacoesRecentes.map((registo) => (
                    <tr key={registo.id}>
                      <td>{formatarData(registo.data)}</td>
                      <td>{registo.funcionario_nome}</td>
                      <td>
                        <span style={{
                          ...styles.badge,
                          backgroundColor: registo.tipo === 'entrada' ? '#d4edda' : '#f8d7da',
                          color: registo.tipo === 'entrada' ? '#155724' : '#721c24',
                        }}>
                          {registo.tipo === 'entrada' ? '➕ Entrada' : '➖ Saída'}
                        </span>
                      </td>
                      <td>{registo.horas}h {registo.minutos}m</td>
                      <td>{registo.observacao || '-'}</td>
                      <td style={{ 
                        color: registo.saldo_minutos >= 0 ? '#27ae60' : '#e74c3c',
                        fontWeight: 600 
                      }}>
                        {formatarTempo(registo.saldo_minutos)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Saldo por Funcionário */}
        <div style={styles.card}>
          <h3 style={styles.cardTitle}>📋 Saldo por Colaborador</h3>
          <div style={styles.tableContainer}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th>Colaborador</th>
                  <th>Total Entrada</th>
                  <th>Total Saída</th>
                  <th>Saldo Atual</th>
                </tr>
              </thead>
              <tbody>
                {dashboardData.saldoPorFuncionario.map((func, index) => (
                  <tr key={index}>
                    <td>{func.nome}</td>
                    <td style={{ color: COLORS.success, fontWeight: 600 }}>{formatarTempo(func.entrada)}</td>
                    <td style={{ color: COLORS.danger, fontWeight: 600 }}>{formatarTempo(func.saida)}</td>
                    <td style={{ 
                      color: func.saldo >= 0 ? COLORS.success : COLORS.danger,
                      fontWeight: 700,
                      fontSize: '16px'
                    }}>
                      {formatarTempo(func.saldo)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </>
    );
  };

  // Seção de Movimentações
  const renderMovimentacoes = () => (
    <>
      {/* Adicionar Funcionário */}
      <div style={styles.card}>
        <h3 style={styles.cardTitle}>👤 Adicionar Colaborador</h3>
        <form onSubmit={adicionarFuncionario}>
          <div style={styles.formRow}>
            <div style={styles.formGroup}>
              <label style={styles.label}>Nome do Colaborador *</label>
              <input
                type="text"
                style={styles.input}
                value={novoFuncionarioNome}
                onChange={(e) => setNovoFuncionarioNome(e.target.value)}
                placeholder="Ex: João Silva"
                required
              />
            </div>
            <div style={styles.formGroup}>
              <label style={styles.label}>Cargo</label>
              <input
                type="text"
                style={styles.input}
                value={novoFuncionarioCargo}
                onChange={(e) => setNovoFuncionarioCargo(e.target.value)}
                placeholder="Ex: Caixa, Gerente"
              />
            </div>
          </div>
          <button type="submit" style={styles.buttonPrimary}>
            ➕ Adicionar Colaborador
          </button>
        </form>
      </div>

      {/* Movimentações */}
      <div style={styles.card}>
        <h3 style={styles.cardTitle}>⏱️ Registar Movimentação</h3>
        <form onSubmit={adicionarMovimentacao}>
          <div style={styles.formRow}>
            <div style={styles.formGroup}>
              <label style={styles.label}>Colaborador *</label>
              <select
                style={styles.select}
                value={funcionarioSelecionado}
                onChange={(e) => setFuncionarioSelecionado(e.target.value)}
                required
              >
                <option value="">Selecione</option>
                {funcionarios.map(f => (
                  <option key={f.id} value={f.id}>{f.nome}</option>
                ))}
              </select>
            </div>
            <div style={styles.formGroup}>
              <label style={styles.label}>Data *</label>
              <input
                type="date"
                style={styles.input}
                value={dataMovimentacao}
                onChange={(e) => setDataMovimentacao(e.target.value)}
                required
              />
            </div>
          </div>

          <div style={styles.formRow}>
            <div style={styles.formGroup}>
              <label style={styles.label}>Tipo *</label>
              <select
                style={styles.select}
                value={tipoMovimentacao}
                onChange={(e) => setTipoMovimentacao(e.target.value as 'entrada' | 'saida')}
                required
              >
                <option value="entrada">➕ Adicionar Horas</option>
                <option value="saida">➖ Subtrair Horas</option>
              </select>
            </div>
            <div style={styles.formGroup}>
              <label style={styles.label}>Horas *</label>
              <input
                type="number"
                style={styles.input}
                value={horas}
                onChange={(e) => setHoras(e.target.value)}
                min="0"
                max="23"
                placeholder="0"
                required
              />
            </div>
            <div style={styles.formGroup}>
              <label style={styles.label}>Minutos *</label>
              <input
                type="number"
                style={styles.input}
                value={minutos}
                onChange={(e) => setMinutos(e.target.value)}
                min="0"
                max="59"
                placeholder="0"
                required
              />
            </div>
          </div>

          <div style={styles.formGroup}>
            <label style={styles.label}>Observação</label>
            <input
              type="text"
              style={styles.input}
              value={observacao}
              onChange={(e) => setObservacao(e.target.value)}
              placeholder="Ex: Horas extras, falta, etc."
            />
          </div>

          <button type="submit" style={tipoMovimentacao === 'entrada' ? styles.buttonSuccess : styles.buttonWarning}>
            {tipoMovimentacao === 'entrada' ? '➕ Adicionar Horas' : '➖ Subtrair Horas'}
          </button>
        </form>
      </div>

      {/* Histórico de Movimentações */}
      <div style={styles.card}>
        <h3 style={styles.cardTitle}>📋 Histórico de Movimentações</h3>
        {loading ? (
          <p style={styles.empty}>🔄 A carregar...</p>
        ) : registos.length === 0 ? (
          <p style={styles.empty}>Nenhuma movimentação registada</p>
        ) : (
          <div style={styles.tableContainer}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th>Data</th>
                  <th>Colaborador</th>
                  <th>Tipo</th>
                  <th>Tempo</th>
                  <th>Observação</th>
                  <th>Saldo</th>
                  <th>Ação</th>
                </tr>
              </thead>
              <tbody>
                {registos.map(registo => (
                  <tr key={registo.id}>
                    <td>{formatarData(registo.data)}</td>
                    <td>{registo.funcionario_nome}</td>
                    <td>
                      <span style={{
                        ...styles.badge,
                        backgroundColor: registo.tipo === 'entrada' ? '#d4edda' : '#f8d7da',
                        color: registo.tipo === 'entrada' ? '#155724' : '#721c24',
                      }}>
                        {registo.tipo === 'entrada' ? '➕ Entrada' : '➖ Saída'}
                      </span>
                    </td>
                    <td>{registo.horas}h {registo.minutos}m</td>
                    <td>{registo.observacao || '-'}</td>
                    <td style={{ 
                      color: registo.saldo_minutos >= 0 ? '#27ae60' : '#e74c3c',
                      fontWeight: 600 
                    }}>
                      {formatarTempo(registo.saldo_minutos)}
                    </td>
                    <td>
                      <button
                        onClick={() => apagarRegisto(registo.id)}
                        style={styles.buttonSmallDanger}
                      >
                        🗑️
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );

  // Seção de Relatório Geral
  const renderRelatorioGeral = () => (
    <div style={styles.card}>
      <div style={styles.printHeader}>
        <h2 style={styles.relatorioTitle}>📊 Relatório Geral de Banco de Horas</h2>
        <p style={styles.relatorioSubtitle}>
          {meses[mesSelecionado]} de {anoSelecionado}
        </p>
      </div>

      {dadosRelatorio ? (
        <>
          <div style={styles.resumoBox}>
            <div style={styles.resumoGrid}>
              <div style={styles.resumoItem}>
                <span style={styles.resumoLabel}>Total Colaboradores</span>
                <span style={styles.resumoValue}>{dadosRelatorio.resumo_geral.total_funcionarios}</span>
              </div>
              <div style={styles.resumoItem}>
                <span style={styles.resumoLabel}>Total Entrada</span>
                <span style={{...styles.resumoValue, color: '#27ae60'}}>
                  {formatarTempo(dadosRelatorio.resumo_geral.total_entrada_minutos)}
                </span>
              </div>
              <div style={styles.resumoItem}>
                <span style={styles.resumoLabel}>Total Saída</span>
                <span style={{...styles.resumoValue, color: '#e74c3c'}}>
                  {formatarTempo(dadosRelatorio.resumo_geral.total_saida_minutos)}
                </span>
              </div>
              <div style={styles.resumoItem}>
                <span style={styles.resumoLabel}>Saldo Geral</span>
                <span style={{
                  ...styles.resumoValue, 
                  color: dadosRelatorio.resumo_geral.saldo_geral_minutos >= 0 ? '#27ae60' : '#e74c3c'
                }}>
                  {formatarTempo(dadosRelatorio.resumo_geral.saldo_geral_minutos)}
                </span>
              </div>
            </div>
          </div>

          {dadosRelatorio.funcionarios.map((func: any) => (
            <div key={func.id} style={styles.funcionarioRelatorio}>
              <h4 style={styles.funcionarioNome}>{func.nome}</h4>
              {func.cargo && <p style={styles.funcionarioCargo}>{func.cargo}</p>}
              <div style={styles.funcionarioResumo}>
                <span>Entrada: <strong style={{color: '#27ae60'}}>{formatarTempo(func.total_entrada_minutos)}</strong></span>
                <span>Saída: <strong style={{color: '#e74c3c'}}>{formatarTempo(func.total_saida_minutos)}</strong></span>
                <span>Saldo: <strong style={{color: func.saldo_minutos >= 0 ? '#27ae60' : '#e74c3c'}}>
                  {formatarTempo(func.saldo_minutos)}
                </strong></span>
              </div>
              
              <table style={styles.tableSmall}>
                <thead>
                  <tr>
                    <th>Data</th>
                    <th>Tipo</th>
                    <th>Tempo</th>
                    <th>Observação</th>
                  </tr>
                </thead>
                <tbody>
                  {func.registos.map((reg: any) => (
                    <tr key={reg.id}>
                      <td>{formatarData(reg.data)}</td>
                      <td>{reg.tipo === 'entrada' ? '➕ Entrada' : '➖ Saída'}</td>
                      <td>{reg.horas}h {reg.minutos}m</td>
                      <td>{reg.observacao || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}

          <div style={styles.noPrint}>
            <button onClick={imprimirRelatorio} style={styles.buttonPrimary}>
              🖨️ Imprimir
            </button>
          </div>
        </>
      ) : (
        <p style={styles.empty}>Clique em "Gerar Relatório Geral" para ver os dados</p>
      )}
    </div>
  );

  // Seção de Relatório por Funcionário
  const renderRelatorioFuncionario = () => (
    <div style={styles.card}>
      <div style={styles.printHeader}>
        <h2 style={styles.relatorioTitle}>📄 Relatório de Banco de Horas</h2>
        {dadosRelatorio && (
          <>
            <p style={styles.relatorioSubtitle}>
              {dadosRelatorio.funcionario.nome} - {meses[mesSelecionado]} de {anoSelecionado}
            </p>
            {dadosRelatorio.funcionario.cargo && (
              <p style={styles.relatorioCargo}>{dadosRelatorio.funcionario.cargo}</p>
            )}
          </>
        )}
      </div>

      {dadosRelatorio ? (
        <>
          <div style={styles.resumoBox}>
            <div style={styles.resumoGrid}>
              <div style={styles.resumoItem}>
                <span style={styles.resumoLabel}>Total Entrada</span>
                <span style={{...styles.resumoValue, color: '#27ae60'}}>
                  {dadosRelatorio.resumo.total_entrada_formatado}
                </span>
              </div>
              <div style={styles.resumoItem}>
                <span style={styles.resumoLabel}>Total Saída</span>
                <span style={{...styles.resumoValue, color: '#e74c3c'}}>
                  {dadosRelatorio.resumo.total_saida_formatado}
                </span>
              </div>
              <div style={styles.resumoItem}>
                <span style={styles.resumoLabel}>Saldo</span>
                <span style={{
                  ...styles.resumoValue, 
                  color: dadosRelatorio.resumo.saldo_minutos >= 0 ? '#27ae60' : '#e74c3c'
                }}>
                  {dadosRelatorio.resumo.saldo_formatado}
                </span>
              </div>
            </div>
          </div>

          <table style={styles.table}>
            <thead>
              <tr>
                <th>Data</th>
                <th>Tipo</th>
                <th>Tempo</th>
                <th>Observação</th>
              </tr>
            </thead>
            <tbody>
              {dadosRelatorio.registos.map((reg: any) => (
                <tr key={reg.id}>
                  <td>{formatarData(reg.data)}</td>
                  <td>
                    <span style={{
                      ...styles.badge,
                      backgroundColor: reg.tipo === 'entrada' ? '#d4edda' : '#f8d7da',
                      color: reg.tipo === 'entrada' ? '#155724' : '#721c24',
                    }}>
                      {reg.tipo === 'entrada' ? '➕ Entrada' : '➖ Saída'}
                    </span>
                  </td>
                  <td>{reg.horas}h {reg.minutos}m</td>
                  <td>{reg.observacao || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div style={styles.noPrint}>
            <button onClick={imprimirRelatorio} style={styles.buttonPrimary}>
              🖨️ Imprimir
            </button>
          </div>
        </>
      ) : (
        <p style={styles.empty}>Clique em "Gerar Relatório" para ver os dados</p>
      )}
    </div>
  );

  // Render mensagem de erro
  if (erro) {
    return (
      <div style={styles.container}>
        <h2 style={styles.title}>⏱️ Banco de Horas</h2>
        <div style={styles.errorCard}>
          <h3 style={styles.errorTitle}>⚠️ Problema Detectado</h3>
          <p style={styles.errorMessage}>{erro}</p>
          <div style={styles.errorActions}>
            <button onClick={verificarConexao} style={styles.buttonPrimary}>
              🔄 Tentar Novamente
            </button>
            <button 
              onClick={() => window.location.href = '/configuracoes'} 
              style={styles.buttonSecondary}
            >
              ⚙️ Ir para Configurações
            </button>
          </div>
          {dbConectado === false && (
            <div style={styles.errorHelp}>
              <h4>Como resolver:</h4>
              <ol>
                <li>Verifique se o servidor está em execução: <code>npm run server</code></li>
                <li>Verifique a configuração da base de dados em Configurações</li>
                <li>Clique em "Inicializar Tabelas" para criar as tabelas necessárias</li>
                <li>Reinicie o servidor se necessário</li>
              </ol>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div style={styles.container}>
      <h2 style={styles.title}>⏱️ Banco de Horas</h2>

      {/* Menu de Secções */}
      <div style={styles.menuTabs}>
        <button
          onClick={() => setActiveSection('dashboard')}
          style={activeSection === 'dashboard' ? styles.menuTabActive : styles.menuTab}
        >
          📊 Dashboard
        </button>
        <button
          onClick={() => setActiveSection('movimentacoes')}
          style={activeSection === 'movimentacoes' ? styles.menuTabActive : styles.menuTab}
        >
          📝 Movimentações
        </button>
        <button
          onClick={() => setActiveSection('relatorio-geral')}
          style={activeSection === 'relatorio-geral' ? styles.menuTabActive : styles.menuTab}
        >
          📊 Relatório Geral
        </button>
        <button
          onClick={() => setActiveSection('relatorio-funcionario')}
          style={activeSection === 'relatorio-funcionario' ? styles.menuTabActive : styles.menuTab}
        >
          📄 Relatório por Colaborador
        </button>
      </div>

      {/* Filtros para relatórios */}
      {activeSection !== 'dashboard' && activeSection !== 'movimentacoes' && (
        <div style={styles.card}>
          <h3 style={styles.cardTitle}>📅 Selecionar Período</h3>
          <div style={styles.formRow}>
            <div style={styles.formGroup}>
              <label style={styles.label}>Mês</label>
              <select
                style={styles.select}
                value={mesSelecionado}
                onChange={(e) => setMesSelecionado(parseInt(e.target.value))}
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
                value={anoSelecionado}
                onChange={(e) => setAnoSelecionado(parseInt(e.target.value))}
              >
                {anos.map(a => (
                  <option key={a} value={a}>{a}</option>
                ))}
              </select>
            </div>
            {activeSection === 'relatorio-funcionario' && (
              <div style={styles.formGroup}>
                <label style={styles.label}>Colaborador</label>
                <select
                  style={styles.select}
                  value={funcionarioRelatorio}
                  onChange={(e) => setFuncionarioRelatorio(e.target.value)}
                >
                  <option value="">Selecione</option>
                  {funcionarios.map(f => (
                    <option key={f.id} value={f.id}>{f.nome}</option>
                  ))}
                </select>
              </div>
            )}
          </div>
          {activeSection === 'relatorio-geral' && (
            <button onClick={gerarRelatorioGeral} style={styles.buttonPrimary}>
              📊 Gerar Relatório Geral
            </button>
          )}
          {activeSection === 'relatorio-funcionario' && (
            <button onClick={gerarRelatorioFuncionario} style={styles.buttonPrimary}>
              📄 Gerar Relatório
            </button>
          )}
        </div>
      )}

      {/* Conteúdo da secção ativa */}
      {activeSection === 'dashboard' && renderDashboard()}
      {activeSection === 'movimentacoes' && renderMovimentacoes()}
      {activeSection === 'relatorio-geral' && renderRelatorioGeral()}
      {activeSection === 'relatorio-funcionario' && renderRelatorioFuncionario()}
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
  errorCard: {
    background: 'white',
    borderRadius: '12px',
    padding: '30px',
    boxShadow: '0 4px 15px rgba(0,0,0,0.1)',
  },
  errorTitle: {
    color: '#e74c3c',
    marginTop: 0,
    marginBottom: '15px',
  },
  errorMessage: {
    color: '#666',
    fontSize: '16px',
    marginBottom: '20px',
    lineHeight: 1.5,
  },
  errorActions: {
    display: 'flex',
    gap: '15px',
    marginBottom: '25px',
  },
  errorHelp: {
    background: '#f8f9fa',
    padding: '20px',
    borderRadius: '8px',
    borderLeft: '4px solid #f39c12',
  },
  menuTabs: {
    display: 'flex',
    gap: '10px',
    marginBottom: '20px',
    flexWrap: 'wrap',
  },
  menuTab: {
    padding: '12px 20px',
    border: 'none',
    background: 'rgba(255,255,255,0.2)',
    color: 'white',
    borderRadius: '8px',
    cursor: 'pointer',
    fontSize: '14px',
    fontWeight: 500,
  },
  menuTabActive: {
    padding: '12px 20px',
    border: 'none',
    background: 'white',
    color: '#333',
    borderRadius: '8px',
    cursor: 'pointer',
    fontSize: '14px',
    fontWeight: 600,
  },
  cardsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
    gap: '20px',
    marginBottom: '25px',
  },
  summaryCard: {
    background: 'white',
    borderRadius: '12px',
    padding: '20px',
    display: 'flex',
    alignItems: 'center',
    gap: '15px',
    boxShadow: '0 4px 15px rgba(0,0,0,0.1)',
    borderLeft: '4px solid',
  },
  summaryIcon: {
    fontSize: '32px',
  },
  summaryContent: {
    display: 'flex',
    flexDirection: 'column',
  },
  summaryValue: {
    fontSize: '22px',
    fontWeight: 700,
    color: '#333',
  },
  summaryLabel: {
    fontSize: '13px',
    color: '#666',
  },
  chartsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))',
    gap: '20px',
    marginBottom: '25px',
  },
  chartCard: {
    background: 'white',
    borderRadius: '12px',
    padding: '25px',
    boxShadow: '0 4px 15px rgba(0,0,0,0.1)',
  },
  chartTitle: {
    marginTop: 0,
    marginBottom: '20px',
    color: '#333',
    fontSize: '18px',
  },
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
    fontSize: '13px',
    color: '#666',
    flexShrink: 0,
  },
  barWrapper: {
    flex: 1,
    height: '24px',
    background: '#f0f0f0',
    borderRadius: '4px',
    overflow: 'hidden',
  },
  bar: {
    height: '100%',
    borderRadius: '4px',
    transition: 'width 0.5s ease',
  },
  barValue: {
    width: '90px',
    fontSize: '13px',
    fontWeight: 600,
    color: '#333',
    textAlign: 'right',
    flexShrink: 0,
  },
  pieChartContainer: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
  },
  pieChartSvg: {
    width: '200px',
    height: '200px',
  },
  pieChartLegend: {
    marginTop: '20px',
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
  },
  legendItem: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    fontSize: '14px',
    color: '#666',
  },
  legendColor: {
    width: '16px',
    height: '16px',
    borderRadius: '4px',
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
  formRow: {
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
  buttonSecondary: {
    background: '#ecf0f1',
    color: '#333',
    border: 'none',
    padding: '12px 24px',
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
  buttonWarning: {
    background: '#f39c12',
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
  tableContainer: {
    overflowX: 'auto',
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
  },
  tableSmall: {
    width: '100%',
    borderCollapse: 'collapse',
    fontSize: '13px',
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
  printHeader: {
    textAlign: 'center',
    marginBottom: '30px',
    paddingBottom: '20px',
    borderBottom: '2px solid #e0e0e0',
  },
  relatorioTitle: {
    color: '#667eea',
    fontSize: '24px',
    marginBottom: '5px',
  },
  relatorioSubtitle: {
    color: '#666',
    fontSize: '16px',
  },
  relatorioCargo: {
    color: '#999',
    fontSize: '14px',
    marginTop: '5px',
  },
  resumoBox: {
    background: '#f8f9fa',
    padding: '20px',
    borderRadius: '10px',
    marginBottom: '25px',
  },
  resumoGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
    gap: '15px',
  },
  resumoItem: {
    textAlign: 'center',
  },
  resumoLabel: {
    display: 'block',
    fontSize: '13px',
    color: '#666',
    marginBottom: '5px',
  },
  resumoValue: {
    display: 'block',
    fontSize: '20px',
    fontWeight: 700,
  },
  funcionarioRelatorio: {
    marginBottom: '30px',
    padding: '20px',
    background: '#f8f9fa',
    borderRadius: '10px',
  },
  funcionarioNome: {
    margin: '0 0 5px 0',
    color: '#333',
  },
  funcionarioCargo: {
    margin: '0 0 10px 0',
    color: '#666',
    fontSize: '14px',
  },
  funcionarioResumo: {
    display: 'flex',
    gap: '20px',
    marginBottom: '15px',
    fontSize: '14px',
  },
  noPrint: {
    marginTop: '20px',
    textAlign: 'center',
  },
};
