// The live map's clock: seconds since 1970 in Bangladesh time, so `now() % 86400` is the time of day there.
// It runs with the real time; a demo can run it faster, and going back to live starts again at the real time.
const BDT = 6 * 3600;
const real = () => Date.now() / 1000 + BDT;
const state = { base: real(), wall: Date.now(), speed: 1 };

export const now = () => state.base + ((Date.now() - state.wall) / 1000) * state.speed;
export const speed = () => state.speed;
export const dateNow = () => new Date((now() - BDT) * 1000);

export function runAt(nextSpeed) {
  state.base = nextSpeed === 1 ? real() : now();
  state.wall = Date.now();
  state.speed = nextSpeed;
}

const two = (v) => String(v).padStart(2, '0');
export const hhmm = (s) => `${two(Math.floor(s / 3600) % 24)}:${two(Math.floor(s / 60) % 60)}`;
export const hhmmss = (s) => `${hhmm(s)}:${two(Math.floor(s) % 60)}`;
