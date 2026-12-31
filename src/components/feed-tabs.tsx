"use client";

export interface FeedTab<T extends string> { id: T; label: string; count?: number }

/** Latest, Trending, Following: the same row wherever there is a list to look through. */
export function FeedTabs<T extends string>({ tabs, value, onChange, label }: { tabs: FeedTab<T>[]; value: T; onChange: (id: T) => void; label: string }) {
  return (
    <div className="feed-tabs" role="group" aria-label={label} data-tour="feed">
      {tabs.map(({ id, label: name, count }) => (
        <button key={id} type="button" aria-pressed={value === id} onClick={() => onChange(id)}>
          {name}
          {!!count && <span>{count}</span>}
        </button>
      ))}
    </div>
  );
}
