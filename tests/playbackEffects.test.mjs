import assert from 'node:assert/strict';
import test from 'node:test';
import { autoPedalEvents, pedalValue, scaledVelocity } from '../src/features/player/playbackEffects.js';

test('velocity changes MIDI dynamics while preserving the Note On range', () => {
  assert.equal(scaledVelocity(0, 75), 0);
  assert.equal(scaledVelocity(0.8, 100), 0.8);
  assert.equal(scaledVelocity(115 / 127, 75), 86 / 127);
  assert.equal(scaledVelocity(118 / 127, 75), 89 / 127);
  assert.equal(scaledVelocity(1 / 127, 10), 1 / 127);
  assert.equal(scaledVelocity(118 / 127, 150), 1);
});

function attack(tick, ms, quarterMs = 500) {
  return Object.freeze({ kind: 'on', tick, ms, quarterMs });
}

test('auto pedal groups chords and skips empty beats, including after a tempo change', () => {
  const events = Object.freeze([
    attack(0, 0), attack(0, 0), attack(60, 250),
    attack(120, 500, 600), attack(420, 2000, 600),
  ]);
  assert.deepEqual(autoPedalEvents(events, 120).map(e => [e.ms, e.value]), [
    [0, 127], [475, 0], [500, 127], [1075, 0], [2000, 127], [2275, 0],
  ]);
});

test('auto pedal never adds events to a performance with CC64', () => {
  const events = [attack(0, 0), { kind: 'cc', note: 64, value: 80, ms: 130 }];
  assert.deepEqual(autoPedalEvents(events, 120), []);
});

test('mode changes use the current pedal state, including partial physical values', () => {
  const sources = { recorded: 93, automatic: 0, live: 34, manual: 127 };
  assert.equal(pedalValue('original', sources), 93);
  assert.equal(pedalValue('auto', sources), 93);
  assert.equal(pedalValue('manual', sources), 127);
  assert.equal(pedalValue('off', sources), 0);
  const automatic = { recorded: 0, automatic: 127, live: 34, manual: 0 };
  assert.equal(pedalValue('auto', automatic), 127);
  assert.equal(pedalValue('original', automatic), 34);
  assert.equal(pedalValue('manual', automatic), 34);
});
