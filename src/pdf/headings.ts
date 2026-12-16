// Section headings (spell names, class and kindred abilities) are found by the
// parsers as short ALL-CAPS lines. Only Player's Book builds from Dec 2024 on
// encode them as real capitals. Earlier builds draw them in a small-caps display
// face whose text layer has arbitrary case: pdf.js reads TEST WARD as "tesT WarD" and
// pdftotext as "Test Ward", which leaves a heading indistinguishable from a Title
// Case sub-heading. Font size still tells them apart, so both text producers
// uppercase text set at heading size and every build reaches the parsers alike.
// Pure (no Node APIs): the browser emulator uses it too.

/** Heading size relative to body size. Sub-headings, flavour text and table
 *  titles sit below 1.6x; drop caps and page titles at 3x and up. */
const HEADING_MIN = 1.6;
const HEADING_MAX = 3;

export interface SizedText {
  text: string;
  size: number;
}

/** The size the body text is set at: the median size, weighted by characters. */
export function bodySize(runs: SizedText[]): number {
  const sized = runs.filter((r) => r.size > 0 && r.text.trim());
  const total = sized.reduce((n, r) => n + r.text.length, 0);
  let seen = 0;
  for (const r of sized.toSorted((a, b) => a.size - b.size)) {
    seen += r.text.length;
    if (seen * 2 >= total) return r.size;
  }
  return 0;
}

export function isHeadingSize(size: number, body: number): boolean {
  return body > 0 && size >= body * HEADING_MIN && size < body * HEADING_MAX;
}

/** Uppercase only when that keeps the length, so fixed-width columns hold. */
function upcase(s: string): string {
  const up = s.toUpperCase();
  return up.length === s.length ? up : s;
}

/** Uppercase and mark the runs set at heading size (pdf.js text items). */
export function upcaseHeadingRuns<T extends { str: string; height: number }>(
  items: T[],
  body: number,
): (T & { heading?: boolean })[] {
  return items.map((it) =>
    isHeadingSize(it.height, body) ? { ...it, str: upcase(it.str), heading: true } : it,
  );
}

/** A text line of a page as `pdftotext -bbox-layout` boxes it. */
export interface BoxedLine {
  text: string;
  heading: boolean; // every word set at heading size
}

/** Uppercase the cells of a fixed-width page that hold a heading line's text.
 *  A cell is a run of text between 2+ spaces, so a heading beside another
 *  column's prose is matched on its own. The same text can also appear at body
 *  size (a summoned creature named after its spell), so each text's copies are
 *  numbered top to bottom on both sides and only the heading copies change. If
 *  the two sides count a text differently, every copy is uppercased. */
export function upcaseHeadingCells(page: string, lines: BoxedLine[]): string {
  const copies = new Map<string, boolean[]>();
  for (const l of lines) copies.set(l.text, [...(copies.get(l.text) ?? []), l.heading]);
  const headings = [...copies].filter(([, hs]) => hs.some(Boolean)).map(([t]) => t);
  if (headings.length === 0) return page;

  const inPage = new Map<string, number>();
  for (const c of page.match(/\S+(?: \S+)*/g) ?? []) inPage.set(c, (inPage.get(c) ?? 0) + 1);
  const seen = new Map<string, number>();
  return page
    .split("\n")
    .map((row) =>
      row.replace(/\S+(?: \S+)*/g, (cell) => {
        const hs = copies.get(cell);
        if (!hs?.some(Boolean)) return cell;
        const nth = seen.get(cell) ?? 0;
        seen.set(cell, nth + 1);
        return inPage.get(cell) !== hs.length || hs[nth] ? upcase(cell) : cell;
      }),
    )
    .join("\n");
}

const ENTITY: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const decode = (s: string): string =>
  s.replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e: string) => {
    if (e[0] !== "#") return ENTITY[e] ?? m;
    return String.fromCodePoint(e[1] === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10));
  });

/** Lines closer than this in y (PDF units) share a row and order by x. */
const ROW_TOLERANCE = 2;

/** From `pdftotext -bbox-layout` XHTML, each page's lines in reading-row order
 *  (top to bottom, then left to right), marked when every word is set at
 *  heading size. Word box height stands in for font size; the body size is
 *  taken across the whole document so a sparse page can't skew it. */
export function linesFromBbox(xhtml: string): BoxedLine[][] {
  const WORD =
    /<word\b[^>]*xMin="([\d.]+)"[^>]*yMin="([\d.]+)"[^>]*yMax="([\d.]+)"[^>]*>([^<]*)<\/word>/g;
  const pages = xhtml
    .split(/<page\b/)
    .slice(1)
    .map((pg) =>
      [...pg.matchAll(/<line\b[^>]*>([\s\S]*?)<\/line>/g)]
        .map((m) =>
          [...m[1].matchAll(WORD)].map((w) => ({
            text: decode(w[4]),
            x: parseFloat(w[1]),
            y: parseFloat(w[2]),
            size: parseFloat(w[3]) - parseFloat(w[2]),
          })),
        )
        .filter((ws) => ws.length > 0),
    );
  const body = bodySize(pages.flat(2));
  return pages.map((lines) =>
    inRows(lines).map((ws) => ({
      text: ws.map((w) => w.text).join(" "),
      heading: ws.every((w) => isHeadingSize(w.size, body)),
    })),
  );
}

/** Order lines top to bottom, and left to right within a row. */
function inRows<T extends { x: number; y: number }>(lines: T[][]): T[][] {
  const rows: T[][][] = [];
  for (const l of lines.toSorted((a, b) => a[0].y - b[0].y)) {
    const row = rows[rows.length - 1];
    if (row && l[0].y - row[0][0].y < ROW_TOLERANCE) row.push(l);
    else rows.push([l]);
  }
  return rows.flatMap((row) => row.toSorted((a, b) => a[0].x - b[0].x));
}
