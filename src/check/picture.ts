import { imageSize } from 'image-size';
import type { PictureFacts } from './types.ts';

/** File types that every checked app documents or that Discord accepts. */
const READABLE = new Set(['png', 'jpg', 'gif', 'webp', 'avif', 'svg', 'bmp', 'tiff', 'heic', 'ico']);

/** Type and pixel size, read from the file itself. */
export function measure(data: Uint8Array): Pick<PictureFacts, 'type' | 'width' | 'height' | 'problem'> {
  try {
    const { type, width, height } = imageSize(data);
    if (type && READABLE.has(type) && width > 0 && height > 0) return { type, width, height };
    return { ...(type ? { type } : {}), problem: 'its size could not be read' };
  } catch {
    return { problem: 'it is not a picture file that can be read' };
  }
}
