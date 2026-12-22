// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import { TOKEN } from "@sandbox/strip/constants";
import { tokenize } from "@sandbox/strip/tokenize";

import type { Token } from "@sandbox/strip/interfaces/stripTypes";

// Code and tests run in one global scope, so module syntax goes: `export` keywords come off the code
// (the declarations stay), `export { … }` lists and `import` statements disappear (the tests import the
// function under test, which is already global).

function significant(tokens: Token[]) {
  return tokens.flatMap((token, index) => (token.kind === TOKEN.trivia ? [] : [index]));
}

export function toScript(source: string) {
  const tokens = tokenize(source);
  const sig = significant(tokens);
  const removed = new Set<number>();
  const text = (i: number) => tokens[sig[i] ?? -1]?.text;
  const removeRange = (from: number, to: number) => {
    const last = sig[to] ?? -1;
    for (let index = sig[from] ?? 0; index <= last; index += 1) removed.add(index);
    const after = tokens[last + 1];
    if (after?.kind === TOKEN.trivia && /^[ \t]+$/.test(after.text)) removed.add(last + 1);
  };
  for (let i = 0; i < sig.length; i += 1) {
    const atStart =
      i === 0 ||
      [";", "}", "{"].includes(text(i - 1) ?? "") ||
      tokens.slice((sig[i - 1] ?? 0) + 1, sig[i]).some((token) => token.text.includes("\n"));
    if (!atStart) continue;
    if (text(i) === "import" && text(i + 1) !== "(") {
      let j = i;
      while (j < sig.length && tokens[sig[j] ?? -1]?.kind !== TOKEN.string) j += 1;
      if (text(j + 1) === ";") j += 1;
      removeRange(i, j);
      i = j;
    } else if (text(i) === "export" && text(i + 1) === "{") {
      let j = i;
      while (j < sig.length && text(j) !== "}") j += 1;
      if (text(j + 1) === "from") j += 2;
      if (text(j + 1) === ";") j += 1;
      removeRange(i, j);
      i = j;
    } else if (text(i) === "export") {
      removeRange(
        i,
        text(i + 1) === "default" && ["function", "class", "async"].includes(text(i + 2) ?? "") ? i + 1 : i,
      );
    }
  }
  return tokens
    .filter((_, index) => !removed.has(index))
    .map((token) => token.text)
    .join("");
}
