export function PercentControl({ id, label, min, max, initial, className = 'sound-amount' }) {
  const bounds = { min, max, step: 1, defaultValue: initial };
  return (
    <div className={className}>
      <label htmlFor={id}>{label}</label>
      <input id={id} type="range" {...bounds} />
      <div className="percent-input">
        <input id={id + '-value'} type="number" inputMode="numeric" {...bounds}
          aria-label={label + ' (%)'} title={`${min}–${max}%`} />
        <span aria-hidden="true">%</span>
      </div>
    </div>
  );
}

export default function SoundControls() {
  return (
    <section className="sound-controls" aria-label="Điều chỉnh âm thanh">
      <div className="sound-controls-heading">
        <h3>Điều chỉnh âm thanh</h3>
        <button type="button" id="warm-sound" className="button button-secondary">Ấm và mềm</button>
        <button type="button" id="reset-sound" className="button button-secondary">Đặt lại</button>
      </div>
      <div className="sound-amounts">
        <PercentControl id="velocity" label="Velocity · Lực phím" min={10} max={150} initial={100} />
        <PercentControl id="reverb" label="Reverb · Độ vang" min={0} max={100} initial={0} />
      </div>
      <div className="sustain-controls">
        <label htmlFor="pedal-mode"><span className="pedal-indicator" id="pedal-indicator" /> Sustain pedal</label>
        <select id="pedal-mode" className="text-field" aria-describedby="pedal-hint">
          <option value="original">Theo MIDI (CC64)</option>
          <option value="auto">Tự động khi thiếu CC64</option>
          <option value="manual">Thủ công</option>
          <option value="off">Tắt pedal</option>
        </select>
        <button id="hold-pedal" type="button" className="button button-secondary" hidden aria-pressed="false">
          Giữ pedal
        </button>
      </div>
      <p id="pedal-hint" role="status">Dùng pedal từ file MIDI hoặc đàn đang kết nối.</p>
    </section>
  );
}
