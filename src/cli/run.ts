import { createReadStream } from 'node:fs';
import { parseArgs } from 'node:util';
import { parseAddress } from '../address.ts';
import { evaluate } from '../check/evaluate.ts';
import { type CheckReport, checkHtml } from '../check/index.ts';
import { VERSION } from '../version.ts';
import { loadPage, UnreachableError } from './fetch.ts';
import { printable, printReport } from './print.ts';
import { render } from './render.ts';

export interface Output {
  stdin?: AsyncIterable<Uint8Array>;
  out(text: string): void;
  err(text: string): void;
}

const HELP = `linkylib ${VERSION}

Usage:
  linkylib check <url> [--strict] [--json]
  linkylib check <file | -> --url <address> [--strict] [--json]   Offline
  linkylib render [--defaults <file>] [--tags] < input.json
  linkylib --version
  linkylib --help

Exit codes of check:
  0  no errors
  1  at least one error (with --strict also warnings)
  2  the check could not run
`;

async function localHtml(stream: AsyncIterable<Uint8Array>): Promise<string> {
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of stream) {
    size += chunk.byteLength;
    if (size > 5_000_000) throw new RangeError('HTML exceeds 5 MB.');
    chunks.push(chunk);
  }
  return new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks));
}

function checkOptions(args: readonly string[]) {
  try {
    const { positionals, values } = parseArgs({
      args: [...args],
      allowPositionals: true,
      options: {
        url: { type: 'string', multiple: true },
        strict: { type: 'boolean' },
        json: { type: 'boolean' },
      },
    });
    const [target] = positionals;
    if (positionals.length !== 1 || !target || (values.url && values.url.length !== 1)) return;
    const offline = values.url !== undefined;
    if (offline && /^(?:[a-z][a-z0-9+.-]*:\/\/|[\\/]{2})/i.test(target)) return;
    const url = parseAddress(offline ? values.url?.[0] : target);
    if (url) return { target, offline, url, strict: values.strict, json: values.json };
  } catch {
    // Invalid option. Do not echo untrusted arguments.
  }
}

async function check(args: readonly string[], io: Output): Promise<number> {
  const options = checkOptions(args);
  if (!options) {
    io.err(HELP);
    return 2;
  }
  const { target, url, strict, json, offline } = options;
  let report: CheckReport;
  if (offline) {
    let html: string;
    try {
      html = await localHtml(target === '-' ? (io.stdin ?? process.stdin) : createReadStream(target));
    } catch {
      io.err('Could not read HTML. Supply a UTF-8 file or standard input of at most 5 MB.\n');
      return 2;
    }
    report = checkHtml(html, { url: url.href });
  } else {
    try {
      report = evaluate(await loadPage(url.href), new Date());
    } catch (error) {
      if (!(error instanceof UnreachableError)) throw error;
      io.err(`Could not reach ${url.host}: ${printable(error.message)}\n`);
      return 2;
    }
  }
  io.out(json ? `${JSON.stringify(report)}\n` : printReport(report));
  return report.findings.some(({ level }) => level === 'error' || (strict && level === 'warning')) ? 1 : 0;
}

/** Runs one command and returns its exit code. */
export async function run(args: readonly string[], io: Output): Promise<number> {
  const [command, ...rest] = args;
  if (command === '--version' || command === '-v') {
    io.out(`${VERSION}\n`);
    return 0;
  }
  if (command === '--help' || command === '-h') {
    io.out(HELP);
    return 0;
  }
  if (command === 'check') return check(rest, io);
  if (command === 'render') return render(rest, io);
  io.err(HELP);
  return 2;
}
