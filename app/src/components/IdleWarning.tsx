import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { onSessionExpiry, setSessionExpiry } from '../api';
import { useAnnounce, useAuth } from '../state';

/** The warning appears this long before the login runs out. */
export const IDLE_WARNING_MS = 2 * 60_000;

/**
 * Warns a logged-in visitor shortly before their login expires, and checks with the
 * server when it does. Both moments are plain timers on the page's clock.
 */
export function IdleWarning() {
  const { account, refresh, logout } = useAuth();
  const navigate = useNavigate();
  const announce = useAnnounce();
  const dialog = useRef<HTMLDialogElement>(null);
  const [expiresAt, setExpiresAt] = useState<number | null>(null);
  const [warning, setWarning] = useState(false);

  useEffect(() => onSessionExpiry(setExpiresAt), []);

  useEffect(() => {
    if (!account || expiresAt === null) {
      setWarning(false);
      return;
    }
    const now = Date.now();
    setWarning(now >= expiresAt - IDLE_WARNING_MS);
    const warnTimer = window.setTimeout(() => setWarning(true), Math.max(0, expiresAt - IDLE_WARNING_MS - now));
    const expireTimer = window.setTimeout(
      () => {
        // The server decides. If it still knows the login, this request has just
        // renewed it and the timers start again.
        // A page that needs a login then redirects by itself (see Require in App.tsx);
        // on any other page the visitor simply carries on as a guest.
        refresh()
          .then((current) => {
            if (current) return;
            setSessionExpiry(null);
            announce('You were logged out after a period without activity.');
          })
          .catch(() => {});
      },
      Math.max(0, expiresAt - now),
    );
    return () => {
      window.clearTimeout(warnTimer);
      window.clearTimeout(expireTimer);
    };
  }, [account, expiresAt, refresh, announce]);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (warning && !element.open) element.showModal();
    if (!warning && element.open) element.close();
  }, [warning]);

  if (!account) return null;

  const time =
    expiresAt === null
      ? ''
      : new Date(expiresAt).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

  return (
    <dialog
      ref={dialog}
      className="dialog"
      role="alertdialog"
      aria-labelledby="idle-title"
      aria-describedby="idle-text"
      onCancel={(event) => event.preventDefault()}
    >
      <h2 id="idle-title">Are you still there?</h2>
      <p id="idle-text">For your security, you will be logged out at {time} unless you continue.</p>
      <div className="dialog-actions">
        <button
          type="button"
          className="button"
          onClick={() => {
            // Any request renews the login; this one also confirms who is logged in.
            refresh().catch(() => {});
          }}
        >
          Stay logged in
        </button>
        <button
          type="button"
          className="button button-quiet"
          onClick={() => {
            logout()
              .catch(() => {})
              .finally(() => navigate('/'));
          }}
        >
          Log out
        </button>
      </div>
    </dialog>
  );
}
