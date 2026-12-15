'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { buildCourt, buildPeople, animPerson, buildEnv, blobShadows } from '@/lib/court3d';
import { getState } from '@/lib/majlis';
import { loadAvatars, animAvatar, avatarGavel } from '@/lib/avatars';

const CAM = {
  all:   [[4.6, 2.3, 3.0], [-0.6, 1.6, -3.2]],
  judge: [[4.1, 2.3, 2.2], [0, 2.3, -5.2]],
  pros:  [[4.3, 2.2, 2.7], [-3.0, 1.5, 1.1]],
  wit:   [[4.2, 2.3, 2.4], [-3.4, 1.85, -3.4]],
  def:   [[3.7, 2.3, 2.4], [5.6, 1.15, -2.6]]
};
const UP = new THREE.Vector3(0, 1, 0);

// Faqat kuchli qurilmalarda: chiroq va derazalar atrofida yumshoq nur (bloom)
function Bloom() {
  const { gl, scene, camera, size, viewport } = useThree();
  const composer = useMemo(() => {
    const c = new EffectComposer(gl);
    c.addPass(new RenderPass(scene, camera));
    c.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), 0.3, 0.45, 1.0));
    c.addPass(new OutputPass());
    return c;
  }, [gl, scene, camera]);
  useEffect(() => { composer.setPixelRatio(viewport.dpr); composer.setSize(size.width, size.height); }, [composer, size, viewport.dpr]);
  useEffect(() => () => composer.dispose(), [composer]);
  useFrame(() => composer.render(), 1);
  return null;
}

function World({ hi, tagRef, onLowFps, overlay, onSlow }) {
  const { gl, camera, size, scene } = useThree();
  useEffect(() => { const env = buildEnv(gl); scene.environment = env; scene.environmentIntensity = 0.6; return () => { scene.environment = null; env.dispose(); }; }, [gl, scene]);
  const built = useMemo(() => {
    const court = buildCourt(gl, hi);
    const group = new THREE.Group();
    const people = buildPeople(group);
    if (!hi) group.add(blobShadows(court.glowT));
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: court.glowT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
    halo.scale.set(0.9, 0.9, 1);
    return { court, people, halo, group };
  }, [gl, hi]);
  useEffect(() => { loadAvatars(built.people.figs).catch(() => {}); }, [built]);

  // Chang zarrachalari deraza nurida (faqat kuchli qurilmalarda)
  const dust = useMemo(() => {
    if (!hi) return null;
    const n = 260, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { pos[i * 3] = -7.5 + Math.random() * 6; pos[i * 3 + 1] = 0.5 + Math.random() * 4.5; pos[i * 3 + 2] = -5.5 + Math.random() * 9; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffe9c4, size: 0.025, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
  }, [hi]);

  const cam = useRef({ pos: new THREE.Vector3(6.2, 3.2, 5.2), look: new THREE.Vector3(-0.6, 1.6, -3.2), tPos: new THREE.Vector3(), tLook: new THREE.Vector3(), yaw: 0, pitch: 0, drag: false, last: 0 });
  const tmp = useRef({ V1: new THREE.Vector3(), V2: new THREE.Vector3(), lastKnock: 0, gav: null, fpsAcc: 0, fpsN: 0, fpsSkip: 1.5, fpsDone: false, lowered: false });

  // Sudrab biroz aylantirish (chegaralangan)
  useEffect(() => {
    const el = gl.domElement; let px = 0, py = 0; const c = cam.current;
    const down = (e) => { c.drag = true; px = e.clientX; py = e.clientY; try { el.setPointerCapture(e.pointerId); } catch (x) {} };
    const move = (e) => { if (!c.drag) return; c.yaw = Math.max(-0.45, Math.min(0.45, c.yaw + (e.clientX - px) * 0.004)); c.pitch = Math.max(-0.16, Math.min(0.16, c.pitch + (e.clientY - py) * 0.003)); px = e.clientX; py = e.clientY; c.last = performance.now(); };
    const up = () => { c.drag = false; c.last = performance.now(); };
    el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    return () => { el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); };
  }, [gl]);

  // Kamera kadri: ochiq panel ostida qolmasligi uchun markaz biroz yuqoriga suriladi
  useEffect(() => {
    const vf = 2 * Math.atan(Math.tan(34 * Math.PI / 180) / camera.aspect) * 180 / Math.PI;
    camera.fov = Math.max(46, Math.min(74, vf));
    if (overlay) camera.setViewOffset(size.width, size.height, 0, size.height * 0.15, size.width, size.height); else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  }, [camera, size, overlay]);

  useFrame((st, rawDt) => {
    const s = getState(), dt = Math.min(0.05, rawDt), t = st.clock.elapsedTime, c = cam.current, T = tmp.current;
    const portrait = size.width / size.height < 1.1;
    if (T.dbgCam === undefined) T.dbgCam = new URLSearchParams(location.search).get('cam') || '';
    const ck = T.dbgCam || s.cam;
    const cust = ck.includes(',') ? ck.split(',').map(Number) : null; // ?cam=x,y,z,lx,ly,lz — yaqindan ko'rish (sinov)
    const preset = cust ? [cust.slice(0, 3), cust.slice(3, 6)] : CAM[ck] || CAM.all;
    c.tPos.set(preset[0][0], preset[0][1], preset[0][2]); c.tLook.set(preset[1][0], preset[1][1], preset[1][2]);
    if (portrait) c.tPos.add(T.V2.set(0.9, 0.35, 0.5));
    if (ck !== 'all' && CAM[ck]) c.tPos.lerp(c.tLook, portrait ? 0.5 : 0.4);
    const k = 1 - Math.exp(-dt * 2.4);
    c.pos.lerp(c.tPos, k); c.look.lerp(c.tLook, k);
    if (!c.drag && performance.now() - c.last > 1800) { const d = 1 - Math.min(1, dt * 1.6); c.yaw *= d; c.pitch *= d; }
    camera.position.copy(c.pos); camera.lookAt(c.look); camera.rotateOnWorldAxis(UP, c.yaw); camera.rotateX(c.pitch);

    const { figs, gavel } = built.people;
    const spk = s.spk ? figs[s.spk] : null;
    for (const key in figs) { const f = figs[key]; if (f.av) animAvatar(f, t, dt, spk, s.talking, T.V1, T.V2); else animPerson(f, t, dt, spk, s.talking, T.V1, T.V2); }

    // Bolg'a: sound.js dagi zarbalar bilan bir xil vaqtda
    if (s.knock !== T.lastKnock) { T.lastKnock = s.knock; T.gav = { t: 0, n: s.knockN }; }
    const J = figs.judge;
    if (T.gav) {
      T.gav.t += dt; const p = T.gav.t / 0.42, i = Math.floor(p), f = p - i; let ang = 0;
      if (i >= T.gav.n) { T.gav = null; J.gavelBusy = false; }
      else { ang = f < 0.6 ? Math.sin(f / 0.6 * Math.PI / 2) * 0.95 : (f < 0.72 ? 0.95 * (1 - (f - 0.6) / 0.12) : 0); J.gavelBusy = true; }
      gavel.rotation.z = -ang; if (J.av) avatarGavel(J, ang); else { J.arms[0].sh.rotation.x = J.armX - ang * 0.6; J.arms[0].el.rotation.x = J.elbow - ang * 0.4; }
    }

    // Gapiruvchi ustida nur va ism yorlig'i
    const hm = built.halo.material, tag = tagRef.current, V1 = T.V1, V2 = T.V2;
    if (spk) {
      spk.head.getWorldPosition(V1); V1.y += 0.1;
      V2.copy(V1).sub(camera.position).normalize().multiplyScalar(0.28); built.halo.position.copy(V1).add(V2);
      hm.opacity += ((spk.talk > 0.05 ? 0.5 + 0.15 * Math.sin(t * 4) : 0.15) - hm.opacity) * Math.min(1, dt * 5);
      V1.y += 0.36; V1.project(camera);
      if (tag) {
        if (V1.z < 1 && Math.abs(V1.x) < 1.1 && Math.abs(V1.y) < 1.1) {
          tag.style.transform = 'translate(' + ((V1.x + 1) / 2 * size.width) + 'px,' + Math.max(30, (1 - V1.y) / 2 * size.height) + 'px) translate(-50%,-100%)';
          tag.style.opacity = '1';
        } else tag.style.opacity = '0';
      }
    } else { hm.opacity *= 0.9; if (tag) tag.style.opacity = '0'; }

    if (dust) { dust.rotation.y = Math.sin(t * 0.05) * 0.02; dust.position.y = Math.sin(t * 0.2) * 0.08; }

    // Juda past FPS bo'lsa matnli versiyani taklif qilish (majlis boshlanishidan oldin)
    if (!T.fpsDone && !s.started && rawDt < 0.25) {
      if (T.fpsSkip > 0) T.fpsSkip -= rawDt;
      else { T.fpsAcc += rawDt; T.fpsN++; if (T.fpsAcc > 2.5) { const fps = T.fpsN / T.fpsAcc; T.fpsAcc = 0; T.fpsN = 0; if (fps < 28 && !T.lowered) { T.lowered = true; T.fpsSkip = 0.6; onSlow(); } else { if (fps < 12) onLowFps(); T.fpsDone = true; } } }
    }
  });

  return (
    <>
      <primitive object={built.court.room} />
      <primitive object={built.group} />
      <primitive object={built.halo} />
      {dust && <primitive object={dust} />}
      <hemisphereLight args={[0xfff0dc, 0x3a2414, 0.45]} />
      <directionalLight position={[5, 9, 6]} intensity={2.1} color={0xffd8a8} castShadow={hi}
        shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.02}
        shadow-camera-left={-9} shadow-camera-right={9} shadow-camera-top={9} shadow-camera-bottom={-9} shadow-camera-near={1} shadow-camera-far={30} />
      <directionalLight position={[-9, 6, 1]} intensity={0.9} color={0xcfe0ff} />
      <pointLight position={[0, 4.6, -2.4]} intensity={18} distance={14} decay={2} color={0xffc98a} />
      <fog attach="fog" args={[0x1d150f, 16, 30]} />
    </>
  );
}

export default function Stage3D({ tagRef, onLowFps, overlay }) {
  const [hi] = useState(() => typeof window !== 'undefined' && !window.matchMedia('(pointer:coarse)').matches);
  const [dpr, setDpr] = useState(() => (typeof window === 'undefined' ? 1 : Math.min(window.devicePixelRatio || 1, hi ? 2 : 1.5)));
  return (
    <Canvas shadows={hi ? 'percentage' : false} dpr={dpr} camera={{ fov: 50, near: 0.1, far: 60, position: [6, 3, 5] }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      onCreated={({ gl, scene }) => { gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.0; scene.background = new THREE.Color(0x1d150f); }}
      style={{ touchAction: 'none', cursor: 'grab' }} aria-label="3D sud zali">
      <World hi={hi} tagRef={tagRef} onLowFps={onLowFps} overlay={overlay} onSlow={() => setDpr(1)} />
      {hi && <Bloom />}
    </Canvas>
  );
}
