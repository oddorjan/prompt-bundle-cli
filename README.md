# prompt-bundle-cli

Prompt templates drift when partials are copied by hand. This CLI resolves `{{> name.md}}` includes under a partials directory and writes one bundled file per template. The examples use webhook payload prompts because they grow quickly.

## Behavior

- Includes use `{{> partial.md}}` and resolve from `--partials`.
- Partials can include other partials, up to 12 levels deep.
- Every include is read from the partials root; `..`, absolute paths, and backslashes are rejected.
- Missing partials and include cycles fail with a non-zero exit code.
- `--jsonl` emits one JSON object per template, one object per line.
- `--out` writes the rendered stream to a file.

## Usage

```sh
node --experimental-strip-types src/cli.ts main.md --partials partials/
```

A template can look like this:

```md
# Webhook review

{{> webhook-payload.md}}
```

Emit JSONL for a downstream prompt queue:

```sh
node --experimental-strip-types src/cli.ts main.md hooks.md --partials partials/ --jsonl
```

Each JSONL line has `path` and `content` fields, and the stream can be piped into a queue worker without reshaping.

## Caveats

- The resolver is synchronous per include; it is built for small prompt trees.
- Include syntax is intentionally simple and does not evaluate expressions.
- Output is UTF-8 text; binary partials are out of scope.

## Tests

```sh
npm test
```

Source: https://github.com/oddorjan/prompt-bundle-cli
