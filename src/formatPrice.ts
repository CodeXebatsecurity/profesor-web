export const formatPrice = (price: number | string) =>
  Number(price).toLocaleString('tr-TR', { style: 'currency', currency: 'TRY' })
