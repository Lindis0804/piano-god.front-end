import { toast } from '../../shared/toast.js';

let rootElement;
const $ = (selector) => rootElement.querySelector(selector);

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
  rootElement.querySelectorAll('[data-tool]').forEach((button) => button.classList.toggle('selected', button.dataset.tool === tool));
  $('#score-sheet').classList.toggle('annotation-cursor', tool !== 'note');
}



let initialized = false;

export function initializeComposer(element) {
  if (initialized || !element) return;
  rootElement = element;
  initialized = true;
  loadStoredScore();
  setComposerTool('note');
  renderScore();
  $('#score-sheet').addEventListener('pointerdown', beginScorePointer);
  $('#score-sheet').addEventListener('pointermove', moveScorePointer);
  $('#score-sheet').addEventListener('pointerup', (event) => finishScorePointer(event));
  $('#score-sheet').addEventListener('pointercancel', (event) => finishScorePointer(event, true));
  $('#score-sheet').addEventListener('click', addScoreItem);
  rootElement.querySelectorAll('[data-tool]').forEach((button) => button.addEventListener('click', () => setComposerTool(button.dataset.tool)));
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
}
