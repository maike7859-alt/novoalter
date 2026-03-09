import { useState, useCallback } from 'react';
import {
  startRegistration,
  startAuthentication,
} from '@simplewebauthn/browser';

const API_BASE = 'http://localhost:3001/api';

export function useWebAuthn() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Verificar se WebAuthn é suportado
  const isSupported = typeof window !== 'undefined' && 
    window.PublicKeyCredential !== undefined;

  // Verificar se utilizador tem credencial registada
  const hasCredential = useCallback(async (userId: string): Promise<boolean> => {
    try {
      const response = await fetch(`${API_BASE}/webauthn/has-credential/${userId}`);
      const data = await response.json();
      return data.hasCredential;
    } catch {
      return false;
    }
  }, []);

  // Registar nova credencial WebAuthn
  const register = useCallback(async (userId: string, userName: string): Promise<boolean> => {
    if (!isSupported) {
      setError('WebAuthn não é suportado neste navegador');
      return false;
    }

    setLoading(true);
    setError(null);

    try {
      // 1. Obter opções do servidor
      const optionsResponse = await fetch(`${API_BASE}/webauthn/register/begin`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, userName }),
      });

      if (!optionsResponse.ok) {
        throw new Error('Erro ao iniciar registro');
      }

      const options = await optionsResponse.json();

      // 2. Chamar API WebAuthn do navegador
      const attestation = await startRegistration(options);

      // 3. Verificar com o servidor
      const verificationResponse = await fetch(`${API_BASE}/webauthn/register/finish`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, response: attestation }),
      });

      const verification = await verificationResponse.json();

      if (verification.verified) {
        return true;
      } else {
        setError('Verificação falhou');
        return false;
      }
    } catch (err: any) {
      const message = err.message || 'Erro ao registar credencial';
      setError(message);
      return false;
    } finally {
      setLoading(false);
    }
  }, [isSupported]);

  // Autenticar com WebAuthn
  const authenticate = useCallback(async (userId: string): Promise<boolean> => {
    if (!isSupported) {
      setError('WebAuthn não é suportado neste navegador');
      return false;
    }

    setLoading(true);
    setError(null);

    try {
      // 1. Obter opções do servidor
      const optionsResponse = await fetch(`${API_BASE}/webauthn/authenticate/begin`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId }),
      });

      if (!optionsResponse.ok) {
        throw new Error('Erro ao iniciar autenticação');
      }

      const options = await optionsResponse.json();

      // 2. Chamar API WebAuthn do navegador
      const assertion = await startAuthentication(options);

      // 3. Verificar com o servidor
      const verificationResponse = await fetch(`${API_BASE}/webauthn/authenticate/finish`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, response: assertion }),
      });

      const verification = await verificationResponse.json();

      if (verification.verified) {
        return true;
      } else {
        setError('Autenticação falhou');
        return false;
      }
    } catch (err: any) {
      const message = err.message || 'Erro na autenticação';
      setError(message);
      return false;
    } finally {
      setLoading(false);
    }
  }, [isSupported]);

  return {
    isSupported,
    loading,
    error,
    hasCredential,
    register,
    authenticate,
  };
}
