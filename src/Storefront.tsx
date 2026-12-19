import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import type { Product } from './App'
import { formatPrice } from './formatPrice'
import { normalizeCatalogSearch } from './catalogSearch'

export type Category = { id: number; name: string; isActive: boolean }

type StorefrontProps = {
  products: Product[]
  categories: Category[]
  categoriesLoading: boolean
  bestsellers: number[]
  trending: number[]
  loading: boolean
  error: string
  imageUrl: (path: string) => string
  accountName?: string
  accountMenu: ReactNode
  cartCount: number
  onAccount: () => void
  onCart: () => void
  onOrders: () => void
  onAdd: (id: number) => void
}

const icons = {
  search: 'M21 21l-4.3-4.3M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z',
  user: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m12-14a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  heart: 'M20.8 4.6a5.5 5.5 0 0 0-7.8 0l-1 1-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8Z',
  bag: 'M5 7h14l2 14H3L5 7Zm4 2V5a3 3 0 0 1 6 0v4',
  arrow: 'M3 12h17m-7-7 7 7-7 7',
  back: 'M21 12H4m7 7-7-7 7-7',
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  crown: 'M3 5l5 5 4-7 4 7 5-5-2 13H5L3 5Zm3 16h12',
  box: 'M12 3 3 7.5v9l9 4.5 9-4.5v-9L12 3Zm0 18v-9M3 7.5l9 4.5 9-4.5',
  bolt: 'M13 2 4 14h7l-1 8 10-12h-7l1-8Z',
  screen: 'M3 4h18v13H3zM8 21h8m-4-4v4',
  style: 'M8 3 3 6l2 5 3-1v11h8V10l3 1 2-5-5-3a4 4 0 0 1-8 0Z',
  home: 'm3 11 9-8 9 8m-16-2v12h14V9m-10 12v-7h6v7',
  spark: 'M12 2v20M2 12h20M5 5l14 14M5 19 19 5',
}

function Icon({ name }: { name: keyof typeof icons }) {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
      <path d={icons[name]} />
    </svg>
  )
}

const storageKey = 'profesor-favorites'
const categoryIcon = (name: string): keyof typeof icons => {
  const text = normalizeCatalogSearch(name)
  if (/elektronik|bilgisayar|telefon/.test(text)) return 'screen'
  if (/moda|giyim|aksesuar/.test(text)) return 'style'
  if (/ev|yasam|mobilya/.test(text)) return 'home'
  if (/spor|oyun/.test(text)) return 'bolt'
  if (/bakim|kozmetik/.test(text)) return 'spark'
  return 'box'
}

const readFavorites = (): number[] => {
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey) ?? '[]')
    return Array.isArray(stored) ? stored.filter((id) => Number.isSafeInteger(id)) : []
  } catch {
    return []
  }
}

function ProductImage({ product, imageUrl, eager = false }: Pick<StorefrontProps, 'imageUrl'> & { product: Product; eager?: boolean }) {
  const [failed, setFailed] = useState(false)
  return product.imageUrl && !failed
    ? <img loading={eager ? 'eager' : 'lazy'} src={imageUrl(product.imageUrl)} alt={product.name} onError={() => setFailed(true)} />
    : <div className="product-placeholder"><Icon name="box" /><span>Görsel yok</span></div>
}

type ProductCardProps = Pick<StorefrontProps, 'imageUrl' | 'onAdd'> & {
  product: Product
  favorite: boolean
  onFavorite: (id: number) => void
}

function ProductCard({ product, imageUrl, favorite, onFavorite, onAdd }: ProductCardProps) {
  return (
    <article className="store-product">
      <div className="store-product-image">
        <ProductImage key={product.imageUrl} product={product} imageUrl={imageUrl} />
        <button type="button" className="favorite-toggle" aria-pressed={favorite} aria-label={product.name + ' favori'} onClick={() => onFavorite(product.id)}><Icon name="heart" /></button>
      </div>
      <div className="store-product-body">
        {product.category && <span>{product.category.name}</span>}
        <h3><a className="store-product-link" href={'#urun-' + product.id}>{product.name}</a></h3>
        <p>{product.description}</p>
        {product.stock === 0 && <small className="store-stock-out">Stokta yok</small>}
        <div className="store-product-bottom"><strong>{formatPrice(product.price)}</strong><button type="button" disabled={product.stock === 0} aria-label={product.name + ' sepete ekle'} onClick={() => onAdd(product.id)}><Icon name="bag" /></button></div>
      </div>
    </article>
  )
}

export function Storefront(props: StorefrontProps) {
  const { products, categories, categoriesLoading, bestsellers, trending, loading, error, imageUrl, accountName, accountMenu, cartCount, onAccount, onCart, onOrders, onAdd } = props
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('')
  const [sort, setSort] = useState('catalog')
  const [minPrice, setMinPrice] = useState('')
  const [maxPrice, setMaxPrice] = useState('')
  const [priceRange, setPriceRange] = useState<{ min?: number; max?: number }>({})
  const [priceError, setPriceError] = useState('')
  const [onlyFavorites, setOnlyFavorites] = useState(false)
  const [favorites, setFavorites] = useState(readFavorites)
  const [visibleCount, setVisibleCount] = useState(12)
  const [hash, setHash] = useState(() => window.location.hash)
  const detailRef = useRef<HTMLElement>(null)
  const categoryRef = useRef<HTMLElement>(null)
  const detailMatch = /^#urun-([1-9][0-9]*)$/.exec(hash)
  const detailId = detailMatch ? Number(detailMatch[1]) : null
  const categoryMatch = /^#kategori-([1-9][0-9]*)$/.exec(hash)
  const categoryId = categoryMatch ? Number(categoryMatch[1]) : null

  useEffect(() => {
    const updateHash = () => setHash(window.location.hash)
    window.addEventListener('hashchange', updateHash)
    return () => window.removeEventListener('hashchange', updateHash)
  }, [])

  useEffect(() => {
    if (detailId !== null) {
      detailRef.current?.focus({ preventScroll: true })
      window.scrollTo(0, 0)
    } else if (categoryId !== null) {
      categoryRef.current?.focus({ preventScroll: true })
      window.scrollTo(0, 0)
    } else if (hash === '#products') {
      document.getElementById('products')?.scrollIntoView({ block: 'start' })
    } else if (hash === '#categories' || hash === '#vitrin' || hash === '#cok-satanlar' || hash === '#trend-urunler') {
      document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'start' })
    }
  }, [categoryId, detailId, hash])

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(favorites))
    } catch {
      // Keep favorites available for this session.
    }
  }, [favorites])

  const categoryList = new Map<number, Category>()
  for (const product of products) {
    if (product.category) categoryList.set(product.category.id, product.category)
  }
  for (const item of categories) categoryList.set(item.id, item)
  const activeCategories = [...categoryList.values()].filter((item) => item.isActive !== false)
    .sort((a, b) => a.name.localeCompare(b.name, 'tr'))
  const categoryPage = activeCategories.find((item) => item.id === categoryId)
  const currentCategory = categoryMatch?.[1] ?? category
  const isFavoritesView = categoryId === null && onlyFavorites
  const searchTerm = normalizeCatalogSearch(query)
  const activeProducts = products.filter((product) => product.isActive !== false && product.category?.isActive !== false)
  const activeById = new Map(activeProducts.map((product) => [product.id, product]))
  const selectedProduct = detailId === null ? undefined : activeById.get(detailId)
  const rankedSections = [
    { id: 'cok-satanlar', title: 'Çok Satanlar', period: '', productIds: bestsellers },
    { id: 'trend-urunler', title: 'Trend Ürünler', period: 'Son 30 gün', productIds: trending },
  ].map((section) => ({
    ...section,
    products: section.productIds.map((id) => activeById.get(id)).filter((product) => product !== undefined),
  })).filter((section) => section.products.length > 0)
  const filtered = activeProducts.filter((product) => (!currentCategory || String(product.category?.id) === currentCategory)
    && (!isFavoritesView || favorites.includes(product.id))
    && (priceRange.min === undefined || Number(product.price) >= priceRange.min)
    && (priceRange.max === undefined || Number(product.price) <= priceRange.max)
    && normalizeCatalogSearch([product.name, product.description, product.category?.name].filter(Boolean).join(' ')).includes(searchTerm))

  if (sort === 'price-low') filtered.sort((a, b) => Number(a.price) - Number(b.price))
  if (sort === 'price-high') filtered.sort((a, b) => Number(b.price) - Number(a.price))
  if (sort === 'name') filtered.sort((a, b) => a.name.localeCompare(b.name, 'tr'))

  const toggleFavorite = (id: number) => setFavorites((current) => current.includes(id)
    ? current.filter((favoriteId) => favoriteId !== id)
    : [...current, id])

  const goToCatalog = () => {
    if (detailId !== null || categoryId !== null) window.location.hash = 'products'
    else document.getElementById('products')?.scrollIntoView({ block: 'start' })
  }
  const clearPrice = () => {
    setMinPrice('')
    setMaxPrice('')
    setPriceRange({})
    setPriceError('')
    setVisibleCount(12)
  }

  const applyPrice = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const min = minPrice === '' ? undefined : Number(minPrice)
    const max = maxPrice === '' ? undefined : Number(maxPrice)
    if (min !== undefined && max !== undefined && min > max) {
      setPriceError('En düşük fiyat, en yüksek fiyattan büyük olamaz.')
      return
    }
    setPriceError('')
    setPriceRange({ min, max })
    setVisibleCount(12)
  }

  const showCatalog = (nextFavorites = false) => {
    setCategory('')
    setOnlyFavorites(nextFavorites)
    setQuery('')
    clearPrice()
    goToCatalog()
  }

  const hasPriceFilter = priceRange.min !== undefined || priceRange.max !== undefined
  const catalog = (
    <section className="store-section catalog" id="products" aria-labelledby="catalog-title">
      <div className="store-section-heading">
        <div>{categoryPage
          ? <h1 id="catalog-title">{categoryPage.name}</h1>
          : <h2 id="catalog-title">{isFavoritesView ? 'Favorilerim' : 'Ürünleri keşfet'}</h2>}
        {!loading && !error && <p role="status">{filtered.length} ürün</p>}</div>
        <select aria-label="Ürünleri sırala" value={sort} onChange={(event) => { setSort(event.target.value); setVisibleCount(12) }}>
          <option value="catalog">Varsayılan sıralama</option><option value="price-low">En düşük fiyat</option><option value="price-high">En yüksek fiyat</option><option value="name">Ürün adı</option>
        </select>
      </div>
      {!loading && !error && (
        <form className="catalog-price" onSubmit={applyPrice}>
          <fieldset aria-describedby={priceError ? 'catalog-price-error' : undefined}>
            <legend>Fiyat aralığı</legend>
            <label>En düşük (₺)<input name="minPrice" type="number" min="0" step="0.01" inputMode="decimal" value={minPrice} onChange={(event) => { setMinPrice(event.target.value); setPriceError('') }} /></label>
            <label>En yüksek (₺)<input name="maxPrice" type="number" min="0" step="0.01" inputMode="decimal" value={maxPrice} onChange={(event) => { setMaxPrice(event.target.value); setPriceError('') }} /></label>
            <button type="submit">Uygula</button>
            {(minPrice !== '' || maxPrice !== '' || hasPriceFilter) && <button type="button" onClick={clearPrice}>Temizle</button>}
          </fieldset>
          {priceError && <p id="catalog-price-error" role="alert">{priceError}</p>}
        </form>
      )}
      {loading && <p className="store-state" role="status">Ürünler yükleniyor…</p>}
      {error && <p className="store-state" role="alert">{error} <button type="button" onClick={() => window.location.reload()}>Tekrar dene</button></p>}
      {!loading && !error && filtered.length === 0 && <p className="store-state">{isFavoritesView ? 'Gösterilecek favori ürün yok.' : categoryPage && !searchTerm && !hasPriceFilter ? 'Bu kategoride henüz ürün yok.' : 'Aramana uygun ürün bulunamadı.'} {(query || currentCategory || isFavoritesView || hasPriceFilter) && <button type="button" onClick={() => showCatalog()}>Tüm ürünleri göster</button>}</p>}
      {!loading && !error && (
        <div className="store-products">
          {filtered.slice(0, visibleCount).map((product) => (
            <ProductCard key={product.id} product={product} imageUrl={imageUrl} favorite={favorites.includes(product.id)} onFavorite={toggleFavorite} onAdd={onAdd} />
          ))}
        </div>
      )}
      {filtered.length > visibleCount && <button type="button" className="store-more" onClick={() => setVisibleCount(visibleCount + 12)}>Daha fazla ürün göster</button>}
    </section>
  )

  return (
    <>
      <header className="store-header" id="top">
        <div className="store-shell header-main">
          <a className="store-brand" href="#top" aria-label="Profesör.com ana sayfa"><span className="brand-crown"><Icon name="crown" /></span><span>profesör<span>.com</span></span></a>
          <form className="store-search" role="search" onSubmit={(event) => { event.preventDefault(); if (categoryId === null) goToCatalog() }}>
            <select aria-label="Arama kategorisi" value={currentCategory} onChange={(event) => {
              const id = event.target.value
              setCategory(id)
              setVisibleCount(12)
              if (categoryId !== null) window.location.hash = id ? 'kategori-' + id : 'products'
            }}>
              <option value="">Tüm kategoriler</option>
              {activeCategories.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}
            </select>
            <input type="search" aria-label="Ürün ara" placeholder="Ne arıyorsun?" value={query} onChange={(event) => { setQuery(event.target.value); setVisibleCount(12) }} />
            <button type="submit" aria-label="Ara"><Icon name="search" /></button>
          </form>
          <div className="store-actions">
            <div className="account-anchor">
              <button type="button" aria-expanded={accountName ? Boolean(accountMenu) : undefined} onClick={onAccount}><Icon name="user" /><span>{accountName || 'Hesabım'}</span></button>
              {accountMenu}
            </div>
            <button type="button" aria-pressed={isFavoritesView} onClick={() => showCatalog(!isFavoritesView)}><Icon name="heart" /><span>Favoriler</span></button>
            <button type="button" onClick={onCart}><Icon name="bag" /><span>Sepet{cartCount > 0 && <b>{cartCount}</b>}</span></button>
          </div>
        </div>
        <nav aria-label="Mağaza" className="store-shell store-nav">
          <a className="nav-categories" href="#categories"><Icon name="grid" /> Kategoriler</a>
          <button type="button" onClick={() => showCatalog()}>Tüm Ürünler</button>
          {rankedSections.map((section) => <a key={section.id} href={'#' + section.id}>{section.title}</a>)}
          <a href="#vitrin">Vitrin</a>
          <button type="button" className="orders-link" onClick={onOrders}>Siparişlerim</button>
        </nav>
      </header>

      {detailId !== null ? (
        <main className="store-shell product-detail" ref={detailRef} tabIndex={-1} aria-label="Ürün detayı">
          <a className="detail-back" href="#products"><Icon name="back" /> Ürünlere dön</a>
          {loading ? (
            <p className="store-state" role="status">Ürün yükleniyor…</p>
          ) : error ? (
            <p className="store-state" role="alert">{error} <button type="button" onClick={() => window.location.reload()}>Tekrar dene</button></p>
          ) : selectedProduct ? (
            <article className="detail-layout" aria-labelledby="product-title">
              <div className="store-product-image detail-image">
                <ProductImage key={selectedProduct.id + ':' + selectedProduct.imageUrl} product={selectedProduct} imageUrl={imageUrl} eager />
              </div>
              <div className="detail-copy">
                {selectedProduct.category && <a className="detail-category" href={'#kategori-' + selectedProduct.category.id} onClick={() => { setQuery(''); setVisibleCount(12) }}>{selectedProduct.category.name}</a>}
                <h1 id="product-title">{selectedProduct.name}</h1>
                <strong className="detail-price">{formatPrice(selectedProduct.price)}</strong>
                <div className="detail-actions">
                  <button type="button" className="store-primary" disabled={selectedProduct.stock === 0} onClick={() => onAdd(selectedProduct.id)}><Icon name="bag" /> {selectedProduct.stock === 0 ? 'Stokta yok' : 'Sepete Ekle'}</button>
                  <button type="button" className="detail-favorite" aria-pressed={favorites.includes(selectedProduct.id)} onClick={() => toggleFavorite(selectedProduct.id)}>
                    <Icon name="heart" /> {favorites.includes(selectedProduct.id) ? 'Favorilerde' : 'Favoriye Ekle'}
                  </button>
                </div>
                <section className="detail-description" aria-labelledby="description-title">
                  <h2 id="description-title">Ürün açıklaması</h2>
                  <p>{selectedProduct.description || 'Bu ürün için henüz açıklama eklenmedi.'}</p>
                </section>
              </div>
            </article>
          ) : <p className="store-state" role="status">Bu ürün bulunamadı veya satışta değil.</p>}
        </main>
      ) : categoryId !== null ? (
        <main className="store-shell category-page" ref={categoryRef} tabIndex={-1} aria-label="Kategori">
          <a className="detail-back" href="#categories"><Icon name="back" /> Kategorilere dön</a>
          {categoryPage ? catalog
            : loading || categoriesLoading ? <p className="store-state" role="status">Kategori yükleniyor…</p>
            : error ? <p className="store-state" role="alert">{error} <button type="button" onClick={() => window.location.reload()}>Tekrar dene</button></p>
            : <p className="store-state" role="status">Bu kategori bulunamadı.</p>}
        </main>
      ) : (
        <main className="store-shell">
          <section className="store-hero" aria-labelledby="hero-title">
            <div className="hero-copy">
              <div className="hero-kicker"><Icon name="crown" /> PROFESÖR.COM</div>
              <h1 id="hero-title">Alışverişin<br /><em>akıllı hali.</em></h1>
              <p>Teknolojiden günlük ihtiyaçlara, aradığın ürünleri keşfet.</p>
              <button type="button" className="store-primary" onClick={() => showCatalog()}>Alışverişe Başla <Icon name="arrow" /></button>
            </div>
          </section>

          <section className="store-section" id="categories" aria-labelledby="category-title">
            <div className="store-section-heading"><h2 id="category-title">Kategoriler</h2><button type="button" onClick={() => showCatalog()}>Tüm ürünler <Icon name="arrow" /></button></div>
            {activeCategories.length > 0 ? (
              <div className="store-categories">
                {activeCategories.map((item) => (
                  <a key={item.id} href={'#kategori-' + item.id} onClick={() => { setQuery(''); setVisibleCount(12) }}>
                    <span className="category-icon"><Icon name={categoryIcon(item.name)} /></span>
                    <span>{item.name}</span>
                  </a>
                ))}
              </div>
            ) : <p className="store-state">{loading || categoriesLoading ? 'Kategoriler yükleniyor…' : 'Gösterilecek kategori bulunamadı.'}</p>}
          </section>

          {!loading && !error && rankedSections.map((section) => (
            <section className="store-section" key={section.id} id={section.id} aria-labelledby={section.id + '-baslik'}>
              <div className="store-section-heading">
                <h2 id={section.id + '-baslik'}>{section.title}</h2>
                {section.period && <p>{section.period}</p>}
              </div>
              <div className="store-products">
                {section.products.map((product) => (
                  <ProductCard key={product.id} product={product} imageUrl={imageUrl} favorite={favorites.includes(product.id)} onFavorite={toggleFavorite} onAdd={onAdd} />
                ))}
              </div>
            </section>
          ))}

          {catalog}

          <section id="vitrin" className="store-feature" aria-labelledby="feature-title">
            <div><h2 id="feature-title">Profesör.com vitrini</h2><p>Katalogdaki ürünlere göz at.</p></div>
            <button type="button" className="store-primary" onClick={() => showCatalog()}>Ürünleri Gör <Icon name="arrow" /></button>
          </section>
        </main>
      )}
      <footer className="store-shell store-footer"><a className="store-brand" href="#top"><span className="brand-crown"><Icon name="crown" /></span><span>profesör<span>.com</span></span></a></footer>
    </>
  )
}
