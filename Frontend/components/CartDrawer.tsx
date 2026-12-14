import { ArrowRight, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import { formatPKR } from '../utils/format.ts';

interface CartDrawerProps {
  onProceedToCheckout: () => void;
}

export function CartDrawer({ onProceedToCheckout }: CartDrawerProps) {
  const { items, subtotal, cartCount, isCartOpen, setIsCartOpen, updateQuantity, removeItem } = useStore();

  if (!isCartOpen) return null;

  const freeShippingThreshold = 15000;
  const remainingForFreeShipping = Math.max(0, freeShippingThreshold - subtotal);
  const shippingFee = subtotal === 0 || subtotal >= freeShippingThreshold ? 0 : 350;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-xs" onClick={() => setIsCartOpen(false)}>
      <aside
        className="w-full max-w-md bg-white h-full flex flex-col shadow-2xl"
        role="dialog"
        aria-modal="true"
        aria-label="Shopping Bag"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-5 border-b border-neutral-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-neutral-950" />
            <h2 className="font-display text-2xl font-extrabold uppercase tracking-tight text-neutral-950">
              Your Bag
            </h2>
            <span className="font-mono tabular-nums text-xs text-neutral-500">({cartCount})</span>
          </div>
          <button
            type="button"
            onClick={() => setIsCartOpen(false)}
            aria-label="Close bag"
            className="w-9 h-9 rounded-lg hover:bg-neutral-100 flex items-center justify-center text-neutral-600 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-6 py-3 bg-neutral-50 border-b border-neutral-200 text-xs text-neutral-700">
          {subtotal >= freeShippingThreshold ? (
            <span className="font-medium text-neutral-950">You unlocked complimentary Pakistan delivery.</span>
          ) : (
            <span>
              Add <span className="font-mono tabular-nums font-semibold">{formatPKR(remainingForFreeShipping)}</span> more for free delivery across Pakistan.
            </span>
          )}
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4 divide-y divide-neutral-200">
          {items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-16">
              <ShoppingBag className="w-10 h-10 text-neutral-300 mb-3" />
              <p className="text-base font-semibold text-neutral-900">Your bag is empty</p>
              <p className="text-sm text-neutral-500 mt-1 max-w-xs">
                Explore the collection to add sneakers in your Pakistan size.
              </p>
              <button
                type="button"
                onClick={() => setIsCartOpen(false)}
                className="mt-5 px-5 py-2.5 rounded-full bg-neutral-950 text-white text-xs font-medium hover:bg-neutral-800 transition-colors cursor-pointer"
              >
                Continue Shopping
              </button>
            </div>
          ) : (
            items.map((item) => (
              <div key={item.id} className="py-4 flex gap-4">
                <div className="w-24 h-20 rounded-lg bg-[#F4F4F5] overflow-hidden shrink-0">
                  <img
                    src={item.imageUrl}
                    alt={item.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-semibold text-neutral-950 truncate">{item.name}</h3>
                    <button
                      type="button"
                      onClick={() => void removeItem(item.id)}
                      aria-label={`Remove ${item.name}`}
                      className="text-neutral-400 hover:text-red-600 p-1 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <p className="text-xs text-neutral-500 mt-0.5">
                    Size: {item.size}
                  </p>
                  <div className="mt-3 flex items-center justify-between">
                    <div className="inline-flex items-center border border-neutral-200 rounded-lg">
                      <button
                        type="button"
                        onClick={() => void updateQuantity(item.id, item.quantity - 1)}
                        aria-label="Decrease quantity"
                        className="w-7 h-7 flex items-center justify-center text-neutral-600 hover:text-neutral-950 cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-8 text-center font-mono tabular-nums text-xs font-medium">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => void updateQuantity(item.id, item.quantity + 1)}
                        aria-label="Increase quantity"
                        className="w-7 h-7 flex items-center justify-center text-neutral-600 hover:text-neutral-950 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <span className="font-mono tabular-nums text-sm font-semibold text-neutral-950">
                      {formatPKR(item.price * item.quantity)}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {items.length > 0 && (
          <div className="p-6 border-t border-neutral-200 bg-neutral-50 space-y-4">
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-neutral-600">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums font-medium text-neutral-900">{formatPKR(subtotal)}</span>
              </div>
              <div className="flex justify-between text-neutral-600">
                <span>Delivery (Pakistan)</span>
                <span className="font-mono tabular-nums font-medium text-neutral-900">
                  {shippingFee === 0 ? 'FREE' : formatPKR(shippingFee)}
                </span>
              </div>
              <div className="flex justify-between text-base font-semibold text-neutral-950 pt-2 border-t border-neutral-200">
                <span>Estimated Total</span>
                <span className="font-mono tabular-nums">{formatPKR(subtotal + shippingFee)}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setIsCartOpen(false);
                onProceedToCheckout();
              }}
              className="w-full h-12 rounded-xl bg-neutral-950 text-white hover:bg-neutral-800 text-sm font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <span>Checkout</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
