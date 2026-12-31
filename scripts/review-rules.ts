import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const title = 'Review link preview platform rules';
const pageSize = 100;

export function reviewRules(runUrl: string, gh: (args: string[]) => string) {
  // Read the issue list directly. The search index can lag behind a previous
  // run, and its first page need not contain the exact title.
  for (let page = 1; ; page++) {
    const path = `repos/{owner}/{repo}/issues?state=open&per_page=${pageSize}&page=${page}`;
    const issues: unknown = JSON.parse(gh(['api', path]));
    if (!Array.isArray(issues) || issues.some((issue) => typeof issue?.title !== 'string')) {
      throw new Error('Could not verify the open issue list');
    }
    if (issues.some((issue) => !issue.pull_request && issue.title === title)) {
      return 'An open review issue already exists.';
    }
    if (issues.length < pageSize) break;
  }

  const body = `Review the [weekly check](${runUrl}). Compare flagged rules with the linked sources and confirm dates before closing.`;
  return gh(['issue', 'create', '--title', title, '--body', body]);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { GITHUB_EVENT_NAME, RUN_URL } = process.env;
  if (GITHUB_EVENT_NAME !== 'schedule' || !RUN_URL) throw new Error('Expected a scheduled rule review');
  console.log(
    reviewRules(RUN_URL, (args) => execFileSync('gh', args, { encoding: 'utf8', maxBuffer: 16_777_216 })),
  );
}
