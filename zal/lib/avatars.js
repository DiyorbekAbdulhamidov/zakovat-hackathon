import * as THREE from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';

/* Realistik personajlar: Microsoft Rocketbox Avatar Library (MIT), LICENSES.md ga qarang.
   Teksturalar 512 px JPG/PNG ga kichraytirilgan; FBX ichidagi TGA havolalari ishlatilmaydi. */
const ROLES = {
  judge: { n: 'Business_Male_03', c: 'm020', sit: true, desk: true },
  pros: { n: 'Business_Male_02', c: 'm008' },
  wit: { n: 'Male_Adult_08', c: 'm014' },
  def: { n: 'Male_Adult_09', c: 'm017', sit: true },
  you: { n: 'Business_Male_01', c: 'm005' },
  sec: { n: 'Business_Female_01', c: 'f014', sit: true, desk: true, seat: 0.55 },
  vic: { n: 'Male_Adult_07', c: 'm013', sit: true, seat: 0.55 }
};
const BLANK = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
const qA = new THREE.Quaternion(), qB = new THREE.Quaternion(), qC = new THREE.Quaternion();

// Suyakni dunyo o'qi atrofida burish (Biped suyaklarining lokal o'qlari har xil bo'lgani uchun)
function rotWorld(bone, axis, ang) {
  bone.parent.getWorldQuaternion(qA);
  qB.setFromAxisAngle(axis, ang);
  qC.copy(qA).invert().multiply(qB).multiply(qA);
  bone.quaternion.premultiply(qC);
  bone.updateMatrixWorld(true);
}

// Suyakni uning bolasi (keyingi bo'g'im) dunyo yo'nalishi `dir` ga qaraydigan qilib burish
const PA = new THREE.Vector3(), PB = new THREE.Vector3(), PD = new THREE.Vector3();
function aim(bone, next, dir) {
  bone.getWorldPosition(PA); next.getWorldPosition(PB);
  PB.sub(PA).normalize(); PD.set(dir[0], dir[1], dir[2]).normalize();
  qB.setFromUnitVectors(PB, PD);
  bone.parent.getWorldQuaternion(qA);
  qC.copy(qA).invert().multiply(qB).multiply(qA);
  bone.quaternion.premultiply(qC);
  bone.updateMatrixWorld(true);
}

function prepare(root, role, tex) {
  root.scale.setScalar(0.01);
  const B = {};
  root.traverse((o) => {
    if (o.isBone) B[o.name.replace('Bip01_', '')] = o;
    if (o.isMesh) {
      o.frustumCulled = false; o.castShadow = true; o.receiveShadow = false;
      o.material = [].concat(o.material).map((m) => {
        const op = /opacity/i.test(m.name), map = /head/i.test(m.name) ? tex.head : op ? tex.op : tex.body;
        return new THREE.MeshStandardMaterial({ map, roughness: /head/i.test(m.name) ? 0.62 : 0.78, alphaTest: op ? 0.45 : 0, side: op ? THREE.DoubleSide : THREE.FrontSide });
      });
      if (o.material.length === 1) o.material = o.material[0];
    }
  });
  root.updateMatrixWorld(true);
  // Tabiiy poza: qo'llar burchak bilan emas, kerakli yo'nalishga «yo'naltiriladi» —
  // Rocketbox bog'lanish pozasi har xil bo'lgani uchun qat'iy burchak qo'lni tanaga kiritib yuborardi.
  // Model fazosida: +Y — yuqori, +Z — oldinga, sx — qo'l tomoni (chap/o'ng).
  const side = (n) => { const v = new THREE.Vector3(); B[n].getWorldPosition(v); return Math.sign(v.x) || 1; };
  const child = (n) => B[n] || null;
  ['L', 'R'].forEach((s) => {
    const sx = side(s + '_UpperArm');
    const fore = B[s + '_Forearm'], hand = child(s + '_Hand') || fore.children.find((c) => c.isBone);
    const pose = role.desk ? { up: [sx * 0.3, -1, 0.62], fo: [-sx * 0.3, 0.2, 1] } // stol ustida
      : role.sit ? { up: [sx * 0.16, -1, 0.22], fo: [sx * 0.04, -0.5, 1] } // tizzada
      : { up: [sx * 0.2, -1, 0.04], fo: [sx * 0.06, -1, 0.32] }; // tik turgan, bo'shashgan
    aim(B[s + '_UpperArm'], fore, pose.up);
    if (hand) aim(fore, hand, pose.fo);
    if (role.sit) {
      rotWorld(B[s + '_Thigh'], X, -1.5);
      rotWorld(B[s + '_Calf'], X, 1.45);
    }
  });
  const rest = {};
  ['Head', 'Neck', 'MJaw', 'R_UpperArm', 'R_Forearm', 'L_UpperArm', 'L_Forearm', 'Spine1', 'LEyeBlinkTop', 'REyeBlinkTop'].forEach((k) => { if (B[k]) rest[k] = B[k].quaternion.clone(); });
  const pelvis = new THREE.Vector3(); (B.Pelvis || B.Spine).getWorldPosition(pelvis);
  return { B, rest, pelvisY: pelvis.y };
}

export async function loadAvatars(figs) {
  const manager = new THREE.LoadingManager();
  manager.setURLModifier((u) => (/\.tga$/i.test(u) ? BLANK : u));
  const tl = new THREE.TextureLoader();
  manager.addHandler(/\.tga$/i, new THREE.TextureLoader(manager));
  const tx = (u) => new Promise((res, rej) => tl.load(u, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; res(t); }, undefined, rej));
  const jobs = Object.entries(ROLES).map(async ([key, role]) => {
    const base = '/models/' + role.n + '/';
    const [root, body, head, op] = await Promise.all([
      new FBXLoader(manager).loadAsync(base + role.n + '.fbx'),
      tx(base + role.c + '_body_color.jpg'), tx(base + role.c + '_head_color.jpg'), tx(base + role.c + '_opacity_color.png')
    ]);
    root.animations = [];
    const av = prepare(root, role, { body, head, op });
    const f = figs[key];
    av.root = root; av.sit = !!role.sit;
    f.body.visible = false;
    f.g.add(root);
    // o'tirganlar: chanoq o'rindiq balandligiga tushiriladi
    if (role.sit) root.position.y = (role.seat || (key === 'judge' ? 0.55 : 0.92)) - av.pelvisY;
    f.av = av; f.head = av.B.Head;
  });
  await Promise.all(jobs);
}

const V = new THREE.Vector3(), Q = new THREE.Quaternion(), QW = new THREE.Quaternion(), QP = new THREE.Quaternion();
function setWorld(bone, rest, axis, ang) {
  bone.quaternion.copy(rest);
  if (!ang) return;
  bone.parent.getWorldQuaternion(QP);
  Q.setFromAxisAngle(axis, ang);
  QW.copy(QP).invert().multiply(Q).multiply(QP);
  bone.quaternion.premultiply(QW);
}

export function animAvatar(f, t, dt, spk, talking, V1, V2) {
  const a = f.av, B = a.B, R = a.rest;
  const target = (f === spk && talking) ? 1 : 0;
  f.talk += (target - f.talk) * Math.min(1, dt * 8);
  // kimga qarash (yaw) — gapiruvchiga
  let yaw = 0;
  if (spk && spk !== f) {
    spk.head.getWorldPosition(V1); B.Neck.getWorldPosition(V2);
    let d = Math.atan2(V1.x - V2.x, V1.z - V2.z) - f.g.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d));
    yaw = Math.max(-0.8, Math.min(0.8, d));
  }
  f.yaw = (f.yaw || 0) + (yaw - (f.yaw || 0)) * Math.min(1, dt * 3);
  const right = V.set(1, 0, 0).applyAxisAngle(Y, f.g.rotation.y);
  // nafas olish
  if (B.Spine1) setWorld(B.Spine1, R.Spine1, right, 0.012 * Math.sin(t * 1.7 + f.phase));
  setWorld(B.Neck, R.Neck, Y, f.yaw * 0.4);
  setWorld(B.Head, R.Head, Y, f.yaw * 0.6);
  B.Head.parent.getWorldQuaternion(QP);
  const nod = f.talk * 0.07 * Math.sin(t * 5.1 + f.phase) + 0.02 * Math.sin(t * 0.7 + f.phase);
  Q.setFromAxisAngle(right, nod); QW.copy(QP).invert().multiply(Q).multiply(QP); B.Head.quaternion.premultiply(QW);
  // jag' — gapirganda og'iz ochiladi
  if (B.MJaw) setWorld(B.MJaw, R.MJaw, right, f.talk * (0.08 + 0.1 * Math.abs(Math.sin(t * 13 + f.phase)) * (0.6 + 0.4 * Math.sin(t * 3.7))));
  // qo'l harakati
  if (!f.gavelBusy) {
    const g = f.talk * (0.25 + 0.2 * Math.sin(t * 2.3 + f.phase));
    setWorld(B.R_UpperArm, R.R_UpperArm, right, -g * 0.8);
    setWorld(B.R_Forearm, R.R_Forearm, right, -g * 0.9);
  }
}

// Sudya bolg'a urganda o'ng qo'li ko'tariladi
export function avatarGavel(f, ang) {
  const B = f.av.B, R = f.av.rest, right = V.set(1, 0, 0).applyAxisAngle(Y, f.g.rotation.y);
  setWorld(B.R_UpperArm, R.R_UpperArm, right, -ang * 0.9);
  setWorld(B.R_Forearm, R.R_Forearm, right, -ang * 0.5);
}
