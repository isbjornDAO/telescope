export default function Loading() {
  return (
    <div className="grid gap-5" aria-busy="true" aria-label="Loading">
      <i className="waiting" />
      <i className="waiting" />
    </div>
  );
}
