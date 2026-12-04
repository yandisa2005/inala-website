export default function Header({ user, onSignIn, onSignOut }) {
  return (
    <header className="top">
      <div className="bar">
        <a className="logo" href="#top">Inala Business Services</a>
        <nav aria-label="Main">
          <a className="l" href="#services">Services</a>
          <a className="l" href="#areas">Service area</a>
          {user && <a className="l" href="#myquotes">My quotes</a>}
          <button type="button" className="ghost" onClick={user ? onSignOut : onSignIn}>
            {user ? "Sign out" : "Sign in"}
          </button>
        </nav>
      </div>
    </header>
  );
}
