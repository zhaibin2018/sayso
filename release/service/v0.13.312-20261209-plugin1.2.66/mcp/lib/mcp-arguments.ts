import { BridgeError } from "./bridge-engine.ts";
export class InvalidArguments extends BridgeError {
  readonly detail: { unknown: string[]; missing: string[] };
  constructor(detail: { unknown: string[]; missing: string[] }) {
    super("INVALID_ARGUMENTS", 422);
    this.detail = detail;
  }
}
/** Only names are returned. Argument values, headers and tokens are never included. */
export function validateArgumentNames(
  args: Record<string, unknown>,
  schema: { properties: Record<string, unknown>; required: string[]; dependentRequired?: Record<string,string[]> },
) {
  const unknown = Object.keys(args)
    .filter((key) => !Object.hasOwn(schema.properties, key))
    .sort();
  const required = new Set(schema.required);
  for (const [key, fields] of Object.entries(schema.dependentRequired ?? {})) {
    if (Object.hasOwn(args, key)) for (const field of fields) required.add(field);
  }
  const missing = [...required].filter((key) => !Object.hasOwn(args, key)).sort();
  if (unknown.length || missing.length) throw new InvalidArguments({ unknown, missing });
}
