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

const API_URL = 'http://localhost:3000'

function App() {
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [showLogin, setShowLogin] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loginError, setLoginError] = useState('')
  const [loginLoading, setLoginLoading] = useState(false)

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

  const handleAddToCart = async (
    productId: number,
  ) => {
    const token =
      localStorage.getItem('accessToken')

    if (!token) {
      setLoginError(
        'Sepete eklemek için önce giriş yapmalısın.',
      )
      setShowLogin(true)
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
    } catch (err) {
      if (err instanceof Error) {
        alert(err.message)
      } else {
        alert('Ürün sepete eklenemedi.')
      }
    }
  }

  return (
    <div className="app">
      <header className="navbar">
        <div className="logo">PROFESOR</div>

        <nav>
          <a href="#products">Ürünler</a>
          <a href="#categories">Kategoriler</a>
          <a href="#about">Hakkımızda</a>
        </nav>

        <div className="nav-actions">
          <button
            onClick={() => {
              setLoginError('')
              setShowLogin(true)
            }}
          >
            Giriş Yap
          </button>

          <button className="cart-button">
            Sepet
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
                    {product.price} ₺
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
    </div>
  )
}

export default App
