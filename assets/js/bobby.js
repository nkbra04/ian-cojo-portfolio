/* Bobby — Ian's robot arm (real GLB rig J1..J6 + J7_L/J7_R), follows the mouse.
   Needs assets/js/three-bundle.js first (three.js r170 + GLTFLoader + RoomEnvironment as window.BOBBY3). */
(function () {
/* Bobby: real GLB rig (J1..J6, J7_L/J7_R), same logic as the Local landing (front-page.php) */
const MODEL_URL = 'assets/models/bobby.glb';
const MODEL_SCALE = 1.15;
const REAL_COLORS = {
  gray: ['Base_Fija', 'Servo_Case_Base', 'Servo_Base_Lid', 'Servo_Case', 'Servo_Lid', '2DOF_Elbow_Connector', 'Long_Servo', 'Gancho'],
  white: ['2DOF_Elbow_Case', '2DOF_Elbow_Lid', 'Final_Link', 'Claw_Case', 'Claw_Guide', 'ClawFinalLid']
};
const LIMITS = [[-2.6, 2.6], [-1.2, 1.6], [-0.4, 2.4], [-1.2, 1.2], [-1.9, 1.9], [-1.9, 1.9], [0, 1]];
const MAX_SPEED = [2.2, 1.8, 2.2, 2.5, 3.0, 3.0, 4.0];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

class Bobby {
  async init() {
    const { THREE, GLTFLoader, RoomEnvironment } = window.BOBBY3;
    const canvas = this.el;
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer = renderer;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.75;

    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
    const lookAt = new THREE.Vector3(0, 2.3, 0);
    const key = new THREE.DirectionalLight(0xffffff, 2.0);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    Object.assign(key.shadow.camera, { left: -8, right: 8, top: 7, bottom: -3, near: 1, far: 30 });
    key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02;
    key.position.set(4, 10, 6); key.target.position.set(0, 1.5, 0);
    scene.add(key, key.target);
    const fill = new THREE.DirectionalLight(0xdfe8ff, 0.5);
    fill.position.set(-6, 4, 3); scene.add(fill);

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: 0.12 }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
    const root = new THREE.Group(); scene.add(root);

    const blobTex = (() => {
      const c = document.createElement('canvas'); c.width = c.height = 128;
      const g = c.getContext('2d');
      const grd = g.createRadialGradient(64, 64, 10, 64, 64, 64);
      grd.addColorStop(0, 'rgba(0,0,0,0.45)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
      return new THREE.CanvasTexture(c);
    })();
    const blob = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false }));
    blob.rotation.x = -Math.PI / 2; blob.position.y = 0.003; root.add(blob);

    const M = {
      white: new THREE.MeshStandardMaterial({ color: 0xebe7dc, roughness: 0.62, metalness: 0 }),
      gray: new THREE.MeshStandardMaterial({ color: 0x9d9fa2, roughness: 0.68, metalness: 0 })
    };

    const gltf = await new GLTFLoader().loadAsync(MODEL_URL);
    if (this.dead) return;
    const model = gltf.scene;
    model.scale.setScalar(MODEL_SCALE);
    model.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = o.receiveShadow = true;
      const n = o.name + '|' + (o.parent ? o.parent.name : '');
      if (n.startsWith('Camara')) return;
      if (REAL_COLORS.white.some((k) => n.includes(k))) o.material = M.white;
      else if (REAL_COLORS.gray.some((k) => n.includes(k))) o.material = M.gray;
    });
    root.add(model);
    const J = ['J1', 'J2', 'J3', 'J4', 'J5', 'J6'].map((n) => model.getObjectByName(n));
    const fingers = ['J7_L', 'J7_R'].map((n) => model.getObjectByName(n)).filter(Boolean);
    const fingerBase = fingers.map((f) => f.position.x);
    const travel = 0.16;

    const pointer = new THREE.Vector2(0, 0.2), aim = new THREE.Vector2(0, 0.2), goal = new THREE.Vector2();
    let lastMove = -1e9, grip = 0;
    const setPointer = (e) => {
      const b = canvas.getBoundingClientRect(); if (!b.width) return;
      pointer.set(clamp(((e.clientX - b.left) / b.width) * 2 - 1, -1.6, 1.6), clamp(-((e.clientY - b.top) / b.height) * 2 + 1, -1.2, 3));
      lastMove = performance.now();
    };
    this.onMove = setPointer;
    this.onDown = (e) => { if (e.target && e.target.closest && e.target.closest('a,button')) return; setPointer(e); grip = 1; };
    this.onUp = () => { grip = 0; };
    window.addEventListener('pointermove', this.onMove);
    window.addEventListener('pointerdown', this.onDown);
    window.addEventListener('pointerup', this.onUp);
    window.addEventListener('pointercancel', this.onUp);
    this.mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
    this.reduced = !!(this.mq && this.mq.matches);
    this.onMq = (e) => { this.reduced = e.matches; };
    if (this.mq && this.mq.addEventListener) this.mq.addEventListener('change', this.onMq);

    const raycaster = new THREE.Raycaster();
    const aimPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -3.5);
    const target = new THREE.Vector3(), shoulder = new THREE.Vector3();
    const q = [0, 0, 0, 0, 0, 0, 0], qT = [0, 0, 0, 0, 0, 0, 0];

    const solve = (t) => {
      const still = this.reduced;
      const idle = !still && performance.now() - lastMove > 4000;
      if (idle) goal.set(0.55 * Math.sin(t * 0.33), 0.15 + 0.35 * Math.sin(t * 0.51 + 1)); else goal.copy(pointer);
      aim.lerp(goal, idle ? 0.02 : 0.25);
      raycaster.setFromCamera(aim, camera);
      if (!raycaster.ray.intersectPlane(aimPlane, target)) return;
      J[1].getWorldPosition(shoulder);
      const dx = target.x - shoulder.x, dy = target.y - shoulder.y, dz = target.z - shoulder.z;
      const theta = clamp(Math.PI / 2 - Math.atan2(dy, Math.hypot(dx, dz)), 0.15, 2.1);
      const c = 0.34 + (still ? 0 : 0.06 * Math.sin(t * 0.7));
      qT[0] = Math.atan2(dx, dz);
      qT[1] = 0.26 * theta - c;
      qT[2] = 0.30 * theta + 1.7 * c;
      qT[3] = aim.x * 0.3 + (still ? 0 : 0.06 * Math.sin(t * 0.8));
      qT[4] = 0.24 * theta - 0.4 * c;
      qT[5] = 0.20 * theta - 0.3 * c;
      qT[6] = grip;
    };
    const servo = (dt) => {
      for (let i = 0; i < 7; i++) {
        const tg = clamp(qT[i], LIMITS[i][0], LIMITS[i][1]);
        const d = (tg - q[i]) * (1 - Math.exp(-7 * dt)), m = MAX_SPEED[i] * dt;
        q[i] += clamp(d, -m, m);
      }
    };
    const applyPose = () => {
      if (J[0]) J[0].rotation.y = q[0];
      if (J[1]) J[1].rotation.x = q[1];
      if (J[2]) J[2].rotation.x = q[2];
      if (J[3]) J[3].rotation.y = q[3];
      if (J[4]) J[4].rotation.x = q[4];
      if (J[5]) J[5].rotation.x = q[5];
      fingers.forEach((f, i) => {
        const s = Math.sign(fingerBase[i]) || (i ? 1 : -1);
        f.position.x = fingerBase[i] - s * q[6] * travel;
      });
    };
    const fit = () => {
      const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      if (camera.aspect < 1) { camera.fov = 34; camera.position.set(0, 3.2, 12.5); lookAt.set(0, 2.1, 0); }
      else { camera.fov = 30; camera.position.set(0, 3.0, 11.5); lookAt.set(0, 2.25, 0); }
      camera.lookAt(lookAt); camera.updateProjectionMatrix();
    };
    this.ro = new ResizeObserver(fit); this.ro.observe(canvas); fit();

    const clock = new THREE.Clock();
    renderer.setAnimationLoop(() => {
      const dt = Math.min(clock.getDelta(), 0.05);
      solve(clock.elapsedTime); servo(dt); applyPose();
      renderer.render(scene, camera);
    });
  }
}

const el = document.getElementById('bobby');
if (el && window.BOBBY3) {
  const b = new Bobby(); b.el = el;
  b.init().catch((err) => console.error('Bobby could not load', err));
}
})();
