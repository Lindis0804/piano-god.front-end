//  Copyright 2021 Paul Ferrand

//  Permission is hereby granted, free of charge, to any person obtaining a 
//  copy of this software and associated documentation files (the "Software"), 
//  to deal in the Software without restriction, including without limitation 
//  the rights to use, copy, modify, merge, publish, distribute, sublicense, 
//  and/or sell copies of the Software, and to permit persons to whom the 
//  Software is furnished to do so, subject to the following conditions:
//
//  The above copyright notice and this permission notice shall be included in 
//  all copies or substantial portions of the Software.
//
//  THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS 
//  OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, 
//  FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE 
//  AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER 
//  LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING 
//  FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER 
//  DEALINGS IN THE SOFTWARE.

// This import must stay before the Emscripten module so the polyfill executes
// before its embedded-WASM decoder calls atob().
import './util/atob-polyfill.js';
import Module from './build/sfizz.wasm.js?v=salamander-lite-8';
import WASMAudioBuffer from './util/WASMAudioBuffer.js';

// Web Audio API's render block size
const NUM_FRAMES = 128;

class SfizzProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    // Register the processor before constructing the WASM module. If module
    // initialization fails at top level, registerProcessor() is never reached
    // and the main thread only sees the misleading "node name is not defined"
    // error. Keeping initialization here lets the processor report the real
    // failure through its port.
    this._synth = null;
    this._leftBuffer = null;
    this._rightBuffer = null;
    this._activeVoices = 0;
    this._mountedSamples = new Set();
    this.port.onmessage = this._handleMessage.bind(this);
    try {
      this._module = new Module();
      this._leftBuffer = new WASMAudioBuffer(this._module, NUM_FRAMES, 1, 1);
      this._rightBuffer = new WASMAudioBuffer(this._module, NUM_FRAMES, 1, 1);
      this.port.postMessage({ type: 'engine_ready' });
    } catch (error) {
      const message = error && error.message ? error.message : String(error);
      this.port.postMessage({ type: 'engine_error', message, stack: error?.stack || '' });
      console.error('sfizz WASM initialization failed:', error);
    }
  }

  process(inputs, outputs) {
    if (!this._synth) {
      for (const output of outputs) {
        for (const channel of output) channel.fill(0);
      }
      return true;
    }
    // Call the render function to fill the WASM buffer. Then clone the
    // rendered data to process() callback's output buffer.
    this._synth.render(this._leftBuffer.getPointer(), this._rightBuffer.getPointer(), NUM_FRAMES);
    outputs[0][0].set(this._leftBuffer.getF32Array());
    outputs[1][0].set(this._rightBuffer.getF32Array());
    const activeVoices = this._synth.numActiveVoices();
    if (activeVoices != this._activeVoices) {
      this.port.postMessage({ activeVoices: this._synth.numActiveVoices() });
      this._activeVoices = activeVoices;
    }
    return true;
  }

  _handleMessage(event) {
    const data = event.data;
    if (!this._synth && data.type !== 'text') return;
    switch (data.type) {
      case 'note_on':
        this._synth.noteOn(0, data.number, data.value);
        break;
      case 'note_off':
        this._synth.noteOff(0, data.number, data.value);
        break;
      case 'cc':
        this._synth.cc(0, data.number, data.value);
        break;
      case 'aftertouch':
        this._synth.aftertouch(0, data.value);
        break;
      case 'pitch_wheel':
        this._synth.pitchWheel(0, data.value);
        break;
      case 'text': {
        let sfzLoaded;
        try {
          if (data.files) {
            this._module.FS_createPath('/', 'SteinwayB', true, true);
            for (const { name, bytes } of data.files) {
              if (this._mountedSamples.has(name)) continue;
              this._module.FS_createDataFile('/SteinwayB', name, bytes, true, false, true);
              this._mountedSamples.add(name);
            }
          }
          // Hot reload can leave regions silent. Release old PCM and voice state,
          // keeping the WASM module and its compressed sample files mounted.
          this._synth?.delete();
          this._synth = null;
          this._synth = new this._module.SfizzWrapper(sampleRate);
          sfzLoaded = this._synth.load(data.sfz);
        } catch (error) {
          this.port.postMessage({ sfzLoaded: false, message: error.message });
          break;
        }
        const usedCCs = this._synth.usedCCs();
        for (let i = 0; i < usedCCs.size(); i++) {
          const cc = usedCCs.get(i);
          var ccLabel = this._synth.ccLabel(cc);
          // Default names
          if (ccLabel == '') {
            switch(cc) {
              case 7: ccLabel = 'Volume'; break;
              case 10: ccLabel = 'Pan'; break;
              case 11: ccLabel = 'Expression'; break;
            }              
          }

          const ccValue = this._synth.ccValue(cc);
          const ccDefault = this._synth.ccDefault(cc);
          this.port.postMessage({ cc: cc, label: ccLabel, value: ccValue, default: ccDefault });
        }
        usedCCs.delete();
        this.port.postMessage({ sfzLoaded, numRegions: this._synth.numRegions() });
        break;
      }
      case 'num_regions':
        this.port.postMessage({ numRegions: this._synth.numRegions() });
        break;
      case 'active_voices':
        this.port.postMessage({ activeVoices: this._synth.numActiveVoices() });
        break;
      default:
        console.log("Unknown message: ", event);
    }
  }
}

registerProcessor('sfizz-piano-v2', SfizzProcessor);
