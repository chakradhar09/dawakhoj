import { useMemo, useRef, useState } from 'react';
import { api, getToken } from './api.js';
import { RxBadge, daysTo, expiryLabel } from './ui.jsx';

const COLS = [
  ['brand', 'Brand'], ['salt', 'Salt + strength'], ['form', 'Form'], ['rack', 'Rack'], ['shelf', 'Shelf'],
  ['qty', 'Qty'], ['expiry', 'Nearest expiry'], ['rx', 'Rx'], ['updated_at', 'Last updated'],
];
const EMPTY = { brand: '', salt: '', strength: '', form: 'tablet', unit: 'strip', rack: 'A1', shelf: 1, qty: 0, reorder: 5, expiry: '', rx: 0, aliases: '' };

export default function Inventory({ items, highlight, reload, racks }) {
  const [q, setQ] = useState('');
  const [sort, setSort] = useState(['brand', 1]);
  const [rackOpen, setRackOpen] = useState(null);
  const [edit, setEdit] = useState(null);
  const [msg, setMsg] = useState('');
  const fileRef = useRef();

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    const f = s ? items.filter((i) => `${i.brand} ${i.salt} ${i.aliases} ${i.rack}`.toLowerCase().includes(s)) : items;
    const [k, dir] = sort;
    return [...f].sort((a, b) => (typeof a[k] === 'number' ? a[k] - b[k] : String(a[k] ?? '').localeCompare(String(b[k] ?? ''))) * dir);
  }, [items, q, sort]);

  const expiring = items.filter((i) => i.qty > 0 && daysTo(i.expiry) <= 60).sort((a, b) => a.expiry.localeCompare(b.expiry));
  const low = items.filter((i) => i.qty < i.reorder).sort((a, b) => a.qty - b.qty);
  const byRack = useMemo(() => Object.groupBy ? Object.groupBy(items, (i) => i.rack) : items.reduce((m, i) => ((m[i.rack] ||= []).push(i), m), {}), [items]);
  const hitRack = highlight?.rack;

  async function importCsv(file) {
    try {
      const r = await api('/api/items/import', { method: 'POST', raw: await file.text() });
      setMsg(`Imported: ${r.added} added, ${r.updated} updated${r.errors.length ? `. Skipped: ${r.errors.join('; ')}` : ''}`);
    } catch (e) { setMsg(e.message); }
    fileRef.current.value = '';
  }
  async function exportCsv() {
    const res = await fetch('/api/items.csv', { headers: { Authorization: `Bearer ${getToken()}` } });
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(await res.blob()), download: 'dawakhoj-items.csv' });
    a.click();
    URL.revokeObjectURL(a.href);
  }

  return (
    <section className="p-4 space-y-4 min-w-0" aria-label="Inventory">
      <div>
        <h2 className="text-xl font-bold mb-2">Rack map {hitRack && <span className="text-base font-normal text-slate-600">· last voice query: <b>{hitRack}</b></span>}</h2>
        <div className="grid grid-cols-6 gap-2">
          {racks.map((r) => {
            const list = byRack[r] || [];
            const warn = list.some((i) => i.qty === 0 || i.qty < i.reorder);
            const hit = r === hitRack;
            return (
              <button key={`${r}-${hit ? highlight.at : ''}`} onClick={() => setRackOpen(rackOpen === r ? null : r)} aria-pressed={rackOpen === r}
                className={`rounded-xl border-2 p-2 text-left ${r.length > 2 ? 'col-span-3' : ''} ${hit ? 'bg-yellow-300 border-yellow-600 rack-hit' : rackOpen === r ? 'bg-teal-50 border-teal-700' : 'bg-white border-slate-300'}`}>
                <div className="text-2xl font-extrabold leading-none">{r}</div>
                <div className="text-xs text-slate-600 mt-1">{list.length} items {warn && <span className="text-red-700 font-bold">●</span>}</div>
              </button>
            );
          })}
        </div>
        {rackOpen && (
          <div className="mt-2 rounded-xl bg-white border border-slate-200 p-3">
            <h3 className="font-semibold">Rack {rackOpen}</h3>
            {(byRack[rackOpen] || []).length ? (
              <ul className="divide-y">{[...byRack[rackOpen]].sort((a, b) => a.shelf - b.shelf).map((i) => (
                <li key={i.id} className="py-1 flex justify-between gap-2"><span>Shelf {i.shelf}: <b>{i.brand}</b> {!!i.rx && <RxBadge />}</span><span>{i.qty} {i.unit}s</span></li>
              ))}</ul>
            ) : <p className="text-slate-500">Empty</p>}
          </div>
        )}
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <Panel title={`Expiring in 60 days (${expiring.length})`} tone="amber" items={expiring} right={(i) => <span className={daysTo(i.expiry) < 0 ? 'text-red-700 font-bold' : ''}>{expiryLabel(i.expiry)}</span>} />
        <Panel title={`Low stock, below reorder level (${low.length})`} tone="red" items={low} right={(i) => <span><b>{i.qty}</b> / {i.reorder}</span>} />
      </div>

      <div className="flex flex-wrap gap-2 items-center">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search brand, salt, rack…" aria-label="Search" className="flex-1 min-w-48 rounded-lg border border-slate-300 px-3 py-2" />
        <button onClick={() => setEdit(EMPTY)} className="rounded-lg bg-teal-700 text-white px-4 py-2 font-semibold">Add item</button>
        <button onClick={exportCsv} className="rounded-lg border border-slate-400 px-4 py-2">Export CSV</button>
        <label className="rounded-lg border border-slate-400 px-4 py-2 cursor-pointer">
          Import CSV<input ref={fileRef} type="file" accept=".csv,text/csv" className="sr-only" onChange={(e) => e.target.files[0] && importCsv(e.target.files[0])} />
        </label>
      </div>
      {msg && <p className="text-sm rounded bg-slate-100 p-2" role="status">{msg}</p>}

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-slate-100 text-left">
            <tr>
              {COLS.map(([k, label]) => (
                <th key={k} className="px-2 py-2 whitespace-nowrap" aria-sort={sort[0] === k ? (sort[1] > 0 ? 'ascending' : 'descending') : 'none'}>
                  <button onClick={() => setSort([k, sort[0] === k ? -sort[1] : 1])} className="font-semibold">{label}{sort[0] === k ? (sort[1] > 0 ? ' ▲' : ' ▼') : ''}</button>
                </th>
              ))}
              <th className="px-2 py-2"><span className="sr-only">Edit</span></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((i) => {
              const d = daysTo(i.expiry);
              return (
                <tr key={i.id} className={`border-t ${i.rack === hitRack ? 'bg-yellow-50' : ''}`}>
                  <td className="px-2 py-2 font-semibold whitespace-nowrap">{i.brand}</td>
                  <td className="px-2 py-2">{i.salt} {i.strength}</td>
                  <td className="px-2 py-2">{i.form}</td>
                  <td className="px-2 py-2 text-lg font-bold">{i.rack}</td>
                  <td className="px-2 py-2 text-lg font-bold">{i.shelf}</td>
                  <td className={`px-2 py-2 text-lg font-bold whitespace-nowrap ${i.qty === 0 ? 'text-red-700' : i.qty < i.reorder ? 'text-orange-700' : ''}`}>{i.qty} <span className="text-xs font-normal">{i.unit}s</span></td>
                  <td className={`px-2 py-2 whitespace-nowrap ${d < 0 ? 'text-red-700 font-bold' : d <= 60 ? 'text-amber-700 font-semibold' : ''}`}>{expiryLabel(i.expiry)}</td>
                  <td className="px-2 py-2">{i.rx ? <RxBadge /> : ''}</td>
                  <td className="px-2 py-2 text-xs text-slate-500 whitespace-nowrap">{i.updated_at}</td>
                  <td className="px-2 py-2"><button onClick={() => setEdit(i)} className="underline">Edit</button></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {edit && <ItemForm item={edit} racks={racks} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); reload(); }} />}
    </section>
  );
}

function Panel({ title, tone, items, right }) {
  return (
    <div className={`rounded-xl border-2 p-3 bg-white ${tone === 'amber' ? 'border-amber-400' : 'border-red-400'}`}>
      <h3 className="font-bold mb-1">{title}</h3>
      <ul className="divide-y max-h-56 overflow-auto">
        {items.map((i) => <li key={i.id} className="py-1 flex justify-between gap-2"><span>{i.brand} <span className="text-slate-500">· {i.rack}</span></span>{right(i)}</li>)}
        {!items.length && <li className="text-slate-500">None</li>}
      </ul>
    </div>
  );
}

function ItemForm({ item, racks, onClose, onSaved }) {
  const [f, setF] = useState({ ...item });
  const [err, setErr] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? (e.target.checked ? 1 : 0) : e.target.value });
  async function save(e) {
    e.preventDefault();
    try {
      await api(item.id ? `/api/items/${item.id}` : '/api/items', { method: item.id ? 'PUT' : 'POST', body: f });
      onSaved();
    } catch (x) { setErr(x.message); }
  }
  const field = (k, label, props = {}) => (
    <label className="block"><span className="text-sm font-medium">{label}</span>
      <input value={f[k] ?? ''} onChange={set(k)} className="mt-1 w-full rounded border border-slate-300 px-2 py-2" {...props} /></label>
  );
  return (
    <div className="fixed inset-0 bg-black/40 grid place-items-center p-4 z-10" role="dialog" aria-modal="true" aria-label={item.id ? 'Edit item' : 'Add item'} onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <form onSubmit={save} className="bg-white rounded-2xl p-5 w-full max-w-lg grid grid-cols-2 gap-3 max-h-[90dvh] overflow-auto">
        <h2 className="col-span-2 text-xl font-bold">{item.id ? `Edit ${item.brand}` : 'Add item'}</h2>
        <div className="col-span-2">{field('brand', 'Brand', { required: true, autoFocus: true })}</div>
        {field('salt', 'Salt')}
        {field('strength', 'Strength')}
        {field('form', 'Form')}
        <label className="block"><span className="text-sm font-medium">Unit</span>
          <select value={f.unit} onChange={set('unit')} className="mt-1 w-full rounded border border-slate-300 px-2 py-2">
            {['strip', 'bottle', 'tube', 'vial', 'sachet'].map((u) => <option key={u}>{u}</option>)}
          </select></label>
        <label className="block"><span className="text-sm font-medium">Rack</span>
          <select value={f.rack} onChange={set('rack')} className="mt-1 w-full rounded border border-slate-300 px-2 py-2">
            {racks.map((r) => <option key={r}>{r}</option>)}
          </select></label>
        {field('shelf', 'Shelf', { type: 'number', min: 1 })}
        {field('qty', 'Quantity', { type: 'number', min: 0 })}
        {field('reorder', 'Reorder level', { type: 'number', min: 0 })}
        {field('expiry', 'Nearest expiry', { type: 'date' })}
        <label className="flex items-center gap-2 mt-6"><input type="checkbox" checked={!!f.rx} onChange={set('rx')} className="w-5 h-5" /> Rx only</label>
        <div className="col-span-2">{field('aliases', 'Aliases (separate with |, include Hindi/Telugu script)')}</div>
        {err && <p role="alert" className="col-span-2 text-red-700">{err}</p>}
        <div className="col-span-2 flex gap-2 justify-end">
          <button type="button" onClick={onClose} className="rounded-lg border px-4 py-2">Cancel</button>
          <button className="rounded-lg bg-teal-700 text-white px-4 py-2 font-semibold">Save</button>
        </div>
      </form>
    </div>
  );
}
