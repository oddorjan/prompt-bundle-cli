import { writeFile } from 'node:fs/promises';
import { BundleError, bundleTemplates, formatJsonl } from './bundle.ts';

type CliOptions = {
  inputs: string[];
  partials: string;
  jsonl: boolean;
  out: string | null;
};

function usage(): string {
  return [
    'pbundle <template...> --partials <dir> [--jsonl] [--out <file>]',
    '',
    'Options:',
    '  --partials <dir>  directory containing partial templates',
    '  --jsonl           emit one JSON object per template',
    '  --out <file>      write output to a file instead of stdout',
    '  -h, --help        show this help',
    '',
  ].join('\n');
}

function parseArgs(argv: string[]): CliOptions | null {
  const inputs: string[] = [];
  let partials = 'partials';
  let jsonl = false;
  let out: string | null = null;
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '-h' || arg === '--help') {
      process.stdout.write(usage());
      return null;
    }
    if (arg === '--partials') {
      const value = argv[index + 1];
      if (!value) throw new Error('--partials needs a directory');
      partials = value;
      index += 1;
      continue;
    }
    if (arg === '--jsonl') {
      jsonl = true;
      continue;
    }
    if (arg === '--out') {
      const value = argv[index + 1];
      if (!value) throw new Error('--out needs a path');
      out = value;
      index += 1;
      continue;
    }
    if (arg.startsWith('-')) throw new Error(`unknown flag: ${arg}`);
    inputs.push(arg);
  }
  if (inputs.length === 0) throw new Error('input template required');
  return { inputs, partials, jsonl, out };
}

async function main(): Promise<void> {
  try {
    const options = parseArgs(process.argv.slice(2));
    if (!options) return;
    const records = await bundleTemplates(options.inputs, {
      partialsDir: options.partials,
    });
    const rendered = options.jsonl
      ? formatJsonl(records)
      : records.map((record) => record.content.trimEnd()).join('\n\n') + '\n';
    if (options.out) {
      await writeFile(options.out, rendered, 'utf8');
    } else {
      process.stdout.write(rendered);
    }
  } catch (error) {
    const code = error instanceof BundleError ? `${error.code}: ` : '';
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`pbundle: ${code}${message}\n`);
    process.exitCode = 1;
  }
}

await main();
