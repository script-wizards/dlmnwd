import { expect, test } from "bun:test";
import {
  bodySize,
  isHeadingSize,
  linesFromBbox,
  upcaseHeadingCells,
  upcaseHeadingRuns,
} from "../src/pdf/headings.ts";

// Older Player's Book builds set headings in a small-caps face whose text layer
// has arbitrary case. These invented fixtures pin the size band that marks a
// heading and the two ways it gets uppercased: per pdf.js run, and per cell of
// pdftotext's fixed-width text.

test("body size is the character-weighted median", () => {
  const runs = [
    { text: "a long run of invented body text", size: 10 },
    { text: "TITLE", size: 50 },
    { text: "Sub", size: 12 },
  ];
  expect(bodySize(runs)).toBe(10);
});

test("heading band excludes sub-headings, table titles, drop caps and page titles", () => {
  expect(isHeadingSize(20, 10)).toBe(true); // older builds' headings (2x)
  expect(isHeadingSize(16.8, 10)).toBe(true); // searchable builds' headings (1.68x)
  expect(isHeadingSize(12.6, 10)).toBe(false); // Title Case sub-heading
  expect(isHeadingSize(15.5, 10)).toBe(false); // table title
  expect(isHeadingSize(43, 10)).toBe(false); // drop cap
  expect(isHeadingSize(53, 10)).toBe(false); // page title
});

test("uppercases and marks only heading-size runs", () => {
  const runs = upcaseHeadingRuns(
    [
      { str: "tesT", height: 19 },
      { str: "WarD", height: 19 },
      { str: "Body prose", height: 9.5 },
      { str: "Testerwood", height: 50 },
    ],
    9.5,
  );
  expect(runs.map((r) => r.str)).toEqual(["TEST", "WARD", "Body prose", "Testerwood"]);
  expect(runs.map((r) => r.heading === true)).toEqual([true, true, false, false]);
});

test("uppercases a heading cell beside another column, not the same words in prose", () => {
  const page = [
    "Test Ward                                 Range: 30′",
    "The Test Ward glows.                      Duration: 1 Turn",
  ].join("\n");
  const out = upcaseHeadingCells(page, [{ text: "Test Ward", heading: true }]);
  expect(out.split("\n")).toEqual([
    "TEST WARD                                 Range: 30′",
    "The Test Ward glows.                      Duration: 1 Turn",
  ]);
});

test("leaves a body-size copy of a heading's text alone", () => {
  // A summoned creature's stat block repeats its spell's name, set at body size.
  const page = ["Test Ward", "Invented ward prose.", "Test Ward", "Level 1 AC 10"].join("\n");
  const lines = [
    { text: "Test Ward", heading: true },
    { text: "Invented ward prose.", heading: false },
    { text: "Test Ward", heading: false },
    { text: "Level 1 AC 10", heading: false },
  ];
  expect(upcaseHeadingCells(page, lines).split("\n")).toEqual([
    "TEST WARD",
    "Invented ward prose.",
    "Test Ward",
    "Level 1 AC 10",
  ]);
});

const word = (y: number, h: number, t: string, x = 0) =>
  `<word xMin="${x}" yMin="${y}" xMax="10" yMax="${y + h}">${t}</word>`;
const line = (...ws: string[]) => `<line xMin="0" yMin="0" xMax="1" yMax="1">${ws.join("")}</line>`;

test("reads boxed lines in row order, marking heading-size ones", () => {
  const body = Array.from({ length: 8 }, (_, i) => line(word(100 + i * 20, 12, "invented")));
  const xhtml = [
    "<doc>",
    '<page width="595" height="842"><flow><block>',
    line(word(70, 15, "Sub"), word(70, 15, "Heading")),
    line(word(40, 24, "Right", 300)),
    line(word(40, 24, "Tester&apos;s"), word(40, 24, "Lamp")),
    ...body,
    "</block></flow></page>",
    '<page width="595" height="842"><flow><block>',
    ...body,
    "</block></flow></page>",
    "</doc>",
  ].join("\n");
  const [first, second] = linesFromBbox(xhtml);
  expect(first.slice(0, 3)).toEqual([
    { text: "Tester's Lamp", heading: true },
    { text: "Right", heading: true },
    { text: "Sub Heading", heading: false },
  ]);
  expect(second.some((l) => l.heading)).toBe(false);
});
