// Bundled catalog. Mirrors the Supabase tables in supabase/schema.sql.
// The app uses this when VITE_SUPABASE_URL is not set, or if Supabase is unreachable.
// Prices are placeholders in AMD — edit them here or in Supabase.

// Printable colors = the filaments in stock (Bambu Lab). Hex values are approximations from photos;
// swap in the filament's official hex when you have it. `filament` is for the shop only.
// `available: false` = not in stock yet: shown greyed out under "Available soon" and can't be picked or ordered.
export const COLORS = [
  { id: 'white', hex: '#F6F4EF', name: { en: 'White', hy: 'Սպիտակ' }, filament: 'PLA Lite Matte White' },
  { id: 'sand', hex: '#E8C5A5', name: { en: 'Sand', hy: 'Բեժ' }, filament: 'PLA Lite Matte Skin tone' },
  { id: 'yellow', hex: '#F5D02A', name: { en: 'Yellow', hy: 'Դեղին' }, filament: 'PLA Lite Matte Yellow' },
  { id: 'sunflower', hex: '#F2A51C', name: { en: 'Sunflower', hy: 'Դեղին' }, filament: 'PLA Lite Matte Sunflower' },
  { id: 'orange', hex: '#EE6A24', name: { en: 'Orange', hy: 'Նարնջագույն' }, filament: 'PLA Lite Matte Orange' },
  { id: 'red', hex: '#E0403A', name: { en: 'Red', hy: 'Կարմիր' }, filament: 'PLA Lite Matte Red' },
  { id: 'burgundy', hex: '#8B2335', name: { en: 'Burgundy', hy: 'Բորդո' }, filament: 'PLA-CF Burgundy Red 14200', available: false },
  { id: 'green', hex: '#3FAE4E', name: { en: 'Green', hy: 'Կանաչ' }, filament: 'PLA Lite Matte Green' },
  { id: 'misty', hex: '#7590AC', name: { en: 'Misty blue', hy: 'Մշուշոտ կապույտ' }, filament: 'PETG Basic Misty Blue 30108' },
  { id: 'blue', hex: '#3E86D4', name: { en: 'Blue', hy: 'Կապույտ' }, filament: 'PLA Lite Matte Blue' },
  { id: 'navy', hex: '#2D3A6A', name: { en: 'Navy', hy: 'Մուգ կապույտ' }, filament: 'PLA Matte Dark Blue 11602' },
  { id: 'black', hex: '#232125', name: { en: 'Black', hy: 'Սև' }, filament: 'PLA Lite Matte Black' }
];

// Ready-made color combinations: base / pattern / accent (keys, rim, inner mount…)
export const COMBOS = [
  { id: 'classic', name: { en: 'Classic Awora', hy: 'Դասական Awora' }, base: 'white', pattern: 'burgundy', accent: 'burgundy' },
  { id: 'wine', name: { en: 'Wine', hy: 'Գինի' }, base: 'burgundy', pattern: 'sand', accent: 'white' },
  { id: 'poppy', name: { en: 'Poppy', hy: 'Կակաչ' }, base: 'red', pattern: 'white', accent: 'white' },
  { id: 'sunny', name: { en: 'Sunny', hy: 'Արևոտ' }, base: 'yellow', pattern: 'orange', accent: 'white' },
  { id: 'garden', name: { en: 'Garden', hy: 'Այգի' }, base: 'green', pattern: 'sunflower', accent: 'white' },
  { id: 'sea', name: { en: 'Sea', hy: 'Ծով' }, base: 'blue', pattern: 'white', accent: 'navy' },
  { id: 'night', name: { en: 'Night', hy: 'Գիշեր' }, base: 'navy', pattern: 'sunflower', accent: 'white' },
  { id: 'mist', name: { en: 'Mist', hy: 'Մշուշ' }, base: 'misty', pattern: 'white', accent: 'white' },
  { id: 'ink', name: { en: 'Ink', hy: 'Թանաք' }, base: 'white', pattern: 'black', accent: 'black' }
];

export const COVER_SHAPES = [
  { id: 'square', name: { en: 'Square', hy: 'Քառակուսի' }, price: 0 },
  { id: 'circle', name: { en: 'Circle', hy: 'Շրջան' }, price: 0 },
  { id: 'clover', name: { en: 'Clover', hy: 'Երեքնուկ' }, price: 0 },
  { id: 'cloud', name: { en: 'Cloud', hy: 'Ամպ' }, price: 0 },
  { id: 'wavy', name: { en: 'Wavy', hy: 'Ալիքավոր' }, price: 0 },
  { id: 'flower', name: { en: 'Flower', hy: 'Ծաղիկ' }, price: 0 }
];

export const SECTION_TYPES = [
  { id: 'socket', name: { en: 'Socket', hy: 'Վարդակ' } },
  { id: 'k1', name: { en: '1 key', hy: '1 ստեղն' } },
  { id: 'k2', name: { en: '2 keys', hy: '2 ստեղն' } },
  { id: 'k3', name: { en: '3 keys', hy: '3 ստեղն' } },
  { id: 'blank', name: { en: 'Blank', hy: 'Դատարկ' } }
];

/* Simple patterns (plain, edge line, grid = thin lines) cost nothing extra. Patterns with `complex: true`
   add one shared surcharge, COVER_PRICING.complexPattern (admin: settings.pricing.complexPattern). */
export const PATTERNS = [
  { id: 'plain', name: { en: 'Plain', hy: 'Միագույն' }, price: 0 },
  { id: 'waves', name: { en: 'Waves', hy: 'Ալիքներ' }, price: 0, complex: true },
  { id: 'flowers', name: { en: 'Flowers', hy: 'Ծաղիկներ' }, price: 0, complex: true },
  { id: 'grid', name: { en: 'Grid', hy: 'Ցանց' }, price: 0 },
  { id: 'stripes', name: { en: 'Stripes', hy: 'Գծեր' }, price: 0, complex: true },
  { id: 'dots', name: { en: 'Dots', hy: 'Կետեր' }, price: 0, complex: true },
  { id: 'checks', name: { en: 'Checks', hy: 'Վանդակներ' }, price: 0, complex: true },
  { id: 'sparkles', name: { en: 'Sparkles', hy: 'Փայլեր' }, price: 0, complex: true },
  { id: 'blobs', name: { en: 'Blobs', hy: 'Բծեր' }, price: 0, complex: true },
  { id: 'halves', name: { en: 'Half circles', hy: 'Կիսաշրջաններ' }, price: 0, complex: true },
  { id: 'cherries', name: { en: 'Cherries', hy: 'Բալեր' }, price: 0, complex: true },
  { id: 'tiles', name: { en: 'Retro tiles', hy: 'Ռետրո սալիկներ' }, price: 0, complex: true },
  { id: 'confetti', name: { en: 'Confetti', hy: 'Կոնֆետի' }, price: 0, complex: true }
];

// Decor objects: each kind has its own shape and size options.
export const DECOR_SHAPES = {
  tray: [
    { id: 'bean', name: { en: 'Bean', hy: 'Լոբի' } },
    { id: 'cloud', name: { en: 'Cloud', hy: 'Ամպ' } },
    { id: 'flower', name: { en: 'Flower', hy: 'Ծաղիկ' } }
  ],
  frame: [
    { id: 'wavy', name: { en: 'Wavy', hy: 'Ալիքաձև' } },
    { id: 'scallop', name: { en: 'Scallop', hy: 'Ատամնաեզր' } }
  ],
  mirror: [
    { id: 'blob', name: { en: 'Puddle', hy: 'Ջրափոս' } },
    { id: 'arch', name: { en: 'Arch', hy: 'Կամար' } }
  ]
};

export const DECOR_SIZES = {
  tray: [
    { id: 's', dims: '12 × 9 cm', price: 5900 },
    { id: 'm', dims: '16 × 12 cm', price: 7900 },
    { id: 'l', dims: '22 × 16 cm', price: 9900 }
  ],
  frame: [
    { id: 's', dims: '10 × 15 cm photo', price: 6900 },
    { id: 'm', dims: '13 × 18 cm photo', price: 8900 }
  ],
  mirror: [
    { id: 'm', dims: '25 × 30 cm', price: 14900 },
    { id: 'l', dims: '35 × 42 cm', price: 19900 }
  ]
};

// Covers and outline frames can be ordered with up to this many sections for now. 3–4 show as "Soon";
// raise it to 4 when the shop prints them (the configurator, cart button and /api/order all follow it).
export const MAX_SECTIONS = 2;

export const COVER_PRICING = { firstSection: 4900, extraSection: 2900, lever: 500, complexPattern: 1000 };

/* Outline frames: only the sides of a cover, open in the middle, so the switch plate already on
   the wall shows through. The edge is layered (base / accent line / base), like a stacked print.
   A separate product line: its options start as a copy of the cover's, so the two can drift apart. */
export const OUTLINE_SHAPES = COVER_SHAPES.map(s => ({ ...s, name: { ...s.name } }));
export const OUTLINE_SECTION_TYPES = SECTION_TYPES.map(s => ({ ...s, name: { ...s.name } }));
export const OUTLINE_PRICING = { firstSection: 3900, extraSection: 2400 };
// Covers and outline frames get every pattern plus "Edge line": a thin accent-colored line under the rim
// (base / accent / base). Only this pattern draws that line; with any other pattern the rim is plain base color.
// Decor objects keep the plain PATTERNS list.
const EDGE_PATTERN = { id: 'edge', name: { en: 'Edge line', hy: 'Եզրագիծ' }, price: 0 };
export const COVER_PATTERNS = [...PATTERNS, EDGE_PATTERN];
export const OUTLINE_PATTERNS = [
  ...PATTERNS.map(s => ({ ...s, name: { ...s.name } })),
  { ...EDGE_PATTERN, name: { ...EDGE_PATTERN.name } }
];

// Toppers for toggle-switch levers, chosen per key. 'none' = the plain lever. Priced per topper (COVER_PRICING.lever).
export const LEVER_SHAPES = [
  { id: 'none', name: { en: 'None', hy: 'Առանց' } },
  { id: 'circle', name: { en: 'Circle', hy: 'Շրջան' } },
  { id: 'heart', name: { en: 'Heart', hy: 'Սիրտ' } },
  { id: 'cloud', name: { en: 'Cloud', hy: 'Ամպ' } },
  { id: 'clover', name: { en: 'Clover', hy: 'Երեքնուկ' } },
  { id: 'flower', name: { en: 'Flower', hy: 'Ծաղիկ' } },
  { id: 'sun', name: { en: 'Sun', hy: 'Արև' } }
];

export const COLLECTIONS = [
  { id: 'everyday', name: { en: 'Everyday', hy: 'Ամենօրյա' }, color: 'ivory' },
  { id: 'waves', name: { en: 'Waves', hy: 'Ալիքներ' }, color: 'periwinkle' },
  { id: 'soft', name: { en: 'Soft shapes', hy: 'Փափուկ ձևեր' }, color: 'petal' },
  { id: 'graphic', name: { en: 'Checks & dots', hy: 'Վանդակներ և կետեր' }, color: 'butter' },
  { id: 'objects', name: { en: 'Objects', hy: 'Առարկաներ' }, color: 'persimmon' },
  { id: 'outlines', name: { en: 'Outlines', hy: 'Եզրագծեր' }, color: 'lilac' },
  // Christmas 2027 (photo products, tag 'christmas')
  { id: 'cake-stands', name: { en: 'Cake stands', hy: 'Տորթի պատվանդաններ' }, color: 'petal' },
  { id: 'candy-bowls', name: { en: 'Candy bowls', hy: 'Քաղցրավենիքի ամաններ' }, color: 'butter' },
  { id: 'festive-switches', name: { en: 'Switch & socket decor', hy: 'Վարդակների և անջատիչների զարդեր' }, color: 'periwinkle' },
  { id: 'gift-sets', name: { en: 'Gift sets', hy: 'Նվերների հավաքածուներ' }, color: 'mint' }
];

/* Photo products (kind 'item'): finished pieces shown by their photos, one fixed price each.
   `details`: price (AMD), images (paths under public/), parts the customer can recolor (ITEM_PARTS ids,
   at most 3: the first is the config's `base` color, then `accent`, then `pattern`), dims and material
   ({ en, hy }, hidden while empty), and for gift sets `includes` (slugs; the "separately" price is
   the sum of their prices). `tags` pick the pages a product shows on ('christmas' → /christmas). */
export const ITEM_PARTS = [
  { id: 'main', name: { en: 'Main color', hy: 'Հիմնական գույն' } },
  { id: 'base', name: { en: 'Base color', hy: 'Հիմքի գույն' } },
  { id: 'trim', name: { en: 'Trim color', hy: 'Եզրազարդի գույն' } },
  { id: 'stripes', name: { en: 'Stripe color', hy: 'Զոլերի գույն' } },
  { id: 'cap', name: { en: 'Cap color', hy: 'Գլխիկի գույն' } },
  { id: 'bows', name: { en: 'Bow color', hy: 'Բանտերի գույն' } }
];
export const ITEM_SLOTS = ['base', 'accent', 'pattern'];

const cover = (slug, collection, name, blurb, d) => ({ slug, category: 'cover', kind: 'cover', collection, name, blurb, defaults: d });
const outline = (slug, name, blurb, d) => ({ slug, category: 'outline', kind: 'outline', collection: 'outlines', name, blurb, defaults: d });
// Objects (trays, frames, mirrors) are not sold yet: `published: false` keeps them out of the shop.
// Flip it (or tick "Published" in /admin → Products) when they launch.
const decor = (slug, kind, name, blurb, d) => ({ slug, category: 'decor', kind, collection: 'objects', name, blurb, defaults: d, published: false });
const xmasImg = slug => `/christmas/products/${slug}.webp`;
const NO_SPECS = { dims: { en: '', hy: '' }, material: { en: '', hy: '' } };
const xmas = (slug, collection, name, blurb, price, parts, specs = {}) =>
  ({ slug, category: 'item', kind: 'item', collection, tags: ['christmas'], name: { en: name, hy: name }, blurb, defaults: {}, details: { price, images: [xmasImg(slug)], parts, ...NO_SPECS, ...specs } });
// Cake stand sizes measured from the print models: overall Ø (rim included), flat serving plate Ø, assembled height.
const standDims = (overall, plate, height) => ({ dims: { en: `Ø ${overall} mm overall · plate Ø ${plate} mm · ${height} mm tall`, hy: `Ընդհանուր տրամագիծը՝ ${overall} մմ · ափսեինը՝ ${plate} մմ · բարձրությունը՝ ${height} մմ` } });
const xmasSet = (slug, name, blurb, price, includes) =>
  ({ slug, category: 'item', kind: 'item', collection: 'gift-sets', tags: ['christmas'], name: { en: name, hy: name }, blurb, defaults: {}, details: { price, images: includes.map(xmasImg), parts: [], includes, ...NO_SPECS } });

export const PRODUCTS = [
  cover('wave-switch', 'waves',
    { en: 'Wave switch cover', hy: 'Ալիք անջատիչի համար' },
    { en: 'A slow wave across a single switch. Calm, but never plain.', hy: 'Դանդաղ ալիք մեկ անջատիչի վրա։ Հանգիստ, բայց ոչ ձանձրալի։' },
    { sections: 1, slots: ['k1'], shape: 'circle', orientation: 'h', pattern: 'waves', combo: 'sea' }),
  cover('clover-duo', 'soft',
    { en: 'Clover double cover', hy: 'Կրկնակի «Երեքնուկ»' },
    { en: 'Two keys, big round lobes and a scatter of daisies in your colors.', hy: 'Երկու ստեղն, մեծ կլոր թերթեր և երիցուկներ քո գույներով։' },
    { sections: 2, slots: ['k1', 'k1'], shape: 'clover', orientation: 'h', pattern: 'flowers', combo: 'poppy' }),
  cover('dotty-socket', 'graphic',
    { en: 'Dotty socket cover', hy: 'Կետավոր վարդակ' },
    { en: 'Polka dots around the socket you use every day.', hy: 'Կետեր այն վարդակի շուրջ, որից օգտվում ես ամեն օր։' },
    { sections: 1, slots: ['socket'], shape: 'square', orientation: 'h', pattern: 'dots', combo: 'garden' }),
  cover('wavy-trio', 'graphic',
    { en: 'Wavy pair', hy: 'Ալիքավոր զույգ' },
    { en: 'A double switch and a socket in one checked frame, with a wavy edge all round.', hy: 'Կրկնակի անջատիչ և վարդակ մեկ վանդակավոր շրջանակում՝ ալիքավոր եզրով։' },
    { sections: 2, slots: ['k2', 'socket'], shape: 'wavy', orientation: 'h', pattern: 'checks', combo: 'sunny' }),
  cover('flower-switch', 'everyday',
    { en: 'Flower double switch', hy: '«Ծաղիկ» կրկնակի անջատիչ' },
    { en: 'A round, petalled frame for a double switch.', hy: 'Կլոր, թերթավոր շրջանակ կրկնակի անջատիչի համար։' },
    { sections: 1, slots: ['k2'], shape: 'flower', orientation: 'h', pattern: 'edge', combo: 'wine' }),
  cover('stripe-tower', 'everyday',
    { en: 'Stripe tower', hy: 'Գծավոր աշտարակ' },
    { en: 'A switch stacked over a socket, for the busy wall by the kitchen counter.', hy: 'Անջատիչ՝ վարդակի վրա, խոհանոցի զբաղված պատի համար։' },
    { sections: 2, slots: ['k1', 'socket'], shape: 'square', orientation: 'v', pattern: 'stripes', combo: 'classic' }),
  cover('cloud-switch', 'soft',
    { en: 'Cloud switch cover', hy: '«Ամպ» անջատիչ' },
    { en: 'One key, soft cloudy edges, one quiet color.', hy: 'Մեկ ստեղն, ամպի պես փափուկ եզրեր, մեկ հանգիստ գույն։' },
    { sections: 1, slots: ['k1'], shape: 'cloud', orientation: 'h', pattern: 'plain', combo: 'mist' }),
  cover('sunny-sockets', 'waves',
    { en: 'Sunny double socket', hy: 'Արևոտ կրկնակի վարդակ' },
    { en: 'Two sockets wrapped in warm, rolling waves.', hy: 'Երկու վարդակ՝ տաք, գլորվող ալիքների մեջ։' },
    { sections: 2, slots: ['socket', 'socket'], shape: 'circle', orientation: 'h', pattern: 'waves', combo: 'sunny' }),
  outline('wavy-outline',
    { en: 'Wavy outline frame', hy: 'Ալիքավոր եզրաշրջանակ' },
    { en: 'Just the edge: a wavy, two-tone frame around the switch you already have.', hy: 'Միայն եզրը՝ ալիքավոր, երկգույն շրջանակ քո առկա անջատիչի շուրջ։' },
    { sections: 1, slots: ['k1'], shape: 'wavy', orientation: 'h', pattern: 'edge', combo: 'sunny' }),
  outline('cloud-outline',
    { en: 'Cloud outline frame', hy: '«Ամպ» եզրաշրջանակ' },
    { en: 'A soft cloud edge with a line of color peeking out underneath.', hy: 'Փափուկ ամպաձև եզր՝ տակից երևացող գունավոր գծով։' },
    { sections: 1, slots: ['socket'], shape: 'cloud', orientation: 'h', pattern: 'edge', combo: 'poppy' }),
  outline('wavy-outline-duo',
    { en: 'Wavy double outline', hy: 'Ալիքավոր կրկնակի եզրաշրջանակ' },
    { en: 'One wavy edge around a switch and a socket side by side.', hy: 'Մեկ ալիքավոր եզր կողք կողքի անջատիչի և վարդակի շուրջ։' },
    { sections: 2, slots: ['k1', 'socket'], shape: 'wavy', orientation: 'h', pattern: 'edge', combo: 'night' }),
  decor('bean-tray', 'tray',
    { en: 'Bean tray', hy: '«Լոբի» սկուտեղ' },
    { en: 'A soft tray that catches keys, rings and the small things by the door.', hy: 'Փափուկ սկուտեղ բանալիների, մատանիների և դռան մոտի մանրուքների համար։' },
    { shape: 'bean', size: 'm', pattern: 'plain', combo: 'poppy' }),
  decor('cloud-tray', 'tray',
    { en: 'Cloud tray', hy: '«Ամպ» սկուտեղ' },
    { en: 'A cloud-shaped dish for a bedside table.', hy: 'Ամպաձև աման մահճակալի կողքի սեղանի համար։' },
    { shape: 'cloud', size: 's', pattern: 'dots', combo: 'mist' }),
  decor('wavy-frame', 'frame',
    { en: 'Wavy photo frame', hy: 'Ալիքաձև լուսանկարի շրջանակ' },
    { en: 'A wobbly frame for the photo you actually look at.', hy: 'Ալիքավոր շրջանակ այն լուսանկարի համար, որին իսկապես նայում ես։' },
    { shape: 'wavy', size: 's', pattern: 'plain', combo: 'classic' }),
  decor('puddle-mirror', 'mirror',
    { en: 'Puddle mirror', hy: '«Ջրափոս» հայելի' },
    { en: 'A soft-edged wall mirror with a colored rim.', hy: 'Փափուկ եզրերով պատի հայելի՝ գունավոր եզրագծով։' },
    { shape: 'blob', size: 'm', pattern: 'plain', combo: 'sea' }),

  // Christmas 2027 (pricelist V4)
  xmas('laurie', 'cake-stands', 'Laurie',
    { en: 'A white cake stand with a red looped edge. Use it on its stand or flat, without it.', hy: 'Կարմիր եզրազարդով սպիտակ պատվանդան։ Կարող եք օգտագործել և՛ ոտքով, և՛ առանց ոտքի։' },
    9900, ['main', 'trim'], standDims(247, 220, 98)),
  xmas('velvet-ribbon', 'cake-stands', 'Velvet Ribbon',
    { en: 'A wine-red tray with a soft, wavy edge on a twisted bronze-colored base. Twist the tray off to use it on its own.', hy: 'Գինեգույն սկուտեղը պտտելով կարող եք հանել բրոնզագույն հիմքից և օգտագործել առանձին։' },
    12900, ['main', 'base'], standDims(236, 211, 156)),
  xmas('polka', 'cake-stands', 'Polka',
    { en: 'A wavy white stand with a red dotted band. Comes with little ornaments that hang from the edge. Write to us to see the design options.', hy: 'Ներառված են եզրից կախվող խաղալիքներ։ Դիզայնի տարբերակները տեսնելու համար գրեք մեր էջին։' },
    11900, ['main', 'trim'], standDims(240, 210, 95)),
  xmas('candy', 'candy-bowls', 'Candy',
    { en: 'An open bowl shaped like a wrapped sweet. It sets a holiday mood on the table.', hy: 'Կոնֆետի տեսքով բաց աման, որը յուրահատուկ տրամադրություն է հաղորդում սեղանին։' },
    6900, ['main', 'stripes']),
  xmas('carousel', 'candy-bowls', 'Carousel',
    { en: 'A sweet box shaped like a carousel, with a roof that lifts off.', hy: 'Կոնֆետաման՝ կարուսելի տանիքի տեսքով հանվող կափարիչով։' },
    8500, ['main', 'stripes']),
  xmas('noel', 'candy-bowls', 'Noël',
    { en: 'A wine-red bowl shaped like a tree ornament. It can be made in other colors too.', hy: 'Տոնածառի խաղալիքի տեսքով գինեգույն աման։ Կարող է լինել նաև այլ գույներով։' },
    7900, ['main', 'cap']),
  xmas('chalet', 'festive-switches', 'Chalet',
    { en: 'A snowy little house around your switch. The light turns on with the small lever in its door.', hy: 'Լույսը միանում է տնակի դռան փոքրիկ լծակով։' },
    4900, ['main', 'trim']),
  xmas('scallop', 'festive-switches', 'Scallop',
    { en: 'A round red cover with a white wavy edge.', hy: 'Կլոր կարմիր ծածկոց՝ սպիտակ ալիքաձև եզրագծով։' },
    4900, ['main', 'trim']),
  xmas('petit-bow', 'festive-switches', 'Petit Bow',
    { en: 'A white cover with small wine-red bows.', hy: 'Սպիտակ ծածկոց՝ գինեգույն փոքրիկ բանտերով։' },
    4900, ['main', 'bows']),
  xmas('ribbon', 'festive-switches', 'Ribbon',
    { en: 'A wine-red frame with a bow that sits around your switch.', hy: 'Գինեգույն շրջանակը տեղադրվում է անջատիչի շուրջը։' },
    3200, ['main']),
  xmas('candy-cane', 'festive-switches', 'Candy Cane',
    { en: 'A striped frame for a double switch.', hy: 'Զոլավոր շրջանակ՝ կրկնակի անջատիչի համար։' },
    4900, ['main', 'stripes']),
  xmasSet('sweet-christmas', 'Sweet Christmas',
    { en: 'The Candy bowl and the Carousel box, together.', hy: 'Candy և Carousel ամանները՝ միասին։' },
    13900, ['candy', 'carousel']),
  xmasSet('christmas-table', 'Christmas Table',
    { en: 'The Velvet Ribbon cake stand and the Noël bowl, together.', hy: 'Velvet Ribbon պատվանդանը և Noël ամանը՝ միասին։' },
    18900, ['velvet-ribbon', 'noel']),
  xmasSet('little-details', 'Little Details',
    { en: 'Three Ribbon frames for three switches.', hy: 'Երեք Ribbon շրջանակ՝ երեք անջատիչի համար։' },
    8500, ['ribbon', 'ribbon', 'ribbon'])
];
