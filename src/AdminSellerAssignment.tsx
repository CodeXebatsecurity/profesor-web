import { useEffect, useState, type FormEvent } from 'react'
import { sellerRequest } from './sellerApi'

type Seller = { id: number; firstName: string; lastName: string; shopName: string | null }
type Assignment = Omit<Seller, 'id'> & { sellerId: number; stock: number }
type AssignmentInfo = { assignment: Assignment | null; sellers: Seller[] }
type Props = { apiUrl: string; token: string; productId: number; saving: boolean; onSavingChange: (saving: boolean) => void }

const sellerLabel = (seller: Omit<Seller, 'id'>, id: number) => [seller.shopName, `${seller.firstName} ${seller.lastName} (#${id})`].filter(Boolean).join(' · ')

export function AdminSellerAssignment({ apiUrl, token, productId, saving, onSavingChange }: Props) {
  const [info, setInfo] = useState<AssignmentInfo | null>(null)
  const [loading, setLoading] = useState(true)
  const [revision, setRevision] = useState(0)
  const [loadError, setLoadError] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setLoadError('')
    sellerRequest<AssignmentInfo>(apiUrl, token, `/admin/products/${productId}/assignment`, { signal: controller.signal })
      .then((data) => {
        if (controller.signal.aborted) return
        if (!data || !Array.isArray(data.sellers)) throw new Error('Satıcı bilgileri geçersiz.')
        setInfo(data)
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return
        setInfo(null)
        setLoadError(cause instanceof Error ? cause.message : 'Satıcı bilgileri yüklenemedi.')
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [apiUrl, token, productId, revision])

  const refresh = () => { setError(''); setNotice(''); setLoading(true); setRevision((value) => value + 1) }

  const assign = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (loading || saving || !info || info.assignment || loadError) return
    const fields = new FormData(event.currentTarget)
    const sellerId = Number(fields.get('sellerId'))
    const enteredStock = String(fields.get('stock') ?? '').trim()
    const stock = Number(enteredStock)
    setError(''); setNotice('')
    if (!info.sellers.some((seller) => seller.id === sellerId) || !enteredStock || !Number.isSafeInteger(stock) || stock < 0 || stock > 1000000000) {
      setError('Bir satıcı seçin ve geçerli bir başlangıç stoku girin.')
      return
    }
    onSavingChange(true)
    try {
      await sellerRequest(apiUrl, token, `/admin/products/${productId}/assign`, { method: 'POST', body: JSON.stringify({ sellerId, stock }) })
      setNotice('Ürün satıcıya atandı.')
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Satıcı ataması yapılamadı.') }
    finally {
      setLoading(true)
      onSavingChange(false)
      setRevision((value) => value + 1)
    }
  }

  return <section className="admin-seller-assignment" aria-label="Satıcı ataması">
    <div className="seller-card-heading"><h3>Satıcı ataması</h3><button type="button" className="store-more assignment-refresh" onClick={refresh} disabled={loading || saving}>Yenile</button></div>
    {notice && <p role="status" className="seller-notice">{notice}</p>}
    {error && <p role="alert" className="seller-error">{error}</p>}
    {loading ? <p role="status">Satıcı bilgileri yükleniyor…</p> : loadError ? <p role="alert" className="seller-error">{loadError}</p> : info?.assignment ? (
      <dl className="assignment-details">
        <div><dt>Atanmış satıcı</dt><dd>{sellerLabel(info.assignment, info.assignment.sellerId)}</dd></div>
        <div><dt>Güncel stok</dt><dd>{info.assignment.stock} adet</dd></div>
      </dl>
    ) : info && (info.sellers.length ? (
      <form className="assignment-form" onSubmit={(event) => void assign(event)}>
        <label>Satıcı seç<select name="sellerId" required defaultValue="" disabled={saving}>
          <option value="">Satıcı seçin</option>
          {info.sellers.map((seller) => <option key={seller.id} value={seller.id}>{sellerLabel(seller, seller.id)}</option>)}
        </select></label>
        <label>Başlangıç stoku (adet)<input type="number" name="stock" inputMode="numeric" required min="0" max="1000000000" step="1" disabled={saving} /></label>
        <p className="admin-search-count">Bu ürün atama tamamlandığında satıcının panelinde görünür. Sonraki stok değişikliklerini satıcı yönetir.</p>
        <button type="submit" className="store-primary" disabled={saving}>{saving ? 'Atanıyor…' : 'Satıcıya ata'}</button>
      </form>
    ) : <p>Henüz atanabilecek satıcı bulunmuyor. Satıcı başvurularını inceleyebilirsiniz.</p>)}
  </section>
}
