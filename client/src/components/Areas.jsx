const AREAS = ["Calgary NW", "Calgary NE", "Calgary SW", "Calgary SE", "Airdrie", "Cochrane", "Chestermere", "Okotoks"];

export default function Areas() {
  return (
    <section id="areas">
      <h2>Where we work</h2>
      <p>We serve Calgary and the surrounding area. Placeholder list for now:</p>
      <ul className="areas">{AREAS.map((a) => <li key={a}>{a}</li>)}</ul>
    </section>
  );
}
