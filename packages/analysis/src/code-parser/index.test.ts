import { describe, expect, it } from 'vitest';
import { CodeParserService } from './index.js';

describe('Babel 8 standard syntax compatibility', () => {
  it('parses standardized syntax without removed proposal plugins', async () => {
    const result = await new CodeParserService().parse('example.ts', `
      export * as helpers from './helpers.js';
      export class Example { value = 1; }
      export async function* load(input?: { value?: number }) {
        yield input?.value ?? 0;
        await import('./helpers.js');
      }
    `);
    expect(result.ast).toBeTruthy();
    expect(result.classes.map(({ name }) => name)).toContain('Example');
    expect(result.functions.map(({ name }) => name)).toContain('load');
  });
});
