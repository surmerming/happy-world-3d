import * as T from "three";
import { tr } from "../../locale";

// The gallery is a solid mesh. Fly along the open front of the scroll,
// keeping the camera south of the glass, then rise above the crown.
export function tideTour(playShow: () => void) {
  const stops = [
    tr("瀑布露台", "Falls terrace"),
    tr("珍珠之窗", "Pearl window"),
    tr("螺旋长廊", "Spiral gallery"),
    tr("云端全景", "Sky panorama"),
  ];
  // Position, heading and elevation at each knot. Unwrapped headings
  // keep the view moving smoothly across the summit.
  const knots = [
    [-10, 36, -73, -29, 25],
    [-5, 39, -70, -13, 21],
    [4, 43, -72, 12, 16],
    [10, 47, -75, 42, 1],
    [6, 50, -70, 19, -9],
    [-4, 52, -70, -19, -14],
    [-14, 55, -74, -49, -17],
    [-21, 63, -74, -75, -21],
    [-17, 71, -76, -126, -29],
    [-5, 76, -78, -180, -34],
    [-2, 69, -65, -194, -43],
    [-5, 52, -57, -282, -12],
  ];
  const points = knots.map(([x, y, z]) => new T.Vector3((x+3)*1.3-3,33+(y-33)*1.3,z));
  const path = new T.CatmullRomCurve3(points, true);
  const position = new T.Vector3();
  const duration = 36;
  let time = 0;
  const tour = {
    playShow,
    paused: false,
    get place() {
      return stops[Math.round(time / (duration / stops.length)) % stops.length];
    },
    board(skip = false) {
      if (skip) {
        const step = duration / stops.length;
        time = ((Math.floor(time / step) + 1) * step) % duration;
        tour.paused = true;
      }
    },
    leave() {},
    seat(out: T.Vector3) {
      out.copy(position);
    },
    advance(dt: number) {
      if (!tour.paused) time = (time + dt) % duration;
      path.getPoint(time / duration, position);
      const u = (time / duration) * knots.length;
      const i = Math.floor(u);
      const a = knots[i],
        b = knots[(i + 1) % knots.length];
      const blend = T.MathUtils.smootherstep(u - i, 0, 1);
      return {
        azimuth: T.MathUtils.degToRad(
          T.MathUtils.lerp(
            a[3],
            b[3] + (i === knots.length - 1 ? -360 : 0),
            blend,
          ),
        ),
        pitch: T.MathUtils.degToRad(T.MathUtils.lerp(a[4], b[4], blend)),
      };
    },
  };
  return tour;
}
