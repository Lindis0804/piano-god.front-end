# Kiến trúc prototype

## Tổng quan

```text
Piano MIDI ── Web MIDI API ──┐
                             ├── src/main.js ── AudioWorklet message ── sfizz (WASM)
File .mid ── MIDI parser ────┘                                  │
                                                                └── Web Audio output
```

- `index.html`, `styles.css`: giao diện xám trắng theo phong cách piano.
- `src/main.js`: giao tiếp MIDI, bàn phím ảo, đọc file MIDI format 0/1, lập lịch note và điều khiển UI.
- `sfizz/`: checkout upstream `sfizz-webaudio`, bao gồm demo, adapter AudioWorklet và submodule sfizz C++.
- `sfizz/sfizz-processor.js`: nhận note-on, note-off, CC và gọi synthesizer trong AudioWorklet.
- `sfizz/build/sfizz.wasm.js`: artifact Emscripten cần build tại máy.
- `assets/fonts/`: font Averta dùng bởi giao diện và trang tài liệu HTML.
- `documents/`: hướng dẫn build, luồng dữ liệu, giới hạn và đề xuất bước tiếp.

Prototype hiện pin checkout upstream `sfizz-webaudio` tại commit `e29620b9e0720eb1eb48f225e4a2f7a9031b75b9`; submodule sfizz C++ ở commit `0b3aaa8cedb0d732fb15820db7eda2c841657d2d`.

## Luồng soạn sheet

1. Nút **Sheet composer** chuyển sang màn hình soạn mà không rời player.
2. Người dùng chọn trường độ, khóa Sol/tay phải hoặc khóa Fa/tay trái, loại nốt/dấu lặng và dấu hóa; nhấp vào vị trí trong khuông để đặt event vào ô nhịp/phách gần nhất.
3. Công cụ chú thích thêm text, mũi tên hoặc vòng tròn lên vị trí nhấp. Chú thích lưu theo ô nhịp, phách và độ lệch dọc trong hệ khuông.
4. Sheet được vẽ thành SVG, tự lưu trong localStorage. JSON lưu đầy đủ mô hình nội bộ; MusicXML 4.0 nhập/xuất phần score piano MVP để trao đổi với phần mềm ký âm.
5. Nút **Xuất PDF** mở hộp thoại Print của trình duyệt. Chọn “Save as PDF”.

Mô hình sự kiện nốt gồm `measure`, `beat`, `staff`, `step`, `duration`, `kind`, `accidental`. Chú thích gồm `type`, `measure`, `beat`, `offsetY`, `text`. MusicXML export tạo `score-partwise` với một piano part, hai staves và `divisions=4`; các nốt cùng thời điểm trong cùng khuông được viết thành chord, các đoạn bè chồng lấp được tách voice. Mô hình nội bộ vẫn giữ đơn giản; chưa mã hóa nhịp phức hợp, chùm ba, dotted notes, tie/slur hay các ký hiệu nâng cao.

## Luồng MIDI live

1. Người dùng bấm **Kết nối MIDI**; trình duyệt yêu cầu quyền MIDI.
2. `requestMIDIAccess()` liệt kê input. Các sự kiện Note On/Off được đổi thành message gửi tới AudioWorklet.
3. Control Change được gửi cho engine; CC64 cũng bật/tắt chỉ báo sustain trên UI.
4. sfizz render audio thành hai kênh output của AudioWorklet rồi Web Audio phát ra thiết bị âm thanh.

Web MIDI yêu cầu secure context. `localhost` được coi là môi trường phát triển an toàn; khi deploy cần HTTPS. Hỗ trợ trình duyệt không đồng đều, nên prototype ưu tiên Chrome desktop.

## Luồng phát file MIDI

1. File được đọc cục bộ trong trình duyệt; không upload lên server.
2. Parser đọc header/tracks, PPQN, tempo meta event, note và sustain CC.
3. Events được đổi thành thời điểm mili giây và phát bằng timer; thanh tiến trình và tempo slider phản ánh playback.
4. File format 0/1 được hỗ trợ ở mức thử nghiệm. Parser chưa phải thư viện MIDI đầy đủ và chưa xử lý hết mọi meta/system event.

## Luồng cấu hình tiếng

1. Nút chọn `.sfz` đọc nội dung văn bản.
2. App gửi SFZ string tới AudioWorklet.
3. `SfizzWrapper::loadSfzString` trong upstream nạp cấu hình cho engine.
4. Prototype chỉ tin cậy SFZ generator hoặc dữ liệu mẫu nhúng. Sample paths như `Samples/A4v1.flac` cần file system ảo chứa đúng các file mà browser build hiện chưa cung cấp.

## Ranh giới app / upstream

Ứng dụng riêng nằm ở root (`src`, `styles`, `documents`). Mã upstream được giữ nguyên trong `sfizz/` để tiện theo dõi nguồn, license, build flags và cập nhật. Nếu phải fork engine hoặc thêm support nạp sample, nên ghi patch riêng trong tài liệu và cân nhắc pin commit thay vì sửa âm thầm upstream.
