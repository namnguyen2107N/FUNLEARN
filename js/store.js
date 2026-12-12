/**
 * ========================================================
 * FUNLEARN - HỌC VUI MỖI NGÀY
 * Central Store & State Management (store.js)
 * Single Source of Truth + Reactive Subscriptions + localStorage
 * Tích hợp theo dõi Kỹ Năng (skillStats) & SGK Kết nối tri thức
 * Tích hợp Báo cáo Phụ huynh & Quản lý đề bài tùy chỉnh
 * ========================================================
 */

const STORAGE_KEY = 'funlearn_app_state_v3';
const CUSTOM_DATA_KEY = 'funlearn_custom_curriculum_v1';

// In-memory cache for lazy-loaded grade JSON data
const gradeDataCache = new Map();
const pendingGradeData = new Map();

/**
 * Lazy load and cache grade data from JSON (hỗ trợ GitHub Pages relative paths)
 * @param {number} grade
 * @returns {Promise<object>}
 */
export async function fetchGradeData(grade) {
  const g = Number(grade) || 3;
  if (gradeDataCache.has(g)) {
    return gradeDataCache.get(g);
  }
  if (!pendingGradeData.has(g)) {
    pendingGradeData.set(g, loadGradeData(g).finally(() => pendingGradeData.delete(g)));
  }
  return pendingGradeData.get(g);
}

async function loadGradeData(grade) {
  const response = await fetch(new URL(`../data/grade${grade}.json`, import.meta.url));
  if (!response.ok) {
    throw new Error(`Failed to load grade ${grade}: HTTP ${response.status}`);
  }
  const data = await response.json();
  if (data.grade !== grade || !data.subjects || !data.questionBank) {
    throw new Error(`Invalid curriculum for grade ${grade}`);
  }

  mergeCustomDataIntoGrade(grade, data);
  gradeDataCache.set(grade, data);
  return data;
}

function localDateKey() {
  const date = new Date();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

function createHistory() {
  return {
    totalAnswered: 0,
    totalCorrect: 0,
    firstTryCorrect: 0,
    firstAttempts: 0,
    stars: 0,
    bySubject: {
      toan: { correct: 0, total: 0 },
      'tieng-viet': { correct: 0, total: 0 },
      'tieng-anh': { correct: 0, total: 0 }
    }
  };
}

/**
 * Merge user-imported custom questions into loaded grade data
 * @param {number} grade
 * @param {object} gradeData
 */
function mergeCustomDataIntoGrade(grade, gradeData) {
  try {
    const raw = localStorage.getItem(`${CUSTOM_DATA_KEY}_g${grade}`);
    if (!raw) return;
    const custom = JSON.parse(raw);

    // Merge custom lessons into subjects
    if (custom.lessons && Array.isArray(custom.lessons)) {
      custom.lessons.forEach(cLes => {
        const subjKey = cLes.subjectKey || 'toan';
        if (gradeData.subjects && gradeData.subjects[subjKey]) {
          const exists = gradeData.subjects[subjKey].lessons.some(l => l.id === cLes.id);
          if (!exists) {
            gradeData.subjects[subjKey].lessons.unshift(cLes);
          }
        }
        if (cLes.questions) {
          gradeData.questionBank[cLes.id] = cLes.questions;
        }
      });
    }

    // Merge custom question bank
    if (custom.questionBank) {
      Object.assign(gradeData.questionBank, custom.questionBank);
    }
  } catch (e) {
    console.warn('[Store] Could not merge custom curriculum data:', e);
  }
}

// Initial state definition
function createInitialState() {
  return {
    isLoggedIn: false,
    studentGrade: 3,
    studentName: '',
    studentAvatar: '🌱',
    stars: 0,
    streakDays: 1,
    lastVisitDate: localDateKey(),
    currentScreen: 'screen-start',
    activeSubject: 'toan',
    completedLessons: [],
    skillsStats: {}, // { [skillTag]: { correct: number, total: number, attempts: number } }
    history: createHistory(),
    historyByGrade: {}
  };
}

// Load persisted state from localStorage
function loadPersistedState() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return createInitialState();
    const parsed = JSON.parse(saved);
    const initial = createInitialState();
    const cleanedName = /^Khối Lớp [345]$/.test(parsed.studentName || '') ? '' : (parsed.studentName || '');
    return {
      ...initial,
      ...parsed,
      studentGrade: [3, 4, 5].includes(Number(parsed.studentGrade)) ? Number(parsed.studentGrade) : 3,
      currentScreen: parsed.isLoggedIn ? 'screen-home' : 'screen-start',
      studentName: cleanedName,
      historyByGrade: parsed.historyByGrade ?? {},
      skillsStats: {
        ...(initial.skillsStats || {}),
        ...(parsed.skillsStats || {})
      },
      history: {
        ...initial.history,
        ...parsed.history,
        bySubject: { ...initial.history.bySubject, ...parsed.history?.bySubject }
      }
    };
  } catch (e) {
    console.warn('[Store] Could not read localStorage, fallback to initial state', e);
    return createInitialState();
  }
}

// Save state to localStorage
function saveStateToStorage(state) {
  try {
    const toSave = {
      isLoggedIn: state.isLoggedIn,
      studentGrade: state.studentGrade,
      studentName: state.studentName,
      studentAvatar: state.studentAvatar,
      stars: state.stars,
      streakDays: state.streakDays,
      lastVisitDate: state.lastVisitDate,
      completedLessons: state.completedLessons,
      skillsStats: state.skillsStats,
      history: state.history,
      historyByGrade: state.historyByGrade
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(toSave));
  } catch (e) {
    console.warn('[Store] Failed to persist state to localStorage', e);
  }
}

// Internal State & Subscribers
let state = loadPersistedState();
const listeners = new Set();

/**
 * Subscribe to state changes
 * @param {Function} listener
 * @returns {Function} Unsubscribe function
 */
export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * Notify all listeners of a state change
 * @param {string} event
 * @param {any} payload
 */
function notify(event, payload = {}, persist = true) {
  if (persist) saveStateToStorage(state);
  for (const listener of listeners) {
    try {
      listener(state, event, payload);
    } catch (err) {
      console.error('[Store] Error in listener callback:', err);
    }
  }
}

/**
 * Get a read-only snapshot of the current state
 * @returns {object}
 */
export function getState() {
  return { ...state };
}

/**
 * Check and update login streak based on calendar date
 */
export function updateStreak() {
  const today = localDateKey();
  const lastDate = state.lastVisitDate;

  if (lastDate !== today) {
    const prev = new Date(lastDate);
    const curr = new Date(today);
    const diffDays = Math.round((curr - prev) / (1000 * 60 * 60 * 24));

    if (diffDays === 1) {
      state.streakDays += 1;
    } else if (diffDays > 1) {
      state.streakDays = 1;
    }
    state.lastVisitDate = today;
    notify('STREAK_UPDATED', { streakDays: state.streakDays });
  }
}

/**
 * Select/change student grade (Grade 3, 4, 5)
 * @param {number} gradeNum
 */
export function setGrade(gradeNum) {
  const g = Number(gradeNum);
  if (![3, 4, 5].includes(g) || g === state.studentGrade) return;

  state.studentGrade = g;
  state.studentAvatar = g === 3 ? '🌱' : (g === 4 ? '🌿' : '🌟');
  if (state.currentScreen === 'screen-exercise-room') {
    state.currentScreen = 'screen-practice-hub';
  }

  notify('GRADE_CHANGED', { grade: g });
}

/**
 * Update student display name
 * @param {string} name
 */
export function setStudentName(name) {
  const normalized = String(name || '').trim().slice(0, 30);
  if (state.studentName === normalized) return;
  state.studentName = normalized;
  notify('NAME_CHANGED', { studentName: normalized });
}

export function login() {
  state.isLoggedIn = true;
  state.currentScreen = 'screen-home';
  notify('AUTH_LOGIN');
}

export function logout() {
  state.isLoggedIn = false;
  state.currentScreen = 'screen-start';
  notify('AUTH_LOGOUT');
}

export function setScreen(screenId) {
  state.currentScreen = screenId;
  notify('SCREEN_CHANGED', { screenId }, false);
}

export function openSubject(subjectKey) {
  state.activeSubject = subjectKey;
  setScreen('screen-subject-detail');
}

/**
 * Record answer attempt and update skill stats
 * @param {object} param0
 */
export function recordAnswer({ subjectKey, skillTag, isCorrect, firstTry, starsEarned = 0 }) {
  const gradeHistory = state.historyByGrade[state.studentGrade] ??= createHistory();
  for (const history of [state.history, gradeHistory]) {
    history.totalAnswered += 1;
    if (firstTry) history.firstAttempts += 1;
    if (isCorrect) {
      history.totalCorrect += 1;
      if (firstTry) history.firstTryCorrect += 1;
      history.stars += starsEarned;
    }

    if (Object.hasOwn(history.bySubject, subjectKey)) {
      history.bySubject[subjectKey].total += 1;
      if (isCorrect) history.bySubject[subjectKey].correct += 1;
    }
  }
  state.stars += starsEarned;

  // Update skill-specific metrics
  if (skillTag) {
    const key = `${state.studentGrade}:${skillTag}`;
    const stats = state.skillsStats[key] ??= { correct: 0, total: 0, attempts: 0 };
    stats.total += 1;
    stats.attempts += 1;
    if (isCorrect) stats.correct += 1;
  }

  notify('ANSWER_RECORDED', { isCorrect, firstTry, skillTag });
}

/**
 * Mark a lesson as completed
 * @param {string} lessonId
 */
export function markLessonCompleted(lessonId) {
  if (!state.completedLessons.includes(lessonId)) {
    state.completedLessons.push(lessonId);
    notify('LESSON_COMPLETED', { lessonId });
  }
}

/**
 * Compute the 4 badge statuses based on real student metrics
 * @returns {Array<object>}
 */
export function getBadgesStatus() {
  const starsCount = state.stars;
  const completedCount = state.completedLessons.length;
  const firstTryCount = state.history.firstTryCorrect;

  const hasCompletedTV = state.completedLessons.some(id => id.startsWith('tv-'));
  const hasCompletedEng = state.completedLessons.some(id => id.startsWith('eng-'));
  const readerCount = (hasCompletedTV ? 1 : 0) + (hasCompletedEng ? 1 : 0);

  return [
    {
      id: 'badge-star',
      name: 'Ngôi Sao',
      icon: '⭐',
      target: 30,
      current: Math.min(starsCount, 30),
      isUnlocked: starsCount >= 30,
      conditionText: 'Tích lũy 30 ⭐ học tập',
      progressText: `${Math.min(starsCount, 30)}/30 ⭐`
    },
    {
      id: 'badge-warrior',
      name: 'Chiến Binh',
      icon: '🛡️',
      target: 3,
      current: Math.min(completedCount, 3),
      isUnlocked: completedCount >= 3,
      conditionText: 'Hoàn thành 3 bài học',
      progressText: `${Math.min(completedCount, 3)}/3 bài`
    },
    {
      id: 'badge-thinker',
      name: 'Nhà Tư Duy',
      icon: '🧠',
      target: 5,
      current: Math.min(firstTryCount, 5),
      isUnlocked: firstTryCount >= 5,
      conditionText: 'Đúng ngay lần đầu 5 câu',
      progressText: `${Math.min(firstTryCount, 5)}/5 câu`
    },
    {
      id: 'badge-reader',
      name: 'Bạn Đọc Chăm',
      icon: '📚',
      target: 2,
      current: readerCount,
      isUnlocked: readerCount >= 2,
      conditionText: 'Học 1 bài Tiếng Việt & 1 bài Tiếng Anh',
      progressText: `${readerCount}/2 môn`
    }
  ];
}

/**
 * Get dynamic Skills Analysis for the current grade
 * Merges curriculum defaults with real student performance
 * @param {number} grade
 * @param {object} gradeData
 * @returns {object} { mastered: Array, needsReview: Array }
 */
export function getSkillsAnalysis(grade, gradeData) {
  if (!gradeData || !gradeData.skills) {
    return { mastered: [], needsReview: [] };
  }

  const defaultMastered = gradeData.skills.mastered || [];
  const defaultNeedsReview = gradeData.skills.needsReview || [];

  const enrichedNeedsReview = defaultNeedsReview.map(item => {
    const legacy = Object.hasOwn(state.skillsStats, item.skillTag) ? state.skillsStats[item.skillTag] : null;
    const recent = state.skillsStats[`${grade}:${item.skillTag}`];
    const total = (legacy?.total ?? 0) + (recent?.total ?? 0);
    const correct = (legacy?.correct ?? 0) + (recent?.correct ?? 0);
    let accuracy = null;
    if (total > 0) {
      accuracy = Math.round((correct / total) * 100);
    }
    return {
      ...item,
      accuracy,
      attempts: (legacy?.attempts ?? 0) + (recent?.attempts ?? 0)
    };
  });

  return {
    mastered: defaultMastered,
    needsReview: enrichedNeedsReview
  };
}

/**
 * Compile detailed Parent & Teacher Progress Report
 * @param {number} grade
 * @param {object} gradeData
 * @returns {object}
 */
export function getParentReportData(grade, gradeData) {
  const g = Number(grade) || state.studentGrade;
  const history = state.historyByGrade[g] ?? createHistory();
  const total = history.totalAnswered || 0;
  const correct = history.totalCorrect || 0;
  const firstTry = history.firstTryCorrect || 0;

  const firstTryRate = history.firstAttempts > 0 ? Math.round((firstTry / history.firstAttempts) * 100) : 0;
  const overallRate = total > 0 ? Math.round((correct / total) * 100) : 0;

  const analysis = getSkillsAnalysis(g, gradeData);

  return {
    studentName: state.studentName,
    grade: g,
    reportDate: new Date().toLocaleDateString('vi-VN', { year: 'numeric', month: 'long', day: 'numeric' }),
    stars: history.stars,
    hasLegacyHistory: state.history.totalAnswered > Object.values(state.historyByGrade).reduce((sum, item) => sum + item.totalAnswered, 0),
    streakDays: state.streakDays,
    totalAnswered: total,
    totalCorrect: correct,
    firstTryCorrect: firstTry,
    firstTryRate,
    overallRate,
    bySubject: {
      toan: { ...history.bySubject.toan, rate: history.bySubject.toan.total > 0 ? Math.round((history.bySubject.toan.correct / history.bySubject.toan.total) * 100) : 0 },
      'tieng-viet': { ...history.bySubject['tieng-viet'], rate: history.bySubject['tieng-viet'].total > 0 ? Math.round((history.bySubject['tieng-viet'].correct / history.bySubject['tieng-viet'].total) * 100) : 0 },
      'tieng-anh': { ...history.bySubject['tieng-anh'], rate: history.bySubject['tieng-anh'].total > 0 ? Math.round((history.bySubject['tieng-anh'].correct / history.bySubject['tieng-anh'].total) * 100) : 0 }
    },
    masteredSkills: analysis.mastered,
    needsReviewSkills: analysis.needsReview
  };
}

/**
 * Import custom JSON curriculum / questions for teachers
 * @param {number} grade
 * @param {string|object} jsonInput
 * @returns {object} { success: boolean, message: string, importedCount: number }
 */
export function importCustomQuizJSON(grade, jsonInput) {
  const g = Number(grade) || state.studentGrade;
  let parsed = null;

  try {
    parsed = typeof jsonInput === 'string' ? JSON.parse(jsonInput) : jsonInput;
  } catch (err) {
    return { success: false, message: 'Định dạng JSON không hợp lệ! Vui lòng kiểm tra lại cú pháp.', importedCount: 0 };
  }

  if (!parsed || typeof parsed !== 'object') {
    return { success: false, message: 'Dữ liệu JSON rỗng hoặc không đúng chuẩn Object!', importedCount: 0 };
  }

  let count = 0;
  const existingGradeData = gradeDataCache.get(g);
  const fail = message => ({ success: false, message, importedCount: 0 });
  const storageFailure = 'Không lưu được đề trên trình duyệt này. Vui lòng kiểm tra dung lượng và quyền lưu trữ.';

  // Schema 1: Full curriculum or questions array
  if (Array.isArray(parsed.questions)) {
    if (!isValidQuestionSet(parsed.questions)) {
      return fail('Mỗi câu cần có đề bài và đáp án phù hợp với dạng câu hỏi. Hãy kiểm tra lại tệp JSON.');
    }
    const customId = `custom-les-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const title = typeof parsed.title === 'string' && parsed.title.trim() ? parsed.title.trim() : 'Bài tập mở rộng giáo viên giao';
    const summary = parsed.summaryCard;
    const newLesson = {
      id: customId,
      code: 'Tùy chỉnh',
      title,
      lessonTitle: title,
      skillTag: typeof parsed.skillTag === 'string' ? parsed.skillTag : `custom-g${g}`,
      status: 'ready',
      summaryCard: Array.isArray(summary?.keyPoints) && summary.keyPoints.every(point => typeof point === 'string') ? summary : {
        title: 'Ghi nhớ bài học',
        keyPoints: ['Đọc kĩ yêu cầu đề bài.', 'Vận dụng kiến thức để giải.'],
        example: 'Ví dụ bài tập giáo viên giao.'
      },
      questions: parsed.questions
    };

    if (!saveCustomToStorage(g, { lessons: [newLesson] })) return fail(storageFailure);
    if (existingGradeData) {
      existingGradeData.subjects.toan.lessons.unshift(newLesson);
      existingGradeData.questionBank[customId] = parsed.questions;
    }

    count = parsed.questions.length;

  } else if (parsed.questionBank && typeof parsed.questionBank === 'object' && !Array.isArray(parsed.questionBank)) {
    if (!existingGradeData) return fail('Hãy tải báo cáo của khối lớp trước khi cập nhật ngân hàng câu hỏi.');
    const entries = Object.entries(parsed.questionBank);
    if (!entries.length || entries.some(([id, questions]) => !Object.hasOwn(existingGradeData.questionBank, id) || !isValidQuestionSet(questions))) {
      return fail('Ngân hàng câu hỏi cần dùng mã bài của khối lớp đang chọn và chứa các câu hỏi hợp lệ.');
    }
    if (!saveCustomToStorage(g, { questionBank: parsed.questionBank })) return fail(storageFailure);
    Object.assign(existingGradeData.questionBank, parsed.questionBank);
    count = entries.reduce((sum, [, questions]) => sum + questions.length, 0);
  } else {
    return { success: false, message: 'Không tìm thấy mảng "questions" hoặc đối tượng "questionBank" trong tệp JSON!', importedCount: 0 };
  }

  notify('CUSTOM_JSON_IMPORTED', { grade: g, count });
  return { success: true, message: `Nhập thành công ${count} câu hỏi vào Khối Lớp ${g}!`, importedCount: count };
}

function isValidQuestionSet(questions) {
  const isText = value => typeof value === 'string' && value.trim().length > 0;
  const uniqueIds = items => items.every(item => isText(item?.id)) && new Set(items.map(item => item.id)).size === items.length;
  return Array.isArray(questions) && questions.length > 0 && questions.every(question => {
    if (!isText(question?.prompt)) return false;
    const answer = question.correct ?? question.answer;
    switch (question.type || 'choice') {
      case 'match':
        return Array.isArray(question.pairs) && question.pairs.length > 1 && uniqueIds(question.pairs) &&
          question.pairs.every(pair => isText(pair.left) && isText(pair.right));
      case 'input':
      case 'fill':
        return isText(answer) || Number.isFinite(answer);
      case 'choice':
      case 'mcq':
      case 'true_false':
      case 'tf':
        return Array.isArray(question.options) && question.options.length > 1 && uniqueIds(question.options) &&
          question.options.every(option => isText(option.text) || Number.isFinite(option.text)) &&
          question.options.some(option => option.id.toUpperCase() === String(answer).trim().toUpperCase());
      default:
        return false;
    }
  });
}

function saveCustomToStorage(grade, data) {
  try {
    const key = `${CUSTOM_DATA_KEY}_g${grade}`;
    const existing = JSON.parse(localStorage.getItem(key) || '{"lessons":[],"questionBank":{}}');
    if (data.lessons) existing.lessons.push(...data.lessons);
    if (data.questionBank) Object.assign(existing.questionBank, data.questionBank);
    localStorage.setItem(key, JSON.stringify(existing));
    return true;
  } catch (e) {
    console.warn('[Store] Could not save custom JSON to localStorage:', e);
    return false;
  }
}

/**
 * Reset all student progress to default initial state
 */
export function resetAllProgress() {
  const { studentGrade, studentAvatar, studentName, isLoggedIn, currentScreen, activeSubject } = state;
  state = { ...createInitialState(), studentGrade, studentAvatar, studentName, isLoggedIn, currentScreen, activeSubject };
  notify('PROGRESS_RESET');
}
