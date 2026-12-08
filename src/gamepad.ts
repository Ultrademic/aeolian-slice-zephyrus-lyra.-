// Backbone / standard gamepad support (Gamepad API).
//
// A Backbone phone controller shows up to the browser as a normal "standard"
// gamepad. Browsers don't send events for button presses, so we ask
// navigator.getGamepads() once per animation frame and compare with last frame
// to find "just pressed" (edges).
//
// Standard mapping button numbers:
//   0 A   1 B   2 X   3 Y   4 LB   5 RB   6 LT   7 RT
//   8 Back/Select   9 Start   12 Up  13 Down  14 Left  15 Right (D-pad)
//   axes 0/1 = left stick x/y

export interface PadState {
  connected: boolean;
  id: string;
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  jump: boolean; // A
  dash: boolean; // B
  pulse: boolean; // X
  anchor: boolean; // Y
  ward: boolean; // LB
  light: boolean; // RB
  heal: boolean; // LT
  slice: boolean; // RT (wind blade)
  start: boolean;
  back: boolean;
  stickX: number; // -1..1, dead-zoned
  stickY: number;
}

export const emptyPad = (): PadState => ({
  connected: false,
  id: '',
  left: false,
  right: false,
  up: false,
  down: false,
  jump: false,
  dash: false,
  pulse: false,
  anchor: false,
  ward: false,
  light: false,
  heal: false,
  slice: false,
  start: false,
  back: false,
  stickX: 0,
  stickY: 0,
});

const STICK_DEADZONE = 0.35;

const pressed = (gp: Gamepad, i: number) => {
  const b = gp.buttons[i];
  return Boolean(b && (b.pressed || b.value > 0.5));
};

/** Reads the first connected gamepad. Prefers one with mapping "standard". */
export function readGamepad(): PadState {
  const out = emptyPad();
  if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return out;
  let pads: (Gamepad | null)[] = [];
  try {
    pads = Array.from(navigator.getGamepads() ?? []);
  } catch {
    return out;
  }
  const list = pads.filter((p): p is Gamepad => Boolean(p && p.connected));
  const gp = list.find((p) => p.mapping === 'standard') ?? list[0];
  if (!gp) return out;

  out.connected = true;
  out.id = gp.id;
  const ax = gp.axes[0] ?? 0;
  const ay = gp.axes[1] ?? 0;
  out.stickX = Math.abs(ax) > STICK_DEADZONE ? ax : 0;
  out.stickY = Math.abs(ay) > STICK_DEADZONE ? ay : 0;

  out.left = pressed(gp, 14) || out.stickX < 0;
  out.right = pressed(gp, 15) || out.stickX > 0;
  out.up = pressed(gp, 12) || out.stickY < 0;
  out.down = pressed(gp, 13) || out.stickY > 0;
  out.jump = pressed(gp, 0);
  out.dash = pressed(gp, 1);
  out.pulse = pressed(gp, 2);
  out.anchor = pressed(gp, 3);
  out.ward = pressed(gp, 4);
  out.light = pressed(gp, 5);
  out.heal = pressed(gp, 6); // LT
  out.slice = pressed(gp, 7); // RT
  out.back = pressed(gp, 8);
  out.start = pressed(gp, 9);
  return out;
}

/** True if any button or stick direction is active (used to notice "the player is using the pad"). */
export function padHasActivity(p: PadState): boolean {
  return (
    p.left || p.right || p.up || p.down || p.jump || p.dash || p.pulse ||
    p.anchor || p.ward || p.light || p.heal || p.slice || p.start || p.back
  );
}
