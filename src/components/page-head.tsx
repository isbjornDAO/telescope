import type { ReactNode } from "react";

/** The top of a plain page: its name, one line, and the thing you came to do. */
export function PageHead({ title, line, children }: { title: string; line?: ReactNode; children?: ReactNode }) {
  return (
    <header className="page-head">
      <div>
        <h1>{title}</h1>
        {line && <p>{line}</p>}
      </div>
      {children}
    </header>
  );
}
