# Tập Luyện: mã nguồn đang làm

Thư mục này chứa mã nguồn của app tập calisthenics tại nhà (web app cài lên màn hình chính, chạy trên iPhone và Android). Tên thư mục bắt đầu bằng dấu gạch dưới nên GitHub Pages không đưa nó ra trang web; app khi xong sẽ nằm ở thư mục `tap-luyen/`.

## Trạng thái

Đợt 1 (khung app) đã xong. App chạy ở https://aidencross2201-design.github.io/tap-luyen/ (bản dựng nằm trong thư mục `tap-luyen/` ở gốc kho).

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
- Kiểm thử: `node --test app/test/*.test.js` (29/29 đạt).

Các bước của Đợt 1:

1. ~~Màn hình huấn luyện~~ (xong): `app/src/app/run.js` (đồng hồ và quy tắc, không có DOM), `player.js` (giao diện), `player.css`. Số lần mỗi hiệp điền sẵn theo hiệp trước, buổi trước, rồi mức cao nhất; chỉnh bằng − và + lúc nghỉ. Khi dựng: nạp `character-data.js` bằng thẻ `<script>` thường trước bản dựng, vì nó đặt `window.CHAR_DATA`.
2. ~~Giao diện~~ (xong): `main.js` (màn Bắt đầu, 5 tab, kiểm tra đầu vào và cuối series, ngày 30), `progress.js` (ghi buổi tập, lên mức, bảo lưu, đo chỉ số), `nutrition.js` (mục tiêu ăn uống), `app.css`, `src/index.html`. Dựng thử: `node tools/build.mjs` ra `dist/`. Thêm `?today=YYYY-MM-DD` vào địa chỉ để thử với ngày khác.
3. ~~Giọng đọc tiếng Việt~~ (xong): 175 câu trong `app/src/audio/` (MP3 64 kbps, tên tệp kèm mã băm) và `voice.json`, giọng **Mai Anh** (nữ, giọng Bắc) của [VieNeu-TTS](https://github.com/pnnbao97/VieNeu-TTS) v3 Turbo (Apache 2.0). `tools/voice/phrases.mjs` liệt kê mọi câu app có thể đọc; số và đơn vị đọc liền một câu ("Mười hai lần."). Tên tiếng Anh (Plank, Squat) đọc theo kiểu tiếng Anh. `tools/voice/make_voice.py` tạo âm thanh: Whisper nghe lại từng câu, câu nghe sai thì đọc lại (tối đa 6 lần, giữ lần rõ nhất), mọi câu đưa về −14 LUFS, đỉnh −1 dBFS.
4. ~~Bản dựng chạy không cần mạng~~ (xong): `node tools/build.mjs` ra `dist/`, kèm `manifest.webmanifest` (cài lên màn hình chính), biểu tượng trong `src/icons/` (người kéo xà trên nền cam; vẽ lại bằng `node tools/icons.mjs` từ `icon.svg`) và `sw.js` do `tools/sw.mjs` tạo: lưu sẵn mọi tệp của bản dựng (cả giọng đọc và hình 3D) vào bộ nhớ đệm `tap-luyen-<mã>`, mã đổi khi có tệp đổi; bộ nhớ đệm cũ của app tự xóa, bộ nhớ đệm của trang khác trên cùng tên miền không bị đụng. Bản mới có hiệu lực khi đóng hẳn app rồi mở lại, để không tải lại giữa buổi tập.
5. ~~Thử trên điện thoại và đưa lên trang~~ (xong): `node tools/phone-check.mjs` mở bản dựng trong Chromium trên 5 cỡ màn hình điện thoại (rộng 320 đến 412 px), đi qua màn Bắt đầu, kiểm tra đầu vào, buổi học kỹ thuật, một ngày tập đầy đủ và cả 5 tab, rồi mở lại khi không có mạng. Nó báo trang tràn màn hình, chữ không vừa nút, ô nhập làm iPhone phóng to, lỗi, tệp thiếu và số câu giọng đọc đã phát; ảnh chụp và `report.json` ghi vào `/tmp/phone-check`. Bản dựng được chép vào `tap-luyen/`.

Sau đó:

- Đợt 2: hoạt hình 3D cho toàn bộ Series 1.
- Đợt 3: dinh dưỡng (cơm bình dân, công cụ chọn món).
- Đợt 4: hoạt hình Series 2 và 3.

## Chạy lại

```bash
cd app && ln -s <đường dẫn node_modules có three và esbuild> node_modules
node --test test/*.test.js
python3 tools/sculpt/sculpt.py tools/sculpt/rest.json src/three/character-data.js medium   # sau khi chạy node tools/sculpt/rest.mjs
# giọng đọc: pip install vieneu pyloudnorm faster-whisper, cần ffmpeg; lần đầu tải mô hình từ huggingface.co
node tools/icons.mjs   # vẽ lại biểu tượng từ src/icons/icon.svg, cần Playwright
node tools/voice/phrases.mjs > /tmp/phrases.json
python3 tools/voice/make_voice.py /tmp/phrases.json src/audio --voice "Mai Anh" --takes 6
node tools/build.mjs && node tools/phone-check.mjs   # dựng rồi thử trên khung điện thoại, cần Playwright
rm -rf ../../tap-luyen && cp -r dist ../../tap-luyen   # đưa bản dựng lên trang (commit thư mục tap-luyen/)
```

`program.json` đã có đủ nguồn tham khảo. Khi chạy lại `proposal/tools/build-program.js`, một vài tệp nghiên cứu không có trong thư mục này nên đường dẫn của các nguồn đó sẽ để trống.
