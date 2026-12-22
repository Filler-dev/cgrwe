import { t } from "../../shared/i18n.js";

const MAX_QUOTED_LENGTH = 40;

function quote(text) {
  const code = document.createElement("code");
  code.textContent =
    text.length > MAX_QUOTED_LENGTH ? text.slice(0, MAX_QUOTED_LENGTH - 1) + "…" : text;
  return code;
}

const listLines = (lines) => `${lines.slice(0, -1).join(", ")} ${t("lines.and")} ${lines.at(-1)}`;

// Nodes rather than HTML, as the quoted lines are user input.
export function describeLineProblems(invalid, duplicates) {
  const parts = [];

  if (invalid.length === 1) {
    parts.push(t("lines.invalid", invalid[0].line), quote(invalid[0].text), ".");
  } else if (invalid.length > 1) {
    parts.push(t("lines.invalidMany", listLines(invalid.map((entry) => entry.line))));
  }

  const fix = invalid.find((entry) => entry.fix)?.fix;
  if (fix) {
    parts.push(` ${t("lines.fix")}`, quote(fix), ".");
  }

  const gap = parts.length > 0 ? " " : "";
  if (duplicates.length === 1) {
    parts.push(gap + t("lines.repeated", duplicates[0].line, duplicates[0].first));
  } else if (duplicates.length > 1) {
    parts.push(gap + t("lines.repeatedMany", listLines(duplicates.map((entry) => entry.line))));
  }

  return parts;
}
