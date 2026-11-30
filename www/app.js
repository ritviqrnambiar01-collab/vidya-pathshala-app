
const $ = id => document.getElementById(id);

let lang = 'en',
    studyClass = '',
    studyMode = 'revision',
    selectedSubject = '',
    deckItems = [],
    deckIndex = 0,
    quizQuestions = [],
    quizIndex = 0,
    quizScore = 0,
    quizAnswered = false,
    gameTimer = null,
    dashScore = 0,
    dashTime = 45,
    dashStreak = 0,
    memoryFirst = null,
    memoryLock = false,
    memoryPairs = 0;

let CHAPTERS = [],
    FORMULAS = [],
    TEXTBOOKS = {},
    QUIZ10 = {},
    QUIZ_SAMPLES = [],
    KANNADA_PACK = {};

const t = (en, kn) => lang === 'kn' ? kn : en;

const get = (obj, path, fb = '') =>
    path.split('.').reduce(
        (a, k) => a && a[k] !== undefined ? a[k] : undefined,
        obj
    ) ?? fb;

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
}[c]));

async function loadData() {
    try {
        let [a, b, c, d, e, f] = await Promise.all([
            'study_data.json',
            'formulas.json',
            'textbooks.json',
            'quiz_class10.json',
            'quiz_samples.json',
            'kannada_pack.json'
        ].map(x => fetch(x).then(r => {
            if (!r.ok) throw Error(x);
            return r.json();
        })));

        CHAPTERS = a.chapters || [];
        FORMULAS = b;
        TEXTBOOKS = c;
        QUIZ10 = d;
        QUIZ_SAMPLES = e;
        KANNADA_PACK = f;

        initApp();
    } catch (e) {
        $('studyFlow').innerHTML =
            '<div class="empty">Data files could not load. Please run this site through GitHub Pages or a local web server and keep all JSON files beside index.html.</div>';
        console.error(e);
    }
}

function initApp() {
    renderHomeClasses();

    for (let i = 1; i <= 10; i++) {
        ['studyClass', 'deckClass', 'gameClass'].forEach(id => {
            let o = document.createElement('option');
            o.value = i;
            o.textContent = 'Class ' + i;
            $(id).append(o);
        });
    }

    renderStudySubjects();
    filterDeck();
    updateGameClass();
    renderLearning();
}

function showView(name) {
    document.querySelectorAll('.view').forEach(v =>
        v.classList.remove('active')
    );

    $(name + 'View').classList.add('active');

    document.querySelectorAll('.nav button').forEach(b =>
        b.classList.toggle('active', b.dataset.view === name)
    );

    $('mainNav').classList.remove('open');

    if (name === 'learning') renderLearning();

    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function toggleLang() {
    lang = lang === 'en' ? 'kn' : 'en';

    $('langToggle').textContent =
        lang === 'en' ? 'ಕನ್ನಡ' : 'English';

    document.querySelectorAll('[data-en]').forEach(el => {
        el.textContent = el.dataset[lang] || el.dataset.en;
    });

    document.querySelectorAll('[data-kn-placeholder]').forEach(el => {
        el.placeholder = lang === 'kn'
            ? el.dataset.knPlaceholder
            : el.dataset.enPlaceholder;
    });

    renderHomeClasses();
    renderStudySubjects();
    updateGameClass();
    renderLearning();
}

function renderHomeClasses() {
    $('homeClasses').innerHTML =
        Array.from({ length: 10 }, (_, i) => {
            let n = i + 1;
            let count = CHAPTERS.filter(c => +c.class === n).length;

            return `<button class="classcard" onclick="openClass(${n})">
                <div class="classnum">${String(n).padStart(2, '0')}</div>
                <div class="classlabel">${t('Class', 'ತರಗತಿ')} ${n}</div>
                <div class="classmeta">${count} ${t('revision units', 'ಪುನರಾವರ್ತನಾ ಘಟಕಗಳು')}</div>
            </button>`;
        }).join('');
}

function openClass(n) {
    showView('study');
    $('studyClass').value = n;
    selectStudyClass(String(n));
}

function selectStudyClass(v) {
    studyClass = v;
    studyMode = 'revision';
    selectedSubject = '';
    renderStudySubjects();
}

function renderStudySubjects() {
    let root = $('studyFlow');

    if (!studyClass) {
        root.innerHTML = `<div class="empty">
            ${t('Select a class to begin.', 'ಪ್ರಾರಂಭಿಸಲು ತರಗತಿಯನ್ನು ಆಯ್ಕೆಮಾಡಿ.')}
        </div>`;
        return;
    }

    let q = ($('studySearch').value || '').toLowerCase();

    let revSubs = [
        ...new Set(
            CHAPTERS
                .filter(c => +c.class === +studyClass)
                .map(c => c.subject)
        )
    ];

    let bookSubs = Object.keys(TEXTBOOKS)
        .filter(k => k.startsWith(studyClass + '-'))
        .map(k => k.split('-').slice(1).join('-'));

    bookSubs = [...new Set(bookSubs)];

    root.innerHTML = `
        <div class="tabs">
            <button class="tab ${studyMode === 'revision' ? 'active' : ''}"
                onclick="setStudyMode('revision')">
                ${t('Last Minute Revision Notes', 'ಕೊನೆಯ ಕ್ಷಣದ ಪುನರಾವರ್ತನಾ ಟಿಪ್ಪಣಿಗಳು')}
            </button>

            <button class="tab ${studyMode === 'textbooks' ? 'active' : ''}"
                onclick="setStudyMode('textbooks')">
                ${t('Textbooks', 'ಪಠ್ಯಪುಸ್ತಕಗಳು')}
            </button>
        </div>

        <div class="notice">
            ${studyMode === 'revision'
                ? t(
                    'Classes 1–9 contain quick revision cards; chapter titles and coverage have not yet been verified against the official textbook. Class 10 uses the existing detailed notes.',
                    '1–9ನೇ ತರಗತಿಗಳಲ್ಲಿ ತ್ವರಿತ ಪುನರಾವರ್ತನಾ ಕಾರ್ಡ್‌ಗಳಿವೆ; ಅಧಿಕೃತ ಪಠ್ಯಪುಸ್ತಕದೊಂದಿಗೆ ಇನ್ನೂ ಪರಿಶೀಲಿಸಲಾಗಿಲ್ಲ. 10ನೇ ತರಗತಿಗೆ ವಿವರವಾದ ಟಿಪ್ಪಣಿಗಳಿವೆ.'
                )
                : t(
                    'Textbooks open from the external Karnataka textbook portal. No textbook PDFs are bundled into this website.',
                    'ಪಠ್ಯಪುಸ್ತಕಗಳು ಕರ್ನಾಟಕದ ಬಾಹ್ಯ ಪೋರ್ಟಲ್‌ನಲ್ಲಿ ತೆರೆಯುತ್ತವೆ. ಯಾವುದೇ ಪಠ್ಯಪುಸ್ತಕ PDF ಈ ವೆಬ್‌ಸೈಟ್‌ನಲ್ಲಿ ಸೇರಿಸಿಲ್ಲ.'
                )}
        </div>

        <div id="subjectArea" class="subjectgrid"></div>
    `;

    let subs = studyMode === 'revision' ? revSubs : bookSubs;

    $('subjectArea').innerHTML = subs
        .filter(s => !q || s.toLowerCase().includes(q))
        .map(s => {
            let count = studyMode === 'revision'
                ? CHAPTERS.filter(c =>
                    +c.class === +studyClass && c.subject === s
                  ).length
                : 1;

            return `<button class="subject"
                onclick="chooseSubject('${esc(s).replace(/'/g, "\\'")}')">
                <strong>${esc(s)}</strong>
                <span>${studyMode === 'revision'
                    ? count + ' ' + t('revision units', 'ಪುನರಾವರ್ತನಾ ಘಟಕಗಳು')
                    : t('Open textbook links', 'ಪಠ್ಯಪುಸ್ತಕ ಲಿಂಕ್ ತೆರೆಯಿರಿ')}
                </span>
            </button>`;
        }).join('') || `
            <div class="empty">
                ${t('No matching subjects found.', 'ಹೊಂದಾಣಿಕೆಯ ವಿಷಯಗಳು ಕಂಡುಬಂದಿಲ್ಲ.')}
            </div>`;
}

function setStudyMode(m) {
    studyMode = m;
    renderStudySubjects();
}

function chooseSubject(s) {
    selectedSubject = s;

    if (studyMode === 'textbooks') {
        let key = studyClass + '-' + s;
        let url = TEXTBOOKS[key];

        if (url) {
            window.open(url, '_blank', 'noopener');
        } else {
            alert(t(
                'No textbook link is listed for this subject in the supplied link set.',
                'ಒದಗಿಸಿದ ಲಿಂಕ್ ಪಟ್ಟಿಯಲ್ಲಿ ಈ ವಿಷಯದ ಪಠ್ಯಪುಸ್ತಕ ಲಭ್ಯವಿಲ್ಲ.'
            ));
        }

        return;
    }

    let items = CHAPTERS.filter(c =>
        +c.class === +studyClass && c.subject === s
    );

    $('subjectArea').outerHTML = `
        <div id="chapterArea" class="chapterlist">
            ${items.map((c, i) => `
                <button class="chapter"
                    onclick="openChapter('${esc(c.id)}')">
                    <div>
                        <strong>${i + 1}. ${esc(get(c, 'chapter_title.en', 'Untitled'))}</strong>
                        <small>${c.content_type === 'quick_revision_card'
                            ? t('Quick revision card', 'ತ್ವರಿತ ಪುನರಾವರ್ತನಾ ಕಾರ್ಡ್')
                            : t('Detailed revision notes', 'ವಿವರವಾದ ಪುನರಾವರ್ತನಾ ಟಿಪ್ಪಣಿ')}
                        </small>
                    </div>
                    <span class="arrow">›</span>
                </button>
            `).join('')}
        </div>`;
}

/* =====================================================
   REVISION NOTES RENDERER
   Handles strings, arrays, translated objects,
   definitions, questions and nested learning material.
===================================================== */

function renderStudyValue(value) {
    if (value === null || value === undefined || value === '') {
        return '';
    }

    // Handle arrays
    if (Array.isArray(value)) {
        if (!value.length) return '';

        return `<ul>${value.map(item =>
            `<li>${renderStudyValue(item)}</li>`
        ).join('')}</ul>`;
    }

    // Handle objects
    if (typeof value === 'object') {

        // English / Kannada language object
        if ('en' in value || 'kn' in value) {
            let selected = value[lang] || value.en || value.kn || '';
            return renderStudyValue(selected);
        }

        // Definition object
        if ('term' in value && 'definition' in value) {
            return `
                <div class="definition">
                    <strong>${renderStudyValue(value.term)}:</strong>
                    ${renderStudyValue(value.definition)}
                </div>`;
        }

        // Practice question object
        if ('prompt' in value) {
            return `
                <div class="practice-question">
                    <strong>${renderStudyValue(value.prompt)}</strong>
                    ${value.solution_guide
                        ? `<p><em>${t('Answer Guide:', 'ಉತ್ತರ ಮಾರ್ಗದರ್ಶಿ:')}
                            ${renderStudyValue(value.solution_guide)}</em></p>`
                        : ''}
                </div>`;
        }

        // Generic nested object
        return Object.entries(value)
            .map(([key, val]) => {
                return `
                    <div class="nested-content">
                        <strong>${esc(key.replace(/_/g, ' '))}:</strong>
                        ${renderStudyValue(val)}
                    </div>`;
            })
            .join('');
    }

    // Normal text or number
    return esc(value);
}

/* =====================================================
   OPEN CHAPTER
===================================================== */

function openChapter(id) {
    const c = CHAPTERS.find(x => String(x.id) === String(id));

    if (!c) return;

    const summary = c.summary || '';
    const topics = Array.isArray(c.topics) ? c.topics : [];

    let html = `
        <div class="panel noteContent">

            <div class="crumb">
                Class ${c.class} / ${esc(c.subject)} / Revision
            </div>

            <h3>${renderStudyValue(c.chapter_title)}</h3>

            <span class="tag">Class ${c.class}</span>
            <span class="tag">${esc(c.subject)}</span>
    `;

    if (summary) {
        html += `
            <h4>${t('Quick revision points', 'ತ್ವರಿತ ಪುನರಾವರ್ತನಾ ಅಂಶಗಳು')}</h4>
            ${renderStudyValue(summary)}
        `;
    }

    const sections = [
        ['Explanation', 'ವಿವರಣೆ', 'detailed_explanation'],
        ['Important Definitions', 'ಮುಖ್ಯ ವ್ಯಾಖ್ಯಾನಗಳು', 'important_definitions'],
        ['Chapter Notes', 'ಅಧ್ಯಾಯದ ಟಿಪ್ಪಣಿಗಳು', 'chapter_notes'],
        ['Keywords', 'ಮುಖ್ಯ ಪದಗಳು', 'important_keywords'],
        ['Real-Life Examples', 'ನೈಜ ಜೀವನದ ಉದಾಹರಣೆಗಳು', 'real_life_examples'],
        ['Revision Notes', 'ಪುನರಾವರ್ತನಾ ಟಿಪ್ಪಣಿಗಳು', 'revision_notes'],
        ['Practice Exercises', 'ಅಭ್ಯಾಸ ಪ್ರಶ್ನೆಗಳು', 'practice_exercises']
    ];

    topics.forEach(topic => {
        html += `<h4>${renderStudyValue(topic.topic_title || 'Key topic')}</h4>`;

        const mat = topic.learning_material || {};

        sections.forEach(([en, kn, key]) => {
            const rendered = renderStudyValue(mat[key]);

            if (rendered) {
                html += `
                    <h5>${t(en, kn)}</h5>
                    ${rendered}
                `;
            }
        });
    });

    if (Array.isArray(c.formulas) && c.formulas.length) {
        html += `
            <h4>${t('Formulas', 'ಸೂತ್ರಗಳು')}</h4>
            ${renderStudyValue(c.formulas)}
        `;
    }

    html += `
        <div class="notice">
            ${t(
                'Content status: revision material supplied for this project. Textbook alignment and academic review are pending.',
                'ವಿಷಯದ ಸ್ಥಿತಿ: ಯೋಜನೆಗಾಗಿ ಪುನರಾವರ್ತನಾ ಸಾಮಗ್ರಿ ಒದಗಿಸಲಾಗಿದೆ. ಪಠ್ಯಪುಸ್ತಕ ಹೊಂದಾಣಿಕೆ ಮತ್ತು ಶೈಕ್ಷಣಿಕ ಪರಿಶೀಲನೆ ಬಾಕಿಯಿದೆ.'
            )}
        </div>

        <div class="toolbar">
            <button class="btn light" onclick="toggleBookmark('${esc(id)}')">
                🔖 ${t('Bookmark', 'ಉಳಿಸಿ')}
            </button>

            <button class="btn dark" onclick="markComplete('${esc(id)}')">
                ✓ ${t('Mark completed', 'ಪೂರ್ಣಗೊಂಡಿದೆ ಎಂದು ಗುರುತಿಸಿ')}
            </button>

            <button class="btn light" onclick="backToSubjects()">
                ← ${t('Back', 'ಹಿಂದೆ')}
            </button>
        </div>

        </div>
    `;

    $('studyFlow').innerHTML = html;
}

function backToSubjects() {
    renderStudySubjects();
}

/* =====================================================
   BOOKMARKS AND LEARNING PROGRESS
===================================================== */

const readStore = (k, d = []) => {
    try {
        return JSON.parse(
            localStorage.getItem('vp_' + k) || JSON.stringify(d)
        );
    } catch {
        return d;
    }
};

const writeStore = (k, v) =>
    localStorage.setItem('vp_' + k, JSON.stringify(v));

function toggleBookmark(id) {
    let a = readStore('bookmarks');

    a = a.includes(id)
        ? a.filter(x => x !== id)
        : [...a, id];

    writeStore('bookmarks', a);

    alert(t(
        'Bookmark updated.',
        'ಉಳಿಸಿದ ಟಿಪ್ಪಣಿ ನವೀಕರಿಸಲಾಗಿದೆ.'
    ));
}

function markComplete(id) {
    let a = readStore('completed');

    if (!a.includes(id)) a.push(id);

    writeStore('completed', a);

    alert(t(
        'Marked as completed!',
        'ಪೂರ್ಣಗೊಂಡಿದೆ ಎಂದು ಗುರುತಿಸಲಾಗಿದೆ!'
    ));
}

/* =====================================================
   FORMULA DECK
===================================================== */

function filterDeck() {
    let cl = $('deckClass').value || 'all';
    let sub = $('deckSubject').value || 'all';

    deckItems = FORMULAS.filter(f =>
        (cl === 'all' ||
            String(f.class || '') === cl ||
            String(f.class_range || '').split('-').includes(cl)
        ) &&
        (sub === 'all' ||
            (sub === 'math'
                ? String(f.subject || '').toLowerCase().includes('math')
                : String(f.subject || '').toLowerCase().includes(sub.toLowerCase())
            )
        )
    );

    deckIndex = 0;
    renderDeck();
}

function renderDeck() {
    let f = deckItems[deckIndex];

    $('flipCard').classList.remove('flipped');

    $('deckTopic').textContent =
        f ? (f.topic || f.name || f.title || 'FORMULA CARD') : 'FORMULA DECK';

    $('deckFront').textContent =
        f ? (f.name || f.title || f.topic || 'Formula') : 'No formulas found';

    $('deckBack').textContent =
        f ? (f.formula || f.expression || '') : 'Select another filter';

    $('deckMeta').textContent =
        f ? `Class ${f.class || f.class_range || '—'} · ${f.subject || 'General'}` : '';

    $('deckExplain').textContent =
        f ? (f.explanation || f.description || f.tip || 'Tap Next to continue.')
          : 'Try another class or subject.';

    $('deckCount').textContent =
        deckItems.length ? `${deckIndex + 1} / ${deckItems.length}` : '0 / 0';
}

function flipDeck() {
    $('flipCard').classList.toggle('flipped');
}

function nextFormula() {
    if (deckItems.length) {
        deckIndex = (deckIndex + 1) % deckItems.length;
        renderDeck();
    }
}

function prevFormula() {
    if (deckItems.length) {
        deckIndex = (deckIndex - 1 + deckItems.length) % deckItems.length;
        renderDeck();
    }
}

/* =====================================================
   QUIZ SUBJECTS
===================================================== */

function updateGameClass() {
    let n = +$('gameClass').value || 1;

    let subjects = [
        ...new Set(
            CHAPTERS
                .filter(c => +c.class === n)
                .map(c => c.subject)
        )
    ];

    if (n === 10) {
        subjects = [
            ...new Set(QUIZ10.subjects.map(s => s.subject))
        ];
    }

    $('quizSubject').innerHTML =
        '<option value="all">' +
        t('All subjects', 'ಎಲ್ಲಾ ವಿಷಯಗಳು') +
        '</option>' +
        subjects.map(s =>
            `<option value="${esc(s)}">${esc(s)}</option>`
        ).join('');
}

/* =====================================================
   GENERATED QUIZ
===================================================== */

function buildGeneratedQuiz(n, subject) {
    let pool = CHAPTERS.filter(c =>
        +c.class === n &&
        (!subject || subject === 'all' || c.subject === subject)
    );

    let facts = [];

    pool.forEach(c => {
        let a = get(c, 'summary.en', []);

        if (typeof a === 'string') a = [a];

        (a || []).forEach(f => {
            if (f && String(f).trim()) {
                facts.push({
                    chapter: get(c, 'chapter_title.en', 'Chapter'),
                    subject: c.subject,
                    fact: String(f)
                });
            }
        });
    });

    if (!facts.length) return [];

    let out = [];
    let count = Math.min(20, Math.max(15, facts.length));

    for (let i = 0; i < count; i++) {
        let correct = facts[i % facts.length];

        let others = facts.filter((x, j) =>
            j !== i % facts.length && x.fact !== correct.fact
        );

        let opts = [correct.fact];

        while (opts.length < 4 && others.length) {
            let ix = Math.floor(Math.random() * others.length);
            let v = others.splice(ix, 1)[0].fact;

            if (!opts.includes(v)) opts.push(v);
        }

        while (opts.length < 4) {
            opts.push(t(
                'Review another point from this class.',
                'ಈ ತರಗತಿಯ ಮತ್ತೊಂದು ಅಂಶವನ್ನು ಓದಿ.'
            ));
        }

        let shuffled = opts
            .map(v => ({ v, ok: v === correct.fact }))
            .sort(() => Math.random() - 0.5);

        out.push({
            q: t(
                `Which statement is a revision point from "${correct.chapter}"?`,
                `"${correct.chapter}" ಅಧ್ಯಾಯದ ಪುನರಾವರ್ತನಾ ಅಂಶ ಯಾವುದು?`
            ),
            options: shuffled.map(x => x.v),
            answer: shuffled.findIndex(x => x.ok),
            explanation: correct.fact,
            fun: t(
                'A little revision goes a long way!',
                'ಸ್ವಲ್ಪ ಪುನರಾವರ್ತನೆ ದೊಡ್ಡ ಸಹಾಯ ಮಾಡುತ್ತದೆ!'
            ),
            subject: correct.subject
        });
    }

    return out;
}

/* =====================================================
   START QUIZ
===================================================== */

function startQuiz() {
    clearInterval(gameTimer);

    let n = +$('gameClass').value || 1;
    let sub = $('quizSubject').value || 'all';

    if (n === 10) {
        let subjects = QUIZ10.subjects.filter(s =>
            sub === 'all' || s.subject === sub
        );

        quizQuestions = subjects.flatMap(s =>
            s.questions.map(q => ({
                q: q.q,
                options: q.options,
                answer: 0,
                explanation: q.explanation,
                fun: q.fun,
                subject: s.subject,
                topic: q.topic
            }))
        );
    } else {
        quizQuestions = buildGeneratedQuiz(n, sub);

        if (sub === 'all') {
            let sample = QUIZ_SAMPLES
                .map((x, i) => ({ x, i }))
                .filter(z => +z.x[0] === n)
                .map(({ x, i }) => {
                    let kn = lang === 'kn'
                        ? (KANNADA_PACK.quiz_brain_break_kn?.questions || [])
                            .find(q => q.index === i)
                        : null;

                    return {
                        q: kn?.q_kn || x[1],
                        options: kn?.options_kn || x[2],
                        answer: 0,
                        explanation: kn?.tip_kn || x[3],
                        fun: kn?.tip_kn || x[3],
                        subject: 'General'
                    };
                });

            quizQuestions = [...sample, ...quizQuestions];
        }
    }

    quizQuestions = quizQuestions
        .sort(() => Math.random() - 0.5)
        .slice(0, 20);

    if (!quizQuestions.length) {
        $('gameArea').innerHTML =
            '<div class="panel empty">No questions are available for this selection.</div>';
        return;
    }

    quizIndex = 0;
    quizScore = 0;

    renderQuestion();
}

function renderQuestion() {
    let q = quizQuestions[quizIndex];

    if (!q) {
        finishQuiz();
        return;
    }

    quizAnswered = false;

    $('gameArea').innerHTML = `
        <div class="panel quizBox">
            <div class="quizTop">
                <span>${t('QUESTION', 'ಪ್ರಶ್ನೆ')} ${quizIndex + 1} / ${quizQuestions.length} · ${esc(q.subject || '')}</span>
                <span>${t('SCORE', 'ಅಂಕ')}: ${quizScore}</span>
            </div>

            <div class="progress">
                <i style="width:${quizIndex / quizQuestions.length * 100}%"></i>
            </div>

            <h2 class="question">${esc(q.q)}</h2>

            <div class="options">
                ${q.options.map((o, i) => `
                    <button class="option" onclick="answerQuestion(${i})">
                        ${String.fromCharCode(65 + i)}. ${esc(o)}
                    </button>
                `).join('')}
            </div>

            <div id="quizFeedback" class="feedback"></div>

            <div style="display:flex;justify-content:flex-end;margin-top:16px">
                <button id="quizNext" class="btn dark hidden"
                    onclick="quizIndex++;renderQuestion()">
                    ${t('Next question →', 'ಮುಂದಿನ ಪ್ರಶ್ನೆ →')}
                </button>
            </div>
        </div>`;
}

function answerQuestion(i) {
    if (quizAnswered) return;

    quizAnswered = true;

    let q = quizQuestions[quizIndex];
    let buttons = [...document.querySelectorAll('.option')];

    buttons.forEach((b, j) => {
        if (j === q.answer) b.classList.add('correct');
        else if (j === i) b.classList.add('wrong');

        b.disabled = true;
    });

    if (i === q.answer) quizScore++;

    let fb = $('quizFeedback');

    fb.classList.add('show');

    fb.innerHTML = `
        <b>${i === q.answer
            ? t('Correct! 🎉', 'ಸರಿಯಾದ ಉತ್ತರ! 🎉')
            : t('Not quite — keep going!', 'ಸರಿಯಲ್ಲ — ಮುಂದುವರಿಯಿರಿ!')}</b>
        <br>${esc(q.explanation || '')}
        <br><i>${esc(q.fun || '')}</i>
    `;

    $('quizNext').classList.remove('hidden');
}

function finishQuiz() {
    let n = +$('gameClass').value || 1;

    let arr = readStore('quizHistory');

    arr.unshift({
        date: new Date().toLocaleDateString(),
        class: n,
        score: quizScore,
        total: quizQuestions.length
    });

    writeStore('quizHistory', arr.slice(0, 20));

    $('gameArea').innerHTML = `
        <div class="panel result">
            <div class="score">${quizScore}/${quizQuestions.length}</div>
            <h2>${t('Challenge complete!', 'ಸವಾಲು ಪೂರ್ಣಗೊಂಡಿದೆ!')}</h2>
            <p>${t('Every attempt helps you improve.', 'ಪ್ರತಿ ಪ್ರಯತ್ನವೂ ನಿಮ್ಮನ್ನು ಉತ್ತಮಗೊಳಿಸುತ್ತದೆ.')}</p>
            <button class="btn dark" onclick="startQuiz()">
                ${t('Try again', 'ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ')}
            </button>
        </div>`;
}

/* =====================================================
   MATH DASH GAME
===================================================== */

function startDash() {
    clearInterval(gameTimer);

    dashScore = 0;
    dashTime = 45;
    dashStreak = 0;

    newDashQuestion();

    gameTimer = setInterval(() => {
        dashTime--;

        $('dashTime').textContent = dashTime;

        if (dashTime <= 0) {
            clearInterval(gameTimer);

            let best = Math.max(
                +(localStorage.getItem('vp_dash_best_' + $('gameClass').value) || 0),
                dashScore
            );

            localStorage.setItem(
                'vp_dash_best_' + $('gameClass').value,
                best
            );

            $('gameArea').innerHTML = `
                <div class="panel result">
                    <div class="score">${dashScore}</div>
                    <h2>${t('Time is up!', 'ಸಮಯ ಮುಗಿದಿದೆ!')}</h2>
                    <p>${t('Best score', 'ಅತ್ಯುತ್ತಮ ಅಂಕ')}: ${best}</p>
                    <button class="btn dark" onclick="startDash()">
                        ${t('Play again', 'ಮತ್ತೆ ಆಡಿ')}
                    </button>
                </div>`;
        }
    }, 1000);
}

function newDashQuestion() {
    let n = +$('gameClass').value || 1;
    let max = n < 3 ? 10 : n < 6 ? 20 : n < 8 ? 50 : 100;

    let a = Math.floor(Math.random() * max) + 1;
    let b = Math.floor(Math.random() * max) + 1;

    let op = n < 4
        ? '+'
        : ['+', '−', '×'][Math.floor(Math.random() * 3)];

    let ans = op === '+'
        ? a + b
        : op === '−'
            ? a - b
            : a * b;

    if (ans < 0) {
        [a, b] = [b, a];
        ans = a - b;
    }

    let vals = [
        ans,
        ans + Math.ceil(Math.random() * 9),
        ans - Math.ceil(Math.random() * 7),
        ans + Math.ceil(Math.random() * 15)
    ].filter((x, i, a) => a.indexOf(x) === i);

    while (vals.length < 4) {
        vals.push(ans + vals.length + 11);
    }

    vals.sort(() => Math.random() - 0.5);

    $('gameArea').innerHTML = `
        <div class="panel" style="max-width:650px;margin:auto;text-align:center">
            <div class="dashStats">
                <div><b id="dashTime">${dashTime}</b>${t('SECONDS', 'ಸೆಕೆಂಡು')}</div>
                <div><b id="dashScore">${dashScore}</b>${t('SCORE', 'ಅಂಕ')}</div>
                <div><b>${dashStreak}</b>${t('STREAK', 'ಸತತ')}</div>
            </div>

            <div class="dashQuestion">${a} ${op} ${b} = ?</div>

            <div class="dashChoices">
                ${vals.map(v => `
                    <button onclick="dashAnswer(${v},${ans})">${v}</button>
                `).join('')}
            </div>

            <p style="color:var(--muted);font-size:12px">
                ${t(
                    'Correct answers build your streak. Wrong answers cost 3 seconds.',
                    'ಸರಿಯಾದ ಉತ್ತರಗಳು ಸತತ ಅಂಕ ಹೆಚ್ಚಿಸುತ್ತವೆ. ತಪ್ಪಾದ ಉತ್ತರಕ್ಕೆ 3 ಸೆಕೆಂಡು ಕಡಿತ.'
                )}
            </p>
        </div>`;
}

function dashAnswer(v, ans) {
    if (v === ans) {
        dashScore += 1 + (dashStreak >= 4 ? 1 : 0);
        dashStreak++;
    } else {
        dashTime = Math.max(0, dashTime - 3);
        dashStreak = 0;
    }

    newDashQuestion();

    $('dashScore').textContent = dashScore;
    $('dashTime').textContent = dashTime;
}

/* =====================================================
   MEMORY MATCH GAME
===================================================== */

function startMemory() {
    clearInterval(gameTimer);

    let n = +$('gameClass').value || 1;
    let pool = CHAPTERS.filter(c => +c.class === n);

    let pairs = [];

    pool.forEach(c => {
        let fact = get(c, 'summary.en', []);

        if (Array.isArray(fact) && fact.length) {
            pairs.push({
                a: get(c, 'chapter_title.en', 'Chapter'),
                b: fact[0]
            });
        }
    });

    pairs = pairs.sort(() => Math.random() - 0.5).slice(0, 6);

    if (!pairs.length) {
        $('gameArea').innerHTML =
            '<div class="panel empty">No revision facts for this class.</div>';
        return;
    }

    let cards = pairs.flatMap((p, i) => [
        { id: i, text: p.a, pair: i },
        { id: i + 6, text: p.b, pair: i }
    ]).sort(() => Math.random() - 0.5);

    memoryFirst = null;
    memoryLock = false;
    memoryPairs = 0;

    $('gameArea').innerHTML = `
        <div class="panel" style="max-width:760px;margin:auto">
            <h3>${t(
                'Match the chapter with its revision point',
                'ಅಧ್ಯಾಯವನ್ನು ಅದರ ಪುನರಾವರ್ತನಾ ಅಂಶದೊಂದಿಗೆ ಜೋಡಿಸಿ'
            )}</h3>

            <p style="color:var(--muted);font-size:12px">
                ${t('Find all six pairs.', 'ಆರು ಜೋಡಿಗಳನ್ನು ಹುಡುಕಿ.')}
            </p>

            <div class="memoryGrid">
                ${cards.map(c => `
                    <button class="memoryCard"
                        data-pair="${c.pair}"
                        data-id="${c.id}"
                        onclick="memoryFlip(this,'${esc(c.text).replace(/'/g, "\\'")}')">
                        ?
                    </button>
                `).join('')}
            </div>

            <p id="memoryStatus"
                style="text-align:center;color:var(--muted);font-size:12px;margin-top:15px">
                0 / 6 ${t('pairs matched', 'ಜೋಡಿಗಳು ಹೊಂದಿವೆ')}
            </p>
        </div>`;
}

function memoryFlip(btn, text) {
    if (
        memoryLock ||
        btn.classList.contains('matched') ||
        btn.classList.contains('open')
    ) return;

    btn.textContent = text;
    btn.classList.add('open');

    if (!memoryFirst) {
        memoryFirst = btn;
        return;
    }

    let second = btn;
    memoryLock = true;

    if (memoryFirst.dataset.pair === second.dataset.pair) {
        memoryFirst.classList.add('matched');
        second.classList.add('matched');

        memoryFirst.classList.remove('open');
        second.classList.remove('open');

        memoryPairs++;

        $('memoryStatus').textContent =
            `${memoryPairs} / 6 ${t('pairs matched', 'ಜೋಡಿಗಳು ಹೊಂದಿವೆ')}`;

        memoryFirst = null;
        memoryLock = false;

        if (memoryPairs === 6) {
            $('memoryStatus').textContent =
                t('Excellent! All pairs matched.', 'ಅದ್ಭುತ! ಎಲ್ಲಾ ಜೋಡಿಗಳು ಹೊಂದಿವೆ.');
        }
    } else {
        let first = memoryFirst;

        setTimeout(() => {
            first.textContent = '?';
            second.textContent = '?';

            first.classList.remove('open');
            second.classList.remove('open');

            memoryFirst = null;
            memoryLock = false;
        }, 850);
    }
}

/* =====================================================
   CLASS 10 EXAM INFORMATION
===================================================== */

function showExamInfo() {
    let p = QUIZ10.exam_pattern_from_model_papers || {};

    let sections = Object.entries(p).map(([sub, v]) => `
        <div style="border-top:1px solid var(--line);padding:12px 0">
            <b>${esc(sub)}</b>

            <div style="font-size:12px;color:var(--muted)">
                ${v.total_questions || 38} questions ·
                ${v.max_marks || 80} marks ·
                ${esc(v.time || '')}
            </div>

            ${v.sections
                ? '<ul>' + v.sections.map(s => `
                    <li>${esc(s.section)}: ${esc(s.type)} —
                        ${s.questions} questions × ${s.marks_each} marks
                    </li>
                `).join('') + '</ul>'
                : ''}
        </div>
    `).join('');

    $('gameArea').innerHTML = `
        <div class="panel" style="max-width:800px">
            <h3>${t(
                'SSLC 2026–27 pattern reference',
                'SSLC 2026–27 ಮಾದರಿ ಉಲ್ಲೇಖ'
            )}</h3>

            <div class="notice">
                ${t(
                    'This pattern is transcribed from the supplied Claude-created reference and has not been independently verified against official model papers. The website quiz bank is MCQ-based, so it does not reproduce the full written examination.',
                    'ಈ ಮಾದರಿಯನ್ನು ಒದಗಿಸಿದ Claude ಉಲ್ಲೇಖದಿಂದ ತೆಗೆದುಕೊಳ್ಳಲಾಗಿದೆ; ಅಧಿಕೃತ ಮಾದರಿ ಪ್ರಶ್ನೆಪತ್ರಿಕೆಗಳೊಂದಿಗೆ ಸ್ವತಂತ್ರವಾಗಿ ಪರಿಶೀಲಿಸಲಾಗಿಲ್ಲ. ವೆಬ್‌ಸೈಟ್ ರಸಪ್ರಶ್ನೆ MCQ ಆಧಾರಿತವಾಗಿದ್ದು ಪೂರ್ಣ ಲಿಖಿತ ಪರೀಕ್ಷೆಯನ್ನು ಪುನರುತ್ಪಾದಿಸುವುದಿಲ್ಲ.'
                )}
            </div>

            ${sections}

            <button class="btn dark"
                onclick="$('gameClass').value=10;updateGameClass();$('quizSubject').value='all';startQuiz()">
                ${t('Practise Class 10 questions', '10ನೇ ತರಗತಿ ಪ್ರಶ್ನೆಗಳ ಅಭ್ಯಾಸ')}
            </button>
        </div>`;
}

/* =====================================================
   LEARNING DASHBOARD
===================================================== */

function renderLearning() {
    let b = readStore('bookmarks');
    let c = readStore('completed');
    let q = readStore('quizHistory');

    $('bookmarkCount').textContent = b.length;
    $('completedCount').textContent = c.length;
    $('attemptCount').textContent = q.length;

    $('bestDash').textContent = Math.max(
        0,
        ...Array.from({ length: 10 }, (_, i) =>
            +(localStorage.getItem('vp_dash_best_' + (i + 1)) || 0)
        )
    );

    $('recentResults').innerHTML = q.length
        ? q.slice(0, 6).map(x => `
            <div class="chapter">
                <div>
                    <strong>Class ${x.class} · ${x.score}/${x.total}</strong>
                    <small>${x.date}</small>
                </div>
                <span class="tag">
                    ${Math.round(x.score / x.total * 100)}%
                </span>
            </div>
        `).join('')
        : `
            <div class="empty">
                ${t(
                    'No quiz attempts yet. Start a quiz to see your results here.',
                    'ಇನ್ನೂ ರಸಪ್ರಶ್ನೆ ಪ್ರಯತ್ನಗಳಿಲ್ಲ. ಫಲಿತಾಂಶ ನೋಡಲು ರಸಪ್ರಶ್ನೆ ಪ್ರಾರಂಭಿಸಿ.'
                )}
            </div>`;
}

/* =====================================================
   KANNADA GLOSSARY
===================================================== */

function renderKannadaGlossary() {
    let box = $('kannadaGlossary');

    if (!box) return;

    let q = ($('glossarySearch')?.value || '')
        .trim()
        .toLowerCase();

    let rows = (KANNADA_PACK.glossary_en_to_kn || [])
        .filter(x =>
            !q ||
            x.en.toLowerCase().includes(q) ||
            x.kn.includes(q) ||
            x.subject.toLowerCase().includes(q)
        )
        .slice(0, 60);

    box.innerHTML = rows.length
        ? rows.map(x => `
            <div class="chapter">
                <div>
                    <strong>${esc(x.en)}</strong>
                    <small>${esc(x.subject)}</small>
                </div>
                <span class="tag">${esc(x.kn)}</span>
            </div>
        `).join('')
        : `
            <div class="empty">
                ${t('No matching terms.', 'ಹೊಂದಾಣಿಕೆಯ ಪದಗಳು ಕಂಡುಬಂದಿಲ್ಲ.')}
            </div>`;
}

/* =====================================================
   START APPLICATION
===================================================== */

loadData();
