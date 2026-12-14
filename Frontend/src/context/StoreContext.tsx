import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { apiRequest } from '../services/api.ts';
import type { CartItem, Product } from '../types/index.ts';
import { useAuth } from './AuthContext.tsx';

interface StoreContextValue {
  items: CartItem[];
  wishlistIds: number[];
  cartCount: number;
  subtotal: number;
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
  addToCart: (product: Product, size: string, colorway: string, quantity?: number) => Promise<boolean>;
  updateQuantity: (itemId: number | string, quantity: number) => Promise<void>;
  removeItem: (itemId: number | string) => Promise<void>;
  clearCartAfterOrder: () => void;
  toggleWishlist: (productId: number) => Promise<boolean>;
  toast: string | null;
  showToast: (message: string) => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const { token, user } = useAuth();
  const [items, setItems] = useState<CartItem[]>([]);
  const [wishlistIds, setWishlistIds] = useState<number[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 3200);
  }, []);

  // Sync guest cart & load user wishlist whenever JWT session changes
  useEffect(() => {
    if (!token || !user || user.id === 0) {
      if (!token) {
        setWishlistIds([]);
      }
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        if (items.length > 0) {
          const synced = await apiRequest<{ items: CartItem[] }>(
            '/api/cart/sync',
            {
              method: 'POST',
              body: JSON.stringify({
                items: items.map((i) => ({
                  productId: i.productId,
                  size: i.size,
                  colorway: i.colorway,
                  quantity: i.quantity,
                })),
              }),
            },
            token,
          );
          if (!cancelled) setItems(Array.isArray(synced?.items) ? synced.items : []);
        } else {
          const loaded = await apiRequest<{ items: CartItem[] }>('/api/cart', {}, token);
          if (!cancelled) setItems(Array.isArray(loaded?.items) ? loaded.items : []);
        }

        const wl = await apiRequest<{ productIds: number[] }>('/api/wishlist', {}, token);
        if (!cancelled) setWishlistIds(Array.isArray(wl?.productIds) ? wl.productIds : []);
      } catch (error) {
        if (!cancelled) {
          showToast(error instanceof Error ? error.message : 'Could not load your shopping bag.');
        }
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, user?.id]);

  const addToCart = useCallback(
    async (product: Product, size: string, colorway: string, quantity = 1) => {
      if (product.stock < 1) {
        showToast(`${product.name} is currently out of stock.`);
        return false;
      }

      if (token && user && user.id > 0) {
        try {
          const res = await apiRequest<{ items: CartItem[] }>(
            '/api/cart',
            {
              method: 'POST',
              body: JSON.stringify({ productId: product.id, size, colorway, quantity }),
            },
            token,
          );
          setItems(Array.isArray(res?.items) ? res.items : []);
        } catch (error) {
          showToast(error instanceof Error ? error.message : 'Could not add this product to your bag.');
          return false;
        }
      } else {
        setItems((prev) => {
          const idx = prev.findIndex(
            (i) => i.productId === product.id && i.size === size && i.colorway === colorway,
          );
          if (idx >= 0) {
            const updated = [...prev];
            const nextQty = Math.min(product.stock, updated[idx].quantity + quantity);
            updated[idx] = { ...updated[idx], quantity: nextQty };
            return updated;
          }
          return [
            {
              id: `guest-${product.id}-${size}-${colorway}`,
              productId: product.id,
              slug: product.slug,
              name: product.name,
              brand: product.brand,
              price: product.price,
              imageUrl: product.imageUrl,
              size,
              colorway,
              quantity,
              stock: product.stock,
            },
            ...prev,
          ];
        });
      }

      setIsCartOpen(true);
      showToast(`Added ${product.name} (${size}) to your bag.`);
      return true;
    },
    [token, user, showToast],
  );

  const updateQuantity = useCallback(
    async (itemId: number | string, quantity: number) => {
      if (token && user && user.id > 0 && typeof itemId === 'number') {
        try {
          const res = await apiRequest<{ items: CartItem[] }>(
            `/api/cart/${itemId}`,
            {
              method: 'PATCH',
              body: JSON.stringify({ quantity }),
            },
            token,
          );
          setItems(Array.isArray(res?.items) ? res.items : []);
        } catch (error) {
          showToast(error instanceof Error ? error.message : 'Could not update this item.');
        }
      } else {
        setItems((prev) =>
          quantity <= 0
            ? prev.filter((i) => i.id !== itemId)
            : prev.map((i) => (i.id === itemId ? { ...i, quantity: Math.min(i.stock, quantity) } : i)),
        );
      }
    },
    [token, user, showToast],
  );

  const removeItem = useCallback(
    async (itemId: number | string) => {
      if (token && user && user.id > 0 && typeof itemId === 'number') {
        try {
          const res = await apiRequest<{ items: CartItem[] }>(
            `/api/cart/${itemId}`,
            { method: 'DELETE' },
            token,
          );
          setItems(Array.isArray(res?.items) ? res.items : []);
        } catch (error) {
          showToast(error instanceof Error ? error.message : 'Could not remove this item.');
        }
      } else {
        setItems((prev) => prev.filter((i) => i.id !== itemId));
      }
    },
    [token, user, showToast],
  );

  const clearCartAfterOrder = useCallback(() => {
    setItems([]);
  }, []);

  const toggleWishlist = useCallback(
    async (productId: number): Promise<boolean> => {
      if (token && user && user.id > 0) {
        const res = await apiRequest<{ productIds: number[]; saved: boolean }>(
          '/api/wishlist/toggle',
          {
            method: 'POST',
            body: JSON.stringify({ productId }),
          },
          token,
        );
        setWishlistIds(Array.isArray(res?.productIds) ? res.productIds : []);
        showToast(res.saved ? 'Saved to your wishlist.' : 'Removed from wishlist.');
        return Boolean(res?.saved);
      }

      let isNowSaved = false;
      setWishlistIds((prev) => {
        if (prev.includes(productId)) {
          isNowSaved = false;
          return prev.filter((id) => id !== productId);
        }
        isNowSaved = true;
        return [productId, ...prev];
      });
      showToast(isNowSaved ? 'Saved to wishlist.' : 'Removed from wishlist.');
      return isNowSaved;
    },
    [token, user, showToast],
  );

  const cartCount = useMemo(() => items.reduce((sum, item) => sum + item.quantity, 0), [items]);
  const subtotal = useMemo(
    () => Number(items.reduce((sum, item) => sum + item.price * item.quantity, 0).toFixed(2)),
    [items],
  );

  return (
    <StoreContext.Provider
      value={{
        items,
        wishlistIds,
        cartCount,
        subtotal,
        isCartOpen,
        setIsCartOpen,
        addToCart,
        updateQuantity,
        removeItem,
        clearCartAfterOrder,
        toggleWishlist,
        toast,
        showToast,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error('useStore must be used inside StoreProvider');
  }
  return ctx;
}
