import { Link } from 'react-router-dom';
import { useDocumentTitle } from '../hooks';

export function NotFound() {
  useDocumentTitle('Page not found');
  return (
    <div className="page page-narrow">
      <h1>Page not found</h1>
      <p>There is nothing at this address. It may have moved, or the link may be wrong.</p>
      <p>
        <Link className="button" to="/">
          Go to the home page
        </Link>
      </p>
    </div>
  );
}

export function Forbidden() {
  useDocumentTitle('No access');
  return (
    <div className="page page-narrow">
      <h1>You do not have access to this page</h1>
      <p>This part of the site is for Fernhill staff. Your account does not include it.</p>
      <p>
        <Link className="button" to="/">
          Go to the home page
        </Link>
      </p>
    </div>
  );
}

const QUESTIONS = [
  {
    q: 'Is anything here really for sale?',
    a: 'No. Fernhill Outfitters is a practice store for learning test automation. No order is ever shipped and no card is ever charged.',
  },
  {
    q: 'Which card numbers can I use?',
    a: 'Any 16-digit number works. A number ending in 0002 is declined. A number ending in 0003 is approved after five seconds. Never enter a real card.',
  },
  {
    q: 'How much is shipping?',
    a: 'Shipping is $9.00, and free on orders of $150.00 or more.',
  },
  {
    q: 'How long do I stay logged in?',
    a: 'You are logged out after a period without activity, 30 minutes unless the store is set up differently. A warning appears two minutes before.',
  },
  {
    q: 'Can I cancel an order?',
    a: 'Store staff can cancel an order until it ships. The stock goes back on sale when they do.',
  },
];

export function Help() {
  useDocumentTitle('Help');
  return (
    <div className="page page-narrow">
      <h1>Help</h1>
      <p>Answers to the questions people ask most about this store.</p>
      <div className="faq">
        {QUESTIONS.map((item) => (
          <details key={item.q}>
            <summary>{item.q}</summary>
            <p>{item.a}</p>
          </details>
        ))}
      </div>
    </div>
  );
}
