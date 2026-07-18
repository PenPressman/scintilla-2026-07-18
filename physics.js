// Spark Stacker — core physics and merge logic.
// Written as a plain module that works both in the browser (attaches to
// window.SparkPhysics) and in Node (module.exports), so the merge rules can
// be unit tested without a browser.
(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  } else {
    root.SparkPhysics = api;
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  // Progression of celestial bodies. Index === tier.
  const BODIES = [
    { name: "spark", radius: 14, color: "#fff2a8", glow: "#fff2a8", score: 1 },
    { name: "ember", radius: 20, color: "#ffb454", glow: "#ff8c42", score: 3 },
    { name: "star", radius: 28, color: "#8fd3ff", glow: "#4aa8ff", score: 6 },
    { name: "planet", radius: 38, color: "#7de2b0", glow: "#2fbf71", score: 10 },
    { name: "sun", radius: 50, color: "#ffd166", glow: "#ff9e3d", score: 16 },
    { name: "galaxy", radius: 64, color: "#c8a2ff", glow: "#9d6bff", score: 24 },
    { name: "cosmos", radius: 82, color: "#ffffff", glow: "#b8f2ff", score: 40 },
  ];

  const MAX_TIER = BODIES.length - 1;

  function bodyFor(tier) {
    return BODIES[Math.max(0, Math.min(MAX_TIER, tier))];
  }

  // A single falling body.
  function makeSpark(x, y, tier) {
    return {
      x: x,
      y: y,
      vx: 0,
      vy: 0,
      tier: tier,
      radius: bodyFor(tier).radius,
      merged: false, // flagged when consumed by a merge this step
      asleep: false,
    };
  }

  // Returns true if two bodies overlap (their circles intersect).
  function overlaps(a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dist = Math.hypot(dx, dy);
    return dist < a.radius + b.radius;
  }

  // Given two bodies of equal, non-max tier, produce the merged body that
  // sits at their midpoint one tier higher. Returns null if they can't merge.
  function mergeResult(a, b) {
    if (a.tier !== b.tier) return null;
    if (a.tier >= MAX_TIER) return null;
    const nextTier = a.tier + 1;
    return makeSpark((a.x + b.x) / 2, (a.y + b.y) / 2, nextTier);
  }

  // The world holds all bodies and integrates them each step.
  class World {
    constructor(width, height, opts) {
      opts = opts || {};
      this.width = width;
      this.height = height;
      this.gravity = opts.gravity || 0.5;
      this.friction = opts.friction || 0.99;
      this.restitution = opts.restitution || 0.35;
      this.sparks = [];
      this.score = 0;
      this.gameOver = false;
      // The "danger line" — if a settled body pokes above this, it's game over.
      this.dangerY = opts.dangerY || 90;
      // Called with the new (higher tier) body each time a merge happens.
      this.onMerge = opts.onMerge || null;
    }

    add(spark) {
      this.sparks.push(spark);
      return spark;
    }

    // Advance the simulation by one step. `substeps` improves stability.
    step(substeps) {
      substeps = substeps || 1;
      for (let s = 0; s < substeps; s++) {
        this._integrate();
        this._collide();
      }
      this._resolveMerges();
      this._checkGameOver();
    }

    _integrate() {
      for (const p of this.sparks) {
        p.vy += this.gravity;
        p.vx *= this.friction;
        p.x += p.vx;
        p.y += p.vy;

        // Walls.
        if (p.x - p.radius < 0) {
          p.x = p.radius;
          p.vx = -p.vx * this.restitution;
        }
        if (p.x + p.radius > this.width) {
          p.x = this.width - p.radius;
          p.vx = -p.vx * this.restitution;
        }
        // Floor.
        if (p.y + p.radius > this.height) {
          p.y = this.height - p.radius;
          p.vy = -p.vy * this.restitution;
          p.vx *= 0.9;
        }
        // Ceiling.
        if (p.y - p.radius < 0) {
          p.y = p.radius;
          p.vy = -p.vy * this.restitution;
        }
      }
    }

    _collide() {
      const n = this.sparks.length;
      for (let i = 0; i < n; i++) {
        const a = this.sparks[i];
        if (a.merged) continue;
        for (let j = i + 1; j < n; j++) {
          const b = this.sparks[j];
          if (b.merged) continue;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          let dist = Math.hypot(dx, dy);
          const minDist = a.radius + b.radius;
          if (dist >= minDist) continue;

          // Mark equal tiers for merging; resolve after the pass.
          if (a.tier === b.tier && a.tier < MAX_TIER && !a.merged && !b.merged) {
            a.merged = true;
            b.merged = true;
            a._mergePartner = b;
            continue;
          }

          // Otherwise push them apart and exchange a little velocity.
          if (dist === 0) {
            dist = 0.01;
          }
          const overlap = minDist - dist;
          const nx = dx / dist;
          const ny = dy / dist;
          const shift = overlap / 2;
          a.x -= nx * shift;
          a.y -= ny * shift;
          b.x += nx * shift;
          b.y += ny * shift;

          const relVel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
          if (relVel < 0) {
            const imp = -relVel * this.restitution;
            a.vx -= nx * imp;
            a.vy -= ny * imp;
            b.vx += nx * imp;
            b.vy += ny * imp;
          }
        }
      }
    }

    _resolveMerges() {
      if (!this.sparks.some((p) => p.merged)) return;
      const survivors = [];
      for (const p of this.sparks) {
        if (p.merged && p._mergePartner) {
          const merged = mergeResult(p, p._mergePartner);
          if (merged) {
            this.score += bodyFor(merged.tier).score;
            survivors.push(merged);
            if (this.onMerge) this.onMerge(merged);
          }
        }
      }
      // Keep everything that wasn't consumed.
      for (const p of this.sparks) {
        if (!p.merged) survivors.push(p);
      }
      this.sparks = survivors;
    }

    _checkGameOver() {
      for (const p of this.sparks) {
        // A body counts against you only once it's moving slowly (settled)
        // and is still poking above the danger line.
        const slow = Math.abs(p.vy) < 1.2 && Math.abs(p.vx) < 1.2;
        if (slow && p.y - p.radius < this.dangerY) {
          this.gameOver = true;
          return;
        }
      }
    }
  }

  return {
    BODIES: BODIES,
    MAX_TIER: MAX_TIER,
    bodyFor: bodyFor,
    makeSpark: makeSpark,
    overlaps: overlaps,
    mergeResult: mergeResult,
    World: World,
  };
});
