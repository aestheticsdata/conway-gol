import { MAX_CODE_LENGTH } from "@forge/constants";
import { RULE_KIND } from "@officina/engine";

/** What the code must look like before anything runs it. The sandbox holds without them; these say why sooner. */
export const CODE_RULES = [
  {
    id: "pattern",
    kind: RULE_KIND.regex,
    path: "",
    pattern: "function\\s+pattern\\s*\\(\\s*\\)",
    message: "define function pattern()",
  },
  {
    id: "one-function",
    kind: RULE_KIND.forbidden,
    path: "",
    pattern: "function\\s+\\w+\\s*\\([\\s\\S]*function\\s+\\w+\\s*\\(",
    message: "write one function only",
  },
  {
    id: "no-dynamic-code",
    kind: RULE_KIND.forbidden,
    path: "",
    pattern: "\\beval\\b|\\bnew\\s+Function\\b|\\bimport\\b|\\brequire\\s*\\(",
    message: "no eval, new Function, import or require",
  },
  {
    id: "no-chance",
    kind: RULE_KIND.forbidden,
    path: "",
    pattern: "\\bMath\\.random\\b",
    message: "no Math.random: write the cells down",
  },
  {
    id: "length",
    kind: RULE_KIND.regex,
    path: "",
    pattern: `^[\\s\\S]{0,${MAX_CODE_LENGTH}}$`,
    message: `keep the code under ${MAX_CODE_LENGTH} characters`,
  },
];
