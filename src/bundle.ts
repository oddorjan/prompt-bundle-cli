import { readFile } from 'node:fs/promises';
import { resolve, sep } from 'node:path';

export type BundleOptions = {
  partialsDir: string;
  maxDepth?: number;
};

export type BundleRecord = {
  path: string;
  content: string;
};

export class BundleError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'BundleError';
    this.code = code;
  }
}

type Include = {
  start: number;
  end: number;
  name: string;
};

function safePartialName(raw: string): string {
  const backslash = String.fromCharCode(92);
  if (raw.startsWith('/') || raw.includes('..') || raw.includes(backslash)) {
    throw new BundleError('bad_partial', `unsafe partial path: ${raw}`);
  }
  return raw;
}

function findInclude(source: string, cursor: number): Include | null {
  const start = source.indexOf('{{>', cursor);
  if (start === -1) return null;
  const close = source.indexOf('}}', start + 3);
  if (close === -1) {
    throw new BundleError('bad_include', 'unclosed include');
  }
  const name = source.slice(start + 3, close).trim();
  if (!name) {
    throw new BundleError('bad_include', 'empty include');
  }
  return { start, end: close + 2, name };
}

async function readPartial(
  name: string,
  options: BundleOptions,
  stack: string[],
  depth: number,
): Promise<string> {
  const safeName = safePartialName(name);
  const base = resolve(options.partialsDir);
  const fullPath = resolve(base, safeName);
  if (fullPath !== base && !fullPath.startsWith(base + sep)) {
    throw new BundleError('bad_partial', `partial escapes root: ${name}`);
  }
  if (stack.includes(fullPath)) {
    throw new BundleError('cycle', `include cycle: ${[...stack, fullPath].join(' -> ')}`);
  }
  let source: string;
  try {
    source = await readFile(fullPath, 'utf8');
  } catch {
    throw new BundleError('missing_partial', `missing partial: ${safeName}`);
  }
  return expand(source, options, [...stack, fullPath], depth + 1);
}

async function expand(
  source: string,
  options: BundleOptions,
  stack: string[],
  depth: number,
): Promise<string> {
  const maxDepth = options.maxDepth ?? 12;
  if (depth > maxDepth) {
    throw new BundleError('max_depth', `include depth exceeded: ${maxDepth}`);
  }
  let output = '';
  let cursor = 0;
  while (true) {
    const include = findInclude(source, cursor);
    if (!include) {
      output += source.slice(cursor);
      break;
    }
    output += source.slice(cursor, include.start);
    output += await readPartial(include.name, options, stack, depth);
    cursor = include.end;
  }
  return output;
}

export async function bundleTemplate(
  templatePath: string,
  options: BundleOptions,
): Promise<string> {
  const absolute = resolve(templatePath);
  let source: string;
  try {
    source = await readFile(absolute, 'utf8');
  } catch {
    throw new BundleError('missing_template', `missing template: ${templatePath}`);
  }
  return expand(source, options, [absolute], 0);
}

export async function bundleTemplates(
  templatePaths: string[],
  options: BundleOptions,
): Promise<BundleRecord[]> {
  const records: BundleRecord[] = [];
  for (const templatePath of templatePaths) {
    records.push({
      path: templatePath,
      content: await bundleTemplate(templatePath, options),
    });
  }
  return records;
}

export function formatJsonl(records: BundleRecord[]): string {
  if (records.length === 0) return '';
  return records.map((record) => JSON.stringify(record)).join('\n') + '\n';
}
