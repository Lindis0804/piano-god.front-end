# Phạm vi, giới hạn và bước phát triển tiếp

## Những gì prototype làm được sau khi build WebAssembly

- Phát tiếng synth qua sfizz WebAudio từ bàn phím ảo, bàn phím máy tính và MIDI input trực tiếp.
- Đọc file Standard MIDI format 0/1, xem số track, note events và thời lượng; phát, dừng và thay đổi tempo.
- Gửi Note On/Off và CC tới sfizz, trong đó có sustain CC64.
- Nạp một file cấu hình SFZ đơn giản để thử.

## Những gì chưa làm

- **Salamander Lite.** Prototype nhúng 30 sample sustain `v8` (~44 MB) ở một velocity layer và ánh xạ chúng lên dải piano 88 phím. Danh sách chọn có hai biến thể từ SFZ gốc: Natural (cao độ không dịch) và Retuned (giữ lại các giá trị tuning theo từng sample root). Bản đầy đủ có 641 sample files (~1.4 GB), nhiều lớp velocity, release/pedal/resonance và một số ARIA extensions; các phần đó chưa được tích hợp. Bản Lite có attribution/license trong `sfizz/assets/salamander-lite/`.
- **Steinway B.** Dùng 42 nốt gốc, mỗi nốt có 3 mức lực phím. Mẫu ngân tối đa 10 giây, ngắn hơn ở quãng cao. CC64 điều khiển sustain của sfizz. Chưa dùng bản thu đạp pedal hoặc tiếng nhả phím riêng.
- Chưa nhập trực tiếp `.zip`/thư mục sound bank; chưa quản lý thư viện do người dùng tải lên.
- Chưa xuất MIDI đã chỉnh sửa, WAV hoặc MP4.
- Trình soạn sheet hiện là MVP SVG riêng: cố định nhịp 4/4, một hệ khuông piano mỗi 4 ô nhịp, hỗ trợ vài trường độ và dấu hóa cơ bản. Có import/export MusicXML 4.0 `score-partwise`, nhưng chưa hỗ trợ `.mxl`, `score-timewise`, nhiều part, nhịp khác 4/4, dotted notes, tuplets, tie/slur, dynamics, articulations hay dàn trang nhiều trang.
- MIDI parser là mã prototype; chưa có support mọi loại MIDI event, SMPTE timing, tempo ramp, markers, lyric, program change và định tuyến track/channel.
- Chưa có backend, đăng nhập, lưu buổi luyện tập hoặc upload lên cloud. Các file MIDI đọc ở local browser.

## Rủi ro kỹ thuật

1. **Bộ nhớ và tải lâu:** bản Lite nhúng khoảng 44 MB sample và cấp trước 512 MB WebAssembly heap để tránh tăng trưởng heap khi sfizz giải mã sample. Bản phân phối thật nên tách sample thành gói tải riêng và đo RAM, thời gian khởi tạo, giới hạn thiết bị.
2. **Khả năng tương thích SFZ:** cần kiểm tra từng opcode Salamander với bản WebAssembly engine; hỗ trợ SFZ chung không đồng nghĩa hỗ trợ toàn bộ ARIA extensions.
3. **Độ trễ và nhịp playback:** prototype dùng browser timers làm lịch phát MIDI; triển khai production nên chuyển lịch sự kiện sang clock/audio timeline của AudioWorklet để giảm jitter.
4. **Vòng đời upstream:** `sfizz-webaudio` là repository prototype. Pin revision, review dependencies/licenses và có kế hoạch build/maintain WASM trước khi dùng trong sản phẩm.
5. **License sound bank:** nếu phân phối hoặc host Salamander trên server, giữ attribution/license kèm theo và xác minh điều kiện dùng phù hợp với sản phẩm.

## Lộ trình kỹ thuật đề xuất

### P0 · Làm cho prototype chạy

- Cài Emscripten, build `sfizz/build/sfizz.wasm.js`.
- Xác nhận generator test phát được, sau đó test live MIDI và một vài file MIDI.
- Ghi commit chính xác của upstream/submodule và lưu log build.

### P1 · Thử Salamander cục bộ

- Mở rộng preset Lite bằng cách giữ sample files trong Emscripten virtual FS.
- Chọn cách nạp: preload khi build, nạp file có giới hạn, hoặc service worker/cache riêng; đo dung lượng bộ nhớ và độ trễ.
- Lập bảng opcode Salamander đang dùng, kiểm tra opcode nào được bản sfizz WASM hỗ trợ.
- Không upload âm thanh sound bank lên production trước khi hoàn thành kiểm tra license, security và tải.

### P2 · Nâng cấp playback

- Dùng parser MIDI được duy trì tốt hoặc hoàn thiện kiểm thử cho tempo map, channel/track, sustain và nhiều track.
- Đưa event scheduling vào AudioWorklet hoặc scheduler dựa trên `AudioContext.currentTime`.
- Thêm MIDI export; sau đó render audio và ghép video MP4 ở backend để giữ đồng bộ AV.

### P3 · Nâng cấp soạn nhạc

- Mở rộng MusicXML đầy đủ hơn và dùng notation renderer chuyên dụng; giữ annotation neo theo measure/beat/note; hoàn thiện PDF với dàn trang nhiều hệ/khuông.

## Nguồn tham khảo

- [sfizz WebAudio README và cách build](https://github.com/sfztools/sfizz-webaudio)
- [SalamanderGrandPiano README / compatibility notes](https://github.com/sfzinstruments/SalamanderGrandPiano)
- [MDN Web MIDI API](https://developer.mozilla.org/en-US/docs/Web/API/Web_MIDI_API)
- [MDN AudioWorklet](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API/Using_AudioWorklet)
