export const RxBadge = () => <span className="rounded bg-purple-700 text-white text-xs font-bold px-2 py-0.5" title="Prescription only">Rx only</span>;

export const daysTo = (iso) => (iso ? Math.ceil((new Date(iso) - Date.now()) / 864e5) : Infinity);
export const expiryLabel = (iso) =>
  iso ? new Date(iso).toLocaleDateString('en-IN', { month: 'short', year: 'numeric', timeZone: 'UTC' }) : '—';
