// Run before publishing. Editorial review still checks meaning and worked examples.
const assert = require('node:assert/strict');
const ids = new Set();
let count = 0;
for (const grade of [3, 4, 5]) {
  const data = require('./data/grade' + grade + '.json');
  assert.equal(data.grade, grade);
  assert.ok(data.version);
  const bank = new Set(Object.keys(data.questionBank));
  for (const [key, subject] of Object.entries(data.subjects)) {
    const prefix = { toan: 'toan', 'tieng-viet': 'tv', 'tieng-anh': 'eng' }[key] + '-g' + grade + '-';
    assert.equal(subject.key, key);
    for (const lesson of subject.lessons) {
      const { id, summaryCard, skillTag } = lesson;
      assert.match(lesson.topicId, /^[a-z]+(-[a-z]+)*$/, id);
      for (const topic of lesson.relatedTopics ?? []) assert.match(topic, /^[a-z]+(-[a-z]+)*$/, id);
      assert.ok(id.startsWith(prefix) && skillTag.startsWith(prefix) && !ids.has(id), id);
      ids.add(id);
      assert.ok(bank.delete(id) && lesson.title && lesson.title === lesson.lessonTitle, id);
      assert.ok(summaryCard.keyPoints.length && summaryCard.example && summaryCard.title, id);
      const questions = data.questionBank[id];
      if (key === 'tieng-anh') {
        assert.doesNotMatch(JSON.stringify([lesson, questions]).normalize('NFD'), /[đ\u0300-\u036f]/iu, id);
      }
      assert.deepEqual(new Set(questions.map(q => q.type)), new Set(['choice', 'input', 'match', 'true_false']), id);
      assert.equal(new Set(questions.map(q => q.id)).size, questions.length, id);
      for (const q of questions) {
        const ref = id + '/' + q.id;
        count++;
        assert.equal(q.skillTag, skillTag, ref);
        assert.ok(q.prompt && q.hint && q.solution && q.hint !== q.solution, ref);
        if (q.type === 'match') {
          assert.ok(q.pairs.length > 1 && q.pairs.every(p => p.left && p.right && p.id), ref);
          assert.equal(new Set(q.pairs.map(p => p.id)).size, q.pairs.length, ref);
        } else {
          const answer = q.options ? q.options.find(o => o.id === q.correct)?.text : q.correct;
          assert.ok(answer, ref);
          if (q.options) assert.equal(new Set(q.options.map(o => o.id)).size, q.options.length, ref);
          if (q.type !== 'true_false') {
            const tokens = s => ' ' + s.toLowerCase().replace(/[^\p{L}\d<>=]+/gu, ' ').trim() + ' ';
            assert.ok(!tokens(q.hint).includes(tokens(answer)), ref + ': hint contains answer');
          }
        }
      }
      if (id === 'toan-g5-w1') assert.doesNotMatch(JSON.stringify(lesson) + JSON.stringify(questions), /ô tô|vận tốc|km\/h/i);
      if (id === 'toan-g3-w1') assert.doesNotMatch(JSON.stringify(summaryCard), /345|428|773/);
    }
  }
  assert.equal(bank.size, 0);
}
console.log(ids.size + ' lessons, ' + count + ' questions verified.');
