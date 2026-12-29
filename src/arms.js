// The two arm candidates, kept side by side so the page can swap geometry
// without touching code. Limits and joint names come straight from the
// menagerie MJCF; `reBot` records the joint this one replaces in the upstream
// Seeed reBot apps (see FORK.md).
export const ARMS = {
  so100: {
    id: 'so100',
    label: 'SO-ARM100',
    sublabel: 'the AM-ARM200 geometry',
    note: 'menagerie: trs_so_arm100 · Apache-2.0',
    joints: [
      { name: 'Rotation', role: 'shoulder pan', reBot: 'joint1', min: -1.92, max: 1.92, home: 0, kind: 'arm' },
      { name: 'Pitch', role: 'shoulder lift', reBot: 'joint2', min: -3.32, max: 0.174, home: -1.57, kind: 'arm' },
      { name: 'Elbow', role: 'elbow flex', reBot: 'joint3', min: -0.174, max: 3.14, home: 1.57, kind: 'arm' },
      { name: 'Wrist_Pitch', role: 'wrist flex', reBot: 'joint4', min: -1.66, max: 1.66, home: 1.57, kind: 'arm' },
      { name: 'Wrist_Roll', role: 'wrist roll', reBot: 'joint5', min: -2.79, max: 2.79, home: -1.57, kind: 'arm' },
      { name: 'Jaw', role: 'gripper jaw', reBot: 'joint6 (DM) / joint7 (RS)', min: -0.174, max: 1.75, home: 0, kind: 'gripper' }
    ],
    // keyframe "home" in so_arm100.xml
    home: { Rotation: 0, Pitch: -1.57, Elbow: 1.57, Wrist_Pitch: 1.57, Wrist_Roll: -1.57, Jaw: 0 }
  },
  so101: {
    id: 'so101',
    label: 'SO-ARM101',
    sublabel: 'the successor kit',
    note: 'menagerie: robotstudio_so101 · Apache-2.0',
    joints: [
      { name: 'shoulder_pan', role: 'shoulder pan', reBot: 'joint1', min: -1.91986, max: 1.91986, home: 0, kind: 'arm' },
      { name: 'shoulder_lift', role: 'shoulder lift', reBot: 'joint2', min: -1.74533, max: 1.74533, home: 0, kind: 'arm' },
      { name: 'elbow_flex', role: 'elbow flex', reBot: 'joint3', min: -1.69, max: 1.69, home: 0, kind: 'arm' },
      { name: 'wrist_flex', role: 'wrist flex', reBot: 'joint4', min: -1.65806, max: 1.65806, home: 0, kind: 'arm' },
      { name: 'wrist_roll', role: 'wrist roll', reBot: 'joint5', min: -2.74385, max: 2.84121, home: 0, kind: 'arm' },
      { name: 'gripper', role: 'gripper jaw', reBot: 'joint6 (DM) / joint7 (RS)', min: -0.17453, max: 1.74533, home: 0, kind: 'gripper' }
    ],
    // no keyframe in so101.xml; zero is the neutral, arm-forward rest pose
    home: { shoulder_pan: 0, shoulder_lift: 0, elbow_flex: 0, wrist_flex: 0, wrist_roll: 0, gripper: 0 }
  }
};

export const ARM_IDS = Object.keys(ARMS);
export const DEFAULT_ARM = 'so100';
