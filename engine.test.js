const test = require("node:test");
const assert = require("node:assert/strict");
const { Game, WIDTH } = require("./engine.js");

function tick(game, seconds) {
  for (let elapsed = 0; elapsed < seconds; elapsed += 0.05) game.advance(0.05);
}

test("movement is bounded and rapid firing creates more than two active shots", () => {
  const game = new Game(() => 0);
  game.start();
  game.keys.left = true;
  tick(game, 2);
  assert.equal(game.player.x, 20);
  game.keys.left = false;
  game.keys.fire = true;
  tick(game, 0.7);
  assert.equal(game.shots.length, 6);
  game.keys.fire = false;
  game.keys.right = true;
  tick(game, 3);
  assert.equal(game.player.x, WIDTH - 20);
});

test("shield absorbs a hit and ammo and shield recharge", () => {
  const game = new Game();
  game.start();
  game.loseFighter();
  assert.equal(game.shield, 75);
  assert.equal(game.lives, 3);
  game.ammo = 10;
  game.shield = 10;
  tick(game, 1);
  assert.ok(Math.abs(game.ammo - 24) < 0.001);
  assert.ok(Math.abs(game.shield - 13) < 0.001);
});

test("a boss captures a fighter and can be rescued during a dive", () => {
  const game = new Game(() => 0);
  game.start();
  const boss = game.enemies[0];
  game.enemies = [boss];
  boss.mode = "beam";
  boss.t = 0.5;
  boss.x = game.player.x;
  boss.y = 400;
  game.advance(0.01);
  assert.equal(game.lives, 2);
  assert.equal(boss.carrying, true);
  assert.equal(boss.mode, "return");
  boss.hp = 1;
  game.shots = [{ x: boss.x, y: boss.y + 5.2 }];
  game.advance(0.01);
  assert.equal(game.player.dual, true);
  assert.equal(game.state, "transition");
});

test("shooting a captured fighter's boss in formation does not rescue it", () => {
  const game = new Game(() => 0);
  game.start();
  const boss = game.enemies[0];
  boss.carrying = true;
  boss.mode = "formation";
  game.destroyEnemy(boss);
  assert.equal(game.player.dual, false);
  assert.equal(game.message, "FIGHTER VERLOREN");
});

test("a hit removes the wing fighter before costing a life", () => {
  const game = new Game();
  game.start();
  game.shield = 0;
  game.player.dual = true;
  game.loseFighter();
  assert.equal(game.player.dual, false);
  assert.equal(game.lives, 3);
  game.loseFighter();
  assert.equal(game.lives, 3);
  game.player.invincible = 0;
  game.loseFighter();
  assert.equal(game.lives, 2);
});

test("challenge stages finish when enemies escape and award a perfect bonus", () => {
  const game = new Game(() => 0);
  game.start();
  game.stage = 3;
  game.prepareStage();
  assert.equal(game.challenge, true);
  tick(game, 12);
  assert.equal(game.state, "transition");
  assert.equal(game.challengeHits, 0);
  assert.equal(game.score, 0);
  tick(game, 6);
  assert.equal(game.stage, 4);
  assert.equal(game.challenge, false);

  game.stage = 3;
  game.prepareStage();
  for (const enemy of game.enemies) game.destroyEnemy(enemy);
  game.advance(0.05);
  assert.equal(game.challengeHits, 20);
  assert.equal(game.score, 12000);
});

test("life, ammo and shield pills are collected", () => {
  const game = new Game(() => 0);
  game.start();
  game.lives = 2;
  game.ammo = 20;
  game.shield = 20;
  game.pills = [
    { x: game.player.x, y: game.player.y, kind: "life", vy: 62, phase: 0 },
    { x: game.player.x, y: game.player.y, kind: "ammo", vy: 62, phase: 0 },
    { x: game.player.x, y: game.player.y, kind: "shield", vy: 62, phase: 0 }
  ];
  game.advance(.05);
  assert.equal(game.lives, 3);
  assert.equal(game.ammo, 100);
  assert.equal(game.shield, 100);
  assert.equal(game.pills.length, 0);
});

test("pause freezes the game and clears held controls", () => {
  const game = new Game();
  game.start();
  game.keys.fire = true;
  game.keys.left = true;
  game.togglePause();
  const x = game.player.x;
  tick(game, 1);
  assert.equal(game.player.x, x);
  assert.equal(game.shots.length, 0);
  assert.deepEqual(game.keys, { left: false, right: false, fire: false });
  game.togglePause();
  assert.equal(game.state, "playing");
});
