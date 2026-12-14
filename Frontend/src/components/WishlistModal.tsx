import { Heart, ShoppingBag, Trash2, X } from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import type { Product } from '../types/index.ts';
import { formatPKR } from '../utils/format.ts';

interface WishlistModalProps {
  isOpen: boolean;
  products: Product[];
  onClose: () => void;
  onSelectProduct: (product: Product) => void;
}

export function WishlistModal({ isOpen, products, onClose, onSelectProduct }: WishlistModalProps) {
  const { wishlistIds, toggleWishlist, addToCart } = useStore();

  if (!isOpen) return null;

  const safeProducts = Array.isArray(products) ? products : [];
  const savedProducts = safeProducts.filter((p) => wishlistIds.includes(p.id));

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Wishlist"
      onClick={onClose}
    >
      <div
        className="bg-white w-full max-w-xl rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-neutral-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Heart className="w-5 h-5 text-neutral-950" />
            <h2 className="font-display text-2xl font-extrabold uppercase tracking-tight text-neutral-950">
              Saved Sneakers
            </h2>
            <span className="font-mono tabular-nums text-xs text-neutral-500">({savedProducts.length})</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close wishlist"
            className="w-9 h-9 rounded-lg hover:bg-neutral-100 flex items-center justify-center text-neutral-600 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 max-h-[65vh] overflow-y-auto divide-y divide-neutral-200">
          {savedProducts.length === 0 ? (
            <div className="text-center py-12">
              <Heart className="w-9 h-9 text-neutral-300 mx-auto mb-3" />
              <p className="text-sm font-semibold text-neutral-900">Your wishlist is empty</p>
              <p className="text-xs text-neutral-500 mt-1">
                Tap the heart icon on any sneaker to save it for later.
              </p>
            </div>
          ) : (
            savedProducts.map((product) => (
              <div key={product.id} className="py-4 flex items-center gap-4">
                <img
                  src={product.imageUrl}
                  alt={product.name}
                  referrerPolicy="no-referrer"
                  onClick={() => {
                    onClose();
                    onSelectProduct(product);
                  }}
                  className="w-20 h-16 object-cover rounded-lg bg-[#F4F4F5] cursor-pointer"
                />
                <div className="flex-1 min-w-0">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onSelectProduct(product);
                    }}
                    className="text-sm font-semibold text-neutral-950 hover:underline truncate block text-left cursor-pointer"
                  >
                    {product.name}
                  </button>
                  <p className="font-mono tabular-nums text-xs text-neutral-600 mt-0.5">
                    {formatPKR(product.price)}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      void addToCart(
                        product,
                        product.sizes.includes('PK 9') ? 'PK 9' : product.sizes[0] ?? 'PK 9',
                        'Standard',
                        1,
                      );
                      onClose();
                    }}
                    className="h-9 px-3 rounded-lg bg-neutral-950 text-white text-xs font-medium hover:bg-neutral-800 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    <span>Add</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void toggleWishlist(product.id)}
                    aria-label={`Remove ${product.name}`}
                    className="w-9 h-9 rounded-lg border border-neutral-200 hover:border-red-300 text-neutral-500 hover:text-red-600 flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
