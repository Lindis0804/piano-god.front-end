const $ = (selector) => document.querySelector(selector);
const toast = (message) => {
  const element = $('#toast');
  element.replaceChildren();
  const text = document.createElement('span');
  text.className = 'toast-message';
  text.textContent = message;
  const copyButton = document.createElement('button');
  copyButton.type = 'button';
  copyButton.className = 'toast-copy';
  copyButton.textContent = 'Sao chép';
  copyButton.setAttribute('aria-label', 'Sao chép nội dung thông báo');
  copyButton.addEventListener('click', async (event) => {
    event.stopPropagation();
    try {
      await navigator.clipboard.writeText(message);
    } catch {
      const input = document.createElement('textarea');
      input.value = message;
      input.style.position = 'fixed';
      input.style.opacity = '0';
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      input.remove();
    }
    copyButton.textContent = 'Đã chép';
  });
  element.append(text, copyButton);
  element.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => element.classList.remove('show'), 7000);
};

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
      const label = document.createElementNS(svgNs, 'text');
      label.setAttribute('x', (x + width / 2).toFixed(3));
      label.setAttribute('y', '95');
      label.textContent = midiNoteName(note);
      group.appendChild(label);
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
  keyboard.replaceChildren(svg);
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
    const { default: SfizzNode } = await import(`/sfizz/sfizz-node.js?v=${assetVersion}`);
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

// Sheet composer prototype: notes are stored as measure/beat/staff events and drawn to SVG.
const scoreStorageKey = 'piano-god-score-v1';
const scoreState = {
  title: 'Hungarian Sonata · étude',
  composer: '',
  tempo: 100,
  key: 'C',
  measures: 2,
  notes: [],
  annotations: [],
  tool: 'note',
  nextId: 1,
};
const scorePointer = { arrow: null, movingText: null, suppressClick: false };

function escapeXml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[character]));
}

function loadStoredScore() {
  try {
    const saved = JSON.parse(localStorage.getItem(scoreStorageKey));
    if (saved && Array.isArray(saved.notes) && Array.isArray(saved.annotations)) Object.assign(scoreState, saved);
  } catch { /* Start with the blank sample score. */ }
  scoreState.tool = 'note';
  $('#score-title').value = scoreState.title;
  $('#score-composer').value = scoreState.composer;
  $('#score-tempo').value = scoreState.tempo;
  $('#score-key').value = scoreState.key;
}

function saveScore(showMessage = true) {
  scoreState.title = $('#score-title').value.trim() || 'Bản nhạc chưa đặt tên';
  scoreState.composer = $('#score-composer').value.trim();
  scoreState.tempo = Number($('#score-tempo').value) || 100;
  scoreState.key = $('#score-key').value;
  localStorage.setItem(scoreStorageKey, JSON.stringify(scoreState));
  if (showMessage) toast('Đã lưu bản nhạc trên trình duyệt này.');
}

function naturalMidi(step) {
  const letters = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
  const semitones = [0, 2, 4, 5, 7, 9, 11];
  const octave = Math.floor(step / 7);
  const letterIndex = ((step % 7) + 7) % 7;
  return { letter: letters[letterIndex], octave, midi: (octave + 1) * 12 + semitones[letterIndex] };
}

function keyAccidental(letter) {
  return keyAlterForFifths(keyFifths(), letter);
}

function keyAlterForFifths(fifths, letter) {
  const sharps = ['F', 'C', 'G', 'D', 'A', 'E', 'B'];
  const flats = ['B', 'E', 'A', 'D', 'G', 'C', 'F'];
  if (fifths > 0) return sharps.slice(0, Math.min(7, fifths)).includes(letter) ? 1 : 0;
  if (fifths < 0) return flats.slice(0, Math.min(7, -fifths)).includes(letter) ? -1 : 0;
  return 0;
}

function notePitch(note) {
  const pitch = naturalMidi(note.step);
  const alteration = note.accidental === 'sharp' ? 1
    : note.accidental === 'flat' ? -1
      : note.accidental === 'natural' ? 0 : keyAccidental(pitch.letter);
  const symbol = alteration === 1 ? '♯' : alteration === -1 ? '♭' : '';
  return { ...pitch, alteration, label: `${pitch.letter}${symbol}${pitch.octave}`, symbol };
}

function scoreLayout() {
  const measuresPerSystem = 4;
  const measureWidth = 210;
  const left = 88;
  const systemTop = 90;
  const systemHeight = 202;
  const systems = Math.ceil(scoreState.measures / measuresPerSystem);
  return {
    measuresPerSystem, measureWidth, left, systemTop, systemHeight, systems,
    width: left + Math.min(scoreState.measures, measuresPerSystem) * measureWidth + 24,
    height: systemTop + systems * systemHeight + 30,
  };
}

function svgText(x, y, content, attrs = '') {
  return `<text x="${x}" y="${y}" ${attrs}>${escapeXml(content)}</text>`;
}

function renderNote(note, x, y, staffTop) {
  const duration = Number(note.duration);
  if (note.kind === 'rest') {
    if (duration >= 4) return `<rect x="${x - 5}" y="${staffTop + 19}" width="10" height="6" fill="#242522"/>`;
    if (duration >= 2) return `<rect x="${x - 5}" y="${staffTop + 15}" width="10" height="6" fill="#242522"/>`;
    return svgText(x, staffTop + 31, duration <= 0.25 ? '𝄿' : duration <= 0.5 ? '𝄾' : '𝄽', 'class="rest-glyph" text-anchor="middle"');
  }

  const pitch = notePitch(note);
  const filled = duration < 2;
  const head = `<ellipse cx="${x}" cy="${y}" rx="6.2" ry="4.4" transform="rotate(-18 ${x} ${y})" fill="${filled ? '#252622' : '#fff'}" stroke="#252622" stroke-width="1.5"/>`;
  let ledger = '';
  const bottom = staffTop + 40;
  if (y > bottom + 1) {
    for (let line = bottom + 10; line <= y + 1; line += 10) ledger += `<line x1="${x - 10}" y1="${line}" x2="${x + 10}" y2="${line}" class="ledger"/>`;
  } else if (y < staffTop - 1) {
    for (let line = staffTop - 10; line >= y - 1; line -= 10) ledger += `<line x1="${x - 10}" y1="${line}" x2="${x + 10}" y2="${line}" class="ledger"/>`;
  }
  if (duration >= 4) return `${ledger}${svgText(x - 16, y + 4, pitch.symbol, 'class="accidental" text-anchor="end"')}${head}${svgText(x, y + 18, pitch.label, 'class="pitch-label" text-anchor="middle"')}`;
  const stemUp = y > staffTop + 20;
  const stemX = stemUp ? x + 5.5 : x - 5.5;
  const stemEnd = stemUp ? y - 35 : y + 35;
  let flags = '';
  if (duration <= 0.5) {
    const flagCount = duration <= 0.25 ? 2 : 1;
    for (let i = 0; i < flagCount; i++) {
      const offset = i * 7;
      flags += stemUp
        ? `<path d="M ${stemX} ${stemEnd + offset} q 15 7 7 17" class="note-flag"/>`
        : `<path d="M ${stemX} ${stemEnd - offset} q -15 -7 -7 -17" class="note-flag"/>`;
    }
  }
  return `${ledger}${svgText(x - 15, y + 4, pitch.symbol, 'class="accidental" text-anchor="end"')}${head}<line x1="${stemX}" y1="${y}" x2="${stemX}" y2="${stemEnd}" class="stem"/>${flags}${svgText(x, y + 18, pitch.label, 'class="pitch-label" text-anchor="middle"')}`;
}

function renderScore() {
  const svg = $('#score-sheet');
  const layout = scoreLayout();
  const { width, height, left, measureWidth, measuresPerSystem, systemTop, systemHeight } = layout;
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.setAttribute('width', width);
  svg.setAttribute('height', height);
  let html = `<defs><marker id="score-arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#9d3d36"/></marker></defs>`;
  html += svgText(34, 34, scoreState.title || 'Bản nhạc mới', 'class="score-title"');
  if (scoreState.composer) html += svgText(36, 54, scoreState.composer, 'class="score-subtitle"');
  html += svgText(width - 20, 34, `♩ = ${scoreState.tempo}    ${scoreState.key} major · 4/4`, 'class="score-meta" text-anchor="end"');

  for (let measure = 0; measure < scoreState.measures; measure++) {
    const system = Math.floor(measure / measuresPerSystem);
    const column = measure % measuresPerSystem;
    const x = left + column * measureWidth;
    const top = systemTop + system * systemHeight;
    const trebleTop = top + 4;
    const bassTop = top + 88;
    if (column === 0) {
      for (let line = 0; line < 5; line++) {
        html += `<line x1="${left}" y1="${trebleTop + line * 10}" x2="${left + measuresPerSystem * measureWidth}" y2="${trebleTop + line * 10}" class="staff-line"/>`;
        html += `<line x1="${left}" y1="${bassTop + line * 10}" x2="${left + measuresPerSystem * measureWidth}" y2="${bassTop + line * 10}" class="staff-line"/>`;
      }
      html += `<line x1="${left - 4}" y1="${trebleTop}" x2="${left - 4}" y2="${bassTop + 40}" class="brace-line"/>`;
      html += svgText(36, trebleTop + 36, '𝄞', 'class="clef treble-clef"');
      html += svgText(38, bassTop + 32, '𝄢', 'class="clef bass-clef"');
      html += svgText(left + 19, trebleTop + 17, '4', 'class="time-signature" text-anchor="middle"');
      html += svgText(left + 19, trebleTop + 34, '4', 'class="time-signature" text-anchor="middle"');
      html += svgText(left + 19, bassTop + 17, '4', 'class="time-signature" text-anchor="middle"');
      html += svgText(left + 19, bassTop + 34, '4', 'class="time-signature" text-anchor="middle"');
    }
    const measureX = left + column * measureWidth;
    html += `<line x1="${measureX}" y1="${trebleTop}" x2="${measureX}" y2="${bassTop + 40}" class="bar-line"/>`;
    if (column === measuresPerSystem - 1 || measure === scoreState.measures - 1) {
      html += `<line x1="${measureX + measureWidth}" y1="${trebleTop}" x2="${measureX + measureWidth}" y2="${bassTop + 40}" class="bar-line end-bar"/>`;
    }
    html += svgText(measureX + 10, top - 1, String(measure + 1), 'class="measure-number"');
    for (const note of scoreState.notes.filter((item) => item.measure === measure)) {
      const noteX = measureX + 32 + Number(note.beat) * 39;
      const staffTop = note.staff === 'bass' ? bassTop : trebleTop;
      const noteY = note.kind === 'rest' ? staffTop + 20 : staffTop + 40 - (note.step - (note.staff === 'bass' ? 18 : 30)) * 5;
      html += renderNote(note, noteX, noteY, staffTop);
    }
  }

  for (const annotation of scoreState.annotations) {
    const measure = Math.min(Math.max(0, Number(annotation.measure) || 0), scoreState.measures - 1);
    const system = Math.floor(measure / measuresPerSystem);
    const column = measure % measuresPerSystem;
    const anchorX = left + column * measureWidth + 32 + (Number(annotation.beat) || 0) * 39;
    const anchorY = systemTop + system * systemHeight + (Number(annotation.offsetY) || 45);
    const x = Number.isFinite(annotation.x) ? annotation.x : anchorX;
    const y = Number.isFinite(annotation.y) ? annotation.y : anchorY;
    if (annotation.type === 'text') {
      const boxX = x;
      const boxY = Number.isFinite(annotation.y) ? y : y - 17;
      const text = String(annotation.text || '');
      const boxWidth = Math.max(76, Math.min(220, [...text].length * 6.8 + 16));
      html += `<g class="annotation-textbox" data-annotation-id="${Number(annotation.id)}"><rect x="${boxX}" y="${boxY}" width="${boxWidth}" height="27" rx="4" class="annotation-textbox-shape"/><text x="${boxX + 8}" y="${boxY + 18}" class="annotation-text">${escapeXml(text)}</text></g>`;
    }
    if (annotation.type === 'circle') html += `<ellipse cx="${x}" cy="${y}" rx="25" ry="17" transform="rotate(-8 ${x} ${y})" class="annotation-circle"/>`;
    if (annotation.type === 'arrow') {
      if ([annotation.x1, annotation.y1, annotation.x2, annotation.y2].every(Number.isFinite)) {
        html += `<path d="M ${annotation.x1} ${annotation.y1} L ${annotation.x2} ${annotation.y2}" class="annotation-arrow" marker-end="url(#score-arrow)"/>`;
      } else {
        html += `<path d="M ${x - 38} ${y + 24} Q ${x - 20} ${y + 3} ${x} ${y}" class="annotation-arrow" marker-end="url(#score-arrow)"/>`;
      }
    }
  }
  svg.innerHTML = html;
  $('#measure-count').textContent = `${scoreState.measures} ô nhịp`;
  saveScore(false);
}

function pointOnScore(event) {
  const svg = $('#score-sheet');
  const bounds = svg.getBoundingClientRect();
  const viewBox = svg.viewBox.baseVal;
  return { x: ((event.clientX - bounds.left) / bounds.width) * viewBox.width, y: ((event.clientY - bounds.top) / bounds.height) * viewBox.height };
}

function scoreAnchorFromPoint(x, y) {
  const layout = scoreLayout();
  const system = Math.max(0, Math.min(layout.systems - 1, Math.floor((y - layout.systemTop) / layout.systemHeight)));
  const rawColumn = Math.floor((x - layout.left) / layout.measureWidth);
  const column = Math.max(0, Math.min(layout.measuresPerSystem - 1, rawColumn));
  const measure = Math.max(0, Math.min(scoreState.measures - 1, system * layout.measuresPerSystem + column));
  const measureX = layout.left + column * layout.measureWidth;
  const beat = Math.max(0, Math.min(4, (x - measureX - 32) / 39));
  return { measure, beat, offsetY: y - (layout.systemTop + system * layout.systemHeight) };
}

function beginScorePointer(event) {
  if (event.button !== 0) return;
  const svg = $('#score-sheet');
  const textBox = event.target.closest?.('.annotation-textbox');
  if (textBox) {
    const id = Number(textBox.dataset.annotationId);
    const annotation = scoreState.annotations.find((item) => Number(item.id) === id && item.type === 'text');
    if (!annotation) return;
    event.preventDefault();
    const point = pointOnScore(event);
    const measure = Math.min(Math.max(0, Number(annotation.measure) || 0), scoreState.measures - 1);
    const system = Math.floor(measure / 4);
    const column = measure % 4;
    const x = Number.isFinite(annotation.x) ? annotation.x : 88 + column * 210 + 32 + (Number(annotation.beat) || 0) * 39;
    const y = Number.isFinite(annotation.y) ? annotation.y : 90 + system * 202 + (Number(annotation.offsetY) || 45) - 17;
    scorePointer.movingText = { annotation, group: textBox, pointerId: event.pointerId, start: point, x, y };
    scorePointer.suppressClick = true;
    svg.setPointerCapture(event.pointerId);
    textBox.classList.add('dragging');
    return;
  }

  if (scoreState.tool !== 'arrow') return;
  event.preventDefault();
  const start = pointOnScore(event);
  const preview = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  preview.setAttribute('class', 'annotation-arrow annotation-arrow-preview');
  preview.setAttribute('marker-end', 'url(#score-arrow)');
  preview.setAttribute('d', `M ${start.x} ${start.y} L ${start.x} ${start.y}`);
  svg.appendChild(preview);
  scorePointer.arrow = { pointerId: event.pointerId, start, end: start, preview };
  scorePointer.suppressClick = true;
  svg.setPointerCapture(event.pointerId);
}

function moveScorePointer(event) {
  const point = pointOnScore(event);
  if (scorePointer.arrow?.pointerId === event.pointerId) {
    scorePointer.arrow.end = point;
    scorePointer.arrow.preview.setAttribute('d', `M ${scorePointer.arrow.start.x} ${scorePointer.arrow.start.y} L ${point.x} ${point.y}`);
  }
  if (scorePointer.movingText?.pointerId === event.pointerId) {
    const drag = scorePointer.movingText;
    drag.group.setAttribute('transform', `translate(${point.x - drag.start.x} ${point.y - drag.start.y})`);
  }
}

function finishScorePointer(event, cancelled = false) {
  const arrow = scorePointer.arrow;
  if (arrow?.pointerId === event.pointerId) {
    arrow.preview.remove();
    scorePointer.arrow = null;
    if (!cancelled && Math.hypot(arrow.end.x - arrow.start.x, arrow.end.y - arrow.start.y) >= 8) {
      scoreState.annotations.push({ id: scoreState.nextId++, type: 'arrow', x1: arrow.start.x, y1: arrow.start.y, x2: arrow.end.x, y2: arrow.end.y });
      renderScore();
    }
    if (cancelled) scorePointer.suppressClick = false;
  }
  const drag = scorePointer.movingText;
  if (drag?.pointerId === event.pointerId) {
    drag.group.classList.remove('dragging');
    drag.group.removeAttribute('transform');
    scorePointer.movingText = null;
    if (!cancelled) {
      const point = pointOnScore(event);
      drag.annotation.x = drag.x + point.x - drag.start.x;
      drag.annotation.y = drag.y + point.y - drag.start.y;
      Object.assign(drag.annotation, scoreAnchorFromPoint(drag.annotation.x, drag.annotation.y + 12));
      renderScore();
    } else {
      scorePointer.suppressClick = false;
    }
  }
}

function addScoreItem(event) {
  if (scorePointer.suppressClick) {
    scorePointer.suppressClick = false;
    return;
  }
  const { x, y } = pointOnScore(event);
  const layout = scoreLayout();
  const rawColumn = Math.floor((x - layout.left) / layout.measureWidth);
  const system = Math.floor((y - layout.systemTop) / layout.systemHeight);
  const measure = system * layout.measuresPerSystem + Math.max(0, Math.min(layout.measuresPerSystem - 1, rawColumn));
  if (measure < 0 || measure >= scoreState.measures) return;
  const column = measure % layout.measuresPerSystem;
  const measureX = layout.left + column * layout.measureWidth;
  const selectedDuration = Number($('#note-duration').value);
  const grid = Math.min(selectedDuration, 1);
  const beat = Math.max(0, Math.min(4 - selectedDuration, Math.round(((x - measureX - 32) / 39) / grid) * grid));

  if (scoreState.tool === 'note') {
    const voice = $('#note-voice').value;
    const staffTop = layout.systemTop + system * layout.systemHeight + (voice === 'bass' ? 88 : 4);
    const localY = y - staffTop;
    if (localY < -12 || localY > 52) { toast('Bấm vào khuông đang chọn để thêm nốt.'); return; }
    const bottomStep = voice === 'bass' ? 18 : 30;
    const step = bottomStep + Math.round((40 - localY) / 5);
    const kind = $('#note-kind').value;
    const accidental = $('#note-accidental').value;
    if (scoreState.notes.some((note) => note.measure === measure && note.staff === voice && note.beat === beat && note.kind === kind && (kind === 'rest' || note.step === step))) {
      toast('Đã có nốt hoặc dấu lặng cùng vị trí đó.');
      return;
    }
    scoreState.notes.push({ id: scoreState.nextId++, measure, beat, staff: voice, step, duration: Number($('#note-duration').value), kind, accidental });
  } else {
    const noteText = $('#annotation-text').value.trim();
    if (scoreState.tool === 'text' && !noteText) { toast('Nhập nội dung ghi chú trước.'); $('#annotation-text').focus(); return; }
    const annotation = {
      id: scoreState.nextId++, type: scoreState.tool, measure, beat,
      offsetY: y - (layout.systemTop + system * layout.systemHeight), text: noteText,
    };
    if (scoreState.tool === 'text') {
      annotation.x = x;
      annotation.y = y - 14;
    }
    scoreState.annotations.push(annotation);
    if (scoreState.tool === 'text') $('#annotation-text').value = '';
  }
  renderScore();
}

function downloadJson() {
  saveScore(false);
  const blob = new Blob([JSON.stringify(scoreState, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${(scoreState.title || 'piano-score').replace(/[^a-z0-9-_]+/gi, '_')}.json`;
  link.click();
  URL.revokeObjectURL(url);
}

function musicXmlDuration(note) {
  const beats = Number(note.duration);
  return { beats, divisions: Math.max(1, Math.round(beats * 4)), type: ({ 4: 'whole', 2: 'half', 1: 'quarter', 0.5: 'eighth', 0.25: '16th' })[beats] || 'quarter' };
}

function musicXmlNote(note, voice, staff, chord = false) {
  const duration = musicXmlDuration(note);
  const common = `${chord ? '<chord/>' : ''}<duration>${duration.divisions}</duration><voice>${voice}</voice><type>${duration.type}</type><staff>${staff}</staff>`;
  if (note.kind === 'rest') return `<note><rest/>${common}</note>`;
  const pitch = notePitch(note);
  let accidental = '';
  if (note.accidental === 'natural') accidental = '<accidental>natural</accidental>';
  else if (note.accidental === 'sharp') accidental = '<accidental>sharp</accidental>';
  else if (note.accidental === 'flat') accidental = '<accidental>flat</accidental>';
  const alter = pitch.alteration ? `<alter>${pitch.alteration}</alter>` : '';
  return `<note>${chord ? '<chord/>' : ''}<pitch><step>${pitch.letter}</step>${alter}<octave>${pitch.octave}</octave></pitch><duration>${duration.divisions}</duration><voice>${voice}</voice><type>${duration.type}</type>${accidental}<staff>${staff}</staff></note>`;
}

function groupScoreEventsByBeat(events) {
  const groups = new Map();
  events.forEach((event) => {
    const key = `${Number(event.beat).toFixed(4)}:${event.kind}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(event);
  });
  return [...groups.entries()].map(([key, items]) => ({ beat: Number(key.split(':')[0]), items })).sort((a, b) => a.beat - b.beat);
}

function assignScoreVoices(groups) {
  const voices = [];
  for (const group of groups) {
    const start = group.beat;
    const end = start + Math.max(...group.items.map((item) => Number(item.duration)));
    let voice = voices.findIndex((voiceEnd) => voiceEnd <= start + 0.0001);
    if (voice < 0) { voice = voices.length; voices.push(0); }
    voices[voice] = end;
    group.voice = voice + 1;
  }
  return Math.max(1, voices.length);
}

function serializeMusicXmlVoice(groups, voice, staff) {
  const voiceGroups = groups.filter((group) => group.voice === voice);
  let cursor = 0;
  let xml = '';
  for (const group of voiceGroups) {
    const start = Math.round(group.beat * 4);
    if (start > cursor) {
      xml += `<forward><duration>${start - cursor}</duration><voice>${voice}</voice><staff>${staff}</staff></forward>`;
      cursor = start;
    }
    const sorted = group.items.slice().sort((a, b) => (a.kind === 'rest' ? -1 : 1) - (b.kind === 'rest' ? -1 : 1));
    sorted.forEach((item, index) => { xml += musicXmlNote(item, voice, staff, index > 0 && item.kind === 'note'); });
    cursor = Math.max(cursor, start + Math.max(...group.items.map((item) => musicXmlDuration(item).divisions)));
  }
  if (cursor < 16) xml += `<forward><duration>${16 - cursor}</duration><voice>${voice}</voice><staff>${staff}</staff></forward>`;
  return xml;
}

function keyFifths() { return ({ C: 0, G: 1, D: 2, A: 3, E: 4, B: 5, 'F#': 6, 'C#': 7, F: -1, Bb: -2, Eb: -3, Ab: -4, Db: -5, Gb: -6, Cb: -7 })[scoreState.key] ?? 0; }

function exportMusicXml() {
  saveScore(false);
  const title = escapeXml(scoreState.title || 'Untitled piano score');
  const composer = scoreState.composer ? `<creator type="composer">${escapeXml(scoreState.composer)}</creator>` : '';
  const annotationField = escapeXml(JSON.stringify(scoreState.annotations));
  let xml = `<?xml version="1.0" encoding="UTF-8"?>\n<score-partwise version="4.0"><work><work-title>${title}</work-title></work><identification>${composer}<encoding><software>Piano God Sheet Composer</software></encoding><miscellaneous><miscellaneous-field name="piano-god-annotations">${annotationField}</miscellaneous-field></miscellaneous></identification><part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list><part id="P1">`;
  for (let measure = 0; measure < scoreState.measures; measure++) {
    xml += `<measure number="${measure + 1}">`;
    if (measure === 0) {
      xml += `<attributes><divisions>4</divisions><key><fifths>${keyFifths()}</fifths></key><time><beats>4</beats><beat-type>4</beat-type></time><staves>2</staves><clef number="1"><sign>G</sign><line>2</line></clef><clef number="2"><sign>F</sign><line>4</line></clef></attributes>`;
      xml += `<direction placement="above"><direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>${Math.max(20, Math.min(300, Number(scoreState.tempo) || 100))}</per-minute></metronome></direction-type><sound tempo="${Math.max(20, Math.min(300, Number(scoreState.tempo) || 100))}"/><staff>1</staff></direction>`;
    }
    scoreState.annotations.filter((annotation) => annotation.type === 'text' && annotation.measure === measure).forEach((annotation) => {
      xml += `<direction placement="above"><direction-type><words>${escapeXml(annotation.text)}</words></direction-type><offset>${Math.round(Number(annotation.beat) * 4)}</offset><staff>1</staff></direction>`;
    });
    for (const [staffName, staffNumber] of [['treble', 1], ['bass', 2]]) {
      const groups = groupScoreEventsByBeat(scoreState.notes.filter((note) => note.measure === measure && note.staff === staffName));
      const voiceCount = assignScoreVoices(groups);
      for (let voice = 1; voice <= voiceCount; voice++) {
        if (staffNumber > 1 || voice > 1) xml += '<backup><duration>16</duration></backup>';
        xml += serializeMusicXmlVoice(groups, voice, staffNumber);
      }
    }
    xml += '</measure>';
  }
  xml += '</part></score-partwise>';
  const blob = new Blob([xml], { type: 'application/vnd.recordare.musicxml+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${(scoreState.title || 'piano-score').replace(/[^a-z0-9-_]+/gi, '_')}.musicxml`;
  link.click();
  URL.revokeObjectURL(url);
  toast('Đã xuất MusicXML 4.0. Chú thích hình vẽ được giữ bằng metadata của Piano God.');
}

function directXmlChild(element, name) {
  return [...(element?.children || [])].find((child) => child.localName === name) || null;
}

function xmlChildren(element, name) {
  return [...(element?.children || [])].filter((child) => child.localName === name);
}

function xmlValue(element, name) {
  return directXmlChild(element, name)?.textContent?.trim() || '';
}

function parseMusicXml(fileText) {
  const documentXml = new DOMParser().parseFromString(fileText, 'application/xml');
  if (documentXml.querySelector('parsererror')) throw new Error('XML không hợp lệ hoặc file bị hỏng.');
  const root = documentXml.documentElement;
  if (root.localName !== 'score-partwise') throw new Error('Prototype hiện chỉ nhập MusicXML dạng score-partwise, chưa nhận .mxl hoặc score-timewise.');

  const part = xmlChildren(root, 'part')[0];
  if (!part) throw new Error('MusicXML không có part nhạc nào.');
  const measures = xmlChildren(part, 'measure');
  if (!measures.length) throw new Error('MusicXML không có ô nhịp nào.');
  const work = directXmlChild(root, 'work');
  const title = xmlValue(work, 'work-title') || xmlValue(root, 'movement-title') || 'Bản nhạc nhập từ MusicXML';
  const identification = directXmlChild(root, 'identification');
  const creator = xmlChildren(identification, 'creator').find((item) => item.getAttribute('type') === 'composer')?.textContent?.trim() || '';
  const miscellaneous = directXmlChild(identification, 'miscellaneous');
  const annotationJson = xmlChildren(miscellaneous, 'miscellaneous-field').find((field) => field.getAttribute('name') === 'piano-god-annotations')?.textContent;
  let annotations = [];
  if (annotationJson) {
    try { annotations = JSON.parse(annotationJson); } catch { annotations = []; }
  }

  const state = { title, composer: creator, tempo: 100, key: 'C', measures: measures.length, notes: [], annotations, nextId: 1, tool: 'note' };
  let divisions = 4;
  let keyFifthsValue = 0;
  const keyForFifths = { '-7': 'Cb', '-6': 'Gb', '-5': 'Db', '-4': 'Ab', '-3': 'Eb', '-2': 'Bb', '-1': 'F', '0': 'C', '1': 'G', '2': 'D', '3': 'A', '4': 'E', '5': 'B', '6': 'F#', '7': 'C#' };

  measures.forEach((measureElement, measureIndex) => {
    let cursor = 0;
    let previousNoteStart = 0;
    for (const item of [...measureElement.children]) {
      if (item.localName === 'attributes') {
        const nextDivisions = Number(xmlValue(item, 'divisions'));
        if (nextDivisions > 0) divisions = nextDivisions;
        const key = directXmlChild(item, 'key');
        if (key) {
          keyFifthsValue = Number(xmlValue(key, 'fifths')) || 0;
          state.key = keyForFifths[String(keyFifthsValue)] || 'C';
        }
        const time = directXmlChild(item, 'time');
        if (time && (xmlValue(time, 'beats') !== '4' || xmlValue(time, 'beat-type') !== '4')) throw new Error('Prototype hiện chỉ nhập nhịp 4/4.');
      } else if (item.localName === 'backup') {
        cursor = Math.max(0, cursor - Number(xmlValue(item, 'duration')) / divisions);
      } else if (item.localName === 'forward') {
        cursor += Number(xmlValue(item, 'duration')) / divisions;
      } else if (item.localName === 'direction') {
        const sound = directXmlChild(item, 'sound');
        const metronome = directXmlChild(directXmlChild(item, 'direction-type'), 'metronome');
        const perMinute = xmlValue(metronome, 'per-minute') || sound?.getAttribute('tempo');
        if (perMinute && Number(perMinute) > 0) state.tempo = Number(perMinute);
        if (!annotationJson) {
          const words = xmlValue(directXmlChild(item, 'direction-type'), 'words');
          if (words) annotations.push({ id: state.nextId++, type: 'text', measure: measureIndex, beat: cursor + Number(xmlValue(item, 'offset')) / divisions, offsetY: 46, text: words });
        }
      } else if (item.localName === 'note') {
        const durationTicks = Number(xmlValue(item, 'duration'));
        if (!durationTicks) continue;
        const isChord = Boolean(directXmlChild(item, 'chord'));
        const startBeat = isChord ? previousNoteStart : cursor;
        if (!isChord) previousNoteStart = cursor;
        const durationBeatsRaw = durationTicks / divisions;
        const allowedDurations = [0.25, 0.5, 1, 2, 4];
        const duration = allowedDurations.reduce((best, candidate) => Math.abs(candidate - durationBeatsRaw) < Math.abs(best - durationBeatsRaw) ? candidate : best, allowedDurations[0]);
        const staffNumber = Number(xmlValue(item, 'staff')) || 1;
        const staff = staffNumber === 2 ? 'bass' : 'treble';
        const rest = Boolean(directXmlChild(item, 'rest'));
        const pitchElement = directXmlChild(item, 'pitch');
        let step = staff === 'bass' ? 18 : 30;
        let accidental = 'key';
        if (pitchElement) {
          const letter = xmlValue(pitchElement, 'step').toUpperCase();
          const octave = Number(xmlValue(pitchElement, 'octave'));
          const letterIndex = { C: 0, D: 1, E: 2, F: 3, G: 4, A: 5, B: 6 }[letter];
          if (letterIndex == null || !Number.isFinite(octave)) continue;
          step = octave * 7 + letterIndex;
          const alter = Number(xmlValue(pitchElement, 'alter')) || 0;
          const accidentalElement = directXmlChild(item, 'accidental');
          if (accidentalElement) accidental = ({ natural: 'natural', sharp: 'sharp', flat: 'flat' })[accidentalElement.textContent.trim()] || 'key';
          else if (alter !== keyAlterForFifths(keyFifthsValue, letter)) accidental = alter > 0 ? 'sharp' : alter < 0 ? 'flat' : 'natural';
        }
        state.notes.push({ id: state.nextId++, measure: measureIndex, beat: Math.min(3.75, Math.max(0, startBeat)), staff, step, duration, kind: rest ? 'rest' : 'note', accidental });
        if (!isChord) cursor += durationBeatsRaw;
      }
    }
  });
  if (!annotationJson) state.annotations = annotations;
  state.nextId = Math.max(state.nextId, ...[...state.notes, ...state.annotations].map((item) => Number(item.id) + 1).filter(Number.isFinite));
  if (xmlChildren(root, 'part').length > 1) state.importWarning = 'Đã nhập part đầu tiên; các part bổ sung chưa được gộp vào sheet.';
  return state;
}

async function importMusicXml(file) {
  try {
    const incoming = parseMusicXml(await file.text());
    Object.assign(scoreState, incoming);
    $('#score-title').value = scoreState.title;
    $('#score-composer').value = scoreState.composer;
    $('#score-tempo').value = scoreState.tempo;
    $('#score-key').value = scoreState.key;
    setComposerTool('note');
    renderScore();
    toast(scoreState.importWarning || `Đã nhập ${file.name} (${scoreState.measures} ô nhịp).`);
  } catch (error) {
    toast(error.message || 'Không đọc được file MusicXML.');
  }
}

function loadJsonFile(file) {
  file.text().then((text) => {
    const data = JSON.parse(text);
    if (!Array.isArray(data.notes) || !Array.isArray(data.annotations) || !Number.isInteger(data.measures)) throw new Error('JSON không đúng định dạng sheet composer.');
    Object.assign(scoreState, data, { tool: 'note' });
    scoreState.measures = Math.max(1, Math.min(64, scoreState.measures));
    $('#score-title').value = scoreState.title || 'Bản nhạc mới';
    $('#score-composer').value = scoreState.composer || '';
    $('#score-tempo').value = scoreState.tempo || 100;
    $('#score-key').value = scoreState.key || 'C';
    setComposerTool('note');
    renderScore();
    toast('Đã mở bản nhạc JSON.');
  }).catch((error) => toast(error.message || 'Không mở được file JSON.'));
}

function setComposerTool(tool) {
  scoreState.tool = tool;
  document.querySelectorAll('[data-tool]').forEach((button) => button.classList.toggle('selected', button.dataset.tool === tool));
  $('#score-sheet').classList.toggle('annotation-cursor', tool !== 'note');
}

function switchView(view) {
  const isComposer = view === 'composer';
  $('#player-view').hidden = isComposer;
  $('#composer-view').hidden = !isComposer;
  document.querySelectorAll('.nav-item[data-view]').forEach((button) => button.classList.toggle('active', button.dataset.view === view));
  if (isComposer) renderScore();
}

loadStoredScore();
setComposerTool('note');
renderScore();
document.querySelectorAll('.nav-item[data-view]').forEach((button) => button.addEventListener('click', () => switchView(button.dataset.view)));
$('#score-sheet').addEventListener('pointerdown', beginScorePointer);
$('#score-sheet').addEventListener('pointermove', moveScorePointer);
$('#score-sheet').addEventListener('pointerup', (event) => finishScorePointer(event));
$('#score-sheet').addEventListener('pointercancel', (event) => finishScorePointer(event, true));
$('#score-sheet').addEventListener('click', addScoreItem);
document.querySelectorAll('[data-tool]').forEach((button) => button.addEventListener('click', () => setComposerTool(button.dataset.tool)));
['score-title', 'score-composer', 'score-tempo', 'score-key'].forEach((id) => $(`#${id}`).addEventListener('input', renderScore));
$('#score-key').addEventListener('change', renderScore);
$('#save-score').addEventListener('click', () => { saveScore(); renderScore(); });
$('#export-score-json').addEventListener('click', downloadJson);
$('#export-score-musicxml').addEventListener('click', exportMusicXml);
$('#import-score-musicxml').addEventListener('click', () => $('#score-musicxml-file').click());
$('#export-score-pdf').addEventListener('click', () => { renderScore(); window.print(); });
$('#add-measure').addEventListener('click', () => { scoreState.measures += 1; renderScore(); });
$('#clear-score').addEventListener('click', () => { scoreState.notes = []; scoreState.annotations = []; renderScore(); toast('Đã xóa các nốt và chú thích.'); });
$('#load-score-json').addEventListener('click', () => $('#score-json-file').click());
$('#score-json-file').addEventListener('change', (event) => event.target.files[0] && loadJsonFile(event.target.files[0]));
$('#score-musicxml-file').addEventListener('change', (event) => event.target.files[0] && importMusicXml(event.target.files[0]));
