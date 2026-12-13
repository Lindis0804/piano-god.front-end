import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import PlayerFeature from './features/player/PlayerFeature.jsx';
import ComposerFeature from './features/composer/ComposerFeature.jsx';
import './app.css';
import '../styles.css';

function Sidebar({ view, onNavigate }) {
  return (
    <aside className="sidebar">
      <a className="brand" href="#top" aria-label="Piano God home">
        <span className="brand-mark"><i /><i /><i /></span>
        <span>piano<span className="brand-light">god</span></span>
      </a>
      <div className="sidebar-label">STUDIO</div>
      <button className={`nav-item${view === 'player' ? ' active' : ''}`} onClick={() => onNavigate('player')}>
        <span className="nav-icon">⌘</span> Piano player
      </button>
      <button className={`nav-item${view === 'composer' ? ' active' : ''}`} onClick={() => onNavigate('composer')}>
        <span className="nav-icon">♬</span> Sheet composer
      </button>
      <div className="sidebar-bottom">
        <div className="avatar">LH</div>
        <div><strong>Local prototype</strong><small>Audio runs in your browser</small></div>
      </div>
    </aside>
  );
}

function App() {
  const [view, setView] = useState('player');

  return (
    <div className="app-shell">
      <Sidebar view={view} onNavigate={setView} />
      <main id="top" className="main-content">
        <PlayerFeature active={view === 'player'} />
        <ComposerFeature active={view === 'composer'} />
      </main>
      <div id="toast" className="toast" role="status" aria-live="polite" />
    </div>
  );
}

createRoot(document.getElementById('root')).render(<App />);
