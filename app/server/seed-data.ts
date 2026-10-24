// The fixed catalogue. Ids, prices, stock and timestamps are written out by hand
// so that every fresh database is identical. Nothing here depends on the clock.

export interface SeedVariant {
  label: string;
  color?: string;
  size?: string;
  stock: number;
}

export interface SeedProduct {
  slug: string;
  name: string;
  description: string;
  category: 'tents' | 'packs' | 'footwear' | 'cookware';
  /** Price in cents. */
  price: number;
  featured?: boolean;
  dailyDeal?: boolean;
  variants: SeedVariant[];
}

export const seedCategories = [
  { id: 'cat_tents', name: 'Tents', slug: 'tents' },
  { id: 'cat_packs', name: 'Packs', slug: 'packs' },
  { id: 'cat_footwear', name: 'Footwear', slug: 'footwear' },
  { id: 'cat_cookware', name: 'Cookware', slug: 'cookware' },
] as const;

const oneSize = (stock: number): SeedVariant[] => [{ label: 'One size', stock }];

const sizes = (list: Array<[string, number]>): SeedVariant[] =>
  list.map(([size, stock]) => ({ label: `Size ${size}`, size, stock }));

const colors = (list: Array<[string, number]>): SeedVariant[] =>
  list.map(([color, stock]) => ({ label: color, color, stock }));

// Cinder Trail Runner: 2 colours by 6 sizes. Ember in size 9 is sold out on purpose.
const cinderStock: Record<string, number[]> = {
  Ember: [6, 8, 0, 12, 9, 4],
  Graphite: [5, 10, 14, 11, 7, 3],
};
const cinderVariants: SeedVariant[] = Object.entries(cinderStock).flatMap(([color, stocks]) =>
  ['7', '8', '9', '10', '11', '12'].map((size, i) => ({
    label: `${color}, size ${size}`,
    color,
    size,
    stock: stocks[i]!,
  })),
);

/** Order matters: position N becomes prod_000N. */
export const seedProducts: SeedProduct[] = [
  // Tents
  {
    slug: 'ridgeline-2-tent',
    name: 'Ridgeline 2 Tent',
    description:
      'A two-person, three-season tent with two doors and two vestibules. Pitches in about five minutes with a single hubbed pole.',
    category: 'tents',
    price: 32900,
    featured: true,
    variants: colors([
      ['Moss', 14],
      ['Slate', 9],
    ]),
  },
  {
    slug: 'ridgeline-2-tent-footprint',
    name: 'Ridgeline 2 Tent Footprint',
    description:
      'A fitted groundsheet for the Ridgeline 2 Tent. Protects the tent floor from abrasion and adds a dry place to stand.',
    category: 'tents',
    price: 4500,
    variants: oneSize(40),
  },
  {
    slug: 'summit-expedition-four-season-tent',
    name: 'Summit Expedition Four-Season Mountaineering Tent with Vestibule',
    description:
      'A double-wall shelter for winter routes and exposed camps, with four crossing poles, snow flaps and a cooking vestibule.',
    category: 'tents',
    price: 64900,
    variants: oneSize(6),
  },
  {
    slug: 'alder-1-solo-tent',
    name: 'Alder 1 Solo Tent',
    description:
      'A one-person tent for fast overnight trips. Side entry, one vestibule, and room to sit up at the head end.',
    category: 'tents',
    price: 21900,
    variants: oneSize(18),
  },
  {
    slug: 'basecamp-4-family-tent',
    name: 'Basecamp 4 Family Tent',
    description:
      'A four-person tent with near-vertical walls and standing height at the centre. Built for car camping, not for carrying.',
    category: 'tents',
    price: 44900,
    featured: true,
    variants: oneSize(11),
  },
  {
    slug: 'drift-ultralight-tarp',
    name: 'Drift Ultralight Tarp',
    description:
      'A flat tarp with sixteen tie-out points. Pitch it as an A-frame, a lean-to or a storm shelter over a hammock.',
    category: 'tents',
    price: 12900,
    variants: oneSize(25),
  },
  // Packs
  {
    slug: 'tarn-45-pack',
    name: 'Tarn 45 Pack',
    description:
      'A 45-litre pack for weekend trips, with a floating lid, a stretch front pocket and an adjustable back panel.',
    category: 'packs',
    price: 18900,
    variants: oneSize(0),
  },
  {
    slug: 'tarn-65-pack',
    name: 'Tarn 65 Pack',
    description:
      'The larger Tarn, at 65 litres, for week-long trips. Adds a sleeping bag compartment and load-lifter straps.',
    category: 'packs',
    price: 23900,
    variants: sizes([
      ['S/M', 12],
      ['M/L', 8],
    ]),
  },
  {
    slug: 'scree-22-daypack',
    name: 'Scree 22 Daypack',
    description:
      'A 22-litre daypack with a hydration sleeve, a helmet-compatible top pocket and a ventilated mesh back.',
    category: 'packs',
    price: 8900,
    featured: true,
    variants: colors([
      ['Rust', 30],
      ['Pine', 22],
    ]),
  },
  {
    slug: 'wren-12-hip-pack',
    name: 'Wren 12 Hip Pack',
    description:
      'A 12-litre hip pack with two bottle holsters. Enough room for a shell, lunch and a first-aid kit.',
    category: 'packs',
    price: 4900,
    variants: oneSize(35),
  },
  {
    slug: 'portage-90-duffel',
    name: 'Portage 90 Duffel',
    description:
      'A 90-litre duffel in coated fabric with stowable shoulder straps. Sized for expedition loads and airline hold luggage.',
    category: 'packs',
    price: 15900,
    variants: oneSize(16),
  },
  {
    slug: 'pack-rain-cover',
    name: 'Pack Rain Cover',
    description:
      'An elasticated cover that fits packs from 40 to 70 litres. Packs into its own pocket when the weather clears.',
    category: 'packs',
    price: 2400,
    variants: oneSize(60),
  },
  // Footwear
  {
    slug: 'cinder-trail-runner',
    name: 'Cinder Trail Runner',
    description:
      'A trail running shoe with a rock plate and 5 mm lugs. Drains quickly after stream crossings.',
    category: 'footwear',
    price: 13900,
    featured: true,
    variants: cinderVariants,
  },
  {
    slug: 'granite-mid-hiking-boot',
    name: 'Granite Mid Hiking Boot',
    description:
      'A mid-height leather boot with a waterproof lining and a stiff midsole for carrying a loaded pack.',
    category: 'footwear',
    price: 19900,
    featured: true,
    variants: sizes([
      ['8', 7],
      ['9', 12],
      ['10', 10],
      ['11', 5],
    ]),
  },
  {
    slug: 'shale-approach-shoe',
    name: 'Shale Approach Shoe',
    description:
      'A low shoe with sticky rubber and to-the-toe lacing, for scrambling and the walk in to a climb.',
    category: 'footwear',
    price: 14900,
    variants: sizes([
      ['8', 6],
      ['9', 9],
      ['10', 9],
      ['11', 4],
    ]),
  },
  {
    slug: 'fjord-camp-sandal',
    name: 'Fjord Camp Sandal',
    description:
      'A light sandal for camp and river crossings. Three adjustment points and a toe guard.',
    category: 'footwear',
    price: 5900,
    variants: sizes([
      ['S', 15],
      ['M', 20],
      ['L', 13],
    ]),
  },
  {
    slug: 'merino-hiking-sock',
    name: 'Merino Hiking Sock',
    description:
      'A midweight merino-blend sock, cushioned under the heel and forefoot. Sold as a single pair.',
    category: 'footwear',
    price: 1800,
    variants: sizes([
      ['M', 48],
      ['L', 44],
    ]),
  },
  {
    slug: 'trail-gaiter',
    name: 'Trail Gaiter',
    description:
      'An ankle gaiter that keeps grit and seeds out of low shoes. Hooks to the laces and seals under the instep.',
    category: 'footwear',
    price: 3400,
    variants: oneSize(26),
  },
  // Cookware
  {
    slug: 'kestrel-stove',
    name: 'Kestrel Stove',
    description:
      'A canister stove with a pressure regulator and a wide burner head. Boils a litre in roughly three and a half minutes.',
    category: 'cookware',
    price: 6400,
    variants: oneSize(1),
  },
  {
    slug: 'ember-cook-set',
    name: 'Ember Cook Set',
    description:
      'Two nesting pots, a lid that doubles as a strainer, and a folding handle. Holds a 230 g canister inside.',
    category: 'cookware',
    price: 7900,
    featured: true,
    dailyDeal: true,
    variants: oneSize(21),
  },
  {
    slug: 'titanium-mug-450',
    name: 'Titanium Mug 450',
    description: 'A 450 ml single-wall titanium mug with folding handles. Safe to heat on a stove.',
    category: 'cookware',
    price: 2900,
    variants: oneSize(42),
  },
  {
    slug: 'folding-spork',
    name: 'Folding Spork',
    description: 'A full-length spork that folds to fit inside a mug. Hard-anodised aluminium.',
    category: 'cookware',
    price: 1200,
    variants: oneSize(80),
  },
  {
    slug: 'larch-water-filter',
    name: 'Larch Water Filter',
    description:
      'A squeeze filter with a 0.1 micron hollow-fibre element. Threads onto the included one-litre pouch.',
    category: 'cookware',
    price: 4400,
    variants: oneSize(33),
  },
  {
    slug: 'camp-kettle-1l',
    name: 'Camp Kettle 1L',
    description:
      'A one-litre aluminium kettle with a locking handle and a spout that pours without dribbling.',
    category: 'cookware',
    price: 3900,
    variants: oneSize(28),
  },
];

/** A fixed moment that every seeded createdAt is derived from. */
export const SEED_EPOCH = Date.UTC(2026, 0, 5, 9, 0, 0);

export const seedStaff = [
  { id: 'acc_admin', email: 'admin@fernhill.test', name: 'Avery Admin', role: 'admin' },
  { id: 'acc_support', email: 'support@fernhill.test', name: 'Sam Support', role: 'support' },
] as const;
