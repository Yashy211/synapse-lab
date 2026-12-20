/* Shared behaviour for the three module pages:
   lesson completion, quiz grading, and the module progress bar. */

document.addEventListener("DOMContentLoaded", () => {
  const moduleId = document.body.dataset.module;
  const mod = SL.MODULES.find(m => m.id === moduleId);
  if (!mod) return;

  /* ---------- Lessons ---------- */
  document.querySelectorAll("[data-lesson]").forEach(section => {
    const id = section.dataset.lesson;
    const title = mod.lessons.find(l => l.id === id).title;
    const btn = section.querySelector(".complete-btn");
    const status = section.querySelector(".complete-row .status");

    btn.addEventListener("click", () => {
      SL.completeLesson(id, title);
      const next = section.nextElementSibling && section.nextElementSibling.closest("[data-lesson]");
      if (next) next.scrollIntoView({ behavior: "smooth", block: "start" });
    });

    const paint = () => {
      const done = !!SL.state.lessons[id];
      btn.disabled = done;
      btn.classList.toggle("done", done);
      btn.textContent = done ? "Lesson complete" : `Mark lesson complete (+${SL.XP.lesson} XP)`;
      status.textContent = done ? "Saved to your dashboard." : "";
    };
    paint();
    document.addEventListener("sl:update", paint);
  });

  /* ---------- Lesson pills + module progress ---------- */
  function paintProgress() {
    document.querySelectorAll("[data-lesson-link]").forEach(a => {
      a.classList.toggle("done", !!SL.state.lessons[a.dataset.lessonLink]);
    });
    const st = SL.moduleStatus(mod);
    const quizPill = document.querySelector('.lesson-nav a[href="#quiz"]');
    if (quizPill) quizPill.classList.toggle("done", st.quizPassed);
    const box = document.querySelector("[data-module-stats]");
    if (box) {
      box.querySelector(".progress-line span").style.width = st.pct + "%";
      box.querySelector(".pct").textContent = `${st.pct}% complete`;
      box.querySelector(".lessons").textContent = `${st.lessonsDone} of ${st.lessonsTotal} lessons`;
      box.querySelector(".quiz-best").textContent =
        st.quizScore === undefined ? "Quiz not taken" : `Best quiz score ${st.quizScore}/5`;
    }
  }
  paintProgress();
  document.addEventListener("sl:update", paintProgress);

  /* ---------- Quiz ---------- */
  const form = document.querySelector("form.quiz");
  if (!form) return;
  const qid = form.dataset.quiz;
  const questions = window.QUIZ || [];
  const list = form.querySelector(".questions");

  questions.forEach((q, i) => {
    const fs = document.createElement("fieldset");
    const lg = document.createElement("legend");
    lg.textContent = `${i + 1}. ${q.q}`;
    fs.appendChild(lg);
    q.options.forEach((opt, j) => {
      const label = document.createElement("label");
      label.className = "opt";
      const input = document.createElement("input");
      input.type = "radio";
      input.name = `q${i}`;
      input.value = j;
      const span = document.createElement("span");
      span.textContent = opt;
      label.append(input, span);
      fs.appendChild(label);
    });
    const ex = document.createElement("p");
    ex.className = "explain";
    ex.textContent = q.why;
    fs.appendChild(ex);
    list.appendChild(fs);
  });

  const result = form.querySelector(".quiz-result");
  const retry = form.querySelector(".retry-btn");
  const submit = form.querySelector(".submit-btn");

  form.addEventListener("submit", e => {
    e.preventDefault();
    const answers = questions.map((_, i) => form.querySelector(`input[name="q${i}"]:checked`));
    const missing = answers.findIndex(a => !a);
    if (missing !== -1) {
      result.className = "quiz-result quiz-error";
      result.textContent = `Answer question ${missing + 1} before checking.`;
      list.children[missing].querySelector("input").focus();
      return;
    }
    let score = 0;
    questions.forEach((q, i) => {
      const fs = list.children[i];
      fs.querySelectorAll(".opt").forEach((lab, j) => {
        lab.classList.remove("correct", "incorrect");
        if (j === q.answer) lab.classList.add("correct");
        else if (lab.querySelector("input").checked) lab.classList.add("incorrect");
      });
      fs.querySelectorAll("input").forEach(inp => (inp.disabled = true));
      if (Number(answers[i].value) === q.answer) score++;
    });
    form.classList.add("graded");
    const gained = SL.recordQuiz(qid, score, form.dataset.title);
    const passed = score >= SL.PASS_SCORE;
    result.className = "quiz-result";
    result.textContent =
      `You scored ${score}/5. ` +
      (passed ? "Quiz passed. " : `You need ${SL.PASS_SCORE}/5 to pass, so read the explanations and try again. `) +
      (gained > 0 ? `+${gained} XP.` : "Your best score is kept.");
    submit.hidden = true;
    retry.hidden = false;
    result.focus();
  });

  retry.addEventListener("click", () => {
    form.reset();
    form.classList.remove("graded");
    form.querySelectorAll(".opt").forEach(l => l.classList.remove("correct", "incorrect"));
    form.querySelectorAll("input").forEach(inp => (inp.disabled = false));
    result.textContent = "";
    submit.hidden = false;
    retry.hidden = true;
    list.firstElementChild.scrollIntoView({ behavior: "smooth", block: "start" });
  });
});
