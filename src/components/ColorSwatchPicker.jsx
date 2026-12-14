import './ColorSwatchPicker.css';

/**
 * A row of colour circles to choose one from (a radio group).
 * options: [{ value, label, color }] — color is any CSS colour, e.g. 'var(--swatch-orange)'.
 */
export function ColorSwatchPicker({ name, value, options, onChange, label }) {
  return (
    <div class="color-swatch-picker" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <label key={o.value} class="color-swatch-picker__item" title={o.label}>
          <input
            class="color-swatch-picker__control"
            type="radio"
            name={name}
            value={o.value}
            checked={value === o.value}
            onChange={() => onChange(o.value)}
          />
          {/* The colour is data (one per option), so it is passed in as a custom property. */}
          <span class="color-swatch-picker__swatch" style={{ '--swatch-color': o.color }} aria-hidden="true" />
          <span class="visually-hidden">{o.label}</span>
        </label>
      ))}
    </div>
  );
}
