import * as T from "three";
import { tr } from "../../locale";
import { treeGate } from "../garden/treehouse";
import {
  cabins,
  crossings,
  chute,
  deckZ,
  slideLength,
  slideTurn,
} from "../garden/tree-layout";
import "../../styles/tree-walk.css";

// x runs along the two bridges, z is lateral distance from their centreline.
function floor(x: number, z: number) {
  const side = Math.abs(z);
  for (const span of crossings) {
    if (x >= span.start && x <= span.end)
      return side < 0.71
        ? span.height((x - span.start) / (span.end - span.start))
        : null;
  }
  for (const { x: cx, y, scale: s } of cabins) {
    const u = Math.abs(x - cx) / s,
      w = side / s;
    if (Math.hypot(u, w) > 4.32 && !(w < 0.8 && u < 4.36)) continue;
    // Leave room for the trunk behind the central balcony.
    if (
      cx === cabins[1].x &&
      z < -3.9 &&
      Math.hypot(x - 1, deckZ + z + 3.4) < 3.85
    )
      return null;
    const edge = Math.max(u, w, (u + w) * Math.SQRT1_2);
    if (edge < 2.5) {
      if (u < 1.57 && w > (cx === cabins[1].x && z < 0 ? 1.3 : 1.55))
        return null;
      return y;
    }
    if ((u > 2.45 && w < 0.64) || edge > 3.24) return y;
    return null;
  }
  return null;
}

export function walkTree(
  camera: T.PerspectiveCamera,
  canvas: HTMLCanvasElement,
  scene: T.Scene,
  exit: () => void,
) {
  const events = new AbortController(),
    options = { signal: events.signal };
  const hud = document.createElement("div");
  hud.className = "wheel-hud tree-walk";
  hud.innerHTML = `
  <div class="wheel-status"><strong>${tr("精灵树屋", "Treehouses")}</strong><span></span></div>
  <button class="wheel-exit">${tr("结束探索", "Exit")} ×</button>
  <div class="tree-stick"><i></i></div>
  <div class="tree-tools">
    <small>${tr("摇杆或 WASD 移动 · 拖动环顾", "Joystick or WASD to move · Drag to look")}</small>
    <div><button class="tree-face">${tr("面向滑梯", "Face slide")}</button>
    <button class="tree-slide"></button></div>
  </div>`;
  document.body.append(hud);
  document.body.classList.add("on-wheel");
  const status = hud.querySelector("span")!,
    hint = hud.querySelector("small")!,
    stick = hud.querySelector<HTMLElement>(".tree-stick")!,
    knob = stick.querySelector("i")!;
  const start = hud.querySelector<HTMLButtonElement>(".tree-slide")!,
    face = hud.querySelector<HTMLButtonElement>(".tree-face")!;
  hud.querySelector(".wheel-exit")!.addEventListener("click", exit);
  const near = camera.near,
    background = scene.background;
  const night = scene.userData.lightMode === "night";
  if (!night)
    scene.background = new T.Color(
      scene.userData.lightMode === "sunset" ? 0xffddb2 : 0xbde6f8,
    );
  camera.near = 0.045;
  const lamp = new T.PointLight(0xffdfab, 6, 7, 1.5);
  scene.add(lamp);
  let x = cabins[0].x - 1.35,
    z = 0,
    y = cabins[0].y,
    yaw = 0,
    pitch = -0.1;
  let phase: "walk" | "slide" | "land" = "walk",
    elapsed = 0,
    speed = 0,
    progress = 0;
  let lookId = -1,
    moveId = -1,
    lx = 0,
    ly = 0;
  const keys = new Set<string>(),
    joy = new T.Vector2();
  const rooms = [
    tr("青叶书屋", "Leaf Library"),
    tr("红顶星图馆", "Star Lodge"),
    tr("金顶花房", "Sun Garden"),
  ];
  let approach = 0;
  const ahead = tr("面向滑梯", "Face slide"),
    back = tr("返回树屋", "Back to cabin");
  const ready = () => x > 20.6 && Math.abs(z) < 0.72;
  const align = () => {
    yaw = 0;
    pitch = -0.1;
  };
  function reset() {
    keys.clear();
    joy.set(0, 0);
    lookId = moveId = -1;
    knob.style.transform = "";
  }
  function action() {
    reset();
    if (phase === "slide" || (phase === "walk" && !ready())) {
      phase = "walk";
      x = 21.47;
      z = 0;
      y = cabins[2].y;
      align();
      return;
    }
    phase = "slide";
    elapsed = progress = speed = 0;
    align();
  }
  start.onclick = action;
  face.onclick = () => {
    if (phase === "land") {
      phase = "walk";
      x = 18;
      y = cabins[2].y;
      z = 0;
    }
    align();
  };
  window.addEventListener("blur", reset, options);
  window.addEventListener(
    "keydown",
    (e) => {
      if (e.code === "Escape") {
        exit();
        return;
      }
      if (e.code === "Space" || e.code === "KeyE") {
        e.preventDefault();
        if (!e.repeat) action();
        return;
      }
      if (
        [
          "KeyW",
          "KeyA",
          "KeyS",
          "KeyD",
          "ArrowRight",
          "ArrowLeft",
          "ArrowUp",
          "ArrowDown",
        ].includes(e.code)
      ) {
        e.preventDefault();
        keys.add(e.code);
      }
    },
    options,
  );
  window.addEventListener("keyup", (e) => keys.delete(e.code), options);
  canvas.addEventListener(
    "pointerdown",
    (e) => {
      if (lookId !== -1) return;
      canvas.setPointerCapture(e.pointerId);
      lookId = e.pointerId;
      lx = e.clientX;
      ly = e.clientY;
    },
    options,
  );
  canvas.addEventListener(
    "pointermove",
    (e) => {
      if (e.pointerId !== lookId) return;
      yaw += (e.clientX - lx) * -0.005;
      pitch = T.MathUtils.clamp(pitch + (e.clientY - ly) * 0.005, -1.28, 1.26);
      lx = e.clientX;
      ly = e.clientY;
    },
    options,
  );
  canvas.addEventListener(
    "lostpointercapture",
    (e) => {
      if (e.pointerId === lookId) lookId = -1;
    },
    options,
  );
  function steer(e: PointerEvent) {
    if (e.pointerId !== moveId) return;
    const b = stick.getBoundingClientRect();
    joy
      .set(e.clientX - b.left - b.width / 2, e.clientY - b.top - b.height / 2)
      .divideScalar(b.width * 0.32)
      .clampLength(0, 1);
    knob.style.transform = `translate(${joy.x * 32}px,${joy.y * 32}px)`;
  }
  stick.onpointerdown = (e) => {
    stick.setPointerCapture(e.pointerId);
    moveId = e.pointerId;
    steer(e);
  };
  stick.onpointermove = steer;
  stick.onlostpointercapture = () => {
    joy.set(0, 0);
    moveId = -1;
    knob.style.transform = "";
  };
  const pressed = (a: string, b: string) => Number(keys.has(a) || keys.has(b));
  const set = (el: HTMLElement, value: string) => {
    if (el.textContent !== value) el.textContent = value;
  };
  function update(dt: number) {
    const walking = phase === "walk",
      sliding = phase === "slide";
    const fov = camera.aspect < 0.8 ? 88 : 72;
    if (camera.fov !== fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    stick.hidden = !walking;
    hint.hidden = !walking;
    face.hidden = sliding;
    set(face, walking ? ahead : back);
    set(
      start,
      walking
        ? ready()
          ? tr("坐上滑梯", "Start slide")
          : tr("前往滑梯", "Go to slide")
        : sliding
          ? tr("中途退出", "Stop ride")
          : tr("再滑一次", "Slide again"),
    );
    if (walking) {
      const forward =
        pressed("KeyW", "ArrowUp") - pressed("KeyS", "ArrowDown") - joy.y;
      const right =
        pressed("KeyD", "ArrowRight") - pressed("KeyA", "ArrowLeft") + joy.x;
      const step = (dt * 3.15) / Math.max(1, Math.hypot(forward, right));
      const dx = (Math.cos(yaw) * forward - Math.sin(yaw) * right) * step;
      const dz = (Math.sin(yaw) * forward + Math.cos(yaw) * right) * step;
      if (floor(x + dx, z) !== null) x += dx;
      if (floor(x, z + dz) !== null) z += dz;
      y = floor(x, z) ?? y;
      const span = crossings.findIndex((b) => x >= b.start && x <= b.end);
      const cabin = cabins.findIndex(
        (c) => Math.hypot(x - c.x, z) < 3 * c.scale,
      );
      set(
        status,
        span >= 0
          ? span === 0
            ? tr("青叶吊桥", "Leaf Bridge")
            : tr("金叶吊桥", "Gold Bridge")
          : cabin >= 0
            ? rooms[cabin]
            : ready()
              ? tr("滑梯入口", "Slide entrance")
              : tr("观景露台", "Deck"),
      );
      camera.position.set(x, y + 1.56, deckZ + z);
      approach = T.MathUtils.damp(
        approach,
        T.MathUtils.smoothstep(x, 20.2, 21.6) *
          T.MathUtils.smoothstep(Math.cos(yaw), 0.6, 1),
        10,
        dt,
      );
      camera.rotation.set(
        pitch - 0.55 * approach,
        -Math.PI / 2 - yaw - 0.6 * approach,
        0,
        "YXZ",
      );
    } else {
      elapsed += dt;
      // Accelerate along the helix, braking into the runout.
      speed = Math.min(
        9.5,
        speed + dt * 3.6,
        Math.sqrt(2 * 9 * slideLength * (1 - progress)),
      );
      progress = Math.min(1, progress + (dt * speed) / slideLength);
      if (progress >= 1) phase = "land";
      const t = progress;
      const p = chute(t);
      const angle = t * slideTurn;
      const settle = T.MathUtils.smoothstep(elapsed, 0, 0.62);
      const stop = T.MathUtils.smoothstep(t, 0.87, 1);
      camera.position.copy(p);
      camera.position.y += 0.87;
      camera.rotation.set(
        -0.39 + stop * 0.27 + pitch * 0.55,
        -Math.PI - angle - yaw * 0.65,
        (-0.1 * speed) / 9.5,
        "YXZ",
      );
      if (settle < 1) {
        camera.position.lerp(
          new T.Vector3(21.47, cabins[2].y + 1.56, deckZ),
          1 - settle,
        );
        camera.rotation.y += (1 - settle) * (Math.PI / 2 - 0.6 * approach);
        camera.rotation.x -= 0.2 * (1 - settle) * approach;
      }
      set(
        status,
        t < 1 ? tr("螺旋滑梯", "Spiral slide") : tr("池畔终点", "Pond landing"),
      );
    }
    camera.position.add(treeGate);
    lamp.position.copy(camera.position);
    lamp.position.y += 0.58;
  }
  update(0);
  return {
    update,
    dispose() {
      events.abort();
      hud.remove();
      document.body.classList.remove("on-wheel");
      scene.remove(lamp);
      lamp.dispose();
      scene.background = background;
      camera.near = near;
      camera.updateProjectionMatrix();
    },
  };
}
