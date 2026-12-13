# Cài đặt và chạy prototype

## Yêu cầu

- macOS, Python 3 và trình duyệt desktop Chromium (Chrome/Edge khuyến nghị).
- Emscripten SDK (`emcmake`, `emcc`) để biên dịch engine C++ thành WebAssembly.
- Kết nối Internet ở lần build đầu nếu cần tải công cụ/thư viện.

## 1. Build sfizz WebAudio

Mã upstream nằm trong `piano-god.front-end/sfizz/`. Repository upstream yêu cầu Emscripten SDK đã cài và đã activate trong terminal. Xem thêm README upstream tại [`../sfizz/README.md`](../sfizz/README.md).

Sau khi activate SDK, từ thư mục gốc project chạy:

```sh
npm run build:sfizz
```

Trong môi trường hiện tại, Emscripten 3.1.74 và CMake đã được cài tạm ở `/private/tmp/piano-god-emsdk`. Để build lại trong shell mới:

```sh
source /private/tmp/piano-god-emsdk/emsdk_env.sh
npm run build:sfizz
```

Build phải tạo file `sfizz/build/sfizz.wasm.js`. File này do Emscripten sinh ra, không commit vào git; `.gitignore` đã loại `sfizz/build/`.

Để tương thích với CMake 4 và Emscripten libc++ hiện tại, checkout upstream trong `sfizz/` có hai chỉnh sửa nhỏ: khai báo `cmake_minimum_required(VERSION 3.10)` và thay `std::from_chars` trong adapter bằng vòng lặp đọc số. Các chỉnh sửa nằm trong [`../sfizz/CMakeLists.txt`](../sfizz/CMakeLists.txt) và [`../sfizz/sfizz_webaudio.cpp`](../sfizz/sfizz_webaudio.cpp).

## 2. Chạy web app

Từ thư mục `piano-god.front-end/`:

```sh
npm run dev
```

Hoặc chạy trực tiếp `python3 -m http.server 8000`.

Mở <http://localhost:8000>. Web Audio chỉ được khởi tạo sau thao tác nhấn nút **Bật audio**. Nếu build chưa có, UI vẫn mở nhưng player sẽ báo thiếu WebAssembly artifact.

## 3. Thử phát tiếng

1. Build engine một lần bằng `npm run build:sfizz`, rồi nhấn **Bật audio**.
2. Dùng bàn phím ảo hoặc hàng phím máy tính `A W S E D F T G Y H U J K`.
3. Nạp MIDI qua nút **Tải file MIDI**, rồi bấm **Phát MIDI**.
4. Để thu MIDI live, cắm đàn có USB-MIDI, nhấn **Kết nối MIDI** và cấp quyền cho trình duyệt.
5. Preset Salamander Lite được nhúng cùng build: 30 sample roots, một velocity layer. Chọn **Natural** hoặc **Retuned** trong card SFZ instrument. File `.sfz` tự tải lên vẫn chỉ hỗ trợ generator hoặc sample đã nhúng; sample file rời chưa được nạp từ UI.

## Lỗi thường gặp

| Hiện tượng | Cách xử lý |
|---|---|
| “Chưa có WebAssembly build” | Kiểm tra `sfizz/build/sfizz.wasm.js`; build lại bằng Emscripten. |
| Không nghe tiếng | Nhấn Bật audio, kiểm tra output của máy, giảm/mở volume; xem Console trong DevTools. |
| Không thấy piano MIDI | Thử Chrome desktop, kiểm tra cáp/driver và bật MIDI trước khi nhấn Kết nối MIDI. |
| Module báo lỗi khi tải | Đảm bảo chạy qua `http://localhost`, không mở `index.html` bằng `file://`. |
| MIDI không phát đúng | Prototype hỗ trợ MIDI format 0/1 với PPQN; chưa hỗ trợ time division SMPTE, tempo ramp hoặc mọi loại meta event. |

## Dọn dẹp

Dừng web server bằng `Ctrl+C`. Xóa thư mục `sfizz/build/` nếu muốn build lại sạch; thư mục đó chỉ chứa artifact sinh tự động.
