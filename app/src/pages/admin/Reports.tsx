// LEGACY PAGE, KEPT THIS WAY ON PURPOSE.
//
// This is the one page in the app that is hard to automate and fails accessibility
// checks: a grid built from divs with no roles, machine-generated class names,
// inputs without labels (one has only a placeholder, one has nothing at all),
// low-contrast text, a clickable div and an image with no alt text. The book uses
// it to practise fallback locators and to give an accessibility scan something to
// find. Do not tidy it up.

import { useState } from 'react';
import type { Product } from '../../../shared/types';
import { formatMoney } from '../../format';
import { useDocumentTitle, useResource } from '../../hooks';

export function Reports() {
  useDocumentTitle('Reports');
  const products = useResource<{ items: Product[]; total: number }>('/api/admin/products');
  const [filter, setFilter] = useState('');
  const [maxStock, setMaxStock] = useState('');
  const [exported, setExported] = useState(false);

  const rows = (products.data?.items ?? []).filter((p) => {
    if (filter && !p.name.toLowerCase().includes(filter.toLowerCase())) return false;
    if (maxStock && /^\d+$/.test(maxStock) && p.stock > Number(maxStock)) return false;
    return true;
  });
  const units = rows.reduce((sum, p) => sum + p.stock, 0);
  const value = rows.reduce((sum, p) => sum + p.stock * p.price.amount, 0);

  return (
    <div className="css-1k9x2ab">
      <h1>Reports</h1>
      <div className="css-8fj3lq">Inventory report (legacy)</div>

      <div className="css-tz04hd">
        <input className="css-1a7pz2" placeholder="Filter by name" value={filter} onChange={(e) => setFilter(e.target.value)} />
        <div className="css-0vn4mm">Max stock</div>
        <input className="css-1a7pz2 css-m3x" value={maxStock} onChange={(e) => setMaxStock(e.target.value)} />
        <div className="css-b61xq0" onClick={() => setExported(true)}>
          Export
        </div>
        {exported && <div className="css-0vn4mm">Export queued</div>}
      </div>

      <img
        className="css-9cm1ye"
        src={`data:image/svg+xml,${encodeURIComponent(
          '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 48"><path d="M0 40 L40 30 L80 34 L120 18 L160 22 L200 8 L240 12" fill="none" stroke="#9fb0a4" stroke-width="3"/></svg>',
        )}`}
        width={240}
        height={48}
      />

      <div className="css-q2w8er">
        <div className="css-row-h4x">
          <div className="css-c1">SKU</div>
          <div className="css-c2">Product</div>
          <div className="css-c3">Category</div>
          <div className="css-c4">In stock</div>
          <div className="css-c5">Unit price</div>
        </div>
        {rows.map((p) => (
          <div className="css-row-b7k" key={p.id}>
            <div className="css-c1">{p.id}</div>
            <div className="css-c2">{p.name}</div>
            <div className="css-c3">{p.category.name}</div>
            <div className="css-c4">{p.stock}</div>
            <div className="css-c5">{formatMoney(p.price)}</div>
          </div>
        ))}
        <div className="css-row-f2m">
          <div className="css-c1" />
          <div className="css-c2">{rows.length} products</div>
          <div className="css-c3" />
          <div className="css-c4">{units}</div>
          <div className="css-c5">{formatMoney({ amount: value, currency: 'USD' })}</div>
        </div>
      </div>
    </div>
  );
}
