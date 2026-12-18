(function () {
  "use strict";
  const { Game, WIDTH, HEIGHT } = window.HciGalaga;
  const game = new Game();
  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const elements = Object.fromEntries(["score", "high", "stage", "lives", "status", "sound", "overlay", "overlayText", "start", "pause"].map(id => [id, document.getElementById(id)]));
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
    elements.lives.textContent = game.lives;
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
    ctx.shadowColor = "#29aada";
    ctx.shadowBlur = 9;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, -18); ctx.lineTo(6, -6); ctx.lineTo(15, 2); ctx.lineTo(15, 13);
    ctx.lineTo(6, 9); ctx.lineTo(0, 13); ctx.lineTo(-6, 9); ctx.lineTo(-15, 13);
    ctx.lineTo(-15, 2); ctx.lineTo(-6, -6); ctx.closePath(); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#29aada";
    ctx.fillRect(-3, -9, 6, 11);
    ctx.fillStyle = "#ff9f1c";
    ctx.fillRect(-11, 10, 4, 5); ctx.fillRect(7, 10, 4, 5);
    ctx.restore();
  }
  function drawEnemy(enemy) {
    const color = enemy.kind === "boss" ? "#ffb84d" : enemy.kind === "pink" ? "#f46cb2" : "#62e9ff";
    ctx.save();
    ctx.translate(enemy.x, enemy.y);
    if (enemy.mode === "dive") ctx.rotate(Math.sin(enemy.t * 3) * .25);
    ctx.shadowColor = color;
    ctx.shadowBlur = 9;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, 12); ctx.lineTo(-8, 8); ctx.lineTo(-18, 12); ctx.lineTo(-14, -3);
    ctx.lineTo(-7, -8); ctx.lineTo(-5, -14); ctx.lineTo(0, -10); ctx.lineTo(5, -14);
    ctx.lineTo(7, -8); ctx.lineTo(14, -3); ctx.lineTo(18, 12); ctx.lineTo(8, 8); ctx.closePath(); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#101432";
    ctx.fillRect(-7, -4, 4, 4); ctx.fillRect(3, -4, 4, 4);
    if (enemy.kind === "boss" && enemy.hp > 1) {
      ctx.fillStyle = "#fff3ad";
      ctx.fillRect(-4, 4, 8, 4);
    }
    ctx.restore();
    if (enemy.carrying) ship(enemy.x, enemy.y + 27, .7, "#ffb8d5");
  }
  function render() {
    ctx.fillStyle = "#05081c";
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    for (const star of stars) {
      ctx.fillStyle = star.color;
      ctx.globalAlpha = .5 + .35 * Math.sin(game.time * 2 + star.x);
      ctx.fillRect(star.x, (star.y + game.time * star.speed) % HEIGHT, star.size, star.size);
    }
    ctx.globalAlpha = 1;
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
    ctx.fillStyle = "#fff3ad";
    ctx.shadowColor = "#ffb84d";
    ctx.shadowBlur = 8;
    for (const shot of game.shots) ctx.fillRect(shot.x - 2, shot.y - 8, 4, 13);
    ctx.fillStyle = "#ff75ac";
    ctx.shadowColor = "#ff75ac";
    for (const shot of game.enemyShots) {
      ctx.beginPath(); ctx.arc(shot.x, shot.y, 4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.shadowBlur = 0;
    for (const effect of game.effects) {
      ctx.strokeStyle = effect.color;
      ctx.globalAlpha = effect.time / .45;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(effect.x, effect.y, 8 + (0.45 - effect.time) * 55, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    if (game.state !== "gameover" && (game.player.invincible <= 0 || Math.floor(game.player.invincible * 10) % 2 === 0)) {
      if (game.player.dual) {
        ship(game.player.x - 12, game.player.y, .8);
        ship(game.player.x + 12, game.player.y, .8);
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
