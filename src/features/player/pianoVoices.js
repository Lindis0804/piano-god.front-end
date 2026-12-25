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

// VCSL NoSus Close has 42 whole-tone roots, A#0 to G#7, in three dynamics.
const steinwayRoots = Array.from({ length: 42 }, (_, i) => 22 + 2 * i);
const dynamics = [[2, 1, 50], [3, 51, 92], [4, 93, 127]];
const samples = steinwayRoots.flatMap((root) =>
  dynamics.map(([layer, low, high]) => ({ root, low, high, name: `${root}-${layer}.ogg` }))
);

function createSteinwaySfz() {
  return [
    '<control> default_path=/SteinwayB/',
    '<global> amp_veltrack=82',
    ...samples.map(({ root, low, high, name }) => {
      const from = root === 22 ? 21 : root;
      const to = root === 104 ? 108 : root + 1;
      const release = root >= 88 ? 1.6 : 0.55;
      return `<region> sample=${name} lokey=${from} hikey=${to} pitch_keycenter=${root} lovel=${low} hivel=${high} ampeg_release=${release}`;
    }),
  ].join('\n');
}

export const pianoVoices = {
  natural: {
    name: 'Salamander Lite · Natural',
    detail: '30 mẫu · 1 mức lực phím',
    description: 'Yamaha C5 với cao độ tự nhiên của bản thu gốc.',
    sfz: createSalamanderSfz('natural'),
    regions: 30,
  },
  retuned: {
    name: 'Salamander Lite · Retuned',
    detail: '30 mẫu · 1 mức lực phím',
    description: 'Yamaha C5 với cao độ được tinh chỉnh riêng cho từng mẫu.',
    sfz: createSalamanderSfz('retuned'),
    regions: 30,
  },
  steinway: {
    name: 'Steinway B · Grand Piano',
    detail: '126 mẫu stereo · 3 mức lực phím',
    description: 'Bản thu cận đàn từ VCSL. Thử đánh nhẹ, vừa và mạnh để nghe sự thay đổi âm sắc. Lần đầu tải khoảng 19 MB.',
    sfz: createSteinwaySfz(),
    regions: samples.length,
  },
};

export async function fetchSteinwaySamples(report) {
  // Vite emits hashed URLs in production. Importing the URLs does not download the audio.
  const urls = import.meta.glob('../../../assets/steinway-b/*.ogg', { eager: true, query: '?url', import: 'default' });
  const pending = samples.values();
  const files = [];
  const controller = new AbortController();
  async function worker() {
    for (const { name } of pending) {
      const url = urls[`../../../assets/steinway-b/${name}`];
      if (!url) throw new Error(`Thiếu mẫu ${name}`);
      const response = await fetch(url, { signal: controller.signal });
      if (!response.ok) throw new Error(`HTTP ${response.status} khi tải ${name}`);
      const bytes = new Uint8Array(await response.arrayBuffer());
      if (String.fromCharCode(...bytes.subarray(0, 4)) !== 'OggS') throw new Error(`Mẫu ${name} không hợp lệ`);
      files.push({ name, bytes });
      report(files.length, samples.length);
    }
  }
  try {
    await Promise.all(Array.from({ length: 8 }, worker));
    return files;
  } catch (error) {
    controller.abort();
    throw error;
  }
}
