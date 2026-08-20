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
          <button>Giriş Yap</button>
          <button className="cart-button">Sepet</button>
        </div>
      </header>

      <main>
        <section className="hero-section">
          <div className="hero-content">
            <span className="hero-badge">PROFESOR STORE</span>

            <h1>
              Aradığın ürünler,
              <br />
              <span>tek yerde.</span>
            </h1>

            <p>
              Kaliteli ürünleri keşfet, kategorilere göz at ve
              alışverişini kolayca tamamla.
            </p>

            <div className="hero-actions">
              <button className="primary-button">
                Ürünleri Keşfet
              </button>

              <button className="secondary-button">
                Kategorilere Bak
              </button>
            </div>
          </div>
        </section>

        <section id="products" className="section">
          <div className="section-heading">
            <span>Ürünler</span>
            <h2>Öne çıkan ürünler</h2>
          </div>

          {loading && <p>Ürünler yükleniyor...</p>}

          {error && <p>{error}</p>}

          {!loading && !error && (
            <div className="product-grid">
              {products.map((product) => (
                <div className="product-card" key={product.id}>
                  <div className="product-image">
                    {product.imageUrl ? (
                      <img
                        src={`${API_URL}${product.imageUrl}`}
                        alt={product.name}
                      />
                    ) : (
                      <span>Ürün görseli yok</span>
                    )}
                  </div>

                  <h3>{product.name}</h3>

                  <p>{product.description}</p>

                  <strong>{product.price} ₺</strong>

                  {product.category && (
                    <small>{product.category.name}</small>
                  )}

                  <button>Sepete Ekle</button>
                </div>
              ))}
            </div>
          )}
        </section>

        <section id="categories" className="section">
          <div className="section-heading">
            <span>Kategoriler</span>
            <h2>Ne arıyorsun?</h2>
          </div>

          <div className="category-grid">
            <div className="category-card">
              <h3>Elektronik</h3>
              <p>Teknoloji ürünlerini keşfet.</p>
            </div>

            <div className="category-card">
              <h3>Aksesuar</h3>
              <p>Günlük kullanım için ürünler.</p>
            </div>

            <div className="category-card">
              <h3>Yeni Ürünler</h3>
              <p>En yeni ürünlere göz at.</p>
            </div>
          </div>
        </section>
      </main>

      <footer id="about">
        <strong>PROFESOR</strong>
        <p>Modern alışveriş deneyimi.</p>
      </footer>
    </div>
  )
}

export default App
