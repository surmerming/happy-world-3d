import * as T from "three";
import { tr } from "../../locale";
import type { buildDescent } from "../garden/descent";
import type { ridgeWalk } from "./ridge-walk";
import type { buildCable } from "../garden/cable";
import type { buildBalloon } from "../garden/balloon";
import type { buildFlowerGarden } from "../garden/flowers";
import "../../styles/wheel.css";

type Wheel = ReturnType<typeof buildFlowerGarden>["ferris"];

export function rideScenic(
  ride:
    | ReturnType<typeof import("../garden/lighthouse").buildLighthouse>
    | Wheel
    | ReturnType<typeof buildDescent>
    | ReturnType<typeof import("./tide-tour").tideTour>
    | ReturnType<typeof ridgeWalk>
    | ReturnType<typeof buildCable>
    | ReturnType<typeof buildBalloon>,
  camera: T.PerspectiveCamera,
  canvas: HTMLCanvasElement,
  scene: T.Scene,
  exit: () => void,
  transfer?: (
    station: "cable_west" | "cable_east" | "zipline" | "alpine_slide",
  ) => void,
) {
  const downhill = "braking" in ride ? ride : null;
  const slide = downhill?.id === "alpine_slide";
  const trail = "advance" in ride ? ride : null;
  const spiral = trail && "playShow" in trail ? trail : null;
  const ridge = trail && "station" in trail ? trail : null;
  const cable = "eastbound" in ride;
  const swings = "swings" in ride;
  const balloon = "phase" in ride;
  const events = new AbortController();
  const options = { signal: events.signal };
  const hud = document.createElement("section");
  hud.className = "wheel-hud";
  hud.innerHTML = `
    <div class="wheel-status"><strong>${spiral ? tr("潮汐之眼", "Tide Eye") : swings ? tr("海湾飞椅", "Sky swings") : downhill ? (slide ? tr("高山滑车", "Alpine Slide") : tr("高空滑索", "Sky Zipline")) : trail ? tr("山脊漫步", "Ridge Walk") : cable ? tr("云海飞渡", "Skyway") : balloon ? tr("观光热气球", "Hot Air Balloon") : tr("湖畔摩天轮", "Ferris wheel")}</strong><span></span></div>
    <button class="wheel-exit">${spiral ? tr("结束巡游", "Exit tour") : trail ? tr("结束漫步", "Exit walk") : tr("结束乘坐", "Exit ride")} ×</button>
    ${cable ? '<button class="ridge-transfer" hidden></button>' : ""}
    ${ridge ? `<div hidden class="trail-rides"><button>${tr("高空滑索", "Zipline")}</button><button>${tr("高山滑车", "Alpine slide")}</button></div>` : ""}
    <div class="wheel-views">
      <small>${tr("拖动画面环顾四周", "Drag to look around")}</small>
      <div>
        ${balloon || swings ? `<button class="balloon-view" aria-pressed="false">${tr("全景视角", "Outside view")}</button>` : ""}
        ${spiral ? `<button class="tide-light">${tr("点亮珍珠", "Light pearl")}</button>` : ""}
        ${slide ? `<button class="slide-brake" aria-pressed="false">${tr("按住减速", "Brake")}</button>` : ""}
        <button class="wheel-top">${downhill ? tr("再来一次", "Replay") : trail ? tr("下一站", "Next stop") : cable ? tr("飞越雪峰", "Summit") : tr("高空观景", "Top view")}</button>
        <button class="wheel-pause"></button>
        <button class="wheel-center">${trail || downhill ? tr("回正视角", "Recenter") : tr("看向园区", "Face park")}</button>
      </div>
    </div>`;
  document.body.append(hud);
  document.body.classList.add("on-wheel");
  const height = hud.querySelector("span")!;
  const pause = hud.querySelector<HTMLButtonElement>(".wheel-pause")!;
  const face = hud.querySelector<HTMLButtonElement>(".wheel-center")!;
  const top = hud.querySelector<HTMLButtonElement>(".wheel-top")!;
  const disembark = hud.querySelector<HTMLButtonElement>(".ridge-transfer");
  if (disembark)
    disembark.onclick = () =>
      transfer?.(camera.position.x < 0 ? "cable_west" : "cable_east");
  if (spiral) hud.querySelector(".tide-light")!.addEventListener("click", spiral.playShow);
  const choices = hud.querySelector<HTMLElement>(".trail-rides");
  choices
    ?.querySelectorAll("button")
    .forEach(
      (button, i) =>
        (button.onclick = () => transfer?.(i ? "alpine_slide" : "zipline")),
    );
  const brake = hud.querySelector<HTMLButtonElement>(".slide-brake");
  if (brake && downhill) {
    const slow = (on: boolean) => {
      downhill.braking = on && !downhill.finished;
      brake.setAttribute("aria-pressed", String(downhill.braking));
    };
    brake.onpointerdown = (e) => {
      brake.setPointerCapture(e.pointerId);
      slow(true);
    };
    brake.onlostpointercapture = () => slow(false);
    window.addEventListener(
      "keydown",
      (e) => {
        if (e.code === "Space") {
          e.preventDefault();
          slow(true);
        }
      },
      options,
    );
    window.addEventListener(
      "keyup",
      (e) => {
        if (e.code === "Space") slow(false);
      },
      options,
    );
    window.addEventListener("blur", () => slow(false), options);
  }
  const sync = () => {
    if (downhill) {
      pause.hidden = downhill.finished;
      if (brake) {
        brake.hidden = downhill.finished;
        brake.setAttribute("aria-pressed", String(downhill.braking));
      }
      pause.textContent = downhill.paused
        ? tr("继续", "Resume")
        : tr("暂停", "Pause");
      pause.setAttribute("aria-pressed", String(downhill.paused));
      return;
    }
    if (trail) {
      pause.textContent = trail.paused
        ? spiral ? tr("继续巡游", "Resume") : tr("继续漫步", "Walk")
        : tr("暂停", "Pause");
      pause.setAttribute("aria-pressed", String(trail.paused));
      face.textContent = ridge?.station
        ? tr("乘坐缆车", "Ride cable car")
        : tr("回正视角", "Recenter");
      return;
    }
    if (balloon && ride.landed) {
      pause.textContent = tr("再飞一圈", "Fly again");
      pause.setAttribute("aria-pressed", "false");
      return;
    }
    pause.textContent = ride.paused
      ? tr(cable ? "继续行驶" : balloon ? "继续飞行" : "继续转动", "Resume")
      : tr(
          cable ? "暂停" : balloon ? "悬停" : "暂停转动",
          balloon ? "Hover" : "Pause",
        );
    pause.setAttribute("aria-pressed", String(ride.paused));
  };
  const oldBackground = scene.background,
    near = camera.near,
    fov = camera.fov;
  const sky = document.createElement("canvas");
  sky.width = 4;
  sky.height = 256;
  const ctx = sky.getContext("2d")!;
  const gradient = ctx.createLinearGradient(0, 0, 0, 256);
  const dusk = scene.userData.lightMode === "sunset";
  const night = scene.userData.lightMode === "night";
  gradient.addColorStop(0, night ? "#081232" : dusk ? "#b2a1da" : "#7ac8f2");
  gradient.addColorStop(0.48, night ? "#354b7c" : dusk ? "#ffdbab" : "#fff8e8");
  gradient.addColorStop(1, night ? "#142038" : dusk ? "#ffc09e" : "#f6efdb");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 4, 256);
  if (night) {
    sky.width = 1024;
    sky.height = 768;
    ctx.scale(1, 3);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, sky.width, sky.height);
    for (let i = 0; i < 190; i++) {
      ctx.fillStyle = i % 3 ? "#fffa" : "#fff6";
      ctx.fillRect(
        (i * 293.32) % 1024,
        50 + 48 * Math.cos(i * 12.31),
        1.6,
        0.46,
      );
    }
  }
  const background = new T.CanvasTexture(sky);
  background.colorSpace = T.SRGBColorSpace;
  scene.background = background;
  camera.near = 0.055;
  ride.board();
  sync();
  let yaw = 0,
    pitch = 0;
  let outside = false;
  const focus = new T.Vector3();
  const view = hud.querySelector<HTMLButtonElement>(".balloon-view");
  const hint = hud.querySelector("small")!;
  let panorama = false;
  const setPanorama = (on: boolean) => {
    if (!balloon || panorama === on) return;
    panorama = on;
    face.textContent = on
      ? tr("普通视角", "Normal view")
      : tr("看向园区", "Face park");
    face.setAttribute("aria-pressed", String(on));
  };
  const center = () => {
    yaw = pitch = 0;
  };
  if (view)
    view.onclick = () => {
      outside = !outside;
      view.textContent = outside
        ? swings ? tr("飞椅视角", "Seat view") : tr("吊篮视角", "Basket view")
        : tr("全景视角", "Outside view");
      view.setAttribute("aria-pressed", String(outside));
      hint.textContent = outside
        ? swings ? tr("拖动画面，环绕灯塔观景", "Drag to orbit the tower") : tr("拖动画面，环绕热气球观景", "Drag to orbit the balloon")
        : tr("拖动画面环顾四周", "Drag to look around");
      hud.classList.remove("looked");
      center();
      setPanorama(false);
    };
  const turn = (dx: number, dy: number) => {
    setPanorama(false);
    yaw += outside ? -dx : dx;
    pitch = outside
      ? T.MathUtils.clamp(pitch + dy, -0.42, 0.88)
      : T.MathUtils.clamp(pitch + dy, -1.02, 1.25);
    hud.classList.add("looked");
  };
  let drag: { id: number; x: number; y: number } | undefined;
  canvas.addEventListener(
    "pointerdown",
    (e) => {
      if (drag) return;
      canvas.setPointerCapture(e.pointerId);
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
    },
    options,
  );
  canvas.addEventListener(
    "pointermove",
    (e) => {
      if (drag?.id !== e.pointerId) return;
      const sensitivity = 2 / Math.min(canvas.clientWidth, canvas.clientHeight);
      turn(
        (e.clientX - drag.x) * sensitivity,
        (e.clientY - drag.y) * sensitivity,
      );
      drag.x = e.clientX;
      drag.y = e.clientY;
    },
    options,
  );
  canvas.addEventListener(
    "lostpointercapture",
    (e) => {
      if (drag?.id === e.pointerId) drag = undefined;
    },
    options,
  );
  window.addEventListener(
    "keydown",
    (e) => {
      if (e.key === "Escape") exit();
      if (e.key.startsWith("Arrow")) {
        e.preventDefault();
        turn(
          e.key === "ArrowLeft" ? 0.08 : e.key === "ArrowRight" ? -0.08 : 0,
          e.key === "ArrowUp" ? 0.06 : e.key === "ArrowDown" ? -0.06 : 0,
        );
      }
    },
    options,
  );
  hud.querySelector(".wheel-exit")!.addEventListener("click", exit);
  face.onclick = () => {
    if (ridge?.station) {
      transfer?.(ridge.station);
      return;
    }
    center();
    setPanorama(!panorama);
    hud.classList.add("looked");
  };
  top.addEventListener("click", () => {
    setPanorama(false);
    ride.board(true);
    center();
    sync();
  });
  pause.onclick = () => {
    if (balloon && ride.landed) {
      ride.board();
      setPanorama(false);
      center();
    } else ride.paused = !ride.paused;
    sync();
  };
  let finished = false;
  let landed = false;
  const phases = {
    ascending: tr("升空", "Rising"),
    touring: tr("环游中", "Touring"),
    descending: tr("降落", "Landing"),
    landed: tr("已着陆", "Landed"),
  };
  pause.focus({ preventScroll: true });
  return {
    update(dt: number) {
      if (downhill) {
        downhill.seat(camera.position);
        const pose = downhill.view();
        camera.rotation.set(
          T.MathUtils.clamp(pose.pitch + pitch, -1.5, 1.5),
          pose.yaw + yaw,
          pose.roll,
          "YXZ",
        );
        const angle = camera.aspect > 1 ? 78 : 94;
        if (camera.fov !== angle) {
          camera.fov = angle;
          camera.updateProjectionMatrix();
        }
        if (finished !== downhill.finished) {
          finished = downhill.finished;
          sync();
        }
        const text = finished
          ? tr("已到站", "Arrived")
          : Math.floor(downhill.progress * 100) + "%";
        if (height.textContent !== text) height.textContent = text;
        return;
      }
      if (trail) {
        const wasPaused = trail.paused,
          station = ridge?.station;
        const pose = trail.advance(dt);
        if (choices) choices.hidden = !ridge?.nearGarden;
        if (station !== ridge?.station || wasPaused !== trail.paused) sync();
        trail.seat(camera.position);
        camera.rotation.set(
          T.MathUtils.clamp(pose.pitch + pitch, -1.5, 1.5),
          pose.azimuth + yaw,
          0,
          "YXZ",
        );
        const fov = camera.aspect > 1 ? 72 : 88;
        if (camera.fov !== fov) {
          camera.fov = fov;
          camera.updateProjectionMatrix();
        }
        if (height.textContent !== trail.place)
          height.textContent = trail.place;
        return;
      }
      ride.seat(camera.position);
      const { x, y, z } = camera.position;
      if (disembark) {
        disembark.hidden = Math.abs(x) < 82;
        const label =
          x < 0
            ? tr("松林站 · 下车漫步", "Pine · Walk the ridge")
            : tr("樱花站 · 下车漫步", "Sakura · Walk the ridge");
        if (disembark.textContent !== label) disembark.textContent = label;
      }
      const wide = camera.aspect > 1;
      let angle: number;
      if (swings && outside) {
        angle = wide ? 53 : 69;
        const distance = Math.max(54, 36 / camera.aspect);
        camera.position.setFromSphericalCoords(distance, Math.PI / 2 - Math.max(.04, .29 + pitch), .4 + yaw)
          .add(ride.center(focus));
        camera.lookAt(focus);
      } else if (balloon && outside) {
        // Frame the entire envelope and basket, leaving space below for the park.
        ride.center(focus);
        angle = (wide ? 50 : 64) + (panorama ? 14 : 0);
        const distance = Math.max(wide ? 55 : 47, 22 / camera.aspect);
        const azimuth =
          Math.atan2(focus.x, focus.z) + yaw + (wide ? 0.4 : 0.12);
        const elevation = Math.max(
          0.28 + pitch,
          Math.asin(Math.max(-1, (9 - focus.y) / distance)),
        );
        camera.position
          .setFromSphericalCoords(distance, Math.PI / 2 - elevation, azimuth)
          .add(focus);
        camera.lookAt(focus);
        if (wide) camera.rotateY(-0.19);
      } else {
        // Ease the default gaze up toward the spiral as the line crests the ridge.
        const crest = cable
          ? 1 - T.MathUtils.smoothstep(Math.abs(x), 26, 67)
          : 0;
        camera.rotation.set(
          pitch +
            T.MathUtils.lerp(-Math.atan2(y + 5, Math.hypot(x, z)), Math.atan2(43 - y, Math.hypot(x+3,z+84)), crest),
          Math.atan2(x + 3 * crest, z + 84 * crest) + yaw,
          0,
          "YXZ",
        );
        const target = (wide ? (cable ? 74 : 63) : 82) + (panorama ? 18 : 0);
        angle =
          balloon && Math.abs(camera.fov - target) > 0.05
            ? T.MathUtils.damp(camera.fov, target, 10, dt)
            : target;
      }
      if (camera.fov !== angle) {
        camera.fov = angle;
        camera.updateProjectionMatrix();
      }
      if (balloon && landed !== ride.landed) {
        landed = ride.landed;
        sync();
      }
      const text = cable
        ? ride.eastbound
          ? tr("前往樱花站", "To Sakura")
          : tr("前往松林站", "To Pine")
        : Math.round(y) +
          tr(" 米", " m") +
          (balloon
            ? " · " + (ride.paused ? tr("悬停", "Hover") : phases[ride.phase])
            : "");
      if (height.textContent !== text) height.textContent = text;
    },
    dispose() {
      ride.leave();
      events.abort();
      hud.remove();
      document.body.classList.remove("on-wheel");
      scene.background = oldBackground;
      background.dispose();
      camera.near = near;
      camera.fov = fov;
      camera.updateProjectionMatrix();
    },
  };
}
