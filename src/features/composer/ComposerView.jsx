export default function ComposerView() {
  return (
    <>
      <header className="topbar"><div className="breadcrumb">Studio <span>/</span> Sheet composer</div><div className="topbar-right"><span className="secure-dot"></span> SAVED IN THIS BROWSER</div></header>
                <section className="page-heading composer-heading">
                  <div><div className="eyebrow">WRITE · ANNOTATE · EXPORT</div><h1>Sheet composer</h1><p>Soạn nốt trên khuông piano, thêm ghi chú cho vòng hòa âm hoặc lịch sử bài nhạc.</p></div>
                  <div className="composer-actions">
                    <button id="save-score" className="button button-secondary">Lưu bản nhạc</button>
                    <button id="export-score-json" className="button button-secondary">Tải JSON</button>
                    <button id="export-score-musicxml" className="button button-secondary">Tải MusicXML</button>
                    <button id="import-score-musicxml" className="button button-secondary">Mở MusicXML</button>
                    <button id="export-score-pdf" className="button button-primary">Xuất PDF</button>
                  </div>
                </section>
                <div className="composer-layout">
                  <aside className="composer-panel card">
                    <div className="eyebrow">THÔNG TIN BẢN NHẠC</div>
                    <label className="field-label" htmlFor="score-title">Tên bản nhạc</label><input id="score-title" className="text-field" defaultValue="Bản nhạc mới" />
                    <label className="field-label" htmlFor="score-composer">Người soạn / nguồn</label><input id="score-composer" className="text-field" placeholder="Tên người soạn hoặc ghi chú nguồn" />
                    <div className="field-pair"><div><label className="field-label" htmlFor="score-tempo">Tempo (BPM)</label><input id="score-tempo" className="text-field" type="number" min="20" max="300" defaultValue="100" /></div><div><label className="field-label" htmlFor="score-key">Hóa biểu</label><select id="score-key" className="text-field"><option value="C">C major / A minor</option><option value="G">G major / E minor</option><option value="D">D major / B minor</option><option value="A">A major / F♯ minor</option><option value="E">E major / C♯ minor</option><option value="B">B major / G♯ minor</option><option value="F#">F♯ major / D♯ minor</option><option value="C#">C♯ major / A♯ minor</option><option value="F">F major / D minor</option><option value="Bb">B♭ major / G minor</option><option value="Eb">E♭ major / C minor</option><option value="Ab">A♭ major / F minor</option><option value="Db">D♭ major / B♭ minor</option><option value="Gb">G♭ major / E♭ minor</option><option value="Cb">C♭ major / A♭ minor</option></select></div></div>
                    <div className="panel-divider"></div>
                    <div className="eyebrow">NHẬP NỐT</div>
                    <label className="field-label" htmlFor="note-duration">Trường độ</label><select id="note-duration" className="text-field" defaultValue="1"><option value="4">Nốt tròn · 4 phách</option><option value="2">Nốt trắng · 2 phách</option><option value="1">Nốt đen · 1 phách</option><option value="0.5">Nốt móc đơn · ½ phách</option><option value="0.25">Nốt móc kép · ¼ phách</option></select>
                    <div className="field-pair"><div><label className="field-label" htmlFor="note-voice">Khuông</label><select id="note-voice" className="text-field"><option value="treble">Khóa Sol · tay phải</option><option value="bass">Khóa Fa · tay trái</option></select></div><div><label className="field-label" htmlFor="note-kind">Loại</label><select id="note-kind" className="text-field"><option value="note">Nốt nhạc</option><option value="rest">Dấu lặng</option></select></div></div>
                    <label className="field-label" htmlFor="note-accidental">Dấu hóa</label><select id="note-accidental" className="text-field"><option value="key">Theo hóa biểu</option><option value="natural">♮ Bình</option><option value="sharp">♯ Thăng</option><option value="flat">♭ Giáng</option></select>
                    <div className="panel-hint">Chọn “Nhập nốt”, sau đó bấm vào vị trí trên khuông. Hệ thống đặt nốt vào phách gần nhất.</div>
                    <button id="add-measure" className="button button-secondary full-button">＋ Thêm ô nhịp</button>
                    <button id="clear-score" className="button button-quiet full-button">Xóa toàn bộ nốt</button>
                    <div className="panel-divider"></div>
                    <div className="eyebrow">CHÚ THÍCH TỰ DO</div>
                    <div className="annotation-tools" role="group" aria-label="Công cụ chú thích">
                      <button data-tool="note" className="tool-button selected" title="Nhập nốt">♩<small>Nốt</small></button>
                      <button data-tool="text" className="tool-button" title="Thêm chữ">T<small>Chữ</small></button>
                      <button data-tool="arrow" className="tool-button" title="Thêm mũi tên">↗<small>Mũi tên</small></button>
                      <button data-tool="circle" className="tool-button" title="Khoanh tròn">◯<small>Khoanh</small></button>
                    </div>
                    <label className="field-label" htmlFor="annotation-text">Nội dung ghi chú</label><input id="annotation-text" className="text-field" placeholder="Ví dụ: hợp âm chủ, đoạn chuyển..." />
                    <div className="panel-hint">Nốt và vòng tròn: bấm lên sheet. Mũi tên: kéo từ điểm đầu đến điểm cuối. Chữ: nhập nội dung, bấm để đặt; kéo hộp chữ để di chuyển.</div>
                    <button id="load-score-json" className="button button-quiet full-button">Mở bản nhạc JSON</button><input id="score-json-file" className="visually-hidden" type="file" accept=".json,application/json" />
                    <input id="score-musicxml-file" className="visually-hidden" type="file" accept=".musicxml,.xml,application/vnd.recordare.musicxml+xml,application/xml,text/xml" />
                  </aside>
                  <section className="score-workspace">
                    <div className="score-toolbar"><span><strong id="measure-count">2 ô nhịp</strong><small> · nhịp 4/4 · grand staff piano</small></span><span className="score-zoom">Bấm khuông để nhập nốt</span></div>
                    <div className="score-scroll"><div className="sheet-paper"><svg id="score-sheet" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Bản nhạc piano có thể chỉnh sửa"></svg></div></div>
                    <div className="score-help"><span>♪</span><span>MVP: khuông 4/4, khóa Sol và Fa. PDF được tạo qua hộp thoại in của trình duyệt.</span></div>
                  </section>
                </div>
                <footer>PIANO GOD <span>·</span> Sheet composer prototype <span>·</span> Data stays in this browser</footer>
    </>
  );
}
