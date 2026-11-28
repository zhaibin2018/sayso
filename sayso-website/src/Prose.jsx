import { Fragment } from "react";
import { proseParts } from "../public/prose.js";

function renderPart(part, index) {
  if (part === null) return <wbr key={index} />;
  if (typeof part === "string") return <Fragment key={index}>{part}</Fragment>;
  return <span key={index} className={part.className}>
    {part.parts ? part.parts.map(renderPart) : part.text}
  </span>;
}

export function prose(value) {
  if (typeof value !== "string") return value;
  const parts = proseParts(value);
  if (parts.length === 1 && typeof parts[0] === "string") return parts[0];
  return parts.map(renderPart);
}
