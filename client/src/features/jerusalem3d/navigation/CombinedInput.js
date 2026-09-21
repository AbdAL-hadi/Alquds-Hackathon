export class CombinedInput {
  constructor(desktopInput, touchInput, touchMode = false) {
    this.desktopInput = desktopInput;
    this.touchInput = touchInput;
    this.touchMode = touchMode;
  }

  get requiresPointerLock() {
    return !this.touchMode;
  }

  setEnabled(enabled) {
    this.touchInput.setEnabled(enabled && this.touchMode);
  }

  setTouchMode(touchMode) {
    this.touchMode = touchMode;
    this.touchInput.setEnabled(false);
  }

  getAxes() {
    const desktop = this.desktopInput.getAxes();
    if (!this.touchMode) return desktop;
    const touch = this.touchInput.getAxes();
    const right = desktop.right + touch.right;
    const forward = desktop.forward + touch.forward;
    const length = Math.hypot(right, forward);
    if (length > 1) return { right: right / length, forward: forward / length };
    return { right, forward };
  }

  consumeLookDelta() {
    return this.touchMode ? this.touchInput.consumeLookDelta() : { x: 0, y: 0 };
  }

  consumeStopRequest() {
    return this.touchMode && this.touchInput.consumeStopRequest();
  }

  handleViewportChange() {
    this.touchInput.handleViewportChange();
  }

  reset() {
    this.desktopInput.reset();
    this.touchInput.reset();
  }
}
