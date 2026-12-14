import { Heart, ShoppingBag } from 'lucide-react';
import { useState } from 'react';
import { useStore } from '../context/StoreContext.tsx';
import type { Product } from '../types/index.ts';
import { formatPKR, isLegacyCutoutImage } from '../utils/format.ts';

interface ProductCardProps {
  product: Product;
  onSelect: (product: Product) => void;
}

export function ProductCard({ product, onSelect }: ProductCardProps) {
  const { wishlistIds, toggleWishlist, addToCart } = useStore();
  const [imgFailed, setImgFailed] = useState(false);

  const isSaved = wishlistIds.includes(product.id);
  const displayImage = product.imageUrl;
  const isLegacyCutout = isLegacyCutoutImage(displayImage);

  return (
    <article className="group flex flex-col bg-white transition-transform duration-200 hover:-translate-y-0.5">
      <div className="relative aspect-[4/3] w-full bg-[#F4F4F5] rounded-xl overflow-hidden mb-3.5">
        <button
          type="button"
          onClick={() => onSelect(product)}
          className="w-full h-full block text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950"
          aria-label={`View ${product.name}`}
        >
          {!imgFailed ? (
            <img
              src={displayImage}
              alt={`${product.brand} ${product.name}`}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className={`w-full h-full transition-transform duration-300 group-hover:scale-[1.04] ${
                isLegacyCutout
                  ? 'object-contain p-3.5 mix-blend-multiply'
                  : 'object-cover object-center'
              }`}
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-6 bg-gradient-to-br from-neutral-100 to-neutral-200 text-neutral-500">
              <span className="font-display text-2xl font-bold tracking-tight text-neutral-800">{product.brand}</span>
              <span className="text-xs mt-1 text-neutral-500">{product.name}</span>
            </div>
          )}
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            void toggleWishlist(product.id);
          }}
          aria-label={isSaved ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
          className="absolute top-3 right-3 w-10 h-10 rounded-full bg-white/90 hover:bg-white flex items-center justify-center text-neutral-700 shadow-xs transition-colors cursor-pointer"
        >
          <Heart className={`w-4 h-4 transition-colors ${isSaved ? 'fill-red-600 text-red-600' : 'text-neutral-700'}`} />
        </button>
      </div>

      <div className="flex items-center gap-1.5 text-xs text-neutral-500 mb-1">
        <span className="truncate">{product.category}</span>
        <span aria-hidden="true">·</span>
        <span className={product.stock <= 0 ? 'text-red-600 font-medium' : 'text-neutral-500'}>
          {product.stock <= 0 ? 'Sold Out' : product.tag}
        </span>
      </div>

      <button
        type="button"
        onClick={() => onSelect(product)}
        className="text-left text-base font-semibold text-neutral-950 hover:underline underline-offset-4 truncate cursor-pointer"
      >
        {product.name}
      </button>

      <div className="mt-2 pt-1 flex items-center justify-between gap-2">
        <div className="flex items-baseline gap-2 min-w-0">
          <span className="font-mono tabular-nums text-[15px] font-semibold text-neutral-900">
            {formatPKR(product.price)}
          </span>
          {product.originalPrice && (
            <span className="font-mono tabular-nums text-xs text-neutral-400 line-through">
              {formatPKR(product.originalPrice)}
            </span>
          )}
        </div>

        <button
          type="button"
          disabled={product.stock <= 0}
          onClick={() =>
            void addToCart(
              product,
              product.sizes.includes('PK 9') ? 'PK 9' : product.sizes[0] ?? 'PK 9',
              'Standard',
              1,
            )
          }
          title="Quick add PK 9 to bag"
          aria-label={`Quick add ${product.name} to bag`}
          className="h-9 w-9 rounded-lg bg-neutral-950 text-white hover:bg-neutral-800 disabled:bg-neutral-200 disabled:text-neutral-400 flex items-center justify-center transition-colors cursor-pointer shrink-0"
        >
          <ShoppingBag className="w-4 h-4" />
        </button>
      </div>
    </article>
  );
}
