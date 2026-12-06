// SPDX-License-Identifier: MIT
// Ed25519 DSSE-style signing & verification for Zeo attestations (zero native deps on Termux).

import { generateKeyPairSync, sign, verify, type KeyObject } from 'node:crypto';
import { canonicalizeJson, type ZeoAttestationStatement } from './jcsAttestation.js';

export interface SignedZeoEnvelope {
  readonly payloadType: 'application/vnd.in-toto+json';
  readonly payloadBase64: string;
  readonly signatureHex: string;
  readonly publicKeyPem: string;
}

export function createEphemeralEd25519Keypair(): {
  readonly publicKey: KeyObject;
  readonly privateKey: KeyObject;
  readonly publicKeyPem: string;
} {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519');
  const publicKeyPem = publicKey.export({ type: 'spki', format: 'pem' }).toString();
  return { publicKey, privateKey, publicKeyPem };
}

export function signAttestation(
  statement: ZeoAttestationStatement,
  privateKey: KeyObject,
  publicKeyPem: string
): SignedZeoEnvelope {
  const canonical = canonicalizeJson(statement);
  const payloadBuf = Buffer.from(canonical, 'utf8');
  const sigBuf = sign(null, payloadBuf, privateKey);
  return {
    payloadType: 'application/vnd.in-toto+json',
    payloadBase64: payloadBuf.toString('base64'),
    signatureHex: sigBuf.toString('hex'),
    publicKeyPem,
  };
}

export function verifyAttestation(envelope: SignedZeoEnvelope): boolean {
  if (envelope.signatureHex.length !== 128) return false;
  const payloadBuf = Buffer.from(envelope.payloadBase64, 'base64');
  const sigBuf = Buffer.from(envelope.signatureHex, 'hex');
  return verify(null, payloadBuf, envelope.publicKeyPem, sigBuf);
}
