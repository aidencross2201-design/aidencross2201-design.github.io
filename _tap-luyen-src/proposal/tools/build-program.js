#!/usr/bin/env node
// Builds data/program.json (the 3-series roadmap) from compact definitions below.
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const readJson = rel => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8')); } catch (e) { return null; } };

// ---------------------------------------------------------------- exercise library
const E = {};
const sp = s => (s ? s.split(',').map(x => x.trim()).filter(Boolean) : []);
// X(id, name, nameEn, pattern, primary, secondary, equipment, lowBack, view, oneLine, lowBackNote)
const X = (id, name, nameEn, pattern, primary, secondary, equipment, lowBack, view, oneLine, lowBackNote = '') => {
  E[id] = { name, nameEn, pattern, primary: sp(primary), secondary: sp(secondary), equipment: sp(equipment), lowBack, lowBackNote, view, oneLine };
};
const SAG = 'Siết bụng và mông để hông không võng; nếu lưng mỏi thì kê tay cao hơn.';

// --- push
X('incline_pushup', 'Chống đẩy kê cao tay', 'Incline push-up', 'horizontal_push', 'Ngực', 'Tay sau,Vai', 'chair', 'safe', 'side', 'Hai tay đặt lên ghế hoặc mép bàn chắc, thân thẳng, hạ ngực chạm mép rồi đẩy lên.');
X('pushup', 'Chống đẩy', 'Push-up', 'horizontal_push', 'Ngực', 'Tay sau,Vai', 'mat', 'safe', 'side', 'Hai tay chống sàn rộng hơn vai một chút, thân thẳng từ đầu đến gót, hạ ngực gần sàn rồi đẩy lên.', SAG);
X('decline_pushup', 'Chống đẩy kê cao chân', 'Decline push-up', 'horizontal_push', 'Ngực', 'Vai,Tay sau', 'chair', 'safe', 'side', 'Hai chân đặt lên ghế, tay chống sàn, thân thẳng, hạ ngực gần sàn rồi đẩy lên.', SAG);
X('weighted_pushup', 'Chống đẩy đeo balo tạ', 'Weighted push-up', 'horizontal_push', 'Ngực', 'Tay sau,Vai', 'backpack,weight', 'caution', 'side', 'Chống đẩy bình thường với balo 5–10 kg đeo sát lưng trên.', 'Tải thêm làm hông dễ võng. Thay bằng chống đẩy kê cao chân nếu lưng mỏi.');
X('archer_pushup', 'Chống đẩy cung thủ', 'Archer push-up', 'horizontal_push', 'Ngực', 'Tay sau,Vai', 'mat', 'safe', 'front', 'Hai tay đặt rất rộng, hạ người lệch về một tay, tay còn lại duỗi thẳng đỡ nhẹ, rồi đẩy lên.', SAG);
X('wide_pushup', 'Chống đẩy tay rộng', 'Wide push-up', 'horizontal_push', 'Ngực', 'Vai,Tay sau', 'mat', 'safe', 'front', 'Chống đẩy với hai tay rộng gấp rưỡi vai, khuỷu tay mở khoảng 60° so với thân.', SAG);
X('deficit_pushup', 'Chống đẩy sâu', 'Deficit push-up', 'horizontal_push', 'Ngực', 'Vai,Tay sau', 'parallettes', 'safe', 'side', 'Hai tay đặt trên parallettes hoặc hai chồng sách để ngực hạ sâu hơn mặt tay, rồi đẩy lên.', SAG);
X('ring_pushup', 'Chống đẩy trên vòng treo', 'Ring push-up', 'horizontal_push', 'Ngực', 'Vai,Tay sau,Bụng', 'rings', 'safe', 'side', 'Hai tay nắm vòng treo sát sàn, giữ vòng không rung, hạ ngực ngang tay rồi đẩy lên.', SAG);
X('pseudo_planche_pushup', 'Chống đẩy đổ người về trước', 'Pseudo planche push-up', 'horizontal_push', 'Ngực', 'Vai,Tay sau', 'mat', 'safe', 'side', 'Tay đặt ngang eo, ngón tay hướng ra ngoài, đổ vai vượt qua cổ tay rồi chống đẩy.', SAG);
X('incline_close_pushup', 'Chống đẩy tay hẹp kê cao tay', 'Incline close-grip push-up', 'horizontal_push', 'Tay sau,Ngực', 'Vai', 'chair', 'safe', 'side', 'Hai tay đặt sát nhau trên mép ghế, khuỷu tay ép sát sườn, hạ ngực rồi đẩy lên.');
X('close_pushup', 'Chống đẩy tay hẹp', 'Close-grip push-up', 'horizontal_push', 'Tay sau,Ngực', 'Vai', 'mat', 'safe', 'side', 'Hai tay đặt hẹp bằng vai, khuỷu tay ép sát sườn khi hạ xuống và đẩy lên.', SAG);
X('diamond_pushup', 'Chống đẩy kim cương', 'Diamond push-up', 'horizontal_push', 'Tay sau,Ngực', 'Vai', 'mat', 'safe', 'side', 'Hai bàn tay chụm thành hình kim cương dưới ngực, hạ ngực chạm tay rồi đẩy lên.', SAG);
X('decline_diamond_pushup', 'Chống đẩy kim cương kê cao chân', 'Decline diamond push-up', 'horizontal_push', 'Tay sau,Ngực', 'Vai', 'chair', 'safe', 'side', 'Chống đẩy kim cương với hai chân đặt trên ghế.', SAG);
X('assisted_dip', 'Chống xà kép có trợ chân', 'Feet-assisted dip', 'vertical_push', 'Tay sau,Ngực', 'Vai', 'parallettes', 'safe', 'side', 'Chống tay trên parallettes hoặc hai ghế chắc, chân chạm sàn đỡ một phần, hạ đến khi khuỷu tay gập 90° rồi đẩy lên.');
X('incline_pike_pushup', 'Chống đẩy gập hông kê cao tay', 'Incline pike push-up', 'vertical_push', 'Vai', 'Tay sau', 'chair', 'safe', 'side', 'Hai tay trên mép ghế, đẩy hông lên cao thành chữ V ngược, hạ đỉnh đầu về phía ghế rồi đẩy lên.');
X('pike_pushup', 'Chống đẩy gập hông', 'Pike push-up', 'vertical_push', 'Vai', 'Tay sau', 'mat', 'safe', 'side', 'Tay chống sàn, hông đẩy cao thành chữ V ngược, hạ đỉnh đầu xuống giữa hai tay rồi đẩy lên.');
X('elevated_pike_pushup', 'Chống đẩy gập hông kê cao chân', 'Feet-elevated pike push-up', 'vertical_push', 'Vai', 'Tay sau', 'chair', 'safe', 'side', 'Hai chân đặt trên ghế, hông gập vuông góc, hạ đỉnh đầu xuống sàn rồi đẩy thẳng tay.');
X('deficit_pike_pushup', 'Chống đẩy gập hông sâu', 'Deficit pike push-up', 'vertical_push', 'Vai', 'Tay sau', 'chair,parallettes', 'safe', 'side', 'Chân trên ghế, tay trên parallettes hoặc sách để đầu hạ thấp hơn mặt tay, rồi đẩy lên.');
X('wall_hspu_negative', 'Trồng chuối úp mặt vào tường, hạ chậm', 'Wall handstand push-up negative', 'vertical_push', 'Vai', 'Tay sau,Bụng', 'wall,mat', 'caution', 'side', 'Đi chân lên tường thành tư thế trồng chuối úp mặt vào tường, hạ đầu chạm đệm trong 4–5 giây rồi bước xuống.', 'Dễ ưỡn lưng khi mỏi. Thay bằng chống đẩy gập hông sâu nếu không giữ được thân thẳng.');
// --- rear delts
X('band_pull_apart', 'Kéo giãn dây ngang ngực', 'Band pull-apart', 'horizontal_pull', 'Vai', 'Lưng', 'band', 'safe', 'front', 'Hai tay thẳng trước ngực nắm dây, kéo dây sang hai bên đến khi chạm ngực, dừng 1 giây.');
X('band_face_pull', 'Kéo dây về mặt', 'Band face pull', 'horizontal_pull', 'Vai', 'Lưng', 'band', 'safe', 'side', 'Dây móc ngang tầm mặt, kéo hai tay về hai bên tai, khuỷu tay cao ngang vai.');
X('band_w_pull', 'Kéo dây chữ W', 'Band W pull', 'horizontal_pull', 'Vai', 'Lưng', 'band', 'safe', 'front', 'Kéo dây về mặt rồi xoay cẳng tay ra sau thành chữ W, dừng 2 giây.');
X('ring_face_pull', 'Kéo về mặt trên vòng treo', 'Ring face pull', 'horizontal_pull', 'Vai', 'Lưng,Tay trước', 'rings', 'safe', 'side', 'Ngả người nắm vòng treo, kéo hai tay về hai bên tai, khuỷu tay cao, thân thẳng.');
X('ring_t_fly', 'Dang tay chữ T trên vòng treo', 'Ring rear-delt fly', 'horizontal_pull', 'Vai', 'Lưng', 'rings', 'safe', 'front', 'Ngả người nhẹ nắm vòng treo, tay gần thẳng, dang hai tay sang ngang thành chữ T để kéo người lên.');
// --- pull
X('band_row', 'Kéo dây ngang', 'Band row', 'horizontal_pull', 'Lưng', 'Tay trước,Vai', 'band', 'safe', 'side', 'Dây móc vào tay nắm cửa, đứng hoặc ngồi thẳng lưng, kéo khuỷu tay về sát sườn, ép hai bả vai.');
X('towel_door_row', 'Kéo người bằng khăn quấn cửa', 'Towel door row', 'horizontal_pull', 'Lưng', 'Tay trước,Cẳng tay', 'towel', 'safe', 'side', 'Quấn khăn hoặc ga qua hai tay nắm của cánh cửa đã chốt, ngả người ra sau rồi kéo ngực về phía cửa.');
X('inverted_row_bent', 'Kéo ngang dưới xà thấp, gối co', 'Bent-knee inverted row', 'horizontal_pull', 'Lưng', 'Tay trước,Cẳng tay,Vai', 'pullup_bar', 'safe', 'side', 'Xà lắp ngang hông, nằm dưới xà, gối co, kéo ngực chạm xà, thân và đùi thẳng hàng.');
X('inverted_row', 'Kéo ngang dưới xà thấp', 'Inverted row', 'horizontal_pull', 'Lưng', 'Tay trước,Cẳng tay,Vai', 'pullup_bar', 'safe', 'side', 'Nằm dưới xà thấp, thân thẳng từ đầu đến gót, kéo ngực chạm xà rồi hạ có kiểm soát.');
X('inverted_row_elevated', 'Kéo ngang kê cao chân', 'Feet-elevated inverted row', 'horizontal_pull', 'Lưng', 'Tay trước,Cẳng tay,Vai', 'pullup_bar,chair', 'safe', 'side', 'Kéo ngang dưới xà thấp với hai gót đặt trên ghế, thân song song mặt sàn.');
X('archer_row', 'Kéo ngang cung thủ', 'Archer row', 'horizontal_pull', 'Lưng', 'Tay trước,Cẳng tay', 'pullup_bar', 'safe', 'front', 'Nắm xà thấp rất rộng, kéo ngực lệch về một tay, tay kia duỗi thẳng đỡ nhẹ.');
X('underhand_row', 'Kéo ngang tay ngửa', 'Underhand inverted row', 'horizontal_pull', 'Lưng,Tay trước', 'Cẳng tay', 'pullup_bar', 'safe', 'side', 'Kéo ngang dưới xà thấp với lòng bàn tay ngửa, gối co, khuỷu tay sát sườn.');
X('wide_row', 'Kéo ngang tay rộng', 'Wide-grip inverted row', 'horizontal_pull', 'Lưng', 'Vai,Tay trước', 'pullup_bar', 'safe', 'side', 'Kéo ngang dưới xà thấp, tay nắm rộng, khuỷu tay mở ngang vai, kéo ngực trên chạm xà.');
X('ring_row_elevated', 'Kéo ngang trên vòng treo, kê cao chân', 'Feet-elevated ring row', 'horizontal_pull', 'Lưng', 'Tay trước,Cẳng tay,Vai', 'rings,chair', 'safe', 'side', 'Nắm vòng treo, gót đặt trên ghế, kéo ngực lên ngang tay, dừng 1 giây ở trên.');
X('one_arm_assisted_row', 'Kéo ngang một tay có trợ', 'Assisted one-arm row', 'horizontal_pull', 'Lưng', 'Tay trước,Cẳng tay,Liên sườn', 'pullup_bar,towel', 'safe', 'front', 'Một tay nắm xà thấp, tay kia nắm khăn treo trên xà để đỡ nhẹ, kéo ngực lên, không xoay hông.');
X('band_pulldown', 'Kéo dây từ trên xuống', 'Band pulldown', 'vertical_pull', 'Lưng', 'Tay trước', 'band', 'safe', 'front', 'Dây móc trên mép cửa, quỳ gối, kéo hai khuỷu tay xuống sát sườn.');
X('scap_pullup', 'Nhún bả vai khi treo xà', 'Scapular pull-up', 'vertical_pull', 'Lưng', 'Cẳng tay,Vai', 'pullup_bar', 'safe', 'front', 'Treo xà tay thẳng, kéo hai bả vai xuống để người nhích lên vài cm mà không gập khuỷu tay.');
X('band_pullup', 'Kéo xà có dây trợ lực', 'Band-assisted pull-up', 'vertical_pull', 'Lưng', 'Tay trước,Cẳng tay', 'pullup_bar,band', 'safe', 'front', 'Móc dây kháng lực vào xà, đặt gối hoặc chân vào dây, kéo cằm qua xà rồi hạ hết tay.');
X('negative_pullup', 'Kéo xà hạ chậm', 'Negative pull-up', 'vertical_pull', 'Lưng', 'Tay trước,Cẳng tay', 'pullup_bar,chair', 'safe', 'front', 'Bước lên ghế để cằm ở trên xà, nhấc chân rồi hạ người thật chậm trong 5 giây.');
X('pullup', 'Kéo xà tay sấp', 'Pull-up', 'vertical_pull', 'Lưng', 'Tay trước,Cẳng tay', 'pullup_bar', 'safe', 'front', 'Treo xà tay sấp rộng hơn vai, kéo cằm qua xà, hạ hết tay, không đung đưa.');
X('paused_pullup', 'Kéo xà dừng ở trên', 'Paused pull-up', 'vertical_pull', 'Lưng', 'Tay trước,Cẳng tay', 'pullup_bar', 'safe', 'front', 'Kéo xà tay sấp, giữ cằm trên xà 2 giây rồi hạ chậm 3 giây.');
X('band_chin_hold', 'Treo gập tay có dây trợ lực', 'Band-assisted flexed-arm hang', 'vertical_pull', 'Lưng,Tay trước', 'Cẳng tay', 'pullup_bar,band,chair', 'safe', 'front', 'Bước lên ghế, tay ngửa nắm xà, cằm trên xà, chân đặt trong dây trợ lực và giữ nguyên tư thế.');
X('band_chinup', 'Kéo xà tay ngửa có dây trợ lực', 'Band-assisted chin-up', 'vertical_pull', 'Lưng,Tay trước', 'Cẳng tay', 'pullup_bar,band', 'safe', 'front', 'Tay ngửa nắm xà rộng bằng vai, chân trong dây trợ lực, kéo cằm qua xà.');
X('negative_chinup', 'Kéo xà tay ngửa hạ chậm', 'Negative chin-up', 'vertical_pull', 'Lưng,Tay trước', 'Cẳng tay', 'pullup_bar,chair', 'safe', 'front', 'Bước lên ghế để cằm trên xà với tay ngửa, hạ người thật chậm trong 5 giây.');
X('chinup', 'Kéo xà tay ngửa', 'Chin-up', 'vertical_pull', 'Lưng,Tay trước', 'Cẳng tay', 'pullup_bar', 'safe', 'front', 'Treo xà tay ngửa rộng bằng vai, kéo cằm qua xà, hạ hết tay.');
X('weighted_chinup', 'Kéo xà tay ngửa đeo balo tạ', 'Weighted chin-up', 'vertical_pull', 'Lưng,Tay trước', 'Cẳng tay', 'pullup_bar,backpack,weight', 'safe', 'front', 'Kéo xà tay ngửa với balo 5–10 kg đeo sát lưng.');
// --- biceps and grip
X('band_curl', 'Cuốn tay với dây', 'Band curl', 'horizontal_pull', 'Tay trước', 'Cẳng tay', 'band', 'safe', 'side', 'Đứng giẫm lên dây, khuỷu tay sát sườn, cuốn hai tay lên vai rồi hạ chậm.');
X('bw_curl_bent', 'Cuốn tay dưới xà thấp, gối co', 'Bent-knee bodyweight curl', 'horizontal_pull', 'Tay trước', 'Cẳng tay,Lưng', 'pullup_bar', 'safe', 'side', 'Nằm dưới xà thấp, tay ngửa, gối co, gập khuỷu tay kéo trán về phía xà, khuỷu tay giữ cao.');
X('bw_curl', 'Cuốn tay dưới xà thấp', 'Bodyweight curl', 'horizontal_pull', 'Tay trước', 'Cẳng tay,Lưng', 'pullup_bar', 'safe', 'side', 'Như trên nhưng thân thẳng từ đầu đến gót.');
X('bw_curl_elevated', 'Cuốn tay dưới xà thấp, kê cao chân', 'Feet-elevated bodyweight curl', 'horizontal_pull', 'Tay trước', 'Cẳng tay,Lưng', 'pullup_bar,chair', 'safe', 'side', 'Cuốn tay dưới xà thấp với hai gót đặt trên ghế.');
X('ring_curl', 'Cuốn tay trên vòng treo', 'Ring curl', 'horizontal_pull', 'Tay trước', 'Cẳng tay', 'rings', 'safe', 'side', 'Ngả người nắm vòng treo, cuốn hai tay về trán, xoay lòng bàn tay vào mặt, hạ 3 giây.');
X('dead_hang_assisted', 'Treo xà có chân đỡ', 'Feet-assisted dead hang', 'grip', 'Cẳng tay', 'Lưng,Vai', 'pullup_bar,chair', 'safe', 'front', 'Treo xà tay thẳng, mũi chân đặt nhẹ trên ghế để đỡ một phần trọng lượng.');
X('dead_hang', 'Treo xà thả lỏng', 'Dead hang', 'grip', 'Cẳng tay', 'Lưng,Vai', 'pullup_bar', 'safe', 'front', 'Treo xà tay thẳng, vai thả lỏng vừa phải, thở đều, không đung đưa.');
X('active_hang', 'Treo xà chủ động', 'Active hang', 'grip', 'Cẳng tay', 'Lưng,Vai', 'pullup_bar', 'safe', 'front', 'Treo xà tay thẳng, kéo hai vai xuống xa khỏi tai và giữ nguyên.');
X('towel_hang', 'Treo xà nắm khăn', 'Towel hang', 'grip', 'Cẳng tay', 'Lưng', 'pullup_bar,towel', 'safe', 'front', 'Vắt hai chiếc khăn qua xà, mỗi tay nắm một khăn và treo người.');
X('one_arm_hang_assisted', 'Treo một tay có trợ', 'Assisted one-arm hang', 'grip', 'Cẳng tay', 'Lưng,Liên sườn', 'pullup_bar,towel', 'safe', 'front', 'Một tay nắm xà, tay kia nắm khăn vắt trên xà để đỡ nhẹ, đổi bên.');
// --- legs
X('box_squat', 'Squat ngồi chạm ghế', 'Box squat', 'squat', 'Đùi trước', 'Mông', 'chair', 'safe', 'side', 'Đứng trước ghế, đẩy hông ra sau ngồi chạm nhẹ mặt ghế rồi đứng lên, gối theo hướng mũi chân.');
X('tempo_squat', 'Squat chậm', 'Tempo squat', 'squat', 'Đùi trước', 'Mông', 'none', 'safe', 'side', 'Squat hạ 3 giây, dừng 1 giây ở đáy khi đùi song song sàn, đứng lên 1 giây.');
X('goblet_squat', 'Squat ôm tạ trước ngực', 'Goblet squat', 'squat', 'Đùi trước', 'Mông,Bụng', 'weight', 'safe', 'side', 'Ôm tạ 10 kg sát ngực, squat sâu đến khi đùi song song sàn, dừng 2 giây, lưng thẳng.');
X('box_pistol', 'Squat một chân ngồi xuống ghế', 'Box pistol squat', 'squat', 'Đùi trước', 'Mông', 'chair', 'caution', 'side', 'Đứng một chân trước ghế, chân kia duỗi trước, ngồi chậm chạm ghế rồi đứng lên bằng một chân.', 'Giữ lưng thẳng, không để xương chậu cuộn ở đáy. Thay bằng squat ôm tạ nếu lưng khó chịu.');
X('assisted_pistol', 'Squat một chân có bám', 'Assisted pistol squat', 'squat', 'Đùi trước', 'Mông', 'none', 'caution', 'side', 'Một tay bám khung cửa, squat hết biên độ bằng một chân, chân kia duỗi trước.', 'Đáy squat dễ làm lưng dưới cong tròn. Chỉ xuống tới độ sâu còn giữ được lưng thẳng.');
X('split_squat_assisted', 'Chùng chân tại chỗ có bám', 'Assisted split squat', 'lunge', 'Đùi trước,Mông', 'Đùi sau', 'chair', 'safe', 'side', 'Đứng chân trước chân sau, một tay bám ghế, hạ gối sau gần chạm sàn rồi đứng lên.');
X('reverse_lunge', 'Bước lùi chùng chân', 'Reverse lunge', 'lunge', 'Đùi trước,Mông', 'Đùi sau', 'none', 'safe', 'side', 'Bước một chân ra sau, hạ gối sau gần chạm sàn, thân thẳng, rồi đạp chân trước đứng lên.');
X('bulgarian_split_squat', 'Chùng chân kiểu Bulgaria', 'Bulgarian split squat', 'lunge', 'Đùi trước,Mông', 'Đùi sau', 'chair', 'safe', 'side', 'Mu bàn chân sau đặt trên ghế, hạ thẳng xuống đến khi đùi trước song song sàn rồi đứng lên.');
X('weighted_bulgarian', 'Bulgaria ôm tạ', 'Weighted Bulgarian split squat', 'lunge', 'Đùi trước,Mông', 'Đùi sau', 'chair,weight', 'safe', 'side', 'Chùng chân kiểu Bulgaria với tạ 10 kg ôm sát ngực, hạ 3 giây.');
X('skater_squat', 'Squat trượt băng', 'Skater squat', 'lunge', 'Đùi trước,Mông', 'Đùi sau', 'mat', 'safe', 'side', 'Đứng một chân, chân sau co lên, hạ đến khi gối sau chạm nhẹ đệm rồi đứng lên, tay đưa trước giữ thăng bằng.');
X('low_step_up', 'Bước lên bậc thấp', 'Low step-up', 'lunge', 'Đùi trước,Mông', 'Bắp chân', 'chair', 'safe', 'side', 'Đặt cả bàn chân lên bậc cao 20–30 cm, dồn lực vào chân trên để đứng thẳng, hạ chậm.');
X('high_step_up', 'Bước lên ghế cao', 'High step-up', 'lunge', 'Đùi trước,Mông', 'Bắp chân', 'chair', 'safe', 'side', 'Đặt một chân lên ghế cao ngang gối, đứng thẳng lên bằng chân đó, không lấy đà chân dưới.');
X('eccentric_step_down', 'Hạ chậm một chân từ ghế', 'Eccentric step-down', 'lunge', 'Đùi trước,Mông', 'Bắp chân', 'chair', 'safe', 'side', 'Đứng một chân trên ghế, hạ chậm 4 giây đến khi gót chân kia chạm nhẹ sàn rồi đứng lên.');
X('weighted_step_up', 'Bước lên ghế ôm tạ', 'Weighted step-up', 'lunge', 'Đùi trước,Mông', 'Bắp chân', 'chair,weight', 'safe', 'side', 'Bước lên ghế cao với tạ 10 kg ôm sát ngực.');
X('shrimp_squat', 'Squat con tôm có trợ', 'Assisted shrimp squat', 'lunge', 'Đùi trước,Mông', 'Đùi sau', 'mat', 'caution', 'side', 'Một tay nắm mũi chân sau ở sau mông, tay kia bám tường, hạ gối sau chạm đệm rồi đứng lên.', 'Thân đổ về trước nhiều. Thay bằng squat trượt băng nếu lưng mỏi.');
X('glute_bridge', 'Cầu mông', 'Glute bridge', 'hinge', 'Mông,Đùi sau', 'Lưng dưới', 'mat', 'safe', 'side', 'Nằm ngửa gối co, đạp gót nâng hông đến khi gối–hông–vai thẳng hàng, siết mông 1 giây.');
X('single_leg_glute_bridge', 'Cầu mông một chân', 'Single-leg glute bridge', 'hinge', 'Mông,Đùi sau', 'Lưng dưới', 'mat', 'safe', 'side', 'Cầu mông với một chân duỗi thẳng trên không, hông giữ ngang, không xoay.');
X('hip_thrust', 'Đẩy hông kê vai lên ghế', 'Hip thrust', 'hinge', 'Mông,Đùi sau', 'Lưng dưới', 'chair,weight', 'safe', 'side', 'Tựa bả vai lên mép ghế, tạ 10 kg đặt trên hông, đẩy hông lên ngang gối, cằm hơi cúi.', 'Dừng khi hông ngang gối, không ưỡn lưng ở đỉnh.');
X('single_leg_hip_thrust', 'Đẩy hông một chân', 'Single-leg hip thrust', 'hinge', 'Mông,Đùi sau', 'Lưng dưới', 'chair', 'safe', 'side', 'Tựa bả vai lên ghế, đẩy hông bằng một chân, chân kia co lên.');
X('weighted_sl_hip_thrust', 'Đẩy hông một chân có tạ', 'Weighted single-leg hip thrust', 'hinge', 'Mông,Đùi sau', 'Lưng dưới', 'chair,weight', 'safe', 'side', 'Đẩy hông một chân với tạ 10 kg đặt trên hông, hạ 3 giây.');
X('wall_hip_hinge', 'Gập hông chạm mông vào tường', 'Wall-tap hip hinge', 'hinge', 'Mông,Đùi sau', 'Lưng dưới', 'wall', 'safe', 'side', 'Đứng cách tường một bàn chân, gối hơi chùng, đẩy mông ra sau chạm tường với lưng thẳng rồi đứng lên.');
X('good_morning', 'Gập hông tay sau đầu', 'Bodyweight good morning', 'hinge', 'Mông,Đùi sau', 'Lưng dưới', 'none', 'caution', 'side', 'Tay đặt sau đầu, gối hơi chùng, gập người từ hông với lưng thẳng đến khi thân gần song song sàn.', 'Chỉ gập tới đâu còn giữ được lưng thẳng. Thay bằng gập hông chạm tường nếu lưng mỏi.');
X('kickstand_rdl', 'Gập hông chân trụ', 'Kickstand Romanian deadlift', 'hinge', 'Mông,Đùi sau', 'Lưng dưới', 'none', 'caution', 'side', 'Dồn trọng lượng vào chân trước, mũi chân sau chạm nhẹ sàn, gập hông với lưng thẳng rồi đứng lên.', 'Giữ lưng thẳng, tay trượt dọc chân. Thay bằng cầu mông một chân nếu lưng mỏi.');
X('single_leg_rdl', 'Gập hông một chân', 'Single-leg Romanian deadlift', 'hinge', 'Mông,Đùi sau', 'Lưng dưới', 'none', 'caution', 'side', 'Đứng một chân, gập hông đưa thân về trước và chân kia ra sau thành một đường thẳng, lưng thẳng.', 'Giữ lưng thẳng, hông không xoay. Thay bằng gập hông chân trụ nếu mất thăng bằng hoặc lưng mỏi.');
X('weighted_single_leg_rdl', 'Gập hông một chân ôm tạ', 'Weighted single-leg Romanian deadlift', 'hinge', 'Mông,Đùi sau', 'Lưng dưới', 'weight', 'caution', 'side', 'Gập hông một chân với tạ 10 kg cầm ở tay đối diện chân trụ.', 'Tải nhẹ nhưng đòn bẩy dài. Bỏ tạ nếu lưng không giữ thẳng được.');
X('hamstring_walkout', 'Bước gót ra xa từ cầu mông', 'Hamstring walkout', 'hinge', 'Đùi sau', 'Mông', 'mat', 'safe', 'side', 'Từ tư thế cầu mông, bước hai gót ra xa từng chút đến khi chân gần thẳng rồi bước về.');
X('sliding_leg_curl', 'Cuốn đùi sau trượt gót', 'Sliding leg curl', 'hinge', 'Đùi sau', 'Mông,Bắp chân', 'towel', 'safe', 'side', 'Nằm ngửa, gót đặt trên khăn trên sàn trơn, nâng hông rồi kéo hai gót về mông và duỗi ra chậm.');
X('sl_sliding_curl_ecc', 'Trượt gót một chân hạ chậm', 'Single-leg eccentric sliding curl', 'hinge', 'Đùi sau', 'Mông,Bắp chân', 'towel', 'safe', 'side', 'Kéo hai gót về mông, nhấc một chân rồi duỗi chân còn lại ra thật chậm trong 4 giây.');
X('sl_sliding_curl', 'Cuốn đùi sau trượt gót một chân', 'Single-leg sliding curl', 'hinge', 'Đùi sau', 'Mông,Bắp chân', 'towel', 'safe', 'side', 'Cuốn và duỗi gót bằng một chân, hông luôn nâng cao.');
X('nordic_negative', 'Nordic hạ chậm', 'Nordic curl negative', 'hinge', 'Đùi sau', 'Mông,Bắp chân', 'mat', 'safe', 'side', 'Quỳ gối, gót móc dưới giường, thân thẳng từ gối đến đầu, đổ người về trước thật chậm rồi chống tay đẩy về.');
X('calf_raise', 'Nhón gót hai chân', 'Calf raise', 'calf', 'Bắp chân', '', 'wall', 'safe', 'side', 'Đứng bám nhẹ tường, nhón gót lên cao nhất, dừng 1 giây, hạ chậm.');
X('deficit_calf_raise', 'Nhón gót trên bậc', 'Deficit calf raise', 'calf', 'Bắp chân', '', 'chair,wall', 'safe', 'side', 'Đứng nửa bàn chân trên mép bậc, hạ gót thấp hơn bậc rồi nhón lên cao nhất, dừng 2 giây.');
X('single_leg_calf_raise', 'Nhón gót một chân', 'Single-leg calf raise', 'calf', 'Bắp chân', '', 'wall', 'safe', 'side', 'Đứng một chân bám tường, nhón gót lên cao nhất rồi hạ chậm.');
X('sl_deficit_calf_raise', 'Nhón gót một chân trên bậc', 'Single-leg deficit calf raise', 'calf', 'Bắp chân', '', 'chair,wall', 'safe', 'side', 'Nhón gót một chân trên mép bậc, hạ gót thấp hơn bậc, dừng 2 giây ở đỉnh.');
X('weighted_sl_calf_raise', 'Nhón gót một chân ôm tạ', 'Weighted single-leg calf raise', 'calf', 'Bắp chân', '', 'chair,wall,weight', 'safe', 'side', 'Nhón gót một chân trên bậc, tay cùng bên cầm tạ 10 kg.');
// --- core
X('side_plank_knee', 'Plank nghiêng chống gối', 'Knee side plank', 'core_lateral', 'Liên sườn', 'Bụng,Mông', 'mat', 'safe', 'front', 'Nằm nghiêng chống khuỷu tay và gối, nâng hông để vai–hông–gối thẳng hàng.');
X('side_plank', 'Plank nghiêng', 'Side plank', 'core_lateral', 'Liên sườn', 'Bụng,Mông,Vai', 'mat', 'safe', 'front', 'Nằm nghiêng chống khuỷu tay và cạnh bàn chân, thân thẳng từ đầu đến gót.');
X('side_plank_leg_raise', 'Plank nghiêng nâng chân', 'Side plank with leg raise', 'core_lateral', 'Liên sườn', 'Mông,Bụng', 'mat', 'safe', 'front', 'Giữ plank nghiêng và nâng chân trên lên cao ngang hông.');
X('side_plank_elevated', 'Plank nghiêng kê cao chân', 'Feet-elevated side plank', 'core_lateral', 'Liên sườn', 'Bụng,Mông,Vai', 'mat,chair', 'safe', 'front', 'Plank nghiêng với hai bàn chân đặt trên ghế.');
X('copenhagen_short', 'Plank Copenhagen kê gối', 'Short-lever Copenhagen plank', 'core_lateral', 'Liên sườn', 'Mông,Bụng', 'mat,chair', 'safe', 'front', 'Plank nghiêng với gối chân trên đặt trên ghế, chân dưới lơ lửng, hông nâng cao.');
X('dead_bug_legs', 'Dead bug chỉ hạ chân', 'Dead bug (legs only)', 'core_anti_extension', 'Bụng', 'Liên sườn', 'mat', 'safe', 'side', 'Nằm ngửa, tay chỉ lên trần, hông và gối gập 90°, ép lưng dưới sát sàn và hạ từng gót chạm sàn.');
X('dead_bug', 'Dead bug', 'Dead bug', 'core_anti_extension', 'Bụng', 'Liên sườn', 'mat', 'safe', 'side', 'Nằm ngửa, duỗi chậm tay và chân đối bên về phía sàn trong khi lưng dưới vẫn ép sát sàn, rồi đổi bên.');
X('hollow_tuck_hold', 'Giữ thân lõm co gối', 'Tuck hollow hold', 'core_anti_extension', 'Bụng', 'Liên sườn', 'mat', 'caution', 'side', 'Nằm ngửa, ép lưng dưới sát sàn, nhấc vai và hai gối co lên, tay duỗi dọc thân.', 'Dừng ngay khi lưng dưới rời sàn. Thay bằng dead bug.');
X('hanging_knee_raise', 'Treo xà nâng gối', 'Hanging knee raise', 'core_flexion', 'Bụng', 'Cẳng tay,Liên sườn', 'pullup_bar', 'caution', 'side', 'Treo xà, cuộn xương chậu và nâng hai gối lên ngang hông, hạ chậm, không đung đưa.', 'Cơ gập hông kéo mạnh vào thắt lưng. Thay bằng dead bug nếu lưng khó chịu.');
X('hollow_hold', 'Giữ thân lõm', 'Hollow hold', 'core_anti_extension', 'Bụng', 'Liên sườn', 'mat', 'caution', 'side', 'Nằm ngửa, ép lưng dưới sát sàn, tay duỗi qua đầu và chân duỗi thẳng, nhấc khỏi sàn khoảng 20 cm.', 'Đòn bẩy dài. Co gối lại ngay khi lưng dưới rời sàn.');
X('incline_plank', 'Plank kê cao tay', 'Incline plank', 'core_anti_extension', 'Bụng', 'Vai,Liên sườn', 'chair', 'safe', 'side', 'Chống hai cẳng tay lên mặt ghế, thân thẳng, siết mông và bụng.');
X('plank', 'Plank chống khuỷu', 'Forearm plank', 'core_anti_extension', 'Bụng', 'Vai,Liên sườn', 'mat', 'safe', 'side', 'Chống khuỷu tay và mũi chân, thân thẳng, siết mông, hạ sườn; chia thành nhiều lần giữ ngắn.', 'Dừng khi hông bắt đầu võng.');
X('plank_shoulder_tap', 'Plank chạm vai', 'Plank shoulder tap', 'core_anti_rotation', 'Bụng', 'Liên sườn,Vai', 'mat', 'safe', 'front', 'Tư thế chống đẩy, chân rộng, luân phiên nhấc một tay chạm vai đối diện mà hông không xoay.', SAG);
X('body_saw', 'Plank trượt cưa', 'Body saw', 'core_anti_extension', 'Bụng', 'Vai,Liên sườn', 'mat,towel', 'caution', 'side', 'Plank chống khuỷu với mũi chân trên khăn, đẩy người ra sau rồi kéo về như lưỡi cưa.', 'Biên độ ngắn, dừng trước khi hông võng. Thay bằng plank chạm vai.');
X('knee_ab_wheel', 'Lăn bánh xe từ gối', 'Kneeling ab-wheel rollout', 'core_anti_extension', 'Bụng', 'Vai,Lưng', 'mat,ab_wheel', 'caution', 'side', 'Quỳ gối, lăn bánh xe ra trước đến khi còn giữ được lưng thẳng rồi kéo về.', 'Đòn bẩy dài, lưng dễ sụp. Thay bằng plank trượt cưa.');
X('pallof_kneel', 'Đẩy dây chống xoay tư thế quỳ', 'Half-kneeling Pallof press', 'core_anti_rotation', 'Liên sườn', 'Bụng', 'band,mat', 'safe', 'front', 'Quỳ một gối, dây móc ngang hông ở bên cạnh, đẩy hai tay thẳng ra trước ngực mà thân không xoay.');
X('pallof_stand', 'Đẩy dây chống xoay tư thế đứng', 'Standing Pallof press', 'core_anti_rotation', 'Liên sườn', 'Bụng', 'band', 'safe', 'front', 'Đứng nghiêng với điểm móc dây, đẩy hai tay thẳng ra trước ngực, giữ 2 giây, thân không xoay.');
X('suitcase_hold', 'Xách tạ một bên', 'Suitcase hold', 'core_lateral', 'Liên sườn', 'Cẳng tay,Bụng', 'weight', 'safe', 'front', 'Đứng thẳng xách tạ 10 kg một tay, vai ngang nhau, thân không nghiêng.');
X('suitcase_march', 'Xách tạ một bên dậm chân', 'Suitcase march', 'core_lateral', 'Liên sườn', 'Cẳng tay,Bụng,Mông', 'weight', 'safe', 'front', 'Xách tạ 10 kg một tay, luân phiên nâng gối chậm tại chỗ, thân không nghiêng.');
X('bear_shoulder_tap', 'Tư thế gấu chạm vai', 'Bear shoulder tap', 'core_anti_rotation', 'Liên sườn', 'Bụng,Vai', 'mat', 'safe', 'front', 'Chống tay và mũi chân, gối nhấc khỏi sàn 3 cm, luân phiên chạm vai đối diện mà hông không xoay.');
X('quadruped_leg_ext', 'Duỗi chân tư thế bốn điểm', 'Quadruped leg extension', 'core_anti_rotation', 'Lưng dưới', 'Mông', 'mat', 'safe', 'side', 'Chống tay và gối, lưng phẳng, duỗi thẳng một chân ra sau ngang hông, giữ 5 giây.');
X('bird_dog', 'Chim – chó', 'Bird-dog', 'core_anti_rotation', 'Lưng dưới', 'Mông,Bụng,Vai', 'mat', 'safe', 'side', 'Chống tay và gối, duỗi tay và chân đối bên thành đường thẳng, giữ 6–8 giây, hông không xoay.');
X('bird_dog_elbow_knee', 'Chim – chó chạm khuỷu gối', 'Bird-dog elbow to knee', 'core_anti_rotation', 'Lưng dưới', 'Mông,Bụng,Vai', 'mat', 'safe', 'side', 'Từ tư thế chim – chó, kéo khuỷu tay và gối đối bên chạm nhau dưới bụng rồi duỗi ra, lưng không cong.');
X('bear_bird_dog', 'Chim – chó tư thế gấu', 'Bear bird-dog', 'core_anti_rotation', 'Lưng dưới', 'Bụng,Mông,Vai', 'mat', 'safe', 'side', 'Chống tay và mũi chân, gối nhấc khỏi sàn 3 cm, duỗi tay và chân đối bên, giữ 3 giây.');
X('reverse_hyper', 'Nâng chân nằm sấp trên giường', 'Reverse hyperextension', 'hinge', 'Lưng dưới', 'Mông,Đùi sau', 'table', 'caution', 'side', 'Nằm sấp trên mép giường, hông ở mép, tay bám, nâng hai chân thẳng lên ngang thân rồi hạ chậm.', 'Chỉ nâng tới ngang thân, không ưỡn. Thay bằng chim – chó tư thế gấu.');
// --- conditioning
X('march_high_knees', 'Bước tại chỗ nâng cao gối', 'High-knee march', 'cardio', '', 'Đùi trước,Bụng', 'none', 'safe', 'side', 'Bước tại chỗ nhanh, nâng gối ngang hông, vung tay, không nhảy.');
X('step_jack', 'Jumping jack không nhảy', 'Step jack', 'cardio', '', 'Vai,Mông', 'none', 'safe', 'front', 'Bước một chân sang ngang đồng thời vung hai tay qua đầu, luân phiên hai bên.');
X('shadow_box', 'Đấm gió', 'Shadow boxing', 'cardio', '', 'Vai,Liên sườn', 'none', 'safe', 'side', 'Đứng thế võ, đấm thẳng luân phiên hai tay, chân nhún nhẹ.');
X('incline_mountain_climber', 'Leo núi chậm kê cao tay', 'Incline mountain climber', 'cardio', '', 'Bụng,Vai', 'chair', 'caution', 'side', 'Hai tay trên ghế, thân thẳng, luân phiên kéo gối về ngực chậm rãi.', 'Giữ lưng thẳng, không làm nhanh. Thay bằng bước tại chỗ nâng cao gối.');
X('brisk_walk', 'Đi bộ nhanh', 'Brisk walk', 'cardio', '', 'Bắp chân,Mông', 'none', 'safe', 'side', 'Đi bộ ở mức vẫn nói chuyện được thành câu.');
// --- mobility and stretching
X('wrist_prep', 'Xoay và ép cổ tay', 'Wrist circles and rocks', 'mobility', '', 'Cẳng tay', 'mat', 'safe', 'side', 'Xoay cổ tay 10 vòng mỗi chiều, rồi chống tay tư thế bốn điểm và đưa người tới lui.');
X('arm_circles', 'Xoay vai vòng tròn', 'Arm circles', 'mobility', '', 'Vai', 'none', 'safe', 'front', 'Xoay hai tay 10 vòng ra trước và 10 vòng ra sau, biên độ tăng dần.');
X('band_pass_through', 'Đưa dây qua đầu ra sau lưng', 'Band pass-through', 'mobility', '', 'Vai,Ngực', 'band', 'safe', 'side', 'Hai tay nắm dây rộng, đưa dây chậm qua đầu ra sau lưng rồi quay lại, không ưỡn lưng.');
X('wall_slide', 'Trượt tay trên tường', 'Wall slide', 'mobility', '', 'Vai,Lưng', 'wall', 'safe', 'front', 'Lưng và cẳng tay áp tường, trượt tay lên xuống chậm mà lưng dưới vẫn gần tường.');
X('scap_pushup', 'Nhún bả vai tư thế chống đẩy', 'Scapular push-up', 'mobility', '', 'Vai,Ngực', 'mat', 'safe', 'side', 'Tư thế chống đẩy tay thẳng, để ngực chùng xuống giữa hai bả vai rồi đẩy lưng trên lên.');
X('cat_camel', 'Mèo – lạc đà', 'Cat-camel', 'mobility', '', 'Lưng dưới,Lưng', 'mat', 'safe', 'side', 'Chống tay và gối, cong lưng lên rồi võng nhẹ xuống trong vùng không đau, 5–8 lượt chậm.');
X('tspine_rotation', 'Xoay ngực tư thế bốn điểm', 'Quadruped thoracic rotation', 'mobility', '', 'Lưng', 'mat', 'safe', 'side', 'Chống tay và gối, một tay đặt sau đầu, xoay khuỷu tay lên trần, mắt nhìn theo.');
X('leg_swings', 'Lắc chân trước sau', 'Leg swings', 'mobility', '', 'Đùi sau,Mông', 'wall', 'safe', 'side', 'Bám tường, lắc một chân ra trước và ra sau với biên độ vừa, thân thẳng.');
X('lunge_reach', 'Bước lùi chùng chân vươn tay', 'Reverse lunge with reach', 'mobility', '', 'Đùi trước,Mông', 'none', 'safe', 'side', 'Bước lùi chùng chân, siết mông chân sau và vươn hai tay thẳng lên trần.');
X('knee_to_wall', 'Đẩy gối chạm tường', 'Knee-to-wall ankle mobilisation', 'mobility', '', 'Bắp chân', 'wall', 'safe', 'side', 'Mũi chân cách tường một gang tay, đẩy gối chạm tường mà gót không nhấc.');
X('mcgill_curl_up', 'Gập bụng McGill', 'McGill curl-up', 'mobility', '', 'Bụng', 'mat', 'safe', 'side', 'Nằm ngửa, một gối co, hai tay lót dưới thắt lưng, nhấc đầu và vai 2–5 cm, giữ 8–10 giây.');
X('single_leg_balance', 'Đứng thăng bằng một chân', 'Single-leg balance', 'skill', '', 'Bắp chân,Mông', 'none', 'safe', 'front', 'Đứng một chân, gối hơi chùng, hông ngang, giữ yên; khó hơn thì nhắm mắt.');
X('wall_handstand_hold', 'Trồng chuối úp mặt vào tường', 'Chest-to-wall handstand hold', 'skill', '', 'Vai,Bụng', 'wall,mat', 'caution', 'side', 'Đi chân lên tường đến khi thân gần thẳng đứng, siết bụng và mông, giữ rồi bước xuống.', 'Chỉ giữ khi thân còn thẳng, không ưỡn lưng. Thay bằng chống đẩy gập hông giữ tĩnh.');
X('forearm_stretch', 'Giãn cẳng tay', 'Wrist flexor and extensor stretch', 'stretch', '', 'Cẳng tay', 'none', 'safe', 'front', 'Duỗi thẳng một tay, tay kia kéo nhẹ bàn tay ngửa lên rồi cụp xuống.');
X('pec_stretch', 'Giãn ngực ở khung cửa', 'Doorway pec stretch', 'stretch', '', 'Ngực,Vai', 'wall', 'safe', 'side', 'Cẳng tay tì vào khung cửa, khuỷu ngang vai, bước một chân lên trước đến khi căng ngực.');
X('biceps_stretch', 'Giãn tay trước vào tường', 'Wall biceps stretch', 'stretch', '', 'Tay trước,Vai', 'wall', 'safe', 'front', 'Áp thẳng tay lên tường ngang vai, lòng bàn tay vào tường, xoay người ra xa bằng cách bước chân.');
X('cross_body_stretch', 'Giãn vai sau', 'Cross-body shoulder stretch', 'stretch', '', 'Vai', 'none', 'safe', 'front', 'Kéo một tay thẳng ngang qua ngực bằng tay còn lại.');
X('triceps_stretch', 'Giãn tay sau qua đầu', 'Overhead triceps stretch', 'stretch', '', 'Tay sau', 'none', 'safe', 'front', 'Đưa khuỷu tay lên cao sau đầu, tay kia kéo nhẹ khuỷu vào trong, không ưỡn lưng.');
X('lat_stretch', 'Giãn xô tư thế quỳ', 'Kneeling lat stretch on chair', 'stretch', '', 'Lưng,Tay sau', 'chair,mat', 'safe', 'side', 'Quỳ trước ghế, đặt hai khuỷu tay lên mặt ghế, đẩy ngực xuống và hông ra sau, lưng dưới thẳng.');
X('hip_flexor_stretch', 'Giãn cơ gập hông quỳ một gối', 'Half-kneeling hip flexor stretch', 'stretch', '', 'Đùi trước', 'mat', 'safe', 'side', 'Quỳ một gối, siết mông chân sau và cuộn nhẹ xương chậu, đẩy hông về trước.');
X('quad_stretch', 'Giãn đùi trước nằm nghiêng', 'Side-lying quad stretch', 'stretch', '', 'Đùi trước', 'mat', 'safe', 'side', 'Nằm nghiêng, tay nắm cổ chân trên kéo gót về mông, lưng giữ thẳng.');
X('hamstring_stretch', 'Giãn đùi sau nằm ngửa', 'Supine hamstring stretch', 'stretch', '', 'Đùi sau', 'mat,towel', 'safe', 'side', 'Nằm ngửa, vòng khăn qua bàn chân và kéo chân thẳng lên trần, lưng dưới nằm yên trên sàn.');
X('figure4_stretch', 'Giãn mông hình số 4', 'Supine figure-4 stretch', 'stretch', '', 'Mông', 'mat', 'safe', 'side', 'Nằm ngửa, gác cổ chân lên gối đối diện, ôm đùi kéo nhẹ về ngực.');
X('adductor_stretch', 'Giãn đùi trong', 'Side-lunge adductor stretch', 'stretch', '', 'Mông,Đùi sau', 'none', 'safe', 'front', 'Đứng chân rộng, dồn người sang một bên, chân kia duỗi thẳng, lưng thẳng.');
X('calf_stretch', 'Giãn bắp chân vào tường', 'Wall calf stretch', 'stretch', '', 'Bắp chân', 'wall', 'safe', 'side', 'Chống tay vào tường, chân sau duỗi thẳng gót ép sàn, rồi chùng gối chân sau.');
X('neck_stretch', 'Giãn cổ nghiêng bên', 'Neck side stretch', 'stretch', '', 'Vai', 'none', 'safe', 'front', 'Nghiêng tai về phía vai, tay cùng bên kéo rất nhẹ.');

// ---------------------------------------------------------------- routines
const R = {};
const routine = (id, name, kind, items) => {
  const list = items.map(([ex, sec, perSide = false, note = '']) => ({ ex, sec, perSide, reps: '', note }));
  const total = list.reduce((a, it) => a + it.sec * (it.perSide ? 2 : 1), 0);
  R[id] = { name, kind, totalMin: Math.round(total / 60), items: list };
};
routine('wu_push', 'Khởi động ngày đẩy', 'warmup', [['arm_circles', 30], ['wrist_prep', 45], ['cat_camel', 30], ['scap_pushup', 30], ['band_pull_apart', 30, false, 'Dây nhẹ'], ['wall_slide', 40], ['incline_pushup', 45, false, '8–10 lần dễ'], ['incline_pike_pushup', 40, false, '5–6 lần dễ']]);
routine('wu_pull', 'Khởi động ngày kéo', 'warmup', [['arm_circles', 30], ['wrist_prep', 30], ['cat_camel', 30], ['band_pass_through', 40], ['band_pull_apart', 30, false, 'Dây nhẹ'], ['tspine_rotation', 20, true], ['dead_hang_assisted', 20], ['scap_pullup', 30, false, '5–6 lần'], ['band_row', 40, false, '10 lần dễ']]);
routine('wu_upper', 'Khởi động thân trên', 'warmup', [['arm_circles', 30], ['wrist_prep', 45], ['band_pass_through', 30], ['scap_pushup', 30], ['wall_slide', 40], ['dead_hang_assisted', 20], ['scap_pullup', 25, false, '5 lần'], ['incline_pushup', 40, false, '8 lần dễ'], ['band_row', 40, false, '10 lần dễ']]);
routine('wu_lower', 'Khởi động thân dưới', 'warmup', [['cat_camel', 30], ['leg_swings', 25, true], ['knee_to_wall', 20, true], ['wall_hip_hinge', 40, false, '8–10 lần'], ['lunge_reach', 25, true], ['glute_bridge', 40, false, '10 lần'], ['box_squat', 40, false, '8–10 lần']]);
routine('cd_push', 'Giãn cơ sau ngày đẩy', 'cooldown', [['pec_stretch', 30, true], ['triceps_stretch', 30, true], ['cross_body_stretch', 30, true], ['forearm_stretch', 30, true], ['lat_stretch', 30], ['neck_stretch', 15, true]]);
routine('cd_pull', 'Giãn cơ sau ngày kéo', 'cooldown', [['lat_stretch', 30], ['biceps_stretch', 30, true], ['cross_body_stretch', 30, true], ['forearm_stretch', 30, true], ['pec_stretch', 25, true], ['neck_stretch', 15, true]]);
routine('cd_upper', 'Giãn cơ sau ngày thân trên', 'cooldown', [['pec_stretch', 30, true], ['lat_stretch', 30], ['biceps_stretch', 25, true], ['triceps_stretch', 25, true], ['cross_body_stretch', 25, true], ['forearm_stretch', 25, true], ['neck_stretch', 15, true]]);
routine('cd_lower', 'Giãn cơ sau ngày chân', 'cooldown', [['hip_flexor_stretch', 30, true], ['quad_stretch', 30, true], ['hamstring_stretch', 30, true], ['figure4_stretch', 30, true], ['calf_stretch', 30, true]]);
routine('cd_lower_core', 'Giãn cơ sau ngày thân dưới và bụng', 'cooldown', [['hip_flexor_stretch', 30, true], ['hamstring_stretch', 30, true], ['figure4_stretch', 30, true], ['adductor_stretch', 25, true], ['calf_stretch', 30, true]]);
const LIGHT_COMMON = [['cat_camel', 60], ['wrist_prep', 60], ['tspine_rotation', 30, true], ['mcgill_curl_up', 60, false, '6 lần, mỗi lần giữ 8–10 giây'], ['side_plank_knee', 30, true, '3 lần giữ 8–10 giây, nhẹ nhàng'], ['bird_dog', 30, true, '3 lần giữ 8–10 giây'], ['wall_hip_hinge', 60, false, '10 lần chậm'], ['hip_flexor_stretch', 30, true], ['hamstring_stretch', 30, true], ['figure4_stretch', 30, true], ['pec_stretch', 30, true], ['lat_stretch', 30]];
routine('light_1', 'Ngày nhẹ Series 1', 'light', [...LIGHT_COMMON, ['single_leg_balance', 30, true], ['brisk_walk', 900, false, 'Vừa đi vừa nói chuyện được']]);
routine('light_2', 'Ngày nhẹ Series 2', 'light', [...LIGHT_COMMON, ['dead_hang', 20, false, 'Thả lỏng, 1 lượt'], ['single_leg_balance', 30, true, 'Nhắm mắt'], ['brisk_walk', 900, false, 'Vừa đi vừa nói chuyện được']]);
routine('light_3', 'Ngày nhẹ Series 3', 'light', [...LIGHT_COMMON, ['dead_hang', 20, false, 'Thả lỏng, 1 lượt'], ['wall_handstand_hold', 40, false, '2 lần giữ 15–20 giây, bỏ qua nếu lưng mỏi'], ['brisk_walk', 900, false, 'Vừa đi vừa nói chuyện được']]);

// ---------------------------------------------------------------- ladders: [series1, series2, series3], each = 3 levels [exercise, reps]
const LAD = {
  hpush: [[['incline_pushup', '8-12'], ['pushup', '10-15'], ['decline_pushup', '8-12']], [['pushup', '10-15'], ['decline_pushup', '8-12'], ['weighted_pushup', '8-12']], [['decline_pushup', '10-12'], ['weighted_pushup', '8-12'], ['archer_pushup', '5-8/bên']]],
  hpushB: [[['incline_pushup', '8-12'], ['wide_pushup', '8-12'], ['deficit_pushup', '8-12']], [['wide_pushup', '10-12'], ['deficit_pushup', '8-12'], ['ring_pushup', '8-12']], [['deficit_pushup', '10-12'], ['ring_pushup', '8-12'], ['pseudo_planche_pushup', '6-10']]],
  tri: [[['incline_close_pushup', '8-12'], ['close_pushup', '8-12'], ['diamond_pushup', '8-12']], [['close_pushup', '10-12'], ['diamond_pushup', '8-12'], ['decline_diamond_pushup', '8-12']], [['diamond_pushup', '10-12'], ['decline_diamond_pushup', '8-12'], ['assisted_dip', '6-10']]],
  vpush: [[['incline_pike_pushup', '6-10'], ['pike_pushup', '6-10'], ['elevated_pike_pushup', '6-10']], [['pike_pushup', '8-10'], ['elevated_pike_pushup', '6-10'], ['deficit_pike_pushup', '5-8']], [['elevated_pike_pushup', '8-10'], ['deficit_pike_pushup', '6-8'], ['wall_hspu_negative', '3-5']]],
  rdelt: [[['band_pull_apart', '12-15'], ['band_face_pull', '12-15'], ['band_w_pull', '10-12']], [['band_face_pull', '12-15'], ['band_w_pull', '12-15'], ['ring_face_pull', '10-12']], [['band_w_pull', '12-15'], ['ring_face_pull', '10-12'], ['ring_t_fly', '8-12']]],
  hpull: [[['band_row', '10-15'], ['inverted_row_bent', '8-12'], ['inverted_row', '8-12']], [['inverted_row_bent', '10-12'], ['inverted_row', '8-12'], ['inverted_row_elevated', '8-12']], [['inverted_row', '10-12'], ['inverted_row_elevated', '8-12'], ['archer_row', '5-8/bên']]],
  hpullB: [[['towel_door_row', '8-12'], ['underhand_row', '8-12'], ['wide_row', '8-12']], [['underhand_row', '10-12'], ['wide_row', '8-12'], ['ring_row_elevated', '8-12']], [['wide_row', '10-12'], ['ring_row_elevated', '8-12'], ['one_arm_assisted_row', '5-8/bên']]],
  vpull: [[['scap_pullup', '6-10'], ['band_pullup', '5-8'], ['negative_pullup', '3-5']], [['band_pullup', '6-8'], ['negative_pullup', '4-6'], ['pullup', '4-8']], [['negative_pullup', '5-6'], ['pullup', '5-8'], ['paused_pullup', '4-6']]],
  vpullB: [[['band_chin_hold', '10-20s'], ['band_chinup', '5-8'], ['negative_chinup', '3-5']], [['band_chinup', '6-8'], ['negative_chinup', '4-6'], ['chinup', '4-8']], [['negative_chinup', '5-6'], ['chinup', '5-8'], ['weighted_chinup', '4-6']]],
  biceps: [[['band_curl', '12-15'], ['bw_curl_bent', '8-12'], ['bw_curl', '8-12']], [['bw_curl_bent', '10-12'], ['bw_curl', '8-12'], ['bw_curl_elevated', '8-12']], [['bw_curl', '10-12'], ['bw_curl_elevated', '8-12'], ['ring_curl', '8-12']]],
  grip: [[['dead_hang_assisted', '15-20s'], ['dead_hang', '20-30s'], ['active_hang', '20-30s']], [['dead_hang', '30-40s'], ['active_hang', '30-40s'], ['towel_hang', '20-30s']], [['active_hang', '40-50s'], ['towel_hang', '30-40s'], ['one_arm_hang_assisted', '15-20s/bên']]],
  side: [[['side_plank_knee', '15-20s/bên'], ['side_plank', '20-30s/bên'], ['side_plank_leg_raise', '15-20s/bên']], [['side_plank', '25-35s/bên'], ['side_plank_leg_raise', '20-30s/bên'], ['side_plank_elevated', '20-30s/bên']], [['side_plank_leg_raise', '25-35s/bên'], ['side_plank_elevated', '25-35s/bên'], ['copenhagen_short', '15-20s/bên']]],
  absA: [[['dead_bug_legs', '6-8/bên'], ['dead_bug', '8-10/bên'], ['hollow_tuck_hold', '15-20s']], [['dead_bug', '8-10/bên'], ['hollow_tuck_hold', '20-30s'], ['hanging_knee_raise', '8-12']], [['hollow_tuck_hold', '25-35s'], ['hanging_knee_raise', '8-12'], ['hollow_hold', '20-30s']]],
  absB: [[['incline_plank', '20-30s'], ['plank', '20-30s'], ['plank_shoulder_tap', '8-10/bên']], [['plank', '30-40s'], ['plank_shoulder_tap', '8-10/bên'], ['body_saw', '8-10']], [['plank_shoulder_tap', '10-12/bên'], ['body_saw', '8-12'], ['knee_ab_wheel', '6-10']]],
  rot: [[['pallof_kneel', '8-10/bên'], ['pallof_stand', '10-12/bên'], ['suitcase_hold', '20-30s/bên']], [['pallof_stand', '10-12/bên'], ['suitcase_hold', '30-40s/bên'], ['suitcase_march', '10-12/bên']], [['suitcase_hold', '40-50s/bên'], ['suitcase_march', '12-15/bên'], ['bear_shoulder_tap', '8-10/bên']]],
  lowback: [[['quadruped_leg_ext', '6-8/bên'], ['bird_dog', '6-8/bên'], ['bird_dog_elbow_knee', '6-8/bên']], [['bird_dog', '8-10/bên'], ['bird_dog_elbow_knee', '8-10/bên'], ['bear_bird_dog', '6-8/bên']], [['bird_dog_elbow_knee', '8-10/bên'], ['bear_bird_dog', '8-10/bên'], ['reverse_hyper', '10-12']]],
  squat: [[['box_squat', '10-15'], ['tempo_squat', '10-12'], ['goblet_squat', '10-15']], [['tempo_squat', '12-15'], ['goblet_squat', '10-15'], ['box_pistol', '5-8/bên']], [['goblet_squat', '12-15'], ['box_pistol', '6-8/bên'], ['assisted_pistol', '5-8/bên']]],
  lunge: [[['split_squat_assisted', '8-10/bên'], ['reverse_lunge', '8-10/bên'], ['bulgarian_split_squat', '8-10/bên']], [['reverse_lunge', '10-12/bên'], ['bulgarian_split_squat', '8-10/bên'], ['weighted_bulgarian', '8-10/bên']], [['bulgarian_split_squat', '10-12/bên'], ['weighted_bulgarian', '8-10/bên'], ['skater_squat', '5-8/bên']]],
  step: [[['low_step_up', '8-10/bên'], ['high_step_up', '8-10/bên'], ['eccentric_step_down', '6-8/bên']], [['high_step_up', '10-12/bên'], ['eccentric_step_down', '6-8/bên'], ['weighted_step_up', '8-10/bên']], [['eccentric_step_down', '8-10/bên'], ['weighted_step_up', '8-10/bên'], ['shrimp_squat', '5-8/bên']]],
  hingeA: [[['glute_bridge', '12-15'], ['single_leg_glute_bridge', '8-10/bên'], ['hip_thrust', '10-15']], [['single_leg_glute_bridge', '10-12/bên'], ['hip_thrust', '12-15'], ['single_leg_hip_thrust', '8-10/bên']], [['hip_thrust', '12-15'], ['single_leg_hip_thrust', '8-12/bên'], ['weighted_sl_hip_thrust', '8-10/bên']]],
  hingeB: [[['wall_hip_hinge', '10-12'], ['good_morning', '10-12'], ['kickstand_rdl', '8-10/bên']], [['good_morning', '12-15'], ['kickstand_rdl', '8-10/bên'], ['single_leg_rdl', '6-8/bên']], [['kickstand_rdl', '8-10/bên'], ['single_leg_rdl', '8-10/bên'], ['weighted_single_leg_rdl', '6-8/bên']]],
  ham: [[['hamstring_walkout', '6-8'], ['sliding_leg_curl', '8-10'], ['sl_sliding_curl_ecc', '5-6/bên']], [['sliding_leg_curl', '10-12'], ['sl_sliding_curl_ecc', '6-8/bên'], ['sl_sliding_curl', '5-8/bên']], [['sl_sliding_curl_ecc', '6-8/bên'], ['sl_sliding_curl', '6-8/bên'], ['nordic_negative', '4-6']]],
  calf: [[['calf_raise', '12-15'], ['deficit_calf_raise', '12-15'], ['single_leg_calf_raise', '10-12/bên']], [['deficit_calf_raise', '15-20'], ['single_leg_calf_raise', '10-12/bên'], ['sl_deficit_calf_raise', '8-12/bên']], [['single_leg_calf_raise', '10-12/bên'], ['sl_deficit_calf_raise', '10-12/bên'], ['weighted_sl_calf_raise', '8-12/bên']]],
};
const PAT = { hpush: 'horizontal_push', hpushB: 'horizontal_push', tri: 'horizontal_push', vpush: 'vertical_push', rdelt: 'horizontal_pull', hpull: 'horizontal_pull', hpullB: 'horizontal_pull', vpull: 'vertical_pull', vpullB: 'vertical_pull', biceps: 'horizontal_pull', grip: 'grip', side: 'core_lateral', absA: 'core_anti_extension', absB: 'core_anti_extension', rot: 'core_anti_rotation', lowback: 'core_anti_rotation', squat: 'squat', lunge: 'lunge', step: 'lunge', hingeA: 'hinge', hingeB: 'hinge', ham: 'hinge', calf: 'calf' };
const NAME = { hpush: 'Đẩy ngang chính', hpushB: 'Đẩy ngang góc khác', tri: 'Tay sau', vpush: 'Đẩy qua đầu', rdelt: 'Vai sau', hpull: 'Kéo ngang chính', hpullB: 'Kéo ngang góc khác', vpull: 'Kéo dọc', vpullB: 'Kéo dọc tay ngửa', biceps: 'Tay trước', grip: 'Lực nắm', side: 'Liên sườn', absA: 'Bụng', absB: 'Bụng chống võng', rot: 'Chống xoay', lowback: 'Lưng dưới', squat: 'Squat', lunge: 'Chùng chân', step: 'Một chân', hingeA: 'Gập hông chính', hingeB: 'Gập hông góc khác', ham: 'Đùi sau', calf: 'Bắp chân' };

// slot(key, series, sets, rest, opts)
const S = (key, s, sets, rest, o = {}) => ({
  key, slot: o.name || NAME[key], pattern: PAT[key],
  levels: LAD[key][s - 1].map((x, i) => ({ level: i + 1, ex: x[0], reps: x[1] })),
  sets, restSec: rest, tempo: o.tempo || '2-0-1-0', pairWith: '', note: o.note || '', wave: !!o.wave,
});
const pair = (a, b) => { a.pairWith = b.slot; b.pairWith = a.slot; return [a, b]; };
const fin = (name, items) => ({ name, minutes: Math.round(items.reduce((t, i) => t + (i.sec + i.restSec) * i.rounds, 0) / 60), items });
const noFin = { name: '', minutes: 0, items: [] };

function days(s) {
  const T = s >= 2 ? '3-1-1-0' : '2-0-1-0';   // slow lowering on the main push from Series 2
  const d1 = [S('hpush', s, 4, 90, { wave: true, tempo: T }), S('vpush', s, 3, 90, { wave: true }),
    ...pair(S('tri', s, 3, 60), S('rdelt', s, 3, 45, { note: 'Mức 1–2 dùng dây nhẹ đến vừa.' }))];
  const d2 = [S('vpull', s, 4, 105, { wave: true }), S('hpull', s, 3, 90, { wave: true, tempo: s >= 2 ? '2-1-2-0' : '2-0-1-0' }),
    ...pair(S('biceps', s, 2, 60), S('grip', s, 2, 45)),
    ...pair(S('side', s, 2, 30), S('absA', s, 2, 30))];
  const legPair = s === 1
    ? [S('lunge', s, 2, 60), S('ham', s, 2, 60)]
    : pair(S('lunge', s, s === 3 ? 3 : 2, 60), S('ham', s, s === 3 ? 3 : 2, 60));
  const d3 = [S('squat', s, 3, 90, { wave: true }), S('hingeA', s, 3, s === 1 ? 75 : 60), ...legPair,
    ...pair(S('calf', s, 2, 30), S('lowback', s, 2, 30))];
  const d5 = [...pair(S('hpushB', s, 3, 90, { wave: true }), S('hpullB', s, 3, 90, { wave: true })),
    ...pair(S('vpush', s, 3, 90, { wave: true, tempo: '3-1-1-0', name: 'Đẩy qua đầu chậm', note: 'Hạ 3 giây, dừng 1 giây ở đáy.' }), S('vpullB', s, 3, 90, { wave: true })),
    ...pair(S('tri', s, 3, 60, { name: 'Tay sau lần 2' }), S('biceps', s, 3, 60, { name: 'Tay trước lần 2' }))];
  const d6 = [S('step', s, 3, 60, { wave: true }), S('hingeB', s, 3, 60),
    ...pair(S('calf', s, 2, 30, { name: 'Bắp chân lần 2' }), S('rot', s, 2, 30)),
    ...pair(S('absB', s, 2, 30), S('lowback', s, 2, 30, { name: 'Lưng dưới lần 2' }))];
  const finisher = s === 1
    ? fin('Bài kết ít va chạm', [{ ex: 'march_high_knees', sec: 40, restSec: 20, rounds: 2 }, { ex: 'step_jack', sec: 40, restSec: 20, rounds: 2 }])
    : s === 2
      ? fin('Bài kết ít va chạm', [{ ex: 'shadow_box', sec: 45, restSec: 15, rounds: 2 }, { ex: 'step_jack', sec: 45, restSec: 15, rounds: 2 }])
      : fin('Bài kết ít va chạm', [{ ex: 'shadow_box', sec: 45, restSec: 15, rounds: 2 }, { ex: 'incline_mountain_climber', sec: 40, restSec: 20, rounds: 2 }]);
  const mk = (day, title, kind, warmup, cooldown, main, finisher2 = noFin, lightRoutine = '') => ({ day, title, kind, estMin: 0, estMinPeakWeek: 0, warmup, cooldown, main, finisher: finisher2, lightRoutine });
  return [
    mk(1, 'Đẩy: ngực, vai, tay sau', 'hard', 'wu_push', 'cd_push', d1),
    mk(2, 'Kéo: lưng, tay trước, lực nắm và bụng', 'hard', 'wu_pull', 'cd_pull', d2),
    mk(3, 'Chân: đùi, mông, bắp chân, lưng dưới', 'hard', 'wu_lower', 'cd_lower', d3),
    mk(4, 'Ngày nhẹ: vận động khớp, chăm lưng, đi bộ', 'light', '', '', [], noFin, `light_${s}`),
    mk(5, 'Thân trên: đẩy và kéo ghép cặp', 'hard', 'wu_upper', 'cd_upper', d5),
    mk(6, 'Thân dưới, bụng và bài kết', 'hard', 'wu_lower', 'cd_lower_core', d6, finisher),
    mk(7, 'Tự do', 'free', '', '', []),
  ];
}

// ---------------------------------------------------------------- timing (same formula as the checker)
const tempoSec = t => Math.max(3.5, String(t || '').split('-').reduce((a, x) => a + (Number(x) || 0), 0));
function workSec(reps, tempo) {
  const perSide = /\/bên/.test(reps);
  const r = reps.replace('/bên', '');
  const hold = /s$/.test(r);
  const top = Number(r.replace('s', '').split('-').pop());
  return (hold ? top : top * tempoSec(tempo)) * (perSide ? 2 : 1);
}
function dayMinutes(d, level, delta) {
  if (d.kind === 'free') return 0;
  if (d.kind === 'light') return R[d.lightRoutine].totalMin;
  let sec = 0; const seen = new Set();
  d.main.forEach(it => {
    if (seen.has(it.slot)) return;
    const sets = Math.max(2, it.sets + (it.wave ? delta : 0));
    const w = x => workSec(x.levels.find(l => l.level === level).reps, x.tempo);
    if (it.pairWith) {
      const p = d.main.find(x => x.slot === it.pairWith);
      seen.add(p.slot);
      sec += sets * (w(it) + w(p) + Math.max(it.restSec, p.restSec));
    } else sec += sets * (w(it) + it.restSec);
    seen.add(it.slot);
  });
  return Math.round(R[d.warmup].totalMin + R[d.cooldown].totalMin + sec / 60 + d.finisher.minutes + 0.5 * d.main.length);
}

// ---------------------------------------------------------------- sources (urls copied from the research files when present)
const research = ['training-science', 'recovery', 'nutrition-science'].map(n => readJson(`research/${n}.json`)).filter(Boolean);
const findUrl = kw => { for (const r of research) for (const f of (r.findings || [])) if ((f.source_title || '').toLowerCase().includes(kw.toLowerCase()) && f.url) return f; return null; };
const SRC = [];
const src = (id, kw, title, org, year) => { const f = findUrl(kw); SRC.push({ id, title: f ? f.source_title : title, org: f ? (f.source_org_or_authors || org) : org, year: f ? (f.year || year) : year, url: f ? f.url : '' }); };
src('acsm2009', 'Progression models', 'Progression Models in Resistance Training for Healthy Adults', 'American College of Sports Medicine', '2009');
src('acsm2011', 'Quantity and Quality of Exercise', 'Quantity and Quality of Exercise for Developing and Maintaining Fitness', 'American College of Sports Medicine', '2011');
src('acsm2026', 'Position Stand. Resistance Trainin', 'ACSM Position Stand: Resistance Training', 'American College of Sports Medicine', '2026');
src('schoenfeld2016freq', 'Resistance Training Frequency', 'Effects of Resistance Training Frequency on Measures of Muscle Hypertrophy', 'Schoenfeld, Ogborn, Krieger', '2016');
src('schoenfeld2017vol', 'Dose-response relationship between weekly', 'Dose-response relationship between weekly resistance training volume and increases in muscle mass', 'Schoenfeld, Ogborn, Krieger', '2017');
src('singer2024', 'Give it a rest', 'Give it a rest: a systematic review with Bayesian meta-analysis on inter-set rest', 'Singer et al.', '2024');
src('iversen2021', 'No Time to Lift', 'No Time to Lift? Designing Time-Efficient Training Programs', 'Iversen et al.', '2021');
src('ramoscampo2024', 'Split Versus Full-Body', 'Efficacy of Split Versus Full-Body Resistance Training', 'Ramos-Campo et al.', '2024');
src('kotarsky2018', 'Progressive Calisthenic Push-up', 'Effect of Progressive Calisthenic Push-up Training on Muscle Strength and Thickness', 'Kotarsky et al.', '2018');
src('who2020', 'World Health Organization 2020 guidelines', 'WHO 2020 guidelines on physical activity and sedentary behaviour', 'World Health Organization', '2020');
src('mcgill2009', 'Exercises for spine stabilization', 'Exercises for spine stabilization', 'McGill, Karpowicz', '2009');
src('mcgill1998', 'Low back exercises', 'Low back exercises: evidence for improving exercise regimens', 'McGill', '1998');
src('behm2016', 'Acute effects of muscle stretching', 'Acute effects of muscle stretching on physical performance, range of motion, and injury incidence', 'Behm et al.', '2016');
src('sleep2015', 'Recommended Amount of Sleep', 'Recommended Amount of Sleep for a Healthy Adult', 'AASM / Sleep Research Society', '2015');
src('meeusen2013', 'overtraining syndrome', 'Prevention, diagnosis, and treatment of the overtraining syndrome', 'ECSS / ACSM', '2013');
src('rogerson2024', 'Deloading Practices', 'Deloading Practices in Strength and Physique Sports', 'Rogerson et al.', '2024');
src('paluch2022', 'Daily steps and all-cause mortality', 'Daily steps and all-cause mortality: a meta-analysis of 15 international cohorts', 'Paluch et al.', '2022');

// ---------------------------------------------------------------- assemble
const tests = [
  { id: 't_push', name: 'Chống đẩy tối đa', how: 'Chống đẩy chuẩn liên tục, ngực gần chạm sàn, dừng khi hông võng hoặc phải nghỉ quá 2 giây.', appliesToPatterns: ['horizontal_push', 'vertical_push'], levels: [{ level: 1, rule: 'dưới 10 lần' }, { level: 2, rule: '10–24 lần' }, { level: 3, rule: 'từ 25 lần' }] },
  { id: 't_pull', name: 'Kéo ngang dưới xà thấp, gối co', how: 'Xà lắp ngang hông (hoặc mép bàn chắc), kéo ngực chạm xà liên tục. Sau đó thử 1 lần kéo xà đơn.', appliesToPatterns: ['horizontal_pull', 'vertical_pull', 'grip'], levels: [{ level: 1, rule: 'dưới 8 lần' }, { level: 2, rule: '8–15 lần' }, { level: 3, rule: 'trên 15 lần hoặc kéo được 3 cái xà đơn' }] },
  { id: 't_squat', name: 'Squat trong 60 giây', how: 'Squat không tạ, đùi xuống song song sàn, đếm số lần đúng kỹ thuật trong 60 giây.', appliesToPatterns: ['squat', 'lunge', 'hinge', 'calf'], levels: [{ level: 1, rule: 'dưới 25 lần' }, { level: 2, rule: '25–39 lần' }, { level: 3, rule: 'từ 40 lần' }] },
  { id: 't_core', name: 'Giữ plank chống khuỷu', how: 'Giữ plank đến khi hông bắt đầu võng. Ai có lưng dưới hay đau thì bắt đầu mức 1 cho nhóm bụng và gập hông dù kết quả cao hơn.', appliesToPatterns: ['core_anti_extension', 'core_anti_rotation', 'core_lateral', 'core_flexion'], levels: [{ level: 1, rule: 'dưới 30 giây' }, { level: 2, rule: '30–75 giây' }, { level: 3, rule: 'trên 75 giây' }] },
];
const finalTests = tests.map(t => ({ id: t.id, name: t.name, how: t.how }));
const WEEKS = [
  { week: 1, theme: 'Làm quen kỹ thuật', setsDelta: 0, rpe: '6-7', note: 'Mỗi hiệp dừng khi còn làm được 3–4 lần nữa. Ưu tiên đúng động tác.' },
  { week: 2, theme: 'Tích lũy', setsDelta: 0, rpe: '7-8', note: 'Giữ số hiệp, thêm số lần mỗi hiệp. Dừng khi còn 2–3 lần.' },
  { week: 3, theme: 'Đỉnh', setsDelta: 1, rpe: '8-9', note: 'Các bài chính thêm 1 hiệp. Hiệp cuối có thể sát giới hạn, trừ bài gập hông và bụng.' },
  { week: 4, theme: 'Giảm tải và chốt', setsDelta: -1, rpe: '6-7', note: 'Các bài chính bớt 1 hiệp để hồi phục trước bài kiểm tra ngày 29.' },
];
const PROG = 'Tăng tiến kép: khi tất cả các hiệp đạt số lần cao nhất của khoảng lặp với động tác sạch trong 2 buổi liên tiếp, app chuyển bài đó lên mức kế tiếp. Chưa đạt thì giữ mức và cố thêm 1 lần mỗi buổi.';
const BAR = 'Xà gắn cửa loại ống xoay phải bắt vít hai đầu đỡ vào khung, không chỉ ép ma sát; thử bằng cách đu nhẹ sát đất trước mỗi buổi. Xà treo tường chắc hơn nếu khoan được tường gạch đặc.';
const series = [
  { id: 1, name: 'Nền tảng', tagline: '30 ngày học đúng động tác và làm quen với bài kéo', goal: 'Tập đúng kỹ thuật các động tác gốc, làm khỏe gân khớp, học siết bụng và gập hông để bảo vệ lưng dưới, xây sức kéo đầu tiên.',
    equipment: [
      { item: 'Thảm tập', need: 'bắt buộc', why: 'Cho các bài nằm, quỳ và giãn cơ.', priceRangeVnd: '150.000–350.000 đ (ước tính)' },
      { item: 'Xà đơn gắn cửa hoặc treo tường', need: 'bắt buộc', why: `Tập kéo để lưng và tay trước theo kịp ngực. ${BAR}`, priceRangeVnd: '150.000–600.000 đ (ước tính)' },
      { item: 'Bộ dây kháng lực', need: 'bắt buộc', why: 'Trợ lực khi kéo xà, tập vai sau, tay trước và bài chống xoay.', priceRangeVnd: '120.000–300.000 đ (ước tính)' },
      { item: 'Tạ 10 kg đang có và một balo', need: 'khuyến nghị', why: 'Thêm tải cho squat, đẩy hông và bài xách tạ ở mức 3.', priceRangeVnd: 'đã có' },
      { item: 'Ghế chắc chắn, hai chiếc khăn', need: 'bắt buộc', why: 'Kê tay, kê chân, bước lên bậc và trượt gót.', priceRangeVnd: 'có sẵn trong nhà' },
    ],
    noEquipmentFallback: 'Thay bài kéo ngang bằng kéo người với khăn quấn qua hai tay nắm cửa (cửa phải đóng và mở về phía ngược với người tập) hoặc kéo dây ngang; thay bài kéo dọc bằng kéo dây từ trên xuống. Vẫn nên mua xà trước Series 2.',
    assessment: { when: 'Ngày 1 của tuần 1 thay buổi Đẩy bằng bài kiểm tra đầu vào và buổi học kỹ thuật (siết bụng, gập hông, tư thế chống đẩy, treo xà).', tests },
    finalTest: { when: 'Ngày 29', tests: finalTests, passRule: 'Tập đủ 28 ngày theo thứ tự và làm bài kiểm tra ngày 29 thì qua series. Kết quả kiểm tra chỉ dùng để xếp mức.', setsNextSeriesLevels: 'Series 2 bắt đầu ở đúng mức đang tập của từng nhóm động tác; cùng một mức ở Series 2 đã khó hơn Series 1.' },
    day30: 'Nghỉ hồi phục: đi bộ 20–30 phút, giãn cơ toàn thân, cân nặng, đo vòng eo và chụp ảnh ba góc.' },
  { id: 2, name: 'Sức mạnh', tagline: '30 ngày tập chậm, biến thể khó hơn và những cái kéo xà đầu tiên', goal: 'Hạ chậm 3 giây ở bài đẩy chính, dừng 1 giây ở bài kéo, chuyển sang biến thể khó hơn, ghép cặp nhiều hơn, đạt những lần kéo xà và chống đẩy gập hông kê chân đầu tiên.',
    equipment: [
      { item: 'Vòng treo thể dục', need: 'khuyến nghị', why: 'Treo lên xà đơn để kéo ngang, chống đẩy và tập vai sau ở mức 3.', priceRangeVnd: '250.000–500.000 đ (ước tính)' },
      { item: 'Parallettes (xà kép mini)', need: 'tùy chọn', why: 'Chống đẩy sâu và giảm áp lực cổ tay; có thể thay bằng hai chồng sách.', priceRangeVnd: '250.000–600.000 đ (ước tính)' },
    ],
    noEquipmentFallback: 'Chưa có vòng treo thì các bài vòng treo ở mức 3 thay bằng bài cùng nhóm trên xà thấp.',
    assessment: { when: 'Không kiểm tra lại. Mức khởi điểm lấy từ kết quả ngày 29 của Series 1.', tests: [] },
    finalTest: { when: 'Ngày 29', tests: finalTests, passRule: 'Tập đủ 28 ngày theo thứ tự và làm bài kiểm tra ngày 29 thì qua series.', setsNextSeriesLevels: 'Series 3 bắt đầu ở đúng mức đang tập của từng nhóm động tác.' },
    day30: 'Nghỉ hồi phục, đo cân nặng, vòng eo, chụp ảnh và so với ngày 30 của Series 1.' },
  { id: 3, name: 'Định hình', tagline: '30 ngày bài một tay, một chân và biến thể nâng cao', goal: 'Chuyển sang bài một bên và biến thể nâng cao ở mọi nhóm cơ, thêm một vòng cho cặp chùng chân và đùi sau, bài kết nhịp nhanh hơn. Thời lượng buổi tập vẫn giữ dưới 45 phút nên độ khó tăng bằng động tác, không bằng số hiệp.',
    equipment: [
      { item: 'Con lăn tập bụng', need: 'tùy chọn', why: 'Chỉ dùng cho mức 3 của bài bụng khi lưng dưới đã khỏe.', priceRangeVnd: '80.000–200.000 đ (ước tính)' },
      { item: 'Thêm tạ cho balo', need: 'tùy chọn', why: 'Khi chống đẩy và kéo xà đeo 10 kg đã vượt số lần mục tiêu.', priceRangeVnd: 'tùy loại' },
    ],
    noEquipmentFallback: 'Mọi bài cần vòng treo hoặc con lăn đều có bài thay thế cùng nhóm ở mức 2.',
    assessment: { when: 'Không kiểm tra lại. Mức khởi điểm lấy từ kết quả ngày 29 của Series 2.', tests: [] },
    finalTest: { when: 'Ngày 29', tests: finalTests, passRule: 'Tập đủ 28 ngày theo thứ tự và làm bài kiểm tra ngày 29 thì hoàn thành lộ trình 90 ngày.', setsNextSeriesLevels: 'Sau Series 3 có thể lặp lại Series 3 ở mức cao hơn hoặc mở series mới.' },
    day30: 'Nghỉ hồi phục, đo lại toàn bộ chỉ số và so với ngày đầu tiên.' },
].map(s => {
  const dd = days(s.id);
  dd.forEach(d => { d.estMin = dayMinutes(d, 2, 0); d.estMinPeakWeek = dayMinutes(d, 2, 1); });
  return { ...s, days: dd, weeks: WEEKS, progressionRule: PROG };
});

const MUSCLES = ['Ngực', 'Vai', 'Tay sau', 'Lưng', 'Tay trước', 'Cẳng tay', 'Đùi trước', 'Mông', 'Đùi sau', 'Bắp chân', 'Bụng', 'Liên sườn', 'Lưng dưới'];
const restMatrix = MUSCLES.map(m => {
  const hard = new Set();
  series.forEach(s => s.days.forEach(d => d.main.forEach(it => it.levels.forEach(l => { if (E[l.ex].primary.includes(m)) hard.add(d.day); }))));
  const ds = [...hard].sort((a, b) => a - b);
  let gap = 168;
  ds.forEach((d, i) => { const next = ds[(i + 1) % ds.length]; const g = ((next - d + 7) % 7 || 7) * 24; gap = Math.min(gap, g); });
  return { muscle: m, hardDays: ds, minGapHours: gap };
});

const program = {
  version: 1,
  principles: [
    { title: 'Mỗi nhóm cơ nghỉ ít nhất 48 giờ', text: 'ACSM khuyến nghị nghỉ từ 48 giờ giữa hai buổi tập nặng cùng một nhóm cơ. Trong lịch này khoảng nghỉ ngắn nhất là 72 giờ.', sourceIds: ['acsm2011', 'acsm2009'] },
    { title: 'Mỗi nhóm cơ tập 2 lần mỗi tuần', text: 'Tập mỗi nhóm cơ 2 lần mỗi tuần cho kết quả tăng cơ tốt hơn 1 lần khi tổng khối lượng như nhau hoặc cao hơn.', sourceIds: ['schoenfeld2016freq', 'ramoscampo2024'] },
    { title: 'Khoảng 10 hiệp mỗi nhóm cơ mỗi tuần', text: 'Tăng cơ tăng theo số hiệp, từ 10 hiệp mỗi tuần trở lên cho kết quả tốt hơn dưới 5 hiệp. Series 1 bắt đầu thấp hơn mức này vì động tác còn mới.', sourceIds: ['schoenfeld2017vol', 'acsm2026'] },
    { title: 'Bài không tạ vẫn tăng cơ nếu đủ khó', text: 'Chống đẩy tăng tiến qua các biến thể khó dần cho mức tăng cơ và sức mạnh tương đương đẩy ngực với tạ, miễn là mỗi hiệp gần giới hạn.', sourceIds: ['kotarsky2018'] },
    { title: 'Nghỉ 60–120 giây giữa các hiệp', text: 'Nghỉ trên 60 giây có lợi cho tăng cơ; bài đa khớp nặng nghỉ 90–120 giây, bài bụng và bài phụ nghỉ 30–60 giây.', sourceIds: ['singer2024', 'acsm2009'] },
    { title: 'Ghép cặp để giữ buổi tập dưới 45 phút', text: 'Ghép một bài đẩy với một bài kéo và dùng chung thời gian nghỉ giúp giữ nguyên khối lượng trong thời gian ngắn hơn.', sourceIds: ['iversen2021'] },
    { title: 'Bụng và lưng dưới tập kiểu giữ vững', text: 'Dùng nhóm bài giữ cột sống trung tính theo McGill (gập bụng McGill, plank nghiêng, chim – chó); không dùng gập bụng toàn phần và superman.', sourceIds: ['mcgill2009', 'mcgill1998'] },
    { title: 'Ba tuần tăng, một tuần giảm tải', text: 'Tuần 3 thêm hiệp cho bài chính, tuần 4 bớt hiệp để hồi phục trước bài kiểm tra ngày 29.', sourceIds: ['rogerson2024'] },
  ],
  sources: SRC,
  weeklySplit: [
    { day: 1, kind: 'hard', focus: 'Đẩy', muscles: ['Ngực', 'Vai', 'Tay sau'], why: 'Cách lần đẩy trước 72 giờ.' },
    { day: 2, kind: 'hard', focus: 'Kéo và bụng', muscles: ['Lưng', 'Tay trước', 'Cẳng tay', 'Bụng', 'Liên sườn'], why: 'Nhóm cơ đẩy được nghỉ.' },
    { day: 3, kind: 'hard', focus: 'Chân', muscles: ['Đùi trước', 'Mông', 'Đùi sau', 'Bắp chân', 'Lưng dưới'], why: 'Thân trên được nghỉ trọn ngày.' },
    { day: 4, kind: 'light', focus: 'Ngày nhẹ', muscles: ['Vận động khớp', 'Chăm lưng dưới', 'Đi bộ'], why: 'Hồi phục sau 3 ngày nặng.' },
    { day: 5, kind: 'hard', focus: 'Thân trên', muscles: ['Ngực', 'Vai', 'Tay sau', 'Lưng', 'Tay trước'], why: 'Đẩy cách ngày 1 là 96 giờ, kéo cách ngày 2 là 72 giờ.' },
    { day: 6, kind: 'hard', focus: 'Thân dưới và bụng', muscles: ['Đùi trước', 'Mông', 'Đùi sau', 'Bắp chân', 'Bụng', 'Liên sườn', 'Lưng dưới'], why: 'Chân cách ngày 3 là 72 giờ.' },
    { day: 7, kind: 'free', focus: 'Tự do', muscles: [], why: 'Không có bài tập.' },
  ],
  restMatrix,
  exercises: E,
  routines: R,
  series,
  recovery: {
    sleep: 'Ngủ từ 7 giờ mỗi đêm, tốt nhất 7–9 giờ, dậy cùng một giờ mỗi ngày. Thiếu ngủ khi đang ăn giảm calo làm mất cơ nhiều hơn và giảm mỡ ít hơn.',
    betweenSets: 'Bài chính nặng nghỉ 90–105 giây, bài vừa 60–75 giây, bài bụng và bài phụ 45 giây. Hiệp ghép: làm bài A, chuyển ngay sang bài B rồi mới nghỉ.',
    betweenDays: 'Mỗi nhóm cơ cách nhau ít nhất 72 giờ giữa hai buổi nặng. Mỗi ngày chỉ tập một buổi; lỡ một ngày thì tập tiếp buổi đang chờ, không tập bù hai buổi.',
    deload: 'Tuần 4 của mỗi series bớt 1 hiệp ở các bài chính. Nếu ngủ kém hoặc ốm thì tập bằng nửa số hiệp, không cố.',
    steps: 'Đi bộ 8.000–10.000 bước mỗi ngày. Đây là phần vận động chính để giảm mỡ, nhẹ cho khớp và không cản việc tăng cơ.',
    overtrainingSigns: ['Số lần lặp giảm 2 tuần liền dù ngủ và ăn đủ', 'Mệt kéo dài, ngủ khó, cáu gắt', 'Nhịp tim buổi sáng cao hơn thường lệ nhiều ngày', 'Đau khớp hoặc gân không giảm sau khởi động'],
    painRule: 'Mỏi cơ âm ỉ hai bên sau tập 1–3 ngày là bình thường. Đau nhói, đau một điểm ở khớp, hoặc đau tăng dần trong buổi tập thì dừng bài đó và chuyển xuống mức dễ hơn.',
    lowBackCare: ['Siết nhẹ bụng và giữ lưng trung tính trong mọi bài', 'Không gập cúi sâu trong 30–60 phút đầu sau khi ngủ dậy', 'Các bài gập hông chỉ xuống tới đâu còn giữ được lưng thẳng', 'Ngày nhẹ luôn có ba bài McGill với các lần giữ ngắn 8–10 giây', 'Bật chế độ bảo vệ lưng trong app để tự thay bài được đánh dấu thận trọng'],
    redFlags: ['Tê vùng bẹn hoặc quanh hậu môn, rối loạn tiểu tiện hoặc đại tiện', 'Tê hoặc yếu chân nặng lên nhanh', 'Đau lưng kèm sốt hoặc sụt cân không rõ lý do', 'Đau lan xuống dưới gối hoặc đau không giảm sau 1–2 tuần'],
    freeDayIdeas: ['Đi bộ, đạp xe nhẹ, bơi hoặc đá bóng với bạn', 'Nấu sẵn đồ ăn cho tuần mới', 'Nghỉ hoàn toàn nếu cơ thể cần'],
  },
};
fs.mkdirSync(path.join(ROOT, 'data'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'data/program.json'), JSON.stringify(program, null, 1));
console.log(`program.json: ${Object.keys(E).length} exercises, ${Object.keys(R).length} routines, ${series.length} series, sources with url: ${SRC.filter(s => s.url).length}/${SRC.length}`);
