export function validateDeliveryPhone(value: string): string {
  const phone = value.trim()
  return /^\+?(?=(?:\D*\d){7,15}\D*$)[0-9 ()-]{7,30}$/.test(phone) && phone.length <= 30
    ? ''
    : 'Geçerli bir telefon numarası girin.'
}

export function validateDeliveryAddress(value: string): string {
  const address = value.trim()
  if (!address) return 'Açık adresinizi girin.'
  if ([...address].length > 500) return 'Açık adres en fazla 500 karakter olabilir.'
  return ''
}
