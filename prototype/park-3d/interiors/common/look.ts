/* 拖拽环顾：记录相对于当前朝向的偏航/俯仰偏移，供各控制器读取。 */
export class LookDrag {
  yaw = 0;
  pitch = 0;
  dragging = false;
  private pointerId = -1;
  private lastX = 0;
  private lastY = 0;
  private readonly down = (ev: PointerEvent) => {
    if (ev.button !== 0 && ev.pointerType === "mouse") return;
    this.dragging = true;
    this.pointerId = ev.pointerId;
    this.lastX = ev.clientX;
    this.lastY = ev.clientY;
    this.dom.setPointerCapture?.(ev.pointerId);
  };
  private readonly move = (ev: PointerEvent) => {
    if (!this.dragging || ev.pointerId !== this.pointerId) return;
    const dx = ev.clientX - this.lastX;
    const dy = ev.clientY - this.lastY;
    this.lastX = ev.clientX;
    this.lastY = ev.clientY;
    this.yaw -= dx * 0.0034;
    this.pitch -= dy * 0.0028;
    this.clamp();
  };
  private readonly up = (ev: PointerEvent) => {
    if (ev.pointerId !== this.pointerId) return;
    this.dragging = false;
    this.pointerId = -1;
  };

  constructor(
    private readonly dom: HTMLElement,
    private readonly limit = { yaw: 2.9, pitchMin: -0.9, pitchMax: 0.75 },
  ) {
    dom.addEventListener("pointerdown", this.down);
    dom.addEventListener("pointermove", this.move);
    dom.addEventListener("pointerup", this.up);
    dom.addEventListener("pointercancel", this.up);
  }

  private clamp(): void {
    const { yaw: yl, pitchMin, pitchMax } = this.limit;
    if (yl < Math.PI) this.yaw = Math.max(-yl, Math.min(yl, this.yaw));
    this.pitch = Math.max(pitchMin, Math.min(pitchMax, this.pitch));
  }

  reset(): void {
    this.yaw = 0;
    this.pitch = 0;
  }

  dispose(): void {
    this.dom.removeEventListener("pointerdown", this.down);
    this.dom.removeEventListener("pointermove", this.move);
    this.dom.removeEventListener("pointerup", this.up);
    this.dom.removeEventListener("pointercancel", this.up);
  }
}