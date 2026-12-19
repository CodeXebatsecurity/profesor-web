import { useEffect, useState } from 'react'
import { Storefront, type Category } from './Storefront'
import { formatPrice } from './formatPrice'
import { AdminPanel } from './AdminPanel'
import { SellerPanel } from './SellerPanel'
import { SellerApplication } from './SellerApplication'
import { validateDeliveryPhone, validateDeliveryAddress } from './deliveryValidation'
import './App.css'
import './Storefront.css'

export type Product = {
  id: number
  name: string
  description: string
  price: string
  imageUrl: string | null
  isActive: boolean
  stock?: number
  category?: Category | null
}

type CartItem = {
  id: number
  quantity: number
  product: Product
}

type Cart = {
  id: number
  isActive: boolean
  items: CartItem[]
}

type OrderItem = {
  id: number
  quantity: number
  price: number
  product: Product
}

type Order = {
  id: number
  totalPrice: number
  status: string
  createdAt: string
  items: OrderItem[]
}

type User = {
  id: number
  firstName: string
  lastName: string
  email: string
  role: string
  sellerPortalEnabled?: boolean
  createdAt: string
}

const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/+$/, '')

const productImage = (path: string) => {
  try {
    const url = new URL(path, new URL(API_URL + '/', window.location.origin))
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : ''
  } catch {
    return ''
  }
}

const formatOrderDate = (date: string) =>
  new Date(date).toLocaleString('tr-TR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })

const getOrderStatusLabel = (status: string) => {
  const labels: Record<string, string> = {
    pending: 'Beklemede',
    confirmed: 'Onaylandı',
    processing: 'Hazırlanıyor',
    shipped: 'Kargoya Verildi',
    shipping: 'Kargoya Verildi',
    delivered: 'Teslim Edildi',
    cancelled: 'İptal Edildi',
    canceled: 'İptal Edildi',
  }

  return labels[status.toLowerCase()] ?? status
}

function App() {
  const [catalogRevision, setCatalogRevision] = useState(0)
  const [showAdmin, setShowAdmin] = useState(false)
  const [showSeller, setShowSeller] = useState(false)
  const [showApplication, setShowApplication] = useState(false)
  const [products, setProducts] = useState<Product[]>([])
  const [categories, setCategories] = useState<Category[] | null>(null)
  const [bestsellers, setBestsellers] = useState<number[]>([])
  const [trending, setTrending] = useState<number[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [user, setUser] = useState<User | null>(null)
  const [showUserMenu, setShowUserMenu] = useState(false)

  const [showLogin, setShowLogin] = useState(false)
  const [register, setRegister] = useState(false)
  const [authNotice, setAuthNotice] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loginError, setLoginError] = useState('')
  const [loginLoading, setLoginLoading] = useState(false)

  const [cart, setCart] = useState<Cart | null>(null)
  const [showCart, setShowCart] = useState(false)
  const [cartLoading, setCartLoading] = useState(false)
  const [checkoutLoading, setCheckoutLoading] = useState(false)
  const [deliveryRequired, setDeliveryRequired] = useState(false)
  const [checkoutOptionsState, setCheckoutOptionsState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [checkoutOptionsRevision, setCheckoutOptionsRevision] = useState(0)
  const [reviewingCheckout, setReviewingCheckout] = useState(false)
  const [deliveryErrors, setDeliveryErrors] = useState({ phone: '', address: '' })
  const [cartError, setCartError] = useState('')

  const [orders, setOrders] = useState<Order[]>([])
  const [showOrders, setShowOrders] = useState(false)
  const [ordersLoading, setOrdersLoading] = useState(false)
  const [ordersError, setOrdersError] = useState('')

  const updateDeliveryError = (field: 'phone' | 'address', value: string) => {
    const message = field === 'phone' ? validateDeliveryPhone(value) : validateDeliveryAddress(value)
    setDeliveryErrors((errors) => ({ ...errors, [field]: message }))
  }

  useEffect(() => {
    const controller = new AbortController()
    setCheckoutOptionsState('loading')
    fetch(API_URL + '/v1/order/checkout-options', { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error('Teslimat seçenekleri alınamadı.')
        const result = await response.json()
        if (typeof result?.data?.deliveryRequired !== 'boolean') throw new Error('Teslimat seçenekleri geçersiz.')
        if (!controller.signal.aborted) {
          setDeliveryRequired(result.data.deliveryRequired)
          setCheckoutOptionsState('ready')
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setCheckoutOptionsState('error')
      })
    return () => controller.abort()
  }, [checkoutOptionsRevision])

  useEffect(() => {
    const controller = new AbortController()
    const readCatalog = async <T,>(path: string): Promise<T[]> => {
      const response = await fetch(API_URL + path, { signal: controller.signal })
      if (!response.ok) throw new Error('Katalog yüklenemedi.')
      const result = await response.json()
      if (!Array.isArray(result.data)) throw new Error('Geçersiz katalog yanıtı.')
      return result.data
    }

    const loadProducts = async () => {
      const pageSize = 100
      const catalog = new Map<number, Product>()
      for (let page = 1; ; page += 1) {
        const batch = await readCatalog<Product>(`/v1/products?page=${page}&limit=${pageSize}`)
        for (const product of batch) catalog.set(product.id, product)
        if (batch.length < pageSize) return [...catalog.values()]
      }
    }

    setError('')
    loadProducts()
      .then((data) => { if (!controller.signal.aborted) setProducts(data) })
      .catch(() => {
        if (!controller.signal.aborted) setError('Ürünler yüklenirken bir hata oluştu.')
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    readCatalog<Category>('/v1/categories')
      .then((data) => { if (!controller.signal.aborted) setCategories(data) })
      .catch(() => {
        // Product categories remain available if the category endpoint fails.
        if (!controller.signal.aborted) setCategories((current) => current ?? [])
      })
    const loadRanking = (path: string, setRanking: (ids: number[]) => void) => {
      readCatalog<number>(path)
        .then((ids) => { if (!controller.signal.aborted) setRanking(ids) })
        .catch(() => { if (!controller.signal.aborted) setRanking([]) })
    }
    loadRanking('/v1/products/bestsellers', setBestsellers)
    loadRanking('/v1/products/trending', setTrending)
    return () => controller.abort()
  }, [catalogRevision])

  const getToken = () =>
    localStorage.getItem('accessToken')

  const loadCurrentUser = async () => {
    const token = getToken()

    if (!token) {
      setUser(null)
      return null
    }

    try {
      const response = await fetch(
        `${API_URL}/v1/users/me`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      )

      const result = await response.json()

      if (!response.ok) {
        localStorage.removeItem('accessToken')
        setUser(null)
        return null
      }

      setUser(result.data)
      return result.data as User
    } catch {
      setUser(null)
      return null
    }
  }

  useEffect(() => {
    loadCurrentUser()
  }, [])

  const openLogin = () => {
    setLoginError('')
    setAuthNotice('')
    setRegister(false)
    setShowLogin(true)
    setShowUserMenu(false)
  }

  const handleLogin = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    setLoginLoading(true)
    setLoginError('')
    setAuthNotice('')

    try {
      const response = await fetch(
        `${API_URL}/v1/auth/${register ? 'register' : 'login'}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            email,
            password,
            ...(register && {
              firstName: String(fields.get('firstName')).trim(),
              lastName: String(fields.get('lastName')).trim(),
            }),
          }),
        },
      )

      const result = await response.json()

      if (!response.ok) {
        throw new Error(
          result?.message ||
            result?.error?.message ||
            (register ? 'Kayıt oluşturulamadı.' : 'Giriş yapılamadı.'),
        )
      }

      if (register) {
        setRegister(false)
        setPassword('')
        setAuthNotice('Hesabın oluşturuldu. Şimdi giriş yapabilirsin.')
        return
      }

      const token = result?.data?.access_token

      if (!token) {
        throw new Error(
          'Giriş anahtarı alınamadı.',
        )
      }

      localStorage.setItem(
        'accessToken',
        token,
      )

      setShowLogin(false)
      setEmail('')
      setPassword('')

      await loadCurrentUser()
    } catch (err) {
      setLoginError(
        err instanceof Error
          ? err.message
          : 'Giriş yapılamadı.',
      )
    } finally {
      setLoginLoading(false)
    }
  }

  const handleLogout = () => {
    localStorage.removeItem('accessToken')
    setUser(null)
    setCart(null)
    setOrders([])
    setShowCart(false)
    setShowOrders(false)
    setShowUserMenu(false)
    setShowAdmin(false)
    setShowSeller(false)
    setShowApplication(false)

    alert('Çıkış yapıldı.')
  }

  const loadCart = async (openPanel = true) => {
    const token = getToken()

    if (!token) {
      openLogin()
      return
    }

    if (openPanel) setShowCart(true)
    setCartLoading(true)
    setCartError('')

    try {
      const response = await fetch(
        `${API_URL}/v1/cart`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      )

      const result = await response.json()

      if (!response.ok) {
        throw new Error(
          result?.message ||
            result?.error?.message ||
            'Sepet alınamadı.',
        )
      }

      setCart(result.data ?? result)
    } catch (err) {
      setCartError(
        err instanceof Error
          ? err.message
          : 'Sepet alınamadı.',
      )
    } finally {
      setCartLoading(false)
    }
  }

  const handleAddToCart = async (
    productId: number,
  ) => {
    const token = getToken()

    if (!token) {
      openLogin()
      return
    }

    try {
      const response = await fetch(
        `${API_URL}/v1/cart/add/${productId}`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      )

      const result = await response.json()

      if (!response.ok) {
        if (response.status === 409) setCatalogRevision((revision) => revision + 1)
        throw new Error(
          result?.message ||
            result?.error?.message ||
            'Ürün sepete eklenemedi.',
        )
      }

      alert('Ürün sepete eklendi.')

      await loadCart(false)
    } catch (err) {
      alert(
        err instanceof Error
          ? err.message
          : 'Ürün sepete eklenemedi.',
      )
    }
  }

  const changeQuantity = async (
    productId: number,
    action: 'increase' | 'decrease',
  ) => {
    const token = getToken()

    if (!token) {
      openLogin()
      return
    }

    try {
      const response = await fetch(
        `${API_URL}/v1/cart/${action}/${productId}`,
        {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      )

      const result = await response.json()

      if (!response.ok) {
        if (response.status === 409) {
          await loadCart()
          setCatalogRevision((revision) => revision + 1)
        }
        throw new Error(
          result?.message ||
            result?.error?.message ||
            'Sepet güncellenemedi.',
        )
      }

      await loadCart()
    } catch (err) {
      setCartError(
        err instanceof Error
          ? err.message
          : 'Sepet güncellenemedi.',
      )
    }
  }

  const handleRemove = async (
    productId: number,
  ) => {
    const token = getToken()

    if (!token) {
      openLogin()
      return
    }

    try {
      const response = await fetch(
        `${API_URL}/v1/cart/remove/${productId}`,
        {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      )

      const result = await response.json()

      if (!response.ok) {
        throw new Error(
          result?.message ||
            result?.error?.message ||
            'Ürün sepetten çıkarılamadı.',
        )
      }

      await loadCart()
    } catch (err) {
      setCartError(
        err instanceof Error
          ? err.message
          : 'Ürün sepetten çıkarılamadı.',
      )
    }
  }

  const handleCheckout = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const delivery = deliveryRequired ? Object.fromEntries(
      [...new FormData(event.currentTarget)].map(([key, value]) => [key, String(value).trim()]),
    ) : undefined
    if (checkoutLoading || checkoutOptionsState !== 'ready' || !reviewingCheckout || !cartItems.length || hasUnavailableCartItem) return
    if (delivery) {
      const errors = {
        phone: validateDeliveryPhone(delivery.phone ?? ''),
        address: validateDeliveryAddress(delivery.address ?? ''),
      }
      setDeliveryErrors(errors)
      if (errors.phone || errors.address) return
    }
    const token = getToken()

    if (!token) {
      openLogin()
      return
    }

    setCheckoutLoading(true)
    setCartError('')
    try {
      const response = await fetch(
        `${API_URL}/v1/order`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            items: cartItems.map((item) => ({
              productId: item.product.id,
              quantity: item.quantity,
              unitPriceCents: Math.round(Number(item.product.price) * 100),
            })),
            delivery,
          }),
        },
      )

      const result = await response.json()

      if (!response.ok) {
        if (response.status === 409) {
          await loadCart(false)
          setReviewingCheckout(false)
          setCatalogRevision((revision) => revision + 1)
        }
        throw new Error(
          result?.message ||
            result?.error?.message ||
            'Sipariş oluşturulamadı.',
        )
      }

      const order = result?.data ?? result

      setCart(null)
      setReviewingCheckout(false)
      setShowCart(false)
      setCatalogRevision((revision) => revision + 1)

      alert(
        `Sipariş başarıyla oluşturuldu. Sipariş No: ${
          order?.id ?? '-'
        }`,
      )
    } catch (err) {
      setCartError(err instanceof Error ? err.message : 'Sipariş oluşturulamadı.')
    } finally {
      setCheckoutLoading(false)
    }
  }

  const loadOrders = async () => {
    const token = getToken()

    if (!token) {
      openLogin()
      return
    }

    setShowOrders(true)
    setOrdersLoading(true)
    setOrdersError('')

    try {
      const response = await fetch(
        `${API_URL}/v1/order`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      )

      const result = await response.json()

      if (!response.ok) {
        throw new Error(
          result?.message ||
            result?.error?.message ||
            'Siparişler alınamadı.',
        )
      }

      setOrders(result.data ?? result)
    } catch (err) {
      setOrdersError(
        err instanceof Error
          ? err.message
          : 'Siparişler alınamadı.',
      )
    } finally {
      setOrdersLoading(false)
    }
  }

  const cartItems = cart?.items ?? []
  const hasUnavailableCartItem = cartItems.some((item) => item.product.isActive === false || (item.product.stock !== undefined && item.quantity > item.product.stock))

  const cartTotal = cartItems.reduce(
    (total, item) =>
      total +
      Number(item.product.price) *
        item.quantity,
    0,
  )

  const cartItemCount = cartItems.reduce(
    (total, item) =>
      total + item.quantity,
    0,
  )

  const adminToken = showAdmin && user?.role === 'admin' ? getToken() : null
  const sellerToken = showSeller && user?.sellerPortalEnabled && user.role === 'seller' ? getToken() : null
  const applicationToken = showApplication && user?.sellerPortalEnabled && (user.role === 'customer' || user.role === 'seller') ? getToken() : null
  if (applicationToken) {
    return <div className="app"><SellerApplication apiUrl={API_URL} token={applicationToken} isSeller={user?.role === 'seller'}
      onClose={() => setShowApplication(false)}
      onOpenSeller={async () => {
        const currentUser = await loadCurrentUser()
        if (currentUser?.role !== 'seller' || !currentUser.sellerPortalEnabled) throw new Error('Satıcı erişimi henüz etkin değil. Durumu yenileyip tekrar deneyin.')
        setShowApplication(false)
        setShowSeller(true)
      }}
    /></div>
  }
  if (sellerToken) {
    return <div className="app"><SellerPanel apiUrl={API_URL} token={sellerToken}
      onClose={() => setShowSeller(false)}
      onCatalogChange={() => setCatalogRevision((revision) => revision + 1)}
    /></div>
  }
  if (adminToken) {
    return <div className="app"><AdminPanel
      apiUrl={API_URL}
      token={adminToken}
      deliveryEnabled={deliveryRequired}
      sellerPortalEnabled={Boolean(user?.sellerPortalEnabled)}
      products={products}
      categories={categories ?? []}
      onClose={() => setShowAdmin(false)}
      onCatalogChange={() => setCatalogRevision((revision) => revision + 1)}
    /></div>
  }

  return (
    <div className="app">
      <Storefront
        products={products}
        categories={categories ?? []}
        categoriesLoading={categories === null}
        bestsellers={bestsellers}
        trending={trending}
        loading={loading}
        error={error}
        imageUrl={productImage}
        accountName={user?.firstName}
        cartCount={cartItemCount}
        onAccount={() => user ? setShowUserMenu(!showUserMenu) : openLogin()}
        onCart={() => { setReviewingCheckout(false); void loadCart() }}
        onOrders={loadOrders}
        onAdd={handleAddToCart}
        accountMenu={user && showUserMenu && (
          <div className="user-menu">
            <strong>{user.firstName} {user.lastName}</strong>
            <span>{user.email}</span>
            {user.role === 'admin' && <button type="button" onClick={() => {
              setShowUserMenu(false)
              setShowAdmin(true)
            }}>Yönetim Paneli</button>}
            {user.sellerPortalEnabled && user.role === 'seller' && <button type="button" onClick={() => {
              setShowUserMenu(false)
              setShowSeller(true)
            }}>Satıcı Paneli</button>}
            {user.sellerPortalEnabled && (user.role === 'customer' || user.role === 'seller') && <button type="button" onClick={() => {
              setShowUserMenu(false)
              setShowApplication(true)
            }}>{user.role === 'seller' ? 'Satıcı Başvuru Durumu' : 'Satıcı Başvurusu'}</button>}
            <button type="button" className="logout-button" onClick={handleLogout}>Çıkış Yap</button>
          </div>
        )}
      />

      {showLogin && (
        <div
          className="login-overlay"
          onClick={() =>
            setShowLogin(false)
          }
        >
          <div
            className="login-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="auth-title"
            onClick={(event) =>
              event.stopPropagation()
            }
          >
            <button
              type="button"
              className="login-close"
              aria-label="Kapat"
              onClick={() =>
                setShowLogin(false)
              }
            >
              ×
            </button>

            <span className="login-label">
              PROFESOR
            </span>

            <h2 id="auth-title">{register ? 'Hesap Oluştur' : 'Giriş Yap'}</h2>

            {authNotice && <p className="login-description" role="status">{authNotice}</p>}

            <form onSubmit={handleLogin}>
              {register && (
                <>
                  <label htmlFor="firstName">Ad</label>
                  <input id="firstName" name="firstName" autoComplete="given-name" required />
                  <label htmlFor="lastName">Soyad</label>
                  <input id="lastName" name="lastName" autoComplete="family-name" required />
                </>
              )}
              <label htmlFor="email">
                E-posta
              </label>

              <input
                id="email"
                type="email"
                value={email}
                onChange={(event) =>
                  setEmail(event.target.value)
                }
                placeholder="ornek@email.com"
                required
              />

              <label htmlFor="password">
                Şifre
              </label>

              <input
                id="password"
                type="password"
                autoComplete={register ? 'new-password' : 'current-password'}
                minLength={register ? 8 : undefined}
                value={password}
                onChange={(event) =>
                  setPassword(event.target.value)
                }
                placeholder="Şifren"
                required
              />

              {loginError && (
                <p className="login-error">
                  {loginError}
                </p>
              )}

              <button
                type="submit"
                className="login-submit"
                disabled={loginLoading}
              >
                {loginLoading
                  ? 'Bekleyin…'
                  : register ? 'Hesap Oluştur' : 'Giriş Yap'}
              </button>
            </form>
            <button type="button" className="auth-switch" disabled={loginLoading} onClick={() => {
              setRegister(!register)
              setLoginError('')
              setAuthNotice('')
              setPassword('')
            }}>
              {register ? 'Zaten hesabım var' : 'Yeni hesap oluştur'}
            </button>
          </div>
        </div>
      )}

      {showCart && (
        <div
          className="cart-overlay"
          onClick={() =>
            setShowCart(false)
          }
        >
          <aside
            className="cart-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="cart-dialog-title"
            onClick={(event) =>
              event.stopPropagation()
            }
          >
            <div className="cart-header">
              <div>
                <span className="login-label">
                  PROFESOR
                </span>

                <h2 id="cart-dialog-title">{reviewingCheckout ? 'Sipariş özeti' : 'Sepetim'}</h2>
              </div>

              <button
                type="button"
                className="login-close"
              aria-label="Kapat"
                onClick={() =>
                  setShowCart(false)
                }
              >
                ×
              </button>
            </div>

            {cartLoading && (
              <p>Sepet yükleniyor...</p>
            )}

            {cartError && (
              <p className="login-error" role="alert">
                {cartError}
              </p>
            )}

            {!cartLoading &&
              !cartError &&
              cartItems.length === 0 && (
                <div className="empty-cart">
                  <h3>Sepetin boş</h3>

                  <p>
                    Beğendiğin ürünleri sepete
                    ekleyebilirsin.
                  </p>
                </div>
              )}

            {!cartLoading && reviewingCheckout && cartItems.length > 0 && (
              <section className="checkout-review" aria-label="Sipariş içeriği">
                <ul>
                  {cartItems.map((item) => (
                    <li key={item.id}>
                      <div><strong>{item.product.name}</strong><small>{item.quantity} adet · {formatPrice(item.product.price)}</small></div>
                      <strong>{formatPrice(Number(item.product.price) * item.quantity)}</strong>
                    </li>
                  ))}
                </ul>
                <div className="cart-summary"><span>Sipariş toplamı</span><strong>{formatPrice(cartTotal)}</strong></div>
                <p>Bu adımda ödeme alınmaz.</p>
                <form onSubmit={handleCheckout}>
                  {checkoutOptionsState === 'loading' && <p role="status">Teslimat seçenekleri yükleniyor…</p>}
                  {checkoutOptionsState === 'error' && (
                    <div className="checkout-options-error">
                      <p role="alert">Teslimat seçenekleri yüklenemedi.</p>
                      <button type="button" className="checkout-back" onClick={() => { setCheckoutOptionsState('loading'); setCheckoutOptionsRevision((revision) => revision + 1) }}>Tekrar dene</button>
                    </div>
                  )}
                  {checkoutOptionsState === 'ready' && deliveryRequired && (
                    <fieldset className="checkout-delivery">
                      <legend>Teslimat bilgileri</legend>
                      <label>Ad soyad<input name="recipient" autoComplete="shipping name" required maxLength={150} /></label>
                      <label>
                        Telefon
                        <input
                          name="phone" type="tel" autoComplete="shipping tel" required minLength={7} maxLength={30}
                          aria-invalid={Boolean(deliveryErrors.phone)} aria-describedby="delivery-phone-error"
                          aria-label="Telefon"
                          onChange={(event) => updateDeliveryError('phone', event.currentTarget.value)}
                          onBlur={(event) => updateDeliveryError('phone', event.currentTarget.value)}
                          onInvalid={(event) => updateDeliveryError('phone', event.currentTarget.value)}
                        />
                        <span id="delivery-phone-error" className="delivery-field-error" aria-live="polite">{deliveryErrors.phone}</span>
                      </label>
                      <div className="checkout-delivery-city">
                        <label>İl<input name="city" autoComplete="shipping address-level1" required maxLength={80} /></label>
                        <label>İlçe<input name="district" autoComplete="shipping address-level2" required maxLength={80} /></label>
                      </div>
                      <label>
                        Açık adres
                        <textarea
                          name="address" autoComplete="shipping street-address" required maxLength={500}
                          aria-invalid={Boolean(deliveryErrors.address)} aria-describedby="delivery-address-error"
                          aria-label="Açık adres"
                          onChange={(event) => updateDeliveryError('address', event.currentTarget.value)}
                          onBlur={(event) => updateDeliveryError('address', event.currentTarget.value)}
                          onInvalid={(event) => updateDeliveryError('address', event.currentTarget.value)}
                        />
                        <span id="delivery-address-error" className="delivery-field-error" aria-live="polite">{deliveryErrors.address}</span>
                      </label>
                    </fieldset>
                  )}
                  <button type="submit" className="checkout-button" disabled={checkoutLoading || checkoutOptionsState !== 'ready' || hasUnavailableCartItem}>
                    {checkoutLoading ? 'Sipariş oluşturuluyor…' : 'Siparişi Onayla'}
                  </button>
                </form>
                <button type="button" className="checkout-back" disabled={checkoutLoading} onClick={() => { setReviewingCheckout(false); setCartError('') }}>Sepete dön</button>
              </section>
            )}

            {!cartLoading && !reviewingCheckout &&
              cartItems.length > 0 && (
                <>
                  <div className="cart-items">
                    {cartItems.map((item) => (
                      <div
                        className="cart-item"
                        key={item.id}
                      >
                        <div className="cart-item-image">
                          {item.product.imageUrl ? (
                            <img
                              src={productImage(item.product.imageUrl)}
                              alt={item.product.name}
                            />
                          ) : (
                            <span>Yok</span>
                          )}
                        </div>

                        <div className="cart-item-info">
                          <h3>
                            {item.product.name}
                          </h3>
                          {item.product.isActive === false && <small className="cart-unavailable">Satışta değil</small>}
                          {item.product.stock !== undefined && item.quantity > item.product.stock && <small className="cart-unavailable">Yeterli stok yok ({item.product.stock} adet kaldı)</small>}

                          <strong>
                            {formatPrice(
                              item.product.price,
                            )}
                          </strong>

                          <div className="quantity-controls">
                            <button
                              type="button"
                              onClick={() =>
                                changeQuantity(
                                  item.product.id,
                                  'decrease',
                                )
                              }
                            >
                              −
                            </button>

                            <span>
                              {item.quantity}
                            </span>

                            <button
                              type="button"
                              disabled={item.product.isActive === false || (item.product.stock !== undefined && item.quantity >= item.product.stock)}
                              onClick={() =>
                                changeQuantity(
                                  item.product.id,
                                  'increase',
                                )
                              }
                            >
                              +
                            </button>
                          </div>

                          <button
                            type="button"
                            className="remove-cart-item"
                            onClick={() =>
                              handleRemove(
                                item.product.id,
                              )
                            }
                          >
                            Sepetten çıkar
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="cart-summary">
                    <span>Toplam</span>

                    <strong>
                      {formatPrice(cartTotal)}
                    </strong>
                  </div>

                  {hasUnavailableCartItem && <p className="cart-unavailable">Sipariş vermek için satışta olmayan ürünleri çıkarın veya adetlerini güncel stoka göre azaltın.</p>}
                  <button
                    type="button"
                    className="checkout-button"
                    onClick={() => {
                      setDeliveryErrors({ phone: '', address: '' })
                      setCheckoutOptionsState('loading')
                      setCheckoutOptionsRevision((revision) => revision + 1)
                      setReviewingCheckout(true)
                      setCartError('')
                    }}
                    disabled={hasUnavailableCartItem}
                  >
                    Siparişi İncele
                  </button>
                </>
              )}
          </aside>
        </div>
      )}

      {showOrders && (
        <div
          className="cart-overlay"
          onClick={() =>
            setShowOrders(false)
          }
        >
          <aside
            className="cart-panel orders-panel"
            onClick={(event) =>
              event.stopPropagation()
            }
          >
            <div className="cart-header">
              <div>
                <span className="login-label">
                  PROFESOR
                </span>

                <h2>Siparişlerim</h2>
              </div>

              <button
                type="button"
                className="login-close"
              aria-label="Kapat"
                onClick={() =>
                  setShowOrders(false)
                }
              >
                ×
              </button>
            </div>

            {ordersLoading && (
              <p>Siparişler yükleniyor...</p>
            )}

            {ordersError && (
              <p className="login-error">
                {ordersError}
              </p>
            )}

            {!ordersLoading &&
              !ordersError &&
              orders.length === 0 && (
                <div className="empty-cart">
                  <h3>Henüz siparişin yok</h3>

                  <p>
                    Verdiğin siparişler burada
                    görünecek.
                  </p>
                </div>
              )}

            {!ordersLoading &&
              !ordersError &&
              orders.length > 0 && (
                <div className="orders-list">
                  {orders.map((order) => (
                    <div
                      className="order-card"
                      key={order.id}
                    >
                      <div className="order-card-header">
                        <div>
                          <span className="order-number">
                            Sipariş #{order.id}
                          </span>

                          <small>
                            {formatOrderDate(
                              order.createdAt,
                            )}
                          </small>
                        </div>

                        <span className="order-status">
                          {getOrderStatusLabel(
                            order.status,
                          )}
                        </span>
                      </div>

                      <div className="order-items">
                        {order.items.map(
                          (item) => (
                            <div
                              className="order-item"
                              key={item.id}
                            >
                              <div>
                                <strong>
                                  {item.product.name}
                                </strong>

                                <small>
                                  {item.quantity} adet ×{' '}
                                  {formatPrice(
                                    item.price,
                                  )}
                                </small>
                              </div>

                              <strong>
                                {formatPrice(
                                  Number(item.price) *
                                    item.quantity,
                                )}
                              </strong>
                            </div>
                          ),
                        )}
                      </div>

                      <div className="order-total">
                        <span>
                          Sipariş toplamı
                        </span>

                        <strong>
                          {formatPrice(
                            order.totalPrice,
                          )}
                        </strong>
                      </div>
                    </div>
                  ))}
                </div>
              )}
          </aside>
        </div>
      )}
    </div>
  )
}

export default App
