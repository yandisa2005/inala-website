// Shows a real photo when `src` is set, otherwise a labelled placeholder.
// Put photo files in client/public/images/ and reference them as "/images/name.jpg".
export default function Photo({ src, alt, label, wide = false }) {
  return (
    <figure className={"ph" + (wide ? " wide" : "")} style={{ margin: wide ? undefined : "0 0 14px" }}>
      {src ? <img src={src} alt={alt} loading="lazy" /> : <span role="img" aria-label={alt}>{label}</span>}
    </figure>
  );
}
