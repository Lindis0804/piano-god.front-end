import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { pianoVoices } from '../src/features/player/pianoVoices.js';

test('every key and velocity selects exactly one Steinway recording', () => {
  const regions = pianoVoices.steinway.sfz.split('\n').filter(line => line.startsWith('<region>'))
    .map(line => Object.fromEntries(line.split(' ').slice(1).map(pair => pair.split('='))));
  const coverage = new Uint8Array(88 * 127);
  assert.equal(new Set(regions.map(region => region.sample)).size, 126);
  for (const region of regions) {
    for (let key = +region.lokey; key <= +region.hikey; key++) {
      for (let velocity = +region.lovel; velocity <= +region.hivel; velocity++) {
        coverage[(key - 21) * 127 + velocity - 1]++;
      }
    }
  }
  assert.ok(coverage.every(count => count === 1));
});

test('sfizz renders stereo after repeated bank switches without resending samples', async () => {
  // Use the shipped processor and real WASM with a minimal AudioWorklet host.
  const messages = [];
  let Processor;
  globalThis.sampleRate = 48000;
  globalThis.AudioWorkletProcessor = class {
    port = { postMessage: data => messages.push(data) };
  };
  globalThis.registerProcessor = (_, processor) => { Processor = processor; };
  await import('../sfizz/sfizz-processor.js');
  const player = new Processor();
  const send = data => player.port.onmessage({ data });
  const directory = new URL('../assets/steinway-b/', import.meta.url);
  let files = readdirSync(directory).filter(name => name.endsWith('.ogg')).map(name => ({
    name, bytes: new Uint8Array(readFileSync(new URL(name, directory))),
  }));
  for (const id of ['natural', 'steinway', 'retuned', 'steinway']) {
    const voice = pianoVoices[id];
    send({ type: 'text', sfz: voice.sfz, files: id === 'steinway' ? files : undefined });
    if (id === 'steinway') files = undefined;
    assert.deepEqual(messages.at(-1), { sfzLoaded: true, numRegions: voice.regions });
    const output = [[new Float32Array(128)], [new Float32Array(128)]];
    send({ type: 'note_on', number: 60, value: 100 / 127 });
    const peaks = [0, 0];
    for (let i = 0; i < 40; i++) {
      player.process([], output);
      output.forEach(([channel], index) => { peaks[index] = Math.max(peaks[index], ...channel); });
    }
    assert.ok(peaks.every(value => value > 0.001), id + ' missing audio');
    send({ type: 'note_off', number: 60, value: 0 });
  }
});
