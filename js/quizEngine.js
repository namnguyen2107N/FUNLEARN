/**
 * ========================================================
 * FUNLEARN - HỌC VUI MỖI NGÀY
 * Interactive Assessment Engine (quizEngine.js)
 * Tuân thủ:
 * - Nielsen Heuristics: Chống soft-lock, phản hồi sư phạm 3 tầng
 * - Mayer & Fiorella: Giảm tải nhận thức, phản hồi tức thì
 * - 4 Dạng bài: mcq (choice), fill (input), match (ghép đôi), tf (đúng/sai)
 * - Xử lý trường hợp biên: khoảng trắng, dấu phẩy thập phân, hủy chọn ghép đôi
 * ========================================================
 */

import { saveSession, getLessonProgress, canStartLesson } from './store.js';

const numberPattern = /^[+-]?(?:\d+|\d{1,3}(?:\s\d{3})+)(?:[.,]\d+)?$/;
const fractionPattern = /^[+-]?\d+\s*\/\s*0*[1-9]\d*$/;

export function inputFormat(question, english = false) {
  const answer = String(question.correct ?? question.answer).trim();
  if (fractionPattern.test(answer)) return {
    pattern: fractionPattern, mode: 'text',
    guide: 'Em hãy nhập phân số dạng a/b với mẫu số khác 0.'
  };
  if (numberPattern.test(answer)) return {
    pattern: numberPattern, mode: 'decimal',
    guide: 'Em hãy nhập kết quả bằng số, không kèm đơn vị.'
  };
  return {
    pattern: /^[\p{L}\p{M}]+(?:[\s'’–—-]+[\p{L}\p{M}]+)*$/u, mode: 'text',
    guide: english ? 'Type a word or phrase.' : 'Em hãy nhập từ hoặc cụm từ theo yêu cầu.'
  };
}

export function normalizeInputAnswer(raw) {
  const str = String(raw ?? '').normalize('NFC').trim().toLowerCase();
  if (numberPattern.test(str)) return str.replace(/\s/g, '').replace(',', '.');
  return str.replace(/\s+/g, ' ').replace(/\s*\/\s*/g, '/').replace(/\s*[-–—]\s*/g, '-');
}

class QuizSession {
  constructor(lessonInfo, gradeData, saved) {
    this.lessonId = lessonInfo.id;
    this.course = gradeData.subjects[lessonInfo.subjectKey];
    this.lessonInfo = lessonInfo;
    this.english = lessonInfo.subjectKey === 'tieng-anh';
    this.grade = gradeData.grade;
    this.version = gradeData.version;
    this.questions = gradeData.questionBank[this.lessonId];
    this.currentIndex = 0;
    this.previousAnswers = saved?.previousAnswers ?? 0;
    this.rewards = this.questions.map(() => null); // null = open, 0 = solution revealed
    this.disabledOptions = new Set();
    this.isFinished = false;
    this.resetCurrentState();

    if (saved) {
      this.currentIndex = saved.currentIndex;
      this.rewards = [...saved.rewards];
      this.attempts = saved.attempts;
      this.selectedChoice = saved.selectedChoice;
      this.inputValue = saved.inputValue;
      this.matchedPairs = Object.assign(Object.create(null), saved.matchedPairs);
      this.activeMatchLeft = saved.activeMatchLeft;
      this.disabledOptions = new Set(saved.disabledOptions);
      this.isAnswered = this.rewards[this.currentIndex] > 0;
      this.isRevealed = this.rewards[this.currentIndex] === 0;
      this.isFinished = saved.isFinished;
      this.rightOrder = saved.rightOrder;
    }
  }

  save(answer) {
    saveSession({
      grade: this.grade, version: this.version, subjectKey: this.lessonInfo.subjectKey,
      lessonId: this.lessonId, updatedAt: Date.now(), currentIndex: this.currentIndex, attempts: this.attempts,
      previousAnswers: this.previousAnswers, rewards: [...this.rewards], isFinished: this.isFinished,
      selectedChoice: this.selectedChoice, inputValue: this.inputValue,
      disabledOptions: [...this.disabledOptions], matchedPairs: { ...this.matchedPairs },
      activeMatchLeft: this.activeMatchLeft, rightOrder: this.rightOrder
    }, this.course, answer);
  }

  summary() {
    return {
      starsEarned: this.rewards.slice(this.previousAnswers).reduce((sum, value) => sum + (value ?? 0), 0),
      totalQuestions: this.questions.length,
      correctCount: this.rewards.filter(value => value > 0).length
    };
  }

  getCurrentQuestion() {
    return this.questions[this.currentIndex] || null;
  }

  getTotalCount() {
    return this.questions.length;
  }

  isLastQuestion() {
    return this.currentIndex >= this.questions.length - 1;
  }

  resetCurrentState() {
    this.attempts = 0;
    this.selectedChoice = null;
    this.inputValue = '';
    this.matchedPairs = Object.create(null);
    this.activeMatchLeft = null;
    this.disabledOptions.clear();
    this.rightOrder = null;
    this.isAnswered = false;
    this.isRevealed = false;
  }

  selectChoice(choiceId) {
    if (this.isAnswered || this.isRevealed || this.disabledOptions.has(choiceId)) return;
    this.selectedChoice = choiceId;
  }

  setInput(val) {
    if (this.isAnswered || this.isRevealed) return;
    this.inputValue = val;
  }

  /**
   * Toggle match left selection (allows deselecting if clicked again)
   * @param {string} leftId
   * @returns {boolean} Whether item is now selected
   */
  toggleMatchLeft(leftId) {
    if (this.isAnswered || this.isRevealed) return false;
    if (this.activeMatchLeft === leftId) {
      this.activeMatchLeft = null;
      return false;
    } else {
      this.activeMatchLeft = leftId;
      return true;
    }
  }

  /**
   * Unpair a matched item in match interaction
   * @param {string} rightId
   */
  unpairMatch(rightId) {
    if (this.isAnswered || this.isRevealed) return;
    for (const [lId, rId] of Object.entries(this.matchedPairs)) {
      if (rId === rightId) {
        delete this.matchedPairs[lId];
        break;
      }
    }
  }

  setMatch(leftId, rightId) {
    if (this.isAnswered || this.isRevealed) return;
    // Remove any previous pairing with this rightId
    this.unpairMatch(rightId);
    this.matchedPairs[leftId] = rightId;
    this.activeMatchLeft = null;
  }

  /**
   * Get shuffled right column pairs for matching questions
   * Guarantees derangement so items in Column B never appear in the same row as Column A!
   * @param {object} q
   * @returns {Array}
   */
  getShuffledRightPairs(q) {
    const pairs = q.pairs;
    if (this.rightOrder) return this.rightOrder.map(id => pairs.find(pair => pair.id === id));

    let shuffled = [...pairs];
    let isDeranged = false;
    let attempts = 0;

    while (!isDeranged && attempts < 30) {
      // Fisher-Yates shuffle
      for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
      }
      // Derangement check: zero elements in the same row
      const sameRowMatches = shuffled.filter((p, idx) => p.id === pairs[idx].id).length;
      if (sameRowMatches === 0) {
        isDeranged = true;
      }
      attempts++;
    }

    // Deterministic derangement fallback: shift by 1 position if random didn't achieve 0 straight matches
    if (!isDeranged) {
      shuffled = pairs.slice(1).concat(pairs.slice(0, 1));
    }

    this.rightOrder = shuffled.map(pair => pair.id);
    return shuffled;
  }

  /**
   * Check answer with 3-tier feedback & edge case validation
   * @returns {object}
   */
  checkAnswer() {
    const q = this.getCurrentQuestion();
    if (!q || this.isAnswered || this.isRevealed || this.isFinished) return null;

    const qType = q.type || 'choice';
    const correctAnswer = q.correct ?? q.answer;

    // Edge Case 1: Validate input existence without penalty
    if (qType === 'choice' || qType === 'mcq' || qType === 'true_false' || qType === 'tf') {
      if (!this.selectedChoice) {
        return {
          error: 'NOT_SELECTED',
          message: this.english ? 'Choose an answer first.' : 'Em hãy chọn một đáp án trước khi bấm Kiểm tra nhé!'
        };
      }
    } else if (qType === 'input' || qType === 'fill') {
      const trimmed = (this.inputValue || '').trim();
      if (!trimmed) {
        return {
          error: 'NOT_ENTERED',
          message: this.english ? 'Type your answer first.' : 'Em hãy điền câu trả lời vào ô trống trước nhé!'
        };
      }
      const format = inputFormat(q, this.english);
      if (!format.pattern.test(trimmed)) return { error: 'INVALID_FORMAT', message: format.guide };
    } else if (qType === 'match') {
      const pairCount = Array.isArray(q.pairs) ? q.pairs.length : 0;
      const matchedCount = Object.keys(this.matchedPairs).length;
      if (matchedCount < pairCount) {
        return {
          error: 'INCOMPLETE_MATCH',
          message: this.english ? `Match all ${pairCount} pairs first.` : `Em hãy ghép nối đủ tất cả ${pairCount} cặp tương ứng trước khi kiểm tra nhé!`
        };
      }
    }

    // Answer evaluation
    let isCorrect = false;

    if (qType === 'choice' || qType === 'mcq' || qType === 'true_false' || qType === 'tf') {
      isCorrect = String(this.selectedChoice).trim().toUpperCase() === String(correctAnswer).trim().toUpperCase();
    } else if (qType === 'input' || qType === 'fill') {
      const userNorm = normalizeInputAnswer(this.inputValue);
      const correctNorm = normalizeInputAnswer(correctAnswer);
      isCorrect = q.caseSensitive
        ? this.inputValue.normalize('NFC').trim().replace(/\s+/g, ' ') === correctAnswer
        : userNorm === correctNorm;

      // Additional numeric equivalence fallback (e.g. 3.50 === 3.5)
      if (!isCorrect && numberPattern.test(correctNorm) && Number.isFinite(Number(userNorm))) {
        isCorrect = Number(userNorm) === Number(correctNorm);
      }
    } else if (qType === 'match') {
      const pairMap = new Map((q.pairs || []).map(p => [p.id, p]));
      isCorrect = Object.entries(this.matchedPairs).every(([leftId, rightId]) => {
        if (leftId === rightId) return true;
        const expected = pairMap.get(leftId);
        const chosen = pairMap.get(rightId);
        return expected && chosen && expected.right === chosen.right;
      });
    }

    this.attempts += 1;
    const firstTry = this.attempts === 1;
    const wrongChoice = isCorrect ? null : this.selectedChoice;
    const starsEarned = isCorrect ? (firstTry ? 10 : 5) : 0;
    if (isCorrect) {
      this.isAnswered = true;
    } else {
      if (firstTry && wrongChoice) this.disabledOptions.add(wrongChoice);
      this.selectedChoice = null;
      this.isRevealed = this.attempts >= 3;
    }
    if (this.isAnswered || this.isRevealed) this.rewards[this.currentIndex] = starsEarned;
    this.save({ isCorrect, firstTry, starsEarned });
    return { ...this.feedback(), wrongChoice };
  }

  // Rebuild feedback on reload without submitting or granting a reward again.
  feedback() {
    const q = this.getCurrentQuestion();
    const tier = this.attempts;
    if (!tier) return null;
    if (this.isAnswered) {
      if (this.currentIndex < this.previousAnswers) {
        return { isCorrect: true, starsEarned: 0, message: this.english
          ? 'You answered this question correctly last time.' : 'Em đã trả lời đúng câu này ở lần học trước.' };
      }
      const starsEarned = this.rewards[this.currentIndex];
      if (this.english) return { isCorrect: true, starsEarned, message: `Well done! +${starsEarned} ⭐ for this question.` };
      const praise = tier === 1 ? 'Đúng ngay lần đầu!' : 'Em đã kiên trì tìm ra đáp án đúng!';
      return { isCorrect: true, starsEarned, message: `${praise} Câu này +${starsEarned} ⭐` };
    }
    if (tier === 1) return { tier, message: this.english ? 'Not quite. Try again!' : 'Chưa chính xác. Em thử lại nhé!' };
    if (tier === 2) return { tier, message: this.english ? 'Use the hint and try again.' : 'Em thử làm lại theo gợi ý nhé!', hint: q.hint };
    const option = q.options?.find(item => item.id === q.correct);
    return {
      tier, message: this.english ? 'Read the explanation before you move on.' : 'Em xem cách giải rồi chuyển sang bước tiếp theo nhé!',
      correctAnswer: q.type === 'match'
        ? q.pairs.map(pair => `${pair.left} ↔ ${pair.right}`).join('\n')
        : (option ? `${option.id}. ${option.text}` : q.correct),
      solution: q.solution
    };
  }

  nextQuestion() {
    if (this.isFinished || (!this.isAnswered && !this.isRevealed)) return null;
    if (this.isLastQuestion()) {
      this.isFinished = true;
      this.save();
      return { isDone: true, lessonId: this.lessonId };
    }
    this.currentIndex += 1;
    this.resetCurrentState();
    this.save();
    return { isDone: false, question: this.getCurrentQuestion(), index: this.currentIndex };
  }
}

let activeSession = null;

export function startQuiz(lessonId, gradeData, restart = false) {
  if (!gradeData?.questionBank[lessonId]?.length) return null;
  for (const [subjectKey, sub] of Object.entries(gradeData.subjects)) {
    const lesson = sub.lessons.find(item => item.id === lessonId);
    if (!lesson) continue;
    if (!canStartLesson(sub, lessonId)) return null;
    const info = { ...lesson, grade: gradeData.grade, subjectKey, subjectTitle: sub.title, icon: sub.icon };
    const saved = restart ? null : getLessonProgress(gradeData, lessonId);
    activeSession = new QuizSession(info, gradeData, saved);
    return activeSession;
  }
  return null;
}

export function closeQuiz() {
  activeSession = null;
}

export function getActiveSession() {
  return activeSession;
}
