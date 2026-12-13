const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const preview = require('../preview.cjs');

async function main() {
  const server = preview();
  const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'chrome' });
  try {
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    const page = await browser.newPage({ reducedMotion: 'reduce' });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    const root = 'http://127.0.0.1:' + server.address().port + '/';
    await page.goto(root);
    for (const width of [320, 390, 768, 1280]) {
      await page.setViewportSize({ width, height: 850 });
      await page.click('[data-action=login]');
      await page.waitForSelector('#name-error:visible');
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    }
    await page.fill('#student-name', 'Nguyễn Minh Anh');
    await page.click('[data-action=login]');
    await page.waitForSelector('#screen-home:visible');
    for (const width of [320, 390, 768, 1280]) {
      await page.setViewportSize({ width, height: 850 });
      await page.evaluate(async () => {
        const renderer = await import('./js/renderer.js');
        const store = await import('./js/store.js');
        renderer.saveA11ySettings({ ...renderer.getA11ySettings(), largeFont: innerWidth === 320 });
        const checkLocks = () => {
          const locks = document.querySelectorAll('[id^=screen-]:not([hidden]) .lesson-lock');
          if (!locks.length || document.documentElement.scrollWidth > innerWidth ||
              [...locks].some(el => el.scrollWidth > el.clientWidth + 2)) {
            throw Error('Locked lessons at ' + innerWidth);
          }
        };
        for (const grade of [3, 4, 5]) {
          const data = await store.fetchGradeData(grade);
          const state = { ...store.getState(), studentGrade: grade };
          renderer.navigateScreen('screen-analytics');
          renderer.renderSkills(state, data);
          checkLocks();
          renderer.navigateScreen('screen-subject-detail');
          for (const activeSubject of Object.keys(data.subjects)) {
            renderer.renderSubjectDetail({ ...state, activeSubject }, data);
            checkLocks();
          }
        }
      });
    }
    // An isolated returning learner can open every lesson for layout checks.
    const completed = [3, 4, 5].flatMap(g => Object.keys(require('../data/grade' + g + '.json').questionBank));
    await page.addInitScript(ids => {
      localStorage.setItem('funlearn_app_state_v3', JSON.stringify({ studentName: 'Trần Minh Châu', completedLessons: ids }));
    }, completed);
    await page.goto(root);
    await page.fill('#student-name', 'Trần Minh Châu');
    await page.click('[data-action=login]');
    await page.waitForSelector('#screen-home:visible');
    for (const width of [320, 390, 768, 1280]) {
      await page.setViewportSize({ width, height: 850 });
      const result = await page.evaluate(async () => {
        const renderer = await import('./js/renderer.js');
        const { startQuiz } = await import('./js/quizEngine.js');
        const store = await import('./js/store.js');
        const issues = [];
        let count = 0;
        const measure = name => {
          if (document.documentElement.scrollWidth > innerWidth) issues.push(name + ' page');
          for (const el of document.querySelectorAll('button, h3, h4, dialog[open], .clay-card, .progress-row, #ex-answer-zone')) {
            if (el.clientWidth && el.scrollWidth > el.clientWidth + 2) issues.push(name + ' ' + (el.id || el.textContent.trim().slice(0, 22)));
          }
        };
        const englishOnly = (name, el) => {
          if (/[đ\u0300-\u036f]/iu.test(el.textContent.normalize('NFD'))) issues.push(name + ' translation');
        };
        renderer.saveA11ySettings({ ...renderer.getA11ySettings(), largeFont: innerWidth === 320 });
        for (const grade of [3, 4, 5]) {
          const data = await store.fetchGradeData(grade);
          const state = { ...store.getState(), studentGrade: grade };
          renderer.renderHeader(state);
          renderer.navigateScreen('screen-home');
          measure('home');
          renderer.navigateScreen('screen-practice-hub');
          renderer.renderPracticeHub(state, data);
          measure('hub');
          renderer.navigateScreen('screen-analytics');
          renderer.renderSkills(state, data);
          measure('progress');
          for (const subject of Object.values(data.subjects)) {
            renderer.navigateScreen('screen-subject-detail');
            renderer.renderSubjectDetail({ ...state, activeSubject: subject.key }, data);
            measure(subject.title);
            for (const lesson of subject.lessons) {
              const quiz = startQuiz(lesson.id, data, true);
              renderer.renderSummaryModal(quiz.lessonInfo);
              measure(lesson.id + ' notes');
              renderer.closeSummaryModal();
              renderer.navigateScreen('screen-exercise-room');
              for (const [index, q] of quiz.questions.entries()) {
                quiz.currentIndex = index;
                quiz.resetCurrentState();
                renderer.renderQuestionStage(quiz);
                const name = lesson.id + '/' + q.id;
                measure(name);
                count++;
                if (quiz.english) {
                  const card = document.getElementById('ex-question-card');
                  englishOnly(name, card);
                  for (const tier of [1, 2, 3]) {
                    quiz.attempts = tier;
                    renderer.renderFeedback(quiz.feedback(), quiz, true);
                    englishOnly(name, card);
                  }
                  measure(name + ' explanation');
                }
              }
            }
          }
        }
        return { count, issues: [...new Set(issues)] };
      });
      console.log(width, result.count, result.issues.length, result.issues.slice(0, 12));
      errors.push(...result.issues);
    }
    assert.deepEqual(errors.slice(0, 20), []);
  } finally {
    server.close();
    await browser.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
