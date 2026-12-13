# Hướng dẫn trình soạn sheet

Mở web prototype rồi chọn **Sheet composer** ở thanh bên. Trình soạn này tập trung vào việc ghi nhanh giai điệu và chú thích học tập; chưa thay thế phần mềm dàn trang bản nhạc chuyên nghiệp.

## Tạo sheet

1. Điền tên bản nhạc, người soạn/nguồn, tempo và hóa biểu.
2. Chọn trường độ: nốt tròn (4 phách), nốt trắng (2), nốt đen (1), móc đơn (1/2), móc kép (1/4).
3. Chọn khóa Sol cho tay phải hoặc khóa Fa cho tay trái.
4. Chọn nốt nhạc hoặc dấu lặng, rồi chọn dấu hóa theo hóa biểu, bình, thăng hoặc giáng.
5. Bấm vị trí trên khuông tương ứng. Nốt được đặt vào phách gần nhất theo độ chia của trường độ.
6. Dùng **Thêm ô nhịp** để mở rộng bản nhạc. Bản nhạc hiển thị tối đa 4 ô nhịp trên một hệ grand staff rồi chuyển sang hệ tiếp theo.

Hóa biểu hỗ trợ các major key từ 7 giáng đến 7 thăng; cùng hóa biểu cũng dùng được cho relative minor. Dấu hóa theo hóa biểu được phản ánh trong tên cao độ của nốt; prototype chưa dàn bộ ký hiệu hóa biểu theo quy tắc khắc nhạc chuẩn.

## Chú thích

- **Chữ:** nhập nội dung vào ô “Nội dung ghi chú”, chọn công cụ Chữ rồi bấm lên sheet để đặt hộp chữ. Kéo hộp chữ để di chuyển tự do. Ví dụ: `Vòng hòa âm: Am – E – Am` hoặc `Chủ đề xuất hiện ở đây`.
- **Mũi tên:** chọn công cụ Mũi tên, nhấn tại điểm bắt đầu rồi kéo đến điểm kết thúc.
- **Khoanh:** chọn công cụ Khoanh, bấm vùng cần đánh dấu.

Chú thích chữ được lưu theo tọa độ trên trang và kèm vị trí ô nhịp/phách gần nhất để xuất MusicXML. Mũi tên lưu điểm đầu/cuối trên trang. Vòng tròn vẫn neo theo ô nhịp/phách. Rà soát lại bố cục trước khi in.

## Lưu, mở và xuất

- Sheet tự lưu trong `localStorage` của trình duyệt trên thiết bị hiện tại; **Lưu bản nhạc** ghi lại ngay.
- **Tải JSON** tải cấu trúc bản nhạc để sao lưu/chia sẻ.
- **Mở bản nhạc JSON** nạp lại file đã xuất.
- **Tải MusicXML** xuất bản nhạc piano thành MusicXML 4.0 dạng XML không nén (`.musicxml`), có tên bài, người soạn, tempo, hóa biểu, hai staff, nốt/dấu lặng, cao độ, trường độ và dấu hóa.
- **Mở MusicXML** nhập tệp `.musicxml` hoặc `.xml`. Hiện hỗ trợ `score-partwise` và chỉ nhập part đầu tiên; file `.mxl` (MusicXML nén), `score-timewise`, nhịp khác 4/4, tuplets, dotted notes và các ký hiệu ngoài mô hình MVP chưa được giữ chính xác.
- Chú thích chữ được xuất thành MusicXML direction để phần mềm ký âm khác có thể hiển thị. Mũi tên/vòng tròn được ghi thêm trong `miscellaneous-field` riêng của Piano God để app này khôi phục; ứng dụng khác có thể bỏ qua metadata riêng này.
- **Xuất PDF** mở hộp thoại in của trình duyệt. Chọn máy in **Save as PDF** hoặc **Lưu thành PDF**. Trong layout in, panel công cụ và giao diện player sẽ được ẩn.

## Xóa và chỉnh sửa

- **Xóa toàn bộ nốt** xóa cả nốt/dấu lặng và chú thích trong sheet đang mở.
- Prototype hiện chưa có undo/redo, chọn/xóa từng đối tượng, kéo thả đổi cao độ hay sửa trực tiếp thời lượng sau khi đặt.
- Có thể bắt đầu lại bằng cách xóa sheet và chỉnh tiêu đề; dữ liệu được lưu tự động vào cùng localStorage key.

## Ý nghĩa trường dữ liệu JSON

| Trường | Ý nghĩa |
|---|---|
| `title`, `composer` | Tên bản nhạc và người soạn/nguồn. |
| `tempo`, `key` | Tempo BPM và hóa biểu đang chọn. |
| `measures` | Số ô nhịp 4/4. |
| `notes[].measure` | Số thứ tự ô nhịp, bắt đầu từ 0 trong JSON. |
| `notes[].beat` | Vị trí phách trong ô nhịp, từ 0 đến gần 4. |
| `notes[].staff` | `treble` (khóa Sol) hoặc `bass` (khóa Fa). |
| `notes[].step` | Bậc diatonic tuyệt đối dùng để đặt notehead lên dòng/khe của khuông. |
| `notes[].duration` | Trường độ tính theo số phách: 4, 2, 1, 0.5 hoặc 0.25. |
| `notes[].kind` | `note` hoặc `rest`. |
| `notes[].accidental` | `key`, `natural`, `sharp` hoặc `flat`. |
| `annotations[]` | Chú thích có loại, ô nhịp/phách neo, độ lệch dọc và nội dung chữ nếu có. |

JSON là định dạng lưu nội bộ của prototype. MusicXML là định dạng trao đổi score; MusicXML 4.0 là chuẩn mở dành cho trao đổi bản nhạc giữa các ứng dụng ký âm, nhưng prototype chỉ triển khai phần cần thiết cho mô hình hiện tại. PDF là đầu ra hình ảnh để đọc/in, không giữ dữ liệu nốt chỉnh sửa được. Tham khảo [MusicXML 4.0 cho developers](https://www.musicxml.com/for-developers/) và [MusicXML XSD](https://www.musicxml.com/for-developers/musicxml-xsd/).

## Dự án tham khảo

- [SymphoniaIO/web-musicxml-editor](https://github.com/SymphoniaIO/web-musicxml-editor) là trình soạn MusicXML trên trình duyệt, dùng VexFlow để khắc nhạc SVG và hỗ trợ thao tác bằng chuột. Dự án ghi rõ giới hạn như mới xử lý part đầu tiên và chỉ hỗ trợ một phần MusicXML; prototype hiện giữ mô hình SVG nhẹ để phục vụ chú thích piano.
- [Excalidraw](https://github.com/excalidraw/excalidraw) là tham khảo cho thao tác vẽ: kéo từ điểm đầu đến điểm cuối để tạo mũi tên, và kéo phần tử chữ đã đặt để di chuyển.
- Phím piano tham khảo [PianoKeys](https://github.com/jesperdj/pianokeys), thư viện SVG có bố cục chuẩn A0–C8. Bàn phím trong prototype dùng cùng cách đặt phím theo một lưới SVG chung để phím đen căn chính xác theo ranh giới phím trắng.
