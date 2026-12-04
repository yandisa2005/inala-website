import { useEffect, useRef, useState } from "react";
import { api } from "../api";

export default function AuthDialog({ open, initialMode, onClose, onSuccess }) {
  const ref = useRef(null);
  const [mode, setMode] = useState(initialMode);
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const up = mode === "up";

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) { setMode(initialMode); setError(""); d.showModal(); }
    if (!open && d.open) d.close();
  }, [open, initialMode]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit() {
    setBusy(true);
    setError("");
    try {
      const body = { email: form.email, password: form.password };
      if (up) body.name = form.name;
      const d = await api(up ? "/api/register" : "/api/login", { method: "POST", body });
      setForm((f) => ({ ...f, password: "" }));
      onSuccess(d.user);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog ref={ref} onClose={onClose} aria-labelledby="authTitle">
      <h2 id="authTitle">{up ? "Create your account" : "Sign in"}</h2>
      {up && (
        <>
          <label htmlFor="aname">Full name</label>
          <input id="aname" type="text" autoComplete="name" value={form.name} onChange={set("name")} />
        </>
      )}
      <label htmlFor="aemail">Email</label>
      <input id="aemail" type="email" autoComplete="email" value={form.email} onChange={set("email")} />
      <label htmlFor="apass">Password (8+ characters)</label>
      <input id="apass" type="password" autoComplete={up ? "new-password" : "current-password"}
             value={form.password} onChange={set("password")} />
      <p className="err" role="alert">{error}</p>
      <div className="actions">
        <button type="button" onClick={submit} disabled={busy}>{up ? "Create account" : "Sign in"}</button>
        <button type="button" className="ghost" onClick={() => { setMode(up ? "in" : "up"); setError(""); }}>
          {up ? "I already have an account" : "Create an account"}
        </button>
        <button type="button" className="ghost" onClick={onClose}>Cancel</button>
      </div>
    </dialog>
  );
}
