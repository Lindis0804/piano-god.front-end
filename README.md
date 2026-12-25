# Piano God Front-end prototype

Prototype React + Vite phát MIDI trực tiếp bằng [sfizz WebAudio](https://github.com/sfztools/sfizz-webaudio). Mã upstream được giữ tách biệt trong thư mục [`sfizz/`](./sfizz/); ứng dụng và tài liệu ở thư mục gốc.

## Tính năng trong prototype

- Bàn phím ảo, phím máy tính và nhận sự kiện từ đàn MIDI qua Web MIDI API.
- Đọc MIDI Standard Format 0/1, hiển thị số track/nốt/thời lượng, phát và đổi tốc độ.
- Chọn bộ tiếng trong **Tiếng đàn → Bộ tiếng piano**. Salamander Lite Natural là mặc định, bên cạnh Retuned và Steinway B Grand Piano (126 mẫu stereo, 3 mức lực phím).
- Chỉnh velocity, reverb stereo và sustain pedal khi nghe. Nút **Ấm và mềm** đặt velocity 75%, reverb 20% và thêm pedal theo nhịp cho file thiếu CC64. **Đặt lại** khôi phục thông số gốc.
- Nạp văn bản cấu hình `.sfz` cho generator hoặc sample nhúng.
- Hiển thị số region và số voice do sfizz báo về.
- Soạn sheet piano prototype với grand staff (khóa Sol/Fa), nốt, dấu lặng, trường độ, tempo và hóa biểu cơ bản.
- Thêm chú thích chữ, mũi tên, vòng tròn; tự lưu localStorage, xuất/mở JSON và in ra PDF.
- Nhập và xuất MusicXML 4.0 không nén cho bản piano hai khuông.
- Giao diện piano xám trắng, font Averta Std CY.

## Khởi chạy

Cài dependencies và chạy dev server:

```sh
npm install
npm run dev
```

Mở địa chỉ Vite in ra ở terminal (mặc định <http://localhost:8000>). Trước khi phát tiếng, build engine theo [`documents/SETUP.md`](./documents/SETUP.md). Cần thao tác “Bật audio” trước để trình duyệt cho phép khởi tạo âm thanh. Kết nối MIDI trực tiếp cần trình duyệt hỗ trợ Web MIDI; nên thử Chrome desktop.

## Tài liệu

- [Hướng dẫn cài đặt và build engine](./documents/SETUP.md)
- [Kiến trúc React và luồng dữ liệu](./documents/ARCHITECTURE.md)
- [Hướng dẫn trình soạn sheet](./documents/SHEET_COMPOSER.md)
- [Phạm vi, giới hạn và việc cần làm tiếp](./documents/LIMITATIONS.md)
- [Thư viện và tài sản bên thứ ba](./documents/THIRD_PARTY.md)
- [Trang mục lục tài liệu](./documents/index.html)

## Lưu ý

Đây là prototype. Bản Lite dùng 30 sample sustain của Salamander ở một velocity layer; đây chưa phải toàn bộ soundbank và không gồm các lớp pedal, release, resonance hay toàn bộ mở rộng ARIA. Xem [LIMITATIONS](./documents/LIMITATIONS.md) trước khi đánh giá chất lượng tiếng đàn.
