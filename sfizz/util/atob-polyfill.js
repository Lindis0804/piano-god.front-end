// Some AudioWorkletGlobalScope implementations omit atob(). The generated
// Emscripten glue needs it to decode the embedded WebAssembly data URI.
if (typeof globalThis.atob !== 'function') {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

  globalThis.atob = (value) => {
    const input = String(value).replace(/[\t\n\f\r ]/g, '');
    const padding = input.endsWith('==') ? 2 : input.endsWith('=') ? 1 : 0;
    const outputLength = Math.floor((input.length * 3) / 4) - padding;
    const bytes = new Uint8Array(outputLength);
    let buffer = 0;
    let bits = 0;
    let outputIndex = 0;

    for (const character of input) {
      if (character === '=') break;
      const value = alphabet.indexOf(character);
      if (value < 0) throw new Error('Invalid base64 data in embedded WebAssembly.');
      buffer = (buffer << 6) | value;
      bits += 6;
      if (bits >= 8) {
        bits -= 8;
        if (outputIndex < bytes.length) bytes[outputIndex++] = (buffer >> bits) & 0xff;
      }
    }

    let binary = '';
    const chunkSize = 0x8000;
    for (let offset = 0; offset < bytes.length; offset += chunkSize) {
      binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
    }
    return binary;
  };
}

