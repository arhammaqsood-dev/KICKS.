import mongoose from 'mongoose';
import { ensureMinSequence } from '../models/Counter.ts';
import { Product } from '../models/Product.ts';

mongoose.set('sanitizeFilter', true);

let lastDbError: string | null = null;
let connectingPromise: Promise<void> | null = null;

export function isDatabaseConnected(): boolean {
  return mongoose.connection.readyState === 1;
}

export function getDatabaseStatus() {
  const uriConfigured = Boolean(process.env.MONGODB_URI && process.env.MONGODB_URI.trim().length > 0);
  return {
    connected: isDatabaseConnected(),
    uriConfigured,
    error: lastDbError,
  };
}

const PK_SIZES = ['PK 6', 'PK 7', 'PK 7.5', 'PK 8', 'PK 8.5', 'PK 9', 'PK 9.5', 'PK 10', 'PK 11'];

const IMG = {
  jordanBlackWhite: '/src/assets/images/hero_jordan_sneaker_1796912350906.jpg',
  jordanPureWhite: '/src/assets/images/jordan_pure_white_1796918460563.jpg',
  jordanTripleBlack: '/src/assets/images/jordan_triple_black_1796918460676.jpg',
  jordan1Chicago: '/src/assets/images/jordan_1_high_chicago_1796919589388.jpg',
  courtPureWhite: '/src/assets/images/court_pure_white_1796918460072.jpg',
  courtBlackWhite: '/src/assets/images/sneaker_low_court_1796912352224.jpg',
  courtTripleBlack: '/src/assets/images/court_triple_black_1796918462454.jpg',
  sambaClassic: '/src/assets/images/adidas_samba_classic_1796919590153.jpg',
  campusGreen: '/src/assets/images/adidas_campus_suede_1796919633549.jpg',
  nb530Silver: '/src/assets/images/sneaker_tech_runner_1796912352531.jpg',
  nb9060Cream: '/src/assets/images/new_balance_9060_cream_1796919591776.jpg',
  vomeroOlive: '/src/assets/images/nike_vomero_olive_runner_1796919592792.jpg',
  asicsKayanoNavy: '/src/assets/images/asics_gel_kayano_navy_1796919634690.jpg',
  airMax90Infrared: '/src/assets/images/nike_air_max_90_1796919635265.jpg',
  converseHigh: '/src/assets/images/converse_chuck_high_1796919635805.jpg',
  salomonTrail: '/src/assets/images/salomon_trail_xt6_1796919592285.jpg',
  acgTrail: '/src/assets/images/nike_acg_mountain_trail_1796919635407.jpg',
  metconGym: '/src/assets/images/nike_metcon_trainer_1796919635956.jpg',
};

export const CATALOG_PRODUCTS = [
  {
    id: 1,
    slug: 'air-jordan-4-retro-cement',
    name: 'Air Jordan 4 Retro',
    brand: 'Jordan Brand',
    category: 'Basketball Shoes',
    tag: 'Limited Edition',
    price: 32500,
    originalPrice: 36500,
    description:
      'Iconic 1989 court silhouette engineered with tumbled white leather, signature mesh netting, speckled cement wings, and visible Air cushioning.',
    imageUrl: IMG.jordanBlackWhite,
    colorways: [
      { name: 'Black / White', hex: '#27272A', accent: '#FFFFFF', imageUrl: IMG.jordanBlackWhite },
      { name: 'Pure White', hex: '#FFFFFF', accent: '#E4E4E7', imageUrl: IMG.jordanPureWhite },
      { name: 'Triple Black', hex: '#111111', accent: '#27272A', imageUrl: IMG.jordanTripleBlack },
    ],
    sizes: PK_SIZES,
    stock: 18,
    isFeatured: true,
    isBestSeller: true,
    isNewArrival: false,
    isLimitedEdition: true,
    rating: 4.9,
    reviewsCount: 312,
  },
  {
    id: 2,
    slug: 'air-jordan-1-retro-high',
    name: 'Air Jordan 1 Retro High',
    brand: 'Jordan Brand',
    category: 'High-Top Classics',
    tag: 'Limited Edition',
    price: 31500,
    originalPrice: null,
    description:
      'Heritage Chicago color-blocked full-grain leather high-top featuring padded ankle collar, Nike Air heel cushioning, and classic cupsole traction.',
    imageUrl: IMG.jordan1Chicago,
    colorways: [
      { name: 'Varsity Red / White', hex: '#B91C1C', accent: '#FFFFFF', imageUrl: IMG.jordan1Chicago },
      { name: 'Pure White', hex: '#FFFFFF', accent: '#E4E4E7', imageUrl: IMG.jordanPureWhite },
      { name: 'Triple Black', hex: '#111111', accent: '#27272A', imageUrl: IMG.jordanTripleBlack },
    ],
    sizes: PK_SIZES,
    stock: 14,
    isFeatured: true,
    isBestSeller: true,
    isNewArrival: false,
    isLimitedEdition: true,
    rating: 4.9,
    reviewsCount: 410,
  },
  {
    id: 3,
    slug: 'air-jordan-4-pure-money',
    name: 'Air Jordan 4 Pure Money',
    brand: 'Jordan Brand',
    category: 'Basketball Shoes',
    tag: 'New In',
    price: 34000,
    originalPrice: null,
    description:
      'Clean triple-white pebbled leather execution paired with tonal support wings, metallic lace eyelets, and sculpted Air sole.',
    imageUrl: IMG.jordanPureWhite,
    colorways: [
      { name: 'Pure White', hex: '#FFFFFF', accent: '#E4E4E7', imageUrl: IMG.jordanPureWhite },
      { name: 'Black / White', hex: '#27272A', accent: '#FFFFFF', imageUrl: IMG.jordanBlackWhite },
      { name: 'Triple Black', hex: '#111111', accent: '#27272A', imageUrl: IMG.jordanTripleBlack },
    ],
    sizes: PK_SIZES,
    stock: 15,
    isFeatured: false,
    isBestSeller: false,
    isNewArrival: true,
    isLimitedEdition: true,
    rating: 4.9,
    reviewsCount: 198,
  },
  {
    id: 4,
    slug: 'air-jordan-4-black-cat',
    name: 'Air Jordan 4 Black Cat',
    brand: 'Jordan Brand',
    category: 'Basketball Shoes',
    tag: 'Limited Edition',
    price: 35500,
    originalPrice: 38500,
    description:
      'Stealth matte-black nubuck and tonal netting silhouette built for sharp court lockdown and understated monochrome street presence.',
    imageUrl: IMG.jordanTripleBlack,
    colorways: [
      { name: 'Triple Black', hex: '#111111', accent: '#27272A', imageUrl: IMG.jordanTripleBlack },
      { name: 'Black / White', hex: '#27272A', accent: '#FFFFFF', imageUrl: IMG.jordanBlackWhite },
      { name: 'Pure White', hex: '#FFFFFF', accent: '#E4E4E7', imageUrl: IMG.jordanPureWhite },
    ],
    sizes: PK_SIZES,
    stock: 11,
    isFeatured: false,
    isBestSeller: true,
    isNewArrival: false,
    isLimitedEdition: true,
    rating: 5.0,
    reviewsCount: 264,
  },
  {
    id: 5,
    slug: 'nike-air-force-1-07',
    name: "Nike Air Force 1 '07",
    brand: 'Nike',
    category: 'Lifestyle Sneakers',
    tag: 'Best Seller',
    price: 18500,
    originalPrice: null,
    description:
      'The timeless hardwood legend updated with crisp full-grain white leather overlays, perforated toe box ventilation, and encapsulated Air sole.',
    imageUrl: IMG.courtPureWhite,
    colorways: [
      { name: 'Pure White', hex: '#FFFFFF', accent: '#E4E4E7', imageUrl: IMG.courtPureWhite },
      { name: 'Black / White', hex: '#27272A', accent: '#FFFFFF', imageUrl: IMG.courtBlackWhite },
      { name: 'Triple Black', hex: '#111111', accent: '#27272A', imageUrl: IMG.courtTripleBlack },
    ],
    sizes: PK_SIZES,
    stock: 44,
    isFeatured: true,
    isBestSeller: true,
    isNewArrival: false,
    isLimitedEdition: false,
    rating: 4.8,
    reviewsCount: 528,
  },
  {
    id: 6,
    slug: 'new-balance-9060-slate',
    name: 'New Balance 9060 Cream',
    brand: 'New Balance',
    category: 'Lifestyle Sneakers',
    tag: 'Best Seller',
    price: 25500,
    originalPrice: null,
    description:
      'Sculptural Y2K-inspired lifestyle runner in warm sand suede and cream mesh atop a dual-density ABZORB and SBS pod midsole.',
    imageUrl: IMG.nb9060Cream,
    colorways: [
      { name: 'Cream / Sand', hex: '#D6D3D1', accent: '#A8A29E', imageUrl: IMG.nb9060Cream },
      { name: 'Metallic Silver', hex: '#A1A1AA', accent: '#F5F5F4', imageUrl: IMG.nb530Silver },
      { name: 'Triple Black', hex: '#111111', accent: '#27272A', imageUrl: IMG.courtTripleBlack },
    ],
    sizes: PK_SIZES,
    stock: 22,
    isFeatured: true,
    isBestSeller: true,
    isNewArrival: false,
    isLimitedEdition: false,
    rating: 4.9,
    reviewsCount: 277,
  },
  {
    id: 7,
    slug: 'air-max-1-bred-drop',
    name: 'Nike Air Max 90 Infrared',
    brand: 'Nike',
    category: 'Lifestyle Sneakers',
    tag: 'Limited Edition',
    price: 28500,
    originalPrice: 32000,
    description:
      'Iconic 1990 runner crafted from wolf grey mesh, black mudguard, white leather overlays, and unmistakable crimson Infrared Air cushioning.',
    imageUrl: IMG.airMax90Infrared,
    colorways: [
      { name: 'Wolf Grey / Crimson', hex: '#EF4444', accent: '#E5E7EB', imageUrl: IMG.airMax90Infrared },
      { name: 'Pure White', hex: '#FFFFFF', accent: '#E4E4E7', imageUrl: IMG.courtPureWhite },
      { name: 'Triple Black', hex: '#111111', accent: '#27272A', imageUrl: IMG.courtTripleBlack },
    ],
    sizes: PK_SIZES,
    stock: 16,
    isFeatured: false,
    isBestSeller: false,
    isNewArrival: true,
    isLimitedEdition: true,
    rating: 4.9,
    reviewsCount: 187,
  },
  {
    id: 8,
    slug: 'new-balance-530-silver',
    name: 'New Balance 530 Silver',
    brand: 'New Balance',
    category: 'Running Shoes',
    tag: 'New In',
    price: 22500,
    originalPrice: null,
    description:
      'Heritage 2000s performance runner combining breathable open-cell mesh with metallic silver overlays and ABZORB midsole cushioning.',
    imageUrl: IMG.nb530Silver,
    colorways: [
      { name: 'Metallic Silver', hex: '#A1A1AA', accent: '#F5F5F4', imageUrl: IMG.nb530Silver },
      { name: 'Pure White', hex: '#FFFFFF', accent: '#E4E4E7', imageUrl: IMG.courtPureWhite },
      { name: 'Triple Black', hex: '#111111', accent: '#27272A', imageUrl: IMG.courtTripleBlack },
    ],
    sizes: PK_SIZES,
    stock: 32,
    isFeatured: true,
    isBestSeller: false,
    isNewArrival: true,
    isLimitedEdition: false,
    rating: 4.7,
    reviewsCount: 194,
  },
  {
    id: 9,
    slug: 'nike-vomero-5-metallic',
    name: 'Nike Zoom Vomero 5 Olive',
    brand: 'Nike',
    category: 'Running Shoes',
    tag: 'New In',
    price: 27500,
    originalPrice: null,
    description:
      'Layered olive green open mesh, charcoal suede, and TPU heel cage architecture built atop responsive dual Zoom Air cushioning.',
    imageUrl: IMG.vomeroOlive,
    colorways: [
      { name: 'Olive / Silver', hex: '#4D5D42', accent: '#D4D4D8', imageUrl: IMG.vomeroOlive },
      { name: 'Metallic Silver', hex: '#D4D4D8', accent: '#71717A', imageUrl: IMG.nb530Silver },
      { name: 'Triple Black', hex: '#111111', accent: '#27272A', imageUrl: IMG.courtTripleBlack },
    ],
    sizes: PK_SIZES,
    stock: 27,
    isFeatured: false,
    isBestSeller: false,
    isNewArrival: true,
    isLimitedEdition: false,
    rating: 4.9,
    reviewsCount: 145,
  },
  {
    id: 10,
    slug: 'asics-gel-kayano-14',
    name: 'Asics Gel-Kayano 14 Navy',
    brand: 'ASICS',
    category: 'Running Shoes',
    tag: 'New In',
    price: 26500,
    originalPrice: null,
    description:
      'Late-2000s technical runner featuring deep cobalt navy mesh, brushed chrome paneling, and visible GEL heel shock absorption.',
    imageUrl: IMG.asicsKayanoNavy,
    colorways: [
      { name: 'Cobalt Navy / Silver', hex: '#1E3A8A', accent: '#E5E7EB', imageUrl: IMG.asicsKayanoNavy },
      { name: 'Metallic Silver', hex: '#E7E5E4', accent: '#52525B', imageUrl: IMG.nb530Silver },
      { name: 'Pure White', hex: '#FFFFFF', accent: '#E4E4E7', imageUrl: IMG.courtPureWhite },
    ],
    sizes: PK_SIZES,
    stock: 20,
    isFeatured: false,
    isBestSeller: false,
    isNewArrival: true,
    isLimitedEdition: false,
    rating: 4.8,
    reviewsCount: 112,
  },
  {
    id: 11,
    slug: 'nike-dunk-low-monochrome',
    name: 'Nike Dunk Low Panda',
    brand: 'Nike',
    category: 'Casual Sneakers',
    tag: 'Best Seller',
    price: 20500,
    originalPrice: null,
    description:
      'Created for the hardwood and reimagined for daily wear with crisp black-and-white leather color-blocking and low-cut padded comfort.',
    imageUrl: IMG.courtBlackWhite,
    colorways: [
      { name: 'Black / White', hex: '#27272A', accent: '#FFFFFF', imageUrl: IMG.courtBlackWhite },
      { name: 'Pure White', hex: '#FFFFFF', accent: '#E4E4E7', imageUrl: IMG.courtPureWhite },
      { name: 'Triple Black', hex: '#111111', accent: '#27272A', imageUrl: IMG.courtTripleBlack },
    ],
    sizes: PK_SIZES,
    stock: 39,
    isFeatured: false,
    isBestSeller: true,
    isNewArrival: false,
    isLimitedEdition: false,
    rating: 4.8,
    reviewsCount: 641,
  },
  {
    id: 12,
    slug: 'adidas-samba-og-black',
    name: 'Adidas Samba OG Classic',
    brand: 'Adidas',
    category: 'Casual Sneakers',
    tag: 'Best Seller',
    price: 19500,
    originalPrice: null,
    description:
      'Indoor terrace icon crafted from crisp white leather, grey suede T-toe overlay, serrated black 3-Stripes, and low-profile gum rubber sole.',
    imageUrl: IMG.sambaClassic,
    colorways: [
      { name: 'Cloud White / Gum', hex: '#F4F4F5', accent: '#A16207', imageUrl: IMG.sambaClassic },
      { name: 'Triple Black', hex: '#111111', accent: '#27272A', imageUrl: IMG.courtTripleBlack },
      { name: 'Black / White', hex: '#3F3F46', accent: '#FFFFFF', imageUrl: IMG.courtBlackWhite },
    ],
    sizes: PK_SIZES,
    stock: 50,
    isFeatured: false,
    isBestSeller: true,
    isNewArrival: false,
    isLimitedEdition: false,
    rating: 4.8,
    reviewsCount: 389,
  },
  {
    id: 13,
    slug: 'adidas-campus-00s',
    name: 'Adidas Campus 00s Green',
    brand: 'Adidas',
    category: 'Skateboarding',
    tag: 'New In',
    price: 21500,
    originalPrice: null,
    description:
      'Chunky skate-inspired forest green suede upper with wide chalk-white laces, padded tongue, serrated 3-Stripes, and natural gum outsole.',
    imageUrl: IMG.campusGreen,
    colorways: [
      { name: 'Forest Green / Gum', hex: '#14532D', accent: '#D6D3D1', imageUrl: IMG.campusGreen },
      { name: 'Black / White', hex: '#3F3F46', accent: '#FFFFFF', imageUrl: IMG.courtBlackWhite },
      { name: 'Triple Black', hex: '#111111', accent: '#27272A', imageUrl: IMG.courtTripleBlack },
    ],
    sizes: PK_SIZES,
    stock: 36,
    isFeatured: false,
    isBestSeller: false,
    isNewArrival: true,
    isLimitedEdition: false,
    rating: 4.8,
    reviewsCount: 215,
  },
  {
    id: 14,
    slug: 'nike-dunk-sb-triple-black',
    name: 'Nike Dunk Low Triple Black',
    brand: 'Nike',
    category: 'Skateboarding',
    tag: 'Best Seller',
    price: 21000,
    originalPrice: null,
    description:
      'Stealth black suede and pebbled leather skate silhouette built with reinforced toe stitching, cushioned tongue, and grippy black cupsole.',
    imageUrl: IMG.courtTripleBlack,
    colorways: [
      { name: 'Triple Black', hex: '#111111', accent: '#27272A', imageUrl: IMG.courtTripleBlack },
      { name: 'Black / White', hex: '#27272A', accent: '#FFFFFF', imageUrl: IMG.courtBlackWhite },
      { name: 'Pure White', hex: '#FFFFFF', accent: '#E4E4E7', imageUrl: IMG.courtPureWhite },
    ],
    sizes: PK_SIZES,
    stock: 28,
    isFeatured: false,
    isBestSeller: true,
    isNewArrival: false,
    isLimitedEdition: false,
    rating: 4.8,
    reviewsCount: 174,
  },
  {
    id: 15,
    slug: 'converse-run-star-legacy',
    name: 'Converse Run Star High',
    brand: 'Converse',
    category: 'High-Top Classics',
    tag: 'New In',
    price: 21000,
    originalPrice: null,
    description:
      'Elevated monochrome heavy canvas high-top fused with contrast white stitching, rubber toe cap, and sculpted CX foam platform sole.',
    imageUrl: IMG.converseHigh,
    colorways: [
      { name: 'Black / Egret', hex: '#18181B', accent: '#F5F5F4', imageUrl: IMG.converseHigh },
      { name: 'Varsity Red / White', hex: '#B91C1C', accent: '#FFFFFF', imageUrl: IMG.jordan1Chicago },
      { name: 'Pure White', hex: '#FFFFFF', accent: '#E4E4E7', imageUrl: IMG.jordanPureWhite },
    ],
    sizes: PK_SIZES,
    stock: 29,
    isFeatured: false,
    isBestSeller: false,
    isNewArrival: true,
    isLimitedEdition: false,
    rating: 4.7,
    reviewsCount: 163,
  },
  {
    id: 16,
    slug: 'salomon-xt-6-trail',
    name: 'Salomon XT-6 GORE-TEX',
    brand: 'Salomon',
    category: 'Trail & Outdoor',
    tag: 'Limited Edition',
    price: 33500,
    originalPrice: 37000,
    description:
      'Weather-sealed charcoal technical trail runner engineered with SensiFit Quicklace system, Agile Chassis stability, and Mud Contagrip lugs.',
    imageUrl: IMG.salomonTrail,
    colorways: [
      { name: 'Charcoal / Slate', hex: '#27272A', accent: '#71717A', imageUrl: IMG.salomonTrail },
      { name: 'Desert / Terracotta', hex: '#B45309', accent: '#D6D3D1', imageUrl: IMG.acgTrail },
      { name: 'Olive / Silver', hex: '#4D5D42', accent: '#D4D4D8', imageUrl: IMG.vomeroOlive },
    ],
    sizes: PK_SIZES,
    stock: 16,
    isFeatured: false,
    isBestSeller: false,
    isNewArrival: true,
    isLimitedEdition: true,
    rating: 4.9,
    reviewsCount: 142,
  },
  {
    id: 17,
    slug: 'nike-acg-mountain-fly',
    name: 'Nike ACG Mountain Fly',
    brand: 'Nike ACG',
    category: 'Trail & Outdoor',
    tag: 'New In',
    price: 29500,
    originalPrice: null,
    description:
      'Built for northern trails and rugged terrain with water-repellent khaki ripstop, protective toe guard, and sticky terracotta mountain lugs.',
    imageUrl: IMG.acgTrail,
    colorways: [
      { name: 'Desert Sand / Terracotta', hex: '#C2410C', accent: '#D6D3D1', imageUrl: IMG.acgTrail },
      { name: 'Charcoal / Slate', hex: '#27272A', accent: '#71717A', imageUrl: IMG.salomonTrail },
      { name: 'Olive / Silver', hex: '#4D5D42', accent: '#D4D4D8', imageUrl: IMG.vomeroOlive },
    ],
    sizes: PK_SIZES,
    stock: 19,
    isFeatured: false,
    isBestSeller: false,
    isNewArrival: true,
    isLimitedEdition: false,
    rating: 4.8,
    reviewsCount: 96,
  },
  {
    id: 18,
    slug: 'nike-metcon-9-trainer',
    name: 'Nike Metcon 9 Obsidian',
    brand: 'Nike',
    category: 'Training & Gym',
    tag: 'Best Seller',
    price: 24500,
    originalPrice: null,
    description:
      'High-stability cross-training shoe equipped with a wide Hyperlift heel plate, breathable obsidian mesh, and wraparound rope-traction rubber.',
    imageUrl: IMG.metconGym,
    colorways: [
      { name: 'Obsidian / Titanium', hex: '#18181B', accent: '#71717A', imageUrl: IMG.metconGym },
      { name: 'Triple Black', hex: '#111111', accent: '#27272A', imageUrl: IMG.courtTripleBlack },
      { name: 'Pure White', hex: '#FFFFFF', accent: '#E4E4E7', imageUrl: IMG.courtPureWhite },
    ],
    sizes: PK_SIZES,
    stock: 31,
    isFeatured: false,
    isBestSeller: true,
    isNewArrival: false,
    isLimitedEdition: false,
    rating: 4.9,
    reviewsCount: 158,
  },
];

async function seedCatalogIfEmpty(): Promise<void> {
  const existingCount = await Product.countDocuments();
  if (existingCount === 0) {
    await Product.insertMany(CATALOG_PRODUCTS);
  } else {
    for (const item of CATALOG_PRODUCTS) {
      await Product.updateOne(
        { slug: item.slug },
        {
          $setOnInsert: item,
        },
        { upsert: true },
      );
    }
  }

  const topProduct = await Product.findOne().sort({ id: -1 }).select('id').lean();
  await ensureMinSequence('products', Math.max(CATALOG_PRODUCTS.length, topProduct?.id ?? 0));
}

export async function connectDatabase(): Promise<void> {
  if (isDatabaseConnected()) return;
  if (connectingPromise) return connectingPromise;

  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    lastDbError = 'MONGODB_URI is not configured yet.';
    console.warn('[KICKS.] MONGODB_URI not set — add MONGODB_URI in Settings > Secrets or .env to connect MongoDB.');
    return;
  }

  connectingPromise = (async () => {
    try {
      await mongoose.connect(uri, {
        dbName: process.env.MONGODB_DB_NAME?.trim() || 'kicks',
        serverSelectionTimeoutMS: 8000,
      });
      lastDbError = null;
      await seedCatalogIfEmpty();
      console.log('[KICKS.] Connected to MongoDB.');
    } catch (err) {
      lastDbError = err instanceof Error ? err.message : 'MongoDB connection failed.';
      console.error('[KICKS.] MongoDB connection failed:', lastDbError);
    } finally {
      connectingPromise = null;
    }
  })();

  return connectingPromise;
}
