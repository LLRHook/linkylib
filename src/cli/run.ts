import { parseAddress } from '../address.ts';
import { evaluate } from '../check/evaluate.ts';
import { VERSION } from '../version.ts';
import { loadPage, UnreachableError } from './fetch.ts';
import { printable, printReport } from './print.ts';

export interface Output {
  out(text: string): void;
  err(text: string): void;
}

const HELP = `linkylib ${VERSION}

Usage:
  linkylib check <url> [--strict]   Test a page against the rules of each chat app
  linkylib --version
  linkylib --help

Exit codes of check:
  0  no errors
  1  at least one error (with --strict also warnings)
  2  the check could not run
`;

async function check(args: readonly string[], io: Output): Promise<number> {
  const addresses = args.filter((arg) => !arg.startsWith('-'));
  const wrong = args.filter((arg) => arg.startsWith('-') && arg !== '--strict');
  if (addresses.length !== 1 || wrong.length) {
    io.err(wrong.length ? `Unknown option: ${printable(wrong.join(', '))}\n\n${HELP}` : HELP);
    return 2;
  }
  const url = parseAddress(addresses[0]);
  if (!url) {
    io.err('Give a full address that starts with http:// or https://, without a user name or password.\n');
    return 2;
  }
  try {
    const report = evaluate(await loadPage(url.href), new Date());
    io.out(printReport(report));
    const fails = args.includes('--strict') ? ['error', 'warning'] : ['error'];
    return report.findings.some((finding) => fails.includes(finding.level)) ? 1 : 0;
  } catch (error) {
    if (!(error instanceof UnreachableError)) throw error;
    io.err(`Could not reach ${url.host}: ${printable(error.message)}\n`);
    return 2;
  }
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
  io.err(HELP);
  return 2;
}
