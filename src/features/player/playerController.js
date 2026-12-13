import { toast } from '../../shared/toast.js';

let rootElement;
const $ = (selector) => rootElement.querySelector(selector);
const app = {
  context: null,
  gain: null,
  synth: null,
  audioInitPromise: null,
  midiAccess: null,
  midi: null,
  playing: false,
  timers: [],
  midiEvents: [],
  midiDurationMs: 0,
  startedAt: 0,
  noteCount: 0,
  activeNotes: new Set(),
  keys: new Map(),
};

const salamanderLiteRoots = [
  [21, 'A0'], [24, 'C1'], [27, 'D#1'], [30, 'F#1'],
  [33, 'A1'], [36, 'C2'], [39, 'D#2'], [42, 'F#2'],
  [45, 'A2'], [48, 'C3'], [51, 'D#3'], [54, 'F#3'],
  [57, 'A3'], [60, 'C4'], [63, 'D#4'], [66, 'F#4'],
  [69, 'A4'], [72, 'C5'], [75, 'D#5'], [78, 'F#5'],
  [81, 'A5'], [84, 'C6'], [87, 'D#6'], [90, 'F#6'],
  [93, 'A6'], [96, 'C7'], [99, 'D#7'], [102, 'F#7'],
  [105, 'A7'], [108, 'C8'],
];

const salamanderRetunedCents = [10, 13, 11, -3, -9, -9, -11, -7, -4, 0, -6, -3, -3, -6, -3, 0, -4, -8, -8, -5, -7, -8, -12, -13, -12, -17, -17, -27, -38, -38];

function createSalamanderSfz(voice = 'natural') {
  return [
    '<control>',
    'default_path=/SalamanderLite/Samples/',
    '<global>',
    'ampeg_release=0.8',
    'amp_veltrack=100',
    ...salamanderLiteRoots.map(([note, name], index) => {
      const previous = salamanderLiteRoots[index - 1]?.[0];
      const next = salamanderLiteRoots[index + 1]?.[0];
      const low = previous == null ? 21 : Math.ceil((previous + note) / 2);
      const high = next == null ? 108 : Math.floor((note + next) / 2);
      const tune = voice === 'retuned' ? salamanderRetunedCents[index] : 0;
      return `<region> sample=${name}v8.flac lokey=${low} hikey=${high} pitch_keycenter=${note} tune=${tune}`;
    }),
  ].join('\n');
}
const pianoMidiNotes = Array.from({ length: 88 }, (_, index) => index + 21); // A0–C8
const blackPitchClasses = new Set([1, 3, 6, 8, 10]);
const whiteMidi = pianoMidiNotes.filter((note) => !blackPitchClasses.has(note % 12));
const blackMidi = pianoMidiNotes.filter((note) => blackPitchClasses.has(note % 12));

function createKeyboard() {
  const keyboard = $('#keyboard');
  const svgNs = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNs, 'svg');
  svg.classList.add('keyboard-svg');
  svg.setAttribute('viewBox', `0 0 ${whiteMidi.length} 100`);
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('role', 'group');
  svg.setAttribute('aria-label', 'Piano keyboard, A0 to C8, 88 keys');
  const whiteIndex = new Map(whiteMidi.map((note, index) => [note, index]));
  const labels = document.createElement('div');
  labels.className = 'keyboard-note-labels';
  labels.setAttribute('aria-hidden', 'true');

  const createKey = (note, color, x, width, height) => {
    const group = document.createElementNS(svgNs, 'g');
    group.classList.add(color === 'white' ? 'piano-key-white' : 'piano-key-black');
    group.dataset.midi = String(note);
    group.setAttribute('role', 'button');
    group.setAttribute('tabindex', '0');
    group.setAttribute('aria-label', midiNoteName(note));
    const rect = document.createElementNS(svgNs, 'rect');
    rect.setAttribute('x', x.toFixed(3));
    rect.setAttribute('y', '0');
    rect.setAttribute('width', width.toFixed(3));
    rect.setAttribute('height', height.toFixed(1));
    rect.setAttribute('rx', color === 'white' ? '0.035' : '0.025');
    group.appendChild(rect);
    if (color === 'white' && (note === 21 || note % 12 === 0 || note === 108)) {
      const label = document.createElement('span');
      label.className = 'keyboard-note-label';
      label.style.left = `${((x + width / 2) / whiteMidi.length) * 100}%`;
      label.textContent = midiNoteName(note);
      labels.appendChild(label);
    }
    svg.appendChild(group);
    app.keys.set(note, group);
  };

  // Use one shared SVG coordinate grid: each white key is exactly one unit,
  // and each black key is centered on the boundary after its lower white key.
  whiteMidi.forEach((note, index) => createKey(note, 'white', index, 1, 100));
  blackMidi.forEach((note) => {
    const lowerWhiteIndex = whiteIndex.get(note - 1);
    if (lowerWhiteIndex !== undefined) createKey(note, 'black', lowerWhiteIndex + 1 - 0.31, 0.62, 62);
  });

  const heldPointers = new Map();
  svg.addEventListener('pointerdown', (event) => {
    const key = event.target.closest('[data-midi]');
    if (!key || event.button !== 0) return;
    event.preventDefault();
    const note = Number(key.dataset.midi);
    heldPointers.set(event.pointerId, note);
    svg.setPointerCapture(event.pointerId);
    noteOn(note, 0.8);
  });
  const releasePointer = (event) => {
    const note = heldPointers.get(event.pointerId);
    if (note === undefined) return;
    heldPointers.delete(event.pointerId);
    noteOff(note);
  };
  svg.addEventListener('pointerup', releasePointer);
  svg.addEventListener('pointercancel', releasePointer);
  svg.addEventListener('lostpointercapture', releasePointer);
  svg.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const key = event.target.closest('[data-midi]');
    if (!key) return;
    event.preventDefault();
    noteOn(Number(key.dataset.midi), 0.8);
  });
  svg.addEventListener('keyup', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const key = event.target.closest('[data-midi]');
    if (key) noteOff(Number(key.dataset.midi));
  });
  keyboard.replaceChildren(svg, labels);
}

function midiNoteName(note) {
  const names = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
  return `${names[note % 12]}${Math.floor(note / 12) - 1}`;
}

async function initializeAudio() {
  if (app.synth) return true;
  if (app.audioInitPromise) return app.audioInitPromise;
  app.audioInitPromise = initializeAudioOnce();
  try {
    return await app.audioInitPromise;
  } finally {
    app.audioInitPromise = null;
  }
}

async function initializeAudioOnce() {
  if (app.synth) return true;
  if (!window.AudioContext) {
    toast('Trình duyệt này chưa hỗ trợ Web Audio. Hãy thử Chrome desktop.');
    return false;
  }
  let context;
  let stage = 'kiểm tra WebAssembly bundle';
  try {
    stage = 'tạo AudioContext';
    context = new AudioContext();
    stage = 'kích hoạt AudioContext';
    await context.resume();
    stage = 'kiểm tra WebAssembly bundle';
    const bundleResponse = await fetch('/sfizz/build/sfizz.wasm.js', { method: 'HEAD', cache: 'no-store' });
    if (!bundleResponse.ok) throw new Error(`HTTP ${bundleResponse.status} khi tải /sfizz/build/sfizz.wasm.js`);
    stage = 'nạp sfizz AudioWorklet';
    // Load the matching processor and node code together, bypassing stale module
    // caches that can otherwise leave the node requesting an unregistered name.
    const assetVersion = Date.now();
    const processorUrl = `/sfizz/sfizz-processor.js?v=${assetVersion}`;
    await context.audioWorklet.addModule(processorUrl);
    stage = 'khởi tạo sfizz node';
    const { default: SfizzNode } = await import(/* @vite-ignore */ `/sfizz/sfizz-node.js?v=${assetVersion}`);
    const synth = new SfizzNode(context);
    const gain = new GainNode(context, { gain: 0.22 });
    synth.connect(gain).connect(context.destination);
    synth.addEventListener('processorerror', () => {
      $('#engine-state').textContent = 'sfizz processor gặp lỗi';
      $('#session-state').textContent = 'Audio engine lỗi';
      toast('AudioWorklet sfizz gặp lỗi khi xử lý âm thanh. Mở Console của trình duyệt để xem chi tiết.');
    });
    synth.port.onmessage = (event) => {
      if (event.data.type === 'engine_ready') {
        $('#engine-state').textContent = 'sfizz audio đang chạy';
        $('#session-state').textContent = 'Audio engine sẵn sàng';
      }
      if (event.data.type === 'engine_error') {
        const detail = event.data.stack ? `${event.data.message}\n${event.data.stack}` : event.data.message;
        $('#engine-state').textContent = 'sfizz WASM khởi tạo thất bại';
        $('#session-state').textContent = 'Audio engine lỗi';
        $('#midi-detail').textContent = `Lỗi khởi tạo WASM: ${event.data.message}`;
        console.error('sfizz WASM initialization failed:', detail);
        toast(`sfizz WASM không khởi tạo được: ${event.data.message}`);
      }
      if (event.data.numRegions != null) $('#region-count').textContent = event.data.numRegions;
      if (event.data.activeVoices != null) $('#voice-count').textContent = event.data.activeVoices;
      if (event.data.sfzLoaded === true) {
        $('#midi-detail').textContent = `Đã nạp SFZ với ${event.data.numRegions} regions.`;
      }
      if (event.data.sfzLoaded === false) {
        $('#midi-detail').textContent = `sfizz không nạp được cấu hình sample (${event.data.numRegions} regions).`;
        toast('sfizz không nạp được cấu hình tiếng đàn.');
      }
    };
    app.context = context;
    app.gain = gain;
    app.synth = synth;
    loadSfz(createSalamanderSfz($('#salamander-voice')?.value));
    $('#engine-state').textContent = 'sfizz audio đang chạy';
    $('#engine-state').previousElementSibling.style.background = '#568369';
    $('#session-state').textContent = 'Audio engine sẵn sàng';
    $('#start-audio').textContent = '✓ Audio đã bật';
    $('#start-audio').disabled = true;
    return true;
  } catch (error) {
    console.error(error);
    $('#engine-state').textContent = 'Audio engine chưa khởi tạo';
    $('#session-state').textContent = 'Lỗi khởi tạo audio';
    $('#midi-detail').textContent = `Lỗi ở bước ${stage}: ${error.message || error}`;
    if (context && context.state !== 'closed') context.close().catch(() => {});
    toast(`Lỗi ở bước “${stage}”: ${error.message || error}`);
    return false;
  }
}

function loadSfz(text) {
  if (!app.synth) return;
  const sampleRefs = [...text.matchAll(/\bsample\s*=\s*([^\s]+)/gi)].map((match) => match[1]);
  const hasEmbeddedSalamander = text.includes('default_path=/SalamanderLite/Samples/');
  const external = sampleRefs.filter((sample) => !sample.startsWith('*') && !hasEmbeddedSalamander);
  app.synth.port.postMessage({ type: 'text', sfz: text });
  if (external.length) {
    toast('SFZ có tham chiếu sample rời. Prototype hiện chỉ hỗ trợ generator/sample nhúng; các file rời chưa được nạp.');
  } else {
    toast('Đang nạp cấu hình SFZ vào sfizz…');
  }
}

function setKeyState(note, active) {
  const key = app.keys.get(note);
  if (key) key.classList.toggle('is-active', active);
}

function noteOn(note, velocity) {
  if (!app.synth || note < 0 || note > 127) return;
  app.synth.port.postMessage({ type: 'note_on', number: note, value: Math.max(0.01, Math.min(1, velocity)) });
  app.activeNotes.add(note);
  setKeyState(note, true);
  app.noteCount += 1;
  $('#note-count').textContent = app.noteCount;
}

function noteOff(note) {
  if (!app.synth) return;
  app.synth.port.postMessage({ type: 'note_off', number: note, value: 0 });
  app.activeNotes.delete(note);
  setKeyState(note, false);
}

async function connectMidi() {
  if (!(await initializeAudio())) return;
  if (!navigator.requestMIDIAccess) {
    $('#midi-state').textContent = 'Trình duyệt không hỗ trợ Web MIDI';
    $('#midi-detail').textContent = 'Hãy thử Chrome hoặc trình duyệt Chromium trên máy tính.';
    toast('Web MIDI API không khả dụng trong trình duyệt hiện tại.');
    return;
  }
  try {
    app.midiAccess = await navigator.requestMIDIAccess({ sysex: false });
    app.midiAccess.onstatechange = refreshMidiInputs;
    refreshMidiInputs();
  } catch (error) {
    console.error(error);
    $('#midi-state').textContent = 'Chưa được cấp quyền MIDI';
    $('#midi-detail').textContent = 'Cho phép trình duyệt truy cập thiết bị MIDI rồi thử lại.';
  }
}

function refreshMidiInputs() {
  const inputs = [...app.midiAccess.inputs.values()];
  inputs.forEach((input) => { input.onmidimessage = handleMidiMessage; });
  if (inputs.length) {
    $('#midi-state').textContent = inputs.map((input) => input.name || 'MIDI input').join(', ');
    $('#midi-detail').textContent = 'Đã nhận MIDI trực tiếp. Nhấn phím đàn để kiểm tra âm thanh.';
  } else {
    $('#midi-state').textContent = 'Chưa tìm thấy MIDI input';
    $('#midi-detail').textContent = 'Kiểm tra cáp USB-MIDI và bật lại quyền truy cập thiết bị.';
  }
}

function handleMidiMessage(event) {
  const [status, data1 = 0, data2 = 0] = event.data;
  const command = status & 0xf0;
  const velocity = data2 / 127;
  if (command === 0x90 && velocity > 0) noteOn(data1, velocity);
  else if (command === 0x80 || (command === 0x90 && velocity === 0)) noteOff(data1);
  else if (command === 0xb0) {
    app.synth?.port.postMessage({ type: 'cc', number: data1, value: velocity });
    if (data1 === 64) $('#pedal-indicator').classList.toggle('on', data2 >= 64);
  }
}

// Minimal Standard MIDI File reader for format 0/1, PPQN timing, and common channel events.
function parseMidi(buffer) {
  const view = new DataView(buffer);
  let offset = 0;
  const ascii = (start, length) => String.fromCharCode(...new Uint8Array(buffer, start, length));
  if (ascii(0, 4) !== 'MThd') throw new Error('File không có header MIDI hợp lệ.');
  const headerSize = view.getUint32(4);
  const format = view.getUint16(8);
  const trackCount = view.getUint16(10);
  const division = view.getUint16(12);
  if (format > 1 || (division & 0x8000)) throw new Error('Prototype chỉ hỗ trợ MIDI format 0/1 và tempo theo PPQN.');
  const ppqn = division;
  offset = 8 + headerSize;
  const events = [];
  const tempos = [{ tick: 0, micros: 500000, order: -1 }];
  let eventOrder = 0;
  let tempoOrder = 0;
  let totalTicks = 0;
  let noteEvents = 0;
  const readVlq = (state) => {
    let value = 0;
    let byte;
    do {
      byte = view.getUint8(state.offset++);
      value = (value << 7) | (byte & 0x7f);
    } while (byte & 0x80);
    return value;
  };

  for (let track = 0; track < trackCount; track++) {
    if (ascii(offset, 4) !== 'MTrk') throw new Error('Không đọc được MIDI track.');
    const length = view.getUint32(offset + 4);
    const end = offset + 8 + length;
    const state = { offset: offset + 8 };
    let tick = 0;
    let runningStatus = 0;
    while (state.offset < end) {
      tick += readVlq(state);
      let status = view.getUint8(state.offset++);
      if (status < 0x80) { state.offset--; status = runningStatus; }
      else if (status < 0xf0) runningStatus = status;
      if (status === 0xff) {
        const type = view.getUint8(state.offset++);
        const size = readVlq(state);
        if (type === 0x51 && size === 3) {
          const micros = (view.getUint8(state.offset) << 16) | (view.getUint8(state.offset + 1) << 8) | view.getUint8(state.offset + 2);
          tempos.push({ tick, micros, order: tempoOrder++ });
        }
        state.offset += size;
        if (type === 0x2f) break;
      } else if (status === 0xf0 || status === 0xf7) {
        state.offset += readVlq(state);
      } else {
        const command = status & 0xf0;
        const channel = status & 0x0f;
        const a = view.getUint8(state.offset++);
        const oneByte = command === 0xc0 || command === 0xd0;
        const b = oneByte ? 0 : view.getUint8(state.offset++);
        if (command === 0x80 || command === 0x90 || command === 0xb0) {
          const isOn = command === 0x90 && b > 0;
          if (command !== 0xb0 || a === 64) {
            events.push({ tick, order: eventOrder++, kind: command === 0xb0 ? 'cc' : (isOn ? 'on' : 'off'), note: a, value: b, channel });
            if (command !== 0xb0) noteEvents++;
          }
        }
      }
    }
    totalTicks = Math.max(totalTicks, tick);
    offset = end;
  }

  // Merge tracks in absolute tick order before applying the shared tempo map.
  // Otherwise format-1 files can process track 2 from tick 0 after track 1 has
  // already advanced the tempo cursor to the end of the song.
  events.sort((a, b) => a.tick - b.tick || a.order - b.order);
  tempos.sort((a, b) => a.tick - b.tick || a.order - b.order);
  const compactTempos = [];
  for (const tempo of tempos) {
    if (compactTempos.at(-1)?.tick === tempo.tick) compactTempos[compactTempos.length - 1] = tempo;
    else compactTempos.push(tempo);
  }
  let elapsed = 0;
  let previousTick = 0;
  let microsPerQuarter = compactTempos[0]?.micros || 500000;
  let tempoIndex = 1;
  const timeAtTick = (tick) => {
    while (tempoIndex < compactTempos.length && compactTempos[tempoIndex].tick <= tick) {
      const tempo = compactTempos[tempoIndex++];
      elapsed += ((tempo.tick - previousTick) * microsPerQuarter) / ppqn;
      previousTick = tempo.tick;
      microsPerQuarter = tempo.micros;
    }
    return elapsed + ((tick - previousTick) * microsPerQuarter) / ppqn;
  };
  for (const event of events) {
    event.ms = timeAtTick(event.tick) / 1000;
  }
  const duration = timeAtTick(totalTicks);
  return { events, trackCount, noteEvents, durationMs: duration / 1000 };
}

async function loadMidi(file) {
  try {
    const result = parseMidi(await file.arrayBuffer());
    app.midi = result;
    app.midiEvents = result.events;
    app.midiDurationMs = result.durationMs;
    $('#file-name').textContent = file.name;
    $('#file-meta').textContent = 'MIDI đã đọc trong trình duyệt';
    $('#midi-summary').hidden = false;
    $('#midi-summary').innerHTML = `<span>Tracks<strong>${result.trackCount}</strong></span><span>Note events<strong>${result.noteEvents}</strong></span><span>Thời lượng<strong>${formatTime(result.durationMs)}</strong></span>`;
    $('#play-midi').disabled = false;
    $('#session-state').textContent = 'Đã tải MIDI';
    toast('Đã phân tích file MIDI. Bật audio engine để nghe.');
  } catch (error) {
    toast(error.message || 'Không thể đọc file MIDI này.');
  }
}

function formatTime(ms) {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

async function playMidi() {
  if (!app.midi) return;
  if (!(await initializeAudio())) return;
  stopMidi();
  app.playing = true;
  app.startedAt = performance.now();
  $('#play-midi').disabled = true;
  $('#stop-midi').disabled = false;
  $('#session-state').textContent = 'Đang phát MIDI';
  const scale = 100 / Number($('#tempo').value);
  app.midiEvents.forEach((event) => {
    const timer = setTimeout(() => {
      if (!app.playing) return;
      if (event.kind === 'on') noteOn(event.note, event.value / 127);
      else if (event.kind === 'off') noteOff(event.note);
      else {
        app.synth?.port.postMessage({ type: 'cc', number: event.note, value: event.value / 127 });
        if (event.note === 64) $('#pedal-indicator').classList.toggle('on', event.value >= 64);
      }
    }, event.ms * scale);
    app.timers.push(timer);
  });
  app.timers.push(setTimeout(stopMidi, app.midiDurationMs * scale + 100));
  const animate = () => {
    if (!app.playing) return;
    const progress = Math.min(100, ((performance.now() - app.startedAt) / (app.midiDurationMs * scale || 1)) * 100);
    $('#timeline-fill').style.width = `${progress}%`;
    if (app.playing) requestAnimationFrame(animate);
  };
  requestAnimationFrame(animate);
}

function stopMidi() {
  app.playing = false;
  app.timers.forEach(clearTimeout);
  app.timers = [];
  $('#play-midi').disabled = !app.midi;
  $('#stop-midi').disabled = true;
  $('#timeline-fill').style.width = '0';
  if ($('#session-state').textContent === 'Đang phát MIDI') $('#session-state').textContent = 'Đã dừng';
  [...app.activeNotes].forEach(noteOff);
}

function bindKeyboardShortcuts() {
  const bindings = new Map([['a', 60], ['w', 61], ['s', 62], ['e', 63], ['d', 64], ['f', 65], ['t', 66], ['g', 67], ['y', 68], ['h', 69], ['u', 70], ['j', 71], ['k', 72]]);
  const held = new Set();
  window.addEventListener('keydown', (event) => {
    if (event.repeat || event.target instanceof HTMLInputElement) return;
    const note = bindings.get(event.key.toLowerCase());
    if (note != null && !held.has(note)) { held.add(note); noteOn(note, 0.75); }
  });
  window.addEventListener('keyup', (event) => {
    const note = bindings.get(event.key.toLowerCase());
    if (note != null && held.delete(note)) noteOff(note);
  });
  window.addEventListener('blur', () => { held.forEach(noteOff); held.clear(); });
}

function bindFileInputs() {
  const midiInput = $('#midi-file');
  midiInput.addEventListener('change', () => midiInput.files[0] && loadMidi(midiInput.files[0]));
  const drop = $('#midi-drop');
  drop.addEventListener('dragover', (event) => { event.preventDefault(); drop.classList.add('dragging'); });
  drop.addEventListener('dragleave', () => drop.classList.remove('dragging'));
  drop.addEventListener('drop', (event) => {
    event.preventDefault();
    drop.classList.remove('dragging');
    const file = event.dataTransfer.files[0];
    if (file) loadMidi(file);
  });
  $('#sfz-file').addEventListener('change', async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    const text = await file.text();
    if (!(await initializeAudio())) return;
    loadSfz(text);
  });
}


let initialized = false;

export function initializePlayer(element) {
  if (initialized || !element) return;
  rootElement = element;
  initialized = true;
  createKeyboard();
  bindKeyboardShortcuts();
  bindFileInputs();
  $('#start-audio').addEventListener('click', initializeAudio);
  $('#connect-midi').addEventListener('click', connectMidi);
  $('#play-midi').addEventListener('click', playMidi);
  $('#stop-midi').addEventListener('click', stopMidi);
  $('#tempo').addEventListener('input', (event) => { $('#tempo-value').textContent = `${event.target.value}%`; });
  $('#salamander-voice').addEventListener('change', (event) => {
    if (!app.synth) return;
    stopMidi();
    loadSfz(createSalamanderSfz(event.target.value));
    toast(`Đang nạp Salamander ${event.target.value === 'retuned' ? 'Retuned' : 'Natural'}…`);
  });

}
