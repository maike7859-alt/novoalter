import { useState, useCallback } from 'react';

const API_BASE = 'http://localhost:3001/api';

interface ApiResponse<T> {
  data: T | null;
  error: string | null;
  loading: boolean;
}

export function useApi<T>() {
  const [state, setState] = useState<ApiResponse<T>>({
    data: null,
    error: null,
    loading: false,
  });

  const request = useCallback(async (
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T | null> => {
    setState(prev => ({ ...prev, loading: true, error: null }));

    try {
      const response = await fetch(`${API_BASE}${endpoint}`, {
        ...options,
        headers: {
          'Content-Type': 'application/json',
          ...options.headers,
        },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.erro || 'Erro na requisição');
      }

      setState({ data, error: null, loading: false });
      return data;
    } catch (err: any) {
      const errorMessage = err.message || 'Erro desconhecido';
      setState({ data: null, error: errorMessage, loading: false });
      return null;
    }
  }, []);

  const get = useCallback((endpoint: string) => {
    return request(endpoint, { method: 'GET' });
  }, [request]);

  const post = useCallback((endpoint: string, body: any) => {
    return request(endpoint, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }, [request]);

  const put = useCallback((endpoint: string, body: any) => {
    return request(endpoint, {
      method: 'PUT',
      body: JSON.stringify(body),
    });
  }, [request]);

  const del = useCallback((endpoint: string) => {
    return request(endpoint, { method: 'DELETE' });
  }, [request]);

  return {
    ...state,
    request,
    get,
    post,
    put,
    del,
  };
}

// Hook específico para health check
export function useHealthCheck() {
  const { get, data, error, loading } = useApi<{ status: string; database: string }>();

  const checkHealth = useCallback(async () => {
    return await get('/health');
  }, [get]);

  return {
    checkHealth,
    isHealthy: data?.status === 'ok',
    dbConnected: data?.database === 'connected',
    error,
    loading,
  };
}
