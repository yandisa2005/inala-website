import Photo from "./Photo.jsx";

// Set `image` to a path like "/images/home-cleaning.jpg" once photos are added to client/public/images.
const SERVICES = [
  {
    title: "Residential carpet cleaning",
    image: "/images/home-cleaning.jpg",
    alt: "A technician cleaning a home carpet",
    label: "Photo placeholder: home carpet cleaning",
    text: "Deep cleaning for living rooms, bedrooms, hallways, and stairs. Hot-water extraction lifts out dirt, dust, and allergens that vacuuming leaves behind, and most carpets are dry within a few hours.",
    points: ["Whole-home and single-room options", "Safe for families and pets", "Priced by square footage and carpet type"]
  },
  {
    title: "Commercial and office cleaning",
    image: "/images/office-cleaning.jpg",
    alt: "An office carpet being cleaned",
    label: "Photo placeholder: office carpet cleaning",
    text: "Regular or one-time cleaning for offices, retail spaces, and common areas. We schedule around your hours, including evenings and weekends, to keep your business running and your carpets looking professional.",
    points: ["Flexible after-hours scheduling", "Recurring service plans", "Quotes for larger floor areas"]
  },
  {
    title: "Stain and spot treatment",
    image: "/images/stain-treatment.jpg",
    alt: "A stain before and after treatment",
    label: "Photo placeholder: stain treatment before and after",
    text: "Targeted treatment for coffee, wine, ink, road salt, and other stubborn marks. Results depend on the stain and the fibre, and we will tell you what to expect before we start.",
    points: ["Added to any cleaning for a flat fee", "Fibre-appropriate products"]
  },
  {
    title: "Pet odour and stairs",
    image: "/images/pet-odour.jpg",
    alt: "A pet-friendly home with clean carpet",
    label: "Photo placeholder: pet-friendly home",
    text: "Odour treatment for pet accidents that reaches below the surface, plus stair cleaning where access is tight. Both can be added to your quote with one tick.",
    points: ["Pet odour treatment add-on", "Stairs priced per flight", "Furniture moving available"]
  }
];

const STEPS = [
  ["Get an estimate.", "Enter your square footage and carpet type above."],
  ["Confirm the details.", "We review your quote and agree on a date and final price."],
  ["We clean.", "Pre-treatment, deep cleaning, and a walkthrough with you."],
  ["Dry and done.", "We explain drying time and any aftercare."]
];

export default function Services() {
  return (
    <section id="services">
      <h2>Our services</h2>
      <p>
        Every job starts with a walkthrough of the carpet and a pre-treatment of high-traffic areas
        and spots, followed by deep cleaning and a final check with you.
      </p>
      <div className="svc">
        {SERVICES.map((s) => (
          <div key={s.title}>
            <Photo src={s.image} alt={s.alt} label={s.label} />
            <h3>{s.title}</h3>
            <p>{s.text}</p>
            <ul>{s.points.map((p) => <li key={p}>{p}</li>)}</ul>
          </div>
        ))}
      </div>
      <h3 className="sub">How a visit works</h3>
      <ol className="steps">
        {STEPS.map(([head, body]) => (
          <li key={head}><strong>{head}</strong> {body}</li>
        ))}
      </ol>
    </section>
  );
}
