import { useEffect, useRef } from 'react';
import { initializeComposer } from './composerController.js';
import ComposerView from './ComposerView.jsx';

export default function ComposerFeature({ active }) {
  const featureRef = useRef(null);

  useEffect(() => {
    initializeComposer(featureRef.current);
  }, []);

  return (
    <div id="composer-view" ref={featureRef} hidden={!active}>
      <ComposerView />
    </div>
  );
}
