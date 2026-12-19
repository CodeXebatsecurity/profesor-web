import { useEffect, useState, type FormEvent } from 'react'
import { sellerRequest } from './sellerApi'
import './SellerPanel.css'

type Application = {
  id: number; shopName: string; description: string; status: 'pending' | 'approved' | 'rejected';
  submittedAt: string; decidedAt: string | null; rejectionReason: string | null
}

const statusLabels = { pending: 'İnceleme bekliyor', approved: 'Onaylandı', rejected: 'Reddedildi' }

type Props = { apiUrl: string; token: string; isSeller: boolean; onClose: () => void; onOpenSeller: () => Promise<void> }

export function SellerApplication({ apiUrl, token, isSeller, onClose, onOpenSeller }: Props) {
  const [application, setApplication] = useState<Application | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [revision, setRevision] = useState(0)
  const [loadError, setLoadError] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setLoadError('')
    sellerRequest<Application | null>(apiUrl, token, '/applications', { signal: controller.signal })
      .then((data) => { if (!controller.signal.aborted) setApplication(data) })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) setLoadError(cause instanceof Error ? cause.message : 'Başvuru bilgisi alınamadı.')
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [apiUrl, token, revision])

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (loading || saving || application || isSeller || loadError) return
    const fields = new FormData(event.currentTarget)
    const shopName = String(fields.get('shopName') ?? '').trim()
    const description = String(fields.get('description') ?? '').trim()
    setError('')
    if (!shopName) { setError('Mağaza adını girin.'); return }
    setSaving(true)
    try {
      const created = await sellerRequest<Application>(apiUrl, token, '/applications', { method: 'POST', body: JSON.stringify({ shopName, description }) })
      setApplication(created)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Başvuru gönderilemedi.')
      setRevision((value) => value + 1)
    } finally { setSaving(false) }
  }

  const openSeller = async () => {
    setSaving(true)
    setError('')
    try { await onOpenSeller() }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Satıcı paneli açılamadı.') }
    finally { setSaving(false) }
  }

  return <main className="store-shell seller-panel">
    <header className="seller-heading"><div><h1>Satıcı Başvurusu</h1><p>Profesör.com’da satış yapmak için başvur.</p></div><button type="button" className="store-more" onClick={onClose}>Mağazaya dön</button></header>
    {loading && <p className="store-state" role="status">Başvuru bilgisi yükleniyor…</p>}
    {loadError && <p className="store-state" role="alert">{loadError}<button type="button" onClick={() => setRevision((value) => value + 1)}>Tekrar dene</button></p>}
    {error && <p role="alert" className="seller-error">{error}</p>}
    {!loading && !loadError && (application ? (
      <section className="seller-card application-card" aria-label="Başvuru durumu">
        <header className="seller-card-heading"><h2>{application.shopName}</h2><span className="seller-status" role="status">{statusLabels[application.status]}</span></header>
        {application.description && <p className="application-description">{application.description}</p>}
        <small>Başvuru tarihi: {new Date(application.submittedAt).toLocaleDateString('tr-TR')}</small>
        {application.status === 'pending' && <p>Yönetici başvurunuzu inceledikten sonra sonuç burada görünecek.</p>}
        {application.status === 'rejected' && <div><strong>Ret gerekçesi</strong><p className="application-description">{application.rejectionReason}</p></div>}
        {application.status === 'approved' ? <button type="button" className="store-primary" onClick={() => void openSeller()} disabled={saving}>Satıcı Panelini Aç</button> : <button type="button" className="store-more" disabled={saving} onClick={() => { setError(''); setRevision((value) => value + 1) }}>Durumu yenile</button>}
      </section>
    ) : isSeller ? (
      <section className="seller-card application-card"><p>Hesabınızın satıcı erişimi etkin.</p><button type="button" className="store-primary" onClick={() => void openSeller()} disabled={saving}>Satıcı Panelini Aç</button></section>
    ) : (
      <section className="seller-card application-card"><h2>Mağaza bilgileri</h2>
        <form className="application-form" onSubmit={(event) => void submit(event)}>
          <label>Mağaza adı<input name="shopName" required maxLength={120} disabled={saving} /></label>
          <label>Satmak istediğiniz ürünler ve mağazanız hakkında bilgi (isteğe bağlı)<textarea name="description" rows={4} maxLength={1000} disabled={saving} /></label>
          <p>Başvuru onaylandığında satıcı paneline erişebilirsiniz.</p>
          <button className="store-primary" type="submit" disabled={saving}>{saving ? 'Gönderiliyor…' : 'Başvuruyu gönder'}</button>
        </form>
      </section>
    ))}
  </main>
}
