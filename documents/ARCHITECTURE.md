# Kiến trúc ứng dụng Piano God

Ứng dụng dùng React làm lớp giao diện và Vite làm dev server/build tool. Mã được chia theo tính năng để các phần player và sheet composer có thể phát triển độc lập.

## Cấu trúc thư mục

```text
src/
├── main.jsx                         # Khởi tạo React root
├── app.css                          # Style của application shell
├── shared/
│   └── toast.js                     # Thông báo dùng chung
└── features/
    ├── player/
    │   ├── PlayerFeature.jsx        # Component, ref và lifecycle player
    │   ├── PlayerView.jsx           # Giao diện player
    │   └── playerController.js      # MIDI, bàn phím, Web Audio và SFZ
    └── composer/
        ├── ComposerView.jsx       # Giao diện sheet composer
        └── composerController.js   # Mô hình sheet, SVG, MusicXML và lưu trữ
```

Các thư mục gốc khác:

- `index.html`: trang HTML tối thiểu để mount React.
- `styles.css`: design system và style cho player/composer.
- `vite.config.js`: cấu hình React/Vite và chép runtime của sfizz vào bản build.
- `sfizz/`: mã nguồn và WebAudio adapter của sfizz, được giữ riêng khỏi mã ứng dụng.
- `assets/`: font và tài sản tĩnh.

## Ranh giới giữa React và engine

`App` quản lý điều hướng giữa hai feature view. Mỗi feature có component JSX riêng. Component sở hữu ref và lifecycle; controller nhận root element sau khi React render xong. Controller chỉ truy vấn DOM trong feature của nó; các API bắt buộc phải imperative như AudioWorklet và SVG được giữ trong controller tương ứng. Controller giữ các tác vụ cần API trình duyệt hoặc tương tác SVG chi tiết: audio chỉ được khởi tạo sau thao tác của người dùng, MIDI được đọc/lập lịch trong trình duyệt, còn sheet được vẽ và lưu tại chỗ.

Cách chia này cô lập mã theo tính năng và là bước chuyển để đưa state tương tác dần vào React hooks/components. Khi bổ sung tính năng mới, đặt UI trong feature tương ứng; các hàm dùng chung như thông báo nên nằm trong `shared/`. Tránh đặt logic feature mới vào `main.jsx`.

## Chạy và build

```sh
npm install
npm run dev
```

Mở địa chỉ Vite in ra ở terminal (mặc định `http://localhost:8000`). Để build giao diện:

```sh
npm run build
npm run preview
```

SFizz cần artifact WebAssembly được build riêng bằng `npm run build:sfizz` theo [SETUP.md](./SETUP.md). `vite.config.js` chép `sfizz-processor.js`, `sfizz-node.js`, tiện ích và artifact `sfizz/build/` vào `dist/sfizz/` khi có sẵn.

## Luồng dữ liệu chính

### Phát MIDI

```text
MIDI file / đàn MIDI / bàn phím ảo
                ↓
      playerController.js (velocity, pedal CC64)
                ↓
       sfizz AudioWorklet
                ↓
   Trộn tín hiệu gốc và reverb stereo
                ↓
        Web Audio output
```

`SoundControls.jsx` hiển thị các điều khiển. `playbackEffects.js` điều chỉnh lực trước khi gửi Note On, tạo sự kiện pedal riêng cho file thiếu CC64 và trộn reverb bằng ConvolverNode. Bản gốc và lịch pedal bổ sung được tách riêng để có thể đổi chế độ khi phát. Phím ảo và đàn MIDI trực tiếp dùng chung đường âm thanh.

### Bộ tiếng piano

`src/features/player/pianoVoices.js` lưu các lựa chọn và ánh xạ SFZ. Salamander dùng mẫu có sẵn trong WASM. Vite đóng gói Steinway B thành các URL Ogg riêng. Trình duyệt chỉ tải mẫu Steinway khi bật âm thanh với bộ này hoặc chuyển sang bộ này. Mỗi lần có tối đa 8 yêu cầu song song.

Controller chuyển các bộ đệm qua MessagePort. Worklet giữ mẫu nén trong hệ thống file của Emscripten cho cả phiên, giải phóng bộ phát cũ rồi khởi tạo lại SfizzWrapper để tránh giữ hai bộ PCM cùng lúc. Controller chờ sfizz xác nhận số vùng trước khi bắt đầu phát MIDI. Hai đầu ra mono của node được ghép thành tín hiệu stereo.

### Soạn sheet

```text
Điều khiển người dùng
          ↓
 composerController.js
          ↓
 mô hình note/annotation
          ↓
 SVG sheet ↔ localStorage / JSON / MusicXML / print PDF
```

Dữ liệu MIDI, audio và sheet ở nguyên trong trình duyệt trong prototype này.
