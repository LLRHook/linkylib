import { afterEach, describe, expect, test, vi } from 'vitest';
import { attachShare, type ShareButton, type ShareOptions, share } from '../../src/share/index.ts';

interface Setup {
  canonical?: string;
  current?: string;
  active?: boolean;
  menu?: () => Promise<void>;
  canShare?: boolean;
  copy?: (() => Promise<void>) | null;
}

/** Replaces every browser global that the helper reads. */
function browser(setup: Setup = {}) {
  const menu = vi.fn(setup.menu ?? (async () => {}));
  const copy = vi.fn(setup.copy ?? (async () => {}));
  const querySelector = vi.fn(() => (setup.canonical === undefined ? null : { href: setup.canonical }));
  vi.stubGlobal('document', { querySelector });
  vi.stubGlobal('location', { href: setup.current ?? 'https://a.example/now?id=1&utm_source=y#z' });
  vi.stubGlobal('navigator', {
    ...(setup.active === undefined ? {} : { userActivation: { isActive: setup.active } }),
    ...(setup.menu ? { share: menu } : {}),
    ...(setup.canShare === undefined ? {} : { canShare: () => setup.canShare }),
    ...(setup.copy === null ? {} : { clipboard: { writeText: copy } }),
  });
  return { menu, copy, querySelector };
}

const done = async () => {};
const refuse = (name: string) => async () => {
  throw Object.assign(new Error(name), { name });
};

afterEach(() => vi.unstubAllGlobals());

describe('share', () => {
  test('sharing returns only status and URL, even if a platform returns extra data (CON-003)', async () => {
    browser();
    vi.stubGlobal('navigator', { share: async () => ({ target: 'example' }) });
    expect(await share({ url: 'https://example.org/' })).toEqual({
      status: 'shared',
      url: 'https://example.org/',
    });
  });

  test('importing touches no browser global', async () => {
    const touched = vi.fn();
    const trap = new Proxy({}, { get: touched, has: touched });
    for (const name of ['document', 'location', 'navigator']) vi.stubGlobal(name, trap);
    vi.resetModules();
    await import('../../src/share/index.ts');
    expect(touched).not.toHaveBeenCalled();
  });

  test('the share menu receives the canonical link', async () => {
    const { menu, copy } = browser({
      canonical: 'https://a.example/page?fbclid=1',
      menu: done,
      active: true,
    });
    expect(await share({ title: 'T', text: 'X' })).toEqual({
      status: 'shared',
      url: 'https://a.example/page',
    });
    expect(menu).toHaveBeenCalledExactlyOnceWith({ url: 'https://a.example/page', title: 'T', text: 'X' });
    expect(copy).not.toHaveBeenCalled();
  });

  test('an explicit address wins over the canonical link', async () => {
    const { menu } = browser({ canonical: 'https://a.example/page', menu: done });
    await share({ url: 'https://b.example/?id=2&ref=me&gclid=3#top', trackingParams: ['ref'] });
    expect(menu).toHaveBeenCalledExactlyOnceWith({ url: 'https://b.example/?id=2' });
  });

  test.each([undefined, ''])('canonical %j: the current address is cleaned', async (canonical) => {
    const { menu } = browser({ ...(canonical === undefined ? {} : { canonical }), menu: done });
    await share();
    expect(menu).toHaveBeenCalledExactlyOnceWith({ url: 'https://a.example/now?id=1' });
  });

  test('the share menu opens within the click, before anything is awaited', async () => {
    const { menu } = browser({ menu: done, active: true });
    const pending = share();
    expect(menu).toHaveBeenCalledOnce();
    await pending;
  });

  test.each([done, undefined])('without a user action nothing is shared or copied', async (open) => {
    const { menu, copy } = browser({ ...(open ? { menu: open } : {}), active: false });
    expect((await share()).status).toBe('failed');
    expect(menu).not.toHaveBeenCalled();
    expect(copy).not.toHaveBeenCalled();
  });

  test('without a share menu the link is copied', async () => {
    const { copy } = browser();
    expect(await share()).toEqual({ status: 'copied', url: 'https://a.example/now?id=1' });
    expect(copy).toHaveBeenCalledExactlyOnceWith('https://a.example/now?id=1');
  });

  test('a share menu that cannot take the link counts as none', async () => {
    const { menu } = browser({ menu: done, canShare: false });
    expect((await share()).status).toBe('copied');
    expect(menu).not.toHaveBeenCalled();
  });

  test.each([refuse('NotAllowedError'), null])('a refused or missing clipboard is a status', async (copy) => {
    browser({ copy });
    expect(await share()).toEqual({ status: 'failed', url: 'https://a.example/now?id=1' });
  });

  test.each([
    ['AbortError', 'cancelled'],
    ['NotAllowedError', 'failed'],
  ])('share menu ends with %s: %s, and nothing is copied', async (name, status) => {
    const { copy } = browser({ menu: refuse(name) });
    expect((await share()).status).toBe(status);
    expect(copy).not.toHaveBeenCalled();
  });

  test.each([
    '',
    '/page',
    'javascript:alert(1)',
    'data:text/html,x',
    'ftp://a.example/',
    'https://user:pass@a.example/',
    'https://a.example/\nx',
    'http://localhost:3000/',
    'http://localhost./',
    'https://app.localhost/',
    'https://intranet/',
    'https://nas.local/',
    'https://db.internal/',
    'http://127.0.0.1/',
    'http://2130706433/',
    'http://0x7f.1/',
    'http://10.0.0.1/',
    'http://100.64.0.1/',
    'http://169.254.169.254/',
    'http://172.16.0.1/',
    'http://192.168.1.1/',
    'http://[::1]/',
    'http://[fd00::1]/',
    'http://[fe80::1]/',
    'http://[::ffff:127.0.0.1]/',
  ])('unsafe address %j fails and is not replaced by the page', async (url) => {
    const { menu, copy } = browser({ canonical: 'https://a.example/page', menu: done });
    expect(await share({ url })).toEqual({ status: 'failed', url: '' });
    expect(menu).not.toHaveBeenCalled();
    expect(copy).not.toHaveBeenCalled();
  });

  test.each([
    'https://10.example/',
    'https://local.example/',
    'https://8.8.8.8/',
    'https://172.32.0.1/',
    'https://100.128.0.1/',
    'https://[2606:4700::1111]/',
    'https://b\u00fccher.example/',
  ])('public address %s is accepted', async (url) => {
    browser();
    expect(await share({ url })).toEqual({ status: 'copied', url: new URL(url).href });
  });

  test('an unsafe canonical link or current address fails', async () => {
    browser({ canonical: 'http://localhost/page' });
    expect((await share()).status).toBe('failed');
    browser({ current: 'file:///C:/page.html' });
    expect((await share()).status).toBe('failed');
  });

  test('never rejects, not even without a browser or with wrong options', async () => {
    vi.stubGlobal('document', undefined);
    expect(await share()).toEqual({ status: 'failed', url: '' });
    expect(await share(null as unknown as ShareOptions)).toEqual({ status: 'failed', url: '' });
  });
});

describe('attachShare', () => {
  function fakeButton() {
    const listeners = new Set<() => void>();
    const attributes: Record<string, string> = {};
    const status = {
      textContent: '' as string | null,
      isConnected: false,
      setAttribute: (name: string, value: string) => {
        attributes[name] = value;
      },
      remove: vi.fn(() => {
        status.isConnected = false;
      }),
    };
    const after = vi.fn(() => {
      status.isConnected = true;
    });
    const button: ShareButton = {
      ownerDocument: { createElement: () => status },
      after,
      addEventListener: (_type, listener) => listeners.add(listener),
      removeEventListener: (_type, listener) => listeners.delete(listener),
    };
    const click = () => {
      for (const listener of listeners) listener();
    };
    return { button, status, attributes, after, listeners, click };
  }
  const settle = () => new Promise((resolve) => setImmediate(resolve));

  test('the status element is on the page before a click, and attaching shares nothing', () => {
    const { menu, copy, querySelector } = browser({ menu: done });
    const { button, status, attributes, after } = fakeButton();
    attachShare(button);
    expect(after).toHaveBeenCalledExactlyOnceWith(status);
    expect(attributes).toEqual({ role: 'status', 'data-linkylib-status': '' });
    expect(status.textContent).toBe('');
    for (const call of [menu, copy, querySelector]) expect(call).not.toHaveBeenCalled();
  });

  test.each([
    ['Link copied', {}],
    ['Kopiert', { copiedMessage: 'Kopiert' }],
  ])('a copy is announced: %s', async (message, options) => {
    browser();
    const { button, status, click } = fakeButton();
    attachShare(button, options);
    click();
    await settle();
    expect(status.textContent).toBe(message);
  });

  test.each([
    ['Could not share the link', {}],
    ['Fehler', { failedMessage: 'Fehler' }],
  ])('a failure is announced: %s', async (message, options) => {
    browser({ copy: refuse('NotAllowedError') });
    const { button, status, click } = fakeButton();
    attachShare(button, options);
    click();
    await settle();
    expect(status.textContent).toBe(message);
  });

  test.each([done, refuse('AbortError')])('a shared or closed menu clears the message', async (menu) => {
    browser({ menu });
    const { button, status, click } = fakeButton();
    attachShare(button);
    status.textContent = 'Link copied';
    click();
    await settle();
    expect(status.textContent).toBe('');
  });

  test('clicks during an open share menu are ignored, later ones work', async () => {
    let close = () => {};
    const { menu } = browser({
      menu: () =>
        new Promise((resolve) => {
          close = resolve;
        }),
    });
    const { button, click } = fakeButton();
    attachShare(button);
    click();
    click();
    expect(menu).toHaveBeenCalledOnce();
    close();
    await settle();
    click();
    expect(menu).toHaveBeenCalledTimes(2);
  });

  test('a removed status element is put back on the next click', async () => {
    browser();
    const { button, status, after, click } = fakeButton();
    attachShare(button);
    status.isConnected = false;
    click();
    await settle();
    expect(after).toHaveBeenCalledTimes(2);
  });

  test('disconnecting removes the listener and the status, also while copying', async () => {
    let finish = () => {};
    const { copy } = browser({
      copy: () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    });
    const { button, status, listeners, click } = fakeButton();
    const disconnect = attachShare(button);
    click();
    disconnect();
    disconnect();
    finish();
    await settle();
    click();
    expect(copy).toHaveBeenCalledOnce();
    expect(listeners.size).toBe(0);
    expect(status.isConnected).toBe(false);
    expect(status.textContent).toBe('');
  });
});
