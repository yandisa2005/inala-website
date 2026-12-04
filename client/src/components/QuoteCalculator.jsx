import { useMemo, useState } from "react";
import { api, money } from "../api";

export default function QuoteCalculator({ cfg, user, message, setMessage, onNeedAuth, onSaved }) {
  const types = Object.keys(cfg.rates);
  const [sqft, setSqft] = useState("400");
  const [type, setType] = useState(types[0]);
  const [extras, setExtras] = useState([]);
  const [saving, setSaving] = useState(false);

  const est = useMemo(() => {
    const sq = parseFloat(sqft);
    if (!(sq > 0)) return null;
    const base = sq * cfg.rates[type];
    const add = cfg.extras.filter((e) => extras.includes(e.id)).reduce((s, e) => s + e.price, 0);
    const sub = base + add;
    return { sq, base, add, total: Math.max(sub, cfg.minCharge), minApplied: sub < cfg.minCharge };
  }, [sqft, type, extras, cfg]);

  const toggle = (id) =>
    setExtras((x) => (x.includes(id) ? x.filter((i) => i !== id) : [...x, id]));

  async function save() {
    if (!est) { setMessage("Enter the square footage first."); return; }
    if (!user) { setMessage("Sign in or create an account to save this quote."); onNeedAuth(); return; }
    setSaving(true);
    try {
      await api("/api/quotes", { method: "POST", body: { sqft: est.sq, carpetType: type, extras } });
      setMessage("Quote saved. It now appears under My quotes.");
      onSaved();
    } catch (e) {
      if (e.status === 401) onNeedAuth();
      setMessage(e.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="calc" role="form" aria-labelledby="calcTitle">
      <h2 id="calcTitle">Get your estimate</h2>

      <label htmlFor="sqft">Carpet area to clean (square feet)</label>
      <input id="sqft" type="number" min="1" max="20000" inputMode="numeric"
             value={sqft} onChange={(e) => setSqft(e.target.value)} />

      <label htmlFor="ctype">Carpet type</label>
      <select id="ctype" value={type} onChange={(e) => setType(e.target.value)}>
        {types.map((t) => (
          <option key={t} value={t}>{t} (${cfg.rates[t].toFixed(2)}/sq ft)</option>
        ))}
      </select>

      <label>Extras</label>
      <div className="checks">
        {cfg.extras.map((e) => (
          <label key={e.id}>
            <input type="checkbox" checked={extras.includes(e.id)} onChange={() => toggle(e.id)} />
            {e.label} (+${e.price})
          </label>
        ))}
      </div>

      <div className="result" aria-live="polite">
        <div className="price">{est ? money(est.total) : "$0"}</div>
        <div className="small">
          {est
            ? `${money(est.base)} for carpet` +
              (est.add ? ` + ${money(est.add)} extras` : "") +
              (est.minApplied ? ` (minimum charge of ${money(cfg.minCharge)} applies)` : "") +
              ". Estimate only; we confirm the final price before booking."
            : "Enter the square footage to see an estimate."}
        </div>
      </div>

      <div className="actions">
        <button type="button" onClick={save} disabled={saving}>Save this quote</button>
      </div>
      <p className="err" role="status">{message}</p>
    </div>
  );
}
