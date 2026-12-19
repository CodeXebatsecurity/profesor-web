export async function sellerRequest<T>(apiUrl: string, token: string, path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`${apiUrl}/v1/seller${path}`, {
    ...options,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
  })
  const result = await response.json()
  if (!response.ok || result.success === false) {
    const message = result.message ?? result.error?.message
    throw new Error(Array.isArray(message) ? message.join(' ') : typeof message === 'string' ? message : 'Satıcı işlemi tamamlanamadı.')
  }
  return result.data
}
