import { cleanAddress, parseAddress } from '../address.ts';

export interface ShareOptions {
  /** Public page address. Default: the canonical link, then the current address. */
  url?: string | undefined;
  title?: string | undefined;
  text?: string | undefined;
  /** Tracking parameters to remove besides the built-in list; `*` at the end matches any ending. */
  trackingParams?: readonly string[] | undefined;
}

export interface ShareResult {
  status: 'shared' | 'copied' | 'cancelled' | 'failed';
  /** The clean link, or an empty string when there was no safe link. */
  url: string;
}

export interface AttachShareOptions extends ShareOptions {
  /** Status text after a copy. Default: "Link copied". */
  copiedMessage?: string | undefined;
  /** Status text after a failure. Default: "Could not share the link". */
  failedMessage?: string | undefined;
}

interface StatusElement {
  textContent: string | null;
  readonly isConnected: boolean;
  setAttribute(name: string, value: string): void;
  remove(): void;
}

/** The parts of an `HTMLElement` that `attachShare` uses, so that no DOM types are needed. */
export interface ShareButton<T extends StatusElement = StatusElement> {
  readonly ownerDocument: { createElement(tag: 'span'): T };
  after(node: NoInfer<T>): void;
  addEventListener(type: 'click', listener: () => void): void;
  removeEventListener(type: 'click', listener: () => void): void;
}

interface ShareData {
  url: string;
  title?: string;
  text?: string;
}

interface Browser {
  document: { querySelector(selector: string): { href?: unknown } | null };
  location: { href: string };
  navigator: {
    userActivation?: { isActive: boolean };
    share?(data: ShareData): Promise<void>;
    canShare?(data: ShareData): boolean;
    clipboard: { writeText(text: string): Promise<void> };
  };
}

const LOCAL_NAME = /(^|\.)(localhost|local|internal|lan|test|invalid|home\.arpa)$/;
const LOCAL_IPV4 =
  /^(0|10|127|169\.254|172\.(1[6-9]|2\d|3[01])|192\.168|192\.0\.0|198\.1[89]|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])|22[4-9]|2[3-5]\d)\./;

/** Judged by name only: nothing is looked up. `URL` has already normalized the host. */
function isPublic({ hostname }: URL): boolean {
  const host = hostname.replace(/\.$/, '');
  if (host.startsWith('[')) return /^\[[23][\da-f]{3}:/.test(host) && !/^\[(2001:db8|2002):/.test(host);
  if (/^[\d.]+$/.test(host)) return !LOCAL_IPV4.test(host);
  return host.includes('.') && !LOCAL_NAME.test(host);
}

/**
 * Opens the share menu with the clean link, or copies the link when there is no share menu.
 * Call it from a click or key press. Never rejects.
 */
export async function share(options: ShareOptions = {}): Promise<ShareResult> {
  let url = '';
  try {
    const { document, location, navigator } = globalThis as unknown as Browser;
    // An unsafe address fails here: sharing a different page instead would hide the mistake.
    const address = parseAddress(
      options.url ?? (document.querySelector('link[rel~="canonical" i]')?.href || location.href),
    );
    if (!address || !isPublic(address)) return { status: 'failed', url };
    url = cleanAddress(address, options.trackingParams);

    // Nothing may be awaited before this point: the browser ties the click to the running task.
    if (navigator.userActivation?.isActive === false) return { status: 'failed', url };
    const data: ShareData = { url };
    if (options.title) data.title = options.title;
    if (options.text) data.text = options.text;
    if (!navigator.share || navigator.canShare?.(data) === false) {
      await navigator.clipboard.writeText(url);
      return { status: 'copied', url };
    }
    try {
      await navigator.share(data);
      return { status: 'shared', url };
    } catch (error) {
      const closed = (error as { name?: unknown } | undefined)?.name === 'AbortError';
      return { status: closed ? 'cancelled' : 'failed', url };
    }
  } catch {
    return { status: 'failed', url };
  }
}

/**
 * Shares on each click of the button and announces a copy or a failure in a status element after it.
 * Style that element with `[data-linkylib-status]`. The result disconnects the button.
 */
export function attachShare<T extends StatusElement>(
  button: ShareButton<T>,
  options: AttachShareOptions = {},
): () => void {
  const status = button.ownerDocument.createElement('span');
  status.setAttribute('role', 'status');
  status.setAttribute('data-linkylib-status', '');
  // Screen readers only announce changes to an element that is already on the page.
  const place = () => {
    if (!status.isConnected) button.after(status);
  };
  let busy = false;
  let connected = true;

  const onClick = async (): Promise<void> => {
    if (busy) return;
    busy = true;
    place();
    status.textContent = '';
    const result = await share(options);
    busy = false;
    if (!connected) return;
    if (result.status === 'copied') status.textContent = options.copiedMessage ?? 'Link copied';
    if (result.status === 'failed') status.textContent = options.failedMessage ?? 'Could not share the link';
  };

  place();
  button.addEventListener('click', onClick);
  return () => {
    connected = false;
    button.removeEventListener('click', onClick);
    status.remove();
  };
}
