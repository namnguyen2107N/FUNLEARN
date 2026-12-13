/**
 * ========================================================
 * FUNLEARN - HỌC VUI MỖI NGÀY
 * Application Entry & Event Controller (main.js)
 * ES6 Module Architecture + Event Delegation + Accessibility Toolbar
 * ========================================================
 */

import * as store from './store.js';
import * as quizEngine from './quizEngine.js';
import * as renderer from './renderer.js';

let currentGradeData = null;
let pendingLesson = null;
let gradeRequest = 0;
let retryGrade = null;
let curriculumRequest = 0;
const curriculumScreens = new Set(['screen-subject-detail', 'screen-practice-hub', 'screen-analytics']);

/**
 * Re-render UI components on state change
 * @param {object} state
 * @param {string} event
 */
function handleStateChange(state, event) {
  renderer.renderHeader(state);
  if (event === 'NAME_CHANGED' || event === 'ANSWER_RECORDED' || event === 'STREAK_UPDATED') return;

  cancelGradeChange();
  if (state.currentScreen !== 'screen-exercise-room') {
    quizEngine.closeQuiz();
    pendingLesson = null;
  }
  if (currentGradeData?.grade !== state.studentGrade) currentGradeData = null;
  document.title = `FUNLEARN • Khối ${state.studentGrade} • Học vui mỗi ngày`;
  const request = ++curriculumRequest;
  renderer.renderStartScreen(state.studentGrade);
  renderer.navigateScreen(state.currentScreen);
  renderer.renderCurriculumStatus();

  if (state.activeLesson && state.currentScreen !== 'screen-exercise-room') {
    restoreLesson(state, request);
    return;
  }
  if (state.currentScreen === 'screen-badges') renderer.renderBadges();
  if (!curriculumScreens.has(state.currentScreen)) {
    if (state.currentScreen !== 'screen-exercise-room') {
      store.fetchGradeData(state.studentGrade).catch(() => {});
    }
    return;
  }

  if (currentGradeData?.grade !== state.studentGrade) {
    renderCurriculum(state, null);
    renderer.renderCurriculumStatus(`Đang tải học liệu Khối ${state.studentGrade}…`);
  } else {
    renderCurriculum(state, currentGradeData);
    return;
  }
  store.fetchGradeData(state.studentGrade).then(data => {
    if (request !== curriculumRequest) return;
    if (currentGradeData !== data) renderCurriculum(state, data);
    currentGradeData = data;
    renderer.renderCurriculumStatus();
  }).catch(error => {
    if (request !== curriculumRequest) return;
    console.error('[Main] Could not load curriculum:', error);
    renderer.renderCurriculumStatus(`Chưa tải được học liệu Khối ${state.studentGrade}.`, true);
  });
}

async function restoreLesson(state, request) {
  renderer.renderCurriculumStatus('Đang mở lại bài của em…');
  try {
    const data = await store.fetchGradeData(state.studentGrade);
    if (request !== curriculumRequest) return;
    currentGradeData = data;
    const saved = store.getLessonProgress(data, state.activeLesson);
    if (saved && !store.canStartLesson(data.subjects[saved.subjectKey], saved.lessonId)) {
      store.openSubject(saved.subjectKey);
      renderer.renderGradeNotice(lockedNotice(data.subjects[saved.subjectKey]));
      return;
    }
    const session = saved && quizEngine.startQuiz(state.activeLesson, data);
    if (!session) {
      store.setScreen('screen-practice-hub');
      renderer.renderCurriculumStatus('Bài đã thay đổi. Em hãy chọn lại bài nhé.');
      return;
    }
    showQuiz(session, true);
  } catch (error) {
    if (request !== curriculumRequest) return;
    console.error(error);
    renderer.renderCurriculumStatus('Chưa thể mở lại bài. Em thử tải lại nhé.', true);
  }
}

function renderCurriculum(state, data) {
  if (state.currentScreen === 'screen-subject-detail') renderer.renderSubjectDetail(state, data);
  if (state.currentScreen === 'screen-practice-hub') renderer.renderPracticeHub(state, data);
  if (state.currentScreen === 'screen-analytics') renderer.renderSkills(state, data);
}

function cancelGradeChange() {
  gradeRequest++;
  retryGrade = null;
  document.querySelector('[data-action="login"]').disabled = false;
  renderer.renderGradeNotice();
}

function lockedNotice(subject) {
  const current = store.lessonPath(subject).current;
  return current ? `Bài này đang khóa. Em hãy hoàn thành ${current.code} trước nhé.` : 'Bài này chưa sẵn sàng.';
}

async function changeGrade(grade) {
  const state = store.getState();
  cancelGradeChange();
  if (![3, 4, 5].includes(grade) || grade === state.studentGrade) return;
  const request = gradeRequest;
  const summaryOpen = document.getElementById('modal-summary').open;
  const session = quizEngine.getActiveSession();
  const source = session?.lessonInfo ?? (summaryOpen ? pendingLesson : null);
  if (state.currentScreen === 'screen-start') document.querySelector('[data-action="login"]').disabled = true;
  renderer.renderGradeNotice(`Đang tải bài lớp ${grade}…`);

  let data;
  try {
    data = await store.fetchGradeData(grade);
  } catch (error) {
    if (request !== gradeRequest) return;
    console.warn('[Main] Grade switch failed', error);
    document.querySelector('[data-action="login"]').disabled = false;
    retryGrade = grade;
    renderer.renderGradeNotice(`Chưa tải được lớp ${grade}. Em vẫn đang ở lớp ${state.studentGrade}.`, { retry: true });
    return;
  }
  if (request !== gradeRequest) return;

  currentGradeData = data;
  if (!source) {
    store.setGrade(grade);
    return;
  }

  const subjectKey = source.subjectKey;
  const subject = data.subjects[subjectKey];
  const lesson = store.findTopicLesson(data, source);
  session?.save();
  const saved = session && document.getElementById('storage-warning').hidden
    ? ` Bài lớp ${state.studentGrade} đã được lưu.` : '';
  if (!lesson || !store.canStartLesson(subject, lesson.id)) {
    renderer.closeSummaryModal();
    store.setGrade(grade, { screen: 'screen-subject-detail', subjectKey });
    const reason = lesson ? lockedNotice(subject)
      : `Lớp ${grade} chưa có bài cùng chủ đề. Em chọn một bài khác trong môn ${subject.title} nhé.`;
    renderer.renderGradeNotice(reason + saved);
  } else {
    const progress = store.getLessonProgress(data, lesson.id);
    if (!session || progress?.isFinished) {
      // A completed lesson requires explicit replay, even when selected by topic.
      store.setGrade(grade, { screen: 'screen-subject-detail', subjectKey });
      openLessonStep1(lesson.id);
    } else {
      const next = quizEngine.startQuiz(lesson.id, data);
      store.setGrade(grade, { screen: 'screen-exercise-room', subjectKey, lessonId: lesson.id });
      renderer.renderQuestionStage(next);
      next.save();
      if (summaryOpen) renderer.renderSummaryModal(next.lessonInfo, true);
    }
    renderer.renderGradeNotice(`Đã chuyển sang ${subject.title}.${saved}`, { temporary: true });
  }
  if (document.getElementById('modal-summary').open) document.getElementById('modal-summary').scrollTop = 0;
  else window.scrollTo({ top: 0, behavior: 'instant' });
}

function openLessonStep1(lessonId) {
  if (currentGradeData?.grade !== store.getState().studentGrade) return;
  for (const [subjectKey, sub] of Object.entries(currentGradeData.subjects)) {
    const lesson = sub.lessons.find(item => item.id === lessonId);
    if (!lesson) continue;
    if (!store.canStartLesson(sub, lessonId)) {
      renderer.renderGradeNotice(lockedNotice(sub));
      return;
    }
    pendingLesson = { ...lesson, grade: currentGradeData.grade, subjectKey, subjectTitle: sub.title, icon: sub.icon };
    if (lesson.summaryCard) {
      renderer.renderSummaryModal(pendingLesson, false, store.getLessonProgress(currentGradeData, lessonId));
    } else {
      launchQuiz(lessonId);
    }
    return;
  }
}

/**
 * Step 2: Launch active quiz session
 * @param {string} lessonId
 */
function launchQuiz(lessonId) {
  renderer.closeSummaryModal();
  pendingLesson = null;
  const previous = store.getLessonProgress(currentGradeData, lessonId);
  showQuiz(quizEngine.startQuiz(lessonId, currentGradeData, previous?.isFinished));
}

function showQuiz(session, restoring = false) {
  if (!session?.getTotalCount()) {
    renderer.renderCurriculumStatus('Chưa có câu hỏi cho bài này. Em hãy chọn bài khác nhé.');
    return;
  }
  store.setScreen('screen-exercise-room');
  renderer.renderQuestionStage(session);
  session.save();
  if (session.isFinished) showCompletion(session, restoring);
}

/**
 * Handle Checking Answer in active session
 */
function handleCheckAnswer() {
  const session = quizEngine.getActiveSession();
  if (!session) return;

  const q = session.getCurrentQuestion();
  if (!q) return;

  const qType = q.type || 'choice';

  if (qType === 'input' || qType === 'fill') {
    const inputEl = document.getElementById('ex-input-field');
    const val = inputEl ? inputEl.value : '';
    session.setInput(val);
  }

  const result = session.checkAnswer();
  if (!result) return;

  // Edge cases: alert gently without penalizing attempts
  if (result.error) {
    renderer.renderQuestionNotice(result.message);
    return;
  }

  renderer.renderFeedback(result, session);
}

function nextLesson(session) {
  const course = session.course;
  const index = course.lessons.findIndex(lesson => lesson.id === session.lessonId);
  const next = course.lessons[index + 1];
  return next && store.canStartLesson(course, next.id) ? next : null;
}

function showCompletion(session, restoring = false) {
  renderer.renderCompletionModal(session.summary(), restoring, nextLesson(session));
}

/**
 * Handle moving to next question or ending lesson
 */
function handleNextQuestion() {
  const session = quizEngine.getActiveSession();
  if (!session) return;

  const res = session.nextQuestion();
  if (!res) return;
  if (res.isDone) {
    showCompletion(session);
  } else {
    renderer.renderQuestionStage(session);
    session.save();
    document.getElementById('ex-prompt')?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
}

/**
 * Setup accessibility toolbar controls listeners
 */
function setupAccessibilityControls() {
  const ttsCheckbox = document.getElementById('a11y-toggle-tts');
  const fontCheckbox = document.getElementById('a11y-toggle-font');
  const motionCheckbox = document.getElementById('a11y-toggle-motion');

  if (ttsCheckbox) {
    ttsCheckbox.addEventListener('change', () => {
      const current = renderer.getA11ySettings();
      current.ttsEnabled = ttsCheckbox.checked;
      renderer.saveA11ySettings(current);
    });
  }

  if (fontCheckbox) {
    fontCheckbox.addEventListener('change', () => {
      const current = renderer.getA11ySettings();
      current.largeFont = fontCheckbox.checked;
      renderer.saveA11ySettings(current);
    });
  }

  if (motionCheckbox) {
    motionCheckbox.addEventListener('change', () => {
      const current = renderer.getA11ySettings();
      current.reducedMotion = motionCheckbox.checked;
      renderer.saveA11ySettings(current);
    });
  }

  // Close accessibility menu when clicking outside
  document.addEventListener('click', (e) => {
    const menu = document.getElementById('accessibility-menu');
    const btn = document.getElementById('btn-accessibility-toggle');
    if (!menu || menu.hidden) return;
    if (!menu.contains(e.target) && !btn?.contains(e.target)) {
      menu.hidden = true;
      menu.classList.add('hidden');
      if (btn) btn.setAttribute('aria-expanded', 'false');
    }
  });
}

/**
 * Global Event Delegation
 */
function setupEventDelegation() {
  document.body.addEventListener('input', e => {
    if (e.target.id !== 'ex-input-field') return;
    const session = quizEngine.getActiveSession();
    if (!session) return;
    session.setInput(e.target.value);
    session.save();
    renderer.renderQuestionNotice();
  });
  document.body.addEventListener('click', (e) => {
    const target = e.target.closest('[data-action]');
    if (!target) return;

    const action = target.dataset.action;
    if (['start-lesson', 'open-theory', 'close-summary', 'resume-quiz', 'next-question'].includes(action)) {
      cancelGradeChange();
    }

    switch (action) {
      case 'change-grade': {
        const g = Number(target.dataset.grade);
        changeGrade(g);
        break;
      }

      case 'retry-grade': {
        if (retryGrade) changeGrade(retryGrade);
        break;
      }

      case 'retry-curriculum': {
        handleStateChange(store.getState(), 'RETRY');
        break;
      }

      case 'login': {
        store.login();
        break;
      }

      case 'logout': {
        store.logout();
        break;
      }

      case 'navigate': {
        const screen = target.dataset.screen;
        if (screen) store.setScreen(screen);
        break;
      }

      case 'open-subject': {
        const sub = target.dataset.subject;
        if (sub) store.openSubject(sub);
        break;
      }

      case 'open-practice': {
        store.setScreen('screen-practice-hub');
        break;
      }

      case 'open-skills': {
        store.setScreen('screen-analytics');
        break;
      }

      case 'open-badges': {
        store.setScreen('screen-badges');
        break;
      }

      // Step 1: Open Theory / Summary
      case 'start-lesson': {
        const lessonId = target.dataset.lessonId;
        if (lessonId) openLessonStep1(lessonId);
        break;
      }

      // Step 2: Proceed from Theory to Practice
      case 'start-quiz-from-summary': {
        if (pendingLesson) {
          launchQuiz(pendingLesson.id);
        } else {
          renderer.closeSummaryModal();
        }
        break;
      }

      // Review Theory inside Exercise Room
      case 'open-theory': {
        const session = quizEngine.getActiveSession();
        if (session && session.lessonInfo) {
          renderer.renderSummaryModal(session.lessonInfo, true);
        }
        break;
      }

      case 'close-summary':
      case 'resume-quiz': {
        renderer.closeSummaryModal();
        break;
      }

      case 'select-choice': {
        const session = quizEngine.getActiveSession();
        if (session && !session.isAnswered && !session.isRevealed) {
          session.selectChoice(target.dataset.id);
          session.save();
          renderer.highlightSelectedChoice(target);
        }
        break;
      }

      case 'check-answer': {
        handleCheckAnswer();
        break;
      }

      case 'next-question': {
        handleNextQuestion();
        break;
      }

      // Accessibility Toolbar toggle
      case 'toggle-accessibility-menu': {
        renderer.toggleA11yMenu();
        break;
      }

      // TTS: Read prompt aloud
      case 'speak-prompt': {
        const session = quizEngine.getActiveSession();
        if (session) {
          const q = session.getCurrentQuestion();
          if (q) renderer.speakPrompt(q.prompt, session.lessonInfo.subjectKey);
        }
        break;
      }

      // Finish completion modal
      case 'finish-completion-to-skills': {
        renderer.closeCompletionModal();
        store.setScreen('screen-analytics');
        break;
      }

      case 'finish-completion-to-home': {
        renderer.closeCompletionModal();
        store.setScreen('screen-home');
        break;
      }

      case 'next-lesson': {
        const session = quizEngine.getActiveSession();
        const next = session?.isFinished && nextLesson(session);
        if (!next) return;
        renderer.closeCompletionModal();
        store.openSubject(session.lessonInfo.subjectKey);
        openLessonStep1(next.id);
        break;
      }

      case 'restart-lesson': {
        const session = quizEngine.getActiveSession();
        if (!session?.isFinished) return;
        renderer.closeCompletionModal();
        launchQuiz(session.lessonId);
        break;
      }

      default:
        break;
    }
  });

  document.getElementById('modal-summary').addEventListener('cancel', cancelGradeChange);
  document.getElementById('modal-completion').addEventListener('cancel', () => store.setScreen('screen-home'));
  document.body.addEventListener('keydown', (e) => {
    if (e.isComposing) return;
    const radio = e.target.closest('.profile-card[role="radio"]');
    if (radio && ['Enter', ' ', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
      e.preventDefault();
      const offset = ['ArrowLeft', 'ArrowUp'].includes(e.key) ? -1 : (e.key.startsWith('Arrow') ? 1 : 0);
      const grade = 3 + ((Number(radio.dataset.grade) - 3 + offset + 3) % 3);
      changeGrade(grade).then(() => {
        const current = store.getState();
        if (current.currentScreen === 'screen-start' && current.studentGrade === grade) {
          document.getElementById(`grade-card-${grade}`).focus();
        }
      });
      return;
    }
    const card = e.target.closest('[role="button"][data-action]');
    if (card && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      card.click();
      return;
    }

    const a11yMenu = document.getElementById('accessibility-menu');
    if (e.key === 'Escape' && !a11yMenu.hidden && !document.querySelector('dialog[open]')) {
      renderer.toggleA11yMenu();
      document.getElementById('btn-accessibility-toggle').focus();
    }
    if (e.key === 'Enter') {
      const activeInput = document.getElementById('ex-input-field');
      if (activeInput && document.activeElement === activeInput) {
        e.preventDefault();
        handleCheckAnswer();
        return;
      }

    }
  });
}

/**
 * Setup student name input listener in top header
 */
function setupStudentNameInput() {
  const nameInput = document.getElementById('header-student-name-input');
  if (!nameInput) return;

  let isComposing = false;
  nameInput.addEventListener('compositionstart', () => {
    isComposing = true;
  });
  nameInput.addEventListener('compositionend', () => {
    isComposing = false;
    store.setStudentName(nameInput.value);
  });
  nameInput.addEventListener('input', () => {
    if (!isComposing) {
      store.setStudentName(nameInput.value);
    }
  });
  nameInput.addEventListener('change', () => {
    store.setStudentName(nameInput.value);
  });
  nameInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      store.setStudentName(nameInput.value);
      nameInput.blur();
    }
  });
}

/**
 * Initialize application on DOM ready
 */
function initApp() {
  // Register state subscriber
  store.subscribe(handleStateChange);

  // Setup Event Delegation, Accessibility Toolbar & Name Input
  setupEventDelegation();
  setupAccessibilityControls();
  setupStudentNameInput();

  // Apply saved accessibility preferences
  renderer.applyA11ySettings();

  // Update Login Streak
  store.updateStreak();

  handleStateChange(store.getState(), 'INIT');
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initApp);
} else {
  initApp();
}
