import { MathUtils } from "three";

// Angles and angular velocity stay continuous across the 0/360 boundary.
export function turntable(
  render: (yaw: number, pitch: number) => void,
  onPlay: (enabled: boolean) => void,
) {
  let yaw = 0,
    pitch = 0,
    vx = 0,
    vy = 0,
    previous = 0,
    frame = 0,
    playing = false;
  let pitchMin = -1.15,
    pitchMax = 1.15,
    yawMin = -Infinity,
    yawMax = Infinity,
    direction = 1,
    speed = 0.48;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  function halt() {
    cancelAnimationFrame(frame);
    frame = 0;
    vx = vy = 0;
    if (playing) {
      playing = false;
      onPlay(false);
    }
  }
  function move(dx: number, dy: number) {
    const next = yaw + dx;
    if (next > yawMax || next < yawMin) {
      if (playing) direction = -direction;
      yaw = MathUtils.clamp(next, yawMin, yawMax);
    } else yaw = next;
    if (!Number.isFinite(yawMin)) yaw %= 2 * Math.PI;
    pitch = MathUtils.clamp(pitch + dy, pitchMin, pitchMax);
    render(yaw, pitch);
  }
  function tick(now: number) {
    const dt = MathUtils.clamp((now - previous) / 1000, 0, 0.05);
    previous = now;
    if (playing) move(dt * speed * direction, 0);
    else {
      const decay = Math.exp(-dt * 10);
      move((vx * (1 - decay)) / 10, (vy * (1 - decay)) / 10);
      vx *= decay;
      vy *= decay;
    }
    frame =
      playing || Math.hypot(vx, vy) > 0.015 ? requestAnimationFrame(tick) : 0;
  }
  function toggle() {
    if (playing) {
      halt();
      return;
    }
    halt();
    playing = true;
    onPlay(true);
    previous = performance.now();
    frame = requestAnimationFrame(tick);
  }
  function begin() {
    halt();
    previous = performance.now();
  }
  function drag(dx: number, dy: number) {
    const speed = Math.PI / MathUtils.clamp(innerWidth * 0.34, 180, 440);
    const now = performance.now(),
      dt = Math.max(8, now - previous) / 1000;
    previous = now;
    const x = dx * speed,
      y = dy * speed * 0.7;
    move(x, y);
    vx = MathUtils.lerp(vx, MathUtils.clamp(x / dt, -5, 5), 0.45);
    vy = MathUtils.lerp(vy, MathUtils.clamp(y / dt, -3, 3), 0.45);
  }
  function release() {
    if (reduced.matches || performance.now() - previous > 85 || frame) return;
    previous = performance.now();
    frame = requestAnimationFrame(tick);
  }
  function reset() {
    halt();
    yaw = pitch = 0;
    direction = 1;
  }
  return {
    begin,
    drag,
    release,
    toggle,
    reset,
    halt,
    setLimits(min: number, max: number, turnSpeed: number) {
      pitchMin = min;
      pitchMax = max;
      speed = turnSpeed;
      pitch = MathUtils.clamp(pitch, pitchMin, pitchMax);
    },
    setBounds(min: number, max: number) {
      yawMin = min;
      yawMax = max;
      direction = 1;
      yaw = MathUtils.clamp(yaw, yawMin, yawMax);
    },
    dispose: halt,
    get moving() {
      return !!frame;
    },
  };
}
