import React from 'react';
import {Composition} from 'remotion';
import {Film, FilmProps} from './Film';

const defaultProps: FilmProps = {
  scenes: [
    {
      plate: 'plates/pond.png',
      words: ['جملة', 'تجربة'],
      start: 0.8,
      dur: 3,
      zoom: 1.04,
      subtitleTop: 1090,
      hero: {src: 'assets/hero.png', x: 150, y: 520, s: 0.86},
    },
  ],
  lead: 0.8,
  tail: 1,
  total: 4.8,
};

export const StudioRoot: React.FC = () => (
  <Composition
    id="Film"
    component={Film}
    durationInFrames={1800}
    fps={30}
    width={1080}
    height={1920}
    defaultProps={defaultProps}
    calculateMetadata={({props}) => ({
      durationInFrames: Math.max(1, Math.round((props.total ?? 10) * 30)),
      fps: 30,
      width: 1080,
      height: 1920,
      props,
    })}
  />
);
