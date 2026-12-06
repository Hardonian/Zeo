import test from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { collectBoundaryViolations, scanFileForBoundaryViolations } from './boundary-check-lib.mjs';

for (const specifier of ['fs', 'node:fs', 'fs/promises', 'node:fs/promises', 'stream/web', 'node:stream/web']) {
  test(`flags client Node builtin ${specifier}`, () => {
    const violations = scanFileForBoundaryViolations({
      filePath: '/repo/apps/web/src/client.tsx',
      source: `'use client';\nimport * as builtin from '${specifier}';`,
      repoRoot: '/repo',
      webRoot: '/repo/apps/web/src',
    });
    assert(violations.some((violation) => violation.reason === 'client-imports-node-builtin' && violation.specifier === specifier));
  });
}

for (const specifier of ['fs-extra', 'stream-browserify', '@zeo/contracts']) {
  test(`allows client non-builtin ${specifier}`, () => {
    assert.deepEqual(scanFileForBoundaryViolations({
      filePath: '/repo/apps/web/src/client.tsx',
      source: `'use client';\nimport * as dependency from '${specifier}';`,
      repoRoot: '/repo',
      webRoot: '/repo/apps/web/src',
    }), []);
  });
}

const scriptsDir = fileURLToPath(new URL('.', import.meta.url));
const fixtureRoot = join(scriptsDir, '__fixtures__/boundary-check');

test('flags CLI import from web source fixtures', () => {
  const violations = collectBoundaryViolations({
    repoRoot: fixtureRoot,
    webRoot: join(fixtureRoot, 'apps/web/src'),
    cliRoot: join(fixtureRoot, 'apps/cli/src'),
    contractsRoot: join(fixtureRoot, 'packages/contracts/src'),
  });

  assert(violations.some((violation) => violation.reason === 'web-imports-cli' && violation.specifier === '@zeo/cli'));
});

test('flags CLI import from contracts source fixtures', () => {
  const violations = collectBoundaryViolations({
    repoRoot: fixtureRoot,
    webRoot: join(fixtureRoot, 'apps/web/src'),
    cliRoot: join(fixtureRoot, 'apps/cli/src'),
    contractsRoot: join(fixtureRoot, 'packages/contracts/src'),
  });

  assert(violations.some((violation) => violation.reason === 'contracts-imports-cli' && violation.specifier === '@zeo/cli/runtime'));
});

test('flags web import from CLI source fixtures', () => {
  const violations = collectBoundaryViolations({
    repoRoot: fixtureRoot,
    webRoot: join(fixtureRoot, 'apps/web/src'),
    cliRoot: join(fixtureRoot, 'apps/cli/src'),
    contractsRoot: join(fixtureRoot, 'packages/contracts/src'),
  });

  assert(violations.some((violation) => violation.reason === 'cli-imports-web-package' && violation.specifier === '@zeo/web'));
});
