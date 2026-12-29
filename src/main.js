import { ARMS, ARM_IDS, DEFAULT_ARM } from './arms.js';
import { loadArm } from './scene.js';
import { createViewer } from './viewer.js';

const viewportEl = document.getElementById('viewport');
const statusEl = document.getElementById('status');
const jointsEl = document.getElementById('joints');
const armSelect = document.getElementById('arm');
const homeEl = document.getElementById('home');
const zeroEl = document.getElementById('zero');

const viewer = createViewer(viewportEl);

const query = new URLSearchParams(location.search);
let armId = ARM_IDS.includes(query.get('arm')) ? query.get('arm') : DEFAULT_ARM;
let sim = null;        // { mujoco, model, data }
let joints = [];       // [{ spec, actuatorId, qposadr, input, targetOut, actualOut }]
let started = false;   // one rAF loop for the whole page

function setStatus(text) {
  statusEl.textContent = text;
}

function buildControls(arm) {
  jointsEl.replaceChildren();
  joints = [];
  for (const [index, spec] of arm.joints.entries()) {
    const row = document.createElement('div');
    row.className = `joint ${spec.kind}`;

    const head = document.createElement('div');
    head.className = 'joint-head';
    head.innerHTML =
      `<span class="joint-name"><b>J${index + 1}</b> ${spec.role}</span>` +
      `<code>${spec.name}</code>`;

    const range = document.createElement('input');
    range.type = 'range';
    range.min = String(spec.min);
    range.max = String(spec.max);
    range.step = '0.01';
    range.value = String(spec.home);
    range.setAttribute('aria-label', `${spec.role} (${spec.name})`);

    const readout = document.createElement('div');
    readout.className = 'joint-readout';
    readout.innerHTML = `<span class="target"></span><span class="actual"></span>`;

    row.append(head, range, readout);
    jointsEl.append(row);

    const joint = {
      spec,
      actuatorId: -1,
      qposadr: -1,
      input: range,
      targetOut: readout.querySelector('.target'),
      actualOut: readout.querySelector('.actual')
    };
    range.addEventListener('input', () => {
      if (!sim) return;
      const value = Number(range.value);
      sim.data.ctrl[joint.actuatorId] = value;
    });
    joints.push(joint);
  }
}

function bindModel() {
  const { mujoco, model } = sim;
  const actuatorType = mujoco.mjtObj.mjOBJ_ACTUATOR.value;
  const jointType = mujoco.mjtObj.mjOBJ_JOINT.value;
  for (const joint of joints) {
    joint.actuatorId = mujoco.mj_name2id(model, actuatorType, joint.spec.name);
    const jointId = mujoco.mj_name2id(model, jointType, joint.spec.name);
    if (joint.actuatorId < 0 || jointId < 0) {
      throw new Error(`${ARMS[armId].label}: no joint or actuator named "${joint.spec.name}" in the MJCF`);
    }
    joint.qposadr = model.jnt_qposadr[jointId];
  }
}

function applyPose(which) {
  const arm = ARMS[armId];
  for (const joint of joints) {
    const value = which === 'home' ? arm.home[joint.spec.name] : 0;
    sim.data.qpos[joint.qposadr] = value;
    sim.data.ctrl[joint.actuatorId] = value;
    joint.input.value = String(value);
  }
  sim.mujoco.mj_forward(sim.model, sim.data);
  refreshReadouts();
}

function refreshReadouts() {
  if (!sim) return;
  for (const joint of joints) {
    const target = sim.data.ctrl[joint.actuatorId];
    const actual = sim.data.qpos[joint.qposadr];
    joint.targetOut.textContent = `${target.toFixed(2)} rad`;
    joint.actualOut.textContent = `→ ${actual.toFixed(2)} rad`;
  }
}

let lastFrame = performance.now();
let accumulator = 0;

function loop(now) {
  requestAnimationFrame(loop);
  if (!sim) return;
  const { mujoco, model, data } = sim;
  const elapsed = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  accumulator += elapsed;
  const timestep = model.opt.timestep;
  let steps = Math.floor(accumulator / timestep);
  if (steps > 500) {
    steps = 500;
    accumulator = 0;
  } else {
    accumulator -= steps * timestep;
  }
  for (let i = 0; i < steps; i += 1) mujoco.mj_step(model, data);
  viewer.update(mujoco, model, data);
  viewer.render();
  refreshReadouts();
}

async function selectArm(id) {
  armId = id;
  const arm = ARMS[id];
  armSelect.value = id;
  const url = new URL(location.href);
  if (id === DEFAULT_ARM) url.searchParams.delete('arm');
  else url.searchParams.set('arm', id);
  history.replaceState(null, '', url);

  sim = null;
  setStatus(`loading ${arm.label}…`);
  try {
    const loaded = await loadArm(id);
    sim = loaded;
    buildControls(arm);
    bindModel();
    viewer.setModel(loaded.mujoco, loaded.model, loaded.data);
    applyPose('home');
    setStatus(`${arm.label} · ${loaded.model.njnt} joints · ${loaded.model.ngeom} geoms · MuJoCo ${loaded.model.opt.timestep}s step`);
    if (!started) {
      started = true;
      requestAnimationFrame(loop);
    }
  } catch (error) {
    console.error(error);
    setStatus(`failed: ${error?.message ?? error}`);
  }
}

armSelect.addEventListener('change', () => void selectArm(armSelect.value));
homeEl.addEventListener('click', () => applyPose('home'));
zeroEl.addEventListener('click', () => applyPose('zero'));

void selectArm(armId);
