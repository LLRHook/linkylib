import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

/** Bundles an ESM Cloudflare Worker entrypoint in memory for local workerd execution. */
export async function bundleWorker(entryUrl) {
  const result = await esbuild.build({
    entryPoints: [fileURLToPath(entryUrl)],
    bundle: true,
    format: 'esm',
    platform: 'neutral',
    mainFields: ['module', 'main'],
    conditions: ['workerd', 'worker', 'import', 'default'],
    loader: { '.jpg': 'binary' },
    write: false,
  });

  const [output] = result.outputFiles;
  if (!output) throw new Error('esbuild produced no bundle output.');
  return output.text;
}
