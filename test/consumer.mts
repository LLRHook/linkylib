import {
  createLinky,
  type GenericInput,
  type MatchInput,
  type PreviewInput,
  preview,
  VERSION,
} from 'linkylib';
import { type CheckReport, checkHtml } from 'linkylib/check';
import schema from 'linkylib/schema' with { type: 'json' };
import { attachShare } from 'linkylib/share';

const match: MatchInput = { kind: 'match', url: 'https://a.example/', participants: [{ name: 'A' }] };
const page: GenericInput = { kind: 'generic', url: match.url, title: 'Page', link: false };
const inputs: PreviewInput[] = [match, page];
for (const input of inputs) {
  const output = createLinky().preview(input);
  const report: CheckReport = checkHtml(output.html, { url: input.url });
  if (!report.seen.card || report.version !== VERSION || !schema.properties.kind.enum.includes(input.kind)) {
    throw new Error('Packed entry points disagree');
  }
}
if (preview(page).html.includes('og:url')) throw new Error('Generated a link despite link: false');
export function checkTypes(button: HTMLButtonElement) {
  attachShare(button);
  // @ts-expect-error Generic pages require a title.
  preview({ kind: 'generic', url: page.url });
  // @ts-expect-error A match requires participants.
  preview({ kind: 'match', url: page.url });
}
