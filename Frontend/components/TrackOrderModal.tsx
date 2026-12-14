import { PackageSearch, Search, X } from 'lucide-react';
import React, { useState } from 'react';
import { apiRequest } from '../services/api.ts';
import type { OrderItem } from '../types/index.ts';
import { formatPKDate, formatPKR } from '../utils/format.ts';

interface TrackedOrder {
  orderNumber: string;
  status: string;
  city: string;
  paymentMethod: 'cod' | 'card';
  subtotalAmount: number;
  discountAmount: number;
  shippingAmount: number;
  totalAmount: number;
  createdAt: string;
  items: OrderItem[];
}

interface TrackOrderModalProps {
  isOpen: boolean;
  initialOrderNumber?: string;
  onClose: () => void;
}

export function TrackOrderModal({ isOpen, initialOrderNumber = '', onClose }: TrackOrderModalProps) {
  const [query, setQuery] = useState(initialOrderNumber);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [order, setOrder] = useState<TrackedOrder | null>(null);

  if (!isOpen) return null;

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = query.trim().toUpperCase();
    if (!cleaned) return;
    setLoading(true);
    setError(null);
    setOrder(null);
    try {
      const res = await apiRequest<{ order: TrackedOrder }>(`/api/orders/track/${encodeURIComponent(cleaned)}`);
      setOrder(res.order);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Order not found.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Track Order"
      onClick={onClose}
    >
      <div
        className="bg-white w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-neutral-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <PackageSearch className="w-5 h-5 text-neutral-950" />
            <h2 className="font-display text-2xl font-extrabold uppercase tracking-tight text-neutral-950">
              Track Order
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close order tracking"
            className="w-9 h-9 rounded-lg hover:bg-neutral-100 flex items-center justify-center text-neutral-600 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <form onSubmit={handleTrack} className="flex gap-2">
            <input
              required
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Enter order number (e.g. KICKS-1042)"
              className="flex-1 h-11 px-3.5 rounded-xl border border-neutral-300 text-sm font-mono uppercase focus:border-neutral-950 focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading}
              className="h-11 px-5 rounded-xl bg-neutral-950 text-white hover:bg-neutral-800 text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
            >
              <Search className="w-4 h-4" />
              <span>{loading ? 'Checking...' : 'Track'}</span>
            </button>
          </form>

          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}

          {order && (
            <div className="p-4 rounded-xl bg-neutral-50 border border-neutral-200 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-mono tabular-nums text-sm font-bold text-neutral-950">{order.orderNumber}</p>
                  <p className="text-xs text-neutral-500">
                    Destination: {order.city} · {formatPKDate(order.createdAt)} (PKT)
                  </p>
                </div>
                <span className="text-xs font-semibold text-neutral-950 bg-white px-2.5 py-1 rounded-md border border-neutral-200">
                  {order.status}
                </span>
              </div>
              <div className="border-t border-neutral-200 pt-3 space-y-2">
                {order.items.map((item) => (
                  <div key={item.id} className="flex justify-between text-xs">
                    <span className="text-neutral-700">
                      {item.quantity}x {item.productName} ({item.size})
                    </span>
                    <span className="font-mono tabular-nums font-medium">
                      {formatPKR(item.unitPrice * item.quantity)}
                    </span>
                  </div>
                ))}
              </div>
              <div className="border-t border-neutral-200 pt-2 flex justify-between text-sm font-semibold text-neutral-950">
                <span>Order Total</span>
                <span className="font-mono tabular-nums">{formatPKR(order.totalAmount)}</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
