import { Heart, Menu, Search, ShoppingBag, ShieldCheck, User as UserIcon, X } from 'lucide-react';
import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext.tsx';
import { useStore } from '../context/StoreContext.tsx';

interface HeaderProps {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onNavigateSection: (sectionId: string) => void;
  onOpenAuth: () => void;
  onOpenWishlist: () => void;
  onOpenTrackOrder: () => void;
  onOpenAdmin: () => void;
}

export function Header({
  searchQuery,
  onSearchChange,
  onNavigateSection,
  onOpenAuth,
  onOpenWishlist,
  onOpenTrackOrder,
  onOpenAdmin,
}: HeaderProps) {
  const { user, isAuthenticated, isAdmin } = useAuth();
  const { cartCount, wishlistIds, setIsCartOpen } = useStore();
  const [promoVisible, setPromoVisible] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleMobileNav = (sectionId: string) => {
    setMobileMenuOpen(false);
    onNavigateSection(sectionId);
  };

  return (
    <div className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-neutral-200">
      {promoVisible && (
        <div className="bg-neutral-950 text-white h-8 px-4 flex items-center justify-center relative text-[11px] tracking-wider uppercase font-medium">
          <p className="truncate pr-8 text-center">
            Free delivery across Pakistan over Rs. 15,000 &nbsp;·&nbsp; Cash on Delivery available &nbsp;·&nbsp; Limited edition drops
          </p>
          <button
            type="button"
            onClick={() => setPromoVisible(false)}
            aria-label="Dismiss announcement"
            className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-white p-1 transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <header className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6 lg:gap-8">
        {/* Zone 1: Single-element brand wordmark + mobile menu button */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label="Toggle navigation menu"
            className="lg:hidden h-10 w-10 rounded-lg flex items-center justify-center text-neutral-800 hover:bg-neutral-100 cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="font-display text-3xl font-extrabold tracking-tight text-neutral-950 whitespace-nowrap shrink-0"
          >
            KICKS.
          </a>
        </div>

        {/* Zone 2: Concise single-line navigation */}
        <nav className="hidden lg:flex items-center gap-7 text-sm font-medium text-neutral-600">
          <button
            type="button"
            onClick={() => onNavigateSection('catalog')}
            className="hover:text-neutral-950 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Shop
          </button>
          <button
            type="button"
            onClick={() => onNavigateSection('collections')}
            className="hover:text-neutral-950 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Collections
          </button>
          <button
            type="button"
            onClick={() => onNavigateSection('new-arrivals')}
            className="hover:text-neutral-950 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            New In
          </button>
          <button
            type="button"
            onClick={() => onNavigateSection('about')}
            className="hover:text-neutral-950 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            About
          </button>
          <button
            type="button"
            onClick={onOpenTrackOrder}
            className="hover:text-neutral-950 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Track Order
          </button>
        </nav>

        {/* Zone 3: Search + Account + Wishlist + Bag */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <div className="relative hidden md:block w-52 lg:w-60">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search sneakers..."
              aria-label="Search sneakers"
              className="w-full h-9 pl-9 pr-3.5 text-sm bg-neutral-100 border border-transparent rounded-full text-neutral-900 placeholder:text-neutral-500 focus:bg-white focus:border-neutral-300 focus:outline-none transition-colors"
            />
          </div>

          {isAdmin && (
            <button
              type="button"
              onClick={onOpenAdmin}
              title="Open Protected Admin Portal"
              aria-label="Admin Portal"
              className="h-10 px-2.5 rounded-lg flex items-center gap-1.5 text-xs font-medium bg-neutral-950 text-white hover:bg-neutral-800 transition-colors cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span className="hidden xl:inline whitespace-nowrap">Admin Portal</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenAuth}
            aria-label={isAuthenticated ? 'Account profile' : 'Sign in'}
            className="h-10 px-2.5 rounded-lg flex items-center gap-2 text-xs font-medium text-neutral-700 hover:bg-neutral-100 hover:text-neutral-950 transition-colors cursor-pointer"
          >
            {isAuthenticated && user ? (
              user.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt={user.name}
                  referrerPolicy="no-referrer"
                  className="w-7 h-7 rounded-full object-cover border border-neutral-300 shrink-0"
                />
              ) : (
                <span className="w-7 h-7 rounded-full bg-neutral-950 text-white text-[11px] font-semibold flex items-center justify-center shrink-0">
                  {user.name.trim().slice(0, 2).toUpperCase()}
                </span>
              )
            ) : (
              <UserIcon className="w-4 h-4 shrink-0" />
            )}
            <span className="hidden sm:inline whitespace-nowrap max-w-[96px] truncate">
              {isAuthenticated && user ? user.name.split(' ')[0] : 'Sign In'}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenWishlist}
            aria-label="Wishlist"
            className="relative h-10 w-10 rounded-lg flex items-center justify-center text-neutral-700 hover:bg-neutral-100 hover:text-neutral-950 transition-colors cursor-pointer"
          >
            <Heart className="w-4 h-4" />
            {wishlistIds.length > 0 && (
              <span className="absolute top-1 right-1 min-w-[16px] h-[16px] px-1 rounded-full bg-neutral-950 text-white text-[10px] font-mono tabular-nums flex items-center justify-center">
                {wishlistIds.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setIsCartOpen(true)}
            aria-label="Open shopping bag"
            className="relative h-10 px-3 rounded-full bg-neutral-950 text-white hover:bg-neutral-800 flex items-center gap-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <ShoppingBag className="w-4 h-4" />
            <span className="font-mono tabular-nums">{cartCount}</span>
          </button>
        </div>
      </header>

      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-neutral-200 bg-white px-4 py-4 space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search sneakers..."
              aria-label="Search sneakers mobile"
              className="w-full h-10 pl-9 pr-3.5 text-sm bg-neutral-100 rounded-full text-neutral-900 placeholder:text-neutral-500 focus:outline-none"
            />
          </div>
          <nav className="grid grid-cols-2 gap-2 text-sm font-medium text-neutral-700">
            <button
              type="button"
              onClick={() => handleMobileNav('catalog')}
              className="text-left px-3 py-2.5 rounded-lg hover:bg-neutral-100 cursor-pointer"
            >
              Shop
            </button>
            <button
              type="button"
              onClick={() => handleMobileNav('collections')}
              className="text-left px-3 py-2.5 rounded-lg hover:bg-neutral-100 cursor-pointer"
            >
              Collections
            </button>
            <button
              type="button"
              onClick={() => handleMobileNav('new-arrivals')}
              className="text-left px-3 py-2.5 rounded-lg hover:bg-neutral-100 cursor-pointer"
            >
              New In
            </button>
            <button
              type="button"
              onClick={() => handleMobileNav('about')}
              className="text-left px-3 py-2.5 rounded-lg hover:bg-neutral-100 cursor-pointer"
            >
              About
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenTrackOrder();
              }}
              className="text-left px-3 py-2.5 rounded-lg hover:bg-neutral-100 col-span-2 cursor-pointer"
            >
              Track Order
            </button>
          </nav>
        </div>
      )}
    </div>
  );
}
