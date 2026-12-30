import Link from "next/link";
import { Building2, MessagesSquare } from "lucide-react";

const PARTS = [
  { id: "people", href: "/community", label: "People", icon: MessagesSquare },
  { id: "organisations", href: "/community/organisations", label: "Organisations", icon: Building2 },
] as const;

/** The two halves of the community. */
export function CommunityTabs({ on }: { on: (typeof PARTS)[number]["id"] }) {
  return (
    <nav className="community-tabs" aria-label="Community">
      {PARTS.map(({ id, href, label, icon: Icon }) => (
        <Link key={id} href={href} aria-current={id === on ? "page" : undefined}>
          <Icon className="h-5 w-5" aria-hidden="true" /> {label}
        </Link>
      ))}
    </nav>
  );
}
