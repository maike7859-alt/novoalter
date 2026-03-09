import React, { useState, useEffect } from 'react';
import { Certificado } from '../../types';

const API_BASE = 'http://localhost:3001/api';

export default function CertificadosTab() {
  const [certificados, setCertificados] = useState<Certificado[]>([]);
  const [loading, setLoading] = useState(true);
  const [certificadoSelecionado, setCertificadoSelecionado] = useState<string>('');
  const [assinaturaResultado, setAssinaturaResultado] = useState<any>(null);

  useEffect(() => {
    loadCertificados();
  }, []);

  const loadCertificados = async () => {
    setLoading(true);
    try {
      const response = await fetch(`${API_BASE}/certificados`);
      const data = await response.json();
      setCertificados(data);
    } catch (err) {
      console.error('Erro ao carregar certificados:', err);
    } finally {
      setLoading(false);
    }
  };

  const gerarCertificadoTeste = async () => {
    try {
      const response = await fetch(`${API_BASE}/certificados/gerar-teste`, {
        method: 'POST',
      });
      
      if (response.ok) {
        alert('✅ Certificado de teste gerado!');
        loadCertificados();
      } else {
        alert('❌ Erro ao gerar certificado');
      }
    } catch (err) {
      alert('❌ Erro ao gerar certificado');
    }
  };

  const testarAssinatura = async () => {
    if (!certificadoSelecionado) {
      alert('Selecione um certificado primeiro');
      return;
    }

    const dadosFatura = {
      numero: 'TESTE-001',
      fornecedor: 'Fornecedor Teste',
      valor: 100.00,
      data: new Date().toISOString(),
    };

    try {
      const response = await fetch(`${API_BASE}/certificados/assinar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dadosFatura,
          certificadoNome: certificadoSelecionado,
        }),
      });

      const data = await response.json();
      setAssinaturaResultado(data);

      if (data.sucesso) {
        alert('✅ Assinatura digital realizada com sucesso!');
      } else {
        alert('❌ Erro na assinatura: ' + data.erro);
      }
    } catch (err) {
      alert('❌ Erro ao assinar fatura');
    }
  };

  const formatarData = (data: string) => {
    return new Date(data).toLocaleDateString('pt-PT');
  };

  const verificarValidade = (validoAte: string) => {
    const hoje = new Date();
    const validade = new Date(validoAte);
    const diff = Math.ceil((validade.getTime() - hoje.getTime()) / (1000 * 60 * 60 * 24));
    
    if (diff < 0) return { text: 'Expirado', color: '#e74c3c' };
    if (diff < 30) return { text: `Expira em ${diff} dias`, color: '#f39c12' };
    return { text: 'Válido', color: '#27ae60' };
  };

  if (loading) {
    return <div style={styles.loading}>🔄 A carregar...</div>;
  }

  return (
    <div style={styles.container}>
      <h2 style={styles.title}>🔐 Gestão de Certificados Digitais</h2>

      {/* Ações */}
      <div style={styles.card}>
        <h3 style={styles.cardTitle}>Ações</h3>
        <div style={styles.actions}>
          <button onClick={gerarCertificadoTeste} style={styles.buttonPrimary}>
            ➕ Gerar Certificado de Teste
          </button>
        </div>
      </div>

      {/* Lista de Certificados */}
      <div style={styles.card}>
        <h3 style={styles.cardTitle}>Certificados Disponíveis ({certificados.length})</h3>
        
        {certificados.length === 0 ? (
          <div style={styles.empty}>
            <p>Nenhum certificado encontrado</p>
            <p style={styles.emptyHint}>Clique em "Gerar Certificado de Teste" para criar um</p>
          </div>
        ) : (
          <div style={styles.certificadosList}>
            {certificados.map((cert, index) => {
              const status = verificarValidade(cert.validoAte);
              return (
                <div 
                  key={index} 
                  style={{
                    ...styles.certificadoCard,
                    borderColor: certificadoSelecionado === cert.nome ? '#667eea' : '#e0e0e0',
                    backgroundColor: certificadoSelecionado === cert.nome ? '#f0f4ff' : 'white',
                  }}
                  onClick={() => setCertificadoSelecionado(cert.nome)}
                >
                  <div style={styles.certificadoHeader}>
                    <span style={styles.certificadoNome}>{cert.nome}</span>
                    <span style={{ ...styles.badge, backgroundColor: status.color + '20', color: status.color }}>
                      {status.text}
                    </span>
                  </div>
                  
                  <div style={styles.certificadoInfo}>
                    <p><strong>Subject:</strong> {cert.subject}</p>
                    <p><strong>Issuer:</strong> {cert.issuer}</p>
                    <p><strong>Válido de:</strong> {formatarData(cert.validoDe)}</p>
                    <p><strong>Válido até:</strong> {formatarData(cert.validoAte)}</p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Testar Assinatura */}
      {certificados.length > 0 && (
        <div style={styles.card}>
          <h3 style={styles.cardTitle}>Testar Assinatura Digital</h3>
          <p style={styles.hint}>
            Selecione um certificado acima e clique em "Testar Assinatura"
          </p>
          
          {certificadoSelecionado && (
            <div style={styles.selecionado}>
              <p>Certificado selecionado: <strong>{certificadoSelecionado}</strong></p>
              <button onClick={testarAssinatura} style={styles.buttonSuccess}>
                ✍️ Testar Assinatura
              </button>
            </div>
          )}

          {assinaturaResultado && (
            <div style={styles.resultado}>
              <h4>Resultado da Assinatura:</h4>
              {assinaturaResultado.sucesso ? (
                <div style={styles.sucesso}>
                  <p>✅ Assinatura realizada com sucesso!</p>
                  <p><strong>Algoritmo:</strong> {assinaturaResultado.algoritmo}</p>
                  <p><strong>Data:</strong> {new Date(assinaturaResultado.dataAssinatura).toLocaleString('pt-PT')}</p>
                  <details>
                    <summary>Ver assinatura (Base64)</summary>
                    <textarea 
                      readOnly 
                      value={assinaturaResultado.assinatura} 
                      style={styles.assinaturaText}
                    />
                  </details>
                </div>
              ) : (
                <div style={styles.erro}>
                  ❌ Erro: {assinaturaResultado.erro}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Informações */}
      <div style={styles.infoBox}>
        <h4>ℹ️ Sobre os Certificados Digitais</h4>
        <p>
          Os certificados digitais permitem assinar eletronicamente as faturas, 
          garantindo a autenticidade e integridade dos documentos.
        </p>
        <ul style={styles.list}>
          <li>Conformidade com a legislação portuguesa (DL 363/2010)</li>
          <li>Assinaturas válidas perante a Administração Pública</li>
          <li>Integração com cartões de cidadão e Chave Móvel Digital</li>
        </ul>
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
  actions: {
    display: 'flex',
    gap: '10px',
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
    padding: '10px 20px',
    borderRadius: '8px',
    cursor: 'pointer',
    fontSize: '14px',
    fontWeight: 600,
  },
  certificadosList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '15px',
  },
  certificadoCard: {
    border: '2px solid #e0e0e0',
    borderRadius: '8px',
    padding: '15px',
    cursor: 'pointer',
    transition: 'all 0.2s',
  },
  certificadoHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '10px',
  },
  certificadoNome: {
    fontWeight: 600,
    fontSize: '16px',
  },
  badge: {
    padding: '4px 10px',
    borderRadius: '12px',
    fontSize: '12px',
    fontWeight: 600,
  },
  certificadoInfo: {
    fontSize: '13px',
    color: '#666',
  },
  empty: {
    textAlign: 'center',
    color: '#999',
    padding: '40px',
  },
  emptyHint: {
    fontSize: '13px',
    marginTop: '10px',
  },
  hint: {
    color: '#666',
    fontSize: '14px',
    marginBottom: '15px',
  },
  selecionado: {
    background: '#f0f4ff',
    padding: '15px',
    borderRadius: '8px',
    marginBottom: '15px',
  },
  resultado: {
    marginTop: '20px',
    padding: '15px',
    background: '#f8f9fa',
    borderRadius: '8px',
  },
  sucesso: {
    color: '#155724',
  },
  erro: {
    color: '#721c24',
    background: '#f8d7da',
    padding: '10px',
    borderRadius: '4px',
  },
  assinaturaText: {
    width: '100%',
    height: '100px',
    fontSize: '11px',
    fontFamily: 'monospace',
    marginTop: '10px',
    padding: '10px',
    border: '1px solid #ddd',
    borderRadius: '4px',
    resize: 'none',
  },
  infoBox: {
    background: '#e3f2fd',
    padding: '20px',
    borderRadius: '12px',
    color: '#1976d2',
  },
  list: {
    marginTop: '10px',
    paddingLeft: '20px',
  },
};
