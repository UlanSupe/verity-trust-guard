import React from 'react';
import { Composition, staticFile } from 'remotion';
import { getAudioDurationInSeconds } from '@remotion/media-utils';
import { Video, type VideoProps } from './Video';
import { FPS, LEAD, SCENES, T } from './script';

export const Root: React.FC = () => (
  <Composition
    id="Verity"
    component={Video}
    width={1920}
    height={1080}
    fps={FPS}
    durationInFrames={300}
    defaultProps={{ voFrames: SCENES.map(() => 150), sceneFrames: SCENES.map(() => 150) } as VideoProps}
    calculateMetadata={async () => {
      const voFrames = await Promise.all(
        SCENES.map(async (s) => Math.ceil((await getAudioDurationInSeconds(staticFile(`audio/${s.vo}.mp3`))) * FPS)),
      );
      const sceneFrames = voFrames.map((v, i) => LEAD + v + Math.round(SCENES[i].pad * FPS) + T);
      const total = sceneFrames.reduce((a, b) => a + b, 0) - T * (SCENES.length - 1);
      return { durationInFrames: total, props: { voFrames, sceneFrames } };
    }}
  />
);
