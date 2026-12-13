const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright');
const preview = require('../preview.cjs');

async function main() {
  const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'chrome' });
  const server = process.argv.includes('--pages') ? null : preview();
  try {
    if (server) await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    console.log(browser.version());
    const errors = [];
    const page = await browser.newPage({ viewport: { width: 1280, height: 960 }, reducedMotion: 'reduce' });
    page.setDefaultTimeout(server ? 5000 : 15000);
    page.on('pageerror', err => errors.push(err.message));
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
    const root = server ? 'http://127.0.0.1:' + server.address().port + '/Learnchill/'
      : 'https://namnguyen2107n.github.io/FUNLEARN/';
    console.log(root);
    await page.goto(root);
    assert.match(await page.innerText('#screen-start footer'), /FL-20261213\.2/);

    const click = selector => page.locator(selector).click();
    const action = name => click('[data-action=' + name + ']:visible');
    const read = id => page.innerText('#' + id);
    const grade = g => click('#btn-grade-' + g);
    const home = () => click('.header-brand');
    const open = id => click('[data-lesson-id=' + id + ']:visible');
    const start = async id => { await open(id); await action('start-quiz-from-summary'); };
    const check = () => action('check-answer');
    const next = () => action('next-question');
    const choose = async id => { await click('.option-item[data-id=' + id + ']'); await check(); };
    const enter = async value => { await page.fill('#ex-input-field', value); await page.press('#ex-input-field', 'Enter'); };
    const shot = async name => {
      if (process.env.EVIDENCE) await page.screenshot({
        path: path.join(process.env.EVIDENCE, name + '.png'), fullPage: true, animations: 'disabled'
      });
    };
    const run = () => page.evaluate(() => {
      const data = JSON.parse(localStorage.getItem('funlearn_app_state_v3'));
      return data.sessions[data.activeLesson];
    });
    const noOverflow = async () => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    const reload = async () => { await page.reload(); await page.waitForSelector('#ex-prompt:visible'); };
    const first = 'toan-g3-w1';
    await page.goto(root + 'prototype_math_and_learn.html');
    await page.waitForURL(root + 'index.html');
    await action('login');
    await click('[data-subject=toan]');
    await open(first);
    assert.doesNotMatch(await read('summary-modal-example'), /345|428|773/);
    await action('start-quiz-from-summary');
    await check();
    assert.match(await read('ex-notice'), /chọn/);
    await choose('A');
    assert.equal(await page.isVisible('#ex-hint-box'), false);
    await choose('C');
    assert.doesNotMatch(await read('ex-hint-box'), /773/);
    assert.equal(await page.isVisible('#ex-solution-box'), false);
    await shot('goi-y');
    await reload();
    assert.equal((await run()).attempts, 2);
    assert.ok(await page.isVisible('#ex-hint-box'));
    await choose('D');
    assert.match(await read('ex-solution-box'), /773/);
    assert.ok(await page.isEnabled('#btn-ex-next'));
    await shot('loi-giai');
    console.log('TC04, TC07, TC08 passed');

    await next();
    await enter(' ');
    assert.match(await read('ex-notice'), /điền/);
    for (const invalid of ['abc', '1 23', '0x7b', '1e2', '1,2,3']) {
      await enter(invalid);
      assert.match(await read('ex-notice'), /bằng số/);
      assert.equal((await run()).attempts, 0);
    }
    await enter('120');
    assert.equal((await run()).attempts, 1);
    await reload();
    assert.equal(await read('ex-counter-label'), 'Câu 2 / 4');
    assert.equal(await page.inputValue('#ex-input-field'), '120');
    assert.equal((await run()).attempts, 1);
    await enter('123');
    await reload();
    assert.ok(await page.isDisabled('#ex-input-field'));
    assert.equal(await read('global-stars'), '5');
    await home();
    await action('open-practice');
    await start(first);
    assert.ok(await page.isDisabled('#ex-input-field'));
    assert.equal(await read('global-stars'), '5');
    console.log('TC05, TC06, TC10, TC11 passed');

    await next();
    const pair = async n => {
      await click('.match-left-item[data-id=p' + n + ']');
      await click('.match-right-item[data-match=p' + n + ']');
    };
    await pair(1);
    await check();
    assert.match(await read('ex-notice'), /ghép nối đủ/);
    await reload();
    assert.equal((await run()).matchedPairs.p1, 'p1');
    for (const i of [2, 3, 4]) await pair(i);
    await check();
    await next();
    await choose('T');
    await next();
    assert.equal(await read('completion-stars-earned'), '+25 ⭐');
    assert.equal(await read('completion-correct-rate'), '3/4');
    assert.equal(await read('global-stars'), '25');
    await shot('tong-ket');
    await reload();
    assert.equal(await read('completion-stars-earned'), '+25 ⭐');
    await action('restart-lesson');
    assert.equal(await read('global-stars'), '25');
    assert.match(await read('run-stars'), /0 ⭐/);
    await choose('B');
    await next();
    await enter('100');
    await reload();
    assert.equal(await read('global-stars'), '35');
    assert.equal((await run()).attempts, 1);
    assert.equal(await read('ex-counter-label'), 'Câu 2 / 4');
    await shot('khoi-phuc');
    console.log('TC09, TC15 and new run passed');

    for (const g of [4, 5, 4]) {
      await grade(g);
      assert.ok(await page.isHidden('#screen-exercise-room'));
      assert.match(await read('practice-hub-grade-badge'), new RegExp('Khối ' + g));
      await start('toan-g' + g + '-w1');
      assert.match(await read('ex-breadcrumb-tag'), new RegExp('Lớp ' + g));
      assert.equal((await run()).grade, g);
      assert.equal((await run()).attempts, 0);
      if (g === 5) {
        assert.match(await read('ex-prompt'), /phân số/);
        await shot('lop-5');
        await choose('B');
        await next();
        assert.doesNotMatch(await read('ex-prompt'), /vận tốc|ô tô/);
      } else {
        assert.match(await read('ex-prompt'), /70 549/);
        await shot('lop-4');
      }
    }
    console.log('TC01, TC02, TC03 passed');

    await home();
    await action('open-skills');
    await page.waitForSelector('.progress-row');
    assert.equal(await page.locator('.progress-row p').count(), 15);
    for (const label of await page.locator('.progress-row p').allInnerTexts()) assert.equal(label, 'Chưa có dữ liệu');
    await grade(3);
    await page.waitForSelector('[data-lesson-id=toan-g3-w1]:visible');
    assert.match(await read('lesson-progress'), /Đã làm 2\/4 câu • Đúng 1/);
    assert.doesNotMatch(await read('lesson-progress'), /nắm vững|thành thạo/i);
    assert.equal(await page.locator('#modal-parental-gate,#modal-parent-portal,[data-action=reset-progress],input[type=file]').count(), 0);
    await page.goto(root + 'index.html#modal-parent-portal');
    assert.equal(await page.locator('dialog[open]').count(), 0);
    console.log('TC12, TC13, TC14 passed');

    await page.setViewportSize({ width: 360, height: 800 });
    await noOverflow();
    await home();
    await action('open-badges');
    assert.equal(await page.locator('#badges-grid-container > *').count(), 4);
    await home();
    await grade(5);
    await click('[data-subject=toan]');
    await start('toan-g5-w2');
    await choose('A');
    await next();
    await enter('17/0');
    assert.equal((await run()).attempts, 0);
    await enter('17 / 5');
    assert.ok(await page.isEnabled('#btn-ex-next'));
    await next();
    await noOverflow();
    await shot('mobile');
    await home();
    await click('[data-subject=tieng-viet]');
    await start('tv-g5-b1');
    await choose('B');
    await next();
    await enter('đà nẵng');
    assert.ok(await page.isDisabled('#btn-ex-next'));
    await enter('Đà Nẵng');
    assert.ok(await page.isEnabled('#btn-ex-next'));
    await home();
    await click('[data-subject=tieng-anh]');
    await start('eng-g5-u1');
    await choose('B');
    await next();
    await enter(' the ');
    assert.ok(await page.isEnabled('#btn-ex-next'));
    await noOverflow();
    await home();
    await click('#btn-accessibility-toggle');
    await click('#a11y-toggle-font');
    await click('#a11y-toggle-motion');
    await page.reload();
    await page.waitForSelector('body.text-large.reduce-motion');
    await action('open-practice');
    await page.waitForSelector('#practice-hub-dynamic-cards button');
    await page.route('**/grade4.json*', route => route.fulfill({ json: { grade: 5 } }), { times: 1 });
    await grade(4);
    await page.waitForSelector('[data-action=retry-curriculum]:visible');
    assert.equal(await page.locator('#practice-hub-dynamic-cards button').count(), 0);
    assert.match(errors.pop() || '', /Could not load curriculum/);
    await action('retry-curriculum');
    await start('toan-g4-w1');
    await noOverflow();
    console.log('Accessibility preferences and curriculum failure/retry passed.');
    assert.deepEqual(errors, []);
    console.log('Mobile, fractions, Vietnamese capitalization, English, badges passed.');
  } finally {
    server?.close();
    await browser.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
