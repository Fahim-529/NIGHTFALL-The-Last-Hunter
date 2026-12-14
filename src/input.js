/* ============================================================================
 * NIGHTFALL: The Last Hunter — Keyboard & Mouse Input System
 * File: src/input.js
 *
 * Tracks held keys, edge-triggered single key presses, and scaled mouse
 * coordinates on the 1280x720 canvas.
 * ============================================================================ */

class InputManager {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = {};
    this.justPressed = {};

    // Mouse coordinates in 1280x720 canvas space
    this.mouseX = canvas.width * 0.65;
    this.mouseY = canvas.height * 0.5;

    // Mouse coordinates in 2200x2200 world space (updated each frame via Camera)
    this.worldMouseX = 1200;
    this.worldMouseY = 1100;

    this.mouseDown = false;
    this.mouseJustPressed = false;

    this._bindEvents();
  }

  _bindEvents() {
    window.addEventListener('keydown', (e) => {
      const code = e.code;

      // Prevent browser scrolling on Space and Arrow keys
      if (
        code === 'Space' ||
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight'
      ) {
        e.preventDefault();
      }

      if (!this.keys[code]) {
        this.justPressed[code] = true;
      }
      this.keys[code] = true;
    });

    window.addEventListener('keyup', (e) => {
      this.keys[e.code] = false;
    });

    // Clear stuck inputs when window loses focus
    window.addEventListener('blur', () => {
      this.keys = {};
      this.mouseDown = false;
    });

    this.canvas.addEventListener('mousemove', (e) => {
      this._updateMousePos(e);
    });

    this.canvas.addEventListener('mousedown', (e) => {
      this._updateMousePos(e);
      if (e.button === 0) {
        if (!this.mouseDown) {
          this.mouseJustPressed = true;
        }
        this.mouseDown = true;
      }
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) {
        this.mouseDown = false;
      }
    });

    this.canvas.addEventListener('contextmenu', (e) => {
      e.preventDefault();
    });
  }

  _updateMousePos(e) {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const scaleX = this.canvas.width / rect.width;
    const scaleY = this.canvas.height / rect.height;

    this.mouseX = Utils.clamp((e.clientX - rect.left) * scaleX, 0, this.canvas.width);
    this.mouseY = Utils.clamp((e.clientY - rect.top) * scaleY, 0, this.canvas.height);
  }

  /**
   * Returns normalized movement input vector from WASD / Arrow keys.
   */
  getMoveVector() {
    let mx = 0;
    let my = 0;
    if (this.keys['KeyW'] || this.keys['ArrowUp']) my -= 1;
    if (this.keys['KeyS'] || this.keys['ArrowDown']) my += 1;
    if (this.keys['KeyA'] || this.keys['ArrowLeft']) mx -= 1;
    if (this.keys['KeyD'] || this.keys['ArrowRight']) mx += 1;
    return Utils.normalize(mx, my);
  }

  isSneaking() {
    return !!(this.keys['ShiftLeft'] || this.keys['ShiftRight']);
  }

  isSprinting() {
    return !!this.keys['Space'];
  }

  wasPressed(code) {
    return !!this.justPressed[code];
  }

  /**
   * Updates world-space mouse position using the active camera.
   */
  updateWorldMouse(camera) {
    const worldPt = camera.screenToWorld(this.mouseX, this.mouseY);
    this.worldMouseX = worldPt.x;
    this.worldMouseY = worldPt.y;
  }

  /**
   * Clears single-frame edge triggers at the end of each update step.
   */
  endFrame() {
    this.justPressed = {};
    this.mouseJustPressed = false;
  }
}

window.InputManager = InputManager;
