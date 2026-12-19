import { useEffect, useState, type FormEvent } from 'react'
import { sellerRequest } from './sellerApi'
import './SellerPanel.css'

type PendingApplication = { id: number; shopName: string; description: string; firstName: string; lastName: string; email: string; submittedAt: string }
type ApplicationPage = { applications: PendingApplication[]; total: number; pageSize: number }
type Decision = 'approved' | 'rejected'

function ApplicationReview({ application, disabled, onDecide }: { application: PendingApplication; disabled: boolean; onDecide: (id: number, decision: Decision, reason: string) => Promise<void> }) {
  const [decision, setDecision] = useState<Decision | ''>('')
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!decision || disabled) return
    const reason = String(new FormData(event.currentTarget).get('reason') ?? '').trim()
    void onDecide(application.id, decision, reason)
  }
  return <article className="seller-card application-review">
    <header className="seller-card-heading"><h3>{application.shopName}</h3><small>{new Date(application.submittedAt).toLocaleDateString('tr-TR')}</small></header>
    <div><strong>{application.firstName} {application.lastName}</strong><p className="application-description">{application.email}</p></div>
    {application.description && <p className="application-description">{application.description}</p>}
    <form className="application-form" onSubmit={submit}>
      <label>Karar<select value={decision} onChange={(event) => setDecision(event.target.value as Decision | '')} required disabled={disabled}>
        <option value="">Karar seçin</option><option value="approved">Onayla ve satıcı yetkisi ver</option><option value="rejected">Reddet</option>
      </select></label>
      {decision === 'rejected' && <label>Ret gerekçesi<textarea name="reason" required maxLength={500} rows={3} disabled={disabled} /></label>}
      <button type="submit" className="store-primary" disabled={disabled || !decision}>Kararı kaydet</button>
    </form>
  </article>
}

export function AdminSellerApplications({ apiUrl, token }: { apiUrl: string; token: string }) {
  const [result, setResult] = useState<ApplicationPage | null>(null)
  const [page, setPage] = useState(1)
  const [revision, setRevision] = useState(0)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    sellerRequest<ApplicationPage>(apiUrl, token, `/admin/applications?page=${page}`, { signal: controller.signal })
      .then((data) => {
        if (controller.signal.aborted) return
        if (!Array.isArray(data?.applications) || !Number.isFinite(data.total) || data.pageSize < 1) throw new Error('Başvuru listesi geçersiz.')
        setResult(data)
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return
        setResult(null)
        setError(cause instanceof Error ? cause.message : 'Başvurular yüklenemedi.')
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [apiUrl, token, page, revision])

  const decide = async (id: number, decision: Decision, reason: string) => {
    if (loading || saving) return
    setError(''); setNotice('')
    if (decision === 'rejected' && !reason) { setError('Ret gerekçesini girin.'); return }
    setSaving(true)
    try {
      await sellerRequest(apiUrl, token, `/admin/applications/${id}`, { method: 'PATCH', body: JSON.stringify({ decision, ...(decision === 'rejected' && { reason }) }) })
      setNotice(decision === 'approved' ? 'Başvuru onaylandı. Satıcı erişimi verildi.' : 'Başvuru reddedildi.')
      setPage(1)
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Karar kaydedilemedi.') }
    finally { setSaving(false); setRevision((value) => value + 1) }
  }

  return <section className="admin-card" aria-label="Satıcı başvuruları">
    <div className="seller-card-heading"><h2>Bekleyen satıcı başvuruları</h2><button className="store-more application-refresh" type="button" disabled={saving || loading} onClick={() => { setError(''); setNotice(''); setRevision((value) => value + 1) }}>Yenile</button></div>
    {error && <p className="seller-error" role="alert">{error}</p>}
    {notice && <p className="seller-notice" role="status">{notice}</p>}
    {loading ? <p role="status">Başvurular yükleniyor…</p> : result && <>
      {result.applications.length === 0 && <p>Bu sayfada bekleyen başvuru yok.</p>}
      <div className="seller-list">{result.applications.map((application) => <ApplicationReview key={application.id} application={application} disabled={saving} onDecide={decide} />)}</div>
      <div className="admin-pagination"><button type="button" disabled={saving || page <= 1} onClick={() => setPage(page - 1)}>Önceki</button><span>Sayfa {page}</span><button type="button" disabled={saving || page * result.pageSize >= result.total} onClick={() => setPage(page + 1)}>Sonraki</button></div>
    </>}
  </section>
}
