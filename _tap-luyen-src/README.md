# Tập Luyện: mã nguồn đang làm

Thư mục này chứa mã nguồn của app tập calisthenics tại nhà (web app cài lên màn hình chính, chạy trên iPhone và Android). Tên thư mục bắt đầu bằng dấu gạch dưới nên GitHub Pages không đưa nó ra trang web; app khi xong sẽ nằm ở thư mục `tap-luyen/`.

## Trạng thái

Đợt 1 (khung app) đang làm dở.

Đã xong:

- Dữ liệu lộ trình 3 series × 30 ngày: `app/src/program.json`. Tạo lại bằng `proposal/tools/build-program.js`, kiểm tra bằng `proposal/tools/check-program.js`.
- Nhân vật 3D liền khối có tô cơ:
  - Tạc hình: `app/tools/sculpt/` (Python: numpy, scikit-image, fast-simplification).
  - Khung xương và chuyển động: `app/src/three/rig3d.js`, `exercises.js`.
  - Nhân vật gắn xương: `character2.js`.
  - Khung xem 3D dùng chung: `viewer.js`.
- Quy tắc lịch: `app/src/app/schedule.js`.
  - 30 ngày làm theo thứ tự, mỗi ngày tối đa 1 buổi.
  - Ngày tự do tự hoàn thành.
  - Lỡ quá 3 ngày tập liên tiếp thì quay về Ngày 1.
  - Bảo lưu 5 ngày, 1 lần mỗi series.
- Xếp mức theo bài kiểm tra, đổi bài khi thiếu dụng cụ, tăng mức kép: `app/src/app/levels.js`.
- Dựng buổi tập (khởi động, bài chính ghép cặp có nghỉ, bài kết, giãn cơ, sóng tuần 3 và 4): `app/src/app/session.js`.
- Lưu dữ liệu trên máy, sao lưu và khôi phục: `app/src/app/store.js`.
- Âm thanh: `app/src/app/audio.js` (tiếng bíp tổng hợp và giọng đọc thu sẵn).
- Kiểm thử: `node --test app/test/*.test.js` (24/24 đạt).

Còn lại của Đợt 1:

1. ~~Màn hình huấn luyện~~ (xong): `app/src/app/run.js` (đồng hồ và quy tắc, không có DOM), `player.js` (giao diện), `player.css`. Số lần mỗi hiệp điền sẵn theo hiệp trước, buổi trước, rồi mức cao nhất; chỉnh bằng − và + lúc nghỉ. Khi dựng: nạp `character-data.js` bằng thẻ `<script>` thường trước bản dựng, vì nó đặt `window.CHAR_DATA`.
2. ~~Giao diện~~ (xong): `main.js` (màn Bắt đầu, 5 tab, kiểm tra đầu vào và cuối series, ngày 30), `progress.js` (ghi buổi tập, lên mức, bảo lưu, đo chỉ số), `nutrition.js` (mục tiêu ăn uống), `app.css`, `src/index.html`. Dựng thử: `node tools/build.mjs` ra `dist/`. Thêm `?today=YYYY-MM-DD` vào địa chỉ để thử với ngày khác.
3. Tạo giọng đọc tiếng Việt cho các câu nhắc và tên bài: Piper, giọng `vi_VN-vais1000-medium`, chuẩn hóa −14 LUFS.
4. Bản dựng: esbuild, service worker chạy không cần mạng, manifest, biểu tượng.
5. Thử trên khung điện thoại bằng Playwright, rồi đưa bản dựng vào `tap-luyen/`.

Sau đó:

- Đợt 2: hoạt hình 3D cho toàn bộ Series 1.
- Đợt 3: dinh dưỡng (cơm bình dân, công cụ chọn món).
- Đợt 4: hoạt hình Series 2 và 3.

## Chạy lại

```bash
cd app && ln -s <đường dẫn node_modules có three và esbuild> node_modules
node test/core.test.js
python3 tools/sculpt/sculpt.py tools/sculpt/rest.json src/three/character-data.js medium   # sau khi chạy node tools/sculpt/rest.mjs
```

`program.json` đã có đủ nguồn tham khảo. Khi chạy lại `proposal/tools/build-program.js`, một vài tệp nghiên cứu không có trong thư mục này nên đường dẫn của các nguồn đó sẽ để trống.
