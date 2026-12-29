import { imageSize } from 'image-size';
import type { PictureFacts } from './types.ts';

/** Brand or format aliases mapped to a canonical short type name. */
const ALIASES: Readonly<Record<string, string>> = {
  jpeg: 'jpg',
  avis: 'avif',
  mif1: 'heif',
  msf1: 'heif',
  heix: 'heic',
  hevc: 'heic',
  hevx: 'heic',
};

/** File types that every checked app documents or that Discord accepts. */
const READABLE = new Set(['png', 'jpg', 'gif', 'webp', 'avif', 'svg', 'bmp', 'tiff', 'heic', 'heif', 'ico']);

/** MIME essence without parameters, in lower case. */
export const mediaType = (contentType: string): string =>
  contentType.split(';')[0]?.trim().toLowerCase() ?? '';

/** True when an HTTP Content-Type explicitly names a non-image document. */
export function isNonImageContentType(contentType: string): boolean {
  const type = mediaType(contentType);
  return (
    type !== '' &&
    !type.startsWith('image/') &&
    type !== 'application/octet-stream' &&
    type !== 'binary/octet-stream'
  );
}

/** Type and pixel size, read from the file itself. */
export function measure(data: Uint8Array): Pick<PictureFacts, 'type' | 'width' | 'height' | 'problem'> {
  try {
    const { type: rawType, width, height } = imageSize(data);
    const type = rawType ? (ALIASES[rawType.toLowerCase()] ?? rawType.toLowerCase()) : undefined;
    if (type && !READABLE.has(type)) return { type, problem: `unsupported picture type: ${type}` };
    if (type && width > 0 && height > 0) return { type, width, height };
    return { ...(type ? { type } : {}), problem: 'its size could not be read' };
  } catch {
    return { problem: 'it is not a picture file that can be read' };
  }
}
