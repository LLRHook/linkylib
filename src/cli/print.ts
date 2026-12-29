import type { CheckReport, PlatformResult } from '../check/types.ts';
import type { Issue, Platform } from '../types.ts';

const NAMES: Record<Platform, string> = {
  discord: 'Discord',
  whatsapp: 'WhatsApp',
  imessage: 'iMessage',
  slack: 'Slack',
  facebook: 'Facebook',
  linkedin: 'LinkedIn',
  x: 'X',
  telegram: 'Telegram',
  signal: 'Signal',
  teams: 'Teams',
};

/** Text from a page must not be able to control the terminal. */
export const printable = (text: string): string =>
  // biome-ignore lint/suspicious/noControlCharactersInRegex: removing control characters is the point
  text.replace(/[\u0000-\u001f\u007f-\u009f\u200e\u200f\u202a-\u202e\u2066-\u2069]+/g, ' ');

const short = (text: string, max = 200): string => {
  const clean = printable(text);
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
};

const count = (amount: number, word: string): string => `${amount} ${word}${amount === 1 ? '' : 's'}`;

function finding(issue: Issue): string[] {
  const size = [issue.measured, issue.limit && `limit ${issue.limit}`].filter(Boolean).join(', ');
  return [
    `  ${issue.level}: ${short(issue.message)}`,
    ...(issue.subject ? [`    Where: ${short(issue.subject)}`] : []),
    ...(size ? [`    Found: ${short(size)}`] : []),
    `    Fix:   ${short(issue.fix)}`,
    `    Rule:  ${issue.code}, ${issue.source ?? ''}`,
  ];
}

function state(result: PlatformResult, findings: Issue[]): string {
  if (result.state === 'notChecked') return `not checked (${short(result.reason ?? 'unknown reason')})`;
  if (result.state === 'ok') return 'ok';
  const errors = findings.filter((issue) => issue.level === 'error').length;
  const warnings = findings.filter((issue) => issue.level === 'warning').length;
  return [errors && count(errors, 'error'), warnings && count(warnings, 'warning')]
    .filter(Boolean)
    .join(', ');
}

/** The report as plain text. */
export function printReport(report: CheckReport): string {
  const { findings, seen } = report;
  const everywhere = findings.filter((issue) => !issue.platform);
  const lines = [`linkylib check ${short(report.url)}`];
  if (report.finalUrl !== report.url) lines.push(`Reached ${short(report.finalUrl)}`);
  lines.push('');
  if (seen.title) lines.push(`Title:       ${short(seen.title)}`);
  if (seen.description) lines.push(`Description: ${short(seen.description)}`);
  if (seen.title || seen.description) lines.push('');
  if (everywhere.length) lines.push('All apps', ...everywhere.flatMap(finding), '');
  for (const [platform, result] of Object.entries(report.platforms) as [Platform, PlatformResult][]) {
    const own = findings.filter((issue) => issue.platform === platform);
    lines.push(
      `${NAMES[platform].padEnd(12)}${state(result, [...everywhere, ...own])}`,
      ...own.flatMap(finding),
    );
  }
  const errors = findings.filter((issue) => issue.level === 'error').length;
  const warnings = findings.filter((issue) => issue.level === 'warning').length;
  lines.push(
    '',
    `${count(errors, 'error')}, ${count(warnings, 'warning')}. Based on published rules, not on a real post.`,
  );
  return `${lines.join('\n')}\n`;
}
