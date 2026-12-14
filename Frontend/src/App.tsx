import {
  ArrowRight,
  CheckCircle2,
  Globe,
  Headphones,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AdminDashboard } from './components/AdminDashboard.tsx';
import { AuthModal } from './components/AuthModal.tsx';
import { CartDrawer } from './components/CartDrawer.tsx';
import { CheckoutModal } from './components/CheckoutModal.tsx';
import { Header } from './components/Header.tsx';
import { HeroSection } from './components/HeroSection.tsx';
import { ProductCard } from './components/ProductCard.tsx';
import { ProductDetailModal } from './components/ProductDetailModal.tsx';
import { TrackOrderModal } from './components/TrackOrderModal.tsx';
import { WishlistModal } from './components/WishlistModal.tsx';
import { AuthProvider, useAuth } from './context/AuthContext.tsx';
import { StoreProvider, useStore } from './context/StoreContext.tsx';
import { apiRequest } from './services/api.ts';
import type { Order, Product } from './types/index.ts';
import { formatPKR, isLegacyCutoutImage, SNEAKER_CATEGORIES } from './utils/format.ts';

const COLLECTIONS = [
  {
    name: 'Basketball Shoes',
    subtitle: 'High-top lockdown & court traction',
    imageUrl: '/src/assets/images/hero_jordan_sneaker_1796912350906.jpg',
  },
  {
    name: 'Lifestyle Sneakers',
    subtitle: 'Everyday icons & sculpted soles',
    imageUrl: '/src/assets/images/new_balance_9060_cream_1796919591776.jpg',
  },
  {
    name: 'Running Shoes',
    subtitle: 'Responsive mesh & gel cushioning',
    imageUrl: '/src/assets/images/asics_gel_kayano_navy_1796919634690.jpg',
  },
  {
    name: 'Casual Sneakers',
    subtitle: 'Low-profile leather & terrace icons',
    imageUrl: '/src/assets/images/adidas_samba_classic_1796919590153.jpg',
  },
  {
    name: 'Skateboarding',
    subtitle: 'Suede durability & boardfeel grip',
    imageUrl: '/src/assets/images/adidas_campus_suede_1796919633549.jpg',
  },
  {
    name: 'High-Top Classics',
    subtitle: 'Archival collars & bold profiles',
    imageUrl: '/src/assets/images/jordan_1_high_chicago_1796919589388.jpg',
  },
  {
    name: 'Trail & Outdoor',
    subtitle: 'Lugged traction & rugged ripstop',
    imageUrl: '/src/assets/images/salomon_trail_xt6_1796919592285.jpg',
  },
  {
    name: 'Training & Gym',
    subtitle: 'Heel stability & cross-train support',
    imageUrl: '/src/assets/images/nike_metcon_trainer_1796919635956.jpg',
  },
];

function KicksStorefront() {
  const { sessionNotice, clearSessionNotice } = useAuth();
  const { addToCart, setIsCartOpen, toast, showToast } = useStore();

  const [currentPath, setCurrentPath] = useState<string>(() => window.location.pathname || '/');
  const [products, setProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState<'all' | 'new-in' | 'best-sellers' | 'limited-edition'>('all');
  const [activeCategory, setActiveCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'featured' | 'price-asc' | 'price-desc' | 'rating'>('featured');

  // Modals
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [authInitialTab, setAuthInitialTab] = useState<'overview' | 'edit' | 'orders' | 'security'>('overview');
  const [isWishlistOpen, setIsWishlistOpen] = useState(false);
  const [isTrackOpen, setIsTrackOpen] = useState(false);
  const [lastOrderNumber, setLastOrderNumber] = useState('');

  // Newsletter
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterAgreed, setNewsletterAgreed] = useState(false);
  const [newsletterResult, setNewsletterResult] = useState<string | null>(null);
  const [submittingNewsletter, setSubmittingNewsletter] = useState(false);

  const navigateTo = useCallback((nextPath: string) => {
    const target = nextPath.startsWith('/') ? nextPath : `/${nextPath}`;
    if (window.location.pathname !== target) {
      window.history.pushState({}, '', target);
    }
    setCurrentPath(target);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      setCurrentPath(window.location.pathname || '/');
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const loadProducts = useCallback(async () => {
    setLoadingProducts(true);
    setCatalogError(null);
    try {
      const res = await apiRequest<{ products?: Product[] }>('/api/products');
      setProducts(Array.isArray(res?.products) ? res.products : []);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not load sneaker catalog.';
      setProducts([]);
      setCatalogError(message);
      showToast(message);
    } finally {
      setLoadingProducts(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadProducts();
  }, [loadProducts]);

  useEffect(() => {
    if (!sessionNotice) return;
    showToast(sessionNotice);
    clearSessionNotice();
  }, [sessionNotice, showToast, clearSessionNotice]);

  const navigateToSection = (sectionId: string) => {
    if (sectionId === 'new-arrivals') {
      setActiveFilter('new-in');
      setActiveCategory('All');
      document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
  };

  const safeProducts = useMemo(() => (Array.isArray(products) ? products : []), [products]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = safeProducts.filter((p) => {
      if (activeCategory !== 'All' && p.category !== activeCategory) return false;
      if (activeFilter === 'new-in' && !p.isNewArrival) return false;
      if (activeFilter === 'best-sellers' && !p.isBestSeller) return false;
      if (activeFilter === 'limited-edition' && !p.isLimitedEdition) return false;
      if (q && !p.name.toLowerCase().includes(q) && !p.brand.toLowerCase().includes(q) && !p.category.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });

    if (sortBy === 'price-asc') return [...list].sort((a, b) => a.price - b.price);
    if (sortBy === 'price-desc') return [...list].sort((a, b) => b.price - a.price);
    if (sortBy === 'rating') return [...list].sort((a, b) => b.rating - a.rating);
    return list;
  }, [safeProducts, activeCategory, activeFilter, searchQuery, sortBy]);

  const featuredHeroSlides = useMemo(
    () => safeProducts.filter((p) => p.isFeatured).slice(0, 3),
    [safeProducts],
  );

  const bestSellers = useMemo(
    () => safeProducts.filter((p) => p.isBestSeller).slice(0, 4),
    [safeProducts],
  );

  const newArrivals = useMemo(
    () => safeProducts.filter((p) => p.isNewArrival).slice(0, 4),
    [safeProducts],
  );

  const spotlightProduct = featuredHeroSlides[0] ?? safeProducts[0] ?? null;

  const handleNewsletterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingNewsletter(true);
    setNewsletterResult(null);
    try {
      const res = await apiRequest<{ message: string }>('/api/newsletter', {
        method: 'POST',
        body: JSON.stringify({
          email: newsletterEmail,
          agreedMarketing: newsletterAgreed,
        }),
      });
      setNewsletterResult(res.message);
      setNewsletterEmail('');
    } catch (err) {
      setNewsletterResult(err instanceof Error ? err.message : 'Subscription failed.');
    } finally {
      setSubmittingNewsletter(false);
    }
  };

  const handleOrderCreated = (order: Order) => {
    setLastOrderNumber(order.orderNumber);
    void loadProducts();
  };

  const normalizedPath = currentPath.replace(/\/+$/, '') || '/';

  if (normalizedPath === '/arham/admin') {
    return (
      <AdminDashboard
        products={products}
        onBackToStore={() => navigateTo('/')}
        onProductsChanged={() => void loadProducts()}
      />
    );
  }

  if (normalizedPath !== '/') {
    return (
      <div className="min-h-screen bg-white text-neutral-950 flex flex-col items-center justify-center px-4 text-center">
        <p className="text-xs font-mono uppercase tracking-[0.2em] text-neutral-500">404</p>
        <h1 className="font-display text-4xl sm:text-5xl font-extrabold uppercase tracking-tight mt-2">
          Page Not Found
        </h1>
        <p className="text-sm text-neutral-600 mt-2 max-w-sm">
          The page you are looking for does not exist or has been moved.
        </p>
        <button
          type="button"
          onClick={() => navigateTo('/')}
          className="mt-6 h-11 px-6 rounded-full bg-neutral-950 text-white hover:bg-neutral-800 text-xs font-semibold uppercase tracking-wider cursor-pointer"
        >
          Return to KICKS.
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-white text-neutral-950">
      <Header
        searchQuery={searchQuery}
        onSearchChange={(q) => {
          setSearchQuery(q);
          if (q.trim().length > 0) {
            document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          }
        }}
        onNavigateSection={navigateToSection}
        onOpenAuth={() => {
          setAuthInitialTab('overview');
          setIsAuthOpen(true);
        }}
        onOpenWishlist={() => setIsWishlistOpen(true)}
        onOpenTrackOrder={() => setIsTrackOpen(true)}
        onOpenAdmin={() => navigateTo('/arham/admin')}
      />

      <main className="flex-1">
        {/* 1. Hero Showcase */}
        <HeroSection
          featuredSlides={featuredHeroSlides}
          onShopCollection={() => navigateToSection('catalog')}
          onSelectProduct={setSelectedProduct}
        />

        {/* 2. About Us / Brand Craftsmanship */}
        <section id="about" className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-16 border-t border-neutral-200">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <div className="lg:col-span-5">
              <div className="relative aspect-[4/3] rounded-2xl overflow-hidden bg-neutral-100">
                <img
                  src="/src/assets/images/about_leather_macro_1796912351609.jpg"
                  alt="Macro sneaker leather and stitching detail"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute bottom-4 left-4 w-20 h-20 rounded-full bg-neutral-950/90 text-white border border-white/25 flex flex-col items-center justify-center text-center shadow-lg">
                  <span className="text-[8px] tracking-[0.2em] uppercase text-neutral-300">Premium</span>
                  <span className="font-display text-sm font-bold tracking-wider uppercase leading-none my-0.5">
                    KICKS.
                  </span>
                  <span className="text-[8px] tracking-[0.2em] uppercase text-neutral-300">Quality</span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-4 space-y-4">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-neutral-500">
                About Us
              </p>
              <h2 className="font-display text-4xl sm:text-5xl font-extrabold uppercase tracking-tight leading-[0.95] text-balance">
                <span className="text-neutral-950">More Than </span>
                <span className="text-neutral-500">Sneakers.</span>
              </h2>
              <p className="text-sm sm:text-base text-neutral-600 leading-relaxed">
                We believe sneakers are more than footwear — they are an architectural expression of movement. Our curation pairs verified authenticity with enduring comfort on and off the court.
              </p>
              <button
                type="button"
                onClick={() => navigateToSection('culture')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full border border-neutral-300 hover:border-neutral-950 text-xs font-semibold text-neutral-950 transition-colors cursor-pointer"
              >
                <span>Learn More</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="lg:col-span-3 grid grid-cols-3 lg:grid-cols-1 gap-6 lg:pl-6 lg:border-l border-neutral-200">
              <div>
                <p className="font-display text-4xl font-extrabold text-neutral-950 font-mono tabular-nums">5K+</p>
                <p className="text-xs text-neutral-500 mt-0.5">Curated Pairs</p>
              </div>
              <div>
                <p className="font-display text-4xl font-extrabold text-neutral-950 font-mono tabular-nums">10K+</p>
                <p className="text-xs text-neutral-500 mt-0.5">Happy Customers</p>
              </div>
              <div>
                <p className="font-display text-4xl font-extrabold text-neutral-950 font-mono tabular-nums">50+</p>
                <p className="text-xs text-neutral-500 mt-0.5">Global Releases</p>
              </div>
            </div>
          </div>
        </section>

        {/* 3. Explore Collections */}
        <section id="collections" className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-14 border-t border-neutral-200">
          <div className="flex items-end justify-between mb-8">
            <div>
              <h2 className="font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-tight text-neutral-950">
                Explore Collections
              </h2>
            </div>
            <button
              type="button"
              onClick={() => {
                setActiveCategory('All');
                setActiveFilter('all');
                navigateToSection('catalog');
              }}
              className="text-xs font-semibold text-neutral-700 hover:text-neutral-950 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span>View All</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
            {COLLECTIONS.map((col) => (
              <button
                key={col.name}
                type="button"
                onClick={() => {
                  setActiveCategory(col.name);
                  setActiveFilter('all');
                  navigateToSection('catalog');
                }}
                className="group text-left cursor-pointer"
              >
                <div className="aspect-[4/3] rounded-xl bg-[#F4F4F5] overflow-hidden mb-3">
                  <img
                    src={col.imageUrl}
                    alt={col.name}
                    referrerPolicy="no-referrer"
                    className={`w-full h-full transition-transform duration-300 group-hover:scale-105 ${
                      isLegacyCutoutImage(col.imageUrl)
                        ? 'object-contain p-3 mix-blend-multiply'
                        : 'object-cover object-center'
                    }`}
                  />
                </div>
                <p className="text-sm font-semibold text-neutral-950 group-hover:underline underline-offset-4">
                  {col.name}
                </p>
                <p className="text-xs text-neutral-500 mt-0.5 inline-flex items-center gap-1">
                  <span>Explore</span>
                  <ArrowRight className="w-3 h-3" />
                </p>
              </button>
            ))}
          </div>
        </section>

        {/* 4. Featured Products / Filterable Catalog */}
        <section id="catalog" className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-14 border-t border-neutral-200">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
            <div>
              <h2 className="font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-tight text-neutral-950">
                Featured Products
              </h2>
              <p className="text-sm text-neutral-500 mt-1">Handpicked styles. For every step you take.</p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <select
                aria-label="Filter by category"
                value={activeCategory}
                onChange={(e) => setActiveCategory(e.target.value)}
                className="h-9 px-3 rounded-lg border border-neutral-200 bg-white text-xs font-medium text-neutral-800 focus:border-neutral-950 focus:outline-none"
              >
                <option value="All">All Categories</option>
                {SNEAKER_CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>

              <select
                aria-label="Sort products"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                className="h-9 px-3 rounded-lg border border-neutral-200 bg-white text-xs font-medium text-neutral-800 focus:border-neutral-950 focus:outline-none"
              >
                <option value="featured">Sort: Featured</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
                <option value="rating">Top Rated</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 mb-8">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'new-in', label: 'New In' },
                { id: 'best-sellers', label: 'Best Sellers' },
                { id: 'limited-edition', label: 'Limited Edition' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveFilter(tab.id)}
                className={`px-4 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  activeFilter === tab.id
                    ? 'bg-neutral-950 text-white'
                    : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
                }`}
              >
                {tab.label}
              </button>
            ))}

            {(activeCategory !== 'All' || searchQuery.trim() !== '') && (
              <button
                type="button"
                onClick={() => {
                  setActiveCategory('All');
                  setActiveFilter('all');
                  setSearchQuery('');
                }}
                className="px-3 py-2 text-xs font-medium text-neutral-500 hover:text-neutral-950 underline underline-offset-4 cursor-pointer"
              >
                Clear filters
              </button>
            )}
          </div>

          {loadingProducts ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="space-y-3">
                  <div className="aspect-[4/3] rounded-xl bg-neutral-100 animate-pulse" />
                  <div className="h-4 w-2/3 bg-neutral-100 rounded animate-pulse" />
                  <div className="h-4 w-1/3 bg-neutral-100 rounded animate-pulse" />
                </div>
              ))}
            </div>
          ) : catalogError ? (
            <div className="py-16 px-6 text-center bg-neutral-50 rounded-2xl border border-neutral-200 max-w-2xl mx-auto">
              <p className="text-base font-semibold text-neutral-950">Database Connection Required</p>
              <p className="text-sm text-neutral-600 mt-1.5">{catalogError}</p>
              <button
                type="button"
                onClick={() => void loadProducts()}
                className="mt-4 px-5 py-2.5 rounded-full bg-neutral-950 text-white text-xs font-medium cursor-pointer"
              >
                Retry Connection
              </button>
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="py-16 text-center bg-neutral-50 rounded-2xl border border-neutral-200">
              <p className="text-base font-semibold text-neutral-900">No sneakers match your current filter</p>
              <p className="text-sm text-neutral-500 mt-1">Try clearing your search or choosing another category.</p>
              <button
                type="button"
                onClick={() => {
                  setActiveCategory('All');
                  setActiveFilter('all');
                  setSearchQuery('');
                }}
                className="mt-4 px-5 py-2.5 rounded-full bg-neutral-950 text-white text-xs font-medium cursor-pointer"
              >
                Reset Catalog
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {filteredProducts.map((product) => (
                <ProductCard key={product.id} product={product} onSelect={setSelectedProduct} />
              ))}
            </div>
          )}
        </section>

        {/* 5. Exclusive Drops Dark Editorial Banner */}
        <section className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="relative rounded-2xl overflow-hidden bg-neutral-950 min-h-[340px] flex items-center">
            <img
              src="/src/assets/images/banner_exclusive_drops_1796912351463.jpg"
              alt="Limited Edition Exclusive Sneaker Drops"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover object-right opacity-90"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-black/90 via-black/60 to-transparent" />
            <div className="relative z-10 p-8 sm:p-12 lg:p-16 max-w-xl text-white">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-red-500 mb-2">
                Limited Edition
              </p>
              <h2 className="font-display text-5xl sm:text-6xl font-extrabold uppercase tracking-tight leading-[0.94] text-balance">
                Exclusive Drops
              </h2>
              <p className="text-sm sm:text-base text-neutral-300 mt-3 leading-relaxed">
                Rare silhouettes. Numbered stock. Be the first to secure archive-grade colorways before they sell out.
              </p>
              <button
                type="button"
                onClick={() => {
                  setActiveFilter('limited-edition');
                  setActiveCategory('All');
                  navigateToSection('catalog');
                }}
                className="mt-6 h-11 px-6 rounded-full bg-white text-neutral-950 hover:bg-neutral-200 text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                <span>Shop Drops</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </section>

        {/* 6. Why Choose KICKS & Culture */}
        <section id="culture" className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="mb-12">
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-tight text-neutral-950 mb-6">
              Why Choose KICKS?
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {[
                { icon: ShieldCheck, title: 'Authentic Products', desc: '100% multi-point verified sneakers' },
                { icon: Globe, title: 'Nationwide Delivery', desc: 'Free across Pakistan over Rs. 15,000' },
                { icon: RotateCcw, title: 'Easy Returns', desc: 'Hassle-free 30-day exchanges' },
                { icon: Headphones, title: 'Dedicated Support', desc: 'Direct sneaker specialist care' },
              ].map((item) => (
                <div
                  key={item.title}
                  className="p-5 rounded-xl bg-neutral-50 border border-neutral-200 flex items-start gap-3.5"
                >
                  <div className="w-10 h-10 rounded-lg bg-white border border-neutral-200 flex items-center justify-center shrink-0">
                    <item.icon className="w-5 h-5 text-neutral-900" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-neutral-950">{item.title}</h3>
                    <p className="text-xs text-neutral-500 mt-0.5">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Culture editorial split */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center pt-10 border-t border-neutral-200">
            <div className="lg:col-span-5 space-y-4">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-neutral-500">
                The Culture
              </p>
              <h2 className="font-display text-5xl sm:text-6xl font-extrabold uppercase tracking-tight leading-[0.94] text-balance">
                Sneakers Move People.
              </h2>
              <p className="text-sm sm:text-base text-neutral-600 leading-relaxed">
                From concrete courts to gallery streets, sneakers have always been more than footwear — they connect communities, spark confidence, and drive global culture forward.
              </p>
              <button
                type="button"
                onClick={() => {
                  setActiveFilter('best-sellers');
                  navigateToSection('catalog');
                }}
                className="inline-flex items-center gap-2 h-11 px-6 rounded-full bg-neutral-950 text-white hover:bg-neutral-800 text-xs font-semibold transition-colors cursor-pointer"
              >
                <span>Explore Best Sellers</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="lg:col-span-7">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-stretch">
                <div className="sm:col-span-7 rounded-2xl overflow-hidden bg-neutral-100 aspect-[4/3] sm:aspect-auto sm:h-80">
                  <img
                    src="/src/assets/images/culture_street_style_1796912352728.jpg"
                    alt="Urban athlete wearing classic high-top sneakers"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="sm:col-span-5 bg-neutral-950 text-white rounded-2xl p-6 flex flex-col justify-between">
                  <div>
                    <p className="text-xs uppercase tracking-widest text-neutral-400">Best Sellers</p>
                    <h3 className="font-display text-3xl font-extrabold uppercase mt-2">
                      Most Wanted Pairs
                    </h3>
                  </div>
                  <div className="space-y-3 my-4">
                    {bestSellers.slice(0, 3).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setSelectedProduct(item)}
                        className="w-full flex items-center justify-between text-left py-2 border-b border-neutral-800 hover:text-neutral-300 cursor-pointer"
                      >
                        <span className="text-xs font-medium truncate pr-2">{item.name}</span>
                        <span className="font-mono tabular-nums text-xs text-neutral-400">
                          {formatPKR(item.price)}
                        </span>
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveFilter('best-sellers');
                      navigateToSection('catalog');
                    }}
                    className="text-xs font-semibold inline-flex items-center gap-1.5 text-white hover:underline cursor-pointer"
                  >
                    <span>See All Best Sellers</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Higher Standard Dark Feature + New Arrivals Row */}
          {spotlightProduct && (
            <div className="mt-16 rounded-2xl overflow-hidden bg-neutral-950 text-white relative">
              <img
                src="/src/assets/images/culture_street_style_1796912352728.jpg"
                alt="Step into a higher standard"
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover object-center opacity-50"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-black/90 via-black/65 to-black/35" />
              <div className="relative z-10 p-8 sm:p-12 flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
                <div className="max-w-md space-y-3">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-neutral-400">
                    Step Into
                  </p>
                  <h2 className="font-display text-4xl sm:text-5xl font-extrabold uppercase tracking-tight leading-[0.94]">
                    A Higher Standard.
                  </h2>
                  <p className="text-sm text-neutral-300 leading-relaxed">
                    Performance meets street architecture. Designed for collectors and athletes who never stop moving.
                  </p>
                  <button
                    type="button"
                    onClick={() => navigateToSection('catalog')}
                    className="mt-2 h-10 px-6 rounded-full bg-white text-neutral-950 hover:bg-neutral-200 text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <span>Discover More</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="bg-white text-neutral-950 rounded-2xl p-4 w-full max-w-[230px] shadow-xl">
                  <div className="flex items-center justify-between text-[11px] text-neutral-500 mb-2">
                    <span className="font-medium">Featured</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedProduct(spotlightProduct)}
                    className="w-full aspect-[4/3] bg-[#F4F4F5] rounded-xl overflow-hidden mb-3 block cursor-pointer"
                  >
                    <img
                      src={spotlightProduct.imageUrl}
                      alt={spotlightProduct.name}
                      referrerPolicy="no-referrer"
                      className={`w-full h-full hover:scale-105 transition-transform ${
                        isLegacyCutoutImage(spotlightProduct.imageUrl)
                          ? 'object-contain p-2 mix-blend-multiply'
                          : 'object-cover object-center'
                      }`}
                    />
                  </button>
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-neutral-950 truncate">{spotlightProduct.name}</p>
                      <p className="font-mono tabular-nums text-xs text-neutral-600">
                        {formatPKR(spotlightProduct.price)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedProduct(spotlightProduct)}
                      aria-label={`View ${spotlightProduct.name}`}
                      className="w-8 h-8 rounded-full bg-neutral-950 text-white hover:bg-neutral-800 flex items-center justify-center shrink-0 cursor-pointer"
                    >
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {newArrivals.length > 0 && (
            <div className="mt-16 pt-12 border-t border-neutral-200">
              <div className="flex items-end justify-between mb-8">
                <div>
                  <h2 className="font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-tight text-neutral-950">
                    New Arrivals
                  </h2>
                  <p className="text-sm text-neutral-500 mt-1">Fresh silhouettes added this week.</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setActiveFilter('new-in');
                    setActiveCategory('All');
                    navigateToSection('catalog');
                  }}
                  className="text-xs font-semibold text-neutral-700 hover:text-neutral-950 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <span>View All</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {newArrivals.map((product) => (
                  <ProductCard key={`new-${product.id}`} product={product} onSelect={setSelectedProduct} />
                ))}
              </div>
            </div>
          )}
        </section>

        {/* 7. Newsletter 10% Off Band */}
        <section className="bg-neutral-950 text-white py-14">
          <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-6">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-neutral-400 mb-2">
                Join The Movement
              </p>
              <h2 className="font-display text-4xl sm:text-5xl font-extrabold uppercase tracking-tight">
                Get 10% Off Your First Drop
              </h2>
              <p className="text-sm text-neutral-400 mt-2 max-w-md">
                Be the first to know about restocks, member-only colorways, and early-access releases.
              </p>
            </div>

            <div className="lg:col-span-6">
              <form onSubmit={handleNewsletterSubmit} className="space-y-3">
                <div className="flex flex-col sm:flex-row gap-3">
                  <input
                    required
                    type="email"
                    value={newsletterEmail}
                    onChange={(e) => setNewsletterEmail(e.target.value)}
                    placeholder="Enter your email"
                    aria-label="Email address for 10% discount"
                    className="flex-1 h-12 px-4 rounded-xl bg-white text-neutral-950 placeholder:text-neutral-500 text-sm focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={submittingNewsletter}
                    className="h-12 px-6 rounded-xl bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer shrink-0"
                  >
                    <span>{submittingNewsletter ? 'Subscribing...' : 'Claim 10% Off'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>

                <label className="inline-flex items-center gap-2 text-xs text-neutral-400 cursor-pointer">
                  <input
                    type="checkbox"
                    required
                    checked={newsletterAgreed}
                    onChange={(e) => setNewsletterAgreed(e.target.checked)}
                    className="rounded border-neutral-600"
                  />
                  <span>I agree to receive release notifications and marketing emails.</span>
                </label>

                {newsletterResult && (
                  <p className="text-xs text-white bg-neutral-900 border border-neutral-700 rounded-lg px-3.5 py-2.5">
                    {newsletterResult}
                  </p>
                )}
              </form>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-neutral-200 pt-14 pb-10">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 pb-12 border-b border-neutral-200">
            <div className="col-span-2 md:col-span-1">
              <span className="font-display text-3xl font-extrabold tracking-tight text-neutral-950">KICKS.</span>
              <p className="text-xs text-neutral-500 mt-2 max-w-xs leading-relaxed">
                More than sneakers. Pakistan&apos;s footwear community built on craftsmanship and movement across Lahore, Karachi &amp; Islamabad.
              </p>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-950 mb-3">Shop</h3>
              <ul className="space-y-2 text-xs text-neutral-600">
                <li>
                  <button type="button" onClick={() => navigateToSection('catalog')} className="hover:text-neutral-950 cursor-pointer">
                    All Sneakers
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveFilter('new-in');
                      navigateToSection('catalog');
                    }}
                    className="hover:text-neutral-950 cursor-pointer"
                  >
                    New Arrivals
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveFilter('best-sellers');
                      navigateToSection('catalog');
                    }}
                    className="hover:text-neutral-950 cursor-pointer"
                  >
                    Best Sellers
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveFilter('limited-edition');
                      navigateToSection('catalog');
                    }}
                    className="hover:text-neutral-950 cursor-pointer"
                  >
                    Limited Edition
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-950 mb-3">Customer Care</h3>
              <ul className="space-y-2 text-xs text-neutral-600">
                <li>
                  <button type="button" onClick={() => setIsTrackOpen(true)} className="hover:text-neutral-950 cursor-pointer">
                    Track Order
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthInitialTab('overview');
                      setIsAuthOpen(true);
                    }}
                    className="hover:text-neutral-950 cursor-pointer"
                  >
                    Member Account
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => setIsWishlistOpen(true)} className="hover:text-neutral-950 cursor-pointer">
                    Saved Wishlist
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-950 mb-3">Store</h3>
              <ul className="space-y-2 text-xs text-neutral-600">
                <li>
                  <button type="button" onClick={() => navigateToSection('about')} className="hover:text-neutral-950 cursor-pointer">
                    About Us
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => navigateToSection('culture')} className="hover:text-neutral-950 cursor-pointer">
                    Culture &amp; Quality
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => navigateToSection('catalog')} className="hover:text-neutral-950 cursor-pointer">
                    All Footwear
                  </button>
                </li>
              </ul>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-neutral-500">
            <p>&copy; 2026 KICKS. All rights reserved.</p>
            <p className="font-display font-bold tracking-wider uppercase text-neutral-900">
              Sneakers Move People.
            </p>
          </div>
        </div>
      </footer>

      {/* Modals & Drawers */}
      <ProductDetailModal
        product={selectedProduct}
        onClose={() => setSelectedProduct(null)}
        onBuyNow={async (product, size) => {
          const added = await addToCart(product, size, 'Standard', 1);
          if (!added) return false;
          setIsCartOpen(false);
          setIsCheckoutOpen(true);
          return true;
        }}
      />
      <CartDrawer onProceedToCheckout={() => setIsCheckoutOpen(true)} />
      <CheckoutModal
        isOpen={isCheckoutOpen}
        onClose={() => setIsCheckoutOpen(false)}
        onOrderCreated={handleOrderCreated}
        onViewProfile={() => {
          setAuthInitialTab('orders');
          setIsAuthOpen(true);
        }}
      />
      <AuthModal
        isOpen={isAuthOpen}
        initialTab={authInitialTab}
        onClose={() => setIsAuthOpen(false)}
        onOpenAdmin={() => navigateTo('/arham/admin')}
      />
      <WishlistModal
        isOpen={isWishlistOpen}
        products={products}
        onClose={() => setIsWishlistOpen(false)}
        onSelectProduct={setSelectedProduct}
      />
      <TrackOrderModal
        isOpen={isTrackOpen}
        initialOrderNumber={lastOrderNumber}
        onClose={() => setIsTrackOpen(false)}
      />

      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 bg-neutral-950 text-white px-4 py-3 rounded-xl shadow-lg flex items-center gap-2.5 text-xs font-medium max-w-sm"
        >
          <CheckCircle2 className="w-4 h-4 text-white shrink-0" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <StoreProvider>
        <KicksStorefront />
      </StoreProvider>
    </AuthProvider>
  );
}
