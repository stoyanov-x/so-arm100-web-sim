// Node-side sanity check: compile each menagerie arm in the MuJoCo WASM build
// and print the joints, ranges and actuators the web app will bind to.
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import loadMujoco from '@mujoco/mujoco';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const models = path.join(root, 'public', 'models');
const ARMS = ['arm200', 'so100', 'so101'];

const mujoco = await loadMujoco();

function readModel(arm) {
  return readFile(path.join(models, arm, 'manifest.json'), 'utf8').then(JSON.parse);
}

function addVfs(vfs, arm, file, bytes) {
  // MuJoCo's VFS resolves paths relative to the file it loads, so the
  // manifest paths (assets/Base.stl) go in verbatim.
  vfs.addBuffer(file, bytes);
}

let failures = 0;

for (const arm of ARMS) {
  const manifest = await readModel(arm);
  const vfs = new mujoco.MjVFS();
  for (const file of manifest.files) {
    addVfs(vfs, arm, file, new Uint8Array(await readFile(path.join(models, arm, file))));
  }
  let model;
  try {
    model = mujoco.MjModel.from_xml_path(manifest.xml, vfs);
  } catch (error) {
    console.error(`✗ ${arm}: did not compile — ${error.message ?? error}`);
    failures += 1;
    vfs.delete();
    continue;
  }
  const data = new mujoco.MjData(model);
  mujoco.mj_forward(model, data);

  console.log(`✓ ${arm}: ${manifest.xml} compiled`);
  console.log(`  bodies=${model.nbody} geoms=${model.ngeom} joints=${model.njnt} actuators=${model.nu} nq=${model.nq}`);
  for (let j = 0; j < model.njnt; j += 1) {
    const name = mujoco.mj_id2name(model, mujoco.mjtObj.mjOBJ_JOINT.value, j) ?? `#${j}`;
    const range = [model.jnt_range[j * 2], model.jnt_range[j * 2 + 1]];
    const qpos = data.qpos[model.jnt_qposadr[j]];
    console.log(`   joint ${String(j)} ${name.padEnd(14)} range=[${range.map(v => v.toFixed(3)).join(', ')}] qpos=${qpos.toFixed(3)}`);
  }
  for (let a = 0; a < model.nu; a += 1) {
    const name = mujoco.mj_id2name(model, mujoco.mjtObj.mjOBJ_ACTUATOR.value, a) ?? `#${a}`;
    const range = [model.actuator_ctrlrange[a * 2], model.actuator_ctrlrange[a * 2 + 1]];
    console.log(`   actuator ${a} ${name.padEnd(14)} ctrlrange=[${range.map(v => v.toFixed(3)).join(', ')}] -> ${data.ctrl[a]}`);
  }
  console.log(`  keyframes: ${model.nkey}`);
  vfs.delete();
}

process.exitCode = failures ? 1 : 0;
