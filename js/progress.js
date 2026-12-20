/* Synapse Lab progress engine.
   All progress lives in localStorage on the student's own device:
   no accounts, no server, nothing personal collected. */

const SL = (() => {
  const KEY = "synapseLab.v1";

  const XP = { lesson: 20, activity: 15, perCorrect: 10 };
  const PASS_SCORE = 4; // out of 5 questions

  const MODULES = [
    {
      id: "fundamentals", title: "How AI works", href: "fundamentals.html",
      lessons: [
        { id: "f1", title: "What AI is, and isn't" },
        { id: "f2", title: "How machines learn" },
        { id: "f3", title: "Neural networks and chatbots" },
      ],
      activity: { id: "act-bigram", title: "Train a tiny language model" },
      quiz: "q-fundamentals",
    },
    {
      id: "tools", title: "Using AI tools well", href: "tools.html",
      lessons: [
        { id: "t1", title: "The AI toolbox" },
        { id: "t2", title: "Writing prompts that work" },
        { id: "t3", title: "Study with AI, not instead of it" },
      ],
      activity: { id: "act-prompt", title: "Build a five-part prompt" },
      quiz: "q-tools",
    },
    {
      id: "ethics", title: "Using AI responsibly", href: "ethics.html",
      lessons: [
        { id: "e1", title: "Honesty and schoolwork" },
        { id: "e2", title: "Bias and fairness" },
        { id: "e3", title: "Privacy, accuracy and impact" },
      ],
      activity: { id: "act-scenarios", title: "Make the call: six scenarios" },
      quiz: "q-ethics",
    },
  ];

  // Level titles. Each level needs 100 XP.
  const LEVELS = ["Curious", "Explorer", "Builder", "Practitioner", "AI-literate"];
  const XP_PER_LEVEL = 100;

  const BADGES = [
    { id: "first-step", name: "First step", desc: "Finish any lesson", color: "#2A4BD7", shape: "circle" },
    { id: "model-trainer", name: "Model trainer", desc: "Train the tiny language model", color: "#2A4BD7", shape: "hex" },
    { id: "pattern-spotter", name: "Pattern spotter", desc: "Complete How AI works", color: "#23804F", shape: "shield" },
    { id: "prompt-engineer", name: "Prompt engineer", desc: "Build a prompt with all five parts", color: "#2A4BD7", shape: "hex" },
    { id: "tool-smith", name: "Tool smith", desc: "Complete Using AI tools well", color: "#23804F", shape: "shield" },
    { id: "judgment-call", name: "Judgment call", desc: "Decide all six ethics scenarios", color: "#2A4BD7", shape: "hex" },
    { id: "ethics-guardian", name: "Ethics guardian", desc: "Complete Using AI responsibly", color: "#23804F", shape: "shield" },
    { id: "perfect-score", name: "Perfect score", desc: "Get 5 out of 5 on any quiz", color: "#C8372F", shape: "star" },
    { id: "ai-literate", name: "AI-literate", desc: "Complete all three modules", color: "#1A2747", shape: "star" },
  ];

  function blank() {
    return { lessons: {}, activities: {}, quizzes: {}, badges: {}, log: [] };
  }

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return blank();
      return Object.assign(blank(), JSON.parse(raw));
    } catch (e) {
      return blank(); // storage blocked or corrupted: start fresh, never crash the page
    }
  }

  let state = load();

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* private mode: progress lasts for this visit only */ }
  }

  function totalXP(s = state) {
    let xp = 0;
    xp += Object.keys(s.lessons).length * XP.lesson;
    xp += Object.keys(s.activities).length * XP.activity;
    for (const id in s.quizzes) xp += s.quizzes[id] * XP.perCorrect;
    return xp;
  }

  function maxXP() {
    let xp = 0;
    MODULES.forEach(m => { xp += m.lessons.length * XP.lesson + XP.activity + 5 * XP.perCorrect; });
    return xp;
  }

  function levelInfo(xp = totalXP()) {
    const idx = Math.min(Math.floor(xp / XP_PER_LEVEL), LEVELS.length - 1);
    const into = idx === LEVELS.length - 1 ? XP_PER_LEVEL : xp % XP_PER_LEVEL;
    return { level: idx + 1, title: LEVELS[idx], into, needed: XP_PER_LEVEL, isMax: idx === LEVELS.length - 1 };
  }

  function moduleStatus(m) {
    const lessonsDone = m.lessons.filter(l => state.lessons[l.id]).length;
    const quizScore = state.quizzes[m.quiz];
    const quizPassed = quizScore !== undefined && quizScore >= PASS_SCORE;
    const activityDone = !!state.activities[m.activity.id];
    // Steps: each lesson, the activity, and passing the quiz
    const steps = m.lessons.length + 2;
    const doneSteps = lessonsDone + (activityDone ? 1 : 0) + (quizPassed ? 1 : 0);
    return {
      lessonsDone, lessonsTotal: m.lessons.length, quizScore, quizPassed, activityDone,
      pct: Math.round((doneSteps / steps) * 100),
      complete: lessonsDone === m.lessons.length && quizPassed,
    };
  }

  function earnedBadgeIds() {
    const st = id => moduleStatus(MODULES.find(m => m.id === id));
    const has = {
      "first-step": Object.keys(state.lessons).length > 0,
      "model-trainer": !!state.activities["act-bigram"],
      "prompt-engineer": !!state.activities["act-prompt"],
      "judgment-call": !!state.activities["act-scenarios"],
      "pattern-spotter": st("fundamentals").complete,
      "tool-smith": st("tools").complete,
      "ethics-guardian": st("ethics").complete,
      "perfect-score": Object.values(state.quizzes).some(v => v === 5),
      "ai-literate": MODULES.every(m => moduleStatus(m).complete),
    };
    return BADGES.filter(b => has[b.id]).map(b => b.id);
  }

  // After any change: award new badges, detect level-ups, toast, re-render header.
  function commit(label, gained) {
    const beforeLevel = levelInfo(totalXP(state._prev || state)).level;
    delete state._prev;
    if (gained > 0) state.log.unshift({ t: Date.now(), label, xp: gained });
    state.log = state.log.slice(0, 30);

    const newBadges = earnedBadgeIds().filter(id => !state.badges[id]);
    newBadges.forEach(id => { state.badges[id] = Date.now(); });
    save();

    if (gained > 0) toast(`+${gained} XP`, label);
    newBadges.forEach(id => {
      const b = BADGES.find(x => x.id === id);
      toast("Badge", `${b.name} unlocked`);
    });
    const after = levelInfo();
    if (after.level > beforeLevel) toast(`Level ${after.level}`, `You're now ${after.title}`);

    renderHeader();
    document.dispatchEvent(new CustomEvent("sl:update"));
  }

  function snapshot() { state._prev = JSON.parse(JSON.stringify(state)); }

  function completeLesson(id, title) {
    if (state.lessons[id]) return false;
    snapshot();
    state.lessons[id] = Date.now();
    commit(`Finished "${title}"`, XP.lesson);
    return true;
  }

  function completeActivity(id, title) {
    if (state.activities[id]) return false;
    snapshot();
    state.activities[id] = Date.now();
    commit(`Activity: ${title}`, XP.activity);
    return true;
  }

  // Quizzes keep the best score; only improvement earns XP.
  function recordQuiz(id, score, title) {
    const prev = state.quizzes[id] || 0;
    if (score <= prev && state.quizzes[id] !== undefined) { commit("", 0); return 0; }
    snapshot();
    state.quizzes[id] = score;
    const gained = (score - prev) * XP.perCorrect;
    commit(`Quiz: ${title} (${score}/5)`, gained);
    return gained;
  }

  function reset() {
    state = blank();
    save();
    renderHeader();
    document.dispatchEvent(new CustomEvent("sl:update"));
  }

  /* ---------- UI helpers ---------- */
  function toast(big, small) {
    let stack = document.querySelector(".toast-stack");
    if (!stack) {
      stack = document.createElement("div");
      stack.className = "toast-stack";
      stack.setAttribute("role", "status");
      stack.setAttribute("aria-live", "polite");
      document.body.appendChild(stack);
    }
    const el = document.createElement("div");
    el.className = "toast";
    el.innerHTML = `<span class="plus"></span><span></span>`;
    el.children[0].textContent = big;
    el.children[1].textContent = small;
    stack.appendChild(el);
    while (stack.children.length > 3) stack.firstElementChild.remove(); // keep the corner calm
    setTimeout(() => el.remove(), 3800);
  }

  function renderHeader() {
    const chip = document.querySelector(".xp-chip");
    if (!chip) return;
    const xp = totalXP();
    const lv = levelInfo(xp);
    chip.querySelector(".lvl").textContent = lv.level;
    chip.querySelector(".xp-num").textContent = `${xp} XP`;
    chip.querySelector(".mini-bar span").style.width = `${(lv.into / lv.needed) * 100}%`;
    chip.setAttribute("aria-label", `Level ${lv.level}, ${lv.title}, ${xp} XP. Open your progress dashboard.`);
  }

  function badgeSVG(b, size = 58) {
    const c = b.color;
    const shapes = {
      circle: `<circle cx="32" cy="32" r="26" fill="${c}"/>`,
      hex: `<polygon points="32,5 56,18.5 56,45.5 32,59 8,45.5 8,18.5" fill="${c}"/>`,
      shield: `<path d="M32 4 L56 12 V30 C56 46 45 55 32 60 C19 55 8 46 8 30 V12 Z" fill="${c}"/>`,
      star: `<polygon points="32,4 39.5,23 60,24 44,37 49.5,57 32,46 14.5,57 20,37 4,24 24.5,23" fill="${c}"/>`,
    };
    return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true">
      ${shapes[b.shape]}
      <circle cx="32" cy="32" r="11" fill="#F5E04F" stroke="#1A2747" stroke-width="2.5"/>
      <path d="M27 32.5 l3.5 3.5 l7 -8" fill="none" stroke="#1A2747" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>`;
  }

  function initNav() {
    const btn = document.querySelector(".menu-btn");
    const links = document.querySelector(".nav-links");
    if (btn && links) {
      btn.addEventListener("click", () => {
        const open = links.classList.toggle("open");
        btn.setAttribute("aria-expanded", open);
      });
    }
    const yr = document.querySelector("[data-year]");
    if (yr) yr.textContent = new Date().getFullYear();
    renderHeader();
  }

  document.addEventListener("DOMContentLoaded", initNav);

  return {
    MODULES, BADGES, XP, PASS_SCORE,
    get state() { return state; },
    totalXP, maxXP, levelInfo, moduleStatus, earnedBadgeIds,
    completeLesson, completeActivity, recordQuiz, reset, toast, badgeSVG,
  };
})();
