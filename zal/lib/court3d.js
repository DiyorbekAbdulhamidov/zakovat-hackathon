// 3D sud zali: barcha shakllar three.js primitivlari, teksturalar <canvas> da chiziladi.
// Tashqi model, rasm yoki tekstura fayli yo'q. Davlat ramzlari ishlatilmagan.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

let seed = 11;
const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
let ANISO = 4;

function ctex(w, h, draw, rx, ry) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = ANISO;
  if (rx) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); }
  return t;
}
function grainLines(g, x, y, w, h, n, vertical, a) {
  for (let i = 0; i < n; i++) {
    g.strokeStyle = 'rgba(28,14,6,' + ((a || 0.06) + rnd() * 0.1) + ')'; g.lineWidth = 0.6 + rnd() * 1.4; g.beginPath();
    if (vertical) { const xx = x + rnd() * w; g.moveTo(xx, y); g.bezierCurveTo(xx + (rnd() - 0.5) * 5, y + h * 0.3, xx + (rnd() - 0.5) * 5, y + h * 0.7, xx + (rnd() - 0.5) * 3, y + h); }
    else { const yy = y + rnd() * h; g.moveTo(x, yy); g.bezierCurveTo(x + w * 0.3, yy + (rnd() - 0.5) * 5, x + w * 0.7, yy + (rnd() - 0.5) * 5, x + w, yy + (rnd() - 0.5) * 3); }
    g.stroke();
  }
}
// Klassik «savat» parket: har katakda 3 ta taxta, yo'nalishi navbatma-navbat
function texParquet(g, w, h) {
  const n = 8, s = w / n, p = s / 3;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const hor = (i + j) % 2 === 0;
    for (let k = 0; k < 3; k++) {
      const x = i * s + (hor ? 0 : k * p), y = j * s + (hor ? k * p : 0), ww = hor ? s : p, hh = hor ? p : s;
      g.fillStyle = 'hsl(' + (24 + rnd() * 9) + ',' + (42 + rnd() * 14) + '%,' + (25 + rnd() * 13) + '%)'; g.fillRect(x, y, ww, hh);
      grainLines(g, x, y, ww, hh, 7, !hor, 0.05);
      const sh = g.createLinearGradient(x, y, hor ? x : x + ww, hor ? y + hh : y);
      sh.addColorStop(0, 'rgba(255,230,190,.07)'); sh.addColorStop(1, 'rgba(0,0,0,.10)'); g.fillStyle = sh; g.fillRect(x, y, ww, hh);
      g.strokeStyle = 'rgba(12,6,2,.7)'; g.lineWidth = 1.5; g.strokeRect(x + 0.5, y + 0.5, ww - 1, hh - 1);
    }
  }
}
function texWood(base) {
  return (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h); grainLines(g, 0, 0, w, h, 70, false, 0.04);
    for (let i = 0; i < 3; i++) { g.fillStyle = 'rgba(20,10,4,.08)'; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 10 + rnd() * 20, 3 + rnd() * 4, 0, 0, 7); g.fill(); } };
}
function texPlaster(g, w, h) {
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#cdb894'); gr.addColorStop(1, '#dccaa6'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) { g.fillStyle = 'rgba(' + (rnd() < 0.5 ? '255,248,230' : '90,70,45') + ',' + (rnd() * 0.05) + ')'; g.fillRect(rnd() * w, rnd() * h, 2, 2); }
}
function texCarpet(g, w, h) {
  g.fillStyle = '#5a1515'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 4000; i++) { g.fillStyle = 'rgba(' + (rnd() < 0.5 ? '120,30,30' : '30,5,5') + ',' + (rnd() * 0.25) + ')'; g.fillRect(rnd() * w, rnd() * h, 1.5, 1.5); }
  g.fillStyle = '#b98a3a'; g.fillRect(w * 0.07, 0, w * 0.035, h); g.fillRect(w * 0.895, 0, w * 0.035, h);
  g.fillStyle = '#3d0d0d'; g.fillRect(0, 0, w * 0.05, h); g.fillRect(w * 0.95, 0, w * 0.05, h);
}
function texMed(g, w) {
  const c = w / 2;
  const rg = g.createRadialGradient(c, c * 0.8, 10, c, c, c); rg.addColorStop(0, '#4a2e19'); rg.addColorStop(1, '#2a180c');
  g.fillStyle = rg; g.beginPath(); g.arc(c, c, c - 2, 0, 7); g.fill();
  g.strokeStyle = '#d9a44a'; g.lineWidth = 12; g.beginPath(); g.arc(c, c, c - 14, 0, 7); g.stroke();
  g.lineWidth = 3; g.beginPath(); g.arc(c, c, c - 32, 0, 7); g.stroke();
  for (let i = 0; i < 48; i++) { const a = i / 48 * Math.PI * 2; g.fillStyle = '#d9a44a'; g.beginPath(); g.arc(c + Math.cos(a) * (c - 23), c + Math.sin(a) * (c - 23), 2.2, 0, 7); g.fill(); }
  g.save(); g.translate(c, c - 6); const s = w / 256; g.scale(s, s);
  g.strokeStyle = '#efc56a'; g.fillStyle = '#efc56a'; g.lineCap = 'round';
  g.lineWidth = 6; g.beginPath(); g.moveTo(0, -58); g.lineTo(0, 30); g.stroke();
  g.beginPath(); g.moveTo(-58, -40); g.quadraticCurveTo(0, -48, 58, -40); g.stroke();
  g.beginPath(); g.arc(0, -64, 7, 0, 7); g.fill();
  [-58, 58].forEach((dx) => {
    g.lineWidth = 2; g.beginPath(); g.moveTo(dx, -40); g.lineTo(dx - 22, 0); g.moveTo(dx, -40); g.lineTo(dx + 22, 0); g.stroke();
    g.beginPath(); g.moveTo(dx - 27, 0); g.quadraticCurveTo(dx, 24, dx + 27, 0); g.closePath(); g.fill();
  });
  g.beginPath(); g.moveTo(-34, 38); g.lineTo(34, 38); g.lineTo(24, 28); g.lineTo(-24, 28); g.closePath(); g.fill();
  g.font = 'bold 21px Georgia, serif'; g.textAlign = 'center'; g.fillText('ADOLAT', 0, 70);
  g.restore();
}
function texPlate(text) {
  return (g, w, h) => { g.fillStyle = '#b8913f'; g.fillRect(0, 0, w, h); g.strokeStyle = '#7a5a1c'; g.lineWidth = 6; g.strokeRect(5, 5, w - 10, h - 10);
    g.fillStyle = '#2b1a08'; g.font = 'bold ' + Math.round(h * 0.42) + 'px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 2); };
}
function texClock(g, w) {
  const c = w / 2; g.fillStyle = '#f3ecdc'; g.beginPath(); g.arc(c, c, c - 2, 0, 7); g.fill();
  g.strokeStyle = '#3a2414'; g.lineWidth = 10; g.stroke();
  g.fillStyle = '#2a1a0e'; g.font = 'bold 22px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let i = 1; i <= 12; i++) { const a = i / 12 * Math.PI * 2 - Math.PI / 2; g.fillText(String(i), c + Math.cos(a) * (c - 30), c + Math.sin(a) * (c - 30)); }
  g.lineCap = 'round'; g.lineWidth = 6; g.beginPath(); g.moveTo(c, c); g.lineTo(c + 22, c - 34); g.stroke();
  g.lineWidth = 4; g.beginPath(); g.moveTo(c, c); g.lineTo(c - 50, c + 18); g.stroke();
}
function texGlow(g, w, h) { const r = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); r.addColorStop(0, 'rgba(255,226,170,1)'); r.addColorStop(0.3, 'rgba(255,196,110,.45)'); r.addColorStop(1, 'rgba(255,170,80,0)'); g.fillStyle = r; g.fillRect(0, 0, w, h); }
function texShaft(g, w, h) {
  const v = g.createLinearGradient(0, 0, 0, h); v.addColorStop(0, 'rgba(255,255,255,.9)'); v.addColorStop(0.6, 'rgba(255,255,255,.25)'); v.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = v; g.fillRect(0, 0, w, h);
  const hz = g.createLinearGradient(0, 0, w, 0); hz.addColorStop(0, 'rgba(0,0,0,1)'); hz.addColorStop(0.2, 'rgba(0,0,0,0)'); hz.addColorStop(0.8, 'rgba(0,0,0,0)'); hz.addColorStop(1, 'rgba(0,0,0,1)');
  g.globalCompositeOperation = 'destination-out'; g.fillStyle = hz; g.fillRect(0, 0, w, h);
}

const geoCache = new Map();
function rb(w, h, d, r = 0.02) { const k = [w, h, d, r].join(); if (!geoCache.has(k)) geoCache.set(k, new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01))); return geoCache.get(k); }
function mesh(parent, geo, mat, x, y, z, opt) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z);
  if (opt) { if (opt.ry) m.rotation.y = opt.ry; if (opt.rx) m.rotation.x = opt.rx; if (opt.rz) m.rotation.z = opt.rz; }
  m.castShadow = !(opt && opt.noCast); m.receiveShadow = true; parent.add(m); return m;
}
function instanced(parent, geo, mat, list) {
  const im = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D();
  list.forEach((p, i) => { o.position.set(p[0], p[1], p[2]); o.rotation.set(0, p[3] || 0, 0); o.updateMatrix(); im.setMatrixAt(i, o.matrix); });
  im.castShadow = true; im.receiveShadow = true; parent.add(im); return im;
}

export function buildCourt(renderer, hi) {
  ANISO = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const room = new THREE.Group();
  const std = (p) => new THREE.MeshStandardMaterial(p);
  const M = {
    floor: std({ map: ctex(1024, 1024, texParquet, 3, 3), roughness: 0.42, metalness: 0 }),
    dark: std({ map: ctex(512, 256, texWood('#3a2313')), roughness: 0.42 }),
    mid: std({ map: ctex(512, 256, texWood('#6a4227')), roughness: 0.48 }),
    panel: std({ map: ctex(512, 256, texWood('#55331d')), roughness: 0.5 }),
    wallWood: std({ map: ctex(512, 256, texWood('#3c2516'), 4, 3), roughness: 0.6 }),
    carpet: std({ map: ctex(128, 512, texCarpet), roughness: 1 }),
    leather: std({ color: 0x1f4a33, roughness: 0.42 }),
    leatherDark: std({ color: 0x3a1512, roughness: 0.5 }),
    brass: std({ color: 0xd2a74e, metalness: 0.85, roughness: 0.32 }),
    paper: std({ color: 0xf3efe4, roughness: 0.9 }),
    ceil: std({ color: 0x2c1f15, roughness: 0.9 }),
    black: std({ color: 0x141110, roughness: 0.4 }),
    green: std({ color: 0x1d5a39, emissive: 0x0b2a18, roughness: 0.25, metalness: 0.2 }),
    glass: std({ color: 0xdfeef5, transparent: true, opacity: 0.35, roughness: 0.05 }),
    win: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.15, 1.22, 1.3) }),
    bulb: new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.5, 1.6) }),
    med: std({ map: ctex(512, 512, texMed), roughness: 0.4, metalness: 0.3, emissive: 0x1a0f05 }),
    plate: std({ map: ctex(512, 96, texPlate('RAISLIK QILUVCHI')), roughness: 0.35, metalness: 0.6 }),
    clock: std({ map: ctex(256, 256, texClock), roughness: 0.6 })
  };

  // Pol, gilam, devorlar, shift
  const fl = mesh(room, new THREE.PlaneGeometry(18, 18), M.floor, 0, 0, -1, { rx: -Math.PI / 2, noCast: true });
  const cp = mesh(room, new THREE.PlaneGeometry(2.2, 9.2), M.carpet, 0, 0.006, 1.1, { rx: -Math.PI / 2, noCast: true });
  mesh(room, new THREE.PlaneGeometry(16, 7), M.wallWood, 0, 3.5, -7, { noCast: true });
  mesh(room, new THREE.PlaneGeometry(16, 7), M.wallWood, 0, 3.5, 7, { ry: Math.PI, noCast: true });
  mesh(room, new THREE.PlaneGeometry(14, 7), M.wallWood, -8, 3.5, 0, { ry: Math.PI / 2, noCast: true });
  mesh(room, new THREE.PlaneGeometry(14, 7), M.wallWood, 8, 3.5, 0, { ry: -Math.PI / 2, noCast: true });
  // yuqori qator baland panellar (o'ng devor va orqa devor chetlari; chap devorda derazalar orasi)
  const up = [];
  for (let z = -6.0; z <= 6.01; z += 1.5) up.push([7.92, 3.55, z, Math.PI / 2]);
  [-6.6, -2.9, 0.5, 3.9, 6.3].forEach((z) => up.push([-7.92, 3.55, z, Math.PI / 2]));
  [-6.6, -5.1, 5.1, 6.6].forEach((x) => up.push([x, 3.55, -6.92, 0]));
  instanced(room, rb(1.15, 3.2, 0.06, 0.03), M.panel, up);
  const up2 = up.map((p) => [p[0] + (p[3] ? (p[0] > 0 ? -0.03 : 0.03) : 0), p[1], p[2] + (p[3] ? 0 : 0.03), p[3]]);
  instanced(room, rb(0.85, 2.8, 0.05, 0.03), M.mid, up2);
  const dent = [];
  for (let x = -7.8; x <= 7.81; x += 0.3) dent.push([x, 6.27, -6.9, 0]);
  for (let z = -6.8; z <= 6.81; z += 0.3) { dent.push([-7.9, 6.27, z, Math.PI / 2]); dent.push([7.9, 6.27, z, Math.PI / 2]); }
  instanced(room, new THREE.BoxGeometry(0.14, 0.14, 0.12), M.dark, dent);
  mesh(room, new THREE.BoxGeometry(16, 0.1, 0.24), M.mid, 0, 6.15, -6.88, { noCast: true }); mesh(room, new THREE.BoxGeometry(0.24, 0.1, 14), M.mid, -7.88, 6.15, 0, { noCast: true }); mesh(room, new THREE.BoxGeometry(0.24, 0.1, 14), M.mid, 7.88, 6.15, 0, { noCast: true });
  mesh(room, new THREE.PlaneGeometry(16, 14), M.ceil, 0, 6.6, 0, { rx: Math.PI / 2, noCast: true });
  // kesson shift to'sinlari
  const beams = []; for (let x = -6; x <= 6; x += 3) beams.push([x, 6.48, 0, 0]);
  instanced(room, rb(0.28, 0.24, 14, 0.03), M.dark, beams);
  const beams2 = []; for (let z = -5.5; z <= 5.5; z += 2.75) beams2.push([0, 6.46, z, Math.PI / 2]);
  instanced(room, rb(0.24, 0.2, 16, 0.03), M.dark, beams2);
  // devor panellari (wainscot): asos, haqiqiy bo'rtma panellar, tutqich va plintus
  mesh(room, new THREE.BoxGeometry(16, 1.3, 0.06), M.dark, 0, 0.65, -6.97, { noCast: true });
  mesh(room, new THREE.BoxGeometry(0.06, 1.3, 14), M.dark, -7.97, 0.65, 0, { noCast: true });
  mesh(room, new THREE.BoxGeometry(0.06, 1.3, 14), M.dark, 7.97, 0.65, 0, { noCast: true });
  const pans = [];
  for (let x = -7.2; x <= 7.21; x += 1.2) if (Math.abs(x) > 3.9) pans.push([x, 0.68, -6.92, 0]);
  for (let z = -6.3; z <= 6.31; z += 1.2) { pans.push([-7.92, 0.68, z, Math.PI / 2]); pans.push([7.92, 0.68, z, Math.PI / 2]); }
  instanced(room, rb(1.0, 0.8, 0.05, 0.02), M.panel, pans);
  mesh(room, rb(16, 0.07, 0.12, 0.02), M.mid, 0, 1.33, -6.93); mesh(room, rb(0.12, 0.07, 14, 0.02), M.mid, -7.93, 1.33, 0); mesh(room, rb(0.12, 0.07, 14, 0.02), M.mid, 7.93, 1.33, 0);
  mesh(room, new THREE.BoxGeometry(16, 0.14, 0.1), M.black, 0, 0.07, -6.93, { noCast: true }); mesh(room, new THREE.BoxGeometry(0.1, 0.14, 14), M.black, -7.93, 0.07, 0, { noCast: true }); mesh(room, new THREE.BoxGeometry(0.1, 0.14, 14), M.black, 7.93, 0.07, 0, { noCast: true });
  mesh(room, new THREE.BoxGeometry(16, 0.22, 0.16), M.dark, 0, 6.48, -6.92, { noCast: true }); mesh(room, new THREE.BoxGeometry(0.16, 0.22, 14), M.dark, -7.92, 6.48, 0, { noCast: true }); mesh(room, new THREE.BoxGeometry(0.16, 0.22, 14), M.dark, 7.92, 6.48, 0, { noCast: true });

  // Sudya orqasidagi yog'och devor, ustunlar, peshtoq, neytral medalyon
  mesh(room, rb(7.4, 4.9, 0.2, 0.03), M.panel, 0, 0.6 + 2.45, -6.84, { noCast: true });
  const bp = []; [-2.6, -0.87, 0.87, 2.6].forEach((x) => { bp.push([x, 1.45, -6.71, 0]); bp.push([x, 2.85, -6.71, 0]); });
  instanced(room, rb(1.45, 1.15, 0.07, 0.03), M.mid, bp);
  [-3.95, 3.95].forEach((x) => {
    mesh(room, rb(0.5, 5.3, 0.36, 0.03), M.dark, x, 3.25, -6.75);
    mesh(room, rb(0.68, 0.26, 0.5, 0.03), M.dark, x, 5.95, -6.72); mesh(room, rb(0.68, 0.3, 0.5, 0.03), M.dark, x, 0.75, -6.72);
  });
  mesh(room, rb(8.4, 0.34, 0.5, 0.04), M.dark, 0, 5.55, -6.72);
  const ped = mesh(room, new THREE.CylinderGeometry(1, 1, 0.34, 3), M.dark, 0, 5.95, -6.72, { rx: -Math.PI / 2 }); ped.scale.set(4.6, 1, 0.5);
  mesh(room, new THREE.CircleGeometry(0.72, 48), M.med, 0, 4.25, -6.72, { noCast: true });
  mesh(room, new THREE.TorusGeometry(0.73, 0.04, 8, 48), M.brass, 0, 4.25, -6.72);

  // Derazalar (chap devor) va yorug'lik nurlari
  const shaftT = ctex(64, 256, texShaft);
  const shaftM = new THREE.MeshBasicMaterial({ map: shaftT, color: 0xfff1d8, transparent: true, opacity: hi ? 0.045 : 0.07, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const dir = new THREE.Vector3(1, -0.78, 0.18).normalize();
  [-4.6, -1.2, 2.2].forEach((z) => {
    mesh(room, new THREE.PlaneGeometry(1.5, 3.0), M.win, -7.95, 3.4, z, { ry: Math.PI / 2, noCast: true });
    mesh(room, rb(0.14, 3.3, 0.14, 0.02), M.dark, -7.9, 3.4, z - 0.8); mesh(room, rb(0.14, 3.3, 0.14, 0.02), M.dark, -7.9, 3.4, z + 0.8);
    mesh(room, rb(0.14, 0.14, 1.74, 0.02), M.dark, -7.9, 5.02, z); mesh(room, rb(0.26, 0.1, 1.9, 0.02), M.mid, -7.84, 1.86, z);
    mesh(room, new THREE.BoxGeometry(0.06, 3.0, 0.05), M.dark, -7.92, 3.4, z, { noCast: true });
    mesh(room, new THREE.BoxGeometry(0.06, 0.05, 1.5), M.dark, -7.92, 3.9, z, { noCast: true }); mesh(room, new THREE.BoxGeometry(0.06, 0.05, 1.5), M.dark, -7.92, 2.9, z, { noCast: true });
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 7.5), shaftM);
    const X = new THREE.Vector3(0, 0, 1), Y = dir.clone().negate(), Z = new THREE.Vector3().crossVectors(X, Y).normalize();
    sh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z));
    sh.position.set(-7.9, 3.4, z).addScaledVector(dir, 3.75); sh.renderOrder = 2; room.add(sh);
  });
  // Eshik va soat (o'ng devor)
  mesh(room, rb(0.12, 2.7, 1.5, 0.02), M.panel, 7.92, 1.35, -4.6); mesh(room, rb(0.18, 0.18, 1.8, 0.02), M.dark, 7.88, 2.78, -4.6);
  mesh(room, new THREE.SphereGeometry(0.05, 12, 8), M.brass, 7.82, 1.25, -4.05);
  mesh(room, new THREE.CircleGeometry(0.42, 40), M.clock, 7.93, 4.3, -1.2, { ry: -Math.PI / 2, noCast: true });
  mesh(room, new THREE.TorusGeometry(0.43, 0.04, 8, 40), M.dark, 7.92, 4.3, -1.2, { ry: -Math.PI / 2 });

  // Osma chiroqlar va devor chiroqlari
  const glowT = ctex(128, 128, texGlow);
  const glowM = new THREE.SpriteMaterial({ map: glowT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.55 });
  [[-2.8, -2.6], [2.8, -2.6], [0, 1.0]].forEach((p) => {
    mesh(room, new THREE.CylinderGeometry(0.01, 0.01, 1.1, 4), M.black, p[0], 6.05, p[1], { noCast: true });
    mesh(room, new THREE.CylinderGeometry(0.2, 0.44, 0.32, 20, 1, true), M.brass, p[0], 5.35, p[1], { noCast: true });
    mesh(room, new THREE.SphereGeometry(0.12, 12, 8), M.bulb, p[0], 5.24, p[1], { noCast: true });
    const s = new THREE.Sprite(glowM); s.scale.set(1.3, 1.3, 1); s.position.set(p[0], 5.15, p[1]); room.add(s);
  });
  [-5.6, 5.6].forEach((x) => {
    mesh(room, rb(0.14, 0.3, 0.1, 0.02), M.brass, x, 3.3, -6.92); mesh(room, new THREE.SphereGeometry(0.09, 12, 8), M.bulb, x, 3.55, -6.85, { noCast: true });
    const s = new THREE.Sprite(glowM); s.scale.set(0.9, 0.9, 1); s.position.set(x, 3.55, -6.8); room.add(s);
  });

  // Sudya podiumi va stoli
  mesh(room, rb(7.6, 0.6, 3.0, 0.03), M.dark, 0, 0.3, -5.5);
  mesh(room, rb(7.6, 0.3, 0.55, 0.03), M.mid, 0, 0.15, -3.75);
  mesh(room, rb(6.0, 1.04, 0.16, 0.02), M.panel, 0, 1.1, -4.1);
  instanced(room, rb(1.25, 0.64, 0.06, 0.025), M.mid, [[-2.2, 1.08, -4.01], [-0.72, 1.08, -4.01], [0.72, 1.08, -4.01], [2.2, 1.08, -4.01]]);
  mesh(room, rb(6.5, 0.1, 1.2, 0.03), M.dark, 0, 1.66, -4.55);
  mesh(room, rb(6.2, 0.12, 0.1, 0.03), M.mid, 0, 0.62, -4.04);
  mesh(room, rb(0.18, 1.06, 1.05, 0.02), M.panel, -3.05, 1.1, -4.6); mesh(room, rb(0.18, 1.06, 1.05, 0.02), M.panel, 3.05, 1.1, -4.6);
  mesh(room, rb(0.86, 0.15, 0.06, 0.01), M.plate, 0, 1.79, -4.12);
  // sudya kursisi (baland suyanchiq) va maslahatchilar kursilari
  mesh(room, rb(0.98, 2.0, 0.24, 0.08), M.leather, 0, 2.1, -6.05);
  const tufts = []; for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) tufts.push([-0.28 + c * 0.28 + (r % 2 ? 0.14 : 0), 1.55 + r * 0.38, -5.925]);
  instanced(room, new THREE.SphereGeometry(0.018, 6, 4), M.brass, tufts.filter((t) => Math.abs(t[0]) < 0.4));
  mesh(room, rb(1.1, 0.16, 0.3, 0.05), M.dark, 0, 3.12, -6.05);
  [-1.65, 1.65].forEach((x) => { mesh(room, rb(0.86, 1.55, 0.2, 0.07), M.leather, x, 1.85, -6.15); mesh(room, rb(0.95, 0.12, 0.26, 0.04), M.dark, x, 2.65, -6.15); });
  mesh(room, rb(0.62, 0.02, 0.44, 0.005), M.paper, 0.45, 1.72, -4.55, { ry: 0.1 });
  mesh(room, rb(0.3, 0.06, 0.4, 0.01), M.leather, 1.3, 1.74, -4.6, { ry: -0.15 });
  mesh(room, new THREE.CylinderGeometry(0.1, 0.11, 0.04, 20), M.dark, -0.78, 1.73, -4.55);

  // Guvoh minbari
  const st = new THREE.Group(); st.position.set(-3.4, 0, -3.4); st.rotation.y = 0.55; room.add(st);
  mesh(st, rb(1.6, 0.3, 1.6, 0.03), M.dark, 0, 0.15, 0);
  mesh(st, rb(1.5, 1.05, 0.08, 0.02), M.panel, 0, 0.83, 0.74);
  mesh(st, rb(0.08, 1.05, 1.5, 0.02), M.panel, -0.74, 0.83, 0); mesh(st, rb(0.08, 1.05, 1.5, 0.02), M.panel, 0.74, 0.83, 0);
  mesh(st, rb(1.1, 0.6, 0.04, 0.02), M.mid, 0, 0.83, 0.79);
  mesh(st, rb(1.66, 0.07, 0.2, 0.03), M.dark, 0, 1.38, 0.74);
  mesh(st, rb(0.2, 0.07, 1.6, 0.03), M.dark, -0.74, 1.38, 0); mesh(st, rb(0.2, 0.07, 1.6, 0.03), M.dark, 0.74, 1.38, 0);
  mesh(st, new THREE.CylinderGeometry(0.006, 0.006, 0.36, 6), M.black, 0.32, 1.58, 0.7, { rx: -0.35 });
  mesh(st, new THREE.CapsuleGeometry(0.025, 0.04, 4, 8), M.black, 0.32, 1.76, 0.63, { rx: -0.35 });
  mesh(st, new THREE.CylinderGeometry(0.05, 0.05, 0.015, 12), M.black, 0.32, 1.42, 0.74);

  // Taraflar stollari
  function table(x, z, ry, lampSide) {
    const t = new THREE.Group(); t.position.set(x, 0, z); t.rotation.y = ry; room.add(t);
    mesh(t, rb(2.4, 0.07, 1.0, 0.025), M.mid, 0, 0.78, 0);
    instanced(t, rb(0.07, 0.74, 0.07, 0.015), M.dark, [[-1.12, 0.37, -0.42], [1.12, 0.37, -0.42], [-1.12, 0.37, 0.42], [1.12, 0.37, 0.42]]);
    mesh(t, rb(2.3, 0.6, 0.05, 0.02), M.panel, 0, 0.44, -0.44);
    mesh(t, rb(0.32, 0.012, 0.44, 0.004), M.paper, -0.2, 0.82, 0.1, { ry: 0.15 }); mesh(t, rb(0.32, 0.012, 0.44, 0.004), M.paper, 0.2, 0.822, 0.05, { ry: -0.2 });
    mesh(t, rb(0.36, 0.04, 0.48, 0.01), M.leather, -0.75 * lampSide, 0.835, 0.0, { ry: 0.25 });
    // ish stoli chirog'i
    const lx = 0.85 * lampSide;
    mesh(t, new THREE.CylinderGeometry(0.07, 0.08, 0.025, 16), M.brass, lx, 0.83, -0.25);
    mesh(t, new THREE.CylinderGeometry(0.008, 0.008, 0.3, 6), M.brass, lx, 0.98, -0.25);
    const sh = mesh(t, new THREE.CylinderGeometry(0.09, 0.09, 0.42, 16, 1, false, 0, Math.PI), M.green, lx, 1.13, -0.2, { rz: Math.PI / 2 }); sh.rotation.order = 'ZXY'; sh.rotation.x = Math.PI / 2;
    mesh(t, new THREE.CylinderGeometry(0.035, 0.03, 0.11, 12), M.glass, 0.45 * lampSide, 0.87, 0.25);
  }
  table(-3.2, 0.35, 0.35, -1);
  table(3.25, 0.35, -0.2, 1);

  // Sudlanuvchi o'rindig'i (balyasinali to'siq)
  const dk = new THREE.Group(); dk.position.set(5.6, 0, -2.6); room.add(dk);
  mesh(dk, rb(2.1, 0.1, 0.16, 0.03), M.dark, 0, 0.92, 0.95); mesh(dk, rb(0.16, 0.1, 1.9, 0.03), M.dark, -1.0, 0.92, 0); mesh(dk, rb(0.16, 0.1, 1.9, 0.03), M.dark, 1.0, 0.92, 0);
  mesh(dk, rb(2.1, 0.12, 0.16, 0.02), M.dark, 0, 0.06, 0.95); mesh(dk, rb(0.16, 0.12, 1.9, 0.02), M.dark, -1.0, 0.06, 0); mesh(dk, rb(0.16, 0.12, 1.9, 0.02), M.dark, 1.0, 0.06, 0);
  const bal = []; for (let i = -0.9; i <= 0.91; i += 0.2) bal.push([i, 0.49, 0.95]); for (let j = -0.75; j <= 0.76; j += 0.25) { bal.push([-1.0, 0.49, j]); bal.push([1.0, 0.49, j]); }
  instanced(dk, new THREE.CylinderGeometry(0.03, 0.035, 0.76, 8), M.mid, bal);
  mesh(dk, rb(1.6, 0.08, 0.5, 0.02), M.mid, 0, 0.46, -0.45); mesh(dk, rb(1.6, 0.7, 0.08, 0.02), M.mid, 0, 0.82, -0.72);
  instanced(dk, rb(0.07, 0.42, 0.07, 0.01), M.dark, [[-0.7, 0.21, -0.3], [0.7, 0.21, -0.3], [-0.7, 0.21, -0.65], [0.7, 0.21, -0.65]]);

  // Sud majlisi kotibi: yon stol, monitor, klaviatura, stul
  const kt = new THREE.Group(); kt.position.set(-5.9, 0, -3.7); kt.rotation.y = Math.PI / 2 - 0.35; room.add(kt);
  mesh(kt, rb(1.5, 0.06, 0.75, 0.02), M.mid, 0, 0.76, 0);
  mesh(kt, rb(1.45, 0.7, 0.05, 0.02), M.panel, 0, 0.4, 0.33);
  instanced(kt, rb(0.06, 0.73, 0.06, 0.01), M.dark, [[-0.68, 0.365, -0.3], [0.68, 0.365, -0.3], [-0.68, 0.365, 0.3], [0.68, 0.365, 0.3]]);
  mesh(kt, rb(0.56, 0.34, 0.03, 0.01), M.black, 0.05, 1.08, 0.2, { rx: -0.08 });
  mesh(kt, new THREE.PlaneGeometry(0.52, 0.3), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.55, 0.68, 0.85) }), 0.05, 1.08, 0.183, { ry: Math.PI, rx: 0.08, noCast: true });
  mesh(kt, rb(0.05, 0.2, 0.05, 0.01), M.black, 0.05, 0.88, 0.22); mesh(kt, rb(0.2, 0.015, 0.14, 0.005), M.black, 0.05, 0.795, 0.22);
  mesh(kt, rb(0.44, 0.02, 0.15, 0.005), M.black, 0.0, 0.8, -0.08);
  mesh(kt, rb(0.3, 0.012, 0.4, 0.004), M.paper, 0.5, 0.795, 0.0, { ry: 0.2 });
  chair(kt, 0, -0.62, 0);
  // Jabrlanuvchi va fuqaroviy da'vogar vakili: prokuror ortidagi o'rindiq
  const vc = new THREE.Group(); vc.position.set(-5.5, 0, 1.0); vc.rotation.y = 2.36; room.add(vc);
  chair(vc, 0, 0, 0);
  function chair(par, x, z, ry) {
    const c = new THREE.Group(); c.position.set(x, 0, z); c.rotation.y = ry; par.add(c);
    mesh(c, rb(0.5, 0.07, 0.48, 0.02), M.leather, 0, 0.47, 0);
    mesh(c, rb(0.5, 0.55, 0.06, 0.02), M.leather, 0, 0.78, -0.22);
    instanced(c, rb(0.04, 0.45, 0.04, 0.01), M.dark, [[-0.21, 0.225, -0.2], [0.21, 0.225, -0.2], [-0.21, 0.225, 0.2], [0.21, 0.225, 0.2]]);
  }

  return { room, M, glowT };
}

/* ---------------- Personajlar ---------------- */
let G = null;
function initGeo() {
  const lathe = (pts) => new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p[0], p[1])), 18);
  G = {
    torso: lathe([[0, 0.9], [0.17, 0.9], [0.19, 0.98], [0.175, 1.1], [0.195, 1.25], [0.215, 1.37], [0.2, 1.46], [0.12, 1.52], [0.05, 1.54], [0, 1.54]]),
    robe: lathe([[0, 0.05], [0.4, 0.05], [0.35, 0.5], [0.28, 0.95], [0.25, 1.2], [0.255, 1.37], [0.21, 1.47], [0.12, 1.53], [0, 1.55]]),
    shoulder: new THREE.SphereGeometry(0.092, 16, 12),
    neck: new THREE.CylinderGeometry(0.048, 0.056, 0.13, 12),
    skull: new THREE.SphereGeometry(0.112, 32, 24), jaw: new THREE.SphereGeometry(0.085, 24, 16),
    ear: new THREE.SphereGeometry(0.03, 10, 8),
    eyeW: new THREE.SphereGeometry(0.0165, 14, 10), iris: new THREE.SphereGeometry(0.0095, 12, 8),
    brow: new THREE.CapsuleGeometry(0.0075, 0.04, 3, 6),
    nose: new THREE.SphereGeometry(0.022, 12, 10),
    mouth: new THREE.CapsuleGeometry(0.009, 0.035, 3, 8),
    cap: new THREE.SphereGeometry(0.119, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.55),
    back: new THREE.SphereGeometry(0.116, 24, 14, 0, Math.PI * 2, Math.PI * 0.35, Math.PI * 0.42),
    upper: new THREE.CapsuleGeometry(0.058, 0.2, 4, 10), fore: new THREE.CapsuleGeometry(0.05, 0.19, 4, 10),
    hand: new THREE.SphereGeometry(0.052, 12, 10),
    leg: new THREE.CapsuleGeometry(0.074, 0.68, 4, 10), shoe: new THREE.SphereGeometry(0.075, 12, 8),
    ring: new THREE.TorusGeometry(0.026, 0.0045, 6, 18),
    sm: new THREE.BoxGeometry(1, 1, 1), smr: new RoundedBoxGeometry(1, 1, 1, 2, 0.15)
  };
}
const MC = {};
function mat(hex, r = 0.75, m = 0) { const k = hex + '_' + r + '_' + m; return MC[k] || (MC[k] = new THREE.MeshStandardMaterial({ color: hex, roughness: r, metalness: m })); }
function part(parent, geo, mt, x, y, z, sx, sy, sz) {
  const m = new THREE.Mesh(geo, mt); m.position.set(x, y, z); if (sx) m.scale.set(sx, sy, sz); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
}

function person(o) {
  if (!G) initGeo();
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const cloth = mat(o.cloth, o.clothR || 0.8), skin = mat(o.skin, 0.62), hair = mat(o.hair, 0.85), dark = mat(0x15100c, 0.45);
  if (o.robe) part(body, G.robe, cloth, 0, 0, 0, 1, 1, 0.78);
  else {
    part(body, G.torso, cloth, 0, 0, 0, 1, 1, 0.7);
    [-1, 1].forEach((s) => { part(g, G.leg, mat(o.pants || 0x24211d, 0.85), s * 0.095, 0.48, 0); part(g, G.shoe, dark, s * 0.095, 0.05, 0.05, 1, 0.55, 1.6); });
  }
  [-1, 1].forEach((s) => part(body, G.shoulder, cloth, s * 0.19, 1.43, 0, 1.05, 0.8, 0.85));
  part(body, G.neck, skin, 0, 1.57, 0.005);
  const head = new THREE.Group(); head.position.set(0, 1.6, 0.01); body.add(head);
  part(head, G.skull, skin, 0, 0.13, -0.005, 0.9, 1.06, 1.0);
  part(head, G.jaw, skin, 0, 0.07, 0.02, 0.86, 0.72, 0.9);
  [-1, 1].forEach((s) => part(head, G.ear, skin, s * 0.102, 0.115, -0.01, 0.45, 0.85, 0.75));
  const eyes = [];
  [-1, 1].forEach((s) => {
    const e = new THREE.Group(); e.position.set(s * 0.038, 0.135, 0.088); head.add(e);
    part(e, G.eyeW, mat(0xf6f2ea, 0.3), 0, 0, 0); part(e, G.iris, mat(o.eye || 0x2a1a10, 0.15), 0, 0, 0.0105);
    eyes.push(e);
    const b = part(head, G.brow, hair, s * 0.04, 0.165, 0.1); b.rotation.z = Math.PI / 2 + s * (o.browTilt || 0.12);
  });
  part(head, G.nose, skin, 0, 0.108, 0.105, 0.7, 1.05, 1.1);
  const mouth = part(head, G.mouth, mat(0x7a3a32, 0.5), 0, 0.066, 0.094); mouth.scale.set(0.7, 0.85, 0.7); mouth.rotation.z = Math.PI / 2;
  if (o.hairStyle !== 'none') {
    const cap = part(head, G.cap, hair, 0, 0.145, -0.016, 0.94, o.hairH || 1, 1.02); cap.rotation.x = -0.4;
    part(head, G.back, hair, 0, 0.13, -0.016, 0.92, 1.06, 1.02);
  }
  const arms = [];
  [-1, 1].forEach((s) => {
    const sh = new THREE.Group(); sh.position.set(s * 0.215, 1.44, 0); body.add(sh);
    part(sh, G.upper, o.sleeve ? mat(o.sleeve, 0.8) : cloth, 0, -0.15, 0);
    const el = new THREE.Group(); el.position.set(0, -0.3, 0); sh.add(el);
    part(el, G.fore, o.forearm === 'skin' ? skin : (o.sleeve ? mat(o.sleeve, 0.8) : cloth), 0, -0.12, 0);
    part(el, G.hand, skin, 0, -0.26, 0.01, 0.85, 1.1, 0.7);
    sh.rotation.z = s * 0.08; sh.rotation.x = o.armX || 0; el.rotation.x = o.elbow || 0;
    arms.push({ sh, el });
  });
  if (o.extra) o.extra(body, head, { cloth, skin, hair, dark, part, G, mat });
  return { g, body, head, mouth, eyes, arms, armX: o.armX || 0, elbow: o.elbow || 0, talk: 0, phase: rnd() * 6, blink: 1 + rnd() * 3, label: o.label };
}
function faceTo(f, x, z) { f.g.rotation.y = Math.atan2(x - f.g.position.x, z - f.g.position.z); }

export function buildPeople(scene) {
  const white = mat(0xf3f0ea, 0.7), gold = mat(0xd2a74e, 0.35, 0.8), figs = {};
  const suitFront = (tie) => (b, h, k) => {
    k.part(b, k.G.sm, white, 0, 1.4, 0.135, 0.085, 0.17, 0.01);
    k.part(b, k.G.sm, k.mat(tie, 0.5), 0, 1.37, 0.141, 0.03, 0.15, 0.008);
    [-1, 1].forEach((s) => { const l = k.part(b, k.G.sm, k.mat(0x0d0c0b, 0.6), s * 0.058, 1.38, 0.142, 0.022, 0.2, 0.008); l.rotation.z = s * 0.38; });
  };
  // Raislik qiluvchi — qora mantiya, oq yoqa, ko'zoynak
  const J = person({ cloth: 0x121010, clothR: 0.55, skin: 0xd6a37c, hair: 0x9a948a, robe: true, armX: -0.95, elbow: -0.5, browTilt: 0.05, hairH: 0.8, label: 'Raislik qiluvchi',
    extra: (b, h, k) => {
      k.part(b, k.G.smr, white, -0.028, 1.44, 0.17, 0.05, 0.1, 0.012); k.part(b, k.G.smr, white, 0.028, 1.44, 0.17, 0.05, 0.1, 0.012);
      k.part(b, k.G.sm, k.mat(0x2a2522, 0.5), 0, 1.36, 0.19, 0.02, 0.5, 0.01);
      [-1, 1].forEach((s) => k.part(h, k.G.ring, k.mat(0x1a1614, 0.3, 0.6), s * 0.038, 0.135, 0.108, 0.85, 0.75, 0.85));
      k.part(h, k.G.sm, k.mat(0x1a1614, 0.3, 0.6), 0, 0.138, 0.11, 0.03, 0.005, 0.005);
    } });
  J.g.position.set(0, 0.86, -5.3); scene.add(J.g); figs.judge = J;
  // Prokuror — to'q ko'k forma, oltin pogonlar va tugmalar
  const P = person({ cloth: 0x1b2a4a, clothR: 0.7, pants: 0x18223c, skin: 0xc58e5e, hair: 0x22160f, armX: -0.35, elbow: -0.55, label: 'Prokuror',
    extra: (b, h, k) => {
      suitFront(0x1b2a4a)(b, h, k);
      [-1, 1].forEach((s) => k.part(b, k.G.smr, gold, s * 0.2, 1.505, 0, 0.12, 0.025, 0.16));
      [1.12, 1.22, 1.3].forEach((y) => k.part(b, k.G.nose, gold, 0.03, y, 0.135, 0.35, 0.35, 0.2));
      k.part(b, k.G.smr, gold, -0.1, 1.33, 0.136, 0.05, 0.03, 0.01);
    } });
  P.g.position.set(-3.05, 0, 1.15); faceTo(P, 0.8, -1.8); scene.add(P.g); figs.pros = P;
  // Guvoh Jasur Aliyev — do'kon sotuvchisi: oq ko'ylak, to'q sariq fartuk, nishon, shimarilgan yeng
  const W = person({ cloth: 0xe9e4d8, pants: 0x2b3442, skin: 0xdcae85, hair: 0x15100c, armX: -0.2, elbow: -0.35, forearm: 'skin', label: 'Guvoh · Jasur Aliyev',
    extra: (b, h, k) => {
      const ap = k.mat(0xd0662a, 0.85);
      k.part(b, k.G.smr, ap, 0, 1.12, 0.135, 0.34, 0.62, 0.025);
      [-1, 1].forEach((s) => k.part(b, k.G.sm, ap, s * 0.11, 1.48, 0.12, 0.025, 0.14, 0.02));
      k.part(b, k.G.smr, white, 0.08, 1.31, 0.15, 0.08, 0.04, 0.008);
      k.part(b, k.G.smr, k.mat(0xb4541f, 0.85), 0, 1.0, 0.15, 0.2, 0.12, 0.01);
    } });
  W.g.position.set(-3.4, 0.3, -3.35); faceTo(W, 2.5, 0.8); scene.add(W.g); figs.wit = W;
  // Sudlanuvchi Karimov Sardor — kulrang kapyushonli kofta, o'tirgan
  const D = person({ cloth: 0x585d63, pants: 0x2a3140, skin: 0xc49067, hair: 0x120d0a, armX: -0.75, elbow: -0.8, hairH: 0.75, browTilt: 0.22, label: 'Sudlanuvchi · Karimov Sardor',
    extra: (b, h, k) => {
      const hood = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.05, 8, 16, Math.PI), k.cloth); hood.position.set(0, 1.5, -0.06); hood.rotation.set(-1.2, 0, Math.PI); hood.castShadow = true; b.add(hood);
      k.part(b, k.G.smr, k.mat(0x4d5257, 0.85), 0, 1.04, 0.13, 0.22, 0.12, 0.02);
      [-1, 1].forEach((s) => k.part(b, k.G.sm, white, s * 0.03, 1.36, 0.135, 0.006, 0.1, 0.006));
    } });
  D.g.position.set(5.6, -0.42, -2.75); faceTo(D, 0.5, -1.0); scene.add(D.g); figs.def = D;
  // Himoyachi (siz) — to'q kostyum, qizg'ish galstuk
  const Y = person({ cloth: 0x26231f, pants: 0x1f1c19, skin: 0xd6a57e, hair: 0x241811, armX: -0.45, elbow: -0.5, label: 'Himoyachi (siz)', extra: suitFront(0x7a1f22) });
  Y.g.position.set(3.3, 0, 1.25); faceTo(Y, -0.3, -4.5); scene.add(Y.g); figs.you = Y;

  // Kotib va jabrlanuvchi vakili (gapirmaydi, realistik model yuklanguncha oddiy figura)
  const S = person({ cloth: 0x2a2f3a, pants: 0x22252c, skin: 0xe0b48f, hair: 0x2a1a12, armX: -0.9, elbow: -0.9, label: 'Sud majlisi kotibi' });
  const kr = Math.PI / 2 - 0.35; S.g.rotation.y = kr; S.g.position.set(-5.9 - 0.62 * Math.sin(kr), 0, -3.7 - 0.62 * Math.cos(kr)); scene.add(S.g); figs.sec = S;
  const Vv = person({ cloth: 0x4a5560, pants: 0x262b33, skin: 0xd2a27a, hair: 0x1a120c, armX: -0.6, elbow: -0.7, label: 'Jabrlanuvchi, fuqaroviy da\'vogar vakili' });
  Vv.g.position.set(-5.5, 0, 1.0); Vv.g.rotation.y = 2.36; scene.add(Vv.g); figs.vic = Vv;

  // Bolg'a
  const dk = mat(0x2b1a0e, 0.4), br = mat(0xd2a74e, 0.3, 0.85);
  const gavel = new THREE.Group(); gavel.position.set(-0.36, 1.79, -4.55); scene.add(gavel);
  part(gavel, new THREE.CylinderGeometry(0.045, 0.045, 0.17, 16), dk, -0.42, 0, 0).rotation.x = Math.PI / 2;
  [0.06, -0.06].forEach((z) => { part(gavel, new THREE.CylinderGeometry(0.047, 0.047, 0.02, 16), br, -0.42, 0, z).rotation.x = Math.PI / 2; });
  part(gavel, new THREE.CylinderGeometry(0.013, 0.016, 0.42, 8), dk, -0.2, 0, 0).rotation.z = Math.PI / 2;
  return { figs, gavel };
}

export function animPerson(f, t, dt, spk, talking, V1, V2) {
  const target = (f === spk && talking) ? 1 : 0;
  f.talk += (target - f.talk) * Math.min(1, dt * 8);
  const br = Math.sin(t * 1.7 + f.phase);
  f.body.scale.y = 1 + 0.01 * br; f.body.scale.x = f.body.scale.z = 1 + 0.006 * br;
  let yaw = 0;
  if (spk && spk !== f) {
    spk.head.getWorldPosition(V1); f.head.getWorldPosition(V2);
    let a = Math.atan2(V1.x - V2.x, V1.z - V2.z) - f.g.rotation.y; a = Math.atan2(Math.sin(a), Math.cos(a));
    yaw = Math.max(-0.75, Math.min(0.75, a));
  }
  f.head.rotation.y += (yaw - f.head.rotation.y) * Math.min(1, dt * 3.5);
  f.head.rotation.x = f.talk * 0.07 * Math.sin(t * 5.1 + f.phase) + 0.025 * Math.sin(t * 0.7 + f.phase);
  f.head.rotation.z = f.talk * 0.045 * Math.sin(t * 3.3 + f.phase);
  f.mouth.scale.x = 0.7 * (1 + f.talk * (1.3 + 1.3 * Math.sin(t * 14 + f.phase)) * (0.6 + 0.4 * Math.sin(t * 3.7)));
  f.mouth.scale.y = 0.85 * (1 - f.talk * 0.25 * Math.abs(Math.sin(t * 9)));
  const k = Math.min(1, dt * 5), R = f.arms[1], L = f.arms[0];
  if (!f.gavelBusy) {
    R.sh.rotation.x += (f.armX - f.talk * (0.35 + 0.25 * Math.sin(t * 2.3 + f.phase)) - R.sh.rotation.x) * k;
    R.el.rotation.x += (f.elbow - f.talk * (0.4 + 0.3 * Math.sin(t * 3.1 + f.phase)) - R.el.rotation.x) * k;
    L.sh.rotation.x += (f.armX + f.talk * 0.1 * Math.sin(t * 1.9) - L.sh.rotation.x) * k;
  }
  f.blink -= dt; let s = 1;
  if (f.blink < 0) { s = 0.1; if (f.blink < -0.13) f.blink = 2.2 + rnd() * 3.5; }
  f.eyes[0].scale.y = f.eyes[1].scale.y = s;
}

/* Protsedural muhit yorug'ligi (HDR fayl o'rniga): iliq shift, sovuq deraza, yon nur */
export function buildEnv(renderer) {
  const sc = new THREE.Scene(); sc.background = new THREE.Color(0x140e09);
  const rect = (w, h, col, x, y, z, rx, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide })); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); sc.add(m); };
  rect(12, 8, new THREE.Color(2.2, 1.8, 1.3), 0, 6, -1, Math.PI / 2, 0);
  rect(9, 3, new THREE.Color(2.4, 2.7, 3.0), -8, 3.4, 0, 0, Math.PI / 2);
  rect(6, 3, new THREE.Color(1.3, 0.85, 0.5), 7, 2.5, 3, 0, -Math.PI / 2);
  rect(16, 3, new THREE.Color(0.25, 0.15, 0.08), 0, -1, 0, Math.PI / 2, 0);
  const pm = new THREE.PMREMGenerator(renderer), rt = pm.fromScene(sc, 0.04);
  pm.dispose(); sc.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
  return rt.texture;
}
/* Telefonda soya xaritasi o'rniga yumshoq dog'-soyalar */
export function blobShadows() {
  const t = ctex(64, 64, (g, w, h) => { const r = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); r.addColorStop(0, 'rgba(0,0,0,.6)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, w, h); });
  const m = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }), grp = new THREE.Group();
  [[-3.2, 0.5, 3.0, 1.7], [3.25, 0.5, 3.0, 1.7], [-3.05, 1.15, 0.8, 0.8], [3.3, 1.25, 0.8, 0.8], [-3.4, -3.4, 2.1, 2.1], [5.6, -2.6, 2.5, 2.3], [0, -3.8, 8.2, 1.4]].forEach((b) => {
    const s = new THREE.Mesh(new THREE.PlaneGeometry(b[2], b[3]), m); s.rotation.x = -Math.PI / 2; s.position.set(b[0], 0.011, b[1]); s.renderOrder = 1; grp.add(s);
  });
  return grp;
}
