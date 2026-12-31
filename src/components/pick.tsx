/** A plain list to pick one thing from. */
export function Pick<T extends string>({ label, value, options, names, onPick, id }: { label?: string; id?: string; value: T; options: readonly T[]; names: Record<T, string>; onPick: (value: T) => void }) {
  return (
    <select id={id} aria-label={label} value={value} onChange={(e) => onPick(e.target.value as T)}>
      {options.map((o) => (
        <option key={o} value={o}>
          {names[o]}
        </option>
      ))}
    </select>
  );
}
