import { lazy, Suspense } from "react";
import { isPlain } from "@/lib/forum/plain";

/** The Markdown reader is heavy, so it only loads for a post that uses it. */
const MarkedWords = lazy(() => import("./marked-words"));

const Plain = ({ text }: { text: string }) => (
  <>
    {text.split(/\n{2,}/).map((paragraph, i) => (
      <p key={i} className="whitespace-pre-line">{paragraph}</p>
    ))}
  </>
);

export function Words({ children }: { children: string }) {
  const plain = <Plain text={children.trim()} />;
  return <div className="words">{isPlain(children) ? plain : <Suspense fallback={plain}><MarkedWords>{children}</MarkedWords></Suspense>}</div>;
}
