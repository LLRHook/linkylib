import { describe, expect, test } from 'vitest';
import { cleanAddress, parseAddress } from '../../src/address.ts';
import { toHtml } from '../../src/head.ts';
import { cleanText, cut, escapeMarkdown, line, stripMarkdown } from '../../src/text.ts';

describe('text', () => {
  test('control characters and broken characters are removed', () => {
    expect(cleanText('a\u0000b\u0007\tc\r\nd\n\n\n\ne \ud800')).toBe('a b c\nd\n\ne �');
    expect(line('a\n\nb')).toBe('a b');
    expect(cleanText({})).toBe('');
    expect(cleanText(12.5)).toBe('12.5');
  });

  test('cuts between whole characters', () => {
    expect(cut('abcdef', 6)).toBe('abcdef');
    expect(cut('abcdef', 5)).toBe('abcd…');
    const family = '👨‍👩‍👧‍👦';
    expect(cut(`ab${family}cd`, 8)).toBe('ab…');
    expect(cut('e\u0301e\u0301e\u0301', 4)).toBe('e\u0301…');
  });

  test('Discord formatting is escaped, addresses keep working', () => {
    expect(escapeMarkdown('**x** <@1> [a](b)')).toBe('\\*\\*x\\*\\* \\<@1\\> \\[a\\](b)');
    expect(escapeMarkdown('# big\n- item\n1. one\n-# small')).toBe('\\# big\n\\- item\n1\\. one\n\\-# small');
    expect(escapeMarkdown('see https://a.example/b_c_d ok_1')).toBe('see https://a.example/b_c_d ok\\_1');
  });

  test('formatting is removed for plain-text apps', () => {
    expect(stripMarkdown('# Big\n**bold** and [link](https://a.example) ~~no~~')).toBe(
      'Big\nbold and link no',
    );
    expect(stripMarkdown('snake_case * star')).toBe('snake_case * star');
  });
});

describe('address', () => {
  const clean = (address: string, extra?: string[]) => cleanAddress(parseAddress(address) as URL, extra);

  test('fragment and tracking parameters are removed, the rest stays as written', () => {
    expect(clean('https://a.example/x?id=1&utm_source=y#z')).toBe('https://a.example/x?id=1');
    expect(clean('https://a.example/x?q=a%20b+c&UTM_Medium=1&fbclid=2')).toBe(
      'https://a.example/x?q=a%20b+c',
    );
    expect(clean('https://a.example/x?utm_source=y')).toBe('https://a.example/x');
    expect(clean('https://a.example/x?ref=1&r=2&%E0%A4%A=3', ['ref'])).toBe(
      'https://a.example/x?r=2&%E0%A4%A=3',
    );
  });

  test.each([
    'javascript:alert(1)',
    'data:text/html,x',
    '/relative',
    'ftp://a.example',
    'https://user:pw@a.example/',
    'https://a.example/\njavascript:x',
    'https://',
    undefined,
    42,
  ])('%s is refused', (address) => {
    expect(parseAddress(address)).toBeUndefined();
  });
});

describe('toHtml', () => {
  test('values cannot leave their attribute or script', () => {
    const html = toHtml([
      { tag: 'meta', attributes: { property: 'og:title', content: '"><img src=x onerror=alert(1)> & \'' } },
      {
        tag: 'script',
        attributes: { type: 'application/json' },
        content: JSON.stringify({ a: '</script><!-- & \u2028' }),
      },
    ]);
    expect(html).toBe(
      '<meta property="og:title" content="&quot;&gt;&lt;img src=x onerror=alert(1)&gt; &amp; &#39;">\n' +
        '<script type="application/json">{"a":"\\u003c/script\\u003e\\u003c!-- \\u0026 \\u2028"}</script>',
    );
  });

  test('other elements, runnable scripts and odd attribute names are not written', () => {
    expect(
      toHtml([
        { tag: 'iframe' as 'meta', attributes: {} },
        { tag: 'script', attributes: {}, content: 'alert(1)' },
        { tag: 'meta', attributes: { 'a b="c': 'x', name: 'ok' } },
      ]),
    ).toBe('<meta name="ok">');
  });
});
