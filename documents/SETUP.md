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

Mở <http://localhost:8000>. Bấm **Bật audio**, **Kết nối MIDI** hoặc **Phát MIDI** để khởi tạo Web Audio. Nếu build chưa có, UI vẫn mở nhưng player sẽ báo thiếu WebAssembly artifact.

## 3. Thử phát tiếng

1. Build engine một lần bằng `npm run build:sfizz`, rồi nhấn **Bật audio**.
2. Dùng bàn phím ảo hoặc hàng phím máy tính `A W S E D F T G Y H U J K`.
3. Nạp MIDI qua nút **Tải file MIDI**, rồi bấm **Phát MIDI**.
4. Để thu MIDI live, cắm đàn có USB-MIDI, nhấn **Kết nối MIDI** và cấp quyền cho trình duyệt.
5. Trong **Tiếng đàn → Bộ tiếng piano**, chọn **Steinway B · Grand Piano**. Khi bật audio lần đầu với bộ này, chờ tải xong 126 mẫu (khoảng 19 MB) và đợi chỉ số SFZ regions hiển thị 126. Hai lựa chọn Salamander Lite vẫn dùng 30 mẫu có sẵn.
6. Khi đang phát, đổi tiếng sẽ dừng bản nhạc. Bấm **Phát MIDI** để nghe lại từ đầu. Thử cùng một nốt với lực phím khác nhau trên đàn USB-MIDI để so sánh ba sắc thái của Steinway B.
7. File `.sfz` tự tải lên hỗ trợ generator hoặc mẫu có sẵn trong engine. Trình chọn file chưa nhập được thư mục mẫu riêng.

## 4. Điều chỉnh âm thanh

Bạn có thể kéo thanh trượt hoặc nhập số nguyên trong ô phần trăm của Velocity, Reverb và Tempo. Nhấn Enter hoặc rời ô để xác nhận. Giá trị ngoài phạm vi được đưa về giới hạn gần nhất. Ô trống lấy lại giá trị hiện tại của thanh trượt. Tempo từ 50% đến 150% áp dụng khi bấm **Phát MIDI** lần tiếp theo.

Các thiết lập dưới bàn phím áp dụng ngay trong phiên nghe và giữ nguyên file MIDI. **Ấm và mềm** đặt velocity 75%, reverb 20% và pedal tự động. Dùng **Đặt lại** để so sánh với velocity 100%, reverb 0% và pedal theo MIDI, kể cả khi đang phát.

- **Velocity** từ 10% đến 150% nhân lực của từng nốt mới từ file, đàn MIDI hoặc bàn phím ảo. Kết quả được giới hạn trong khoảng 1–127. Với Steinway B, thay đổi lực có thể chuyển sang lớp mẫu khác. Chẳng hạn 115 và 118 trở thành 86 và 89 ở mức 75%.
- **Reverb** từ 0% đến 100% điều chỉnh độ vang phòng stereo. Mức 0% giữ nguyên tín hiệu trực tiếp.

| Sustain pedal | Cách hoạt động |
|---|---|
| Theo MIDI (CC64) | Mặc định dùng tín hiệu trong file và từ đàn MIDI. |
| Tự động khi thiếu CC64 | Nếu file đã có CC64, giữ nguyên pedal. Với file thiếu CC64, đạp từ nốt đầu tiên trong mỗi khoảng một nốt đen và nhả trước khoảng kế tiếp. Đây là quy tắc theo nhịp, chưa nhận diện hợp âm. Khi chơi trực tiếp, dùng pedal thật. |
| Thủ công | Bỏ qua CC64 trong file. Sau khi bật audio, giữ nút **Giữ pedal**, phím cách hoặc pedal thật, rồi thả để nhả. |
| Tắt pedal | Bỏ qua mọi nguồn sustain. Reverb vẫn hoạt động theo thanh chỉnh riêng. |

Đèn xanh cho biết pedal đang giữ tiếng. Khi dừng bản nhạc hoặc đổi bộ tiếng, ứng dụng nhả pedal. Nếu đoạn chạy nhanh bị lẫn tiếng, thử chuyển sang **Thủ công** và nhả pedal khi hợp âm đổi.

Sau khi build sfizz, chạy `node --test tests/*.test.mjs` với Node.js 22.12+ để kiểm tra bộ tiếng và cách xử lý velocity, pedal.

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
