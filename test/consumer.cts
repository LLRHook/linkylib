// Exercise cold require() from a strict, compiled NodeNext CommonJS consumer.
import lib = require('linkylib');
import checker = require('linkylib/check');
import sharing = require('linkylib/share');

const page: lib.GenericInput = {
  kind: 'generic',
  title: 'View receipt',
  url: 'https://receipt.example/',
  link: false,
};
const { html } = lib.createLinky({ canonical: false }).preview(page);
const report: checker.CheckReport = checker.checkHtml(html, { url: page.url });
if (!report.seen.card || report.version !== lib.VERSION || typeof sharing.share !== 'function') {
  throw new Error('CommonJS entry points disagree');
}
// @ts-expect-error CommonJS consumers must see the required title.
const missingTitle: lib.GenericInput = { kind: 'generic', url: page.url };
void missingTitle;
