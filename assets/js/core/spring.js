// Named after Flutter's SpringDescription / SpringSimulation.
export class Spring {
  constructor(value = 0, { mass = 1, stiffness = 170, damping = 26 } = {}) {
    this.value = value;
    this.target = value;
    this.velocity = 0;
    this.mass = mass;
    this.stiffness = stiffness;
    this.damping = damping;
  }

  set(v) { this.value = v; this.target = v; this.velocity = 0; }

  step(dt) {
    const h = 1 / 240;
    let left = Math.min(dt, 0.1);
    while (left > 0) {
      const s = Math.min(h, left);
      const f = -this.stiffness * (this.value - this.target) - this.damping * this.velocity;
      this.velocity += (f / this.mass) * s;
      this.value += this.velocity * s;
      left -= s;
    }
    return this.value;
  }

  get settled() { return Math.abs(this.value - this.target) < 1e-3 && Math.abs(this.velocity) < 1e-3; }
}

export class Spring2 {
  constructor(x = 0, y = 0, opts) { this.x = new Spring(x, opts); this.y = new Spring(y, opts); }
  to(x, y) { this.x.target = x; this.y.target = y; }
  set(x, y) { this.x.set(x); this.y.set(y); }
  step(dt) { this.x.step(dt); this.y.step(dt); }
  get settled() { return this.x.settled && this.y.settled; }
}
