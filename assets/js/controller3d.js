// Halo Sync: 3D controller viewer with the assembly animation (three.js, the real STL parts).
import * as THREE from 'three';
import { STLLoader } from 'three/addons/loaders/STLLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const canvas = document.getElementById('three');
const viewer = document.getElementById('viewer');
const steps = Array.from(document.querySelectorAll('#assy li'));
const replay = document.getElementById('replay');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

function fail() {
  const f = document.getElementById('viewerFallback');
  if (f) f.hidden = false;
  if (canvas) canvas.style.display = 'none';
}

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
} catch (e) { fail(); }

if (renderer) {
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 1, 1000);
  camera.position.set(70, 62, 86);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x223344, 1.25));
  const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(60, 90, 70); scene.add(key);
  const rim = new THREE.DirectionalLight(0xffa040, 0.9); rim.position.set(-80, 30, -60); scene.add(rim);

  const controls = new OrbitControls(camera, canvas);
  controls.enableZoom = false;            // the page keeps scrolling normally
  controls.enablePan = false;
  controls.enableDamping = true;
  controls.autoRotate = !reduced;
  controls.autoRotateSpeed = 1.1;
  controls.target.set(0, 4, 0);

  // model space is millimetres, z up (as printed); three.js is y up
  const model = new THREE.Group();
  model.rotation.x = -Math.PI / 2;
  model.position.set(-14.2, 0, 13.5);     // centre the 28.4 x 27 box
  scene.add(model);

  const mat = (c, r = 0.55) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: 0.05 });
  const loader = new STLLoader();
  const load = (url) => new Promise((ok, no) => loader.load(url, ok, undefined, no));

  const parts = {};
  Promise.all(['base', 'lid', 'board'].map((n) => load(`assets/models/${n}.stl`))).then(([gb, gl, gbd]) => {
    [gb, gl, gbd].forEach((g) => g.computeVertexNormals());
    parts.base = new THREE.Mesh(gb, mat(0xe9eaee));
    parts.lid = new THREE.Mesh(gl, mat(0xff8a00, 0.45));
    parts.board = new THREE.Mesh(gbd, mat(0x1f4f9a, 0.4));
    Object.values(parts).forEach((m) => model.add(m));

    // USB-C plug outline on the board's top end (board spans y 3..27)
    const usb = new THREE.Mesh(new THREE.BoxGeometry(9, 3, 3.2), mat(0xc9ccd2, 0.25));
    usb.position.set(11.6, 26, 5.6); parts.board.add(usb);

    // three strip wires leaving through the open notch in the right wall
    const wires = new THREE.Group();
    [[0xd83a3a, 18.0], [0x222222, 19.6], [0x3ddc84, 21.2]].forEach(([c, y]) => {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 22, 12), mat(c, 0.6));
      w.rotation.z = Math.PI / 2; w.position.set(29, y, 5.2); wires.add(w);
    });
    model.add(wires); parts.wires = wires;

    // double-sided tape under the base
    const tape = new THREE.Mesh(new THREE.BoxGeometry(24, 22, 0.6), mat(0xf4f0e6, 0.9));
    tape.position.set(14.2, 13.5, -0.4); model.add(tape); parts.tape = tape;

    if (visible && !played) { played = true; start(); }
  }).catch(() => fail());

  // ---- assembly timeline (seconds) --------------------------------------------------------
  const T = [0, 1.4, 2.6, 4.0, 5.2];     // board in, wires, lid slide, tape, done
  let tStart = null;
  const ease = (x) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
  function pose(t) {
    if (!parts.base) return;
    const p0 = ease((t - T[0]) / (T[1] - T[0]));
    const p1 = ease((t - T[1]) / (T[2] - T[1]));
    const p2 = ease((t - T[2]) / (T[3] - T[2]));
    const p3 = ease((t - T[3]) / (T[4] - T[3]));
    parts.board.position.z = 22 * (1 - p0);
    parts.wires.visible = p1 > 0.01;
    parts.wires.scale.set(1, 1, 1);
    parts.wires.position.x = -16 * (1 - p1);
    parts.lid.position.y = -24 * (1 - p2);          // slides in along the board, like the real one
    parts.lid.position.z = p2 < 1 ? 1.2 * (1 - p2) : 0;
    parts.lid.visible = p2 > 0.001;
    parts.tape.visible = p3 > 0.01;
    parts.tape.position.z = -0.4 - 10 * (1 - p3);
    const active = t < T[1] ? 0 : t < T[2] ? 1 : t < T[3] ? 2 : 3;
    steps.forEach((li, i) => li.classList.toggle('on', i === active && t < T[4] + 2.5));
  }

  function start() { tStart = performance.now() + 400; }
  if (replay) replay.addEventListener('click', start);

  // play the assembly the first time the section comes into view
  let played = false, visible = false;
  new IntersectionObserver((es) => {
    visible = es[0].isIntersecting;
    if (visible && !played && parts.base) { played = true; start(); }
    if (visible) requestAnimationFrame(loop);
  }, { threshold: 0.35 }).observe(viewer);

  function resize() {
    const r = canvas.getBoundingClientRect();
    if (!r.width) return;
    renderer.setSize(r.width, r.height, false);
    camera.aspect = r.width / r.height; camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize);

  function loop(now) {
    if (!visible) return;
    resize();
    const t = tStart === null ? (reduced ? 99 : 0) : (reduced ? 99 : (now - tStart) / 1000);
    pose(Math.max(0, t));
    controls.update();
    renderer.render(scene, camera);
    requestAnimationFrame(loop);
  }
}
