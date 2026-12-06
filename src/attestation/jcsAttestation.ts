// SPDX-License-Identifier: Apache-2.0
// Implements RFC 8785 (JCS) canonicalization and in-toto Statement v1 receipts for Zeo.

import { createHash } from 'node:crypto';

export interface InTotoSubject {
  readonly name: string;
  readonly digest: { readonly sha256: string };
}

export interface ZeoAttestationStatement {
  readonly _type: 'https://in-toto.io/Statement/v1';
  readonly subject: readonly InTotoSubject[];
  readonly predicateType: 'https://hardonian.dev/zeo/recursive-node/v1';
  readonly predicate: {
    readonly runId: string;
    readonly nodeId: string;
    readonly parentHash: string | null;
    readonly policyId: string;
    readonly tokensUsed: number;
  };
}

/** Deterministic RFC 8785-style canonical JSON serializer (key-sorted, no whitespace). */
export function canonicalizeJson(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalizeJson(item)).join(',')}]`;
  }
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalizeJson(v)}`).join(',')}}`;
}

export function createNodeAttestation(
  runId: string,
  nodeId: string,
  parentHash: string | null,
  policyId: string,
  tokensUsed: number,
  outputPayload: unknown
): { readonly statement: ZeoAttestationStatement; readonly canonicalHash: string } {
  const outputDigest = createHash('sha256').update(canonicalizeJson(outputPayload), 'utf8').digest('hex');
  const statement: ZeoAttestationStatement = {
    _type: 'https://in-toto.io/Statement/v1',
    subject: [{ name: `${runId}/${nodeId}`, digest: { sha256: outputDigest } }],
    predicateType: 'https://hardonian.dev/zeo/recursive-node/v1',
    predicate: { runId, nodeId, parentHash, policyId, tokensUsed },
  };
  const canonicalHash = createHash('sha256').update(canonicalizeJson(statement), 'utf8').digest('hex');
  return { statement, canonicalHash };
}
