// Spark Stacker — rendering and input, built on top of physics.js.
(function () {
  "use strict";

  const P = window.SparkPhysics;
  const canvas = document.getElementById("well");
  const ctx = canvas.getContext("2d");
  const scoreEl = document.getElementById("score");
  const bestEl = document.getElementById("best");
  const nextEl = document.getElementById("next-body");
  const overlay = document.getElementById("overlay");
  const finalScoreEl = document.getElementById("final-score");
  const restartBtn = document.getElementById("restart");

  const W = canvas.width;
  const H = canvas.height;
  const DANGER_Y = 90;

  // Only the smaller bodies drop from the top, so there's always a path up.
  const DROP_TIERS = [0, 1, 2, 3];

  let world;
  let nextTier;
  let dropX = W / 2;
  let cooldown = 0; // frames until the next drop is allowed
  let best = Number(localStorage.getItem("sparkstacker-best") || 0);
  let stars = [];

  function pickNextTier() {
    return DROP_TIERS[Math.floor(Math.random() * DROP_TIERS.length)];
  }

  function makeBackgroundStars() {
    stars = [];
    for (let i = 0; i < 60; i++) {
      stars.push({
        x: Math.random() * W,
        y: Math.random() * H,
        r: Math.random() * 1.4 + 0.3,
        tw: Math.random() * Math.PI * 2,
      });
    }
  }

  function reset() {
    world = new P.World(W, H, { dangerY: DANGER_Y });
    nextTier = pickNextTier();
    cooldown = 0;
    dropX = W / 2;
    overlay.classList.add("hidden");
    makeBackgroundStars();
  }

  function clampDropX(x, tier) {
    const r = P.bodyFor(tier).radius;
    return Math.max(r, Math.min(W - r, x));
  }

  function drop() {
    if (cooldown > 0 || world.gameOver) return;
    const x = clampDropX(dropX, nextTier);
    world.add(P.makeSpark(x, DANGER_Y - 20, nextTier));
    nextTier = pickNextTier();
    cooldown = 22;
  }

  // --- Input ---------------------------------------------------------------
  function pointerX(evt) {
    const rect = canvas.getBoundingClientRect();
    const clientX = evt.touches ? evt.touches[0].clientX : evt.clientX;
    return ((clientX - rect.left) / rect.width) * W;
  }

  canvas.addEventListener("mousemove", (e) => {
    dropX = clampDropX(pointerX(e), nextTier);
  });
  canvas.addEventListener("click", (e) => {
    dropX = clampDropX(pointerX(e), nextTier);
    drop();
  });
  canvas.addEventListener(
    "touchmove",
    (e) => {
      e.preventDefault();
      dropX = clampDropX(pointerX(e), nextTier);
    },
    { passive: false }
  );
  canvas.addEventListener(
    "touchstart",
    (e) => {
      e.preventDefault();
      dropX = clampDropX(pointerX(e), nextTier);
    },
    { passive: false }
  );
  canvas.addEventListener("touchend", (e) => {
    e.preventDefault();
    drop();
  });
  window.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft") dropX = clampDropX(dropX - 18, nextTier);
    if (e.key === "ArrowRight") dropX = clampDropX(dropX + 18, nextTier);
    if (e.key === " " || e.key === "ArrowDown") {
      e.preventDefault();
      drop();
    }
  });
  restartBtn.addEventListener("click", reset);

  // --- Rendering -----------------------------------------------------------
  function drawBody(b, t) {
    const info = P.bodyFor(b.tier);
    ctx.save();
    ctx.shadowBlur = 18;
    ctx.shadowColor = info.glow;
    const grad = ctx.createRadialGradient(
      b.x - b.radius * 0.3,
      b.y - b.radius * 0.3,
      b.radius * 0.1,
      b.x,
      b.y,
      b.radius
    );
    grad.addColorStop(0, "#ffffff");
    grad.addColorStop(0.4, info.color);
    grad.addColorStop(1, info.glow);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // A soft ring for the larger bodies.
    if (b.tier >= 4) {
      ctx.save();
      ctx.strokeStyle = "rgba(255,255,255,0.35)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(b.x, b.y, b.radius * 1.35, b.radius * 0.45, -0.4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawBackground(t) {
    ctx.fillStyle = "#0b1026";
    ctx.fillRect(0, 0, W, H);
    for (const s of stars) {
      const a = 0.4 + 0.6 * Math.abs(Math.sin(s.tw + t * 0.002));
      ctx.fillStyle = "rgba(255,255,255," + a.toFixed(2) + ")";
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawDangerLine() {
    ctx.save();
    ctx.strokeStyle = "rgba(255,120,120,0.5)";
    ctx.setLineDash([8, 8]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, DANGER_Y);
    ctx.lineTo(W, DANGER_Y);
    ctx.stroke();
    ctx.restore();
  }

  function drawPreview() {
    if (world.gameOver) return;
    const info = P.bodyFor(nextTier);
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = "rgba(255,255,255,0.35)";
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(dropX, DANGER_Y);
    ctx.lineTo(dropX, H);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = info.color;
    ctx.beginPath();
    ctx.arc(dropX, DANGER_Y - 20, info.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function endGame() {
    if (world.score > best) {
      best = world.score;
      localStorage.setItem("sparkstacker-best", String(best));
    }
    finalScoreEl.textContent = String(world.score);
    overlay.classList.remove("hidden");
  }

  let wasOver = false;
  function loop(t) {
    if (!world.gameOver) {
      if (cooldown > 0) cooldown--;
      world.step(2);
    }

    drawBackground(t);
    drawDangerLine();
    for (const b of world.sparks) drawBody(b, t);
    drawPreview();

    scoreEl.textContent = String(world.score);
    bestEl.textContent = String(Math.max(best, world.score));
    nextEl.textContent = P.bodyFor(nextTier).name;

    if (world.gameOver && !wasOver) {
      wasOver = true;
      endGame();
    }
    if (!world.gameOver) wasOver = false;

    requestAnimationFrame(loop);
  }

  reset();
  requestAnimationFrame(loop);
})();
