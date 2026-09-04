import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { BundleError, bundleTemplate, formatJsonl } from '../src/bundle.ts';

async function fixture(files: Record<string, string>): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), 'pbundle-'));
  for (const [name, body] of Object.entries(files)) {
    const target = join(root, name);
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, body, 'utf8');
  }
  return root;
}

test('resolves nested partials', async () => {
  const root = await fixture({
    'main.md': '# Webhook review\n{{> payload.md}}\n',
    'partials/payload.md': 'Payload: {{> fields.md}}\n',
    'partials/fields.md': 'id,event,data\n',
  });
  const output = await bundleTemplate(join(root, 'main.md'), {
    partialsDir: join(root, 'partials'),
  });
  assert.match(output, /# Webhook review/);
  assert.match(output, /id,event,data/);
  await rm(root, { recursive: true, force: true });
});

test('rejects missing partial', async () => {
  const root = await fixture({
    'main.md': '{{> absent.md}}\n',
  });
  await assert.rejects(
    () => bundleTemplate(join(root, 'main.md'), { partialsDir: join(root, 'partials') }),
    (error: unknown) => error instanceof BundleError && error.code === 'missing_partial',
  );
  await rm(root, { recursive: true, force: true });
});

test('rejects path traversal', async () => {
  const root = await fixture({
    'main.md': '{{> ../secret.md}}\n',
  });
  await assert.rejects(
    () => bundleTemplate(join(root, 'main.md'), { partialsDir: join(root, 'partials') }),
    (error: unknown) => error instanceof BundleError && error.code === 'bad_partial',
  );
  await rm(root, { recursive: true, force: true });
});

test('rejects include cycle', async () => {
  const root = await fixture({
    'main.md': '{{> a.md}}\n',
    'partials/a.md': '{{> b.md}}\n',
    'partials/b.md': '{{> a.md}}\n',
  });
  await assert.rejects(
    () => bundleTemplate(join(root, 'main.md'), { partialsDir: join(root, 'partials') }),
    (error: unknown) => error instanceof BundleError && error.code === 'cycle',
  );
  await rm(root, { recursive: true, force: true });
});

test('formats jsonl records', () => {
  const stream = formatJsonl([{ path: 'main.md', content: '# Webhook\n' }]);
  assert.equal(stream.endsWith('\n'), true);
  const parsed = JSON.parse(stream.trim()) as { path: string; content: string };
  assert.equal(parsed.path, 'main.md');
  assert.equal(parsed.content, '# Webhook\n');
});
