# Tập Luyện: mã nguồn đang làm

Thư mục này chứa mã nguồn của app tập calisthenics tại nhà (web app cài lên màn hình chính, chạy trên iPhone và Android). Tên thư mục bắt đầu bằng dấu gạch dưới nên GitHub Pages không đưa nó ra trang web; app khi xong sẽ nằm ở thư mục `tap-luyen/`.

## Trạng thái

Đợt 1 (khung app) đã xong. App chạy ở https://aidencross2201-design.github.io/tap-luyen/ (bản dựng nằm trong thư mục `tap-luyen/` ở gốc kho).

Đã xong:

- Dữ liệu lộ trình 3 series × 30 ngày: `app/src/program.json`. Tạo lại bằng `proposal/tools/build-program.js`, kiểm tra bằng `proposal/tools/check-program.js`.
- Huấn luyện viên 3D làm mẫu từng bài, có tô nhóm cơ (cơ chính đỏ, cơ phụ cam):
  - Nhân vật: người mẫu `sports-male-04` của [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) (giấy phép MIT, © 2020 Microsoft; văn bản giấy phép ở `app/src/three/LICENSE-rocketbox.txt`, được chép vào bản dựng thành `licenses/rocketbox.txt` và ghi trong Cài đặt). Tệp dùng trong app: `app/src/three/coach.glb` (khoảng 340 KB), làm bằng `app/tools/coach/make-coach.mjs` từ bản GLB trên Hugging Face (bỏ 175 hình dạng khuôn mặt, thu nhỏ ảnh bề mặt, nén hình học).
  - Nạp nhân vật và tô cơ: `app/src/three/coach.js`.
  - Tạo dáng: `app/src/three/rig.js` (góc khớp, với tới điểm bằng tay và chân, ghim một khớp vào điểm, hạ người cho chạm sàn). Đơn vị cm, người đứng ở gốc, mặt hướng +z.
  - Chuyển động từng bài, góc máy và dụng cụ cần dùng: `app/src/three/moves.js`; dụng cụ (thảm, ghế, tường, khung cửa có xà, cánh cửa, xà thấp, bậc gỗ, tay cầm chống đẩy, tạ đơn, dây kháng lực, khăn, khăn trượt dưới gót): `props.js`.
  - Khung xem 3D dùng chung cho màn tập và thư viện bài: `viewer.js`. Bài chưa có chuyển động thì nhân vật đứng và tô cơ.
  - Đã có chuyển động 97 bài, đủ mọi bài của Series 1: toàn bộ khởi động buổi đẩy, kéo, chân, buổi học kỹ thuật, giãn cơ sau buổi đẩy, cùng chống đẩy, squat chậm, dead bug, kéo xà (phần 1); toàn bộ buổi Kéo (ngày 2) và buổi Chân (ngày 3) kèm giãn cơ sau buổi chân (phần 2); các bài chính của buổi Đẩy (ngày 1), buổi Thân trên (ngày 5), buổi Thân dưới, bụng và bài kết (ngày 6) và ngày nhẹ (phần 3). Bài đi bộ nhanh có góc máy đi theo người.
  - Xem thử và làm video duyệt: `app/tools/anim/render.mjs` (cần Playwright, Chrome và ffmpeg).
- Quy tắc lịch: `app/src/app/schedule.js`.
  - 30 ngày làm theo thứ tự, mỗi ngày tối đa 1 buổi.
  - Ngày tự do tự hoàn thành.
  - Lỡ quá 3 ngày tập liên tiếp thì quay về Ngày 1.
  - Bảo lưu 5 ngày, 1 lần mỗi series.
  - Đến ngày tự do mà trong 3 ngày trước đó có ít nhất một ngày không tập thì ngày tự do được tính là đã nghỉ vào ngày đó, app cho tập luôn buổi kế tiếp; nút "Hôm nay vẫn muốn nghỉ" đổi hôm nay thành ngày tự do.
- Xếp mức theo bài kiểm tra, đổi bài khi thiếu dụng cụ, tăng mức kép: `app/src/app/levels.js`. Thiếu dụng cụ thì lấy bài khó nhất làm được của cùng vị trí bài mà không khó hơn mức đã định (series đang tập trước, rồi cùng vị trí ở series khác; mức `l` của Series `s` có bậc `s + l − 1`), không có thì lấy bài dễ nhất ở trên; chỉ các bài kéo và treo không còn bài nào mới đổi sang dây kháng lực, kéo khăn qua cửa hoặc xách tạ.
- Dụng cụ từng series: `app/src/app/gear.js` (giá tham khảo tháng 12/2026). Danh sách suy ra từ mọi bài series có thể giao, chia theo mức đầu tiên cần đến. Tab Lộ trình có thẻ dụng cụ ở đầu; tab Hôm nay nhắc mua đồ của series sau từ Ngày 22; Cài đặt › Dụng cụ có thêm công tắc Con lăn tập bụng (thẻ `ab_wheel` trong `program.json`).
- Dựng buổi tập (khởi động, bài chính ghép cặp có nghỉ, bài kết, giãn cơ, sóng tuần 3 và 4): `app/src/app/session.js`.
- Lưu dữ liệu trên máy, sao lưu và khôi phục: `app/src/app/store.js`.
- Âm thanh: `app/src/app/audio.js` (tiếng bíp tổng hợp và giọng đọc thu sẵn).
- Kiểm thử: `node --test app/test/*.test.js` (43/43 đạt).

Các bước của Đợt 1:

1. ~~Màn hình huấn luyện~~ (xong): `app/src/app/run.js` (đồng hồ và quy tắc, không có DOM), `player.js` (giao diện), `player.css`. Số lần mỗi hiệp điền sẵn theo hiệp trước, buổi trước, rồi mức cao nhất; chỉnh bằng − và + lúc nghỉ. Hình 3D chỉ tải khi cần (`chunks/viewer-*.js` và `coach.glb`).
2. ~~Giao diện~~ (xong): `main.js` (màn Bắt đầu, 5 tab, kiểm tra đầu vào và cuối series, ngày 30), `progress.js` (ghi buổi tập, lên mức, bảo lưu, đo chỉ số), `nutrition.js` (mục tiêu ăn uống), `app.css`, `src/index.html`. Dựng thử: `node tools/build.mjs` ra `dist/`. Thêm `?today=YYYY-MM-DD` vào địa chỉ để thử với ngày khác.
3. ~~Giọng đọc tiếng Việt~~ (xong): 175 câu trong `app/src/audio/` (MP3 64 kbps, tên tệp kèm mã băm) và `voice.json`, giọng **Mai Anh** (nữ, giọng Bắc) của [VieNeu-TTS](https://github.com/pnnbao97/VieNeu-TTS) v3 Turbo (Apache 2.0). `tools/voice/phrases.mjs` liệt kê mọi câu app có thể đọc; số và đơn vị đọc liền một câu ("Mười hai lần."). Tên tiếng Anh (Plank, Squat) đọc theo kiểu tiếng Anh. `tools/voice/make_voice.py` tạo âm thanh: Whisper nghe lại từng câu, câu nghe sai thì đọc lại (tối đa 6 lần, giữ lần rõ nhất), mọi câu đưa về −14 LUFS, đỉnh −1 dBFS.
4. ~~Bản dựng chạy không cần mạng~~ (xong): `node tools/build.mjs` ra `dist/`, kèm `manifest.webmanifest` (cài lên màn hình chính), biểu tượng trong `src/icons/` (người kéo xà trên nền cam; vẽ lại bằng `node tools/icons.mjs` từ `icon.svg`) và `sw.js` do `tools/sw.mjs` tạo: lưu sẵn mọi tệp của bản dựng (cả giọng đọc và hình 3D) vào bộ nhớ đệm `tap-luyen-<mã>`, mã đổi khi có tệp đổi; bộ nhớ đệm cũ của app tự xóa, bộ nhớ đệm của trang khác trên cùng tên miền không bị đụng. Bản mới có hiệu lực khi đóng hẳn app rồi mở lại, để không tải lại giữa buổi tập. Khi bản mới đã tải xong, phía trên các tab hiện dòng "Đã có bản mới." kèm nút Cập nhật (ẩn trong buổi tập và ở các màn toàn trang như kiểm tra, kết quả); bấm thì app chuyển sang bản mới ngay, dữ liệu tập giữ nguyên. App tìm bản mới mỗi lần được mở lại trên màn hình. `node tools/update-check.mjs` thử đường này trên 5 cỡ điện thoại: cài bản cũ, đưa bản mới, xem dòng báo ẩn hiện đúng lúc, bấm Cập nhật, tab thứ hai đang mở và mở lại khi không có mạng.
5. ~~Thử trên điện thoại và đưa lên trang~~ (xong): `node tools/phone-check.mjs` mở bản dựng trong Chromium trên 5 cỡ màn hình điện thoại (rộng 320 đến 412 px), đi qua màn Bắt đầu, kiểm tra đầu vào, buổi học kỹ thuật, một ngày tập đầy đủ và cả 5 tab, rồi mở lại khi không có mạng. Nó báo trang tràn màn hình, chữ không vừa nút, ô nhập làm iPhone phóng to, lỗi, tệp thiếu và số câu giọng đọc đã phát; ảnh chụp và `report.json` ghi vào `/tmp/phone-check`. Bản dựng được chép vào `tap-luyen/`.

Sau đó:

- Đợt 2: hoạt hình 3D cho toàn bộ Series 1 (làm theo từng phần; phần 1 gồm nhân vật mới và 32 bài, phần 2 thêm 34 bài của buổi Kéo và buổi Chân, phần 3 thêm 31 bài còn lại của ngày 1, 5, 6 và ngày nhẹ).
- Đợt 3: dinh dưỡng (cơm bình dân, công cụ chọn món).
- Đợt 4: hoạt hình Series 2 và 3.

## Chạy lại

```bash
cd app && ln -s <đường dẫn node_modules có three và esbuild> node_modules
node --test test/*.test.js
# nhân vật: tải sports-male-04.glb (thư mục objects/) từ huggingface.co/datasets/codepawl/rocketbox-avatars-glb, cần @gltf-transform, meshoptimizer, sharp
node tools/coach/make-coach.mjs sports-male-04.glb
TILE=480x360 node tools/anim/render.mjs sheet /tmp/xem.png pushup,bird_dog 6   # ảnh các khung hình để soát động tác
node tools/anim/render.mjs video /tmp/duyet.mp4 pushup,bird_dog 20 auto "Nhãn"   # video duyệt (CHROME=/đường/dẫn nếu Chrome nằm chỗ khác)
# giọng đọc: pip install vieneu pyloudnorm faster-whisper, cần ffmpeg; lần đầu tải mô hình từ huggingface.co
node tools/icons.mjs   # vẽ lại biểu tượng từ src/icons/icon.svg, cần Playwright
node tools/voice/phrases.mjs > /tmp/phrases.json
python3 tools/voice/make_voice.py /tmp/phrases.json src/audio --voice "Mai Anh" --takes 6
node tools/build.mjs && node tools/phone-check.mjs   # dựng rồi thử trên khung điện thoại, cần Playwright (CHROME=/đường/dẫn để dùng Chrome có sẵn, PHONES="Galaxy S8,iPhone SE" để thử vài máy)
node tools/update-check.mjs   # thử nút Cập nhật khi có bản mới (dùng dist/ đã dựng), cần Playwright
rm -rf ../../tap-luyen && cp -r dist ../../tap-luyen   # đưa bản dựng lên trang (commit thư mục tap-luyen/)
```

`program.json` đã có đủ nguồn tham khảo. Khi chạy lại `proposal/tools/build-program.js`, một vài tệp nghiên cứu không có trong thư mục này nên đường dẫn của các nguồn đó sẽ để trống.
