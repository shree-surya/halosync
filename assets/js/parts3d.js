// Halo Sync: 3D viewer for the printed parts (corner holder, straight holder, controller case).
import * as THREE from 'three';
import { STLLoader } from 'three/addons/loaders/STLLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const canvas = document.getElementById('three');
const viewer = document.getElementById('viewer');
const tabs = Array.from(document.querySelectorAll('.part-tabs [data-part]'));
const panels = Array.from(document.querySelectorAll('#partInfo [data-part]'));
const openBtn = document.getElementById('caseOpen');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fail = () => { document.getElementById('viewerFallback').hidden = false; canvas.style.display = 'none'; };

let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); } catch (e) { fail(); }

if (renderer) {
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 1, 2000);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x223344, 1.2));
  const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(60, 90, 70); scene.add(key);
  const rim = new THREE.DirectionalLight(0xffa040, 1.0); rim.position.set(-80, 30, -60); scene.add(rim);

  const controls = new OrbitControls(camera, canvas);
  controls.enableZoom = false; controls.enablePan = false; controls.enableDamping = true;
  controls.autoRotate = !reduced; controls.autoRotateSpeed = 1.2;

  const mat = (c, r = 0.55) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: 0.05 });
  const loader = new STLLoader();
  const load = (n) => new Promise((ok, no) => loader.load(`assets/models/${n}.stl`, ok, undefined, no));

  // every model: millimetres, z up as printed -> y up here, centred on the origin
  const groups = {};
  function wrap(meshes) {
    const inner = new THREE.Group(); meshes.forEach((m) => inner.add(m));
    inner.rotation.x = -Math.PI / 2;
    const outer = new THREE.Group(); outer.add(inner);
    const box = new THREE.Box3().setFromObject(outer), c = box.getCenter(new THREE.Vector3());
    inner.position.sub(c);
    outer.userData.radius = box.getSize(new THREE.Vector3()).length() / 2;
    outer.visible = false; scene.add(outer);
    return outer;
  }
  let caseParts = null, caseOpen = 0, caseTarget = 0;

  Promise.all(['corner', 'straight', 'base', 'lid', 'board'].map(load)).then(([gc, gs, gb, gl, gbd]) => {
    [gc, gs, gb, gl, gbd].forEach((g) => g.computeVertexNormals());
    groups.corner = wrap([new THREE.Mesh(gc, mat(0xe9eaee))]);
    groups.straight = wrap([new THREE.Mesh(gs, mat(0xe9eaee))]);
    const base = new THREE.Mesh(gb, mat(0xe9eaee)), lid = new THREE.Mesh(gl, mat(0xff8a00, 0.45)), board = new THREE.Mesh(gbd, mat(0x1f4f9a, 0.4));
    const usb = new THREE.Mesh(new THREE.BoxGeometry(9, 3, 3.2), mat(0xc9ccd2, 0.25));
    usb.position.set(11.6, 26, 5.6); board.add(usb);
    groups.case = wrap([base, lid, board]);
    caseParts = { lid, board };
    show(current);
  }).catch(fail);

  let current = 'corner';
  function show(k) {
    current = k;
    tabs.forEach((b) => b.setAttribute('aria-selected', String(b.dataset.part === k)));
    panels.forEach((p) => { p.hidden = p.dataset.part !== k; });
    Object.entries(groups).forEach(([n, g]) => { g.visible = n === k; });
    const g = groups[k]; if (!g) return;
    const d = g.userData.radius / Math.sin((camera.fov * Math.PI) / 360) * (k === 'case' ? 1.6 : 1.15);
    camera.position.set(d * 0.55, d * 0.5, d * 0.67);
    controls.target.set(0, k === 'case' ? 5 : 0, 0); controls.update();
  }
  tabs.forEach((b) => b.addEventListener('click', () => show(b.dataset.part)));
  if (openBtn) openBtn.addEventListener('click', () => {
    caseTarget = caseTarget ? 0 : 1;
    openBtn.textContent = caseTarget ? 'Close the case' : 'Open the case';
  });

  function resize() {
    const r = canvas.getBoundingClientRect(); if (!r.width) return;
    renderer.setSize(r.width, r.height, false);
    camera.aspect = r.width / r.height; camera.updateProjectionMatrix();
  }
  let visible = false;
  new IntersectionObserver((es) => { visible = es[0].isIntersecting; if (visible) requestAnimationFrame(loop); }, { threshold: 0.2 }).observe(viewer);
  function loop() {
    if (!visible) return;
    resize();
    if (caseParts) {   // lid and board lift out of the tray (model z = up)
      caseOpen += (caseTarget - caseOpen) * (reduced ? 1 : 0.12);
      caseParts.lid.position.z = 12 * caseOpen;
      caseParts.board.position.z = 6 * caseOpen;
    }
    controls.update(); renderer.render(scene, camera);
    requestAnimationFrame(loop);
  }
}
