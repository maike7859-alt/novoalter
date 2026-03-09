6export const formatarMoeda = (valor: number) => {
  return new Intl.NumberFormat('pt-PT', {
    style: 'currency',
    currency: 'EUR',
  }).format(valor);
};

export const formatarData = (data: string) => {
  return new Date(data).toLocaleDateString('pt-PT');
};