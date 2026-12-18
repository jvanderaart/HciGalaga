(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.HciGalaga = api;
})(typeof globalThis === "object" ? globalThis : this, function () {
  "use strict";

  const WIDTH = 570;
  const HEIGHT = 630;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const hit = (a, b, x, y) => Math.abs(a.x - b.x) < x && Math.abs(a.y - b.y) < y;

  class Game {
    constructor(random = Math.random) {
      this.random = random;
      this.reset();
    }

    reset() {
      this.score = 0;
      this.lives = 3;
      this.maxLives = 5;
      this.stage = 1;
      this.state = "ready";
      this.ammo = 100;
      this.maxAmmo = 100;
      this.shield = 100;
      this.maxShield = 100;
      this.player = { x: WIDTH / 2, y: 579, dual: false, invincible: 0 };
      this.shots = [];
      this.enemyShots = [];
      this.effects = [];
      this.pills = [];
      this.events = [];
      this.keys = { left: false, right: false, fire: false };
      this.cooldown = 0;
      this.time = 0;
      this.prepareStage();
    }

    prepareStage() {
      this.challenge = this.stage % 4 === 3;
      this.stageTime = 0;
      this.nextAttack = 3;
      this.nextBeam = 9;
      this.shots = [];
      this.enemyShots = [];
      this.pills = [];
      this.challengeHits = 0;
      this.challengeTotal = this.challenge ? 20 : 0;
      this.enemies = [];
      const count = this.challenge ? 20 : 32;
      for (let i = 0; i < count; i++) {
        const row = Math.floor(i / 8);
        const col = i % 8;
        this.enemies.push({
          x: 75 + col * 60, y: -40, homeX: 75 + col * 60, homeY: 105 + row * 42,
          kind: row === 0 && !this.challenge ? "boss" : row % 2 ? "pink" : "cyan",
          hp: row === 0 && !this.challenge ? 2 : 1,
          mode: "enter", delay: i * (this.challenge ? 0.3 : 0.055), t: 0,
          carrying: false, beamAttack: false
        });
      }
      this.message = this.challenge ? "CHALLENGING STAGE" : `STAGE ${this.stage}`;
      this.messageTime = 2.5;
      this.events.push("stage");
    }

    start() {
      this.reset();
      this.state = "playing";
    }

    togglePause() {
      if (this.state === "playing") this.state = "paused";
      else if (this.state === "paused") this.state = "playing";
      this.keys.left = this.keys.right = this.keys.fire = false;
    }

    addScore(points) {
      this.score += points;
      this.events.push("score");
    }

    effect(x, y, color) {
      this.effects.push({ x, y, color, time: 1.55 });
    }

    shoot() {
      if (this.cooldown > 0 || this.shots.length >= (this.player.dual ? 10 : 6) || this.ammo < 2) return;
      const offsets = this.player.dual ? [-14, -5, 5, 14] : [-4, 4];
      offsets.forEach(offset => this.shots.push({ x: this.player.x + offset, y: this.player.y - 20 }));
      this.ammo = Math.max(0, this.ammo - offsets.length);
      this.cooldown = 0.055;
      this.events.push("shoot");
    }

    loseFighter() {
      if (this.player.invincible > 0 || this.state !== "playing") return;
      this.effect(this.player.x, this.player.y, "#ff9f1c");
      this.events.push("hit");
      if (this.shield >= 25) {
        this.shield -= 25;
        this.player.invincible = 1.25;
        this.message = "SHIELD!";
        this.messageTime = 1;
        return;
      }
      if (this.player.dual) {
        this.player.dual = false;
        this.player.invincible = 2;
        return;
      }
      this.lives--;
      if (this.lives <= 0) {
        this.state = "gameover";
        this.events.push("gameover");
      } else {
        this.player.x = WIDTH / 2;
        this.player.invincible = 2.5;
      }
    }

    capture(enemy) {
      if (this.player.invincible > 0 || this.state !== "playing") return;
      if (this.player.dual) {
        this.loseFighter();
        return;
      }
      enemy.carrying = true;
      enemy.mode = "return";
      enemy.t = 0;
      enemy.startX = enemy.x;
      enemy.startY = enemy.y;
      this.lives--;
      this.events.push("capture");
      this.message = "FIGHTER GEVANGEN!";
      this.messageTime = 2;
      if (this.lives <= 0) {
        this.state = "gameover";
        this.events.push("gameover");
      } else {
        this.player.x = WIDTH / 2;
        this.player.invincible = 2.5;
      }
    }

    destroyEnemy(enemy) {
      const diving = enemy.mode === "dive" || enemy.mode === "beam" || enemy.mode === "return";
      this.addScore(this.challenge ? 100 : enemy.kind === "boss" ? (diving ? 400 : 150) : (diving ? 100 : 50));
      if (this.challenge) this.challengeHits++;
      if (enemy.carrying) {
        if (diving && !this.player.dual) {
          this.player.dual = true;
          this.player.invincible = 1.5;
          this.message = "DUAL FIGHTER!";
          this.messageTime = 2;
          this.events.push("rescue");
        } else {
          this.message = "FIGHTER VERLOREN";
          this.messageTime = 2;
        }
      }
      this.effect(enemy.x, enemy.y, enemy.kind === "boss" ? "#ffb64d" : "#62e9ff");
      const spawnChance = this.stage <= 3 ? .38 : this.stage <= 6 ? .24 : .12;
      if (this.random() < spawnChance) {
        const needsLife = this.lives < this.maxLives;
        const pick = this.random();
        const kind = needsLife && pick < .28 ? "life" : pick < .64 ? "ammo" : "shield";
        this.pills.push({ x: enemy.x, y: enemy.y, kind, vy: 62 + this.random() * 28, phase: this.random() * Math.PI * 2 });
      }
      enemy.dead = true;
      this.events.push("explosion");
    }

    update(dt) {
      if (this.state !== "playing") return;
      dt = clamp(dt, 0, 0.05);
      this.time += dt;
      this.stageTime += dt;
      this.messageTime = Math.max(0, this.messageTime - dt);
      this.cooldown = Math.max(0, this.cooldown - dt);
      this.player.invincible = Math.max(0, this.player.invincible - dt);
      this.ammo = Math.min(this.maxAmmo, this.ammo + 14 * dt);
      this.shield = Math.min(this.maxShield, this.shield + 3 * dt);
      const direction = Number(this.keys.right) - Number(this.keys.left);
      this.player.x = clamp(this.player.x + direction * 290 * dt, this.player.dual ? 30 : 20, WIDTH - (this.player.dual ? 30 : 20));
      if (this.keys.fire) this.shoot();

      for (const shot of this.shots) shot.y -= 520 * dt;
      for (const shot of this.enemyShots) {
        shot.x += shot.vx * dt;
        shot.y += shot.vy * dt;
      }
      this.shots = this.shots.filter(shot => shot.y > -20 && !shot.dead);
      this.enemyShots = this.enemyShots.filter(shot => shot.y < HEIGHT + 20 && shot.x > -20 && shot.x < WIDTH + 20 && !shot.dead);
      this.effects.forEach(effect => effect.time -= dt);
      this.effects = this.effects.filter(effect => effect.time > 0);

      if (!this.challenge && this.stageTime >= this.nextAttack) {
        const candidates = this.enemies.filter(enemy => enemy.mode === "formation" && !enemy.dead);
        const wantsBeam = this.stageTime >= this.nextBeam && !this.enemies.some(enemy => enemy.carrying);
        const bosses = candidates.filter(enemy => enemy.kind === "boss");
        const pool = wantsBeam && bosses.length ? bosses : candidates;
        if (pool.length) {
          const enemy = pool[Math.floor(this.random() * pool.length)];
          enemy.mode = "dive";
          enemy.t = 0;
          enemy.startX = enemy.x;
          enemy.startY = enemy.y;
          enemy.targetX = this.player.x;
          enemy.beamAttack = wantsBeam && enemy.kind === "boss";
          if (enemy.beamAttack) this.nextBeam = this.stageTime + 14;
        }
        this.nextAttack = this.stageTime + Math.max(0.65, 1.65 - this.stage * 0.05);
      }

      for (const enemy of this.enemies) {
        if (enemy.dead) continue;
        enemy.t += dt;
        if (enemy.mode === "enter") {
          if (enemy.t < enemy.delay) continue;
          const t = enemy.t - enemy.delay;
          if (this.challenge) {
            enemy.x = WIDTH / 2 + Math.sin(t * 3 + enemy.homeX * 0.02) * 175;
            enemy.y = -30 + t * 155;
            if (enemy.y > HEIGHT + 30) enemy.dead = true;
          } else {
            const progress = Math.min(1, t / 1.5);
            enemy.x = enemy.homeX + Math.sin(t * 5 + enemy.homeX) * 55 * (1 - progress);
            enemy.y = -35 + (enemy.homeY + 35) * progress;
            if (progress === 1) enemy.mode = "formation";
          }
        } else if (enemy.mode === "formation") {
          enemy.x = enemy.homeX + Math.sin(this.time * 0.8) * 23;
          enemy.y = enemy.homeY + Math.sin(this.time * 1.3 + enemy.homeX * 0.01) * 5;
        } else if (enemy.mode === "dive") {
          const duration = enemy.beamAttack ? 2.2 : 3.6;
          const p = Math.min(1, enemy.t / duration);
          enemy.x = enemy.startX + (enemy.targetX - enemy.startX) * p + Math.sin(p * Math.PI * 2) * 85;
          enemy.y = enemy.startY + p * (enemy.beamAttack ? 300 : HEIGHT + 100);
          if (p >= 1) {
            if (enemy.beamAttack) {
              enemy.mode = "beam";
              enemy.t = 0;
            } else {
              enemy.mode = "return";
              enemy.t = 0;
              enemy.startX = enemy.x;
              enemy.startY = -30;
            }
          }
          if (!enemy.fired && p > 0.45 && !enemy.beamAttack) {
            const dx = this.player.x - enemy.x;
            const dy = this.player.y - enemy.y;
            const length = Math.hypot(dx, dy) || 1;
            this.enemyShots.push({ x: enemy.x, y: enemy.y, vx: dx / length * 175, vy: dy / length * 175 });
            enemy.fired = true;
          }
        } else if (enemy.mode === "beam") {
          if (enemy.t > 0.4 && enemy.t < 2 && Math.abs(this.player.x - enemy.x) < 34 && this.player.y > enemy.y && this.player.invincible <= 0) this.capture(enemy);
          if (enemy.mode === "beam" && enemy.t > 2.2) {
            enemy.mode = "return";
            enemy.t = 0;
            enemy.startX = enemy.x;
            enemy.startY = enemy.y;
          }
        } else if (enemy.mode === "return") {
          const p = Math.min(1, enemy.t / 1.5);
          enemy.x = enemy.startX + (enemy.homeX - enemy.startX) * p;
          enemy.y = enemy.startY + (enemy.homeY - enemy.startY) * p;
          if (p === 1) {
            enemy.mode = "formation";
            enemy.fired = false;
            enemy.beamAttack = false;
          }
        }
        if (enemy.mode === "enter" && enemy.t < enemy.delay) continue;
        for (const shot of this.shots) {
          if (!shot.dead && !enemy.dead && hit(shot, enemy, 17, 16)) {
            shot.dead = true;
            enemy.hp--;
            if (enemy.hp <= 0) this.destroyEnemy(enemy);
            else this.events.push("armor");
          }
        }
        if (!this.challenge && !enemy.dead && this.player.invincible <= 0 && hit(this.player, enemy, this.player.dual ? 27 : 17, 19)) this.loseFighter();
      }
      for (const shot of this.enemyShots) {
        if (!shot.dead && this.player.invincible <= 0 && hit(shot, this.player, this.player.dual ? 25 : 14, 16)) {
          shot.dead = true;
          this.loseFighter();
        }
      }
      for (const pill of this.pills) {
        pill.y += pill.vy * dt;
        pill.x += Math.sin(this.time * 2 + pill.phase) * 12 * dt;
        if (hit(pill, this.player, 24, 22)) {
          pill.dead = true;
          if (pill.kind === "life") {
            this.lives = Math.min(this.maxLives, this.lives + 1);
            this.message = "EXTRA FIGHTER!";
          } else if (pill.kind === "ammo") {
            this.ammo = this.maxAmmo;
            this.message = "AMMO VOL!";
          } else {
            this.shield = this.maxShield;
            this.message = "SHIELD VOL!";
          }
          this.messageTime = 1.8;
          this.effect(pill.x, pill.y, pill.kind === "life" ? "#df5ea8" : pill.kind === "ammo" ? "#fff3ad" : "#68e4ff");
          this.events.push("rescue");
        }
      }
      this.pills = this.pills.filter(pill => !pill.dead && pill.y < HEIGHT + 35);
      this.shots = this.shots.filter(shot => !shot.dead);
      this.enemyShots = this.enemyShots.filter(shot => !shot.dead);
      this.enemies = this.enemies.filter(enemy => !enemy.dead);
      if (this.state === "playing" && this.enemies.length === 0) {
        if (this.challenge) {
          const bonus = this.challengeHits === this.challengeTotal ? 10000 : this.challengeHits * 100;
          this.addScore(bonus);
          this.events.push("bonus");
        }
        this.state = "transition";
        this.transitionTime = 5.5;
        this.transitionDuration = 5.5;
        this.message = this.challenge ? `${this.challengeHits}/${this.challengeTotal} RAAK!` : "STAGE CLEAR!";
        this.messageTime = 5.5;
        this.enemyShots = [];
      }
    }

    advance(dt) {
      if (this.state === "transition") {
        this.transitionTime -= clamp(dt, 0, 0.05);
        this.time += clamp(dt, 0, 0.05);
        if (this.transitionTime <= 0) {
          this.stage++;
          this.prepareStage();
          this.state = "playing";
        }
      } else this.update(dt);
    }
  }
  return { Game, WIDTH, HEIGHT };
});
