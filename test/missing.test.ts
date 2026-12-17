import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { BundleError, bundleTemplate } from '../src/bundle.ts';

test('reports missing partial code', async () => {
  const root = await mkdtemp(join(tmpdir(), 'pbundle-missing-'));
  const main = join(root, 'main.md');
  await writeFile(main, '{{> absent.md}}\n', 'utf8');
  await assert.rejects(
    () => bundleTemplate(main, { partialsDir: join(root, 'partials') }),
    (error: unknown) => error instanceof BundleError && error.code === 'missing_partial',
  );
  await rm(root, { recursive: true, force: true });
});
