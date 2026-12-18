import { bundle } from '@remotion/bundler';
import { renderStill, selectComposition } from '@remotion/renderer';
import path from 'node:path';
const frames = process.argv.slice(2).map(Number);
const serveUrl = await bundle({ entryPoint: path.resolve('src/index.ts') });
const composition = await selectComposition({ serveUrl, id: 'Verity' });
console.log('duration', composition.durationInFrames, JSON.stringify(composition.props.sceneFrames));
for (const frame of frames) {
  await renderStill({ composition, serveUrl, frame, output: `out/still-${frame}.jpg`, imageFormat: 'jpeg', scale: 0.5 });
  console.log('ok', frame);
}
