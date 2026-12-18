(function () {
  "use strict";
  const { Game, WIDTH, HEIGHT } = window.HciGalaga;
  const game = new Game();
  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const elements = Object.fromEntries(["score", "high", "stage", "fighterIcons", "ammoCount", "ammoBar", "shieldCount", "shieldBar", "status", "sound", "overlay", "overlayText", "start", "pause"].map(id => [id, document.getElementById(id)]));
  let high = 0;
  let soundEnabled = false;
  let storageAvailable = true;
  let audio;
  let lastTime = 0;
  let previousState = game.state;
  const stars = Array.from({ length: 75 }, (_, i) => ({
    x: (i * 193 + 37) % WIDTH, y: (i * 137 + 19) % HEIGHT,
    size: i % 9 === 0 ? 2 : 1, speed: 8 + i % 3 * 10,
    color: ["#ffffff", "#68e4ff", "#ffb84d", "#df5ea8"][i % 4]
  }));
  const shootingStars = [
    { start: 1.0, duration: 2.0, x: 55, y: 55, dx: 360, dy: 240 },
    { start: 5.0, duration: 1.8, x: 510, y: 35, dx: -300, dy: 220 },
    { start: 9.0, duration: 2.2, x: 150, y: 20, dx: 300, dy: 210 },
    { start: 13.0, duration: 1.8, x: 430, y: 115, dx: -260, dy: 190 }
  ];

  function drawMilkyWay() {
    ctx.save();
    ctx.translate(WIDTH * .5, HEIGHT * .52);
    ctx.rotate(-.68);
    ctx.translate(-WIDTH * .5, -HEIGHT * .52);
    const cloud = ctx.createLinearGradient(0, 170, WIDTH, 470);
    cloud.addColorStop(0, "rgba(105,79,154,0)");
    cloud.addColorStop(.25, "rgba(105,79,154,.12)");
    cloud.addColorStop(.48, "rgba(223,94,168,.10)");
    cloud.addColorStop(.68, "rgba(41,170,218,.13)");
    cloud.addColorStop(1, "rgba(105,79,154,0)");
    ctx.strokeStyle = cloud;
    ctx.lineCap = "round";
    ctx.lineWidth = 78;
    ctx.beginPath();
    ctx.moveTo(-70, 260);
    ctx.bezierCurveTo(130, 200, 390, 320, 640, 235);
    ctx.stroke();
    ctx.globalAlpha = .42;
    ctx.lineWidth = 14;
    ctx.strokeStyle = "rgba(205,218,255,.18)";
    ctx.beginPath();
    ctx.moveTo(-50, 245);
    ctx.bezierCurveTo(150, 190, 380, 305, 620, 220);
    ctx.stroke();
    ctx.restore();
  }

  function drawScorpius() {
    const driftX = Math.sin(game.time * .38) * 14 + Math.sin(game.time * .11) * 5;
    const driftY = Math.cos(game.time * .31) * 9 + Math.sin(game.time * .09) * 3;
    const points = [
      [92, 118], [108, 92], [130, 68], [158, 52],
      [186, 66], [210, 88], [228, 118], [222, 150],
      [244, 172], [268, 158], [278, 136]
    ];
    const claws = [[92, 118, 58, 102], [92, 118, 66, 140]];
    ctx.save();
    ctx.translate(driftX, driftY);
    ctx.strokeStyle = "rgba(154, 212, 240, .38)";
    ctx.fillStyle = "rgba(222, 244, 255, .82)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
    ctx.stroke();
    for (const [x1, y1, x2, y2] of claws) {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
    points.forEach(([x, y], i) => {
      ctx.beginPath();
      ctx.arc(x, y, i === 3 ? 5 : 2.5, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.fillStyle = "#ff6ca8";
    ctx.shadowColor = "#ff6ca8";
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(points[3][0], points[3][1], 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.restore();
  }

  function drawMoon() {
    const phaseAngle = (game.time % 20) / 20 * Math.PI * 2;
    const moonCover = Math.abs(Math.cos(phaseAngle));
    const shadowX = 58 * Math.sin(phaseAngle);
    const shadowY = -5 + Math.sin(game.time * Math.PI / 40) * 2;
    const shadowRadius = 58 - 8 * moonCover;
    const moonDriftX = Math.sin(game.time * .08) * 4;
    const moonDriftY = Math.cos(game.time * .07) * 3;
    ctx.save();
    ctx.globalAlpha = .42;
    ctx.translate(468 + moonDriftX, 558 + moonDriftY);
    ctx.rotate(-.18);
    ctx.shadowColor = "rgba(255, 243, 173, .7)";
    ctx.shadowBlur = 18;
    ctx.fillStyle = "#d7d4aa";
    ctx.beginPath();
    ctx.arc(0, 0, 50, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalCompositeOperation = "destination-out";
    ctx.fillStyle = "#000";
    ctx.beginPath();
    ctx.arc(shadowX, shadowY, shadowRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.globalAlpha = .16;
    ctx.fillStyle = "#fff3ad";
    ctx.beginPath();
    ctx.arc(449, 566, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(431, 546, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawShootingStars() {
    for (const meteor of shootingStars) {
      const cycle = (game.time + meteor.start) % 16;
      if (cycle > meteor.duration) continue;
      const progress = cycle / meteor.duration;
      const x = meteor.x + meteor.dx * progress;
      const y = meteor.y + meteor.dy * progress;
      const tailX = x - meteor.dx * .14;
      const tailY = y - meteor.dy * .14;
      const fade = Math.sin(Math.PI * Math.min(progress, 1));
      const gradient = ctx.createLinearGradient(tailX, tailY, x, y);
      gradient.addColorStop(0, "rgba(255,255,255,0)");
      gradient.addColorStop(.55, `rgba(104,228,255,${.55 * fade})`);
      gradient.addColorStop(1, `rgba(255,243,173,${.95 * fade})`);
      ctx.save();
      ctx.strokeStyle = gradient;
      ctx.shadowColor = "#fff3ad";
      ctx.shadowBlur = 14;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(tailX, tailY);
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.fillStyle = `rgba(255,255,220,${fade})`;
      ctx.beginPath();
      ctx.arc(x, y, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawFlyby() {
    const cycle = (game.time % 14) / 14;
    const x = -90 + cycle * 750;
    const y = 72 + Math.sin(game.time * .7) * 8;
    const fade = Math.sin(Math.PI * Math.min(1, Math.max(0, (x + 90) / 180)));

    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = .42 * fade;
    ctx.lineCap = "round";
    const trails = [
      ["#68e4ff", -5, 4],
      ["#df5ea8", 0, 7],
      ["#ff9f1c", 5, 10]
    ];
    for (const [color, offset, blur] of trails) {
      ctx.strokeStyle = color;
      ctx.shadowColor = color;
      ctx.shadowBlur = blur;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(-30, offset);
      ctx.bezierCurveTo(-130, offset - 12, -220, offset + 12, -390, offset - 4);
      ctx.stroke();
    }
    ctx.restore();

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(.9, .9);
    ctx.globalAlpha = fade;

    ctx.fillStyle = "#df5ea8";
    ctx.shadowColor = "#df5ea8";
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.moveTo(-48, -3);
    ctx.lineTo(-68 - Math.sin(game.time * 18) * 8, -1);
    ctx.lineTo(-80 - Math.sin(game.time * 15) * 5, 0);
    ctx.lineTo(-48, 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#ff9f1c";
    ctx.beginPath();
    ctx.moveTo(-48, 1);
    ctx.lineTo(-72 - Math.sin(game.time * 15) * 7, 2);
    ctx.lineTo(-92 - Math.sin(game.time * 12) * 8, 4);
    ctx.lineTo(-48, 7);
    ctx.closePath();
    ctx.fill();

    const metal = ctx.createLinearGradient(-45, -12, 50, 12);
    metal.addColorStop(0, "#394a66");
    metal.addColorStop(.35, "#d7edfa");
    metal.addColorStop(.68, "#718da7");
    metal.addColorStop(1, "#ffffff");
    ctx.fillStyle = metal;
    ctx.shadowColor = "#68e4ff";
    ctx.shadowBlur = 9;
    ctx.strokeStyle = "rgba(104,228,255,.9)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(48, 0);
    ctx.lineTo(18, -7);
    ctx.lineTo(-16, -6);
    ctx.lineTo(-42, 0);
    ctx.lineTo(-16, 7);
    ctx.lineTo(18, 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#694f9a";
    ctx.beginPath();
    ctx.moveTo(8, -7);
    ctx.lineTo(-10, -24);
    ctx.lineTo(-18, -7);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-6, 7);
    ctx.lineTo(-20, 22);
    ctx.lineTo(-29, 7);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#29aada";
    ctx.shadowColor = "#29aada";
    ctx.shadowBlur = 8;
    ctx.fillRect(-4, -4, 18, 3);
    ctx.fillStyle = "#df5ea8";
    ctx.fillRect(-4, 3, 18, 2);

    ctx.fillStyle = "#101432";
    ctx.beginPath();
    ctx.ellipse(25, -1, 7, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function readSettings() {
    try {
      high = Math.max(0, Number(localStorage.getItem("hciGalagaHigh")) || 0);
      soundEnabled = localStorage.getItem("hciGalagaSound") === "on";
    } catch (error) {
      storageAvailable = false;
      console.warn("Instellingen kunnen niet worden gelezen:", error);
    }
  }
  function save(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch (error) {
      storageAvailable = false;
      console.warn("Instellingen kunnen niet worden opgeslagen:", error);
    }
  }
  function sound(kind) {
    if (!soundEnabled) return;
    try {
      audio ||= new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === "suspended") audio.resume().catch(error => console.warn("Geluid kon niet starten:", error));
      const frequencies = { shoot: 520, explosion: 110, hit: 90, capture: 240, rescue: 660, stage: 400, gameover: 150, armor: 300, bonus: 700 };
      if (!frequencies[kind]) return;
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      oscillator.type = kind === "explosion" || kind === "hit" ? "sawtooth" : "square";
      oscillator.frequency.setValueAtTime(frequencies[kind], audio.currentTime);
      oscillator.frequency.exponentialRampToValueAtTime(Math.max(50, frequencies[kind] * (kind === "rescue" ? 1.5 : 0.55)), audio.currentTime + 0.12);
      gain.gain.setValueAtTime(0.035, audio.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.14);
      oscillator.connect(gain).connect(audio.destination);
      oscillator.start();
      oscillator.stop(audio.currentTime + 0.15);
    } catch (error) {
      soundEnabled = false;
      save("hciGalagaSound", "off");
      console.warn("Geluid is niet beschikbaar:", error);
      elements.status.textContent = "Geluid is niet beschikbaar";
      updateSound();
    }
  }
  function updateSound() {
    elements.sound.textContent = `Geluid: ${soundEnabled ? "aan" : "uit"}`;
    elements.sound.setAttribute("aria-pressed", String(soundEnabled));
  }
  function updateHud() {
    if (game.score > high) {
      high = game.score;
      save("hciGalagaHigh", String(high));
    }
    elements.score.textContent = game.score.toLocaleString("nl-NL");
    elements.high.textContent = high.toLocaleString("nl-NL");
    elements.stage.textContent = game.stage;
    elements.fighterIcons.replaceChildren();
    for (let i = 0; i < game.maxLives; i++) {
      const icon = document.createElement("span");
      icon.className = `fighter-icon${i >= game.lives ? " empty" : ""}`;
      icon.setAttribute("aria-hidden", "true");
      elements.fighterIcons.append(icon);
    }
    elements.ammoCount.textContent = `${Math.max(0, Math.ceil(game.ammo))} / ${game.maxAmmo}`;
    elements.ammoBar.style.width = `${Math.max(0, game.ammo / game.maxAmmo * 100)}%`;
    elements.shieldCount.textContent = `${Math.max(0, Math.ceil(game.shield))}%`;
    elements.shieldBar.style.width = `${Math.max(0, game.shield)}%`;
    elements.status.textContent = !storageAvailable ? "Opslaan in deze browser niet beschikbaar" :
      game.state === "paused" ? "Gepauzeerd" :
      game.state === "gameover" ? "Game over" :
      game.player.dual ? "Dual fighter actief!" :
      game.enemies.some(enemy => enemy.carrying) ? "Fighter gevangen!" :
      game.challenge && game.state !== "ready" ? "Uitdagingsronde!" : "Klaar voor vertrek";
    elements.pause.disabled = !["playing", "paused"].includes(game.state);
    elements.pause.textContent = game.state === "paused" ? "Verder" : "Pauze";
  }
  function start() {
    game.start();
    elements.overlay.hidden = true;
    lastTime = 0;
    updateHud();
    canvas.focus();
  }
  function showGameOver() {
    elements.overlay.querySelector("h1").innerHTML = 'GAME <span>OVER</span>';
    elements.overlayText.textContent = `Je score: ${game.score.toLocaleString("nl-NL")}. Klaar voor een nieuwe missie?`;
    elements.start.textContent = "Opnieuw spelen";
    elements.overlay.hidden = false;
  }
  function togglePause() {
    game.togglePause();
    lastTime = 0;
    updateHud();
  }

  function ship(x, y, scale = 1, color = "#e8faff") {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.scale(1.18, 1.18);
    ctx.shadowColor = "#68e4ff";
    ctx.shadowBlur = 12;

    const hull = ctx.createLinearGradient(0, -18, 0, 13);
    hull.addColorStop(0, "#ffffff");
    hull.addColorStop(.18, "#b9dcf2");
    hull.addColorStop(.48, "#65758e");
    hull.addColorStop(.72, color);
    hull.addColorStop(1, "#29364f");
    ctx.fillStyle = hull;
    ctx.beginPath();
    ctx.moveTo(0, -21);
    ctx.lineTo(8, -10);
    ctx.lineTo(18, -2);
    ctx.lineTo(23, 11);
    ctx.lineTo(13, 15);
    ctx.lineTo(6, 9);
    ctx.lineTo(0, 15);
    ctx.lineTo(-6, 9);
    ctx.lineTo(-13, 15);
    ctx.lineTo(-23, 11);
    ctx.lineTo(-18, -2);
    ctx.lineTo(-8, -10);
    ctx.closePath();
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.strokeStyle = "#68e4ff";
    ctx.shadowColor = "#68e4ff";
    ctx.shadowBlur = 7;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(-18, -1);
    ctx.lineTo(-23, 11);
    ctx.lineTo(-13, 15);
    ctx.lineTo(-6, 9);
    ctx.moveTo(18, -1);
    ctx.lineTo(23, 11);
    ctx.lineTo(13, 15);
    ctx.lineTo(6, 9);
    ctx.moveTo(0, -19);
    ctx.lineTo(0, 13);
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.fillStyle = "rgba(223, 94, 168, .72)";
    ctx.beginPath();
    ctx.moveTo(-18, 3);
    ctx.lineTo(-12, 7);
    ctx.lineTo(-8, 13);
    ctx.lineTo(-16, 11);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "rgba(255, 159, 28, .72)";
    ctx.beginPath();
    ctx.moveTo(18, 3);
    ctx.lineTo(12, 7);
    ctx.lineTo(8, 13);
    ctx.lineTo(16, 11);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#101432";
    ctx.beginPath();
    ctx.moveTo(-4, -11);
    ctx.lineTo(0, -16);
    ctx.lineTo(4, -11);
    ctx.lineTo(3, -2);
    ctx.lineTo(-3, -2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#68e4ff";
    ctx.shadowColor = "#68e4ff";
    ctx.shadowBlur = 8;
    ctx.fillRect(-2, -12, 4, 8);

    ctx.fillStyle = "#29aada";
    ctx.shadowColor = "#29aada";
    ctx.shadowBlur = 0;
    ctx.shadowBlur = 8;
    ctx.fillRect(-14, 8, 5, 3);
    ctx.fillRect(9, 8, 5, 3);
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#df5ea8";
    ctx.shadowColor = "#df5ea8";
    ctx.shadowBlur = 7;
    ctx.fillRect(-18, 10, 3, 4);
    ctx.fillStyle = "#ff9f1c";
    ctx.shadowColor = "#ff9f1c";
    ctx.fillRect(15, 10, 3, 4);
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#ff9f1c";
    ctx.fillRect(-12, 13, 4, 5);
    ctx.fillRect(8, 13, 4, 5);
    ctx.restore();
  }
  function drawPill(pill) {
    const colors = pill.kind === "life"
      ? ["#df5ea8", "#ff9f1c", "F"]
      : pill.kind === "ammo"
      ? ["#fff3ad", "#ff9f1c", "A"]
      : ["#68e4ff", "#694f9a", "S"];
    const pulse = 1 + Math.sin(game.time * 6 + pill.phase) * .08;
    ctx.save();
    ctx.translate(pill.x, pill.y);
    ctx.scale(pulse, pulse);
    ctx.shadowColor = colors[0];
    ctx.shadowBlur = 18;
    ctx.fillStyle = colors[1];
    ctx.beginPath();
    ctx.roundRect(-18, -8, 36, 16, 8);
    ctx.fill();
    ctx.fillStyle = colors[0];
    ctx.beginPath();
    ctx.roundRect(-18, -8, 18, 16, [8, 0, 0, 8]);
    ctx.fill();
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(-18, -8, 36, 16, 8);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#090b27";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "900 10px 'Arial Black', sans-serif";
    ctx.fillText(colors[2], 0, 1);
    ctx.restore();
  }

  function drawEnemy(enemy) {
    const color = enemy.kind === "boss" ? "#ffb84d" : enemy.kind === "pink" ? "#f46cb2" : "#62e9ff";
    ctx.save();
    ctx.translate(enemy.x, enemy.y);
    if (enemy.mode === "dive") ctx.rotate(Math.sin(enemy.t * 3) * .25);
    ctx.shadowColor = color;
    ctx.shadowBlur = 12;

    const shell = ctx.createLinearGradient(0, -16, 0, 14);
    shell.addColorStop(0, "#eafaff");
    shell.addColorStop(.16, color);
    shell.addColorStop(.58, enemy.kind === "boss" ? "#9a5d22" : "#34416a");
    shell.addColorStop(1, "#101432");
    ctx.fillStyle = shell;
    ctx.beginPath();
    ctx.moveTo(0, 14);
    ctx.lineTo(-7, 10);
    ctx.lineTo(-17, 14);
    ctx.lineTo(-21, 4);
    ctx.lineTo(-14, -7);
    ctx.lineTo(-9, -10);
    ctx.lineTo(-6, -16);
    ctx.lineTo(0, -12);
    ctx.lineTo(6, -16);
    ctx.lineTo(9, -10);
    ctx.lineTo(14, -7);
    ctx.lineTo(21, 4);
    ctx.lineTo(17, 14);
    ctx.lineTo(7, 10);
    ctx.closePath();
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(220, 245, 255, .72)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-14, -5);
    ctx.lineTo(-7, 7);
    ctx.lineTo(0, 11);
    ctx.lineTo(7, 7);
    ctx.lineTo(14, -5);
    ctx.moveTo(-8, -8);
    ctx.lineTo(-5, 4);
    ctx.moveTo(8, -8);
    ctx.lineTo(5, 4);
    ctx.stroke();

    ctx.fillStyle = "#090b27";
    ctx.beginPath();
    ctx.ellipse(-7, -2, 5, 3.5, -.15, 0, Math.PI * 2);
    ctx.ellipse(7, -2, 5, 3.5, .15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(-7, -3, 1.4, 0, Math.PI * 2);
    ctx.arc(7, -3, 1.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#ff9f1c";
    ctx.shadowColor = "#ff9f1c";
    ctx.shadowBlur = 7;
    ctx.fillRect(-3, 5, 6, 3);
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#29aada";
    ctx.fillRect(-12, 9, 4, 4);
    ctx.fillRect(8, 9, 4, 4);

    ctx.strokeStyle = enemy.kind === "boss" ? "#fff3ad" : color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-15, 0);
    ctx.lineTo(-20, -6);
    ctx.moveTo(15, 0);
    ctx.lineTo(20, -6);
    ctx.stroke();

    ctx.fillStyle = "rgba(255,255,255,.35)";
    ctx.beginPath();
    ctx.ellipse(-3, -10, 3, 2, -.5, 0, Math.PI * 2);
    ctx.fill();
    if (enemy.kind === "boss" && enemy.hp > 1) {
      ctx.fillStyle = "#fff3ad";
      ctx.shadowColor = "#fff3ad";
      ctx.shadowBlur = 8;
      ctx.fillRect(-7, 7, 14, 3);
    } else if (enemy.kind === "pink") {
      ctx.fillStyle = "#694f9a";
      ctx.fillRect(-5, 7, 10, 3);
    } else {
      ctx.fillStyle = "#21b5b1";
      ctx.beginPath();
      ctx.moveTo(-5, 7);
      ctx.lineTo(0, 11);
      ctx.lineTo(5, 7);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    if (enemy.carrying) ship(enemy.x, enemy.y + 27, .7, "#ffb8d5");
  }
  function render() {
    ctx.fillStyle = "#05081c";
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    drawMilkyWay();
    for (const star of stars) {
      ctx.fillStyle = star.color;
      ctx.globalAlpha = .5 + .35 * Math.sin(game.time * 2 + star.x);
      ctx.fillRect(star.x, (star.y + game.time * star.speed) % HEIGHT, star.size, star.size);
    }
    ctx.globalAlpha = 1;
    drawMoon();
    drawShootingStars();
    drawScorpius();
    if (game.state === "transition") {
      const duration = game.transitionDuration || 5.5;
      const elapsed = duration - (game.transitionTime || 0);
      const progress = Math.max(0, Math.min(1, elapsed / duration));
      ctx.save();
      ctx.fillStyle = `rgba(5, 8, 28, ${.18 + progress * .38})`;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);

      ctx.strokeStyle = "rgba(104, 228, 255, .55)";
      ctx.lineWidth = 2;
      ctx.shadowColor = "#68e4ff";
      ctx.shadowBlur = 18;
      for (let i = 0; i < 5; i++) {
        const radius = 35 + i * 38 + progress * 55;
        ctx.globalAlpha = .8 - i * .12;
        ctx.beginPath();
        ctx.arc(WIDTH / 2, 330, radius, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      const shipY = 335 - Math.sin(progress * Math.PI) * 18;
      ship(WIDTH / 2, shipY, 1.35, "#e8faff");

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#fff";
      ctx.shadowColor = "#68e4ff";
      ctx.shadowBlur = 20;
      ctx.font = "900 38px Impact, 'Arial Black', sans-serif";
      ctx.fillText(game.message || "STAGE CLEAR!", WIDTH / 2, 210);
      ctx.fillStyle = "#fff3ad";
      ctx.shadowColor = "#ff9f1c";
      ctx.font = "900 18px 'Trebuchet MS', sans-serif";
      ctx.fillText(`STAGE ${game.stage + 1}`, WIDTH / 2, 250);

      ctx.shadowBlur = 8;
      ctx.fillStyle = "#62e9ff";
      for (let i = 0; i < 16; i++) {
        const angle = i / 16 * Math.PI * 2 + progress * .25;
        const radius = 150 + Math.sin(i * 2.1) * 18;
        const x = WIDTH / 2 + Math.cos(angle) * radius;
        const y = 330 + Math.sin(angle) * 105;
        ctx.beginPath();
        ctx.arc(x, y, 3 + progress * 2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    for (const enemy of game.enemies) {
      if (enemy.mode === "enter" && enemy.t < enemy.delay) continue;
      if (enemy.mode === "beam") {
        ctx.fillStyle = `rgba(98, 233, 255, ${.12 + .07 * Math.sin(game.time * 16)})`;
        ctx.beginPath();
        ctx.moveTo(enemy.x - 7, enemy.y + 12); ctx.lineTo(enemy.x - 40, HEIGHT);
        ctx.lineTo(enemy.x + 40, HEIGHT); ctx.lineTo(enemy.x + 7, enemy.y + 12);
        ctx.closePath(); ctx.fill();
      }
      drawEnemy(enemy);
    }
    for (const pill of game.pills) drawPill(pill);
    const shotColors = ["#fff3ad", "#68e4ff", "#ff9f1c", "#df5ea8"];
    for (let i = 0; i < game.shots.length; i++) {
      const shot = game.shots[i];
      const color = shotColors[i % shotColors.length];
      ctx.fillStyle = color;
      ctx.shadowColor = color;
      ctx.shadowBlur = 12;
      ctx.fillRect(shot.x - 2, shot.y - 10, 4, 15);
      ctx.fillStyle = "#ffffff";
      ctx.globalAlpha = .8;
      ctx.fillRect(shot.x - 1, shot.y - 8, 2, 7);
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = "#ff75ac";
    ctx.shadowColor = "#ff75ac";
    for (const shot of game.enemyShots) {
      ctx.beginPath(); ctx.arc(shot.x, shot.y, 4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.shadowBlur = 0;
    for (const effect of game.effects) {
      const duration = 1.55;
      const progress = 1 - effect.time / duration;
      ctx.save();
      ctx.translate(effect.x, effect.y);
      ctx.globalAlpha = Math.max(.18, effect.time / duration);
      ctx.shadowColor = effect.color;
      ctx.shadowBlur = 30;
      ctx.fillStyle = effect.color;
      ctx.beginPath();
      ctx.arc(0, 0, 12 + progress * 72, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = Math.max(0, effect.time / duration * .95);
      ctx.fillStyle = "#fff3ad";
      ctx.beginPath();
      ctx.arc(-8 + progress * 10, -5 - progress * 12, 12 * (1 - progress * .7), 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#ff9f1c";
      ctx.lineWidth = 7 * (1 - progress);
      ctx.beginPath();
      ctx.arc(0, 0, 14 + progress * 58, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = "#df5ea8";
      ctx.lineWidth = 5 * (1 - progress);
      ctx.beginPath();
      ctx.arc(0, 0, 20 + progress * 76, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 18; i++) {
        const angle = i * Math.PI / 6 + progress * .8;
        const distance = 18 + progress * (64 + i % 5 * 11);
        const px = Math.cos(angle) * distance;
        const py = Math.sin(angle) * distance;
        ctx.fillStyle = i % 3 === 0 ? "#fff3ad" : i % 2 === 0 ? "#ff9f1c" : "#df5ea8";
        ctx.shadowColor = ctx.fillStyle;
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.arc(px, py, Math.max(2, 7 * (1 - progress)), 0, Math.PI * 2);
        ctx.fill();
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(angle + progress * 4);
        ctx.fillStyle = i % 3 === 0 ? "#9feaff" : i % 2 === 0 ? "#fff3ad" : "#f46cb2";
        ctx.fillRect(-4, -2, 8, 4);
        ctx.restore();
      }
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    if (game.state !== "gameover" && (game.player.invincible <= 0 || Math.floor(game.player.invincible * 10) % 2 === 0)) {
      if (game.player.dual) {
        ship(game.player.x - 14, game.player.y, .88);
        ship(game.player.x + 14, game.player.y, .88);
      } else ship(game.player.x, game.player.y);
    }
    if (game.messageTime > 0 && game.state !== "ready") {
      ctx.fillStyle = "#fff3ad";
      ctx.textAlign = "center";
      ctx.font = "bold 23px 'Trebuchet MS', sans-serif";
      ctx.shadowColor = "#ff9f1c";
      ctx.shadowBlur = 12;
      ctx.fillText(game.message, WIDTH / 2, HEIGHT / 2);
      ctx.shadowBlur = 0;
    }
    if (game.state === "paused") {
      ctx.fillStyle = "rgba(5, 8, 28, .75)";
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
      ctx.fillStyle = "#fff3ad";
      ctx.textAlign = "center";
      ctx.font = "bold 32px 'Trebuchet MS', sans-serif";
      ctx.fillText("GEPAUZEERD", WIDTH / 2, HEIGHT / 2);
    }
  }
  function frame(time) {
    const dt = lastTime ? Math.min((time - lastTime) / 1000, .05) : 0;
    lastTime = time;
    game.advance(dt);
    for (const event of game.events.splice(0)) sound(event);
    if (game.state === "gameover" && previousState !== "gameover") showGameOver();
    previousState = game.state;
    updateHud();
    render();
    requestAnimationFrame(frame);
  }

  const keyMap = { ArrowLeft: "left", a: "left", ArrowRight: "right", d: "right", " ": "fire" };
  window.addEventListener("keydown", event => {
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (keyMap[key] && game.state !== "ready" && game.state !== "gameover") {
      event.preventDefault();
      game.keys[keyMap[key]] = true;
    } else if (key === "p" && !event.repeat && ["playing", "paused"].includes(game.state)) {
      event.preventDefault();
      togglePause();
    }
  });
  window.addEventListener("keyup", event => {
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (keyMap[key]) game.keys[keyMap[key]] = false;
  });
  window.addEventListener("blur", () => {
    game.keys.left = game.keys.right = game.keys.fire = false;
    if (game.state === "playing") togglePause();
  });
  document.querySelectorAll("[data-control]").forEach(button => {
    const control = button.dataset.control;
    button.addEventListener("pointerdown", event => {
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      game.keys[control] = true;
    });
    const release = () => { game.keys[control] = false; };
    button.addEventListener("pointerup", release);
    button.addEventListener("pointercancel", release);
    button.addEventListener("lostpointercapture", release);
  });
  elements.start.addEventListener("click", start);
  elements.pause.addEventListener("click", togglePause);
  elements.sound.addEventListener("click", () => {
    soundEnabled = !soundEnabled;
    save("hciGalagaSound", soundEnabled ? "on" : "off");
    updateSound();
    if (soundEnabled) sound("stage");
  });
  readSettings();
  updateSound();
  updateHud();
  requestAnimationFrame(frame);
})();
