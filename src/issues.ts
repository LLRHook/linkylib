import type { IssueCode } from './rules.ts';
import type { Issue, Level } from './types.ts';

const ORDER: Record<Level, number> = { error: 0, warning: 1, info: 2 };

export const worstFirst = (issues: readonly Issue[]): Issue[] =>
  [...issues].sort((a, b) => ORDER[a.level] - ORDER[b.level]);

/** Collects the problems found while one preview is built. */
export class Issues {
  readonly list: Issue[] = [];

  add(
    level: Level,
    code: IssueCode,
    subject: string,
    message: string,
    fix: string,
    size: { measured?: string; limit?: string } = {},
  ): void {
    if (this.list.some((issue) => issue.code === code && issue.subject === subject)) return;
    this.list.push({ code, level, subject, ...size, message, fix });
  }
}
