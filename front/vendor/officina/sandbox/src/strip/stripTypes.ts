// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import { TOKEN } from "@sandbox/strip/constants";
import { tokenize } from "@sandbox/strip/tokenize";

import type { Token } from "@sandbox/strip/interfaces/stripTypes";

// TypeScript → JavaScript for the code a coder model writes: one module of functions. Types are
// removed, nothing is rewritten, so line numbers and error messages stay the model's own. What is
// handled: parameter, return and variable annotations; optional parameter marks; access modifiers on
// parameters; generic parameters and type arguments; `as` and `satisfies`; non-null `!`; `type`,
// `interface`, `declare` and `import type` statements. `enum` and `namespace` emit code, so they are
// refused with a reason instead of being guessed at.

export class StripError extends Error {}

const CONTROL = new Set([
  "if",
  "for",
  "while",
  "switch",
  "with",
  "return",
  "typeof",
  "await",
  "new",
  "in",
  "of",
  "void",
  "delete",
  "throw",
  "case",
  "yield",
]);
const MODIFIERS = new Set(["public", "private", "protected", "readonly"]);
const STATEMENT_BOUNDARY = new Set([";", "{", "}"]);
const AFTER_EXPRESSION = new Set([")", "]", "}"]);
const NON_NULL_FOLLOWERS = new Set([
  ".",
  "?.",
  ")",
  ",",
  ";",
  "[",
  "]",
  "}",
  ":",
  "===",
  "!==",
  "==",
  "!=",
  "&&",
  "||",
  "??",
  "=",
  "<",
  ">",
  "<=",
  ">=",
  "+",
  "-",
  "*",
  "/",
  "%",
  "?",
  "|",
  "&",
]);
const TYPE_CONTINUATION = new Set([
  "|",
  "&",
  "=",
  ",",
  "=>",
  ":",
  "?",
  "<",
  "(",
  "[",
  "{",
  "keyof",
  "typeof",
  "extends",
]);
const OPEN: Record<string, string> = { "(": ")", "[": "]", "{": "}", "<": ">" };

class Stripper {
  private readonly tokens: Token[];
  private readonly sig: number[];
  private readonly removed = new Set<number>();

  constructor(source: string) {
    this.tokens = tokenize(source);
    this.sig = this.tokens.flatMap((token, index) => (token.kind === TOKEN.trivia ? [] : [index]));
  }

  public run() {
    for (let i = 0; i < this.sig.length; i += 1) i = this.statement(i);
    for (let i = 0; i < this.sig.length; i += 1) this.expression(i);
    return this.tokens
      .filter((_, index) => !this.removed.has(index))
      .map((token) => token.text)
      .join("");
  }

  private text(i: number) {
    const index = this.sig[i];
    return index === undefined ? undefined : this.tokens[index]?.text;
  }

  private kind(i: number) {
    const index = this.sig[i];
    return index === undefined ? undefined : this.tokens[index]?.kind;
  }

  private isWord(i: number) {
    return this.kind(i) === TOKEN.word;
  }

  private onNewLine(i: number) {
    const index = this.sig[i];
    const previous = this.sig[i - 1];
    if (index === undefined || previous === undefined) return false;
    return this.tokens.slice(previous + 1, index).some((token) => token.text.includes("\n"));
  }

  private remove(from: number, to: number) {
    const start = this.sig[from];
    const end = this.sig[to];
    if (start === undefined || end === undefined) return;
    for (let index = start; index <= end; index += 1) this.removed.add(index);
  }

  /** Drops the horizontal space right before significant token `i` (`x as T` → `x`, not `x `). */
  private removeSpaceBefore(i: number) {
    const index = this.sig[i];
    if (index === undefined) return;
    const before = this.tokens[index - 1];
    if (before && before.kind === TOKEN.trivia && /^[ \t]+$/.test(before.text)) this.removed.add(index - 1);
  }

  private isRemoved(i: number) {
    const index = this.sig[i];
    return index !== undefined && this.removed.has(index);
  }

  /** The significant index of the token closing the one opened at `i` (or the last index). */
  private matching(i: number) {
    const open = this.text(i) as string;
    const close = OPEN[open];
    let depth = 0;
    for (let j = i; j < this.sig.length; j += 1) {
      const text = this.text(j);
      if (open === "<" ? text === "<" : text === open) depth += 1;
      else if (text === close) {
        depth -= 1;
        if (depth === 0) return j;
      }
    }
    return this.sig.length - 1;
  }

  private atStatementStart(i: number) {
    const previous = this.text(i - 1);
    return (
      i === 0 || STATEMENT_BOUNDARY.has(previous ?? "") || (this.onNewLine(i) && !TYPE_CONTINUATION.has(previous ?? ""))
    );
  }

  /** Statement-level type declarations; returns the index to continue from. */
  private statement(i: number) {
    if (!this.isWord(i)) return i;
    const word = this.text(i);
    const exported = word === "export" && this.atStatementStart(i);
    const at = exported ? i + 1 : i;
    if (!exported && !this.atStatementStart(i)) return i;
    const head = this.text(at);
    if (head === "enum" || (head === "namespace" && this.isWord(at + 1))) {
      throw new StripError(`"${head}" is not supported: write plain functions and objects`);
    }
    if (head === "import" && this.text(at + 1) === "type") return this.removeImportType(i);
    if (head === "interface" && this.isWord(at + 1)) {
      let j = at + 2;
      while (j < this.sig.length && this.text(j) !== "{") j += 1;
      const end = this.matching(j);
      this.remove(i, end);
      return end;
    }
    if (head === "type" && this.isWord(at + 1) && (this.text(at + 2) === "=" || this.text(at + 2) === "<")) {
      const end = this.typeAliasEnd(at + 2);
      this.remove(i, end);
      return end;
    }
    if (head === "declare") {
      const end = this.typeAliasEnd(at + 1);
      this.remove(i, end);
      return end;
    }
    return i;
  }

  private removeImportType(i: number) {
    let j = i;
    while (j < this.sig.length && this.text(j) !== "from") j += 1;
    j += 1;
    if (this.text(j + 1) === ";") j += 1;
    this.remove(i, Math.min(j, this.sig.length - 1));
    return j;
  }

  /** From inside a type, the last index of it: a `;` at depth 0, or the token before a new statement. */
  private typeAliasEnd(from: number) {
    let depth = 0;
    for (let j = from; j < this.sig.length; j += 1) {
      const text = this.text(j) ?? "";
      if (text in OPEN) depth += 1;
      else if (Object.values(OPEN).includes(text)) depth -= 1;
      if (depth === 0 && text === ";") return j;
      if (
        depth === 0 &&
        j > from &&
        this.onNewLine(j + 1) &&
        !TYPE_CONTINUATION.has(text) &&
        !TYPE_CONTINUATION.has(this.text(j + 1) ?? "")
      ) {
        return j;
      }
      if (depth < 0) return j - 1;
    }
    return this.sig.length - 1;
  }

  /** Last index of a type that starts at `from` and ends before one of `stops` at depth 0. */
  private typeEnd(from: number, stops: Set<string>) {
    let depth = 0;
    for (let j = from; j < this.sig.length; j += 1) {
      const text = this.text(j) ?? "";
      if (depth === 0 && j > from && stops.has(text)) return j - 1;
      if (text === "(" || text === "[" || text === "{" || text === "<") depth += 1;
      else if (text === ")" || text === "]" || text === "}" || text === ">") {
        if (depth === 0) return j - 1;
        depth -= 1;
      }
    }
    return this.sig.length - 1;
  }

  private expression(i: number) {
    if (this.isRemoved(i)) return;
    const text = this.text(i);
    if (text === "(") this.parameters(i);
    else if (text === "<") this.typeArguments(i);
    else if ((text === "const" || text === "let" || text === "var") && this.kind(i) === TOKEN.word) this.variable(i);
    else if ((text === "as" || text === "satisfies") && this.isAssertion(i)) {
      this.removeSpaceBefore(i);
      this.remove(i, this.assertionEnd(i + 1));
    } else if (text === "!" && this.isNonNull(i)) this.remove(i, i);
  }

  private isParameterList(open: number, close: number) {
    const before = this.text(open - 1) ?? "";
    const after = this.text(close + 1);
    if (before === "catch") return true;
    if (this.isWord(open - 1) && CONTROL.has(before)) return false;
    if (before === "function" || this.text(open - 2) === "function") return true;
    if (after === "=>") return true;
    if (after === ":") {
      const end = this.returnTypeEnd(close + 1);
      const following = this.text(end + 1);
      return following === "=>" || following === "{";
    }
    return this.isWord(open - 1) && after === "{";
  }

  private returnTypeEnd(colon: number) {
    let j = colon + 1;
    if (this.text(j) === "{") j = this.matching(j) + 1;
    return this.typeEnd(j, new Set(["{", "=>"]));
  }

  private parameters(open: number) {
    const close = this.matching(open);
    if (!this.isParameterList(open, close)) return;
    let depth = 0;
    for (let j = open + 1; j < close; j += 1) {
      const text = this.text(j) ?? "";
      if (text === "(" || text === "[" || text === "{") depth += 1;
      else if (text === ")" || text === "]" || text === "}") depth -= 1;
      if (depth !== 0 && !(depth === 1 && (text === "]" || text === "}"))) continue;
      if (MODIFIERS.has(text) && this.isWord(j + 1)) {
        this.remove(j, j);
        this.removeSpaceBefore(j + 1);
      } else if (
        text === "?" &&
        (this.isWord(j - 1) || this.text(j - 1) === "]") &&
        [":", ",", ")"].includes(this.text(j + 1) ?? "")
      ) {
        this.remove(j, j);
      } else if (
        text === ":" &&
        depth === 0 &&
        (this.isWord(j - 1) || ["?", "]", "}"].includes(this.text(j - 1) ?? ""))
      ) {
        const end = Math.min(this.typeEnd(j + 1, new Set([",", "="])), close - 1);
        this.remove(j, end);
        j = end;
      }
    }
    if (this.text(close + 1) === ":") this.remove(close + 1, this.returnTypeEnd(close + 1));
    if (this.text(open - 1) === ">" && this.isRemoved(open - 1) === false) {
      // `function f<T>(` — the generic parameters right before the list.
      const start = this.genericStart(open - 1);
      if (start !== undefined) this.remove(start, open - 1);
    }
  }

  private genericStart(close: number) {
    let depth = 0;
    for (let j = close; j >= 0; j -= 1) {
      const text = this.text(j);
      if (text === ">") depth += 1;
      else if (text === "<") {
        depth -= 1;
        if (depth === 0)
          return this.isWord(j - 1) || this.text(j - 1) === "=" || this.text(j - 1) === "(" ? j : undefined;
      } else if (!this.isTypeToken(j)) return undefined;
    }
    return undefined;
  }

  private isTypeToken(j: number) {
    const kind = this.kind(j);
    const text = this.text(j) ?? "";
    return (
      kind === TOKEN.word ||
      kind === TOKEN.string ||
      kind === TOKEN.number ||
      [",", ".", "[", "]", "|", "&", "{", "}", ":", ";", "?", "(", ")", "=>", "<", ">"].includes(text)
    );
  }

  /** Stricter than isTypeToken: no parentheses, braces or arrows, so `a < b) { c > (d)` is never one. */
  private isTypeArgumentToken(j: number) {
    const kind = this.kind(j);
    const text = this.text(j) ?? "";
    return (
      kind === TOKEN.word ||
      kind === TOKEN.string ||
      kind === TOKEN.number ||
      [",", ".", "[", "]", "|", "&", "<", ">"].includes(text)
    );
  }

  /** `name<T>(` and `new Map<K, V>(`: type arguments right before a call. */
  private typeArguments(open: number) {
    if (!this.isWord(open - 1) || CONTROL.has(this.text(open - 1) ?? "")) return;
    const close = this.matching(open);
    if (this.text(close + 1) !== "(") return;
    for (let j = open + 1; j < close; j += 1) if (!this.isTypeArgumentToken(j)) return;
    this.remove(open, close);
  }

  private variable(i: number) {
    let j = i + 1;
    if (this.text(j) === "{" || this.text(j) === "[") j = this.matching(j);
    else if (!this.isWord(j)) return;
    if (this.text(j + 1) === "!") this.remove(j + 1, j + 1);
    const colon = this.text(j + 1) === "!" ? j + 2 : j + 1;
    if (this.text(colon) !== ":") return;
    this.remove(colon, this.typeEnd(colon + 1, new Set(["=", ";", ","])));
  }

  private isAssertion(i: number) {
    const previous = this.text(i - 1) ?? "";
    const before =
      this.isWord(i - 1) ||
      AFTER_EXPRESSION.has(previous) ||
      this.kind(i - 1) === TOKEN.string ||
      this.kind(i - 1) === TOKEN.number;
    if (!before || previous === "*") return false;
    for (let j = i - 1; j >= 0 && !STATEMENT_BOUNDARY.has(this.text(j) ?? ";"); j -= 1) {
      if (this.text(j) === "import" || this.text(j) === "export") return false;
    }
    return this.isWord(i + 1) || ["{", "[", "("].includes(this.text(i + 1) ?? "");
  }

  private assertionEnd(from: number) {
    let j = from;
    for (;;) {
      const text = this.text(j);
      if (text === "{" || text === "(" || text === "[") j = this.matching(j);
      else if (!this.isWord(j)) return j - 1;
      while (this.text(j + 1) === "." && this.isWord(j + 2)) j += 2;
      if (this.text(j + 1) === "<") j = this.matching(j + 1);
      while (this.text(j + 1) === "[" && this.text(j + 2) === "]") j += 2;
      if (this.text(j + 1) === "|" || this.text(j + 1) === "&") j += 2;
      else return j;
    }
  }

  private isNonNull(i: number) {
    const previous = this.text(i - 1) ?? "";
    const after = !this.isWord(i - 1) || !CONTROL.has(previous);
    return (
      (this.isWord(i - 1) || previous === ")" || previous === "]") &&
      after &&
      NON_NULL_FOLLOWERS.has(this.text(i + 1) ?? "")
    );
  }
}

export function stripTypes(source: string) {
  return new Stripper(source).run();
}
