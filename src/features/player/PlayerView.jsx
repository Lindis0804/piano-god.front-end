import { pianoVoices } from './pianoVoices.js';
import SoundControls, { PercentControl } from './SoundControls.jsx';

export default function PlayerView() {
  return (
    <>
      <header className="topbar">
                <div className="breadcrumb">Studio <span>/</span> Piano player</div>
                <div className="topbar-right"><span className="secure-dot"></span> LOCAL SESSION</div>
              </header>
      
              <section className="page-heading">
                <div>
                  <div className="eyebrow">PLAY · PRACTICE · LISTEN</div>
                  <h1>Piano player</h1>
                  <p>Chơi trực tiếp từ đàn MIDI hoặc nghe một file MIDI với sampler SFZ.</p>
                </div>
                <div className="engine-pill"><span className="engine-dot"></span><span id="engine-state">Engine chưa khởi tạo</span></div>
              </section>
      
              <section className="workspace">
                <div className="left-column">
                  <article className="card performance-card">
                    <div className="card-heading">
                      <div><div className="eyebrow">LIVE INPUT</div><h2>Chơi piano</h2></div>
                      <button id="start-audio" className="button button-primary"><span>▶</span> Bật audio</button>
                    </div>
                    <div className="input-status">
                      <span className="status-icon">⌁</span>
                      <div><strong id="midi-state">Chưa kết nối đàn</strong><small id="midi-detail">Cắm đàn qua USB-MIDI, sau đó bật audio và cấp quyền trong trình duyệt.</small></div>
                      <button id="connect-midi" className="button button-secondary">Kết nối MIDI</button>
                    </div>
                    <div className="keyboard-wrap">
                      <div className="keyboard-label"><span>VIRTUAL KEYBOARD</span><span>Nhấn phím đàn hoặc dùng hàng phím <kbd>A</kbd>–<kbd>J</kbd></span></div>
                      <div id="keyboard" className="keyboard" aria-label="Piano keyboard"></div>
                    </div>
                    <SoundControls />
                  </article>
      
                  <article className="card midi-card">
                    <div className="card-heading">
                      <div><div className="eyebrow">MIDI FILE</div><h2>Phát bản nhạc</h2></div>
                      <label className="button button-secondary upload-button" htmlFor="midi-file">＋ Tải file MIDI</label>
                      <input id="midi-file" className="visually-hidden" type="file" accept=".mid,.midi,audio/midi" />
                    </div>
                    <div id="midi-drop" className="dropzone">
                      <div className="file-icon">♫</div>
                      <div><strong id="file-name">Thả file .mid vào đây</strong><small id="file-meta">hoặc chọn file từ máy tính để xem thông tin và phát</small></div>
                    </div>
                    <div id="midi-summary" className="midi-summary" hidden={true}></div>
                    <div className="transport">
                      <button id="play-midi" className="button button-primary" disabled={true}>▶ Phát MIDI</button>
                      <button id="stop-midi" className="button button-secondary" disabled={true}>■ Dừng</button>
                      <PercentControl className="tempo-control" id="tempo" label="Tempo" min={50} max={150} initial={100} />
                    </div>
                    <div className="timeline"><div className="timeline-fill" id="timeline-fill"></div></div>
                  </article>
                </div>
      
                <div className="right-column">
                  <article className="card sound-card">
                    <div className="card-heading compact"><div><div className="eyebrow">SOUND ENGINE</div><h2>Tiếng đàn</h2></div><span className="tag">sfizz · WebAssembly</span></div>
                    <div className="instrument-visual">
                      <div className="sound-wave" aria-hidden="true">{Array.from({ length: 15 }, (_, i) => <span key={i} />)}</div>
                      <div className="instrument-name">
                        <strong id="instrument-name">{pianoVoices.natural.name}</strong>
                        <span id="instrument-status" role="status">{pianoVoices.natural.detail}</span>
                      </div>
                    </div>
                    <label className="field-label" htmlFor="salamander-voice">Bộ tiếng piano</label>
                    <select id="salamander-voice" className="text-field" aria-describedby="instrument-description">
                      {Object.entries(pianoVoices).map(([id, voice]) =>
                        <option key={id} value={id}>{voice.name}</option>
                      )}
                      <option value="custom" hidden>SFZ tùy chỉnh</option>
                    </select>
                    <div className="notice"><span>ⓘ</span><p id="instrument-description">{pianoVoices.natural.description}</p></div>
                    <label className="field-label" htmlFor="sfz-file">Tải file cấu hình .sfz</label>
                    <div className="sfz-upload"><input id="sfz-file" type="file" accept=".sfz,text/plain" /><span>Chỉ hỗ trợ generator hoặc sample nhúng trong prototype này.</span></div>
                    <div className="engine-metrics"><div><span>SFZ regions</span><strong id="region-count">—</strong></div><div><span>Voices đang phát</span><strong id="voice-count">0</strong></div></div>
                  </article>
      
                  <article className="card export-card">
                    <div className="eyebrow">SESSION</div><h2>Buổi chơi</h2>
                    <div className="session-stat"><span>Trạng thái</span><strong id="session-state">Sẵn sàng</strong></div>
                    <div className="session-stat"><span>Nốt đã nhận</span><strong id="note-count">0</strong></div>
                    <div className="session-stat"><span>Định dạng ghi âm</span><strong>Prototype · chưa bật</strong></div>
                    <button className="button button-outline" disabled={true} title="Sẽ được triển khai sau khi audio engine ổn định">Xuất audio / video</button>
                    <small className="export-footnote">Xuất MIDI/MP4 chưa nằm trong prototype này.</small>
                  </article>
                </div>
              </section>
              <footer>PIANO GOD <span>·</span> Prototype build 0.1 <span>·</span> All audio stays in this browser</footer>
    </>
  );
}
