import React from 'react';
import { Composition, registerRoot } from 'remotion';
import { Stall } from './Stall.jsx';
import { SURE } from './akis.js';

registerRoot(() => <Composition id="stall" component={Stall} durationInFrames={SURE} fps={30} width={1280} height={720} />);
