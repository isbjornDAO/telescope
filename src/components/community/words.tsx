import Markdown, { type Components } from "react-markdown";
import remarkBreaks from "remark-breaks";
import remarkGfm from "remark-gfm";

/** Text people write: bold, lists, quotes, links. No headings, no pictures from other sites, no HTML. */
const ALLOWED = ["p", "strong", "em", "del", "a", "ul", "ol", "li", "blockquote", "code", "pre", "br"];
const PLUGINS = [remarkGfm, remarkBreaks];

/** The old editor wrote [b] and friends. */
const fromOldTags = (text: string) =>
  text.replace(/\[(b|i|u|code)\]([\s\S]*?)\[\/\1\]/g, (_, tag: string, inner: string) => {
    const mark = { b: "**", i: "*", u: "", code: "`" }[tag];
    return `${mark}${inner}${mark}`;
  });

const components: Components = {
  a: ({ href, children }) => {
    const ours = href?.startsWith("/");
    return (
      <a href={href} {...(!ours && { target: "_blank", rel: "nofollow ugc noopener noreferrer" })}>
        {children}
      </a>
    );
  },
};

export function Words({ children }: { children: string }) {
  return (
    <div className="words">
      <Markdown remarkPlugins={PLUGINS} allowedElements={ALLOWED} unwrapDisallowed components={components}>
        {fromOldTags(children)}
      </Markdown>
    </div>
  );
}
