// Keyframed sample exercises. Limbs given for the left side are mirrored for the right when both use the same object.

function pushPose(theta, head, elbowOut) {
  const leg = { fk: [180 + theta, 180 + theta, -62] };
  const arm = { ik: [111, 2.6, 21], pole: [-1, 0.2, elbowOut], hand: 0, handDz: 0.18, roll: 90 };
  return { root: ['ballL', 0, 3.2], torso: theta + 1.2, head, legL: leg, legR: leg, armL: arm, armR: arm };
}

function squatPose(pelvis, torso, head, knee, arm) {
  const leg = { ik: [0, 9.5, 13], pole: [1, 0.05, knee], foot: -20, footDz: 0.24 };
  return { pelvis, torso, head, legL: leg, legR: leg, armL: arm, armR: arm };
}

function deadbugPose(aL, aR, lL, lR) {
  return { pelvis: [0, 11.6, 0], torso: 180.5, head: 177, armL: aL, armR: aR, legL: lL, legR: lR };
}
const armUp = { fk: [90, 90, 90], dz: [0.05, 0.05, 0.05] }, armBack = { fk: [171, 176, 179], dz: [0.08, 0.08, 0.08] };
const legBent = { fk: [90, 0, 80], dz: [0.03, 0.03, 0.03] }, legLong = { fk: [5, 2, 40], dz: [0.04, 0.04, 0.04] };

function pullPose(pelvisY, pelvisX, torso, head, pole, legs) {
  const arm = { ik: [0, 205, 27], pole, handDir: [0.1, 1, 0.05], roll: -90 };
  return { pelvis: [pelvisX, pelvisY, 0], torso, head, legL: legs, legR: legs, armL: arm, armR: arm };
}

export const EXERCISES = {
  pushup: {
    name: 'Chống đẩy', dur: 3.0, matX: 70, props: [],
    camera: { pos: [205, 56, 235], target: [66, 23, 0], fov: 30 },
    poses: { top: pushPose(17.4, 22, 0.75), bottom: pushPose(5.6, 12, 0.95) },
    keys: [{ t: 0, pose: 'top' }, { t: 0.5, pose: 'bottom' }, { t: 0.6, pose: 'bottom' }, { t: 0.93, pose: 'top' }, { t: 1, pose: 'top' }],
  },
  squat: {
    name: 'Squat', dur: 3.5, matX: 0, props: [],
    camera: { pos: [100, 118, 300], target: [-6, 82, 0], fov: 30 },
    poses: {
      stand: squatPose([0, 91.5, 0], 88, 88, 0.25, { fk: [-84, -78, -76], dz: [0.12, 0.06, 0.03], roll: 0 }),
      bottom: squatPose([-21, 50, 0], 57, 73, 0.42, { fk: [-4, 0, 1], dz: [0.04, 0.02, 0], roll: 90 }),
    },
    keys: [{ t: 0, pose: 'stand' }, { t: 0.46, pose: 'bottom' }, { t: 0.52, pose: 'bottom' }, { t: 0.87, pose: 'stand' }, { t: 1, pose: 'stand' }],
  },
  deadbug: {
    name: 'Dead bug', dur: 6.0, matX: 5, props: [],
    camera: { pos: [-15, 262, 215], target: [6, 12, 0], fov: 30 },
    poses: { start: deadbugPose(armUp, armUp, legBent, legBent), a: deadbugPose(armBack, armUp, legBent, legLong), b: deadbugPose(armUp, armBack, legLong, legBent) },
    keys: [{ t: 0, pose: 'start' }, { t: 0.24, pose: 'a' }, { t: 0.3, pose: 'a' }, { t: 0.5, pose: 'start' }, { t: 0.74, pose: 'b' }, { t: 0.8, pose: 'b' }, { t: 1, pose: 'start' }],
  },
  pullup: {
    name: 'Kéo xà', dur: 4.0, matX: 0, props: ['doorBar'],
    camera: { pos: [-305, 150, 255], target: [-4, 126, 0], fov: 33 },
    poses: {
      hang: pullPose(108.5, -2, 92, 90, [0.1, -0.55, 1], { fk: [-96, -112, -40], dz: [0.04, 0.02, 0.1] }),
      top: pullPose(151, -7, 97, 96, [0.25, -0.8, 1], { fk: [-99, -118, -46], dz: [0.04, 0.02, 0.1] }),
    },
    keys: [{ t: 0, pose: 'hang' }, { t: 0.38, pose: 'top' }, { t: 0.48, pose: 'top' }, { t: 0.92, pose: 'hang' }, { t: 1, pose: 'hang' }],
  },
};

// Neutral standing pose used when an exercise has no animation yet: breathes slowly while the camera turns.
EXERCISES.idle = {
  name: 'Đứng', dur: 4.0, matX: 0, props: [],
  camera: { pos: [215, 112, 255], target: [0, 86, 0], fov: 30 },
  poses: {
    a: { pelvis: [0, 92.5, 0], torso: 90, head: 89, legL: { ik: [0, 9.5, 12], pole: [1, 0, 0.15], foot: -20, footDz: 0.18 }, legR: { ik: [0, 9.5, 12], pole: [1, 0, 0.15], foot: -20, footDz: 0.18 },
      armL: { fk: [-92, -86, -86], dz: [0.3, 0.22, 0.2], roll: 0 }, armR: { fk: [-92, -86, -86], dz: [0.3, 0.22, 0.2], roll: 0 } },
    b: { pelvis: [0, 92.8, 0], torso: 90.6, head: 89.4, legL: { ik: [0, 9.5, 12], pole: [1, 0, 0.15], foot: -20, footDz: 0.18 }, legR: { ik: [0, 9.5, 12], pole: [1, 0, 0.15], foot: -20, footDz: 0.18 },
      armL: { fk: [-91, -84, -84], dz: [0.33, 0.24, 0.2], roll: 0 }, armR: { fk: [-91, -84, -84], dz: [0.33, 0.24, 0.2], roll: 0 } },
  },
  keys: [{ t: 0, pose: 'a' }, { t: 0.5, pose: 'b' }, { t: 1, pose: 'a' }],
};

// Exercises of the programme that already have their own animation.
export const ANIMATED = { pushup: 'pushup', tempo_squat: 'squat', dead_bug: 'deadbug', pullup: 'pullup' };
