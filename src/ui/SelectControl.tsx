type SelectOption = { value: string; label: string };

export function SelectControl({ options, value, labelledBy, describedBy, onChange }: {
  options: readonly SelectOption[];
  value: string;
  labelledBy: string;
  describedBy: string;
  onChange: (value: string) => void;
}) {
  const selectedLabel = options.find((option) => option.value === value)?.label;

  return (
    <span className="select-control">
      <select value={value} aria-labelledby={labelledBy} aria-describedby={describedBy}
        onChange={(event) => onChange(event.target.value)}>
        {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
      {/* The native control opens the picker. Its visible value can wrap independently. */}
      <span className="select-value" aria-hidden="true">{selectedLabel}</span>
    </span>
  );
}
