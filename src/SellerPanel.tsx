import { useEffect, useState, type FormEvent } from 'react'
import { formatPrice } from './formatPrice'
import { sellerRequest } from './sellerApi'
import './SellerPanel.css'

type SellerProduct = { id: number; name: string; price: string | number; stock: number; version: number; isActive: boolean }
type SellerOrderItem = { id: number; name: string; quantity: number; price: number; status: 'pending' | 'processing' }
type SellerOrder = { orderId: number; createdAt: string; orderStatus: string; items: SellerOrderItem[] }
type Props = { apiUrl: string; token: string; onClose: () => void; onCatalogChange: () => void }
type Tab = 'orders' | 'products'

const orderCanPrepare = (order: SellerOrder) => ['pending', 'confirmed', 'processing'].includes(order.orderStatus) && order.items.some((item) => item.status === 'pending')
const orderLabel = (order: SellerOrder) => {
  if (order.orderStatus === 'cancelled') return 'İptal edildi'
  if (order.orderStatus === 'delivered') return 'Teslim edildi'
  if (['shipping', 'shipped'].includes(order.orderStatus)) return 'Kargoda'
  return order.items.every((item) => item.status === 'processing') ? 'Hazırlanıyor' : 'Yeni'
}

export function SellerPanel({ apiUrl, token, onClose, onCatalogChange }: Props) {
  const [tab, setTab] = useState<Tab>('orders')
  const [products, setProducts] = useState<SellerProduct[]>([])
  const [orders, setOrders] = useState<SellerOrder[]>([])
  const [loading, setLoading] = useState(true)
  const [revision, setRevision] = useState(0)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    Promise.all([
      sellerRequest<SellerProduct[]>(apiUrl, token, '/products', { signal: controller.signal }),
      sellerRequest<SellerOrder[]>(apiUrl, token, '/orders', { signal: controller.signal }),
    ]).then(([nextProducts, nextOrders]) => {
      if (controller.signal.aborted) return
      if (!Array.isArray(nextProducts) || !Array.isArray(nextOrders)) throw new Error('Satıcı API’si geçersiz yanıt verdi.')
      setProducts(nextProducts)
      setOrders(nextOrders)
      setLoading(false)
    }).catch((err: unknown) => {
      if (controller.signal.aborted) return
      setProducts([])
      setOrders([])
      setError(err instanceof Error ? err.message : 'Satıcı bilgileri yüklenemedi.')
      setLoading(false)
    })
    return () => controller.abort()
  }, [apiUrl, token, revision])

  const refresh = () => { setError(''); setNotice(''); setRevision((value) => value + 1) }

  const saveProduct = async (event: FormEvent<HTMLFormElement>, product: SellerProduct) => {
    event.preventDefault()
    if (saving || loading) return
    const fields = new FormData(event.currentTarget)
    const price = Number(fields.get('price'))
    const stock = Number(fields.get('stock'))
    const priceCents = Math.round(price * 100)
    if (!Number.isFinite(price) || price < 0 || priceCents > 9999999999 || !Number.isSafeInteger(stock) || stock < 0 || stock > 1000000000) {
      setError('Geçerli bir fiyat ve stok adedi girin.')
      return
    }
    setSaving(true); setError(''); setNotice('')
    try {
      await sellerRequest(apiUrl, token, `/products/${product.id}`, { method: 'PATCH', body: JSON.stringify({ priceCents, expectedPriceCents: Math.round(Number(product.price) * 100), stock, version: product.version }) })
      setNotice('Ürün güncellendi.')
      onCatalogChange()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ürün güncellenemedi.')
    } finally {
      setSaving(false)
      setRevision((value) => value + 1)
    }
  }

  const prepareOrder = async (orderId: number) => {
    if (saving || loading) return
    setSaving(true); setError(''); setNotice('')
    try {
      await sellerRequest(apiUrl, token, `/orders/${orderId}/prepare`, { method: 'PATCH' })
      setNotice('Ürünleriniz hazırlama durumuna alındı.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sipariş güncellenemedi.')
    } finally {
      setSaving(false)
      setRevision((value) => value + 1)
    }
  }

  const newOrders = orders.filter(orderCanPrepare).length

  return <main className="store-shell seller-panel">
    <header className="seller-heading">
      <div><h1>Satıcı Paneli</h1><p>Siparişlerinizi ve ürünlerinizi yönetin.</p></div>
      <button type="button" className="store-more" onClick={onClose}>Mağazaya dön</button>
    </header>
    <div className="seller-toolbar">
      <nav aria-label="Satıcı işlemleri" className="seller-tabs">
        <button type="button" aria-pressed={tab === 'orders'} onClick={() => setTab('orders')}>Siparişler {newOrders > 0 && <span>{newOrders} yeni</span>}</button>
        <button type="button" aria-pressed={tab === 'products'} onClick={() => setTab('products')}>Ürünler</button>
      </nav>
      <button type="button" className="store-more" onClick={refresh} disabled={loading || saving}>Yenile</button>
    </div>
    {notice && <p role="status" className="seller-notice">{notice}</p>}
    {error && <p role="alert" className="seller-error">{error}</p>}
    {loading ? <p role="status" className="store-state">Satıcı kayıtları yükleniyor…</p> : tab === 'orders' ? (
      <section aria-label="Siparişler" className="seller-list">
        {!orders.length && <p className="store-state">Gösterilecek sipariş bulunamadı.</p>}
        {orders.map((order) => <article className="seller-card" key={order.orderId}>
          <header className="seller-card-heading">
            <div><h2>Sipariş #{order.orderId}</h2><small>{new Date(order.createdAt).toLocaleString('tr-TR')}</small></div>
            <span className="seller-status">{orderLabel(order)}</span>
          </header>
          <ul className="seller-items">
            {order.items.map((item) => <li key={item.id}><div><strong>{item.name}</strong><small>{item.quantity} adet · {formatPrice(item.price)}</small></div><strong>{formatPrice(item.quantity * Number(item.price))}</strong></li>)}
          </ul>
          <div className="seller-subtotal"><span>Ürünlerinizin toplamı</span><strong>{formatPrice(order.items.reduce((sum, item) => sum + item.quantity * Number(item.price), 0))}</strong></div>
          {orderCanPrepare(order) && <button type="button" className="store-primary" disabled={saving} onClick={() => void prepareOrder(order.orderId)}>Hazırlamaya al</button>}
        </article>)}
      </section>
    ) : (
      <section aria-label="Ürünler" className="seller-list">
        {!products.length && <p className="store-state">Size atanmış ürün bulunamadı.</p>}
        {products.map((product) => <article className="seller-card" key={`${product.id}-${product.version}`}>
          <header className="seller-card-heading"><h2>{product.name}</h2><span className="seller-status">{product.isActive ? 'Satışta' : 'Satış dışı'}</span></header>
          <form className="seller-product-form" onSubmit={(event) => void saveProduct(event, product)}>
            <label>Fiyat (₺)<input type="number" name="price" min="0" max="99999999.99" step="0.01" inputMode="decimal" defaultValue={product.price} required disabled={saving} /></label>
            <label>Stok (adet)<input type="number" name="stock" min="0" max="1000000000" step="1" inputMode="numeric" defaultValue={product.stock} required disabled={saving} /></label>
            <button type="submit" className="store-primary" disabled={saving}>Güncelle</button>
          </form>
        </article>)}
      </section>
    )}
  </main>
}
