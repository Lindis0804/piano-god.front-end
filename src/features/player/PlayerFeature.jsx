import { useEffect, useRef } from 'react';
import { initializePlayer } from './playerController.js';
import PlayerView from './PlayerView.jsx';

export default function PlayerFeature({ active }) {
  const featureRef = useRef(null);

  useEffect(() => {
    initializePlayer(featureRef.current);
  }, []);

  return (
    <div id="player-view" ref={featureRef} hidden={!active}>
      <PlayerView />
    </div>
  );
}
