import { useEffect, useState } from "react";
import { api, money } from "../api";

export default function MyQuotes({ refreshKey }) {
  const [quotes, setQuotes] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let live = true;
    api("/api/quotes")
      .then((d) => { if (live) { setQuotes(d.quotes); setError(""); } })
      .catch(() => { if (live) setError("Your saved quotes could not be loaded."); });
    return () => { live = false; };
  }, [refreshKey]);

  return (
    <section id="myquotes">
      <h2>My quotes</h2>
      {error && <p className="err">{error}</p>}
      {quotes && quotes.length === 0 && (
        <p className="small">No saved quotes yet. Use the estimate form above and choose Save this quote.</p>
      )}
      {quotes && quotes.length > 0 && (
        <div className="tbl">
          <table>
            <thead>
              <tr><th>Date</th><th>Area</th><th>Carpet</th><th>Estimate</th><th>Status</th></tr>
            </thead>
            <tbody>
              {quotes.map((q) => (
                <tr key={q.id}>
                  <td>{q.createdAt.slice(0, 10)}</td>
                  <td>{q.sqft} sq ft</td>
                  <td>{q.carpetType}{q.extras.length ? " + " + q.extras.join(", ") : ""}</td>
                  <td>{money(q.total)}</td>
                  <td>{q.status.charAt(0).toUpperCase() + q.status.slice(1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
