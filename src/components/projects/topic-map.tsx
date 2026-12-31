import Link from "next/link";
import type { CSSProperties } from "react";
import { ProjectMark, type AnyProject } from "@/components/projects/tile";
import { TOPIC_LOOK } from "@/components/projects/topics";
import { mapRows, PART_LABELS, TOPIC_LABELS, TOPIC_SHORT, type BuilderTopic, type TopicTile } from "@/lib/world/builder-board";

interface Props { tiles: TopicTile<AnyProject>[]; hrefOf: (topic: BuilderTopic) => string }

const FAN = 5;
const FACES = 6;
const count = (n: number) => (n === 1 ? "1 project" : `${n} projects`);

/** Every topic at its true size. Point at one and its projects fan out. */
export function TopicMap({ tiles, hrefOf }: Props) {
  let place = 0;
  const total = tiles.reduce((sum, t) => sum + t.count, 0);
  return (
    <nav className="topic-map" aria-label="Topics by size">
      {mapRows(tiles, 3).map((row) => (
        <div key={row.tiles[0].topic} style={{ "--share": row.count } as CSSProperties}>
          {row.tiles.map(({ topic, count: n, cards }) => {
            const { Icon, tone } = TOPIC_LOOK[topic];
            const late = place + n / 2 > total / 2;
            place += n;
            return (
              <Link key={topic} href={hrefOf(topic)} scroll={false} style={{ "--share": n, "--tone": tone } as CSSProperties} data-late={late || undefined} aria-label={`${TOPIC_LABELS[topic]}, ${count(n)}`}>
                <Icon aria-hidden="true" />
                <b>{TOPIC_SHORT[topic]}</b>
                <small>{n}</small>
                <span className="topic-fan" aria-hidden="true">
                  {cards.slice(0, FAN).map((p, i) => <span key={p.id} style={{ "--i": i } as CSSProperties}><ProjectMark project={p} /></span>)}
                  {n > FAN && <span className="more" style={{ "--i": FAN } as CSSProperties}>+{n - FAN}</span>}
                </span>
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

/** One card for each topic: how many, what sort, and some faces. */
export function TopicCards({ tiles, hrefOf }: Props) {
  return (
    <ul className="topic-cards">
      {tiles.map(({ topic, count: n, parts, cards }) => (
        <li key={topic}>
          <Link href={hrefOf(topic)} scroll={false} style={{ "--tone": TOPIC_LOOK[topic].tone } as CSSProperties} aria-label={`${TOPIC_LABELS[topic]}, ${count(n)}`}>
            <h2>{TOPIC_LABELS[topic]}</h2>
            <strong>{n}</strong>
            <span className="parts" aria-hidden="true">{parts.map(({ part, count: c }) => <i key={part} style={{ flexGrow: c }} />)}</span>
            <small>{parts.slice(0, 2).map(({ part, count: c }) => <span key={part}>{PART_LABELS[part]} <b>{c}</b></span>)}</small>
            <span className="faces" aria-hidden="true">
              {cards.slice(0, FACES).map((p) => <ProjectMark key={p.id} project={p} />)}
              {n > FACES && <span className="more">+{n - FACES}</span>}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
