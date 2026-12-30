import { readFile } from 'node:fs/promises';
import { readdirSync, statSync } from 'node:fs';
import loadMujoco from '@mujoco/mujoco';
const m = await loadMujoco();
const M = '/Users/stoyanov/Documents/GitHub/stoyanov-x/reBot_RS_Sim/rebotarm_mujoco_rs/models/';
const v = new m.MjVFS();
for (const f of readdirSync(M + 'meshes')) { const p = M + 'meshes/' + f; if (statSync(p).isFile()) v.addBuffer('meshes/' + f, new Uint8Array(await readFile(p))); }
for (const f of ['so_arm100.xml', 'so100_grasp_scene.xml']) v.addBuffer(f, new Uint8Array(await readFile(M + f)));
const model = m.MjModel.from_xml_path('so100_grasp_scene.xml', v);
const d = new m.MjData(model);
const bid = m.mj_name2id(model, m.mjtObj.mjOBJ_BODY.value, 'gripper_end');
for (const thresh of [0.95, 0.9, 0.8, 0.6]) {
  let zmin = 9, zmax = -9, n = 0, minx = 9, maxx = -9, miny = 9, maxy = -9;
  for (let k = 0; k < 150000; k++) {
    for (let i = 0; i < 5; i++) { const lo = model.jnt_range[i * 2], hi = model.jnt_range[i * 2 + 1]; d.qpos[i] = lo + Math.random() * (hi - lo); }
    d.qpos[5] = 0; m.mj_forward(model, d);
    const x = d.xpos[bid * 3], y = d.xpos[bid * 3 + 1], z = d.xpos[bid * 3 + 2];
    const down = -d.xmat[bid * 9 + 7];
    if (down < thresh || z > 0.12) continue;
    n++; zmin = Math.min(zmin, z); zmax = Math.max(zmax, z);
    minx = Math.min(minx, x); maxx = Math.max(maxx, x); miny = Math.min(miny, y); maxy = Math.max(maxy, y);
  }
  console.log(`down>${thresh} z<=0.12: n=${n} z ${zmin.toFixed(3)}..${zmax.toFixed(3)} x ${minx.toFixed(2)}..${maxx.toFixed(2)} y ${miny.toFixed(2)}..${maxy.toFixed(2)}`);
}
