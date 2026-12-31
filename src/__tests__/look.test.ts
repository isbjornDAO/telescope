import { readdirSync, readFileSync } from "fs";
import { join } from "path";

/** One set of parts. These fail when a page starts inventing its own sizes or buttons. */
const SRC = join(__dirname, "..");
const look = readFileSync(join(SRC, "app/look.css"), "utf8").replace(/\/\*(?! fits)[\s\S]*?\*\//g, "");
const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(join(dir, f.name)) : f.name.endsWith(".tsx") ? [join(dir, f.name)] : []));

/** Every value of a property, apart from lines marked "fits": those size a word or a face to its box. */
const values = (property: string) =>
  look
    .split("\n")
    .filter((line) => !line.includes("/* fits"))
    .flatMap((line) => Array.from(line.matchAll(new RegExp(`(?<![\\w-])${property}: ([^;}]+)`, "g")), (m) => m[1].replace("!important", "").trim()));

test("type comes from the scale", () => {
  expect(values("font-size").filter((v) => !/^var\(--type-[1-5]\)$/.test(v))).toEqual([]);
});

test("one width and three weights", () => {
  expect(values("font-stretch")).toEqual([]);
  expect(values("font-weight").filter((v) => !["400", "500", "600", "700", "inherit"].includes(v))).toEqual([]);
});

test("corners come from the scale", () => {
  expect(values("border-radius").filter((v) => !/^(var\(--round-(s|m|l|full|mark)\)|50%|0|inherit)$/.test(v))).toEqual([]);
});

test("shadows that lift something come from the scale", () => {
  expect(values("box-shadow").filter((v) => /\d{2,}px/.test(v))).toEqual([]);
});

test("buttons come from ui/button", () => {
  const own = files(SRC)
    .filter((f) => !f.includes("components/ui/"))
    .filter((f) => /["'` ](retro-btn|sun-button|sky-button|plain-button)["'` ]/.test(readFileSync(f, "utf8")));
  expect(own.map((f) => f.slice(SRC.length + 1))).toEqual([]);
});
