// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import { TOKEN } from "@sandbox/strip/constants";

import type { Token, TokenKind } from "@sandbox/strip/interfaces/stripTypes";

// A JavaScript/TypeScript tokenizer that is just precise enough for stripping types: it must never
// mistake the inside of a string, a template literal, a comment or a regex literal for code. Trivia
// (whitespace, comments) is kept as tokens so that joining the kept tokens reproduces the source.

const PUNCTUATION = [
  "...",
  "=>",
  "?.",
  "??=",
  "??",
  "===",
  "!==",
  "==",
  "!=",
  "<=",
  ">=",
  "&&=",
  "||=",
  "&&",
  "||",
  "**",
  "++",
  "--",
  "+=",
  "-=",
  "*=",
  "/=",
  "%=",
];

/** After these, a `/` starts a regex literal rather than a division. */
const BEFORE_REGEX = new Set([
  "(",
  ",",
  "=",
  ":",
  "[",
  "!",
  "&",
  "|",
  "?",
  "{",
  "}",
  ";",
  "+",
  "-",
  "*",
  "%",
  "<",
  ">",
  "~",
  "^",
  "=>",
  "&&",
  "||",
  "??",
  "==",
  "===",
  "!=",
  "!==",
]);
const KEYWORDS_BEFORE_REGEX = new Set([
  "return",
  "typeof",
  "case",
  "do",
  "else",
  "in",
  "of",
  "throw",
  "void",
  "delete",
  "new",
  "yield",
  "await",
]);

function isIdentifierStart(char: string) {
  return /[A-Za-z_$À-￿]/.test(char);
}

function isIdentifierPart(char: string) {
  return /[\w$À-￿]/.test(char);
}

export function tokenize(source: string): Token[] {
  const tokens: Token[] = [];
  let index = 0;
  let lastSignificant: Token | undefined;
  const push = (kind: TokenKind, end: number) => {
    const token = { kind, text: source.slice(index, end), start: index };
    tokens.push(token);
    if (kind !== TOKEN.trivia) lastSignificant = token;
    index = end;
  };

  while (index < source.length) {
    const char = source[index] as string;
    const next = source[index + 1];
    if (/\s/.test(char)) {
      let end = index + 1;
      while (end < source.length && /\s/.test(source[end] as string)) end += 1;
      push(TOKEN.trivia, end);
    } else if (char === "/" && next === "/") {
      const end = source.indexOf("\n", index);
      push(TOKEN.trivia, end === -1 ? source.length : end);
    } else if (char === "/" && next === "*") {
      const end = source.indexOf("*/", index + 2);
      push(TOKEN.trivia, end === -1 ? source.length : end + 2);
    } else if (char === '"' || char === "'") {
      push(TOKEN.string, skipQuoted(source, index, char));
    } else if (char === "`") {
      push(TOKEN.template, skipTemplate(source, index));
    } else if (char === "/" && regexAllowed(lastSignificant)) {
      push(TOKEN.regex, skipRegex(source, index));
    } else if (/\d/.test(char) || (char === "." && /\d/.test(next ?? ""))) {
      let end = index + 1;
      while (end < source.length && /[\w.]/.test(source[end] as string)) end += 1;
      push(TOKEN.number, end);
    } else if (isIdentifierStart(char)) {
      let end = index + 1;
      while (end < source.length && isIdentifierPart(source[end] as string)) end += 1;
      push(TOKEN.word, end);
    } else {
      const multi = PUNCTUATION.find((candidate) => source.startsWith(candidate, index));
      push(TOKEN.punct, index + (multi?.length ?? 1));
    }
  }
  return tokens;
}

function regexAllowed(previous: Token | undefined) {
  if (!previous) return true;
  if (previous.kind === TOKEN.punct) return BEFORE_REGEX.has(previous.text);
  return previous.kind === TOKEN.word && KEYWORDS_BEFORE_REGEX.has(previous.text);
}

function skipQuoted(source: string, start: number, quote: string) {
  let index = start + 1;
  while (index < source.length && source[index] !== quote) {
    if (source[index] === "\\") index += 1;
    if (source[index] === "\n") break;
    index += 1;
  }
  return Math.min(index + 1, source.length);
}

function skipTemplate(source: string, start: number) {
  let index = start + 1;
  while (index < source.length && source[index] !== "`") {
    if (source[index] === "\\") index += 2;
    else if (source[index] === "$" && source[index + 1] === "{") index = skipBraces(source, index + 2);
    else index += 1;
  }
  return Math.min(index + 1, source.length);
}

/** From just inside `${`, to just after its closing `}`, skipping nested strings and templates. */
function skipBraces(source: string, start: number) {
  let depth = 1;
  let index = start;
  while (index < source.length && depth > 0) {
    const char = source[index] as string;
    if (char === '"' || char === "'") index = skipQuoted(source, index, char);
    else if (char === "`") index = skipTemplate(source, index);
    else {
      if (char === "{") depth += 1;
      if (char === "}") depth -= 1;
      index += 1;
    }
  }
  return index;
}

function skipRegex(source: string, start: number) {
  let index = start + 1;
  let inClass = false;
  while (index < source.length) {
    const char = source[index];
    if (char === "\\") index += 1;
    else if (char === "[") inClass = true;
    else if (char === "]") inClass = false;
    else if (char === "/" && !inClass) break;
    else if (char === "\n") break;
    index += 1;
  }
  index += 1;
  while (index < source.length && /[a-z]/i.test(source[index] as string)) index += 1;
  return index;
}
