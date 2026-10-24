// Draws the product illustrations into public/images. The output is committed, so
// this only needs running again if the catalogue or the artwork changes:
//
//   node scripts/make-images.mjs
//
// Everything is derived from the product number, so the files never vary.

import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const outDir = path.join(import.meta.dirname, '..', 'public', 'images');
mkdirSync(outDir, { recursive: true });

/** A small seeded generator, so "random" shapes are the same on every run. */
function prng(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const fields = {
  tents: { ground: '#E3ECE1', line: '#A9BFAC' },
  packs: { ground: '#E1EAF0', line: '#A4BACB' },
  footwear: { ground: '#F1EADB', line: '#CDBE9C' },
  cookware: { ground: '#E9E6EE', line: '#B9B2C6' },
};

const inks = ['#1E4635', '#1B5E86', '#8A4B1F', '#4A4E69', '#2F6F5E', '#7A2E2E'];
const BLAZE = '#F0B429';
const DARK = '#143023';

/** Closed contour rings around a summit, like the lines on a walking map. */
function contours(seed, cx, cy, color) {
  const random = prng(seed);
  const waves = [1, 2, 3, 5].map((k) => ({ k, a: (random() * 0.16) / k + 0.02, p: random() * Math.PI * 2 }));
  let out = '';
  for (let ring = 1; ring <= 9; ring++) {
    const base = 38 * ring + random() * 8;
    const points = [];
    for (let step = 0; step < 72; step++) {
      const theta = (step / 72) * Math.PI * 2;
      let r = base;
      for (const w of waves) r += base * w.a * Math.sin(w.k * theta + w.p + ring * 0.12);
      points.push(`${(cx + r * Math.cos(theta)).toFixed(1)},${(cy + r * Math.sin(theta) * 0.82).toFixed(1)}`);
    }
    const heavy = ring % 4 === 0;
    out += `<polygon points="${points.join(' ')}" fill="none" stroke="${color}" stroke-width="${heavy ? 2.4 : 1.2}"/>`;
  }
  return out;
}

const icons = {
  tents: (ink) => `
    <path d="M300 170 L500 440 H100 Z" fill="${ink}"/>
    <path d="M300 170 L372 440 H228 Z" fill="${DARK}" opacity=".55"/>
    <path d="M300 250 L340 440 H260 Z" fill="${BLAZE}"/>
    <path d="M300 170 V140" stroke="${DARK}" stroke-width="8" stroke-linecap="round"/>
    <path d="M100 440 L60 470 M500 440 L540 470" stroke="${DARK}" stroke-width="6" stroke-linecap="round"/>`,
  packs: (ink) => `
    <rect x="200" y="170" width="200" height="290" rx="46" fill="${ink}"/>
    <path d="M214 214 Q300 150 386 214 V250 H214 Z" fill="${DARK}" opacity=".55"/>
    <rect x="236" y="330" width="128" height="96" rx="16" fill="${BLAZE}"/>
    <path d="M250 170 Q250 120 300 120 Q350 120 350 170" fill="none" stroke="${DARK}" stroke-width="12" stroke-linecap="round"/>
    <path d="M200 250 Q170 330 190 430 M400 250 Q430 330 410 430" fill="none" stroke="${DARK}" stroke-width="12" stroke-linecap="round"/>
    <rect x="286" y="262" width="28" height="40" rx="6" fill="${DARK}"/>`,
  footwear: (ink) => `
    <path d="M190 190 H300 V300 Q390 316 452 356 Q492 382 492 420 H170 V300 Q200 260 190 190 Z" fill="${ink}"/>
    <path d="M150 420 H510 Q510 456 474 456 H186 Q150 456 150 420 Z" fill="${DARK}"/>
    <path d="M300 300 Q352 310 400 330" fill="none" stroke="${BLAZE}" stroke-width="12" stroke-linecap="round"/>
    <path d="M214 232 H292 M214 268 H292" stroke="${BLAZE}" stroke-width="10" stroke-linecap="round"/>
    <path d="M200 456 V472 M260 456 V472 M320 456 V472 M380 456 V472 M440 456 V472" stroke="${DARK}" stroke-width="12" stroke-linecap="round"/>`,
  cookware: (ink) => `
    <rect x="180" y="250" width="240" height="190" rx="22" fill="${ink}"/>
    <rect x="164" y="222" width="272" height="36" rx="12" fill="${DARK}"/>
    <rect x="278" y="192" width="44" height="34" rx="10" fill="${BLAZE}"/>
    <path d="M420 300 H486 Q506 300 506 320 V330" fill="none" stroke="${DARK}" stroke-width="16" stroke-linecap="round"/>
    <path d="M206 300 V400" stroke="#fff" stroke-width="10" stroke-linecap="round" opacity=".28"/>
    <path d="M250 150 Q236 132 250 114 M300 160 Q286 136 300 112 M350 150 Q336 132 350 114" fill="none" stroke="${DARK}" stroke-width="7" stroke-linecap="round" opacity=".5"/>`,
};

const categories = [
  ...Array(6).fill('tents'),
  ...Array(6).fill('packs'),
  ...Array(6).fill('footwear'),
  ...Array(6).fill('cookware'),
];

// Three views per product: the whole item, a closer crop, and the item on a slope.
const views = [
  { viewBox: '0 0 600 600', summit: [150, 140], rotate: 0 },
  { viewBox: '110 110 380 380', summit: [470, 470], rotate: 0 },
  { viewBox: '0 0 600 600', summit: [460, 150], rotate: -8 },
];

categories.forEach((category, index) => {
  const n = index + 1;
  const id = `prod_${String(n).padStart(4, '0')}`;
  const field = fields[category];
  const ink = inks[index % inks.length];
  views.forEach((view, v) => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${view.viewBox}" width="600" height="600" role="img">
  <rect x="-100" y="-100" width="800" height="800" fill="${field.ground}"/>
  ${contours(n * 97 + v * 13, view.summit[0], view.summit[1], field.line)}
  <ellipse cx="300" cy="474" rx="210" ry="20" fill="${DARK}" opacity=".12"/>
  <g transform="rotate(${view.rotate} 300 320)">${icons[category](ink)}
  </g>
</svg>
`;
    writeFileSync(path.join(outDir, `${id}-${v + 1}.svg`), svg);
  });
});

// Shown for products that have no picture yet.
writeFileSync(
  path.join(outDir, 'placeholder.svg'),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600" width="600" height="600" role="img">
  <rect width="600" height="600" fill="#EEF3EE"/>
  ${contours(7, 300, 300, '#C9D4CB')}
  <rect x="210" y="230" width="180" height="140" rx="14" fill="none" stroke="#55625A" stroke-width="10"/>
  <path d="M226 350 L280 296 L318 330 L346 306 L374 350" fill="none" stroke="#55625A" stroke-width="10" stroke-linejoin="round"/>
  <circle cx="342" cy="270" r="14" fill="#55625A"/>
</svg>
`,
);

// Wide artwork for the three slides of the home page carousel.
const slides = [
  { name: 'ridge', ground: '#1E4635', line: '#3F6B57', summit: [860, 120] },
  { name: 'lake', ground: '#1B5E86', line: '#4583A8', summit: [240, 380] },
  { name: 'camp', ground: '#5A3E2B', line: '#84644D', summit: [620, 60] },
];
slides.forEach((slide, i) => {
  const random = prng(500 + i);
  let marks = '';
  for (let k = 0; k < 5; k++) {
    const x = 520 + random() * 600;
    const y = 60 + random() * 300;
    marks += `<path d="M${x.toFixed(0)} ${y.toFixed(0)} l10 -18 l10 18 z" fill="${BLAZE}"/>`;
  }
  writeFileSync(
    path.join(outDir, `slide-${slide.name}.svg`),
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 420" width="1200" height="420" preserveAspectRatio="xMidYMid slice" role="img">
  <rect width="1200" height="420" fill="${slide.ground}"/>
  <g transform="scale(1.6 1.5)">${contours(900 + i * 31, slide.summit[0] / 1.6, slide.summit[1] / 1.5, slide.line)}</g>
  <g transform="scale(1.6 1.5)">${contours(950 + i * 17, (slide.summit[0] - 520) / 1.6, (slide.summit[1] + 260) / 1.5, slide.line)}</g>
  ${marks}
</svg>
`,
  );
});

writeFileSync(
  path.join(outDir, '..', 'favicon.svg'),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="12" fill="#1E4635"/>
  <path d="M32 14 L52 48 H12 Z" fill="#fff"/>
  <path d="M32 28 L39 48 H25 Z" fill="#F0B429"/>
</svg>
`,
);

console.log(`Wrote ${categories.length * views.length + 2 + slides.length} images to ${outDir}`);
