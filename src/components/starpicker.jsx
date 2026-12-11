import { Star } from "lucide-react";

// Five tappable stars for picking a 1 to 5 rating.
function StarPicker({ value, onChange, label = "Rating" }) {
  const current = Number(value) || 0;

  return (
    <div className="star-picker" role="radiogroup" aria-label={label}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={current === n}
          aria-label={`${n} star${n !== 1 ? "s" : ""}`}
          className={`star-picker-btn ${n <= current ? "is-on" : ""}`}
          onClick={() => onChange(String(n))}
        >
          <Star size={26} fill={n <= current ? "var(--star)" : "none"} />
        </button>
      ))}
    </div>
  );
}

export default StarPicker;
