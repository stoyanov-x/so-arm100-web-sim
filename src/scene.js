// Load the MuJoCo WASM runtime once, then compile an arm's MJCF out of its
// manifest into an MjVFS. This is the same loading path the Seeed reBot web
// sim uses (MjModel.from_xml_path + MjVFS), minus the RS-specific scenes.
let runtimePromise = null;

export function loadRuntime() {
  if (!runtimePromise) {
    runtimePromise = import('@mujoco/mujoco').then(({ default: load }) => load());
  }
  return runtimePromise;
}

export async function loadArm(armId) {
  const [mujoco, manifestResponse] = await Promise.all([
    loadRuntime(),
    fetch(new URL(`models/${armId}/manifest.json`, document.baseURI))
  ]);
  if (!manifestResponse.ok) throw new Error(`manifest.json for ${armId}: HTTP ${manifestResponse.status}`);
  const manifest = await manifestResponse.json();

  const files = await Promise.all(
    manifest.files.map(async (file) => {
      const response = await fetch(new URL(`models/${armId}/${file}`, document.baseURI));
      if (!response.ok) throw new Error(`${file}: HTTP ${response.status}`);
      return [file, new Uint8Array(await response.arrayBuffer())];
    })
  );

  const vfs = new mujoco.MjVFS();
  for (const [file, bytes] of files) vfs.addBuffer(file, bytes);

  let model;
  try {
    model = mujoco.MjModel.from_xml_path(manifest.xml, vfs);
  } finally {
    vfs.delete();
  }
  const data = new mujoco.MjData(model);
  mujoco.mj_forward(model, data);
  return { mujoco, model, data, xml: manifest.xml };
}
