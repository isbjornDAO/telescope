import type { Metadata } from "next";
import { RankedVote } from "@/components/vote/ballot";
import { shortDate } from "@/lib/organisations";
import { LEDGER, totals } from "@/lib/treasury";

export const metadata: Metadata = { title: "Vote", description: "Decide together what Telescope does next, and see where the money goes." };

const usd = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

/** Two things: the question that is open, and the books. */
export default function VotePage() {
  const { came, went, left } = totals(LEDGER);
  return (
    <div className="vote">
      <RankedVote />
      <section className="books">
        <h2>The treasury</h2>
        {LEDGER.length ? (
          <>
            <dl>
              <div>
                <dt>Came in</dt>
                <dd>{usd(came)}</dd>
              </div>
              <div>
                <dt>Went out</dt>
                <dd>{usd(went)}</dd>
              </div>
              <div>
                <dt>To decide on</dt>
                <dd>{usd(left)}</dd>
              </div>
            </dl>
            <ul>
              {LEDGER.map((l) => (
                <li key={l.date + l.what}>
                  <a href={l.receipt} target="_blank" rel="noopener noreferrer">
                    {l.what}
                  </a>
                  <span>{shortDate(l.date)}</span>
                  <b>{usd(l.usd)}</b>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p>Giving has not opened yet. When it does, every dollar in and out is listed here with its receipt, and you vote on where it goes.</p>
        )}
      </section>
    </div>
  );
}
