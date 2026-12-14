import { Check, Heart, ShoppingBag, Star, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext.tsx';
import { useStore } from '../context/StoreContext.tsx';
import type { Product } from '../types/index.ts';
import { formatPKR, isLegacyCutoutImage } from '../utils/format.ts';

interface ProductDetailModalProps {
  product: Product | null;
  onClose: () => void;
  onBuyNow?: (product: Product, size: string) => Promise<boolean> | boolean;
}

export function ProductDetailModal({ product, onClose, onBuyNow }: ProductDetailModalProps) {
  const { user } = useAuth();
  const { addToCart, wishlistIds, toggleWishlist } = useStore();
  const [selectedSize, setSelectedSize] = useState<string>(user?.preferredSize || 'PK 9');
  const [adding, setAdding] = useState(false);
  const [buying, setBuying] = useState(false);

  useEffect(() => {
    setSelectedSize(user?.preferredSize || 'PK 9');
  }, [product?.id, user?.preferredSize]);

  if (!product) return null;

  const isSaved = wishlistIds.includes(product.id);
  const displayImage = product.imageUrl;
  const isLegacyCutout = isLegacyCutoutImage(displayImage);
  const resolvedSize = product.sizes.includes(selectedSize) ? selectedSize : product.sizes[0] ?? 'PK 9';

  const handleAdd = async () => {
    setAdding(true);
    try {
      const added = await addToCart(product, resolvedSize, 'Standard', 1);
      if (added) onClose();
    } finally {
      setAdding(false);
    }
  };

  const handleBuyNow = async () => {
    setBuying(true);
    try {
      const added = onBuyNow
        ? await onBuyNow(product, resolvedSize)
        : await addToCart(product, resolvedSize, 'Standard', 1);
      if (added) onClose();
    } finally {
      setBuying(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={product.name}
      onClick={onClose}
    >
      <div
        className="bg-white w-full max-w-4xl rounded-2xl overflow-hidden shadow-2xl grid grid-cols-1 md:grid-cols-2 relative my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close product details"
          className="absolute top-4 right-4 z-10 w-10 h-10 rounded-full bg-white/90 hover:bg-neutral-100 flex items-center justify-center text-neutral-700 transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Sticky studio photography */}
        <div className="bg-[#F4F4F5] p-6 flex flex-col justify-between min-h-[320px]">
          <div className="flex items-center justify-between text-xs text-neutral-500">
            <span className="font-medium">{product.brand}</span>
            <span className="font-mono tabular-nums">{product.tag}</span>
          </div>
          <div className="my-auto py-4">
            <img
              src={displayImage}
              alt={product.name}
              referrerPolicy="no-referrer"
              className={`w-full aspect-[4/3] rounded-xl ${
                isLegacyCutout ? 'object-contain p-3 mix-blend-multiply' : 'object-cover object-center'
              }`}
            />
          </div>
          <div className="flex items-center gap-2 text-xs text-neutral-600">
            <Check className="w-3.5 h-3.5 text-neutral-900" />
            <span>Authenticity verified · Free Pakistan delivery over Rs. 15,000</span>
          </div>
        </div>

        {/* Contiguous purchase module */}
        <div className="p-6 sm:p-8 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs text-neutral-500 mb-2">
              <span>{product.category}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-neutral-900 font-medium">
                <Star className="w-3.5 h-3.5 fill-neutral-900" />
                <span className="font-mono tabular-nums">{product.rating.toFixed(1)}</span>
                <span className="text-neutral-500 font-normal">({product.reviewsCount})</span>
              </span>
            </div>

            <h2 className="font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-tight text-neutral-950">
              {product.name}
            </h2>

            <div className="flex items-baseline gap-3 mt-2">
              <span className="font-mono tabular-nums text-2xl font-bold text-neutral-950">
                {formatPKR(product.price)}
              </span>
              {product.originalPrice && (
                <span className="font-mono tabular-nums text-sm text-neutral-400 line-through">
                  {formatPKR(product.originalPrice)}
                </span>
              )}
              <span className={`ml-auto text-xs font-medium ${product.stock > 5 ? 'text-neutral-600' : 'text-red-600'}`}>
                {product.stock > 0 ? `${product.stock} pairs in stock` : 'Out of stock'}
              </span>
            </div>

            <p className="text-sm text-neutral-600 leading-relaxed mt-4">{product.description}</p>

            {/* Size selector */}
            <div className="mt-6">
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="font-semibold text-neutral-900">Select Pakistan Size (PK)</span>
                <span className="text-neutral-500">True to size</span>
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                {product.sizes.map((size) => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => setSelectedSize(size)}
                    className={`h-10 rounded-lg border text-xs font-mono tabular-nums font-medium transition-colors cursor-pointer ${
                      resolvedSize === size
                        ? 'bg-neutral-950 text-white border-neutral-950'
                        : 'bg-white text-neutral-800 border-neutral-200 hover:border-neutral-950'
                    }`}
                  >
                    {size}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-8 pt-4 border-t border-neutral-200 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={product.stock <= 0 || buying || adding}
              onClick={handleBuyNow}
              className="flex-1 min-w-[140px] h-12 rounded-xl bg-neutral-950 text-white hover:bg-neutral-800 disabled:bg-neutral-300 font-medium text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <span>{product.stock <= 0 ? 'Out of Stock' : buying ? 'Opening Checkout...' : `Buy Now · ${formatPKR(product.price)}`}</span>
            </button>
            <button
              type="button"
              disabled={product.stock <= 0 || adding || buying}
              onClick={handleAdd}
              className="h-12 px-4 rounded-xl border border-neutral-300 text-neutral-950 hover:border-neutral-950 disabled:border-neutral-200 disabled:text-neutral-400 font-medium text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>{adding ? 'Adding...' : 'Add to Bag'}</span>
            </button>
            <button
              type="button"
              onClick={() => void toggleWishlist(product.id)}
              aria-label="Toggle wishlist"
              className="h-12 w-12 rounded-xl border border-neutral-200 hover:border-neutral-950 flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <Heart className={`w-5 h-5 ${isSaved ? 'fill-red-600 text-red-600' : 'text-neutral-700'}`} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
