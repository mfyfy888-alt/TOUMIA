import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth, authFetch } from './lib/firebase';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import {
  CartFlyOverlay,
  type CartToastData,
  type FlyParticle,
} from './components/CartFlyOverlay';
import { HomePage } from './pages/HomePage';
import { MenuPage } from './pages/MenuPage';
import { ProductPage, type CartSelectionPayload } from './pages/ProductPage';
import { CartPage } from './pages/CartPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { TrackOrderPage } from './pages/TrackOrderPage';
import { OffersPage } from './pages/OffersPage';
import { AboutPage } from './pages/AboutPage';
import { ContactPage } from './pages/ContactPage';
import { AuthPage } from './pages/AuthPage';
import { ProfilePage } from './pages/ProfilePage';
import { NotFoundPage } from './pages/NotFoundPage';
import {
  buildCartItemKey,
  computeConfiguredUnitPrice,
} from './shared/catalog';
import type {
  AppRoute,
  CartItem,
  CategoryDTO,
  CustomerProfileDTO,
  DeliveryZoneDTO,
  Product,
  RestaurantSettingsDTO,
} from './types';

function parseRoute(pathname: string, search: string): AppRoute {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/') return { page: 'home' };
  if (clean === '/menu') {
    const params = new URLSearchParams(search);
    const rawCat = Number(params.get('category'));
    return {
      page: 'menu',
      categoryId: Number.isInteger(rawCat) && rawCat > 0 ? rawCat : undefined,
    };
  }
  if (clean === '/offers') return { page: 'offers' };
  if (clean === '/about') return { page: 'about' };
  if (clean === '/contact') return { page: 'contact' };
  if (clean === '/login') return { page: 'login' };
  if (clean === '/signup') return { page: 'signup' };
  if (clean === '/profile') return { page: 'profile' };
  if (clean === '/cart') return { page: 'cart' };
  if (clean === '/checkout') return { page: 'checkout' };
  if (clean === '/track') {
    const params = new URLSearchParams(search);
    return {
      page: 'track',
      orderNumber: params.get('order') ?? undefined,
      phone: params.get('phone') ?? undefined,
    };
  }
  if (clean === '/product') return { page: 'product' };
  const productMatch = clean.match(/^\/product\/(\d+)$/);
  if (productMatch) {
    return { page: 'product', productId: Number(productMatch[1]) };
  }
  return { page: 'not_found' };
}

export default function App() {
  const [route, setRoute] = useState<AppRoute>(() =>
    parseRoute(window.location.pathname, window.location.search),
  );
  const [products, setProducts] = useState<Product[]>([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [productsError, setProductsError] = useState<string | null>(null);
  const [dbCategories, setDbCategories] = useState<CategoryDTO[]>([]);
  const [deliveryZones, setDeliveryZones] = useState<DeliveryZoneDTO[]>([]);
  const [settings, setSettings] = useState<RestaurantSettingsDTO | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isSignedIn, setIsSignedIn] = useState(false);
  const [customerProfile, setCustomerProfile] = useState<CustomerProfileDTO | null>(null);

  const [cart, setCart] = useState<CartItem[]>([]);
  const [particles, setParticles] = useState<FlyParticle[]>([]);
  const [cartBumpKey, setCartBumpKey] = useState(0);
  const [toast, setToast] = useState<CartToastData | null>(null);
  const particleIdRef = useRef(1);

  const syncCartWithProducts = useCallback((freshList: Product[]) => {
    setCart((prev) =>
      prev
        .map((item): CartItem | null => {
          const fresh = freshList.find((p) => p.id === item.productId);
          if (!fresh) return null;
          const matchedVariant = item.variantId
            ? fresh.variants.find((v) => v.id === item.variantId)
            : null;
          const refreshedAddons = item.addons
            .map((a) => {
              const found = fresh.addons.find((fa) => fa.addonId === a.id);
              return found ? { id: found.addonId, name: found.name, price: found.price } : null;
            })
            .filter((x): x is { id: number; name: string; price: number } => x !== null);
          const nextAvailable =
            fresh.isAvailable && (!item.variantId || Boolean(matchedVariant?.isAvailable));
          const nextUnitPrice = computeConfiguredUnitPrice({
            basePrice: fresh.price,
            discountPrice: fresh.discountPrice,
            variantPrice: matchedVariant ? matchedVariant.price : null,
            addons: refreshedAddons,
          });
          return {
            ...item,
            name: fresh.name,
            unitPrice: nextUnitPrice,
            imageUrl: fresh.imageUrl,
            isAvailable: nextAvailable,
            variantName: matchedVariant?.name ?? item.variantName ?? null,
            addons: refreshedAddons,
          };
        })
        .filter((item): item is CartItem => item !== null),
    );
  }, []);

  const loadProducts = useCallback(async () => {
    setProductsLoading(true);
    setProductsError(null);
    try {
      const response = await fetch('/api/products');
      const data = (await response.json()) as { products?: Product[]; error?: string };
      if (!response.ok || !data.products) {
        setProductsError(data.error ?? 'تعذر تحميل القائمة من قاعدة البيانات.');
        return;
      }
      setProducts(data.products);
      syncCartWithProducts(data.products);
    } catch {
      setProductsError('حدث خطأ في الاتصال بالخادم. يرجى المحاولة مرة أخرى.');
    } finally {
      setProductsLoading(false);
    }
  }, [syncCartWithProducts]);

  const loadStoreMeta = useCallback(async () => {
    try {
      const [settingsRes, categoriesRes, zonesRes] = await Promise.all([
        fetch('/api/settings'),
        fetch('/api/categories'),
        fetch('/api/delivery-zones'),
      ]);
      if (settingsRes.ok) {
        const sData = (await settingsRes.json()) as { settings?: RestaurantSettingsDTO };
        if (sData.settings) setSettings(sData.settings);
      }
      if (categoriesRes.ok) {
        const cData = (await categoriesRes.json()) as { categories?: CategoryDTO[] };
        if (Array.isArray(cData.categories)) setDbCategories(cData.categories);
      }
      if (zonesRes.ok) {
        const zData = (await zonesRes.json()) as { zones?: DeliveryZoneDTO[] };
        if (Array.isArray(zData.zones)) setDeliveryZones(zData.zones);
      }
    } catch {
      // Non-blocking store metadata fetch
    }
  }, []);

  useEffect(() => {
    void loadProducts();
    void loadStoreMeta();
  }, [loadProducts, loadStoreMeta]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setAuthReady(true);
      if (!user) {
        setIsSignedIn(false);
        setCustomerProfile(null);
        return;
      }
      setIsSignedIn(true);
      try {
        const res = await authFetch('/api/customer/me');
        if (res.ok) {
          const data = (await res.json()) as { customer?: CustomerProfileDTO };
          if (data.customer) setCustomerProfile(data.customer);
        }
      } catch {
        // Leave profile null if backend sync temporarily unavailable
      }
    });
    return () => unsubscribe();
  }, []);

  // Live menu & categories sync when admin or products panel pushes changes
  useEffect(() => {
    let ws: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let unmounted = false;

    const connect = () => {
      if (unmounted) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
      ws.onopen = () => {
        ws?.send(JSON.stringify({ type: 'subscribe:storefront' }));
      };
      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data as string) as {
            type?: string;
            products?: Product[];
            categories?: CategoryDTO[];
          };
          if (msg.type === 'products:updated' && Array.isArray(msg.products)) {
            setProducts(msg.products);
            syncCartWithProducts(msg.products);
          }
          if (msg.type === 'categories:updated' && Array.isArray(msg.categories)) {
            setDbCategories(msg.categories);
          }
        } catch {
          // ignore malformed messages
        }
      };
      ws.onclose = () => {
        if (!unmounted) {
          reconnectTimer = window.setTimeout(connect, 5000);
        }
      };
    };

    connect();
    return () => {
      unmounted = true;
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      if (ws) {
        ws.onclose = null;
        ws.close();
      }
    };
  }, [syncCartWithProducts]);

  useEffect(() => {
    const handlePop = () => {
      setRoute(parseRoute(window.location.pathname, window.location.search));
    };
    window.addEventListener('popstate', handlePop);
    return () => window.removeEventListener('popstate', handlePop);
  }, []);

  const navigate = useCallback((path: string) => {
    if (window.location.pathname + window.location.search !== path) {
      window.history.pushState({}, '', path);
    }
    const url = new URL(path, window.location.origin);
    setRoute(parseRoute(url.pathname, url.search));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleParticleDone = useCallback((id: number) => {
    setParticles((prev) => prev.filter((p) => p.id !== id));
    setCartBumpKey((k) => k + 1);
  }, []);

  const handleDismissToast = useCallback(() => {
    setToast(null);
  }, []);

  const handleAddToCart = useCallback(
    (
      product: Product,
      quantity: number,
      sourceRect?: DOMRect,
      selection?: CartSelectionPayload,
    ) => {
      const chosenAddons = selection?.addons ?? [];
      const variantId = selection?.variantId ?? null;
      const variantName = selection?.variantName ?? null;
      const variantPrice = selection?.variantPrice ?? null;
      const cartKey = buildCartItemKey(
        product.id,
        variantId,
        chosenAddons.map((a) => a.id),
      );
      const unitPrice = computeConfiguredUnitPrice({
        basePrice: product.price,
        discountPrice: product.discountPrice,
        variantPrice,
        addons: chosenAddons,
      });

      setCart((prev) => {
        const existing = prev.find((i) => i.cartKey === cartKey);
        if (existing) {
          return prev.map((i) =>
            i.cartKey === cartKey
              ? {
                  ...i,
                  name: product.name,
                  unitPrice,
                  imageUrl: product.imageUrl,
                  isAvailable: product.isAvailable,
                  quantity: Math.min(50, i.quantity + quantity),
                }
              : i,
          );
        }
        return [
          ...prev,
          {
            cartKey,
            productId: product.id,
            name: product.name,
            unitPrice,
            imageUrl: product.imageUrl,
            isAvailable: product.isAvailable,
            quantity: Math.max(1, Math.min(50, quantity)),
            variantId,
            variantName,
            addons: chosenAddons,
          },
        ];
      });

      const targetEl = document.querySelector('[data-cart-target="true"]');
      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      const pid = particleIdRef.current++;

      if (sourceRect && targetEl && !reduced) {
        const targetRect = targetEl.getBoundingClientRect();
        setParticles((prev) => [
          ...prev,
          {
            id: pid,
            imageUrl: product.imageUrl,
            startX: sourceRect.left + sourceRect.width / 2,
            startY: sourceRect.top + sourceRect.height / 2,
            endX: targetRect.left + targetRect.width / 2,
            endY: targetRect.top + targetRect.height / 2,
          },
        ]);
      } else {
        setCartBumpKey((k) => k + 1);
      }

      setToast({
        id: pid,
        productName: variantName ? `${product.name} (${variantName})` : product.name,
        quantity,
      });
    },
    [],
  );

  const handleUpdateQty = useCallback((cartKey: string, nextQty: number) => {
    if (nextQty <= 0) {
      setCart((prev) => prev.filter((i) => i.cartKey !== cartKey));
      return;
    }
    setCart((prev) =>
      prev.map((i) =>
        i.cartKey === cartKey ? { ...i, quantity: Math.min(50, nextQty) } : i,
      ),
    );
  }, []);

  const handleRemoveItem = useCallback((cartKey: string) => {
    setCart((prev) => prev.filter((i) => i.cartKey !== cartKey));
  }, []);

  const handleOrderCreated = useCallback(() => {
    setCart([]);
  }, []);

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div className="min-h-screen flex flex-col bg-[#0D0C0A] text-[#F5EFE4]">
      <Header
        currentPage={route.page}
        cartCount={cartCount}
        cartBumpKey={cartBumpKey}
        restaurantName={settings?.restaurantName}
        isSignedIn={isSignedIn}
        onNavigate={navigate}
      />

      <main className="flex-1">
        {route.page === 'home' && (
          <HomePage
            products={products}
            loading={productsLoading}
            error={productsError}
            onRetry={() => void loadProducts()}
            onAddToCart={handleAddToCart}
            onNavigate={navigate}
          />
        )}

        {route.page === 'menu' && (
          <MenuPage
            products={products}
            dbCategories={dbCategories}
            initialCategoryId={route.categoryId}
            loading={productsLoading}
            error={productsError}
            onRetry={() => void loadProducts()}
            onAddToCart={handleAddToCart}
            onNavigate={navigate}
          />
        )}

        {route.page === 'product' && (
          <ProductPage
            products={products}
            selectedProductId={route.productId}
            loading={productsLoading}
            error={productsError}
            onAddToCart={handleAddToCart}
            onNavigate={navigate}
          />
        )}

        {route.page === 'cart' && (
          <CartPage
            items={cart}
            onUpdateQty={handleUpdateQty}
            onRemoveItem={handleRemoveItem}
            onNavigate={navigate}
          />
        )}

        {route.page === 'checkout' && (
          <CheckoutPage
            items={cart}
            zones={deliveryZones}
            settings={settings}
            customerProfile={customerProfile}
            onOrderCreated={handleOrderCreated}
            onNavigate={navigate}
          />
        )}

        {route.page === 'track' && (
          <TrackOrderPage
            initialOrderNumber={route.orderNumber}
            initialPhone={route.phone}
          />
        )}

        {route.page === 'offers' && <OffersPage onNavigate={navigate} />}

        {route.page === 'about' && (
          <AboutPage settings={settings} onNavigate={navigate} />
        )}

        {route.page === 'contact' && (
          <ContactPage
            settings={settings}
            zones={deliveryZones}
            onNavigate={navigate}
          />
        )}

        {(route.page === 'login' || route.page === 'signup') && (
          <AuthPage
            mode={route.page}
            onNavigate={navigate}
            onSuccess={() => navigate('/profile')}
          />
        )}

        {route.page === 'profile' && (
          <ProfilePage
            profile={customerProfile}
            authReady={authReady}
            isSignedIn={isSignedIn}
            zones={deliveryZones}
            onProfileUpdated={setCustomerProfile}
            onNavigate={navigate}
          />
        )}

        {route.page === 'not_found' && <NotFoundPage onNavigate={navigate} />}
      </main>

      <Footer settings={settings} onNavigate={navigate} />

      <CartFlyOverlay
        particles={particles}
        onParticleDone={handleParticleDone}
        toast={toast}
        onDismissToast={handleDismissToast}
        onGoToCart={() => navigate('/cart')}
      />
    </div>
  );
}
