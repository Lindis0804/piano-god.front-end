import { cp, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const projectRoot = process.cwd();
const sfizzRuntimeFiles = [
  ['sfizz/sfizz-processor.js', 'sfizz/sfizz-processor.js'],
  ['sfizz/sfizz-node.js', 'sfizz/sfizz-node.js'],
  ['sfizz/util', 'sfizz/util'],
  ['sfizz/build/sfizz.wasm.js', 'sfizz/build/sfizz.wasm.js'],
];

function copySfizzRuntime() {
  return {
    name: 'copy-sfizz-web-audio-runtime',
    apply: 'build',
    async closeBundle() {
      const outputRoot = resolve(projectRoot, 'dist');
      for (const [source, destination] of sfizzRuntimeFiles) {
        try {
          const target = resolve(outputRoot, destination);
          await mkdir(dirname(target), { recursive: true });
          await cp(resolve(projectRoot, source), target, { recursive: true });
        } catch (error) {
          if (error.code !== 'ENOENT') throw error;
        }
      }
      await mkdir(resolve(outputRoot, 'sfizz'), { recursive: true });
    },
  };
}

export default defineConfig({
  publicDir: false,
  plugins: [react(), copySfizzRuntime()],
});
