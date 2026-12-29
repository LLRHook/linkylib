import { readFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import schema from '../../preview.schema.json' with { type: 'json' };
import { preview } from '../index.ts';
import type { PreviewInput, SiteDefaults } from '../types.ts';
import { printable } from './print.ts';
import type { Output } from './run.ts';

/** The JSON Schema keywords that preview.schema.json uses. */
interface Schema {
  $ref?: string;
  type?: string | string[];
  const?: unknown;
  enum?: unknown[];
  required?: string[];
  properties?: Record<string, Schema>;
  additionalProperties?: Schema;
  items?: Schema;
  allOf?: Schema[];
  if?: Schema;
  then?: Schema;
}

const DEFINITIONS = schema.$defs as Record<string, Schema>;

const typeOf = (value: unknown): string =>
  value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value;

/** The first place where a JSON value breaks the schema. Never repeats the value or a name from it. */
function problem(value: unknown, rule: Schema, path: string): string | undefined {
  if (rule.$ref) return problem(value, DEFINITIONS[rule.$ref.replace('#/$defs/', '')] as Schema, path);
  const type = typeOf(value);
  const types = rule.type === undefined ? [type] : [rule.type].flat();
  if (!types.includes(type)) return `${path} must be of type ${types.join(' or ')}.`;
  if ('const' in rule && value !== rule.const) return `${path} must be ${rule.const}.`;
  if (rule.enum && !rule.enum.includes(value)) return `${path} must be one of: ${rule.enum.join(', ')}.`;
  if (type === 'object') {
    const fields = value as Record<string, unknown>;
    const missing = rule.required?.find((name) => !Object.hasOwn(fields, name));
    if (missing) return `${path}.${missing} is missing.`;
    for (const [name, field] of Object.entries(fields)) {
      const known = rule.properties && Object.hasOwn(rule.properties, name);
      const next = known ? rule.properties?.[name] : rule.additionalProperties;
      const found = next && problem(field, next, `${path}.${known ? name : '*'}`);
      if (found) return found;
    }
  }
  if (rule.items && Array.isArray(value)) {
    for (const [index, item] of value.entries()) {
      const found = problem(item, rule.items, `${path}[${index}]`);
      if (found) return found;
    }
  }
  if (rule.if && rule.then && !problem(value, rule.if, path)) return problem(value, rule.then, path);
  for (const part of rule.allOf ?? []) {
    const found = problem(value, part, path);
    if (found) return found;
  }
  return undefined;
}

class InvalidError extends Error {}

async function readJson(name: string, read: () => Promise<Uint8Array>, rule: Schema): Promise<unknown> {
  let bytes: Uint8Array;
  try {
    bytes = await read();
  } catch {
    throw new InvalidError(`${name} could not be read.`);
  }
  let value: unknown;
  try {
    value = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  } catch {
    // The message of the parser quotes the text, so it is not passed on.
    throw new InvalidError(`${name} is not valid JSON in UTF-8.`);
  }
  const found = problem(value, rule, name);
  if (found) throw new InvalidError(found);
  return value;
}

async function collect(stream: AsyncIterable<Uint8Array>): Promise<Uint8Array> {
  const chunks: Uint8Array[] = [];
  for await (const chunk of stream) chunks.push(chunk);
  return Buffer.concat(chunks);
}

function readOptions(args: readonly string[]): { defaults?: string; tags?: boolean } | undefined {
  try {
    return parseArgs({
      args: [...args],
      options: { defaults: { type: 'string' }, tags: { type: 'boolean' } },
    }).values;
  } catch {
    return undefined;
  }
}

/** `linkylib render`: PreviewInput JSON on standard input becomes HTML, or the tag list, on standard output. */
export async function render(args: readonly string[], io: Output): Promise<number> {
  const options = readOptions(args);
  if (!options) {
    io.err('Usage: linkylib render [--defaults <file>] [--tags] < input.json\n');
    return 2;
  }
  const { defaults: file, tags } = options;
  let input: PreviewInput;
  let site: SiteDefaults = {};
  try {
    if (file !== undefined) {
      site = (await readJson(
        'defaults',
        () => readFile(file),
        DEFINITIONS.SiteDefaults as Schema,
      )) as SiteDefaults;
    }
    input = (await readJson(
      'input',
      () => collect(io.stdin ?? process.stdin),
      schema as Schema,
    )) as PreviewInput;
  } catch (error) {
    if (!(error instanceof InvalidError)) throw error;
    io.err(`${error.message}\n`);
    return 2;
  }
  // Strict mode throws on the first error. Here all issues are printed first, then an error ends the command.
  const { strict, ...defaults } = site;
  const output = preview(input, defaults);
  for (const { level, code, subject, message, fix } of output.issues) {
    io.err(`${printable(`${level}: ${code}${subject ? ` (${subject})` : ''}: ${message} ${fix}`)}\n`);
  }
  if (!output.html || (strict && output.issues.some((issue) => issue.level === 'error'))) return 1;
  io.out(`${tags ? JSON.stringify(output.tags, null, 2) : output.html}\n`);
  return 0;
}
