import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Product, ProductPage } from '../../shared/types';
import { api } from '../api';
import { ProductCard } from '../components/ProductCard';
import { formatMoney } from '../format';
import { useDocumentTitle } from '../hooks';

/** How long each carousel slide stays up. */
export const CAROUSEL_INTERVAL_MS = 6000;

const SLIDES = [
  {
    image: '/images/slide-ridge.svg',
    title: 'Shelter for exposed ground',
    text: 'Tents and tarps for one night or a week above the treeline.',
    to: '/search?category=tents',
    action: 'Shop tents',
  },
  {
    image: '/images/slide-lake.svg',
    title: 'Carry less, walk further',
    text: 'Packs from 12 to 90 litres, fitted to the load and the trip.',
    to: '/search?category=packs',
    action: 'Shop packs',
  },
  {
    image: '/images/slide-camp.svg',
    title: 'Hot food at the end of the day',
    text: 'Stoves, pots and filters that earn their place in the pack.',
    to: '/search?category=cookware',
    action: 'Shop cookware',
  },
];

function Carousel() {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(
    () => !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => setIndex((i) => (i + 1) % SLIDES.length), CAROUSEL_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [playing]);

  const move = (step: number) => setIndex((i) => (i + step + SLIDES.length) % SLIDES.length);

  return (
    <section className="carousel" aria-roledescription="carousel" aria-label="Seasonal picks">
      <div className="carousel-track" style={{ transform: `translateX(-${index * 100}%)` }}>
        {SLIDES.map((slide, i) => (
          <div
            key={slide.title}
            className="carousel-slide"
            role="group"
            aria-roledescription="slide"
            aria-label={`${i + 1} of ${SLIDES.length}`}
            // Slides that are off screen are kept out of the tab order and the accessibility tree.
            inert={i !== index}
            aria-hidden={i !== index}
          >
            <img src={slide.image} alt="" width={1200} height={420} />
            <div className="carousel-text">
              <h2>{slide.title}</h2>
              <p>{slide.text}</p>
              <Link className="button button-light" to={slide.to}>
                {slide.action}
              </Link>
            </div>
          </div>
        ))}
      </div>
      <div className="carousel-controls">
        <button type="button" className="icon-button" aria-label="Previous slide" onClick={() => move(-1)}>
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
            <path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <button
          type="button"
          className="icon-button"
          aria-label={playing ? 'Pause carousel' : 'Play carousel'}
          onClick={() => setPlaying((p) => !p)}
        >
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
            {playing ? (
              <path d="M8 5v14M16 5v14" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
            ) : (
              <path d="M8 5l11 7-11 7z" fill="currentColor" />
            )}
          </svg>
        </button>
        <button type="button" className="icon-button" aria-label="Next slide" onClick={() => move(1)}>
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
            <path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>
    </section>
  );
}

/** Time left until the next midnight UTC, as HH:MM:SS. */
function timeLeft(now: number): string {
  const midnight = new Date(now);
  midnight.setUTCHours(24, 0, 0, 0);
  const seconds = Math.max(0, Math.floor((midnight.getTime() - now) / 1000));
  const part = (n: number) => String(n).padStart(2, '0');
  return `${part(Math.floor(seconds / 3600))}:${part(Math.floor((seconds % 3600) / 60))}:${part(seconds % 60)}`;
}

function DailyDeal({ product }: { product: Product }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <section className="deal" aria-labelledby="deal-title">
      <img src={product.images[0]} alt="" width={600} height={600} />
      <div className="deal-body">
        <h2 id="deal-title">Today's deal</h2>
        <p className="deal-name">
          <Link to={`/products/${product.slug}`}>{product.name}</Link>
        </p>
        <p>{product.description}</p>
        <p className="price" data-testid="price">
          {formatMoney(product.price)}
        </p>
        <p className="deal-countdown">
          Ends in{' '}
          <span role="timer" data-testid="deal-countdown">
            {timeLeft(now)}
          </span>
        </p>
        <Link className="button" to={`/products/${product.slug}`}>
          View the deal
        </Link>
      </div>
    </section>
  );
}

export function Home() {
  useDocumentTitle('Fernhill Outfitters');
  const [products, setProducts] = useState<Product[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api
      .get<ProductPage>('/api/products?pageSize=48')
      .then((page) => {
        if (!cancelled) setProducts(page.items);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const deal = products?.find((p) => p.dailyDeal);
  const featured = products?.filter((p) => p.featured) ?? [];

  return (
    <div className="page">
      <h1 className="home-title">Gear for the long way round</h1>
      <Carousel />
      {failed && (
        <p className="notice notice-error" role="alert">
          Products could not be loaded. Reload the page to try again.
        </p>
      )}
      {deal && <DailyDeal product={deal} />}
      <section aria-labelledby="featured-title">
        <h2 id="featured-title">Featured gear</h2>
        {products === null && !failed ? (
          <p>Loading products…</p>
        ) : (
          <div className="product-grid">
            {featured.map((p) => (
              <ProductCard key={p.id} product={p} headingLevel={3} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
