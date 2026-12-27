/* 轨道采样表（过山车 / 漂流 / 驾校共用）。
   直接每帧调 CatmullRomCurve3.getPointAt 有两个硬伤：
   1) 它的弧长参数查找表是分段线性的（默认约每 25 cm 一段），位置对弧长的导数在每段边界上打折点，
      高速前进时这些折点就变成连续的高频抖动 —— 也就是「不像滑轮在轨道上滑」的主要来源；
   2) 侧倾靠固定前瞻点估曲率，前后点跨过样条拐点时侧倾会突然跳一下，镜头跟着一起甩。
   这里把轨道预先烘成「等弧长、已平滑的位置/切向/上向量」表，再用 Hermite 插值取任意弧长处姿态，
   位置与姿态都是连续可导的，镜头沿轨道才真正丝滑。 */
import * as THREE from "three";

const UP = new THREE.Vector3(0, 1, 0);
const clamp = THREE.MathUtils.clamp;

/** 环形数组的二项平滑（去样条微抖，保留弯道形状） */
function smoothRing(arr: Float32Array, n: number, dim: number, passes: number): void {
  const tmp = new Float32Array(arr.length);
  for (let pass = 0; pass < passes; pass++) {
    for (let k = 0; k < n; k++) {
      const a = ((k - 1 + n) % n) * dim;
      const b = k * dim;
      const c = ((k + 1) % n) * dim;
      for (let d = 0; d < dim; d++) tmp[b + d] = arr[a + d] * 0.25 + arr[b + d] * 0.5 + arr[c + d] * 0.25;
    }
    arr.set(tmp);
  }
}

/** 环形高斯平滑（银行/倾角的过渡段用，半径按米给） */
function gaussianRing(arr: Float32Array, n: number, dim: number, sigma: number): void {
  const r = Math.max(1, Math.round(sigma * 3));
  const w: number[] = [];
  let sum = 0;
  for (let i = -r; i <= r; i++) {
    const v = Math.exp(-(i * i) / (2 * sigma * sigma));
    w.push(v);
    sum += v;
  }
  const tmp = new Float32Array(arr.length);
  for (let k = 0; k < n; k++) {
    for (let d = 0; d < dim; d++) {
      let acc = 0;
      for (let i = -r; i <= r; i++) acc += arr[(((k + i) % n) + n) % n * dim + d] * w[i + r];
      tmp[k * dim + d] = acc / sum;
    }
  }
  arr.set(tmp);
}

export class RidePath {
  readonly length: number;
  readonly maxY: number;
  readonly count: number;
  readonly ds: number;
  private readonly pos: Float32Array;
  private readonly tan: Float32Array;
  private readonly up: Float32Array;
  private readonly bank: Float32Array;
  private readonly kappa: Float32Array;

  private constructor(length: number, maxY: number, count: number, ds: number, pos: Float32Array, tan: Float32Array, up: Float32Array, bank: Float32Array, kappa: Float32Array) {
    this.length = length;
    this.maxY = maxY;
    this.count = count;
    this.ds = ds;
    this.pos = pos;
    this.tan = tan;
    this.up = up;
    this.bank = bank;
    this.kappa = kappa;
  }

  /** bankMax：最大侧倾（弧度）。过山车给大一点，漂流/驾校几乎不倾。 */
  static build(curve: THREE.CatmullRomCurve3, bankMax = 0.34): RidePath {
    const roughLen = Math.max(1, curve.getLength());
    const M = clamp(Math.round(roughLen * 40), 3000, 24000);
    const raw = new Float64Array(M * 3);
    const cum = new Float64Array(M + 1);
    const p = new THREE.Vector3();
    for (let i = 0; i < M; i++) {
      // 按参数均匀采样：不经过弧长查找表，纯样条求值，本身就是光滑的
      curve.getPoint(i / M, p);
      raw[i * 3] = p.x;
      raw[i * 3 + 1] = p.y;
      raw[i * 3 + 2] = p.z;
    }
    for (let i = 1; i < M; i++) {
      cum[i] = cum[i - 1] + Math.hypot(raw[i * 3] - raw[(i - 1) * 3], raw[i * 3 + 1] - raw[(i - 1) * 3 + 1], raw[i * 3 + 2] - raw[(i - 1) * 3 + 2]);
    }
    cum[M] = cum[M - 1] + Math.hypot(raw[0] - raw[(M - 1) * 3], raw[1] - raw[(M - 1) * 3 + 1], raw[2] - raw[(M - 1) * 3 + 2]);
    const total = Math.max(1, cum[M]);

    // 等弧长重采样，采样间距 4 cm
    const n = clamp(Math.round(total / 0.04), 600, 14000);
    const ds = total / n;
    const pos = new Float32Array(n * 3);
    let j = 0;
    for (let k = 0; k < n; k++) {
      const s = k * ds;
      while (j < M - 1 && cum[j + 1] < s) j++;
      while (j > 0 && cum[j] > s) j--;
      const span = Math.max(1e-6, cum[j + 1] - cum[j]);
      const w = clamp((s - cum[j]) / span, 0, 1);
      const a = (j % M) * 3;
      const b = ((j + 1) % M) * 3;
      pos[k * 3] = raw[a] + (raw[b] - raw[a]) * w;
      pos[k * 3 + 1] = raw[a + 1] + (raw[b + 1] - raw[a + 1]) * w;
      pos[k * 3 + 2] = raw[a + 2] + (raw[b + 2] - raw[a + 2]) * w;
    }
    smoothRing(pos, n, 3, 2);

    let maxY = -Infinity;
    for (let k = 0; k < n; k++) maxY = Math.max(maxY, pos[k * 3 + 1]);

    // 切向：中心差分 + 轻平滑
    const tan = new Float32Array(n * 3);
    for (let k = 0; k < n; k++) {
      const a = ((k - 1 + n) % n) * 3;
      const b = ((k + 1) % n) * 3;
      let x = pos[b] - pos[a];
      let y = pos[b + 1] - pos[a + 1];
      let z = pos[b + 2] - pos[a + 2];
      const l = Math.hypot(x, y, z) || 1;
      x /= l;
      y /= l;
      z /= l;
      tan[k * 3] = x;
      tan[k * 3 + 1] = y;
      tan[k * 3 + 2] = z;
    }
    smoothRing(tan, n, 3, 2);
    for (let k = 0; k < n; k++) {
      const o = k * 3;
      const l = Math.hypot(tan[o], tan[o + 1], tan[o + 2]) || 1;
      tan[o] /= l;
      tan[o + 1] /= l;
      tan[o + 2] /= l;
    }

    // 侧倾：水平转向率 → 倾角。看 4 个采样点之外的切向，再整表平滑，避免拐点处跳变
    const bank = new Float32Array(n);
    const kappa = new Float32Array(n);
    const look = 4;
    for (let k0 = 0; k0 < n; k0++) {
      const a = k0 * 3;
      const b = ((k0 + look) % n) * 3;
      const cross = tan[a] * tan[b + 2] - tan[a + 2] * tan[b];
      const dot = tan[a] * tan[b] + tan[a + 2] * tan[b + 2];
      const dTheta = Math.atan2(-cross, dot); // 左转为正
      const k = Math.abs(dTheta) / (look * ds);
      kappa[k0] = k;
      const vertical = Math.abs(tan[a + 1]);
      const gain = 5.5 * clamp(1 - vertical * 1.6, 0, 1);
      // 负号：车体上方向转向内侧倾（向心），倾错了会像被甩出去
      bank[k0] = clamp(-(dTheta / (look * ds)) * gain, -bankMax, bankMax);
    }
    // 侧倾按「缓和曲线」的思路过渡：半径约 0.55 m 的高斯平滑，进弯出弯是渐变的，不是一下子压过去
    gaussianRing(bank, n, 1, 0.55 / ds);
    gaussianRing(kappa, n, 1, 0.35 / ds);

    // 上向量：绕切向旋转出侧倾，再对齐正交
    const up = new Float32Array(n * 3);
    const tv = new THREE.Vector3();
    const uv = new THREE.Vector3();
    for (let k = 0; k < n; k++) {
      const o = k * 3;
      tv.set(tan[o], tan[o + 1], tan[o + 2]);
      uv.copy(UP).applyAxisAngle(tv, bank[k]);
      uv.addScaledVector(tv, -uv.dot(tv)).normalize();
      up[o] = uv.x;
      up[o + 1] = uv.y;
      up[o + 2] = uv.z;
    }
    smoothRing(up, n, 3, 1);

    return new RidePath(total, maxY, n, ds, pos, tan, up, bank, kappa);
  }

  /** 取弧长 u（0–1）处的位置；给 quat 时同时算出带侧倾的姿态（车体局部 -Z 为前进方向） */
  sample(u: number, outPos: THREE.Vector3, outQuat?: THREE.Quaternion): void {
    const n = this.count;
    const f = (((u % 1) + 1) % 1) * n;
    const i0 = Math.floor(f) % n;
    const i1 = (i0 + 1) % n;
    const t = f - Math.floor(f);
    const o0 = i0 * 3;
    const o1 = i1 * 3;
    const ds = this.ds;
    const t2 = t * t;
    const t3 = t2 * t;
    const h00 = 2 * t3 - 3 * t2 + 1;
    const h10 = t3 - 2 * t2 + t;
    const h01 = -2 * t3 + 3 * t2;
    const h11 = t3 - t2;
    const p = this.pos;
    const tg = this.tan;
    outPos.set(
      h00 * p[o0] + h10 * tg[o0] * ds + h01 * p[o1] + h11 * tg[o1] * ds,
      h00 * p[o0 + 1] + h10 * tg[o0 + 1] * ds + h01 * p[o1 + 1] + h11 * tg[o1 + 1] * ds,
      h00 * p[o0 + 2] + h10 * tg[o0 + 2] * ds + h01 * p[o1 + 2] + h11 * tg[o1 + 2] * ds,
    );
    if (!outQuat) return;

    // 切向取 Hermite 导数：C1 连续，姿态不会一顿一顿
    const d00 = 6 * t2 - 6 * t;
    const d10 = 3 * t2 - 4 * t + 1;
    const d01 = -6 * t2 + 6 * t;
    const d11 = 3 * t2 - 2 * t;
    const tx = (d00 * p[o0] + d10 * tg[o0] * ds + d01 * p[o1] + d11 * tg[o1] * ds) / ds;
    const ty = (d00 * p[o0 + 1] + d10 * tg[o0 + 1] * ds + d01 * p[o1 + 1] + d11 * tg[o1 + 1] * ds) / ds;
    const tz = (d00 * p[o0 + 2] + d10 * tg[o0 + 2] * ds + d01 * p[o1 + 2] + d11 * tg[o1 + 2] * ds) / ds;
    _fwd.set(tx, ty, tz).normalize();
    const upArr = this.up;
    _up.set(
      upArr[o0] + (upArr[o1] - upArr[o0]) * t,
      upArr[o0 + 1] + (upArr[o1 + 1] - upArr[o0 + 1]) * t,
      upArr[o0 + 2] + (upArr[o1 + 2] - upArr[o0 + 2]) * t,
    );
    _up.addScaledVector(_fwd, -_up.dot(_fwd));
    if (_up.lengthSq() < 1e-6) _up.copy(UP);
    _up.normalize();
    _right.crossVectors(_fwd, _up).normalize();
    _back.copy(_fwd).negate();
    _m.makeBasis(_right, _up, _back);
    outQuat.setFromRotationMatrix(_m);
  }

  tangentAt(u: number, out: THREE.Vector3): THREE.Vector3 {
    const n = this.count;
    const f = (((u % 1) + 1) % 1) * n;
    const i0 = Math.floor(f) % n;
    const i1 = (i0 + 1) % n;
    const t = f - Math.floor(f);
    const a = i0 * 3;
    const b = i1 * 3;
    return out.set(this.tan[a] + (this.tan[b] - this.tan[a]) * t, this.tan[a + 1] + (this.tan[b + 1] - this.tan[a + 1]) * t, this.tan[a + 2] + (this.tan[b + 2] - this.tan[a + 2]) * t).normalize();
  }

  heightAt(u: number): number {
    const n = this.count;
    const f = (((u % 1) + 1) % 1) * n;
    const i0 = Math.floor(f) % n;
    const i1 = (i0 + 1) % n;
    const t = f - Math.floor(f);
    const p = this.pos;
    return p[i0 * 3 + 1] + (p[i1 * 3 + 1] - p[i0 * 3 + 1]) * t;
  }

  /** 水平曲率（1/m），用来给速度设个「过弯不甩人」的上限 */
  kappaAt(u: number): number {
    const n = this.count;
    const f = (((u % 1) + 1) % 1) * n;
    const i0 = Math.floor(f) % n;
    const i1 = (i0 + 1) % n;
    const t = f - Math.floor(f);
    return this.kappa[i0] + (this.kappa[i1] - this.kappa[i0]) * t;
  }

  bankAt(u: number): number {
    const n = this.count;
    const f = (((u % 1) + 1) % 1) * n;
    const i0 = Math.floor(f) % n;
    const i1 = (i0 + 1) % n;
    const t = f - Math.floor(f);
    return this.bank[i0] + (this.bank[i1] - this.bank[i0]) * t;
  }
}

const _fwd = new THREE.Vector3();
const _up = new THREE.Vector3();
const _right = new THREE.Vector3();
const _back = new THREE.Vector3();
const _m = new THREE.Matrix4();
