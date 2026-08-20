import { useEffect, useState } from 'react'
import './App.css'

type Product = {
  id: number
  name: string
  description: string
  price: string
  imageUrl: string | null
  isActive: boolean
  category?: {
    id: number
    name: string
    isActive: boolean
  }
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

const API_URL = 'http://localhost:3000'

const formatPrice = (price: number | string) => {
  return `${Number(price).toLocaleString('tr-TR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} ₺`
}

const formatOrderDate = (date: string) => {
  return new Date(date).toLocaleString('tr-TR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

const getOrderStatusLabel = (status: string) => {
  const statuses: Record<string, string> = {
    pending: 'Beklemede',
    confirmed: 'Onaylandı',
    processing: 'Hazırlanıyor',
    shipped: 'Kargoya Verildi',
    delivered: 'Teslim Edildi',
    cancelled: 'İptal Edildi',
    canceled: 'İptal Edildi',
  }

  return statuses[status.toLowerCase()] ?? status
}

const getOrderStatusClass = (status: string) => {
  return `order-status status-${status
    .toLowerCase()
    .replace(/\s+/g, '-')}`
}

function App() {
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [showLogin, setShowLogin] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loginError, setLoginError] = useState('')
  const [loginLoading, setLoginLoading] = useState(false)

  const [showCart, setShowCart] = useState(false)
  const [cart, setCart] = useState<Cart | null>(null)
  const [cartLoading, setCartLoading] = useState(false)
  const [cartError, setCartError] = useState('')

  const [showOrders, setShowOrders] = useState(false)
  const [orders, setOrders] = useState<Order[]>([])
  const [ordersLoading, setOrdersLoading] = useState(false)
  const [ordersError, setOrdersError] = useState('')

  useEffect(() => {
    fetch(`${API_URL}/v1/products`)
      .then((response) => {
        if (!response.ok) {
          throw new Error('Ürünler alınamadı')
        }

        return response.json()
      })
      .then((result) => {
        setProducts(result.data)
      })
      .catch(() => {
        setError('Ürünler yüklenirken bir hata oluştu.')
      })
      .finally(() => {
        setLoading(false)
      })
  }, [])

  const getToken = () => {
    return localStorage.getItem('accessToken')
  }

  const openLogin = () => {
    setLoginError('')
    setShowLogin(true)
  }

  const handleLogin = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault()

    setLoginError('')
    setLoginLoading(true)

    try {
      const response = await fetch(
        `${API_URL}/v1/auth/login`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            email,
            password,
          }),
        },
      )

      const result = await response.json()

      if (!response.ok) {
        throw new Error(
          result?.message ||
            result?.error?.message ||
            'Giriş yapılamadı.',
        )
      }

      const token =
        result?.data?.access_token ||
        result?.data?.accessToken ||
        result?.access_token ||
        result?.accessToken

      if (!token) {
        throw new Error(
          'Sunucudan giriş anahtarı alınamadı.',
        )
      }

      localStorage.setItem('accessToken', token)

      setShowLogin(false)
      setEmail('')
      setPassword('')
      setLoginError('')

      alert('Giriş başarılı.')
    } catch (err) {
      if (err instanceof Error) {
        setLoginError(err.message)
      } else {
        setLoginError(
          'Giriş sırasında bir hata oluştu.',
        )
      }
    } finally {
      setLoginLoading(false)
    }
  }

  const loadCart = async () => {
    const token = getToken()

    if (!token) {
      openLogin()
      return
    }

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
      setShowCart(true)
    } catch (err) {
      if (err instanceof Error) {
        setCartError(err.message)
      } else {
        setCartError('Sepet alınamadı.')
      }
    } finally {
      setCartLoading(false)
    }
  }

  const handleCartClick = () => {
    loadCart()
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
        throw new Error(
          result?.message ||
            result?.error?.message ||
            'Ürün sepete eklenemedi.',
        )
      }

      alert('Ürün sepete eklendi.')

      if (showCart) {
        await loadCart()
      }
    } catch (err) {
      if (err instanceof Error) {
        alert(err.message)
      } else {
        alert('Ürün sepete eklenemedi.')
      }
    }
  }

  const handleIncrease = async (
    productId: number,
  ) => {
    const token = getToken()

    if (!token) {
      openLogin()
      return
    }

    try {
      const response = await fetch(
        `${API_URL}/v1/cart/increase/${productId}`,
        {
          method: 'PATCH',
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
            'Adet artırılamadı.',
        )
      }

      await loadCart()
    } catch (err) {
      if (err instanceof Error) {
        setCartError(err.message)
      } else {
        setCartError('Adet artırılamadı.')
      }
    }
  }

  const handleDecrease = async (
    productId: number,
  ) => {
    const token = getToken()

    if (!token) {
      openLogin()
      return
    }

    try {
      const response = await fetch(
        `${API_URL}/v1/cart/decrease/${productId}`,
        {
          method: 'PATCH',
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
            'Adet azaltılamadı.',
        )
      }

      await loadCart()
    } catch (err) {
      if (err instanceof Error) {
        setCartError(err.message)
      } else {
        setCartError('Adet azaltılamadı.')
      }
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
      if (err instanceof Error) {
        setCartError(err.message)
      } else {
        setCartError(
          'Ürün sepetten çıkarılamadı.',
        )
      }
    }
  }

  const handleCheckout = async () => {
    const token = getToken()

    if (!token) {
      openLogin()
      return
    }

    try {
      const response = await fetch(
        `${API_URL}/v1/order`,
        {
          method: 'POST',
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
            'Sipariş oluşturulamadı.',
        )
      }

      const order = result?.data ?? result

      setCart(null)
      setShowCart(false)

      alert(
        `Sipariş başarıyla oluşturuldu. Sipariş No: ${
          order?.id ?? '-'
        }`,
      )
    } catch (err) {
      if (err instanceof Error) {
        alert(err.message)
      } else {
        alert('Sipariş oluşturulamadı.')
      }
    }
  }

  const loadOrders = async () => {
    const token = getToken()

    if (!token) {
      openLogin()
      return
    }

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

      setOrders(result?.data ?? result)
      setShowOrders(true)
    } catch (err) {
      if (err instanceof Error) {
        setOrdersError(err.message)
      } else {
        setOrdersError(
          'Siparişler alınamadı.',
        )
      }
    } finally {
      setOrdersLoading(false)
    }
  }

  const cartItems = cart?.items ?? []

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

  return (
    <div className="app">
      <header className="navbar">
        <div className="logo">PROFESOR</div>

        <nav>
          <a href="#products">Ürünler</a>

          <a href="#categories">
            Kategoriler
          </a>

          <a
            href="#orders"
            onClick={(event) => {
              event.preventDefault()
              loadOrders()
            }}
          >
            Siparişlerim
          </a>

          <a href="#about">Hakkımızda</a>
        </nav>

        <div className="nav-actions">
          <button onClick={openLogin}>
            Giriş Yap
          </button>

          <button
            className="cart-button"
            onClick={handleCartClick}
          >
            Sepet
            {cartItemCount > 0
              ? ` (${cartItemCount})`
              : ''}
          </button>
        </div>
      </header>

      <main>
        <section className="hero-section">
          <div className="hero-content">
            <span className="hero-badge">
              PROFESOR STORE
            </span>

            <h1>
              Aradığın ürünler,
              <br />
              <span>tek yerde.</span>
            </h1>

            <p>
              Kaliteli ürünleri keşfet, kategorilere
              göz at ve alışverişini kolayca tamamla.
            </p>

            <div className="hero-actions">
              <button
                className="primary-button"
                onClick={() => {
                  document
                    .getElementById('products')
                    ?.scrollIntoView({
                      behavior: 'smooth',
                    })
                }}
              >
                Ürünleri Keşfet
              </button>

              <button
                className="secondary-button"
                onClick={() => {
                  document
                    .getElementById('categories')
                    ?.scrollIntoView({
                      behavior: 'smooth',
                    })
                }}
              >
                Kategorilere Bak
              </button>
            </div>
          </div>
        </section>

        <section
          id="products"
          className="section"
        >
          <div className="section-heading">
            <span>Ürünler</span>
            <h2>Öne çıkan ürünler</h2>
          </div>

          {loading && (
            <p>Ürünler yükleniyor...</p>
          )}

          {error && <p>{error}</p>}

          {!loading && !error && (
            <div className="product-grid">
              {products.map((product) => (
                <div
                  className="product-card"
                  key={product.id}
                >
                  <div className="product-image">
                    {product.imageUrl ? (
                      <img
                        src={`${API_URL}${product.imageUrl}`}
                        alt={product.name}
                      />
                    ) : (
                      <span>
                        Ürün görseli yok
                      </span>
                    )}
                  </div>

                  <h3>{product.name}</h3>

                  <p>{product.description}</p>

                  <strong>
                    {formatPrice(product.price)}
                  </strong>

                  {product.category && (
                    <small>
                      {product.category.name}
                    </small>
                  )}

                  <button
                    onClick={() =>
                      handleAddToCart(product.id)
                    }
                  >
                    Sepete Ekle
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        <section
          id="categories"
          className="section"
        >
          <div className="section-heading">
            <span>Kategoriler</span>
            <h2>Ne arıyorsun?</h2>
          </div>

          <div className="category-grid">
            <div className="category-card">
              <h3>Elektronik</h3>
              <p>
                Teknoloji ürünlerini keşfet.
              </p>
            </div>

            <div className="category-card">
              <h3>Aksesuar</h3>
              <p>
                Günlük kullanım için ürünler.
              </p>
            </div>

            <div className="category-card">
              <h3>Yeni Ürünler</h3>
              <p>
                En yeni ürünlere göz at.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer id="about">
        <strong>PROFESOR</strong>
        <p>Modern alışveriş deneyimi.</p>
      </footer>

      {showLogin && (
        <div
          className="login-overlay"
          onClick={() =>
            setShowLogin(false)
          }
        >
          <div
            className="login-modal"
            onClick={(event) =>
              event.stopPropagation()
            }
          >
            <button
              type="button"
              className="login-close"
              onClick={() =>
                setShowLogin(false)
              }
            >
              ×
            </button>

            <span className="login-label">
              PROFESOR
            </span>

            <h2>Giriş Yap</h2>

            <p className="login-description">
              Hesabına giriş yaparak alışverişine
              devam et.
            </p>

            <form onSubmit={handleLogin}>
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
                  ? 'Giriş yapılıyor...'
                  : 'Giriş Yap'}
              </button>
            </form>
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
            onClick={(event) =>
              event.stopPropagation()
            }
          >
            <div className="cart-header">
              <div>
                <span className="login-label">
                  PROFESOR
                </span>

                <h2>Sepetim</h2>
              </div>

              <button
                type="button"
                className="login-close"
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
              <p className="login-error">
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

            {!cartLoading &&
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
                              src={`${API_URL}${item.product.imageUrl}`}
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

                          <strong>
                            {formatPrice(
                              item.product.price,
                            )}
                          </strong>

                          <div className="quantity-controls">
                            <button
                              type="button"
                              onClick={() =>
                                handleDecrease(
                                  item.product.id,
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
                              onClick={() =>
                                handleIncrease(
                                  item.product.id,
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

                  <button
                    type="button"
                    className="checkout-button"
                    onClick={handleCheckout}
                  >
                    Siparişe Geç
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

                        <span
                          className={getOrderStatusClass(
                            order.status,
                          )}
                        >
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
                        <span>Sipariş toplamı</span>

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
