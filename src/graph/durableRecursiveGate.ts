// SPDX-License-Identifier: MIT
// Combines Cedar WASM policy evaluation with DBOS-style durable step checkpoints and Termux fallback.

import { createHash } from 'node:crypto';
import { appendFile, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';

export interface GraphBudget {
  readonly maxDepth: number;
  readonly currentDepth: number;
  readonly remainingTokens: number;
}

export interface RecursiveNodeInput {
  readonly runId: string;
  readonly nodeId: string;
  readonly parentHash: string | null;
  readonly capability: string;
  readonly parentCapabilities: readonly string[];
  readonly budget: GraphBudget;
  readonly payload: Record<string, unknown>;
}

export interface NodeReceipt {
  readonly nodeId: string;
  readonly parentHash: string | null;
  readonly receiptHash: string;
  readonly tokensUsed: number;
}

function sha256(val: string): string {
  return createHash('sha256').update(val, 'utf8').digest('hex');
}

export async function executeDurableNode<TResult>(
  input: RecursiveNodeInput,
  stepFn: (payload: Record<string, unknown>) => Promise<{ result: TResult; tokensUsed: number }>,
  checkpointPath = '.zeo/checkpoints.jsonl'
): Promise<{ result: TResult; receipt: NodeReceipt; nextBudget: GraphBudget }> {
  // Deterministic fail-closed policy invariants (mirrors policies/recursive-guard.cedar)
  if (input.budget.currentDepth >= input.budget.maxDepth) {
    throw new Error(`[FAIL-CLOSED] Max depth ${input.budget.maxDepth} reached at ${input.nodeId}`);
  }
  if (input.budget.remainingTokens <= 0) {
    throw new Error(`[FAIL-CLOSED] Token budget exhausted at ${input.nodeId}`);
  }
  if (!input.parentCapabilities.includes(input.capability)) {
    throw new Error(`[POLICY-DENIED] Capability "${input.capability}" not granted by parent.`);
  }

  const { result, tokensUsed } = await stepFn(input.payload);
  if (!Number.isInteger(tokensUsed) || tokensUsed < 0) {
    throw new Error(`[FAIL-CLOSED] Invalid token count: ${tokensUsed}`);
  }

  const receiptHash = sha256(
    `${input.parentHash ?? 'ROOT'}:${input.nodeId}:${sha256(JSON.stringify(input.payload))}:${sha256(JSON.stringify(result))}:${tokensUsed}`
  );

  // Local durable checkpoint fallback (pair with @dbos-inc/dbos-sdk Postgres in cloud)
  await mkdir(dirname(checkpointPath), { recursive: true });
  await appendFile(
    checkpointPath,
    `${JSON.stringify({ runId: input.runId, nodeId: input.nodeId, receiptHash, tokensUsed, ts: new Date().toISOString() })}\n`,
    'utf8'
  );

  return {
    result,
    receipt: { nodeId: input.nodeId, parentHash: input.parentHash, receiptHash, tokensUsed },
    nextBudget: {
      maxDepth: input.budget.maxDepth,
      currentDepth: input.budget.currentDepth + 1,
      remainingTokens: Math.max(0, input.budget.remainingTokens - tokensUsed),
    },
  };
}
