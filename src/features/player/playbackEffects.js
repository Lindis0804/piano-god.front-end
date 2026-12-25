// Input and output use sfizz's normalized range. Never turn a Note On into Note Off.
export function scaledVelocity(value, percent) {
  if (value <= 0) return 0;
  if (percent === 100) return value;
  return Math.min(127, Math.max(1, Math.round(value * 127 * percent / 100))) / 127;
}

// Use one short pedal stroke per occupied quarter note. Leave a gap before the
// next beat to clear the old harmony. The file events remain untouched.
export function autoPedalEvents(events, ppqn) {
  if (events.some(event => event.kind === 'cc' && event.note === 64)) return [];
  const strokes = [];
  let lastBeat = -1;
  for (const event of events) {
    if (event.kind !== 'on') continue;
    const beat = Math.floor(event.tick / ppqn);
    if (beat === lastBeat) continue;
    lastBeat = beat;
    const remaining = 1 - (event.tick % ppqn) / ppqn;
    const duration = Math.min(1500, event.quarterMs * remaining) - 25;
    if (duration < 40) continue;
    // A tempo change within a beat can bring the next attack forward.
    const previousUp = strokes.at(-1);
    if (previousUp) previousUp.ms = Math.min(previousUp.ms, event.ms - 25);
    strokes.push({ kind: 'auto', ms: event.ms, value: 127 },
      { kind: 'auto', ms: event.ms + duration, value: 0 });
  }
  return strokes;
}

export function pedalValue(mode, { recorded, automatic, live, manual }) {
  switch (mode) {
    case 'off': return 0;
    case 'manual': return Math.max(live, manual);
    case 'auto': return Math.max(live, recorded, automatic);
    default: return Math.max(live, recorded);
  }
}

// A stereo room impulse with a short pre-delay and damped high frequencies.
// Build it once per AudioContext, independently of the selected instrument.
function roomImpulse(context) {
  const rate = context.sampleRate;
  const buffer = context.createBuffer(2, Math.ceil(rate * 2.2), rate);
  for (let channel = 0; channel < 2; channel++) {
    const output = buffer.getChannelData(channel);
    const start = Math.round(rate * (0.018 + channel * 0.002));
    let filtered = 0;
    for (let i = start; i < output.length; i++) {
      const time = (i - start) / rate;
      filtered += (Math.random() * 2 - 1 - filtered) * (0.55 / (1 + 2 * time));
      output[i] = filtered * Math.min(1, time / 0.012) * Math.exp(-3.25 * time);
    }
  }
  return buffer;
}

export function connectReverb(context, input, output, percent) {
  const dry = context.createGain();
  const wet = context.createGain();
  const room = context.createConvolver();
  room.buffer = roomImpulse(context);
  input.connect(dry).connect(output);
  input.connect(room).connect(wet).connect(output);
  function setMix(amount, immediate = false) {
    const mix = amount / 100;
    const adjust = (param, level) => {
      if (immediate) param.value = level;
      else param.setTargetAtTime(level, context.currentTime, 0.015);
    };
    adjust(dry.gain, 1 - mix * 0.4);
    adjust(wet.gain, mix * 1.4);
  }
  setMix(percent, true);
  return setMix;
}
