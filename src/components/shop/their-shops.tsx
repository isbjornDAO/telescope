import { ArrowUpRight } from "lucide-react";
import { Mark } from "@/components/mark";
import { lookOf } from "@/components/projects/topics";
import { CONSERVATIONISTS, SHOPS_CHECKED } from "@/lib/conservationists";
import { shortDate } from "@/lib/organisations";

/** People who protect wildlife, and the way to their own official shops. */
export function TheirShops() {
  return (
    <section aria-labelledby="their-shops">
      <header className="their-shops-top">
        <h2 id="their-shops">Merch from people we admire</h2>
        <p>Their own shops, checked {shortDate(SHOPS_CHECKED)}. None of them works with Telescope.</p>
      </header>
      <ul className="their-shops">
        {CONSERVATIONISTS.map((c) => (
          <li key={c.name}>
            <a href={c.shop} target="_blank" rel="noopener noreferrer">
              <Mark title={c.name} tone={lookOf(c.topic).tone} emoji={c.emoji} />
              <span><b>{c.name}</b>{c.who}<small>{c.sells}</small></span>
              <ArrowUpRight aria-hidden="true" />
              <span className="sr-only">Opens their shop</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
