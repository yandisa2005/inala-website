import { useEffect, useState } from "react";
import { api } from "./api";
import Header from "./components/Header.jsx";
import Photo from "./components/Photo.jsx";
import QuoteCalculator from "./components/QuoteCalculator.jsx";
import Services from "./components/Services.jsx";
import Areas from "./components/Areas.jsx";
import MyQuotes from "./components/MyQuotes.jsx";
import AuthDialog from "./components/AuthDialog.jsx";

export default function App() {
  const [cfg, setCfg] = useState(null);
  const [user, setUser] = useState(null);
  const [loadError, setLoadError] = useState(false);
  const [auth, setAuth] = useState({ open: false, mode: "in" });
  const [message, setMessage] = useState("");
  const [quotesKey, setQuotesKey] = useState(0);

  useEffect(() => {
    Promise.all([api("/api/config"), api("/api/me").catch(() => ({ user: null }))])
      .then(([c, m]) => { setCfg(c); setUser(m.user); })
      .catch(() => setLoadError(true));
  }, []);

  const openAuth = (mode = "in") => setAuth({ open: true, mode });
  const closeAuth = () => setAuth((a) => ({ ...a, open: false }));

  function signOut() {
    api("/api/logout", { method: "POST", body: {} }).then(() => {
      setUser(null);
      setMessage("You have been signed out.");
    });
  }

  return (
    <>
      <Header user={user} onSignIn={() => openAuth("in")} onSignOut={signOut} />
      <div className="note">
        <div className="wrap">Rates shown are placeholders and will be updated before launch.</div>
      </div>

      <main id="top">
        <div className="wrap hero">
          <div>
            <h1>Carpets cleaned right, across Calgary.</h1>
            <p className="lead">
              Hot-water extraction, spot and stain treatment, and pet odour removal for homes and
              businesses. Tell us the size and carpet type and see an estimate right away.
            </p>
            <p>Create a free account to save your quotes and request a booking.</p>
            <Photo wide image="/public/images/living-room-carpet.jpg"
                   label="Photo placeholder: freshly cleaned living room carpet...."
                   alt="A freshly cleaned living room carpet" />
          </div>
          {loadError ? (
            <p className="err">The quote form could not load. Refresh the page and try again.</p>
          ) : cfg ? (
            <QuoteCalculator cfg={cfg} user={user} message={message} setMessage={setMessage}
                             onNeedAuth={() => openAuth("up")}
                             onSaved={() => setQuotesKey((k) => k + 1)} />
          ) : (
            <p className="small">Loading the quote form…</p>
          )}
        </div>

        <div className="wrap">
          <Services />
          <Areas />
          {user && <MyQuotes refreshKey={quotesKey} />}
        </div>
      </main>

      <footer>
        <div className="wrap">Inala Business Services &middot; Calgary, Alberta &middot; Contact details to be added</div>
      </footer>

      <AuthDialog open={auth.open} initialMode={auth.mode} onClose={closeAuth}
                  onSuccess={(u) => {
                    setUser(u); closeAuth();
                    setMessage("Welcome, " + u.name + ". You can now save quotes.");
                  }} />
    </>
  );
}
