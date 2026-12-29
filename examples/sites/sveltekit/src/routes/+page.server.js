import { preview } from 'linkylib';
import { article } from '../../../page.mjs';

export const prerender = true;

export function load({ url }) {
  const page = article(url.origin);
  return { page, html: preview(page).html };
}
