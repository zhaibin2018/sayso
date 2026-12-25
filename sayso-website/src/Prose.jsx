import { proseHTML } from "../public/prose.js";

// The words arrive as finished HTML, so React keeps the line breaks the page was generated with
// even where a browser would split Chinese words differently.
export function prose(value) {
  if (typeof value !== "string") return value;
  const html = value.split(/\*\*([^*]+)\*\*/g)
    .map((part, index) => index % 2 ? `<strong>${proseHTML(part)}</strong>` : proseHTML(part)).join("");
  return /[<&]|\p{Script=Han}/u.test(html) ? <span dangerouslySetInnerHTML={{ __html: html }} /> : value;
}
