import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { linesFromBbox, upcaseHeadingCells } from "./headings.ts";

const CACHE_DIR = join(homedir(), ".cache", "dw");

/** Bump when extraction output changes, so cached text and built indexes from
 *  an older extractor are rebuilt. */
export const EXTRACTOR_VERSION = 2;

/**
 * Extract every page of a PDF as plain text (column layout preserved), one
 * string per page. Cached locally by file size + mtime so repeat runs are
 * instant. The cache is derived from the user's own PDF and never committed.
 * Heading-size text is uppercased (see headings.ts).
 */
export function extractPages(pdfPath: string): string[] {
  const st = statSync(pdfPath);
  const cacheFile = join(
    CACHE_DIR,
    `${hashKey(`v${EXTRACTOR_VERSION}:${pdfPath}:${st.size}:${st.mtimeMs}`)}.json`,
  );
  if (existsSync(cacheFile)) {
    return JSON.parse(readFileSync(cacheFile, "utf8")) as string[];
  }

  const boxed = linesFromBbox(pdftotext(["-bbox-layout", pdfPath, "-"]));
  const pages = pdftotext(["-layout", pdfPath, "-"])
    .split("\f")
    .map((page, i) => upcaseHeadingCells(page, boxed[i] ?? []));
  mkdirSync(CACHE_DIR, { recursive: true });
  writeFileSync(cacheFile, JSON.stringify(pages));
  return pages;
}

function pdftotext(args: string[]): string {
  const out = spawnSync("pdftotext", args, { encoding: "utf8", maxBuffer: 512 * 1024 * 1024 });
  if (out.error) {
    throw new Error(`Could not run pdftotext (install poppler?): ${out.error.message}`);
  }
  if (out.status !== 0) {
    throw new Error(`pdftotext failed: ${out.stderr}`);
  }
  return out.stdout;
}

// Small stable FNV-1a hash for cache filenames.
function hashKey(s: string): string {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16);
}
