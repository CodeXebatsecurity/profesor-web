import { useEffect, useState, type FormEvent, type MouseEvent } from 'react'
import type { Product } from './App'
import type { Category } from './Storefront'
import { formatPrice } from './formatPrice'
import { normalizeCatalogSearch } from './catalogSearch'
import { AdminSellerApplications } from './AdminSellerApplications'
import { AdminSellerAssignment } from './AdminSellerAssignment'
import './AdminPanel.css'

type Delivery = { recipient: string; phone: string; city: string; district: string; address: string }
type OrderSummary = { id: number; totalPrice: number | string; status: string; createdAt: string }
type OrderPage = { orders: OrderSummary[]; total: number; pageSize: number }
type Props = {
  apiUrl: string
  token: string
  deliveryEnabled: boolean
  sellerPortalEnabled: boolean
  products: Product[]
  categories: Category[]
  onCatalogChange: () => void
  onClose: () => void
}
type Tab = 'products' | 'categories' | 'orders' | 'seller-applications'

const statuses: Record<string, string> = {
  pending: 'Beklemede',
  confirmed: 'Onaylandı',
  shipping: 'Kargoda',
  delivered: 'Teslim edildi',
  cancelled: 'İptal edildi',
}

async function request<T>(apiUrl: string, token: string, path: string, method = 'GET', data?: object, signal?: AbortSignal): Promise<T> {
  const multipart = data instanceof FormData
  const response = await fetch(apiUrl + path, {
    method,
    signal,
    headers: { Authorization: 'Bearer ' + token, ...(data && !multipart && { 'Content-Type': 'application/json' }) },
    body: multipart ? data : data && JSON.stringify(data),
  })
  if (response.status === 413) throw new Error('Görsel en fazla 5 MB olabilir.')
  if (response.status === 401 || response.status === 403) throw new Error('Bu işlem için geçerli bir yönetici oturumu gerekli.')
  const payload = await response.json()
  if (!response.ok || payload.success === false) {
    const message = payload.message ?? payload.error?.message
    throw new Error(Array.isArray(message) ? message.join(' ') : typeof message === 'string' ? message : 'Yönetim isteği tamamlanamadı.')
  }
  return payload.data
}

function ImagePreview({ src }: { src: string }) {
  const [failed, setFailed] = useState(false)
  return (
    <figure className="admin-image-preview">
      {failed ? <span>Görsel önizlenemedi.</span> : <img src={src} alt="Ürün görseli önizlemesi" onError={() => setFailed(true)} />}
    </figure>
  )
}

function imagePreviewAddress(address: string, apiUrl: string) {
  if (!address.trim()) return ''
  try {
    const url = new URL(address, new URL(apiUrl + '/', window.location.origin))
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : ''
  } catch {
    return ''
  }
}

function OrderDeliveryDetails({ apiUrl, token, orderId }: { apiUrl: string; token: string; orderId: number }) {
  const [result, setResult] = useState<Delivery | null>()
  const [error, setError] = useState('')
  const [opened, setOpened] = useState(false)

  useEffect(() => {
    if (!opened) return
    const controller = new AbortController()
    request<Delivery | null>(apiUrl, token, '/v1/order/admin/' + orderId + '/delivery', 'GET', undefined, controller.signal)
      .then((delivery) => { if (!controller.signal.aborted) setResult(delivery) })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Teslimat bilgileri alınamadı.')
      })
    return () => controller.abort()
  }, [apiUrl, opened, orderId, token])

  return (
    <details className="admin-delivery" onToggle={(event) => setOpened(event.currentTarget.open)}>
      <summary>Teslimat bilgileri</summary>
      {error ? <p role="alert">{error}</p> : result === undefined ? <p>Yükleniyor…</p> : result ? (
        <address>{result.recipient}<br />{result.phone}<br />{result.address}<br />{result.district} / {result.city}</address>
      ) : <p>Bu sipariş için teslimat bilgisi yok.</p>}
    </details>
  )
}

export function AdminPanel({ apiUrl, token, deliveryEnabled, sellerPortalEnabled, products, categories, onCatalogChange, onClose }: Props) {
  const [tab, setTab] = useState<Tab>('products')
  const [selected, setSelected] = useState('')
  const [recordQuery, setRecordQuery] = useState('')
  const [page, setPage] = useState(1)
  const [orderQuery, setOrderQuery] = useState('')
  const [orderId, setOrderId] = useState<number | null>(null)
  const [orderSearchError, setOrderSearchError] = useState('')
  const [result, setResult] = useState<OrderPage | null>(null)
  const [pageError, setPageError] = useState('')
  const [pageLoading, setPageLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)
  const [imageAddress, setImageAddress] = useState<string | null>(null)
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [filePreview, setFilePreview] = useState('')

  useEffect(() => {
    if (!imageFile) {
      setFilePreview('')
      return
    }
    const url = URL.createObjectURL(imageFile)
    setFilePreview(url)
    return () => URL.revokeObjectURL(url)
  }, [imageFile])

  useEffect(() => {
    const controller = new AbortController()
    setPageLoading(true)
    setPageError('')
    const params = new URLSearchParams({ page: String(page) })
    if (orderId !== null) params.set('orderId', String(orderId))
    request<OrderPage>(apiUrl, token, '/v1/order/admin?' + params, 'GET', undefined, controller.signal)
      .then((data) => {
        if (!Array.isArray(data?.orders) || !Number.isFinite(data.total) || data.pageSize < 1) throw new Error('Yönetim API’si geçersiz yanıt verdi.')
        if (!controller.signal.aborted) setResult(data)
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return
        setResult(null)
        setPageError(cause instanceof Error ? cause.message : 'Yönetim API’sine ulaşılamadı.')
      })
      .finally(() => {
        if (!controller.signal.aborted) setPageLoading(false)
      })
    return () => controller.abort()
  }, [apiUrl, token, page, orderId, reload])

  const product = products.find((item) => String(item.id) === selected)
  const category = categories.find((item) => String(item.id) === selected)
  const currentImageAddress = imageAddress ?? product?.imageUrl ?? ''
  const preview = imageFile ? filePreview : imagePreviewAddress(currentImageAddress, apiUrl)
  const records = tab === 'products' ? products : categories
  const recordTerm = normalizeCatalogSearch(recordQuery)
  const matches = records.filter((item) => normalizeCatalogSearch(item.name).includes(recordTerm))
  const matchIds = new Set(matches.map((item) => item.id))
  const options = records.filter((item) => String(item.id) === selected || matchIds.has(item.id))

  const selectRecord = (id: string) => {
    setSelected(id)
    setImageAddress(null)
    setImageFile(null)
    setNotice('')
    setError('')
  }

  const switchTab = (next: Tab) => {
    selectRecord('')
    setRecordQuery('')
    setTab(next)
  }

  const uploadImage = async (event: MouseEvent<HTMLButtonElement>) => {
    const form = event.currentTarget.form
    const fileInput = form?.elements.namedItem('imageFile')
    if (!(fileInput instanceof HTMLInputElement)) return

    const file = fileInput.files?.[0]
    setNotice('')
    setError('')
    if (!file || !/\.(jpe?g|png|webp)$/i.test(file.name) || file.size > 5 * 1024 * 1024) {
      setError('En fazla 5 MB boyutunda JPG, PNG veya WebP görseli seçin.')
      return
    }

    const data = new FormData()
    data.set('file', file)
    setSaving(true)
    try {
      const result = await request<{ url: string }>(apiUrl, token, '/v1/upload', 'POST', data)
      if (typeof result?.url !== 'string' || !result.url.startsWith('/uploads/')) {
        throw new Error('Yükleme servisi geçerli bir görsel adresi döndürmedi.')
      }
      setImageAddress(result.url)
      setImageFile(null)
      fileInput.value = ''
      setNotice('Görsel yüklendi. Ürüne bağlamak için ürünü kaydedin.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Görsel yüklenemedi.')
    } finally {
      setSaving(false)
    }
  }

  const save = async (event: FormEvent<HTMLFormElement>, path: string, method: string, makeData: (fields: FormData) => object) => {
    event.preventDefault()
    const form = event.currentTarget
    setSaving(true)
    setError('')
    setNotice('')
    try {
      await request(apiUrl, token, path, method, makeData(new FormData(form)))
      if (tab === 'orders') setReload((value) => value + 1)
      else {
        if (!selected) {
          form.reset()
          setImageAddress(null)
          setImageFile(null)
        }
        onCatalogChange()
      }
      setNotice('Değişiklik kaydedildi.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Değişiklik kaydedilemedi.')
    } finally {
      setSaving(false)
    }
  }

  const searchOrders = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const entered = orderQuery.trim()
    const number = Number(entered)
    if (entered && (!/^\d+$/.test(entered) || !Number.isSafeInteger(number) || number < 1 || number > 2_147_483_647)) {
      setOrderSearchError('Geçerli bir sipariş numarası girin.')
      return
    }
    setOrderSearchError('')
    setError('')
    setNotice('')
    setPage(1)
    setOrderId(entered ? number : null)
  }

  return (
    <main className="store-shell admin-panel">
      <header className="admin-heading">
        <div><p>Profesör.com</p><h1>Yönetim Paneli</h1></div>
        <button type="button" className="store-more" onClick={onClose}>Mağazaya dön</button>
      </header>
      <nav className="admin-nav" aria-label="Yönetim">
        {([['products', 'Ürünler'], ['categories', 'Kategoriler'], ['orders', 'Siparişler'], ['seller-applications', 'Satıcı Başvuruları']] as const).filter(([key]) => key !== 'seller-applications' || sellerPortalEnabled).map(([key, label]) => (
          <button key={key} type="button" aria-pressed={tab === key} disabled={saving} onClick={() => switchTab(key)}>{label}</button>
        ))}
      </nav>
      {tab !== 'seller-applications' && pageError && <p className="store-state" role="alert">{pageError}<button type="button" onClick={() => setReload((value) => value + 1)}>Tekrar dene</button></p>}
      {tab !== 'seller-applications' && !result && pageLoading && <p className="store-state" role="status">Yönetici erişimi doğrulanıyor…</p>}
      {tab === 'seller-applications' && sellerPortalEnabled && <AdminSellerApplications apiUrl={apiUrl} token={token} />}
      {result && (tab === 'products' || tab === 'categories') && (
        <section className="admin-card">
          <label htmlFor="admin-record-search">{tab === 'products' ? 'Ürün ara' : 'Kategori ara'}</label>
          <input
            id="admin-record-search"
            type="search"
            value={recordQuery}
            onChange={(event) => setRecordQuery(event.target.value)}
            aria-describedby={recordTerm ? 'admin-search-count' : undefined}
            placeholder={tab === 'products' ? 'Ürün adına göre ara' : 'Kategori adına göre ara'}
          />
          {recordTerm && (
            <p className="admin-search-count" id="admin-search-count" role="status">
              {matches.length > 0 ? `${matches.length} kayıt bulundu.` : 'Aramana uyan kayıt bulunamadı.'}
            </p>
          )}
          <label htmlFor="admin-selection">{tab === 'products' ? 'Ürün seç' : 'Kategori seç'}</label>
          <select id="admin-selection" value={selected} disabled={saving} onChange={(event) => selectRecord(event.target.value)}>
            <option value="">{tab === 'products' ? 'Yeni ürün' : 'Yeni kategori'}</option>
            {options.map((item) => <option key={item.id} value={item.id}>{item.name}{tab === 'products' && item.isActive === false ? ' (Satışta değil)' : ''}</option>)}
          </select>
          {tab === 'products' ? (
            <form key={'product-' + selected} onSubmit={(event) => save(event, '/v1/products' + (product ? '/' + product.id : ''), product ? 'PUT' : 'POST', (fields) => {
              const imageUrl = String(fields.get('imageUrl')).trim()
              return {
                name: String(fields.get('name')).trim(),
                description: String(fields.get('description')).trim(),
                price: Number(fields.get('price')),
                categoryId: Number(fields.get('categoryId')),
                ...(product && { isActive: fields.has('isActive') }),
                ...(imageUrl || (product && product.imageUrl) ? { imageUrl: imageUrl || null } : {}),
              }
            })}>
              <label>Ad<input name="name" required defaultValue={product?.name} /></label>
              <label>Açıklama<textarea name="description" required defaultValue={product?.description} /></label>
              <div className="admin-fields">
                <label>Fiyat (₺)<input name="price" type="number" min="0" max="99999999.99" step="0.01" required defaultValue={product?.price} /></label>
                <label>Kategori<select name="categoryId" required defaultValue={product?.category?.id ?? ''}>
                  <option value="" disabled>Kategori seç</option>
                  {categories.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                </select></label>
              </div>
              <label>Görsel adresi<input name="imageUrl" value={currentImageAddress} onChange={(event) => setImageAddress(event.target.value)} placeholder="/uploads/dosya.png" /></label>
              <div className="admin-image-upload">
                <label>Görsel dosyası<input name="imageFile" type="file" accept=".jpg,.jpeg,.png,.webp" disabled={saving} onChange={(event) => setImageFile(event.target.files?.[0] ?? null)} /></label>
                <button type="button" className="store-more" disabled={saving} onClick={uploadImage}>Görseli yükle</button>
              </div>
              {preview && <ImagePreview key={preview} src={preview} />}
              {product && <label className="admin-visibility">
                <input type="checkbox" name="isActive" defaultChecked={product.isActive} />
                <span>Ürün satışta</span>
              </label>}
              <button type="submit" className="store-primary" disabled={saving || categories.length === 0}>{product ? 'Ürünü güncelle' : 'Ürün ekle'}</button>
            </form>
          ) : (
            <form key={'category-' + selected} onSubmit={(event) => save(event, '/v1/categories' + (category ? '/' + category.id : ''), category ? 'PATCH' : 'POST', (fields) => ({ name: String(fields.get('name')).trim() }))}>
              <label>Ad<input name="name" required defaultValue={category?.name} /></label>
              <button type="submit" className="store-primary" disabled={saving}>{category ? 'Kategoriyi güncelle' : 'Kategori ekle'}</button>
            </form>
          )}
          {tab === 'products' && sellerPortalEnabled && product && <AdminSellerAssignment key={product.id}
            apiUrl={apiUrl} token={token} productId={product.id} saving={saving} onSavingChange={setSaving} />}
        </section>
      )}
      {result && tab === 'orders' && (
        <section className="admin-card">
          <h2>Siparişler</h2>
          <form className="admin-order-search" onSubmit={searchOrders}>
            <label>Sipariş numarası<input type="search" inputMode="numeric" value={orderQuery} onChange={(event) => { setOrderQuery(event.target.value); setOrderSearchError('') }} /></label>
            <button type="submit" className="store-primary" disabled={saving || pageLoading}>Siparişi bul</button>
            {(orderQuery || orderId !== null) && <button type="button" className="store-more" disabled={saving} onClick={() => {
              setOrderQuery('')
              setOrderSearchError('')
              setPage(1)
              setOrderId(null)
            }}>Temizle</button>}
          </form>
          {orderSearchError && <p className="admin-error" role="alert">{orderSearchError}</p>}
          {pageLoading ? <p role="status">Siparişler yükleniyor…</p> : result.orders.length === 0 ? <p role="status">{orderId === null ? 'Sipariş bulunamadı.' : 'Bu numarayla sipariş bulunamadı.'}</p> : result.orders.map((order) => (
            <form className="admin-order" key={order.id + '-' + order.status} onSubmit={(event) => save(event, '/v1/order/' + order.id + '/status', 'PATCH', (fields) => ({ status: fields.get('status') }))}>
              <div><strong>Sipariş #{order.id}</strong><small>{new Date(order.createdAt).toLocaleDateString('tr-TR')} · {formatPrice(order.totalPrice)}</small></div>
              <label>Durum<select name="status" defaultValue={order.status} required>
                {!Object.hasOwn(statuses, order.status) && <option value={order.status} disabled>{order.status}</option>}
                {Object.entries(statuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select></label>
              <button type="submit" className="store-primary" disabled={saving}>Güncelle</button>
              {deliveryEnabled && <OrderDeliveryDetails apiUrl={apiUrl} token={token} orderId={order.id} />}
            </form>
          ))}
          <div className="admin-pagination">
            <button type="button" disabled={saving || pageLoading || page <= 1} onClick={() => setPage(page - 1)}>Önceki</button>
            <span>Sayfa {page}</span>
            <button type="button" disabled={saving || pageLoading || page * result.pageSize >= result.total} onClick={() => setPage(page + 1)}>Sonraki</button>
          </div>
        </section>
      )}
      {notice && <p className="store-state" role="status">{notice}</p>}
      {error && <p className="store-state admin-error" role="alert">{error}</p>}
    </main>
  )
}
