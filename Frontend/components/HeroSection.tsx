import { ArrowRight } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import type { Product } from '../types/index.ts';
import { formatPKR, isLegacyCutoutImage } from '../utils/format.ts';

interface HeroSectionProps {
  featuredSlides: Product[];
  onShopCollection: () => void;
  onSelectProduct: (product: Product) => void;
}

export function HeroSection({ featuredSlides, onShopCollection, onSelectProduct }: HeroSectionProps) {
  const [activeIndex, setActiveIndex] = useState(0);

  const fallbackSlides: Array<{ name: string; price: number; imageUrl: string }> = [
    {
      name: 'Air Jordan 4 Retro',
      price: 32500,
      imageUrl: '/src/assets/images/hero_jordan_sneaker_1796912350906.jpg',
    },
    {
      name: 'Nike Vomero 5',
      price: 27500,
      imageUrl: '/src/assets/images/sneaker_tech_runner_1796912352531.jpg',
    },
    {
      name: "Nike Air Force 1 '07",
      price: 18500,
      imageUrl: '/src/assets/images/sneaker_low_court_1796912352224.jpg',
    },
  ];

  const slides = featuredSlides.length >= 3 ? featuredSlides.slice(0, 3) : fallbackSlides;
  const activeSlide = slides[activeIndex] ?? slides[0];
  const matchedProduct = featuredSlides[activeIndex];

  return (
    <section id="top" className="bg-[#F5F5F5] border-b border-neutral-200/70 overflow-hidden">
      <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-4 items-center min-h-[460px] lg:min-h-[530px]">
          {/* Left editorial column */}
          <div className="lg:col-span-5 flex flex-col justify-center z-10">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-neutral-500 mb-3">
              The Next Step
            </p>
            <h1 className="font-display text-6xl sm:text-7xl xl:text-[88px] font-extrabold uppercase tracking-tight leading-[0.89] text-balance">
              <span className="text-neutral-950 block">BUILT</span>
              <span className="text-neutral-950 block">FOR WHAT&apos;S</span>
              <span className="text-neutral-500 block">NEXT</span>
            </h1>
            <p className="mt-5 text-sm sm:text-base text-neutral-500 leading-relaxed max-w-sm">
              Premium sneakers for those who move differently. Style, comfort and performance in every step.
            </p>

            <div className="mt-7">
              <button
                type="button"
                onClick={onShopCollection}
                className="h-11 px-7 rounded-full bg-neutral-950 text-white hover:bg-neutral-800 text-xs sm:text-sm font-medium inline-flex items-center gap-2.5 transition-colors cursor-pointer whitespace-nowrap shadow-sm"
              >
                <span>Shop Collection</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-9 flex items-center gap-3.5">
              <div className="flex -space-x-2.5">
                {['AK', 'MJ', 'SR', 'DN'].map((initials, idx) => (
                  <div
                    key={initials}
                    className={`w-9 h-9 rounded-full border-2 border-[#F5F5F5] flex items-center justify-center text-[11px] font-semibold ${
                      idx % 2 === 0 ? 'bg-neutral-900 text-white' : 'bg-neutral-300 text-neutral-900'
                    }`}
                  >
                    {initials}
                  </div>
                ))}
              </div>
              <div className="leading-tight">
                <p className="text-xs font-bold text-neutral-950 font-mono tabular-nums">10K+</p>
                <p className="text-[11px] text-neutral-500">Happy Customers</p>
              </div>
            </div>
          </div>

          {/* Center-right floating sneaker */}
          <div className="lg:col-span-5 flex items-center justify-center relative">
            <div
              aria-hidden="true"
              className="absolute inset-4 rounded-full bg-radial from-white/90 via-white/30 to-transparent pointer-events-none"
            />
            <AnimatePresence mode="wait">
              <motion.img
                key={activeSlide.imageUrl + activeIndex}
                src={activeSlide.imageUrl}
                alt={activeSlide.name}
                referrerPolicy="no-referrer"
                initial={{ opacity: 0, y: 8, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -8, scale: 0.98 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                onClick={() => {
                  if (matchedProduct) onSelectProduct(matchedProduct);
                }}
                className={`relative z-10 w-full max-w-[540px] aspect-[4/3] cursor-pointer transition-transform duration-300 hover:scale-[1.03] lg:scale-105 ${
                  isLegacyCutoutImage(activeSlide.imageUrl)
                    ? 'object-contain mix-blend-multiply drop-shadow-[0_24px_30px_rgba(0,0,0,0.12)]'
                    : 'object-cover rounded-2xl shadow-lg'
                }`}
              />
            </AnimatePresence>
          </div>

          {/* Far-right vertical controls rail */}
          <div className="lg:col-span-2 flex lg:flex-col items-center lg:items-end justify-between lg:justify-end lg:h-full py-2 gap-8 z-10">
            {/* Vertical angle/slide thumbnails */}
            <div className="flex lg:flex-col items-center gap-2.5">
              {slides.map((slide, idx) => (
                <button
                  key={slide.name}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  aria-label={`Preview ${slide.name}`}
                  className={`w-16 h-13 rounded-lg overflow-hidden border bg-white p-1 transition-all cursor-pointer ${
                    idx === activeIndex
                      ? 'border-neutral-950 shadow-xs'
                      : 'border-neutral-200/80 opacity-65 hover:opacity-100'
                  }`}
                >
                  <img
                    src={slide.imageUrl}
                    alt={slide.name}
                    referrerPolicy="no-referrer"
                    className={`w-full h-full ${
                      isLegacyCutoutImage(slide.imageUrl)
                        ? 'object-contain mix-blend-multiply'
                        : 'object-cover rounded'
                    }`}
                  />
                </button>
              ))}
            </div>

            {/* Bottom caption + circular arrow */}
            <div className="flex items-center gap-3">
              <div className="text-right">
                <p className="text-xs font-semibold text-neutral-950 whitespace-nowrap">{activeSlide.name}</p>
                <p className="font-mono tabular-nums text-xs font-medium text-neutral-600">
                  {formatPKR(activeSlide.price)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (matchedProduct) {
                    onSelectProduct(matchedProduct);
                  } else {
                    onShopCollection();
                  }
                }}
                aria-label={`Inspect ${activeSlide.name}`}
                className="w-10 h-10 rounded-full bg-neutral-950 text-white hover:bg-neutral-800 flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
