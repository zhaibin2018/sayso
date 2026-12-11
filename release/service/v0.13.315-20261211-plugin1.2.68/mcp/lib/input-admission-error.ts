import { BridgeError } from "./bridge-engine.ts";

type UnsubmittedInputProof = "no_row_for_key" | "admission_before_insert";

export function isUnsubmittedInputProof(value: unknown): value is UnsubmittedInputProof {
  return value === "no_row_for_key" || value === "admission_before_insert";
}

export class UnsubmittedInputError extends BridgeError {
  readonly proof: UnsubmittedInputProof;

  constructor(code: string, proof: UnsubmittedInputProof) {
    super(code);
    this.proof = proof;
  }
}

export class InputAdmissionError extends UnsubmittedInputError {
  readonly diagnostic: Record<string, unknown>;

  constructor(code: string, proof: UnsubmittedInputProof, diagnostic: Record<string, unknown>) {
    super(code, proof);
    this.diagnostic = diagnostic;
  }
}
