import { Compass, ExternalLink } from "lucide-react";
import { RetroBox } from "@/components/world/primitives";
import { STORIES } from "@/lib/stories";

/** The groups behind the stories, one tap away. */
export function ClimateLinksWidget() {
  return (
    <RetroBox title="Climate projects to follow" icon={<Compass />} contentClassName="!p-0">
      <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
        {STORIES.filter((s) => s.site).slice(0, 8).map((s) => (
          <li key={s.id}>
            <a
              href={s.site}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs hover:bg-sky-50/60 dark:hover:bg-zinc-800/50"
            >
              <span className="font-bold truncate">{s.by}</span>
              <span className="flex items-center gap-1.5 text-muted-foreground shrink-0">
                {s.cat} <ExternalLink className="h-3 w-3" />
              </span>
            </a>
          </li>
        ))}
      </ul>
    </RetroBox>
  );
}
