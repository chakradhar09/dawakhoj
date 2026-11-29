import { useEffect, useMemo, useRef, useState } from 'react';
import { Search, Plus, Download, Upload, Pencil, X, ChevronUp, ChevronDown } from 'lucide-react';
import { api, getToken } from './api.js';
import { qty } from './i18n.js';
import { RxBadge, daysTo, expiryLabel, expiryState, stockState } from './ui.jsx';

const COLS = [
  ['brand', 'Brand'], ['salt', 'Salt and strength'], ['form', 'Form'], ['rack', 'Rack'], ['shelf', 'Shelf'],
  ['qty', 'Stock'], ['expiry', 'Expiry'], ['updated_at', 'Updated'],
];
const EMPTY = { brand: '', salt: '', strength: '', form: 'tablet', unit: 'strip', pack: 10, rack: 'A1', shelf: 1, qty: 0, reorder: 50, expiry: '', rx: 0, aliases: '' };
// sqlite datetime('now') is UTC without a zone
const when = (s) => (s ? new Date(`${s.replace(' ', 'T')}Z`).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '');
const groupBy = (xs, f) => xs.reduce((m, x) => ((m[f(x)] ||= []).push(x), m), {});

export default function Inventory({ items, highlight, reload, racks }) {
  const [q, setQ] = useState('');
  const [sort, setSort] = useState(['brand', 1]);
  const [rackOpen, setRackOpen] = useState(null);
  const [edit, setEdit] = useState(null);
  const [msg, setMsg] = useState('');
  const [changes, setChanges] = useState([]);
  const fileRef = useRef();
  useEffect(() => { api('/api/changes').then(setChanges).catch(() => {}); }, [items]);

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    let f = s ? items.filter((i) => `${i.brand} ${i.salt} ${i.aliases} ${i.rack}`.toLowerCase().includes(s)) : items;
    if (rackOpen) f = f.filter((i) => i.rack === rackOpen);
    const [key, dir] = sort;
    return [...f].sort((a, b) => (typeof a[key] === 'number' ? a[key] - b[key] : String(a[key] ?? '').localeCompare(String(b[key] ?? ''))) * dir);
  }, [items, q, sort, rackOpen]);

  const expiring = items.filter((i) => i.qty > 0 && daysTo(i.expiry) <= 60).sort((a, b) => a.expiry.localeCompare(b.expiry));
  const low = items.filter((i) => i.qty < i.reorder).sort((a, b) => a.qty - b.qty);
  const byRack = useMemo(() => groupBy(items, (i) => i.rack), [items]);
  const hitRack = highlight?.rack;
  const shelves = [...'ABCD'].map((r) => racks.filter((x) => x.startsWith(r) && x.length === 2));
  const special = racks.filter((x) => x.length > 2);

  async function importCsv(file) {
    try {
      const r = await api('/api/items/import', { method: 'POST', raw: await file.text() });
      setMsg(`Imported ${r.added} new and updated ${r.updated} items.${r.errors.length ? ` Skipped: ${r.errors.join('; ')}` : ''}`);
    } catch (e) { setMsg(`Import failed: ${e.message}`); }
    fileRef.current.value = '';
  }
  async function exportCsv() {
    const res = await fetch('/api/items.csv', { headers: { Authorization: `Bearer ${getToken()}` } });
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(await res.blob()), download: 'dawakhoj-items.csv' });
    a.click();
    URL.revokeObjectURL(a.href);
  }

  const rack = (code, w) => {
    const list = byRack[code] || [];
    const out = list.filter((i) => i.qty === 0).length;
    const lowN = list.filter((i) => i.qty > 0 && i.qty < i.reorder).length;
    const hit = code === hitRack;
    return (
      <button key={`${code}-${hit ? highlight.at : ''}`} onClick={() => setRackOpen(rackOpen === code ? null : code)} aria-pressed={rackOpen === code}
        aria-label={`Rack ${code}, ${list.length} items${out ? `, ${out} out of stock` : ''}${lowN ? `, ${lowN} low` : ''}${hit ? ', last asked' : ''}`}
        className={`text-left rounded-md border px-2 py-1.5 ${w ? 'col-span-3' : ''} ${rackOpen === code ? 'border-ink border-2' : 'border-line'} ${hit ? 'rack-mark' : 'bg-tag'}`}>
        <span className={`tag-code block ${w ? 'text-xl' : 'text-[1.7rem]'}`}>{code}</span>
        <span className="flex flex-wrap gap-x-1.5 text-xs text-ink-2 tag-num [&>*]:whitespace-nowrap">
          <span>{list.length ? `${list.length} item${list.length > 1 ? 's' : ''}` : 'empty'}</span>
          {out > 0 && <span className="text-out font-semibold">{out} out</span>}
          {lowN > 0 && <span className="text-amber font-semibold">{lowN} low</span>}
        </span>
      </button>
    );
  };

  return (
    <section className="p-4 flex flex-col gap-5 min-w-0" aria-label="Inventory">
      <div className="grid xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] gap-5">
        <div>
          <h2 className="text-lg font-bold mb-2">Racks{hitRack && <span className="font-normal text-ink-2"> · last asked about <b className="text-ink">{hitRack}</b></span>}</h2>
          <div className="flex flex-col gap-1.5">
            {shelves.map((row, i) => (
              <div key={i} className="grid grid-cols-6 gap-1.5">{row.map((c) => rack(c))}</div>
            ))}
            <div className="grid grid-cols-6 gap-1.5 mt-1">{special.map((c) => rack(c, true))}</div>
          </div>
        </div>
        <div className="grid sm:grid-cols-2 xl:grid-cols-1 gap-4 content-start">
          <Panel title="Expired or expiring in 60 days" count={expiring.length} items={expiring} right={(i) => expiryState(i.expiry) === 'expired'
            ? <span className="tag-num text-out font-bold">Expired {expiryLabel(i.expiry)}</span>
            : <span className="tag-num text-amber font-semibold">{expiryLabel(i.expiry)}</span>} />
          <Panel title="Below reorder level" count={low.length} items={low} right={(i) => <span className="tag-num"><b className={i.qty === 0 ? 'text-out' : 'text-amber'}>{i.qty === 0 ? 'None' : qty(i.qty, i, 'en')}</b><span className="text-ink-2"> of {qty(i.reorder, i, 'en')}</span></span>} />
          <div className="rounded-lg border border-line bg-tag sm:col-span-2 xl:col-span-1">
            <h3 className="px-3 pt-2.5 pb-1.5 font-bold">Recent changes</h3>
            <ul tabIndex={0} aria-label="Recent changes" className="max-h-44 overflow-y-auto divide-y divide-line/70 text-sm">
              {changes.slice(0, 15).map((c) => (
                <li key={c.id} className={`px-3 py-1.5 flex justify-between gap-3 ${c.undone && c.source !== 'undo' ? 'text-ink-2 line-through' : ''}`}>
                  <span>{c.summary} <span className="text-ink-2 no-underline">({c.source})</span></span>
                  <span className="text-ink-2 whitespace-nowrap tag-num">{when(c.at)}</span>
                </li>
              ))}
              {!changes.length && <li className="px-3 py-2 text-ink-2">No changes yet. Voice and desktop edits show up here.</li>}
            </ul>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap gap-2 items-center">
          <h2 className="text-lg font-bold mr-auto">Stock{rackOpen && <span className="font-normal text-ink-2"> in rack {rackOpen}</span>}</h2>
          {rackOpen && <button onClick={() => setRackOpen(null)} className="inline-flex items-center gap-1 rounded-lg border border-line bg-tag px-3 py-2 text-sm"><X className="size-4" aria-hidden />Show all racks</button>}
          <label className="relative flex-1 min-w-48 max-w-sm">
            <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-ink-2" aria-hidden />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search brand, salt or rack" aria-label="Search stock"
              className="w-full rounded-lg border border-line bg-tag pl-9 pr-3 py-2 focus:border-chem focus-visible:outline-none" />
          </label>
          <button onClick={() => setEdit(EMPTY)} className="inline-flex items-center gap-1.5 rounded-lg bg-chem text-tag px-3 py-2 font-semibold"><Plus className="size-4" aria-hidden />Add item</button>
          <button onClick={exportCsv} className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-tag px-3 py-2"><Download className="size-4" aria-hidden />Export CSV</button>
          <label className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-tag px-3 py-2 cursor-pointer focus-within:outline-3 focus-within:outline-chem">
            <Upload className="size-4" aria-hidden />Import CSV
            <input ref={fileRef} type="file" accept=".csv,text/csv" className="sr-only" onChange={(e) => e.target.files[0] && importCsv(e.target.files[0])} />
          </label>
        </div>
        {msg && <p className="text-sm rounded-lg bg-tag border border-line px-3 py-2" role="status">{msg}</p>}

        <div className="relative overflow-x-auto rounded-lg border border-line bg-tag">
          <table className="w-full text-sm">
            <thead className="text-left text-ink-2 border-b border-line">
              <tr>
                {COLS.map(([key, label]) => (
                  <th key={key} className="px-3 py-2 font-medium whitespace-nowrap" aria-sort={sort[0] === key ? (sort[1] > 0 ? 'ascending' : 'descending') : 'none'}>
                    <button onClick={() => setSort([key, sort[0] === key ? -sort[1] : 1])} className="inline-flex items-center gap-0.5 hover:text-ink">
                      {label}{sort[0] === key && (sort[1] > 0 ? <ChevronUp className="size-3.5" aria-hidden /> : <ChevronDown className="size-3.5" aria-hidden />)}
                    </button>
                  </th>
                ))}
                <th className="px-3 py-2"><span className="sr-only">Edit</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/70">
              {rows.map((i) => {
                const st = stockState(i), ex = expiryState(i.expiry);
                return (
                  <tr key={i.id} className={i.rack === hitRack ? 'bg-mark/35' : 'hover:bg-ground/60'}>
                    <td className="px-3 py-2 whitespace-nowrap"><span className="font-semibold">{i.brand}</span> {!!i.rx && <RxBadge />}</td>
                    <td className="px-3 py-2 text-ink-2">{i.salt} {i.strength}</td>
                    <td className="px-3 py-2 text-ink-2">{i.form}</td>
                    <td className="px-3 py-1"><span className="tag-code text-xl">{i.rack}</span></td>
                    <td className="px-3 py-2 tag-num">{i.shelf}</td>
                    <td className="px-3 py-2 whitespace-nowrap tag-num">
                      <b className={st === 'out' ? 'text-out' : st === 'low' ? 'text-amber' : ''}>{qty(i.qty, i, 'en')}</b>
                      {st !== 'ok' && <span className={`ml-1.5 text-xs font-semibold ${st === 'out' ? 'text-out' : 'text-amber'}`}>{st === 'out' ? 'out' : 'low'}</span>}
                    </td>
                    <td className={`px-3 py-2 whitespace-nowrap tag-num ${ex === 'expired' ? 'text-out font-bold' : ex === 'soon' ? 'text-amber font-semibold' : ''}`}>{ex === 'expired' && 'Expired '}{expiryLabel(i.expiry)}</td>
                    <td className="px-3 py-2 text-xs text-ink-2 whitespace-nowrap tag-num">{when(i.updated_at)}</td>
                    <td className="px-2 py-1"><button onClick={() => setEdit(i)} aria-label={`Edit ${i.brand}`} className="rounded-md p-2 text-ink-2 hover:bg-ground hover:text-ink"><Pencil className="size-4" aria-hidden /></button></td>
                  </tr>
                );
              })}
              {!rows.length && <tr><td colSpan={COLS.length + 1} className="px-3 py-6 text-center text-ink-2">No item matches “{q}”. Check the spelling or add it with Add item.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      {edit && <ItemForm item={edit} racks={racks} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); reload(); }} />}
    </section>
  );
}

function Panel({ title, count, items, right }) {
  return (
    <div className="rounded-lg border border-line bg-tag">
      <h3 className="px-3 pt-2.5 pb-1.5 font-bold flex justify-between">{title}<span className="tag-num text-ink-2 font-medium">{count}</span></h3>
      <ul tabIndex={0} aria-label={title} className="max-h-44 overflow-y-auto divide-y divide-line/70 text-sm">
        {items.map((i) => (
          <li key={i.id} className="px-3 py-1.5 flex justify-between gap-2">
            <span className="truncate">{i.brand} <span className="text-ink-2 tag-num">{i.rack}</span></span>{right(i)}
          </li>
        ))}
        {!items.length && <li className="px-3 py-2 text-ink-2">Nothing here right now.</li>}
      </ul>
    </div>
  );
}

function ItemForm({ item, racks, onClose, onSaved }) {
  // stock is stored in tablets; the form edits it as strips + loose tablets
  const p0 = item.pack || 1;
  const [f, setF] = useState({ ...item, strips: Math.floor(item.qty / p0), loose: item.qty % p0, reorderStrips: Math.ceil(item.reorder / p0) });
  const pack = Math.max(1, parseInt(f.pack, 10) || 1);
  const [err, setErr] = useState('');
  const set = (key) => (e) => setF({ ...f, [key]: e.target.type === 'checkbox' ? (e.target.checked ? 1 : 0) : e.target.value });
  async function save(e) {
    e.preventDefault();
    try {
      const { strips, loose, reorderStrips, ...rest } = f;
      const body = { ...rest, pack, qty: (parseInt(strips, 10) || 0) * pack + (pack > 1 ? parseInt(loose, 10) || 0 : 0), reorder: (parseInt(reorderStrips, 10) || 0) * pack };
      await api(item.id ? `/api/items/${item.id}` : '/api/items', { method: item.id ? 'PUT' : 'POST', body });
      onSaved();
    } catch (x) { setErr(x.message); }
  }
  const box = 'mt-1 w-full rounded-lg border border-line bg-tag px-2.5 py-2 focus:border-chem focus-visible:outline-none';
  const field = (key, label, props = {}) => (
    <label className="block text-sm"><span className="font-medium">{label}</span><input value={f[key] ?? ''} onChange={set(key)} className={box} {...props} /></label>
  );
  return (
    <div className="fixed inset-0 bg-ink/40 grid place-items-center p-4 z-10" role="dialog" aria-modal="true" aria-label={item.id ? `Edit ${item.brand}` : 'Add item'} onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <form onSubmit={save} className="bg-tag rounded-xl w-full max-w-lg max-h-[90dvh] overflow-auto shadow-[0_12px_32px_-12px_rgb(14_31_24/0.5)]">
        <div className="h-2 bg-chem" />
        <div className="p-5 grid grid-cols-2 gap-3">
          <h2 className="col-span-2 text-xl font-bold">{item.id ? `Edit ${item.brand}` : 'Add item'}</h2>
          <div className="col-span-2">{field('brand', 'Brand', { required: true, autoFocus: true })}</div>
          {field('salt', 'Salt')}
          {field('strength', 'Strength')}
          {field('form', 'Form')}
          <label className="block text-sm"><span className="font-medium">Unit</span>
            <select value={f.unit} onChange={set('unit')} className={box}>{['strip', 'bottle', 'tube', 'vial', 'sachet'].map((u) => <option key={u}>{u}</option>)}</select></label>
          <label className="block text-sm"><span className="font-medium">Rack</span>
            <select value={f.rack} onChange={set('rack')} className={box}>{racks.map((r) => <option key={r}>{r}</option>)}</select></label>
          {field('shelf', 'Shelf', { type: 'number', min: 1 })}
          {field('pack', f.unit === 'strip' ? 'Tablets per strip (1 = count whole)' : `Per ${f.unit} (1 = count whole)`, { type: 'number', min: 1 })}
          {field('strips', `Stock (${f.unit}s)`, { type: 'number', min: 0 })}
          {pack > 1 ? field('loose', 'Plus loose tablets', { type: 'number', min: 0, max: pack - 1 }) : <span />}
          {field('reorderStrips', `Reorder below (${f.unit}s)`, { type: 'number', min: 0 })}
          {field('expiry', 'Nearest expiry', { type: 'date' })}
          <label className="flex items-center gap-2 mt-6 text-sm font-medium"><input type="checkbox" checked={!!f.rx} onChange={set('rx')} className="size-5 accent-chem" />Prescription only (Rx)</label>
          <div className="col-span-2">{field('aliases', 'Other names people say (separate with |, Hindi and Telugu script welcome)')}</div>
          {err && <p role="alert" className="col-span-2 rounded-lg bg-out-wash text-out px-3 py-2">{err}</p>}
          <div className="col-span-2 flex gap-2 justify-end">
            <button type="button" onClick={onClose} className="rounded-lg border border-line px-4 py-2">Cancel</button>
            <button className="rounded-lg bg-chem text-tag px-4 py-2 font-semibold">{item.id ? 'Save changes' : 'Add item'}</button>
          </div>
        </div>
      </form>
    </div>
  );
}
