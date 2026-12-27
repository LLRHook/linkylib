import { VERSION } from '../version.ts';

export interface Output {
  out(text: string): void;
  err(text: string): void;
}

const HELP = `linkylib ${VERSION}

Usage:
  linkylib --version
  linkylib --help
`;

/** Runs one command and returns its exit code. */
export async function run(args: readonly string[], io: Output): Promise<number> {
  const [command] = args;
  if (command === '--version' || command === '-v') {
    io.out(`${VERSION}\n`);
    return 0;
  }
  if (command === '--help' || command === '-h') {
    io.out(HELP);
    return 0;
  }
  io.err(HELP);
  return 2;
}
