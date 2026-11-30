
/* =========================================================
   VIDYA PATHSHALA
   Complete Application JavaScript
   Karnataka Learning Companion | Classes 1–10
   ========================================================= */


/* ---------- 1. APPLICATION STATE ---------- */

let chapters = [];
let allFormulas = [];
let deck = [];
let deckIndex = 0;
let mastered = 0;
let subFilter = "all";

let selectedClass = "";
let selectedSubject = "";
let selectedChapterId = "";

let currentLang = localStorage.getItem("vp_lang_v1") || "en";

const STORAGE_KEYS = {
  lang: "vp_lang_v1",
  bookmarks: "vp_bookmarks_v1",
  completed: "vp_completed_v1",
  quizHistory: "vp_quiz_history_v1"
};

let bookmarks = JSON.parse(localStorage.getItem(STORAGE_KEYS.bookmarks) || "[]");
let completed = JSON.parse(localStorage.getItem(STORAGE_KEYS.completed) || "[]");
let quizHistory = JSON.parse(localStorage.getItem(STORAGE_KEYS.quizHistory) || "[]");

let currentGame = null;
let gameQuestions = [];
let gameIndex = 0;
let gameScore = 0;
let memoryCards = [];
let memoryFirst = null;
let memoryLocked = false;


/* ---------- 2. GENERAL HELPERS ---------- */

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function saveState() {
  localStorage.setItem(STORAGE_KEYS.lang, currentLang);
  localStorage.setItem(STORAGE_KEYS.bookmarks, JSON.stringify(bookmarks));
  localStorage.setItem(STORAGE_KEYS.completed, JSON.stringify(completed));
  localStorage.setItem(STORAGE_KEYS.quizHistory, JSON.stringify(quizHistory));
}

function getValue(value) {
  if (value === null || value === undefined) return "";
  if (typeof value === "object" && !Array.isArray(value)) {
    return value[currentLang] || value.en || value.kn || "";
  }
  return value;
}

function pickText(field) {
  return getValue(field);
}

function pickList(field) {
  const value = getValue(field);
  return Array.isArray(value) ? value : [];
}

function getChapterId(chapter) {
  return String(chapter.id ?? `${chapter.class}-${chapter.subject}-${chapter.chapter_number}`);
}

function getClassValue(chapter) {
  return String(chapter.class ?? chapter.class_level ?? chapter.classLevel ?? "");
}

function getSubjectValue(chapter) {
  return String(getValue(chapter.subject) || "");
}

function getChapterTitle(chapter) {
  return String(getValue(chapter.chapter_title) || chapter.title || "Untitled Chapter");
}

function normalizeSubject(subject) {
  return String(subject || "").trim().toLowerCase();
}

function matchesClassFilter(chapter, classValue) {
  if (!classValue) return true;
  return getClassValue(chapter) === String(classValue);
}

function getTopicTitle(topic) {
  return getValue(topic.topic_title || topic.title || topic.name || "Topic");
}

function getTopicMaterial(topic) {
  return topic.learning_material || topic.content || {};
}

function getQuizItems(chapter) {
  return Array.isArray(chapter.quiz) ? chapter.quiz : [];
}

function getQuestionText(question) {
  return getValue(question.question || question.q || question.title || "");
}

function getQuestionOptions(question) {
  return pickList(question.options);
}

function getCorrectIndex(question) {
  if (Number.isInteger(question.correct_index)) return question.correct_index;

  if (Number.isInteger(question.answer)) return question.answer;

  if (typeof question.answer === "string") {
    const options = getQuestionOptions(question);
    const index = options.findIndex(option =>
      String(getValue(option)).trim().toLowerCase() === question.answer.trim().toLowerCase()
    );
    if (index >= 0) return index;
  }

  return 0;
}

function getExplanation(question) {
  return getValue(question.explanation || question.solution || "");
}

function showLoadError(message) {
  const container = document.getElementById("notesContainer");
  if (!container) return;

  container.innerHTML = `
    <div class="empty-state">
      <span>⚠️</span>
      <h3>Study materials could not be loaded</h3>
      <p>${escapeHtml(message)}</p>
      <p>Please check that study_data.json and formulas.json are in the correct folder.</p>
    </div>`;
}


/* ---------- 3. SPLASH SCREEN ---------- */

function hideSplashScreen() {
  const splash = document.getElementById("splashScreen");
  if (!splash) return;

  setTimeout(() => {
    splash.style.display = "none";
  }, 2200);
}


/* ---------- 4. LOAD STUDY DATA ---------- */

async function loadStudyChapters() {
  try {
    let response = await fetch("./study_data.json");

    if (!response.ok) {
      response = await fetch("./chapters.json");
    }

    if (!response.ok) {
      throw new Error("Could not find study_data.json or chapters.json.");
    }

    const data = await response.json();

    if (Array.isArray(data)) {
      chapters = data;
    } else if (Array.isArray(data.chapters)) {
      chapters = data.chapters;
    } else {
      throw new Error("The study data format is not recognised.");
    }

    return true;

  } catch (error) {
    console.error("Study data error:", error);
    throw error;
  }
}

async function loadData() {
  hideSplashScreen();

  try {
    await loadStudyChapters();

    try {
      const response = await fetch("./formulas.json");

      if (response.ok) {
        const formulaData = await response.json();
        allFormulas = Array.isArray(formulaData)
          ? formulaData
          : (Array.isArray(formulaData.formulas) ? formulaData.formulas : []);
      }
    } catch (error) {
      console.warn("Formula file unavailable:", error);
      allFormulas = [];
    }

    populateSubjects();
    populateChapters();

    resetDeck();
    updateProgress();
    updateDashboard();
    renderNotes();
    renderMyLearning();
    renderTextbookLibrary();
    loadQuizCentre();

  } catch (error) {
    showLoadError(error.message);
  }
}


/* ---------- 5. LANGUAGE ---------- */

function setLanguage(lang) {
  currentLang = lang === "kn" ? "kn" : "en";
  localStorage.setItem(STORAGE_KEYS.lang, currentLang);

  document.documentElement.lang = currentLang;

  const enButton = document.getElementById("langEnBtn");
  const knButton = document.getElementById("langKnBtn");

  if (enButton) enButton.classList.toggle("active", currentLang === "en");
  if (knButton) knButton.classList.toggle("active", currentLang === "kn");

  populateSubjects();
  populateChapters();
  renderNotes();
  renderMyLearning();
  updateDashboard();
  renderCard();
  loadQuizCentre();
  renderTextbookLibrary();
}


/* ---------- 6. VIEW NAVIGATION ---------- */

function showView(view) {
  const views = {
    home: "homeView",
    study: "studyView",
    textbooks: "textbooksView",
    quiz: "quizView",
    games: "gamesView",
    deck: "deckView",
    learning: "learningView"
  };

  Object.values(views).forEach(id => {
    const element = document.getElementById(id);
    if (element) element.classList.remove("active");
  });

  const target = document.getElementById(views[view]);

  if (target) target.classList.add("active");

  const navIds = {
    home: "navHome",
    study: "navStudy",
    textbooks: "navTextbooks",
    quiz: "navQuiz",
    games: "navGames",
    deck: "navDeck",
    learning: "navLearning"
  };

  Object.values(navIds).forEach(id => {
    const button = document.getElementById(id);
    if (button) button.classList.remove("active");
  });

  const activeButton = document.getElementById(navIds[view]);
  if (activeButton) activeButton.classList.add("active");

  if (view === "learning") renderMyLearning();
  if (view === "quiz") loadQuizCentre();
  if (view === "textbooks") renderTextbookLibrary();

  window.scrollTo({ top: 0, behavior: "smooth" });
}

function switchMode(mode) {
  showView(mode);
}


/* ---------- 7. DASHBOARD ---------- */

function updateDashboard() {
  const total = chapters.length;
  const saved = bookmarks.length;
  const done = completed.length;

  const completedCount = document.getElementById("homeCompletedCount");
  const savedCount = document.getElementById("homeSavedCount");
  const totalCount = document.getElementById("homeTotalCount");

  if (completedCount) completedCount.textContent = done;
  if (savedCount) savedCount.textContent = saved;
  if (totalCount) totalCount.textContent = total;
}

function updateProgress() {
  const percentage = chapters.length
    ? Math.round((completed.length / chapters.length) * 100)
    : 0;

  const progressText = document.getElementById("progressText");
  if (progressText) progressText.textContent = `${percentage}% Complete`;

  updateDashboard();
}


/* ---------- 8. STUDY FILTERS ---------- */

function populateSubjects() {
  const subjectSelect = document.getElementById("subjectSelect");
  if (!subjectSelect) return;

  const currentValue = subjectSelect.value || selectedSubject;

  const filtered = chapters.filter(chapter =>
    matchesClassFilter(chapter, selectedClass)
  );

  const subjects = [...new Set(filtered.map(getSubjectValue).filter(Boolean))].sort();

  subjectSelect.innerHTML = `<option value="">All Subjects</option>`;

  subjects.forEach(subject => {
    const option = document.createElement("option");
    option.value = subject;
    option.textContent = subject;
    subjectSelect.appendChild(option);
  });

  if (subjects.includes(currentValue)) {
    subjectSelect.value = currentValue;
    selectedSubject = currentValue;
  } else {
    selectedSubject = "";
    subjectSelect.value = "";
  }
}

function populateChapters() {
  const chapterSelect = document.getElementById("chapterSelect");
  if (!chapterSelect) return;

  const filtered = chapters.filter(chapter =>
    matchesClassFilter(chapter, selectedClass) &&
    (!selectedSubject || normalizeSubject(getSubjectValue(chapter)) === normalizeSubject(selectedSubject))
  );

  chapterSelect.innerHTML = `<option value="">All Chapters</option>`;

  filtered.forEach(chapter => {
    const option = document.createElement("option");
    option.value = getChapterId(chapter);
    option.textContent = getChapterTitle(chapter);
    chapterSelect.appendChild(option);
  });

  if (filtered.some(chapter => getChapterId(chapter) === selectedChapterId)) {
    chapterSelect.value = selectedChapterId;
  } else {
    selectedChapterId = "";
    chapterSelect.value = "";
  }
}

function onClassChange() {
  selectedClass = document.getElementById("classSelect").value;
  selectedSubject = "";
  selectedChapterId = "";

  populateSubjects();
  populateChapters();
  renderNotes();
  resetDeck();
}

function onSubjectChange() {
  selectedSubject = document.getElementById("subjectSelect").value;
  selectedChapterId = "";

  populateChapters();
  renderNotes();
  resetDeck();
}

function onChapterChange() {
  selectedChapterId = document.getElementById("chapterSelect").value;
  renderNotes();
}

function setSubFilter(mode) {
  subFilter = mode;

  document.querySelectorAll(".tab-btn").forEach(button => {
    button.classList.remove("active");
  });

  const buttons = [...document.querySelectorAll(".tab-btn")];
  const index = {
    all: 0,
    notes: 1,
    qa: 2,
    quiz: 3,
    saved: 4
  }[mode];

  if (buttons[index]) buttons[index].classList.add("active");

  renderNotes();
}


/* ---------- 9. BOOKMARKS AND COMPLETION ---------- */

function toggleBookmark(id) {
  id = String(id);

  if (bookmarks.includes(id)) {
    bookmarks = bookmarks.filter(item => item !== id);
  } else {
    bookmarks.push(id);
  }

  saveState();
  renderNotes();
  renderMyLearning();
  updateDashboard();
}

function toggleCompleted(id) {
  id = String(id);

  if (completed.includes(id)) {
    completed = completed.filter(item => item !== id);
  } else {
    completed.push(id);
  }

  saveState();
  renderNotes();
  renderMyLearning();
  updateProgress();
}


/* ---------- 10. VERIFICATION BADGES ---------- */

function getVerificationBadge(chapter) {
  const status = String(chapter.question_bank_status || "").toLowerCase();
  const translation = String(chapter.kannada_translation_status || "").toLowerCase();

  if (status.includes("verified") || status.includes("complete")) {
    return `<span class="verification-badge">✓ Question bank checked</span>`;
  }

  if (translation.includes("verified") || translation.includes("complete")) {
    return `<span class="verification-badge">✓ Translation checked</span>`;
  }

  return "";
}


/* ---------- 11. TOPIC RENDERING ---------- */

function renderTopicBlock(topic) {
  const material = getTopicMaterial(topic);
  const title = getTopicTitle(topic);

  let html = `
    <div class="topic-block">
      <h3>${escapeHtml(title)}</h3>`;

  const explanation = getValue(material.detailed_explanation || material.explanation || material.chapter_notes);

  if (explanation) {
    html += `<p>${escapeHtml(explanation)}</p>`;
  }

  const definitions = pickList(material.important_definitions);

  if (definitions.length) {
    html += `<h4>Important Definitions</h4><ul>`;

    definitions.forEach(item => {
      html += `<li><strong>${escapeHtml(getValue(item.term || item.title))}:</strong> ${escapeHtml(getValue(item.definition || item.description))}</li>`;
    });

    html += `</ul>`;
  }

  const keywords = pickList(material.important_keywords);

  if (keywords.length) {
    html += `<h4>Important Keywords</h4><ul>`;

    keywords.forEach(item => {
      html += `<li>${escapeHtml(getValue(item))}</li>`;
    });

    html += `</ul>`;
  }

  const examples = pickList(material.real_life_examples);

  if (examples.length) {
    html += `<h4>Real-life Examples</h4><ul>`;

    examples.forEach(item => {
      html += `<li>${escapeHtml(getValue(item))}</li>`;
    });

    html += `</ul>`;
  }

  const revision = pickList(material.revision_notes);

  if (revision.length) {
    html += `<h4>Revision Notes</h4><ul>`;

    revision.forEach(item => {
      html += `<li>${escapeHtml(getValue(item))}</li>`;
    });

    html += `</ul>`;
  }

  const exercises = pickList(material.practice_exercises);

  if (exercises.length) {
    html += `<h4>Practice Exercises</h4>`;

    exercises.forEach(item => {
      html += `
        <div class="qa-item">
          <strong>${escapeHtml(getValue(item.prompt || item.question))}</strong>
          <p>${escapeHtml(getValue(item.solution_guide || item.answer || ""))}</p>
        </div>`;
    });
  }

  html += `</div>`;
  return html;
}


/* ---------- 12. CHAPTER QUIZ ---------- */

function renderChapterQuiz(chapter) {
  const questions = getQuizItems(chapter);

  if (!questions.length) {
    return `<p>No quiz questions are available for this chapter yet.</p>`;
  }

  let html = `<div class="quiz-section"><h3>Chapter Quiz</h3>`;

  questions.forEach((question, index) => {
    const options = getQuestionOptions(question);

    html += `
      <div class="quiz-question" data-question-index="${index}">
        <h4>${index + 1}. ${escapeHtml(getQuestionText(question))}</h4>`;

    options.forEach((option, optionIndex) => {
      html += `
        <label style="display:block;margin:8px 0;font-size:13px;">
          <input type="radio"
            name="quiz_${escapeHtml(getChapterId(chapter))}_${index}"
            value="${optionIndex}">
          ${escapeHtml(getValue(option))}
        </label>`;
    });

    html += `<div class="quiz-feedback" id="feedback_${escapeHtml(getChapterId(chapter))}_${index}" hidden></div>`;
    html += `</div>`;
  });

  html += `
    <button class="primary-btn"
      onclick="submitChapterQuiz('${escapeHtml(getChapterId(chapter))}')">
      Submit Quiz
    </button>
    <div id="result_${escapeHtml(getChapterId(chapter))}"></div>
  </div>`;

  return html;
}

function selectQuizAnswer() {
  // Kept for compatibility with earlier quiz interactions.
}

function submitChapterQuiz(chapterId) {
  const chapter = chapters.find(item => getChapterId(item) === String(chapterId));
  if (!chapter) return;

  const questions = getQuizItems(chapter);
  let score = 0;

  questions.forEach((question, index) => {
    const selected = document.querySelector(
      `input[name="quiz_${CSS.escape(String(chapterId))}_${index}"]:checked`
    );

    const answer = selected ? Number(selected.value) : -1;
    const correct = getCorrectIndex(question);
    const feedback = document.getElementById(`feedback_${chapterId}_${index}`);

    if (answer === correct) score++;

    if (feedback) {
      feedback.hidden = false;
      feedback.className = "quiz-feedback " + (answer === correct ? "correct" : "incorrect");
      feedback.textContent = answer === correct
        ? "Correct!"
        : `Correct answer: ${getValue(getQuestionOptions(question)[correct])}`;
    }
  });

  const result = document.getElementById(`result_${chapterId}`);

  if (result) {
    result.innerHTML = `
      <div class="quiz-result">
        Your score: ${score} / ${questions.length}
        <br>
        ${score === questions.length ? "Excellent work!" : "Keep practising. You can improve!"}
      </div>`;
  }

  quizHistory.push({
    chapterId: String(chapterId),
    score,
    total: questions.length,
    date: new Date().toISOString()
  });

  saveState();
}


/* ---------- 13. CHAPTER CARD ---------- */

function renderChapterCard(chapter) {
  const id = getChapterId(chapter);
  const title = getChapterTitle(chapter);
  const summary = getValue(chapter.summary || chapter.description || "");
  const topics = Array.isArray(chapter.topics) ? chapter.topics : [];
  const qa = Array.isArray(chapter.important_qa) ? chapter.important_qa : [];

  const isSaved = bookmarks.includes(id);
  const isCompleted = completed.includes(id);

  let html = `
    <article class="chapter-card">
      <div class="chapter-meta">
        Class ${escapeHtml(getClassValue(chapter))}
        · ${escapeHtml(getSubjectValue(chapter))}
        ${chapter.chapter_number ? " · Chapter " + escapeHtml(chapter.chapter_number) : ""}
      </div>

      ${getVerificationBadge(chapter)}

      <h2>${escapeHtml(title)}</h2>
      ${summary ? `<p>${escapeHtml(summary)}</p>` : ""}

      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px;">
        <button class="secondary-btn" onclick="toggleBookmark('${escapeHtml(id)}')">
          ${isSaved ? "♥ Saved" : "♡ Bookmark"}
        </button>

        <button class="secondary-btn" onclick="toggleCompleted('${escapeHtml(id)}')">
          ${isCompleted ? "✓ Completed" : "Mark Complete"}
        </button>
      </div>`;

  if (subFilter === "all" || subFilter === "notes") {
    topics.forEach(topic => {
      html += renderTopicBlock(topic);
    });

    const chapterNotes = getValue(chapter.chapter_notes);

    if (chapterNotes) {
      html += `
        <div class="note-section">
          <h3>Chapter Notes</h3>
          <p>${escapeHtml(chapterNotes)}</p>
        </div>`;
    }
  }

  if ((subFilter === "all" || subFilter === "qa") && qa.length) {
    html += `<div class="qa-section"><h3>Important Questions & Answers</h3>`;

    qa.forEach((item, index) => {
      const question = getValue(item.q || item.question);
      const answer = getValue(item.a || item.answer);

      html += `
        <div class="qa-item">
          <h4>${index + 1}. ${escapeHtml(question)}</h4>
          <p>${escapeHtml(answer)}</p>
        </div>`;
    });

    html += `</div>`;
  }

  if (subFilter === "all" || subFilter === "quiz") {
    html += renderChapterQuiz(chapter);
  }

  html += `</article>`;
  return html;
}


/* ---------- 14. RENDER STUDY MATERIALS ---------- */

function renderNotes() {
  const container = document.getElementById("notesContainer");
  if (!container) return;

  const search = (document.getElementById("searchInput")?.value || "").trim().toLowerCase();

  let filtered = chapters.filter(chapter => {
    if (!matchesClassFilter(chapter, selectedClass)) return false;

    if (selectedSubject &&
      normalizeSubject(getSubjectValue(chapter)) !== normalizeSubject(selectedSubject)) {
      return false;
    }

    if (selectedChapterId && getChapterId(chapter) !== selectedChapterId) {
      return false;
    }

    if (subFilter === "saved" && !bookmarks.includes(getChapterId(chapter))) {
      return false;
    }

    if (search) {
      const searchable = [
        getChapterTitle(chapter),
        getSubjectValue(chapter),
        getValue(chapter.summary),
        ...((chapter.topics || []).map(topic => getTopicTitle(topic))),
        ...((chapter.important_qa || []).map(item =>
          getValue(item.q || item.question) + " " + getValue(item.a || item.answer)
        ))
      ].join(" ").toLowerCase();

      if (!searchable.includes(search)) return false;
    }

    return true;
  });

  if (!filtered.length) {
    container.innerHTML = `
      <div class="empty-state">
        <span>📘</span>
        <h3>No matching materials found</h3>
        <p>Try changing your class, subject or search.</p>
      </div>`;
    return;
  }

  container.innerHTML = filtered.map(renderChapterCard).join("");
}


/* ---------- 15. MY LEARNING ---------- */

function renderMyLearning() {
  const completedCount = document.getElementById("learningCompleted");
  const savedCount = document.getElementById("learningSaved");
  const totalCount = document.getElementById("learningTotal");
  const bookmarksContainer = document.getElementById("learningBookmarks");
  const completedContainer = document.getElementById("learningCompletedList");

  if (completedCount) completedCount.textContent = completed.length;
  if (savedCount) savedCount.textContent = bookmarks.length;
  if (totalCount) totalCount.textContent = chapters.length;

  if (bookmarksContainer) {
    const savedChapters = chapters.filter(chapter =>
      bookmarks.includes(getChapterId(chapter))
    );

    bookmarksContainer.innerHTML = savedChapters.length
      ? savedChapters.map(chapter => `
        <div class="bookmark-card">
          <h3>${escapeHtml(getChapterTitle(chapter))}</h3>
          <p>Class ${escapeHtml(getClassValue(chapter))} · ${escapeHtml(getSubjectValue(chapter))}</p>
          <button class="secondary-btn" onclick="openBookmarkedChapter('${escapeHtml(getChapterId(chapter))}')">
            Open Lesson
          </button>
        </div>`).join("")
      : `<div class="empty-state"><span>♡</span><h3>No bookmarks yet</h3><p>Save lessons to revisit them here.</p></div>`;
  }

  if (completedContainer) {
    const completedChapters = chapters.filter(chapter =>
      completed.includes(getChapterId(chapter))
    );

    completedContainer.innerHTML = completedChapters.length
      ? completedChapters.map(chapter => `
        <div class="learning-item">
          <h3>✓ ${escapeHtml(getChapterTitle(chapter))}</h3>
          <p>Class ${escapeHtml(getClassValue(chapter))} · ${escapeHtml(getSubjectValue(chapter))}</p>
        </div>`).join("")
      : `<div class="empty-state"><span>✓</span><h3>No completed lessons yet</h3><p>Mark a lesson as complete after studying it.</p></div>`;
  }
}

function openBookmarkedChapter(id) {
  const chapter = chapters.find(item => getChapterId(item) === String(id));
  if (!chapter) return;

  selectedClass = getClassValue(chapter);
  selectedSubject = getSubjectValue(chapter);
  selectedChapterId = getChapterId(chapter);

  const classSelect = document.getElementById("classSelect");
  if (classSelect) classSelect.value = selectedClass;

  populateSubjects();
  populateChapters();

  const subjectSelect = document.getElementById("subjectSelect");
  const chapterSelect = document.getElementById("chapterSelect");

  if (subjectSelect) subjectSelect.value = selectedSubject;
  if (chapterSelect) chapterSelect.value = selectedChapterId;

  subFilter = "all";
  showView("study");
  renderNotes();
}


/* ---------- 16. FORMULA DECK ---------- */

function formulaMatchesClass(formula, classValue) {
  if (!classValue) return true;

  const range = String(formula.class_range || formula.classLevel || formula.class || "");

  if (!range) return true;

  if (range.includes("-")) {
    const [start, end] = range.split("-").map(Number);
    return Number(classValue) >= start && Number(classValue) <= end;
  }

  return range.split(",").map(item => item.trim()).includes(String(classValue));
}

function resetDeck() {
  deck = allFormulas.filter(formula => {
    return formulaMatchesClass(formula, selectedClass) &&
      (!selectedSubject ||
        normalizeSubject(formula.subject) === normalizeSubject(selectedSubject));
  });

  deckIndex = 0;
  mastered = 0;
  renderCard();
}

function renderCard() {
  const counter = document.getElementById("deckCounter");
  const masteredCount = document.getElementById("masteredCount");
  const meta = document.getElementById("cardMeta");
  const question = document.getElementById("cardQ");
  const answer = document.getElementById("cardAns");
  const tip = document.getElementById("cardTip");
  const card = document.getElementById("flipCard");

  if (counter) counter.textContent = deck.length ? `${Math.min(deckIndex + 1, deck.length)} / ${deck.length}` : "0 / 0";
  if (masteredCount) masteredCount.textContent = mastered;

  if (card) card.classList.remove("flipped");

  if (!deck.length || deckIndex >= deck.length) {
    if (meta) meta.textContent = "FORMULA DECK";
    if (question) question.textContent = "No formulas available";
    if (answer) answer.textContent = "Your deck is empty";
    if (tip) tip.textContent = "Add formulas to formulas.json to use this section.";
    return;
  }

  const formula = deck[deckIndex];

  if (meta) {
    meta.textContent = `${formula.subject || "Subject"} · ${formula.topic || "Formula"}`;
  }

  if (question) {
    question.textContent = getValue(formula.title || formula.q || "Formula");
  }

  if (answer) {
    answer.textContent = getValue(formula.formula || formula.answer || "No formula provided");
  }

  if (tip) {
    tip.textContent = getValue(formula.explanation || formula.tip || formula.example || "");
  }
}

function flipCard() {
  document.getElementById("flipCard")?.classList.toggle("flipped");
}

function rateCard(known) {
  if (!deck.length || deckIndex >= deck.length) return;

  if (known) mastered++;

  deckIndex++;
  renderCard();
}


/* ---------- 17. TEXTBOOK LIBRARY ---------- */

function renderTextbookLibrary() {
  const container = document.getElementById("textbookContainer");
  if (!container) return;

  const classValue = document.getElementById("textbookClassSelect")?.value || "";

  if (!classValue) {
    container.innerHTML = `
      <div class="empty-state">
        <span>📖</span>
        <h3>Your textbook library</h3>
        <p>Select a class to view its available subjects and textbook resources.</p>
      </div>`;
    return;
  }

  const subjects = [...new Set(
    chapters
      .filter(chapter => matchesClassFilter(chapter, classValue))
      .map(getSubjectValue)
      .filter(Boolean)
  )].sort();

  const portalUrl = "https://textbooks.karnataka.gov.in/";

  if (!subjects.length) {
    container.innerHTML = `
      <div class="empty-state">
        <span>📚</span>
        <h3>Textbook resources</h3>
        <p>Use the official Karnataka textbook portal to find resources for Class ${escapeHtml(classValue)}.</p>
        <a href="${portalUrl}" target="_blank" rel="noopener noreferrer">Visit Karnataka Textbook Portal ↗</a>
      </div>`;
    return;
  }

  container.innerHTML = `
    <div class="textbook-card">
      <h3>Class ${escapeHtml(classValue)} · Karnataka Textbooks</h3>
      <p>Explore available subjects and find official textbook resources through the Karnataka textbook portal.</p>
      <a href="${portalUrl}" target="_blank" rel="noopener noreferrer">
        Open Official Textbook Portal ↗
      </a>
    </div>

    ${subjects.map(subject => `
      <div class="textbook-card">
        <h3>${escapeHtml(subject)}</h3>
        <p>Study notes and chapter materials for Class ${escapeHtml(classValue)} are available in the Study Centre.</p>
        <a href="#" onclick="openTextbookSubject('${escapeHtml(classValue)}','${escapeHtml(subject)}');return false;">
          Explore related lessons →
        </a>
      </div>`).join("")}`;
}

function openTextbookSubject(classValue, subject) {
  selectedClass = String(classValue);
  selectedSubject = subject;
  selectedChapterId = "";

  const classSelect = document.getElementById("classSelect");
  if (classSelect) classSelect.value = selectedClass;

  populateSubjects();
  populateChapters();

  const subjectSelect = document.getElementById("subjectSelect");
  if (subjectSelect) subjectSelect.value = selectedSubject;

  renderNotes();
  showView("study");
}


/* ---------- 18. QUIZ CENTRE ---------- */

function loadQuizCentre() {
  const classSelect = document.getElementById("quizClassSelect");
  const subjectSelect = document.getElementById("quizSubjectSelect");
  const container = document.getElementById("quizCentreContainer");

  if (!container || !classSelect || !subjectSelect) return;

  const classValue = classSelect.value;

  const relevantChapters = chapters.filter(chapter =>
    matchesClassFilter(chapter, classValue)
  );

  const subjects = [...new Set(
    relevantChapters.map(getSubjectValue).filter(Boolean)
  )].sort();

  const previousSubject = subjectSelect.value;

  subjectSelect.innerHTML = `<option value="">All Subjects</option>`;

  subjects.forEach(subject => {
    const option = document.createElement("option");
    option.value = subject;
    option.textContent = subject;
    subjectSelect.appendChild(option);
  });

  if (subjects.includes(previousSubject)) {
    subjectSelect.value = previousSubject;
  }

  if (!classValue) {
    container.innerHTML = `
      <div class="empty-state">
        <span>📝</span>
        <h3>Choose your class</h3>
        <p>Select a class to find practice quizzes.</p>
      </div>`;
    return;
  }

  const subjectValue = subjectSelect.value;

  const available = relevantChapters.filter(chapter =>
    (!subjectValue || normalizeSubject(getSubjectValue(chapter)) === normalizeSubject(subjectValue)) &&
    getQuizItems(chapter).length
  );

  if (!available.length) {
    container.innerHTML = `
      <div class="empty-state">
        <span>📘</span>
        <h3>No quizzes available yet</h3>
        <p>Try another subject or explore the Study Centre.</p>
      </div>`;
    return;
  }

  container.innerHTML = available.map(chapter => `
    <div class="material-card">
      <span class="chapter-meta">${escapeHtml(getSubjectValue(chapter))}</span>
      <h3>${escapeHtml(getChapterTitle(chapter))}</h3>
      <p>${getQuizItems(chapter).length} practice questions</p>
      <button class="primary-btn" onclick="startCentreQuiz('${escapeHtml(getChapterId(chapter))}')">
        Start Quiz →
      </button>
    </div>`).join("");
}

function startCentreQuiz(chapterId) {
  const chapter = chapters.find(item => getChapterId(item) === String(chapterId));
  if (!chapter) return;

  const questions = getQuizItems(chapter);

  const container = document.getElementById("quizCentreContainer");
  if (!container) return;

  container.innerHTML = `
    <div class="material-card">
      <h2>${escapeHtml(getChapterTitle(chapter))}</h2>
      <p>Answer all questions and submit when you are ready.</p>
      ${questions.map((question, index) => `
        <div class="quiz-question">
          <h4>${index + 1}. ${escapeHtml(getQuestionText(question))}</h4>
          ${getQuestionOptions(question).map((option, optionIndex) => `
            <label style="display:block;margin:9px 0;font-size:13px;">
              <input type="radio" name="centreQuiz_${index}" value="${optionIndex}">
              ${escapeHtml(getValue(option))}
            </label>`).join("")}
          <div id="centreFeedback_${index}" hidden></div>
        </div>`).join("")}

      <button class="primary-btn" onclick="submitCentreQuiz('${escapeHtml(chapterId)}')">
        Submit Answers
      </button>
      <button class="secondary-btn" onclick="loadQuizCentre()">Back to Quizzes</button>
      <div id="centreQuizResult"></div>
    </div>`;
}

function submitCentreQuiz(chapterId) {
  const chapter = chapters.find(item => getChapterId(item) === String(chapterId));
  if (!chapter) return;

  const questions = getQuizItems(chapter);
  let score = 0;

  questions.forEach((question, index) => {
    const selected = document.querySelector(`input[name="centreQuiz_${index}"]:checked`);
    const answer = selected ? Number(selected.value) : -1;
    const correct = getCorrectIndex(question);

    if (answer === correct) score++;

    const feedback = document.getElementById(`centreFeedback_${index}`);

    if (feedback) {
      feedback.hidden = false;
      feedback.className = answer === correct ? "correct" : "incorrect";
      feedback.textContent = answer === correct
        ? "Correct!"
        : `Correct answer: ${getValue(getQuestionOptions(question)[correct])}`;
    }
  });

  const result = document.getElementById("centreQuizResult");

  if (result) {
    result.innerHTML = `
      <div class="quiz-result">
        <h3>Quiz Completed!</h3>
        <p>Your score: ${score} / ${questions.length}</p>
        <p>${Math.round(score / questions.length * 100)}% accuracy</p>
      </div>`;
  }

  quizHistory.push({
    chapterId: String(chapterId),
    score,
    total: questions.length,
    date: new Date().toISOString()
  });

  saveState();
}


/* ---------- 19. GAMES ZONE ---------- */

function startLearningGame(type) {
  currentGame = type;

  const area = document.getElementById("gamePlayArea");
  if (!area) return;

  if (type === "memory") {
    startMemoryGame();
    return;
  }

  if (type === "quickquiz") {
    startQuickQuiz();
    return;
  }

  if (type === "word") {
    startWordGame();
    return;
  }
}


/* ---------- 20. MEMORY CHALLENGE ---------- */

function startMemoryGame() {
  const area = document.getElementById("gamePlayArea");
  if (!area) return;

  const pairs = [
    ["Sun", "Star"],
    ["Water", "H₂O"],
    ["Square", "4 equal sides"],
    ["Triangle", "3 sides"],
    ["Kannada", "ಕರ್ನಾಟಕ"],
    ["Earth", "Planet"]
  ];

  memoryCards = pairs.flatMap((pair, index) => [
    { id: index, value: pair[0] },
    { id: index, value: pair[1] }
  ]).sort(() => Math.random() - 0.5);

  memoryFirst = null;
  memoryLocked = false;

  area.innerHTML = `
    <h3>🧠 Memory Challenge</h3>
    <p>Find the matching pairs. Select two cards at a time.</p>
    <div id="memoryBoard" style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:9px;margin-top:18px;">
      ${memoryCards.map((card, index) => `
        <button class="memory-card" data-index="${index}" onclick="flipMemoryCard(${index})"
          style="min-height:65px;font-size:12px;font-weight:700;">
          ?
        </button>`).join("")}
    </div>
    <p id="memoryStatus" style="margin-top:15px;">Find all six pairs!</p>
    <button class="secondary-btn" onclick="startMemoryGame()">Restart Game</button>`;
}

function flipMemoryCard(index) {
  if (memoryLocked) return;

  const buttons = document.querySelectorAll(".memory-card");
  const button = buttons[index];

  if (!button || button.dataset.matched === "true" || button.textContent !== "?") return;

  button.textContent = memoryCards[index].value;

  if (memoryFirst === null) {
    memoryFirst = index;
    return;
  }

  const first = memoryFirst;
  const second = index;

  if (memoryCards[first].id === memoryCards[second].id) {
    buttons[first].dataset.matched = "true";
    buttons[second].dataset.matched = "true";

    memoryFirst = null;

    const matched = document.querySelectorAll('.memory-card[data-matched="true"]').length;

    const status = document.getElementById("memoryStatus");
    if (status) {
      status.textContent = matched === memoryCards.length
        ? "Excellent! You found every pair!"
        : `Great match! ${matched / 2} of 6 pairs found.`;
    }
  } else {
    memoryLocked = true;

    setTimeout(() => {
      if (buttons[first]) buttons[first].textContent = "?";
      if (buttons[second]) buttons[second].textContent = "?";
      memoryFirst = null;
      memoryLocked = false;
    }, 850);
  }
}


/* ---------- 21. QUICK QUIZ GAME ---------- */

function startQuickQuiz() {
  const available = chapters.flatMap(chapter =>
    getQuizItems(chapter).map(question => ({
      ...question,
      subjectName: getSubjectValue(chapter),
      chapterName: getChapterTitle(chapter)
    }))
  );

  if (!available.length) {
    document.getElementById("gamePlayArea").innerHTML = `
      <div class="empty-state">
        <span>⚡</span>
        <h3>Questions coming soon</h3>
        <p>Add quiz questions to study_data.json to play Quick Quiz.</p>
      </div>`;
    return;
  }

  gameQuestions = available.sort(() => Math.random() - 0.5).slice(0, 10);
  gameIndex = 0;
  gameScore = 0;

  renderQuickQuestion();
}

function renderQuickQuestion() {
  const area = document.getElementById("gamePlayArea");
  if (!area) return;

  if (gameIndex >= gameQuestions.length) {
    area.innerHTML = `
      <div class="empty-state">
        <span>🏆</span>
        <h3>Challenge Complete!</h3>
        <p>Your score: ${gameScore} / ${gameQuestions.length}</p>
        <button class="primary-btn" onclick="startQuickQuiz()">Play Again</button>
      </div>`;
    return;
  }

  const question = gameQuestions[gameIndex];

  area.innerHTML = `
    <span class="eyebrow">QUESTION ${gameIndex + 1} OF ${gameQuestions.length}</span>
    <h3>⚡ Quick Quiz</h3>
    <p>${escapeHtml(question.chapterName)} · ${escapeHtml(question.subjectName)}</p>
    <div class="quiz-question">
      <h4>${escapeHtml(getQuestionText(question))}</h4>
      ${getQuestionOptions(question).map((option, index) => `
        <button onclick="answerQuickQuestion(${index})" style="display:block;width:100%;text-align:left;">
          ${String.fromCharCode(65 + index)}. ${escapeHtml(getValue(option))}
        </button>`).join("")}
    </div>
    <p id="quickQuizScore">Score: ${gameScore}</p>`;
}

function answerQuickQuestion(index) {
  const question = gameQuestions[gameIndex];
  if (!question) return;

  if (index === getCorrectIndex(question)) {
    gameScore++;
  }

  gameIndex++;
  renderQuickQuestion();
}


/* ---------- 22. WORD CHALLENGE ---------- */

function startWordGame() {
  const words = [];

  chapters.forEach(chapter => {
    (chapter.topics || []).forEach(topic => {
      const title = getTopicTitle(topic);

      if (title && title.length > 2) {
        words.push(title);
      }

      const material = getTopicMaterial(topic);

      pickList(material.important_definitions).forEach(item => {
        const term = getValue(item.term || item.title);
        if (term && term.length > 2) words.push(term);
      });
    });
  });

  const uniqueWords = [...new Set(words)];

  if (!uniqueWords.length) {
    document.getElementById("gamePlayArea").innerHTML = `
      <div class="empty-state">
        <span>🔤</span>
        <h3>Word Challenge</h3>
        <p>Study topic names and definitions are needed to play this game.</p>
      </div>`;
    return;
  }

  const word = uniqueWords[Math.floor(Math.random() * uniqueWords.length)];
  const scrambled = word.split("").sort(() => Math.random() - 0.5).join("");

  currentGame = "word";
  window.currentWordAnswer = word;

  document.getElementById("gamePlayArea").innerHTML = `
    <h3>🔤 Word Challenge</h3>
    <p>Unscramble the letters to find the correct word.</p>
    <h2 style="margin:18px 0;color:var(--vp-maroon);letter-spacing:4px;">
      ${escapeHtml(scrambled)}
    </h2>
    <input id="wordAnswer" type="text" placeholder="Enter your answer..." />
    <button class="primary-btn" onclick="checkWordAnswer()">Check Answer</button>
    <button class="secondary-btn" onclick="startWordGame()">New Word</button>
    <p id="wordFeedback" style="margin-top:12px;"></p>`;
}

function checkWordAnswer() {
  const input = document.getElementById("wordAnswer");
  const feedback = document.getElementById("wordFeedback");

  if (!input || !feedback) return;

  const answer = input.value.trim().toLowerCase();
  const correct = String(window.currentWordAnswer || "").trim().toLowerCase();

  if (answer === correct) {
    feedback.textContent = "Correct! Excellent work!";
    feedback.style.color = "var(--vp-green)";
  } else {
    feedback.textContent = "Not quite. Try again!";
    feedback.style.color = "var(--vp-red)";
  }
}


/* ---------- 23. INITIALISE APPLICATION ---------- */

document.addEventListener("DOMContentLoaded", () => {
  setLanguage(currentLang);

  const searchInput = document.getElementById("searchInput");

  if (searchInput) {
    searchInput.addEventListener("input", renderNotes);
  }

  loadData();
});
