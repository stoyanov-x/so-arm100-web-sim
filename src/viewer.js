import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const GEOM = {
  plane: 0, sphere: 2, capsule: 3, ellipsoid: 4, cylinder: 5, box: 6, mesh: 7
};

function geomColor(model, index) {
  const matid = model.geom_matid ? model.geom_matid[index] : -1;
  const source = matid >= 0 && model.mat_rgba
    ? model.mat_rgba.subarray(matid * 4, matid * 4 + 4)
    : model.geom_rgba.subarray(index * 4, index * 4 + 4);
  return [source[0], source[1], source[2], source[3] ?? 1];
}

function meshGeometry(model, meshId) {
  const vertadr = model.mesh_vertadr[meshId];
  const vertnum = model.mesh_vertnum[meshId];
  const faceadr = model.mesh_faceadr[meshId];
  const facenum = model.mesh_facenum[meshId];
  if (!vertnum || !facenum) return null;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.BufferAttribute(Float32Array.from(model.mesh_vert.subarray(vertadr * 3, vertadr * 3 + vertnum * 3)), 3)
  );
  geometry.setIndex(Array.from(model.mesh_face.subarray(faceadr * 3, (faceadr + facenum) * 3)));
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

function primitiveGeometry(type, size) {
  if (type === GEOM.plane) return new THREE.PlaneGeometry(2 * (size[0] || 5), 2 * (size[1] || 5));
  if (type === GEOM.sphere) return new THREE.SphereGeometry(size[0], 24, 16);
  if (type === GEOM.ellipsoid) return new THREE.SphereGeometry(1, 24, 16).scale(size[0], size[1], size[2]);
  if (type === GEOM.capsule) return new THREE.CapsuleGeometry(size[0], 2 * size[1], 8, 16).rotateX(Math.PI / 2);
  if (type === GEOM.cylinder) return new THREE.CylinderGeometry(size[0], size[0], 2 * size[1], 24).rotateX(Math.PI / 2);
  if (type === GEOM.box) return new THREE.BoxGeometry(2 * size[0], 2 * size[1], 2 * size[2]);
  return null;
}

export function createViewer(host) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b0f14);

  const camera = new THREE.PerspectiveCamera(42, 1, 0.01, 40);
  camera.position.set(0.55, 0.45, 0.7);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.09;
  controls.minDistance = 0.12;
  controls.maxDistance = 6;

  scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x10141a, 1.35));
  const key = new THREE.DirectionalLight(0xffffff, 1.9);
  key.position.set(0.8, 1.4, 1.0);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0x9db4d6, 0.5);
  fill.position.set(-1.0, 0.4, -0.8);
  scene.add(fill);

  const grid = new THREE.GridHelper(2.4, 24, 0x2e4256, 0x1a2430);
  grid.position.y = 0.0005;
  scene.add(grid);

  const armGroup = new THREE.Group();
  scene.add(armGroup);

  let geoms = [];          // { index, mesh, isPlane }
  let modelRef = null;

  function disposeArm() {
    for (const { mesh } of geoms) {
      mesh.geometry?.dispose?.();
      mesh.material?.dispose?.();
    }
    armGroup.clear();
    geoms = [];
    modelRef = null;
  }

  function setModel(mujoco, model, data) {
    disposeArm();
    modelRef = model;
    const typeEnum = {
      plane: mujoco.mjtGeom.mjGEOM_PLANE.value,
      sphere: mujoco.mjtGeom.mjGEOM_SPHERE.value,
      capsule: mujoco.mjtGeom.mjGEOM_CAPSULE.value,
      ellipsoid: mujoco.mjtGeom.mjGEOM_ELLIPSOID.value,
      cylinder: mujoco.mjtGeom.mjGEOM_CYLINDER.value,
      box: mujoco.mjtGeom.mjGEOM_BOX.value,
      mesh: mujoco.mjtGeom.mjGEOM_MESH.value
    };
    const meshCache = new Map();

    for (let i = 0; i < model.ngeom; i += 1) {
      const group = model.geom_group ? model.geom_group[i] : 0;
      if (group >= 3) continue; // collision-only geoms
      const [r, g, b, a] = geomColor(model, i);
      if (a < 0.02) continue;

      const type = model.geom_type[i];
      const size = model.geom_size.subarray(i * 3, i * 3 + 3);
      let geometry = null;
      if (type === typeEnum.mesh) {
        const meshId = model.geom_dataid[i];
        if (!meshCache.has(meshId)) meshCache.set(meshId, meshGeometry(model, meshId));
        geometry = meshCache.get(meshId);
      } else {
        geometry = primitiveGeometry(type, size);
      }
      if (!geometry) continue;

      const material = new THREE.MeshStandardMaterial({
        color: new THREE.Color(r, g, b),
        metalness: 0.18,
        roughness: 0.55,
        transparent: a < 1,
        opacity: a,
        side: type === typeEnum.plane ? THREE.DoubleSide : THREE.FrontSide
      });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.matrixAutoUpdate = false;
      mesh.frustumCulled = false;
      armGroup.add(mesh);
      geoms.push({ index: i, mesh, isPlane: type === typeEnum.plane });
    }
    update(mujoco, model, data);
    frame(model, data);
  }

  function update(mujoco, model, data) {
    const xpos = data.geom_xpos;
    const xmat = data.geom_xmat;
    for (const { index, mesh } of geoms) {
      mesh.matrix.set(
        xmat[index * 9 + 0], xmat[index * 9 + 1], xmat[index * 9 + 2], xpos[index * 3 + 0],
        xmat[index * 9 + 3], xmat[index * 9 + 4], xmat[index * 9 + 5], xpos[index * 3 + 1],
        xmat[index * 9 + 6], xmat[index * 9 + 7], xmat[index * 9 + 8], xpos[index * 3 + 2],
        0, 0, 0, 1
      );
      mesh.matrixWorldNeedsUpdate = true;
    }
    armGroup.updateMatrixWorld(true);
  }

  // Comfortable first view: look at the middle of the arm's body chain.
  function frame(model, data) {
    const box = new THREE.Box3();
    const point = new THREE.Vector3();
    for (let body = 0; body < model.nbody; body += 1) {
      point.set(data.xpos[body * 3], data.xpos[body * 3 + 1], data.xpos[body * 3 + 2]);
      box.expandByPoint(point);
    }
    box.expandByScalar(0.06);
    const center = box.getCenter(new THREE.Vector3());
    const radius = Math.max(box.getSize(new THREE.Vector3()).length() * 0.5, 0.1);
    const distance = radius / Math.sin((camera.fov * Math.PI) / 360) * 0.95;
    controls.target.copy(center);
    camera.position.copy(center).add(new THREE.Vector3(0.66, 0.42, 0.84).normalize().multiplyScalar(distance));
    camera.near = distance / 120;
    camera.far = distance * 60;
    camera.updateProjectionMatrix();
    controls.update();
  }

  function resize() {
    const width = host.clientWidth;
    const height = host.clientHeight;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  new ResizeObserver(resize).observe(host);
  resize();

  function render() {
    controls.update();
    renderer.render(scene, camera);
  }

  return { setModel, update, render, resize, scene, camera, controls };
}
