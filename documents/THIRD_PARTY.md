# Thư viện và tài sản bên thứ ba

## sfizz WebAudio

- Upstream: [sfztools/sfizz-webaudio](https://github.com/sfztools/sfizz-webaudio)
- License của repository wrapper: MIT, xem [`../sfizz/LICENSE`](../sfizz/LICENSE).
- Mã C++ sfizz được giữ cùng source tree tại `sfizz/sfizz/`, có BSD 2-Clause license tại [`../sfizz/sfizz/LICENSE`](../sfizz/sfizz/LICENSE).
- Các thư viện phụ thuộc và SDK bên thứ ba giữ license notice cùng source. Khi phân phối, giữ các notice này và rà soát license theo đúng thành phần được đóng gói.

## SalamanderGrandPiano

- Nguồn: [sfzinstruments/SalamanderGrandPiano](https://github.com/sfzinstruments/SalamanderGrandPiano)
- Repository sound bank nêu license Creative Commons Attribution 3.0 Unported. Giữ credit/attribution và license cùng với bộ tiếng khi dùng hoặc phân phối; kiểm tra license gốc cho đúng phiên bản sample/config đang dùng.
- Bản Lite trong `sfizz/assets/salamander-lite/` chứa 30 sample sustain roots và một velocity layer, được nhúng vào WebAssembly khi build. Bản 8-root trong `sfizz/assets/salamander-web/` là dữ liệu thử nghiệm cũ, không được build hiện tại sử dụng.

## Averta Std CY

Ba file font Regular, Semibold và Bold trong `assets/fonts/` được lấy từ bản tham khảo local của người dùng để prototype đồng nhất với giao diện đã thống nhất trước đó. Trước khi phát hành hoặc phân phối app ra ngoài team, xác minh quyền nhúng webfont và quyền phân phối lại font. Nếu không có quyền, thay bằng font được cấp phép phù hợp.
