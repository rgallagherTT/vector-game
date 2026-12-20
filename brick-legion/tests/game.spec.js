const { test, expect } = require('@playwright/test');
const { boot, wait, frames } = require('./helpers');

test('boot → title → hub → level → boss → versus, no console errors, fps logged', async ({ page }) => {
  const errors = await boot(page);
  await expect(page.locator('.logo')).toBeVisible();
  const log = [];
  const snap = async label => { const s = await page.evaluate(() => BL.state()); log.push({ label, ...s }); expect(s.err).toBeNull(); return s; };
  await snap('title');

  // Play from the title menu with the keyboard
  await page.keyboard.press('Enter'); await frames(page, 20);
  let s = await snap('hub'); expect(s.mode).toBe('hub'); expect(s.chars).toBeGreaterThan(3);

  // fight: spawn minions next to the player, punch them into bricks and pips
  await page.evaluate(async () => { const { spawnEnemy } = await import('./src/enemies/ai.js'); const c = BL.G.players[0].char; for (let i = 0; i < 3; i++) spawnEnemy('trooper', c.pos.clone().add(new c.pos.constructor(-1.5 + i * 1.5, 0, -2.5))); });
  for (let i = 0; i < 12; i++) { await page.keyboard.press('KeyJ'); await frames(page, 3); }
  await page.keyboard.press('KeyK'); await frames(page, 30);
  s = await snap('hub-fight'); expect(s.pips).toBeGreaterThan(0);

  // swap hero
  const before = await page.evaluate(() => BL.G.players[0].char.def.id);
  await page.keyboard.press('KeyE'); await frames(page, 4);
  expect(await page.evaluate(() => BL.G.players[0].char.def.id)).not.toBe(before);

  // story level, skip the intro with Enter
  await page.evaluate(() => BL.H.story('c1l1', false)); await frames(page, 10);
  for (let i = 0; i < 12; i++) { await page.keyboard.press('Enter'); await frames(page, 7); }
  s = await snap('level1'); expect(s.mode).toBe('story'); expect(s.objective).toBeTruthy();

  await page.evaluate(() => BL.H.story('c1boss', true, ['arclight', 'tempest', 'mauler'])); await frames(page, 15);
  s = await snap('boss'); expect(s.objective).toMatch(/GEARJAW/);

  await page.evaluate(() => BL.H.versus({ arena: 'rooftop', fighters: [{ id: 'arclight', team: 'A', cpu: 'medium' }, { id: 'mauler', team: 'B', cpu: 'hard' }] }));
  await frames(page, 60);
  s = await snap('versus'); expect(s.mode).toBe('versus');

  await page.evaluate(() => BL.H.toTitle()); await frames(page, 5);
  s = await snap('back-to-title'); expect(s.screen).toBe('title');

  console.log('FPS / draw calls:\n' + log.map(l => `  ${l.label.padEnd(14)} fps=${l.fps} calls=${l.calls} chars=${l.chars} bricks=${l.bricks}`).join('\n'));
  expect(errors).toEqual([]);
});

test('heavy destruction: debris pool caps and fps is logged', async ({ page }) => {
  const errors = await boot(page);
  await page.evaluate(() => BL.H.play()); await frames(page, 10);
  await page.evaluate(() => BL.smash(80)); await frames(page, 3);
  const s = await page.evaluate(() => BL.state());
  console.log(`heavy destruction: fps=${s.fps} bricks=${s.bricks} calls=${s.calls}`);
  expect(s.bricks).toBeLessThanOrEqual(600); expect(s.bricks).toBeGreaterThan(100);
  await frames(page, 90);
  const s2 = await page.evaluate(() => BL.state());
  expect(s2.bricks).toBeLessThan(s.bricks); // debris fades out
  expect(errors).toEqual([]);
});

test('menus: shop, squad, settings, versus setup open and close', async ({ page }) => {
  const errors = await boot(page);
  await page.evaluate(() => BL.H.play()); await wait(1500);
  for (const m of ['shop', 'squad', 'create', 'settings', 'story', 'versus', 'map']) {
    await page.evaluate(m => BL.show(m, {}), m); await wait(150);
    await expect(page.locator('.menu')).toBeVisible();
    await page.keyboard.press('Escape'); await wait(150);
  }
  await page.keyboard.press('Escape'); await wait(200);
  expect(await page.evaluate(() => BL.state().screen)).toBe('pause');
  expect(errors).toEqual([]);
});


test('chapters 2-6: generated level plays through, titan boss phases and gates', async ({ page }) => {
  const errors = await boot(page);
  await page.evaluate(() => BL.H.story('c3l2', true, ['tempest', 'bramble', 'starjack'])); await frames(page, 10);
  const lv = await page.evaluate(() => ({ s: BL.state(), n: BL.G.level.objectives.length, gates: BL.G.level.doors.map(d => d.type) }));
  expect(lv.s.mode).toBe('story'); expect(lv.n).toBeGreaterThanOrEqual(10); expect(lv.gates).toEqual(['electric', 'terminal', 'handle']);
  await page.evaluate(async () => { const L = BL.G.level; for (let i = 0; i < 14 && !L.done; i++) { L.nextObjective(); await new Promise(r => setTimeout(r, 60)); } });
  await frames(page, 5); expect(await page.evaluate(() => BL.G.level.done)).toBe(true);
  await page.evaluate(() => BL.H.story('c6boss', true, ['arclight', 'mauler', 'tempest'])); await frames(page, 10);
  const b = await page.evaluate(async () => { const w = ms => new Promise(r => setTimeout(r, ms)); const B = BL.G.level.boss; const o = { name: B.def.name };
    B.hp = Math.floor(B.maxHp * 0.6); await w(1500); o.p2 = B.bossPhase; o.blocked = B.armor({}, null) === false;
    B.dropShield(5); o.open = B.armor({}, null) === true; B.hp = 1; B.shieldDown = 0; await w(1500); o.p3 = B.bossPhase; return o; });
  expect(b).toEqual({ name: 'THE UNMAKER', p2: 2, blocked: true, open: true, p3: 3 });
  expect(errors).toEqual([]);
});
