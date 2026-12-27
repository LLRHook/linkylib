// Compares every platform rule with the official page it came from.
// Exit 0: all wording found and read in the last 90 days. 1: something changed or is too old. 2: a page could not be read.
import { RULES } from '../src/rules.ts';

const MAX_AGE_DAYS = 90;

/** Pages that are easier to read at another address than the one people open. */
const READ_AT = {
  'https://docs.discord.com/developers/link-previews/component-embeds':
    'https://docs.discord.com/developers/link-previews/component-embeds.md',
  'https://docs.discord.com/developers/link-previews/overview':
    'https://docs.discord.com/developers/link-previews/overview.md',
  'https://developer.apple.com/documentation/technotes/tn3156-create-rich-previews-for-messages':
    'https://developer.apple.com/tutorials/data/documentation/technotes/tn3156-create-rich-previews-for-messages.json',
};

/** Wording that must still be on the page of the rule. */
const WORDING = {
  pageTags: /og:title/,
  pageImage: /og:image/,
  cardJson: /vnd\.discord\.component-embed\+json/,
  cardBytes: /3,000-byte limit/,
  cardRoot: /only top-level component/,
  cardCount: /up to 40 components/,
  cardTypes: /Compatible Components/,
  cardButton: /Any other key invalidates/,
  cardSection: /section-section-structure/,
  cardGallery: /capped at 10 across the entire embed/,
  cardMedia: /unfurled media item/,
  discordStatus: /must be a 2xx/,
  discordRedirects: /At most 5 redirects/,
  discordTime: /within 10 seconds/,
  discordType: /application\/xhtml\+xml/,
  discordSiteName: /og:site_name` \| 256 characters/,
  discordAlt: /4,096 characters/,
  discordAddress: /2,048 characters/,
  discordTitle: /70 bytes/,
  discordDescription: /350 bytes/,
  whatsappRequired: /should not be empty/,
  whatsappPosition: /first 300KB/,
  whatsappImageBytes: /under 600KB/,
  whatsappImageWidth: /300px or more/,
  whatsappImageRatio: /4:1 width\/height/,
  whatsappImageAddress: /absolute URL/,
  whatsappDescription: /80 characters/,
  imessageTitle: /site name or other branding/,
  imessageImageWidth: /at least 900 pixels/,
  imessagePageBytes: /limited to 1 MB/,
  imessageFilesBytes: /limited to 10 MB/,
  imessageMetaRefresh: /nor run JavaScript/,
  slackTags: /common OpenGraph/,
  facebookImagePixels: /200 x 200 pixels/,
  facebookImageBytes: /not exceed 8 MB/,
  facebookImageShape: /1200 x 630/,
  linkedinRequired: /tags that must exist/,
  linkedinImageBytes: /Max file size: 5 MB/,
  linkedinImagePixels: /1200 \(w\) x 627 \(h\)/,
};

async function load(source) {
  const address = READ_AT[source] ?? source;
  const response = await fetch(address, {
    signal: AbortSignal.timeout(20_000),
    headers: { 'user-agent': 'linkylib-rules-drift' },
  });
  if (!response.ok) throw new Error(`status ${response.status}`);
  const body = await response.text();
  const plain = /\.(?:md|json)$/.test(address)
    ? body
    : body.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ');
  return plain.replace(/&nbsp;|&#160;/g, ' ').replace(/\s+/g, ' ');
}

const sources = [...new Set(Object.values(RULES).map(({ source }) => source))];
const pages = new Map(
  await Promise.all(sources.map(async (source) => [source, await load(source).catch((error) => error)])),
);

const changed = [];
const unread = [];
for (const [name, rule] of Object.entries(RULES)) {
  const page = pages.get(rule.source);
  const age = Math.floor((Date.now() - Date.parse(rule.verifiedOn)) / 86_400_000);
  if (age > MAX_AGE_DAYS) changed.push(`${rule.id}: last compared ${age} days ago`);
  if (!WORDING[name]) changed.push(`${rule.id}: no wording to look for, add one to this script`);
  else if (page instanceof Error) unread.push(`${rule.id}: ${rule.source} (${page.message})`);
  else if (!WORDING[name].test(page))
    changed.push(`${rule.id}: ${WORDING[name]} is gone from ${rule.source}`);
}

for (const line of changed) console.log(`changed  ${line}`);
for (const line of unread) console.log(`unread   ${line}`);
console.log(
  `${Object.keys(RULES).length} rules, ${changed.length} to look at, ${unread.length} could not be read.`,
);
process.exitCode = changed.length > 0 ? 1 : unread.length > 0 ? 2 : 0;
