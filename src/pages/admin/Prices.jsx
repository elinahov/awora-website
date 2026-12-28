import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase.js';
import { useCatalog } from '../../lib/catalog.jsx';
import { COVER_SHAPES, DECOR_SIZES, OUTLINE_SHAPES, PATTERNS } from '../../data/seed.js';
import { ALL_PATTERNS, mergePricing } from '../../lib/config.js';
import { Msg } from '../../components/Form.jsx';

const Num = ({ label, value, onChange, unit = '֏', step = '100' }) => (
  <label className="price-row"><span>{label}</span><input type="number" min="0" step={step} value={value} onChange={e => onChange(Math.max(0, Number(e.target.value) || 0))} /><span className="small">{unit}</span></label>
);

const WEIGHTS = [
  ['cover', 'Cover, first section'], ['coverExtra', 'Cover, each extra section'],
  ['outline', 'Outline frame, first section'], ['outlineExtra', 'Outline frame, each extra section'],
  ['cake-stands', 'Cake stand'], ['candy-bowls', 'Candy bowl'], ['festive-switches', 'Festive switch & socket decor'], ['item', 'Other photo product'],
  ['tray', 'Tray'], ['frame', 'Photo frame'], ['mirror', 'Mirror']
];
const DAYS = [['yerevan', 'Yerevan'], ['regions', 'Rest of Armenia'], ['near', 'Europe and CIS'], ['far', 'Other countries'], ['ems', 'EMS (heavy orders)']];

// Prices in AMD. Saved to settings.pricing; the storefront and /api/order both use it.
export default function Prices() {
  const catalog = useCatalog();
  const [p, setP] = useState(null);
  const [msg, setMsg] = useState({});

  useEffect(() => {
    supabase.from('settings').select('value').eq('key', 'pricing').maybeSingle()
      .then(({ data, error }) => { if (error) setMsg({ err: error.message }); setP(mergePricing(data?.value)); });
  }, []);
  if (!p) return <p className="small">Loading…</p>;

  const upd = fn => { setP(v => fn(structuredClone(v))); setMsg({}); };
  const save = async () => {
    const { error } = await supabase.from('settings').upsert({ key: 'pricing', value: p, updated_at: new Date().toISOString() });
    if (error) setMsg({ err: error.message }); else { setMsg({ ok: 'Prices saved' }); catalog.reload(); }
  };

  return (
    <div className="prices">
      <p className="small">A cover costs: first section + each extra section + shape + pattern + each lever topper. An outline frame is priced the same way from its own table (lever toppers share the cover price). An object costs: size + pattern. Orders already placed keep their prices.</p>
      <div className="prices__grid">
        <div className="card-box">
          <h3>Covers</h3>
          <Num label="First section" value={p.coverFirst} onChange={v => upd(x => { x.coverFirst = v; return x; })} />
          <Num label="Each extra section" value={p.coverExtra} onChange={v => upd(x => { x.coverExtra = v; return x; })} />
          <Num label="Lever topper (each)" value={p.lever} onChange={v => upd(x => { x.lever = v; return x; })} />
          <h4>Shape surcharge</h4>
          {COVER_SHAPES.map(s => <Num key={s.id} label={s.name.en} value={p.shapes[s.id]} onChange={v => upd(x => { x.shapes[s.id] = v; return x; })} />)}
        </div>
        <div className="card-box">
          <h3>Outline frames</h3>
          <Num label="First section" value={p.outline.first} onChange={v => upd(x => { x.outline.first = v; return x; })} />
          <Num label="Each extra section" value={p.outline.extra} onChange={v => upd(x => { x.outline.extra = v; return x; })} />
          <h4>Shape surcharge</h4>
          {OUTLINE_SHAPES.map(s => <Num key={s.id} label={s.name.en} value={p.outline.shapes[s.id]} onChange={v => upd(x => { x.outline.shapes[s.id] = v; return x; })} />)}
        </div>
        <div className="card-box">
          <h3>Pattern surcharge</h3>
          <p className="small">Applies to covers, outline frames and objects. Complex patterns get the complex surcharge plus their own price.</p>
          <Num label="Complex pattern surcharge" value={p.complexPattern} onChange={v => upd(x => { x.complexPattern = v; return x; })} />
          <h4>Per pattern</h4>
          {ALL_PATTERNS.map(s => <Num key={s.id} label={`${s.name.en}${s.complex ? ' · complex' : ''}${PATTERNS.some(x => x.id === s.id) ? '' : ' (covers & outline frames)'}`} value={p.patterns[s.id]} onChange={v => upd(x => { x.patterns[s.id] = v; return x; })} />)}
        </div>
        <div className="card-box">
          <h3>Objects by size</h3>
          {Object.entries(DECOR_SIZES).map(([kind, sizes]) => (
            <div key={kind}><h4>{kind}</h4>
              {sizes.map(s => <Num key={s.id} label={`${s.id.toUpperCase()} · ${s.dims}`} value={p.sizes[kind][s.id]} onChange={v => upd(x => { x.sizes[kind][s.id] = v; return x; })} />)}
            </div>
          ))}
        </div>
        <div className="card-box">
          <h3>Delivery estimate</h3>
          <p className="small">Checkout shows an approximate cost from HayPost's tariffs, picking the cheapest service for the weight and country. The weights are guesses: weigh a few real pieces and correct them.</p>
          <Num label="Added to HayPost's price" unit="%" step="1" value={p.delivery.markup} onChange={v => upd(x => { x.delivery.markup = v; return x; })} />
          <h4>Weight</h4>
          <Num label="Box and packing, per order" unit="g" step="10" value={p.delivery.packing} onChange={v => upd(x => { x.delivery.packing = v; return x; })} />
          {WEIGHTS.map(([k, label]) => <Num key={k} label={label} unit="g" step="10" value={p.delivery.weights[k]} onChange={v => upd(x => { x.delivery.weights[k] = v; return x; })} />)}
          <h4>Working days</h4>
          {DAYS.map(([k, label]) => ['from', 'to'].map((end, i) => <Num key={k + end} label={`${label}, ${end}`} unit="" step="1" value={p.delivery.days[k][i]} onChange={v => upd(x => { x.delivery.days[k][i] = v; return x; })} />))}
        </div>
      </div>
      <Msg kind="error">{msg.err}</Msg><Msg>{msg.ok}</Msg>
      <button className="btn btn--ink" onClick={save}>Save prices</button>
    </div>
  );
}
