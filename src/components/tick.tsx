import { useId } from "react";

/**
 * The mark beside a checked name. Blue for a verified person, such as a climate
 * scientist. Dark grey for an organisation. Nobody gets one until they confirm.
 */
export function Tick({ kind, size = 16 }: { kind: "person" | "org"; size?: number }) {
  const id = useId();
  const [from, to] = kind === "org" ? ["#6b7480", "#1f252c"] : ["#3f9bff", "#1668d9"];
  return (
    <svg className="tick" width={size} height={size} viewBox="0 0 24 24" role="img" aria-label={kind === "org" ? "Verified organisation" : "Verified person"}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop stopColor={from} />
          <stop offset="1" stopColor={to} />
        </linearGradient>
      </defs>
      <path fill={`url(#${id})`} d="M8.44 3.41Q12.00 -1.60 15.56 3.41Q21.62 2.38 20.59 8.44Q25.60 12.00 20.59 15.56Q21.62 21.62 15.56 20.59Q12.00 25.60 8.44 20.59Q2.38 21.62 3.41 15.56Q-1.60 12.00 3.41 8.44Q2.38 2.38 8.44 3.41Z" />
      <path d="m8.2 12.3 2.6 2.6 5-5.4" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
