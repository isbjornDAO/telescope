import Image from "next/image";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { shortDate, type VisitWithTeam } from "@/lib/organisations";
import { satUrl } from "@/lib/sightings";

/** A trip a team runs itself. Opens where people talk about it, with the way to book beside it. */
export function VisitCard({ visit }: { visit: VisitWithTeam }) {
  return (
    <Link href={`/community?about=${encodeURIComponent(`trip:${visit.story.id}:${visit.from}`)}`} className="visit">
      <span className="story-photo">
        <Image src={satUrl(visit.photo ?? visit.story.id)} alt="" fill sizes="(min-width: 760px) 520px, 100vw" />
      </span>
      <span className="visit-words">
        <span>
          {shortDate(visit.from)} to {shortDate(visit.to)}
        </span>
        <b>{visit.title}</b>
        <span>{visit.what}</span>
        <span>
          {visit.price}. Run by {visit.host ?? visit.story.by}.
        </span>
        <em className={buttonVariants()}>See the trip</em>
      </span>
    </Link>
  );
}
