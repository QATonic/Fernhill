// A stand-in payment provider on its own origin. It serves the card form that the
// checkout page embeds in an iframe, and turns card details into single-use tokens.
// No real card data is processed: the last four digits decide the outcome.

import { randomBytes } from 'node:crypto';
import express from 'express';
import { apiNotFound, bodyOf, errorHandler, validationError } from './http.js';

export type CardOutcome = 'approved' | 'declined' | 'slow';

interface PaymentToken {
  last4: string;
  outcome: CardOutcome;
  createdAt: number;
}

const tokens = new Map<string, PaymentToken>();
const TOKEN_TTL_MS = 15 * 60_000;

export function outcomeFor(last4: string): CardOutcome {
  if (last4 === '0002') return 'declined';
  if (last4 === '0003') return 'slow';
  return 'approved';
}

/** Looks a token up without using it. */
export function peekToken(token: string): PaymentToken | null {
  const found = tokens.get(token);
  if (!found) return null;
  if (Date.now() - found.createdAt > TOKEN_TTL_MS) {
    tokens.delete(token);
    return null;
  }
  return found;
}

export function consumeToken(token: string): void {
  tokens.delete(token);
}

export function clearTokens(): void {
  tokens.clear();
}

const FRAME_HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Fernhill Pay</title>
<style>
  :root { color-scheme: light; }
  * { box-sizing: border-box; }
  body { margin: 0; padding: 4px 2px 8px; font: 15px/1.4 system-ui, -apple-system, "Segoe UI", sans-serif; color: #1f2a24; background: transparent; }
  form { display: grid; gap: 14px; grid-template-columns: 1fr 1fr; }
  .wide { grid-column: 1 / -1; }
  label { display: block; font-weight: 600; font-size: 13px; margin-bottom: 4px; }
  input { width: 100%; padding: 10px 12px; font: inherit; border: 1px solid #8a968d; border-radius: 6px; background: #fff; color: inherit; }
  input:focus-visible { outline: 3px solid #c9772b; outline-offset: 1px; }
  input[aria-invalid="true"] { border-color: #a3271b; }
  .error { color: #a3271b; font-size: 13px; margin: 4px 0 0; }
  button { padding: 11px 18px; font: inherit; font-weight: 600; color: #fff; background: #24513c; border: 0; border-radius: 6px; cursor: pointer; }
  button:disabled { opacity: .6; cursor: progress; }
  button:focus-visible { outline: 3px solid #c9772b; outline-offset: 2px; }
  .note { font-size: 13px; color: #55625a; margin: 0; }
  #result { font-weight: 600; margin: 0; }
</style>
</head>
<body>
<form id="card-form" novalidate>
  <div class="wide">
    <label for="name">Name on card</label>
    <input id="name" name="name" autocomplete="cc-name" aria-describedby="name-error">
    <p class="error" id="name-error" hidden></p>
  </div>
  <div class="wide">
    <label for="number">Card number</label>
    <input id="number" name="number" inputmode="numeric" autocomplete="cc-number" placeholder="16 digits" aria-describedby="number-error">
    <p class="error" id="number-error" hidden></p>
  </div>
  <div>
    <label for="expiry">Expiry date</label>
    <input id="expiry" name="expiry" inputmode="numeric" autocomplete="cc-exp" placeholder="MM/YY" aria-describedby="expiry-error">
    <p class="error" id="expiry-error" hidden></p>
  </div>
  <div>
    <label for="cvc">Security code</label>
    <input id="cvc" name="cvc" inputmode="numeric" autocomplete="cc-csc" placeholder="3 digits" aria-describedby="cvc-error">
    <p class="error" id="cvc-error" hidden></p>
  </div>
  <div class="wide">
    <button type="submit" id="submit">Use this card</button>
  </div>
  <p class="wide" id="result" role="status"></p>
  <p class="wide note">This is a practice payment form. Do not enter a real card.</p>
</form>
<script>
(function () {
  var form = document.getElementById('card-form');
  var button = document.getElementById('submit');
  var result = document.getElementById('result');
  var fields = ['name', 'number', 'expiry', 'cvc'];
  // The checkout page passes its own origin, so the token is posted only to it.
  var parentOrigin = new URLSearchParams(location.search).get('parentOrigin') || '*';

  function showErrors(errors) {
    fields.forEach(function (field) {
      var input = document.getElementById(field);
      var error = document.getElementById(field + '-error');
      var message = errors[field];
      error.textContent = message || '';
      error.hidden = !message;
      if (message) input.setAttribute('aria-invalid', 'true');
      else input.removeAttribute('aria-invalid');
    });
  }

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    button.disabled = true;
    result.textContent = '';
    var body = {};
    fields.forEach(function (field) { body[field] = document.getElementById(field).value; });
    fetch('/tokenize', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body)
    }).then(function (response) {
      return response.json().then(function (data) { return { ok: response.ok, data: data }; });
    }).then(function (outcome) {
      button.disabled = false;
      if (!outcome.ok) {
        var details = outcome.data.error && outcome.data.error.details;
        showErrors((details && details.fields) || {});
        if (!details) result.textContent = 'The card could not be checked. Try again.';
        return;
      }
      showErrors({});
      result.textContent = 'Card ending ' + outcome.data.last4 + ' accepted.';
      window.parent.postMessage(
        { type: 'fernhill:payment-token', token: outcome.data.token, last4: outcome.data.last4 },
        parentOrigin
      );
    }).catch(function () {
      button.disabled = false;
      result.textContent = 'The card could not be checked. Try again.';
    });
  });
})();
</script>
</body>
</html>`;

export function createPaymentsApp(): express.Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '10kb' }));

  app.get('/frame', (_req, res) => {
    res.type('html').send(FRAME_HTML);
  });

  app.post('/tokenize', (req, res) => {
    const body = bodyOf(req);
    const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '');
    const number = text(body.number).replace(/[\s-]/g, '');
    const fields: Record<string, string> = {};
    if (!text(body.name)) fields.name = 'Enter the name on the card.';
    if (!/^\d{16}$/.test(number)) fields.number = 'Enter a 16-digit card number.';
    if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(text(body.expiry))) fields.expiry = 'Enter the expiry date as MM/YY.';
    if (!/^\d{3}$/.test(text(body.cvc))) fields.cvc = 'Enter the 3-digit security code.';
    if (Object.keys(fields).length > 0) throw validationError(fields);

    const last4 = number.slice(-4);
    const token = `tok_${randomBytes(12).toString('hex')}`;
    tokens.set(token, { last4, outcome: outcomeFor(last4), createdAt: Date.now() });
    res.status(201).json({ token, last4 });
  });

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.use(apiNotFound);
  app.use(errorHandler);
  return app;
}
