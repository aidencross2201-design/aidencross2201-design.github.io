import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { GEAR, HOME, LOW_BAR, gearPlan, gearSummary, toBuy, homeItems, seriesExercises } from '../src/app/gear.js';
import { pickExercise, hasEquipment } from '../src/app/levels.js';

const P = JSON.parse(fs.readFileSync(new URL('../src/program.json', import.meta.url)));
const plain = s => s.replace(/⁠/g, '').replace(/ /g, ' ');
const NONE = {}, ALL = { bar: true, band: true, weight: true, rings: true, abWheel: true };
const DEFAULT = { bar: true, band: true, weight: false, rings: false, abWheel: false };   // store.js
const slot = (sid, key) => P.series[sid - 1].days.flatMap(d => d.main).find(m => m.key === key);

// The list entries (GEAR id or HOME name) that stand for each equipment tag.
const COVER = { mat: ['mat'], pullup_bar: ['bar', 'lowbar'], band: ['band'], weight: ['weight'], backpack: ['weight'],
  parallettes: ['parallettes'], rings: ['rings'], ab_wheel: ['abwheel'], chair: ['ghế chắc'], towel: ['2 khăn và sàn trơn'],
  wall: ['tường trống'], table: ['giường chắc'] };

test('gear: every piece of equipment a series can use is on its list', () => {
  for (const sid of [1, 2, 3]) {
    const listed = new Set([...gearPlan(P, sid).map(e => e.item.id), ...homeItems(P, sid)]);
    for (const id of seriesExercises(P, sid).keys()) for (const tag of P.exercises[id].equipment) {
      if (tag === 'none') continue;
      assert.ok(COVER[tag], `no list entry for the tag ${tag}`);
      const hit = COVER[tag].some(x => {
        const entry = GEAR.find(g => g.id === x) || HOME.find(h => h.name === x);
        return listed.has(x) && entry.match(P.exercises[id], id);
      });
      assert.ok(hit, `Series ${sid}: ${id} needs ${tag}`);
    }
  }
});

test('gear: the low bar exercises are the ones done under a bar at hip height', () => {
  for (const [id, ex] of Object.entries(P.exercises)) {
    // bw_curl says "Như trên…", the same set-up as bw_curl_bent
    const low = ex.equipment.includes('pullup_bar') && (/xà thấp|xà lắp ngang hông/i.test(ex.oneLine) || id === 'bw_curl');
    assert.equal(LOW_BAR.has(id), low, id);
  }
});

// item:level, then <n = already needed from the start in Series n, * = new in this series,
// ^ = needed at a lower level than in the series before.
const show = sid => gearPlan(P, sid).map(e => `${e.item.id}:${e.level}${e.since ? '<' + e.since : ''}${e.isNew ? '*' : ''}${e.sooner ? '^' : ''}`).join(' ');

test('gear: what each series needs and from which level', () => {
  assert.equal(show(1), 'mat:1 bar:1 band:1 lowbar:2 weight:3 parallettes:3');
  assert.equal(show(2), 'mat:1<1 bar:1<1 band:1<1 lowbar:1^ weight:2^ parallettes:2^ rings:3*');
  assert.equal(show(3), 'mat:1<1 bar:1<1 band:1<1 lowbar:1<2 weight:1^ parallettes:1^ rings:2^ abwheel:3* moreweight:3*');
  assert.deepEqual(homeItems(P, 1), ['ghế chắc', '2 khăn và sàn trơn', 'tường trống', 'bậc thang hoặc ghế đẩu thấp', 'cánh cửa có tay nắm']);
  assert.deepEqual(homeItems(P, 3), ['ghế chắc', '2 khăn và sàn trơn', 'tường trống', 'bậc thang hoặc ghế đẩu thấp', 'giường chắc']);
});

test('gear: summaries and the shopping list follow the switches in Cài đặt', () => {
  assert.equal(plain(gearSummary(P, 1, DEFAULT)), 'Cần mua trước Ngày 1: khoảng 450.000–1.100.000 đ.');
  assert.equal(plain(gearSummary(P, 2, ALL)), 'Mua thêm: xà thấp ngang hông nếu chưa có (0–380.000 đ).');
  assert.equal(plain(gearSummary(P, 3, DEFAULT)),
    'Mua thêm: tạ khoảng 10 kg và balo nếu chưa có (0–490.000 đ); vòng treo thể dục nếu chưa có (300.000–600.000 đ); con lăn tập bụng (140.000–300.000 đ).');
  assert.equal(plain(gearSummary(P, 3, ALL)), 'Không cần mua thêm.');
  const ids = (sid, eq) => toBuy(P, sid, eq).map(e => e.item.id).join(' ');
  assert.equal(ids(2, NONE), 'lowbar weight rings');
  assert.equal(ids(2, { ...DEFAULT, weight: true, rings: true }), 'lowbar');
  assert.equal(ids(3, DEFAULT), 'weight rings abwheel');
  assert.equal(ids(3, { ...DEFAULT, rings: true }), 'weight abwheel');
  assert.ok(!/[ \n]/.test(gearSummary(P, 1, DEFAULT).split('khoảng ')[1]), 'a price range stays on one line');
});

const FLAGS = ['bar', 'band', 'weight', 'rings', 'abWheel'];
const PULLS = ['horizontal_pull', 'vertical_pull', 'grip'];
const LAST_RESORT = new Set(['towel_door_row', 'band_pulldown', 'band_curl', 'band_pull_apart', 'band_row', 'suitcase_hold']);

test('equipment fallbacks stay in the same slot, can be done and never raise the level', () => {
  for (let m = 0; m < 2 ** FLAGS.length; m++) {
    const eq = Object.fromEntries(FLAGS.map((f, i) => [f, !!(m & (1 << i))]));
    for (const s of P.series) for (const d of s.days) for (const it of d.main) {
      const ladder = new Set(P.series.flatMap(x => x.days.flatMap(y => y.main)).filter(x => x.key === it.key).flatMap(x => x.levels.map(l => l.ex)));
      for (const lv of it.levels) {
        const p = pickExercise(P, it, lv.level, eq, s.id), planned = P.exercises[lv.ex], got = P.exercises[p.ex];
        const where = `Series ${s.id} ${it.key} level ${lv.level} ${JSON.stringify(eq)}: ${p.ex}`;
        assert.ok(hasEquipment(got, eq), where);
        assert.ok(p.level <= lv.level, where);
        assert.equal(p.substituted, !hasEquipment(planned, eq), where);
        if (!p.substituted) { assert.equal(p.ex, lv.ex, where); continue; }
        assert.ok(ladder.has(p.ex) || (PULLS.includes(it.pattern) && LAST_RESORT.has(p.ex)), where);
        if (planned.lowBack === 'safe') assert.equal(got.lowBack, 'safe', where);
      }
    }
  }
});

test('missing equipment: the move comes from the same ladder, not a towel row', () => {
  const pick = (sid, key, level, eq) => pickExercise(P, slot(sid, key), level, eq, sid).ex;
  assert.equal(pick(3, 'squat', 1, DEFAULT), 'tempo_squat');
  assert.equal(pick(3, 'absB', 3, DEFAULT), 'body_saw');
  assert.equal(pick(3, 'absB', 3, { ...DEFAULT, abWheel: true }), 'knee_ab_wheel');
  assert.equal(pick(1, 'vpullB', 1, { ...DEFAULT, band: false }), 'negative_chinup');
  assert.equal(pick(1, 'vpull', 2, { ...DEFAULT, bar: false }), 'band_pulldown');
});
