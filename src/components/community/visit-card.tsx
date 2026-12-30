import Image from "next/image";
import { shortDate, type VisitWithTeam } from "@/lib/organisations";
import { satUrl } from "@/lib/sightings";

/** A trip a team runs itself. Booking happens on their page. */
export function VisitCard({ visit }: { visit: VisitWithTeam }) {
  return (
    <a href={visit.url} target="_blank" rel="noopener noreferrer" className="visit">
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
        <em className="sun-button">See the trip</em>
      </span>
    </a>
  );
}
