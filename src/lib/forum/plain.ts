/** Anything Markdown would change: marks, links, lists, indented code, HTML and its entities. */
const MARKS = /[*_`~[\]#>|\\<&]|https?:|www\.|\S@\S|^\s*(?:[-+]|\d+[.)])\s|^(?: {4}|\t)|^\s*(?:-{3,}|={3,})\s*$/m;

/** True when the words read the same with and without the Markdown reader. */
export const isPlain = (text: string) => !MARKS.test(text);
