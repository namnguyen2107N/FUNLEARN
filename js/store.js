/**
 * ========================================================
 * FUNLEARN - HỌC VUI MỖI NGÀY
 * Central Store & State Management (store.js)
 * Single Source of Truth + Reactive Subscriptions + localStorage
 * ========================================================
 */

const LEGACY_KEY = 'funlearn_app_state_v3';
let progressKey = null;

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
  const url = new URL(`../data/grade${grade}.json`, import.meta.url);
  url.search = new URL(import.meta.url).search;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to load grade ${grade}: HTTP ${response.status}`);
  }
  const data = await response.json();
  if (data.grade !== grade || !data.version || !data.questionBank ||
      !['toan', 'tieng-viet', 'tieng-anh'].every(key => {
        const lessons = data.subjects?.[key]?.lessons;
        return Array.isArray(lessons) && lessons.length && lessons.every(lesson =>
          lesson.id.includes(`-g${grade}-`) && lesson.topicId && Array.isArray(data.questionBank[lesson.id]) && data.questionBank[lesson.id].length);
      })) {
    throw new Error(`Invalid curriculum for grade ${grade}`);
  }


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
    bySubject: {
      toan: { correct: 0, total: 0 },
      'tieng-viet': { correct: 0, total: 0 },
      'tieng-anh': { correct: 0, total: 0 }
    }
  };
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
    orderedLessons: {},
    sessions: {},
    activeLesson: null,
    history: createHistory(),
    historyByGrade: {}
  };
}

// A visit starts signed out. Only load progress once the learner provides a name.
function normalizeName(value) {
  return String(value ?? '').normalize('NFC').trim().replace(/\s+/gu, ' ');
}

function nameKey(name) {
  return normalizeName(name).toLocaleLowerCase('vi');
}

function loadProgress(key, name) {
  try {
    let saved = localStorage.getItem(key);
    if (!saved) {
      const legacy = JSON.parse(localStorage.getItem(LEGACY_KEY) || 'null');
      if (nameKey(legacy?.studentName) !== nameKey(name)) return {};
      saved = JSON.stringify(legacy);
    }
    const parsed = JSON.parse(saved);
    const initial = createInitialState();
    const sessions = {};
    for (const [id, run] of Object.entries(parsed.sessions ?? {})) {
      if (!Array.isArray(run?.rewards)) continue;
      // Keep correctness and resume position. Old answers never earn stars again.
      const previousAnswers = run.rewards.filter(value => value !== null).length;
      sessions[id] = { ...run, previousAnswers };
    }
    return {
      sessions,
      streakDays: parsed.streakDays ?? initial.streakDays,
      lastVisitDate: parsed.lastVisitDate ?? initial.lastVisitDate,
      completedLessons: Array.isArray(parsed.completedLessons) ? parsed.completedLessons.filter(id => typeof id === 'string') : [],
      orderedLessons: parsed.orderedLessons && typeof parsed.orderedLessons === 'object' && !Array.isArray(parsed.orderedLessons) ? parsed.orderedLessons : {},
      historyByGrade: parsed.historyByGrade ?? {},
      history: {
        ...initial.history,
        ...parsed.history,
        bySubject: { ...initial.history.bySubject, ...parsed.history?.bySubject }
      }
    };
  } catch (e) {
    console.warn('[Store] Could not read progress', e);
    return {};
  }
}

function saveStateToStorage(state) {
  if (!state.isLoggedIn || !progressKey) return;
  try {
    const { streakDays, lastVisitDate, completedLessons, orderedLessons, sessions, history, historyByGrade } = state;
    localStorage.setItem(progressKey, JSON.stringify({
      streakDays, lastVisitDate, completedLessons, orderedLessons, sessions, history, historyByGrade
    }));
  } catch (e) {
    const notice = globalThis.document?.getElementById('storage-warning');
    if (notice) notice.hidden = false;
    console.warn('[Store] Failed to persist state to localStorage', e);
  }
}

// Internal State & Subscribers
let state = createInitialState();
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

// Lesson IDs include the grade and subject. Import only a continuous prefix
// from older profiles, keeping the full completion history for badges.
export function lessonPath(subject) {
  const lessons = subject.lessons;
  const key = lessons[0].id;
  const saved = state.orderedLessons[key];
  const firstGap = lessons.findIndex(({ id }, i) => Array.isArray(saved)
    ? saved[i] !== id : !state.completedLessons.includes(id));
  const count = firstGap < 0 ? lessons.length : firstGap;
  return { key, count, current: lessons[count] };
}

export function canStartLesson(subject, id) {
  const index = subject.lessons.findIndex(lesson => lesson.id === id);
  return index >= 0 && index <= lessonPath(subject).count &&
    ['ready', 'in_progress'].includes(subject.lessons[index].status);
}

// Match by subject and explicit curriculum topics, never by week or array index.
export function findTopicLesson(data, source) {
  const subject = data.subjects[source.subjectKey];
  const lessons = subject?.lessons ?? [];
  const topics = new Set([source.topicId, ...(source.relatedTopics ?? [])]);
  const matches = lessons.filter(lesson =>
    [lesson.topicId, ...(lesson.relatedTopics ?? [])].some(topic => topics.has(topic))
  );
  const available = matches.filter(lesson => canStartLesson(subject, lesson.id));
  const progress = available.map(lesson => ({ lesson, run: getLessonProgress(data, lesson.id) }));
  const unfinished = progress.filter(item => item.run && !item.run.isFinished);
  unfinished.sort((a, b) => (b.run.updatedAt ?? 0) - (a.run.updatedAt ?? 0));
  return unfinished[0]?.lesson ?? available.find(item => item.topicId === source.topicId) ?? available[0] ?? matches[0];
}

// Commit the grade and its destination together only after the new curriculum loads.
export function setGrade(gradeNum, { screen = state.currentScreen, subjectKey = state.activeSubject, lessonId = null } = {}) {
  const g = Number(gradeNum);
  if (![3, 4, 5].includes(g) || g === state.studentGrade) return;
  if (screen === 'screen-exercise-room' && !lessonId) return;

  state.studentGrade = g;
  state.studentAvatar = g === 3 ? '🌱' : (g === 4 ? '🌿' : '🌟');
  state.activeSubject = subjectKey;
  state.activeLesson = lessonId;
  state.currentScreen = screen;
  notify('GRADE_CHANGED', { grade: g });
}

export async function login(value) {
  const name = normalizeName(value);
  if (state.isLoggedIn || name.length > 60 ||
      !/^\p{L}[\p{L}\p{M}'’-]*(?: \p{L}[\p{L}\p{M}'’-]*)+$/u.test(name)) return false;

  let progress = {};
  try {
    // Use a local lookup key so full names are not written to browser storage.
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(nameKey(name)));
    progressKey = 'funlearn_progress_v4_' + Array.from(new Uint8Array(digest), n => n.toString(16).padStart(2, '0')).join('');
    progress = loadProgress(progressKey, name);
  } catch {
    progressKey = null;
    const warning = globalThis.document?.getElementById('storage-warning');
    if (warning) warning.hidden = false;
  }
  state = {
    ...createInitialState(), ...progress,
    studentGrade: state.studentGrade, studentAvatar: state.studentAvatar,
    studentName: name, isLoggedIn: true, currentScreen: 'screen-home'
  };
  updateStreak();
  notify('AUTH_LOGIN');
  return true;
}

export function logout() {
  progressKey = null;
  state = createInitialState();
  notify('AUTH_LOGOUT');
}

export function setScreen(screenId) {
  if (!state.isLoggedIn) return;
  if (screenId !== 'screen-exercise-room') state.activeLesson = null;
  state.currentScreen = screenId;
  notify('SCREEN_CHANGED', { screenId });
}

export function openSubject(subjectKey) {
  state.activeSubject = subjectKey;
  setScreen('screen-subject-detail');
}

// Store the reward and the corresponding question state in one localStorage write.
export function saveSession(snapshot, course, answer = null) {
  const { grade, lessonId, subjectKey, isFinished } = snapshot;
  if (!state.isLoggedIn || grade !== state.studentGrade || !canStartLesson(course, lessonId)) return;
  state.activeLesson = lessonId;
  state.activeSubject = subjectKey;
  state.sessions[lessonId] = snapshot;
  if (isFinished) {
    const { key, current, count } = lessonPath(course);
    if (current?.id === lessonId) {
      state.orderedLessons[key] = course.lessons.slice(0, count + 1).map(lesson => lesson.id);
    }
    if (!state.completedLessons.includes(lessonId)) state.completedLessons.push(lessonId);
  }
  if (!answer) {
    saveStateToStorage(state);
    return;
  }

  const { isCorrect, firstTry, starsEarned } = answer;
  const gradeHistory = state.historyByGrade[grade] ??= createHistory();
  for (const history of [state.history, gradeHistory]) {
    const subject = history.bySubject[subjectKey];
    if (firstTry) {
      history.totalAnswered++;
      history.firstAttempts++;
      subject.total++;
    }
    if (isCorrect) {
      history.totalCorrect++;
      subject.correct++;
      if (firstTry) history.firstTryCorrect++;
    }
  }
  if (isCorrect) state.stars += starsEarned;
  notify('ANSWER_RECORDED');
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
      conditionText: 'Đạt 30 ⭐ trong lần học này',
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

// Only the latest run of each lesson is shown in the learner's progress view.
export function getLessonProgress(gradeData, lessonId) {
  const run = state.sessions[lessonId];
  const questions = gradeData.questionBank[lessonId];
  if (!run || run.grade !== gradeData.grade || run.version !== gradeData.version ||
      !gradeData.subjects[run.subjectKey]?.lessons?.some(lesson => lesson.id === lessonId) ||
      run.lessonId !== lessonId || !Array.isArray(run.rewards) || run.rewards.length !== questions?.length ||
      !Number.isInteger(run.currentIndex) || !questions[run.currentIndex] ||
      !Number.isInteger(run.attempts) || run.attempts < 0 || run.attempts > 3 ||
      !Array.isArray(run.disabledOptions) || typeof run.inputValue !== 'string' ||
      !run.rewards.every((reward, index) => {
        if (index > run.currentIndex) return reward === null;
        if (index === run.currentIndex && reward === null) return !run.isFinished && run.attempts < 3;
        return [0, 5, 10].includes(reward);
      })) return null;
  if (run.rightOrder) {
    const pairs = questions[run.currentIndex].pairs;
    if (!Array.isArray(run.rightOrder) || run.rightOrder.length !== pairs?.length ||
        !pairs.every(pair => run.rightOrder.includes(pair.id))) return null;
  }
  return run;
}
