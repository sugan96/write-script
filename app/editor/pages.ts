// A script as printed pages: rows of text with a column (docs/0007-pdf-export.md decision 2).
// Pure functions, no DOM. Page breaks come from paginate(), the same function the editor uses.
import { WIDTH, classify, paginate, wrap, type Kind } from "./screenplay.ts";

/** One printed row. `col` is where it starts, in characters from the left text margin. */
export type Row = { col: number; text: string; bold: boolean };

const TEXT_CHARS = 60;
const COL: Record<Kind, number> = { title: 0, blank: 0, scene: 0, action: 0, character: 22, parenthetical: 16, dialogue: 10, transition: 0 };
// Fountain markers that force a line type. They are part of the text, but are not printed.
const MARKER: Partial<Record<Kind, RegExp>> = { character: /^\s*@/, action: /^\s*!/, scene: /^\s*\.(?=[^.])/, transition: /^\s*>/ };

// The rows of one line. It is wrapped with its marker, as in the editor, so both break at the same word.
function rows(text: string, kind: Kind, first = true): Row[] {
  if (kind === "blank") return [{ col: 0, text: "", bold: false }];
  const starts = wrap(text, WIDTH[kind]);
  return starts.map((start, i) => {
    let t = text.slice(start, starts[i + 1]).trimEnd();
    if (first && i === 0) t = t.replace(MARKER[kind] ?? /^$/, "");
    if (kind === "character" || kind === "transition") t = t.trim();
    // A transition ends at the right margin.
    return { col: kind === "transition" ? Math.max(0, TEXT_CHARS - t.length) : COL[kind], text: t, bold: kind === "scene" };
  });
}

/** The pages of a script, each a list of rows from the top text line down. `perPage` is the lines per page of the paper. */
export function printPages(doc: string, perPage: number): Row[][] {
  const lines = classify(doc);
  const { breaks, hidden } = paginate(lines, perPage);
  const hide = new Set(hidden);
  const pages: Row[][] = [[]];
  const add = (list: Row[]) => {
    for (const row of list) {
      // Safety: a block taller than a page that cannot be split continues on a new page.
      if (pages[pages.length - 1].length >= perPage) pages.push([]);
      pages[pages.length - 1].push(row);
    }
  };
  const cue = (text: string): Row[] => [{ col: COL.character, text, bold: false }];
  let next = 0; // index of the next break
  for (const l of lines) {
    if (hide.has(l.from) || l.kind === "title") continue; // the title page is its own page (titleRows)
    const b = breaks[next];
    if (b && b.mid && b.pos >= l.from && b.pos < l.from + l.text.length) {
      // The line splits at a sentence end; the space at b.pos is dropped.
      next++;
      const at = b.pos - l.from;
      add(rows(l.text.slice(0, at), l.kind));
      if (b.more) add(cue("(MORE)"));
      pages.push([]);
      if (b.more) add(cue(`${b.more} (CONT'D)`));
      add(rows(l.text.slice(at + 1), l.kind, false));
      continue;
    }
    if (b && !b.mid && b.pos === l.from) {
      next++;
      pages.push([]);
    }
    add(rows(l.text, l.kind));
  }
  return pages;
}
