// SPDX-License-Identifier: MIT
// Emits a deterministic RFC 8785 + Ed25519 signed attestation fixture for Rust argon-engine parity.

import { writeFileSync } from 'node:fs';
import { createNodeAttestation } from '../src/attestation/jcsAttestation.ts';
import { createEphemeralEd25519Keypair, signAttestation, verifyAttestation } from '../src/attestation/signedEnvelope.ts';

interface ParityFixture {
  readonly statementType: string;
  readonly subjectName: string;
  readonly canonicalSha256: string;
  readonly payloadBase64: string;
  readonly signatureHex: string;
  readonly rawPublicKeyHex: string;
  readonly nodeVerified: boolean;
}

const kp = createEphemeralEd25519Keypair();
const { statement, canonicalHash } = createNodeAttestation(
  'parity-run-001',
  'node-root',
  null,
  'cedar-recursive-guard-v1',
  128,
  { status: 'ok', depth: 0, mesh: 'hardonian' }
);

const envelope = signAttestation(statement, kp.privateKey, kp.publicKeyPem);
const nodeVerified = verifyAttestation(envelope);
if (!nodeVerified) {
  throw new Error('[FAIL-CLOSED] Local Node Ed25519 self-verification failed.');
}

// Extract raw 32-byte Ed25519 public key (last 32 bytes of DER SPKI) for Rust ed25519-dalek parity
const spkiDer = kp.publicKey.export({ type: 'spki', format: 'der' });
const rawPublicKeyHex = spkiDer.subarray(spkiDer.length - 32).toString('hex');

const fixture: ParityFixture = {
  statementType: statement._type,
  subjectName: statement.subject[0]?.name ?? '',
  canonicalSha256: canonicalHash,
  payloadBase64: envelope.payloadBase64,
  signatureHex: envelope.signatureHex,
  rawPublicKeyHex,
  nodeVerified,
};

const outPath = process.argv[2] ?? 'parity-fixture.json';
writeFileSync(outPath, `${JSON.stringify(fixture, null, 2)}\n`, 'utf8');
console.log(`[PARITY-EMIT OK] ${outPath} | pubkey=${rawPublicKeyHex.slice(0, 12)}... | sigLen=${fixture.signatureHex.length}`);
