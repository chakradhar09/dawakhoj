// Small shared pieces of the shelf-tag world.
export const RxBadge = ({ big }) => (
  <span title="Prescription only" className={`inline-flex items-center rounded-[3px] border-2 border-out text-out font-extrabold leading-none ${big ? 'px-2 py-1 text-base' : 'px-1 py-0.5 text-xs'}`}>
    Rx only
  </span>
);

export const daysTo = (iso) => (iso ? Math.ceil((new Date(iso) - Date.now()) / 864e5) : Infinity);
export const expiryLabel = (iso, lang = 'en') =>
  iso ? new Date(iso).toLocaleDateString(`${lang}-IN`, { month: 'short', year: 'numeric', timeZone: 'UTC' }) : '—';

/** expired / soon (≤60 days) / ok */
export const expiryState = (iso) => { const d = daysTo(iso); return d < 0 ? 'expired' : d <= 60 ? 'soon' : 'ok'; };
export const stockState = (i) => (i.qty === 0 ? 'out' : i.qty < i.reorder ? 'low' : 'ok');
