import Link from "next/link";

const LINKS = [
  ["Discord", "https://discord.gg/tyFug3Pz8G"],
  ["X", "https://x.com/IsbjornDAO"],
  ["Telegram", "https://t.me/iggyavax"],
  ["GitHub", "https://github.com/isbjornDAO/telescope"],
];

export function Footer() {
  return (
    <footer className="site-footer">
      <div>
        <Link href="/" className="wordmark">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logos/telescope-logo-dark.svg" alt="Telescope" width={156} height={30} />
        </Link>
        <p className="made-by">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logos/isbjorn-mark-dark.svg" alt="" width={44} height={44} loading="lazy" />
          Made by Isbjorn, for the bears.
        </p>
        <nav aria-label="Elsewhere">
          {LINKS.map(([label, href]) => (
            <a key={href} href={href} target="_blank" rel="noopener noreferrer">
              {label}
            </a>
          ))}
        </nav>
      </div>
    </footer>
  );
}
