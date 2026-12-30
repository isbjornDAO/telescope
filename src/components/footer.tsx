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
          Telescope
        </Link>
        <p>Made by Isbjorn, for the bears.</p>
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
