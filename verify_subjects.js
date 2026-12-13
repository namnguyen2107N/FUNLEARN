const assert = require('node:assert/strict');
global.localStorage = { getItem: () => null, setItem: () => {} };

async function test() {
  const { startQuiz } = await import('./js/quizEngine.js');
  const store = await import('./js/store.js');
  let stars = 0;
  for (const grade of [3, 4, 5]) {
    store.setGrade(grade);
    const data = require('./data/grade' + grade + '.json');
    for (const [id, questions] of Object.entries(data.questionBank)) {
      const quiz = startQuiz(id, data);
      for (const q of questions) {
        assert.ok(quiz.checkAnswer().error);
        assert.equal(quiz.attempts, 0);
        if (q.type === 'match') {
          for (const pair of q.pairs) quiz.setMatch(pair.id, pair.id);
        } else if (q.type === 'input') {
          quiz.setInput(q.correct);
        } else quiz.selectChoice(q.correct);
        assert.equal(quiz.checkAnswer().starsEarned, 10, id);
        assert.equal(quiz.checkAnswer(), null);
        stars += 10;
        assert.equal(store.getState().stars, stars);
        quiz.nextQuestion();
      }
      assert.equal(quiz.summary().starsEarned, questions.length * 10);
      assert.ok(startQuiz(id, data).isFinished);

      const retry = startQuiz(id, data, true);
      for (const q of questions) {
        for (let tier = 1; tier <= 3; tier++) {
          if (q.type === 'input') {
            if (q.caseSensitive) retry.setInput(q.correct.toLowerCase());
            else if (q.correct.includes('/')) retry.setInput('1/2');
            else retry.setInput(/^\d+$/.test(q.correct) ? '99999' : 'khác');
          } else if (q.type === 'match') {
            q.pairs.forEach((pair, i) => retry.setMatch(pair.id, q.pairs[(i + 1) % q.pairs.length].id));
          } else {
            const wrong = q.options.find(o => o.id !== q.correct && !retry.disabledOptions.has(o.id));
            if (!wrong) {
              // A binary question has only one remaining option.
              retry.selectChoice(q.correct);
              assert.equal(retry.checkAnswer().starsEarned, 5);
              stars += 5;
              break;
            }
            retry.selectChoice(wrong.id);
          }
          const result = retry.checkAnswer();
          assert.equal(result.tier, tier, id);
          assert.equal(Boolean(result.solution), tier === 3);
          assert.equal(Boolean(result.hint), tier === 2);
        }
        assert.ok(retry.nextQuestion());
      }
      assert.equal(store.getState().stars, stars);
    }
  }
  console.log('All grades, four interaction types, retries and rewards passed.');
}
test().catch(error => { console.error(error); process.exitCode = 1; });
