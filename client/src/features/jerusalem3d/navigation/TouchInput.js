const DEAD_ZONE = 0.08;

export class TouchInput {
  constructor({ viewElement, joystickElement, knobElement }) {
    this.viewElement = viewElement;
    this.joystickElement = joystickElement;
    this.knobElement = knobElement;
    this.enabled = false;
    this.joystickPointerId = null;
    this.lookPointerId = null;
    this.axes = { forward: 0, right: 0 };
    this.lookDelta = { x: 0, y: 0 };
    this.lastLook = { x: 0, y: 0 };
    this.stopRequested = false;

    this.onJoystickDown = this.onJoystickDown.bind(this);
    this.onJoystickMove = this.onJoystickMove.bind(this);
    this.onJoystickEnd = this.onJoystickEnd.bind(this);
    this.onLookDown = this.onLookDown.bind(this);
    this.onLookMove = this.onLookMove.bind(this);
    this.onLookEnd = this.onLookEnd.bind(this);

    const activeOptions = { passive: false };
    joystickElement.addEventListener('pointerdown', this.onJoystickDown, activeOptions);
    joystickElement.addEventListener('pointermove', this.onJoystickMove, activeOptions);
    joystickElement.addEventListener('pointerup', this.onJoystickEnd, activeOptions);
    joystickElement.addEventListener('pointercancel', this.onJoystickEnd, activeOptions);
    joystickElement.addEventListener('lostpointercapture', this.onJoystickEnd, activeOptions);
    viewElement.addEventListener('pointerdown', this.onLookDown, activeOptions);
    viewElement.addEventListener('pointermove', this.onLookMove, activeOptions);
    viewElement.addEventListener('pointerup', this.onLookEnd, activeOptions);
    viewElement.addEventListener('pointercancel', this.onLookEnd, activeOptions);
    viewElement.addEventListener('lostpointercapture', this.onLookEnd, activeOptions);
  }

  setEnabled(enabled) {
    this.enabled = enabled;
    if (!enabled) this.reset();
  }

  getAxes() {
    return { ...this.axes };
  }

  consumeLookDelta() {
    const result = { ...this.lookDelta };
    this.lookDelta.x = 0;
    this.lookDelta.y = 0;
    return result;
  }

  consumeStopRequest() {
    const result = this.stopRequested;
    this.stopRequested = false;
    return result;
  }

  onJoystickDown(event) {
    if (!this.enabled || this.joystickPointerId !== null || event.pointerType === 'mouse') return;
    event.preventDefault();
    event.stopPropagation();
    this.joystickPointerId = event.pointerId;
    this.joystickElement.setPointerCapture?.(event.pointerId);
    this.updateJoystick(event);
  }

  onJoystickMove(event) {
    if (!this.enabled || event.pointerId !== this.joystickPointerId) return;
    event.preventDefault();
    event.stopPropagation();
    this.updateJoystick(event);
  }

  onJoystickEnd(event) {
    if (event.pointerId !== this.joystickPointerId) return;
    event.preventDefault();
    event.stopPropagation();
    this.releaseCapture(this.joystickElement, event.pointerId);
    this.joystickPointerId = null;
    this.axes.forward = 0;
    this.axes.right = 0;
    this.stopRequested = true;
    this.knobElement.style.transform = 'translate3d(0, 0, 0)';
    this.joystickElement.classList?.remove('active');
  }

  updateJoystick(event) {
    const rect = this.joystickElement.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const maxRadius = Math.max(1, rect.width * 0.31);
    let dx = event.clientX - centerX;
    let dy = event.clientY - centerY;
    const distance = Math.hypot(dx, dy);
    if (distance > maxRadius) {
      const scale = maxRadius / distance;
      dx *= scale;
      dy *= scale;
    }

    const magnitude = Math.min(1, Math.hypot(dx, dy) / maxRadius);
    const analogMagnitude = magnitude <= DEAD_ZONE
      ? 0
      : (magnitude - DEAD_ZONE) / (1 - DEAD_ZONE);
    if (magnitude > 0) {
      this.axes.right = (dx / Math.hypot(dx, dy)) * analogMagnitude;
      this.axes.forward = (-dy / Math.hypot(dx, dy)) * analogMagnitude;
    } else {
      this.axes.right = 0;
      this.axes.forward = 0;
    }
    this.knobElement.style.transform = `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0)`;
    this.joystickElement.classList?.add('active');
  }

  onLookDown(event) {
    if (!this.enabled || this.lookPointerId !== null || event.pointerType === 'mouse') return;
    // This listener is attached only to the canvas, so UI controls never begin
    // a look gesture. The joystick owns its separate pointer and stops bubbling.
    event.preventDefault();
    this.lookPointerId = event.pointerId;
    this.lastLook.x = event.clientX;
    this.lastLook.y = event.clientY;
    this.viewElement.setPointerCapture?.(event.pointerId);
  }

  onLookMove(event) {
    if (!this.enabled || event.pointerId !== this.lookPointerId) return;
    event.preventDefault();
    const samples = event.getCoalescedEvents?.() || [event];
    for (const sample of samples) {
      this.lookDelta.x += sample.clientX - this.lastLook.x;
      this.lookDelta.y += sample.clientY - this.lastLook.y;
      this.lastLook.x = sample.clientX;
      this.lastLook.y = sample.clientY;
    }
  }

  onLookEnd(event) {
    if (event.pointerId !== this.lookPointerId) return;
    event.preventDefault();
    this.releaseCapture(this.viewElement, event.pointerId);
    this.lookPointerId = null;
  }

  handleViewportChange() {
    // Releasing active gestures avoids stale geometry after orientation changes;
    // player/capsule position is deliberately left untouched.
    this.reset();
  }

  reset() {
    if (this.joystickPointerId !== null) this.releaseCapture(this.joystickElement, this.joystickPointerId);
    if (this.lookPointerId !== null) this.releaseCapture(this.viewElement, this.lookPointerId);
    this.joystickPointerId = null;
    this.lookPointerId = null;
    this.axes.forward = 0;
    this.axes.right = 0;
    this.lookDelta.x = 0;
    this.lookDelta.y = 0;
    this.stopRequested = true;
    this.knobElement.style.transform = 'translate3d(0, 0, 0)';
    this.joystickElement.classList?.remove('active');
  }

  dispose() {
    this.reset();
    const listeners = [
      [this.joystickElement, 'pointerdown', this.onJoystickDown],
      [this.joystickElement, 'pointermove', this.onJoystickMove],
      [this.joystickElement, 'pointerup', this.onJoystickEnd],
      [this.joystickElement, 'pointercancel', this.onJoystickEnd],
      [this.joystickElement, 'lostpointercapture', this.onJoystickEnd],
      [this.viewElement, 'pointerdown', this.onLookDown],
      [this.viewElement, 'pointermove', this.onLookMove],
      [this.viewElement, 'pointerup', this.onLookEnd],
      [this.viewElement, 'pointercancel', this.onLookEnd],
      [this.viewElement, 'lostpointercapture', this.onLookEnd]
    ];
    for (const [element, type, listener] of listeners) {
      element.removeEventListener(type, listener);
    }
  }

  releaseCapture(element, pointerId) {
    try {
      if (!element.hasPointerCapture || element.hasPointerCapture(pointerId)) {
        element.releasePointerCapture?.(pointerId);
      }
    } catch {
      // Pointer capture may already be released by the browser on cancellation.
    }
  }
}
