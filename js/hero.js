/* Home page hero: a chatbot "choosing" its next word, one guess at a time.
   Probabilities are illustrative (labelled as such on the page). */

document.addEventListener("DOMContentLoaded", () => {
  const box = document.getElementById("predictor");
  if (!box) return;
  const sentenceEl = box.querySelector(".sentence");
  const list = box.querySelector(".prob-list");
  const toggle = box.querySelector("#hero-toggle");

  const examples = [
    { text: "The best way to study for a test is to", options: [["practice", .41], ["start", .22], ["review", .17], ["sleep", .11], ["read", .09]] },
    { text: "Plants make their own food using energy from the", options: [["sun", .78], ["light", .12], ["soil", .05], ["water", .03], ["air", .02]] },
    { text: "Before you trust an answer from AI, you should", options: [["check", .46], ["verify", .27], ["ask", .12], ["read", .09], ["always", .06]] },
  ];

  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let i = 0, timer = null, playing = !reduce;

  function show(ex, reveal) {
    sentenceEl.textContent = ex.text + " ";
    const next = document.createElement("span");
    next.className = "next";
    if (reveal) next.textContent = ex.options[0][0];
    else next.appendChild(Object.assign(document.createElement("span"), { className: "caret" }));
    sentenceEl.appendChild(next);
    list.innerHTML = "";
    ex.options.forEach(([w, p], idx) => {
      const li = document.createElement("li");
      li.className = "prob-row" + (reveal && idx === 0 ? " chosen" : "");
      li.innerHTML = `<span class="word"></span><span class="track"><span class="fill"></span></span><span class="pct"></span>`;
      li.querySelector(".word").textContent = w;
      li.querySelector(".pct").textContent = Math.round(p * 100) + "%";
      list.appendChild(li);
      const fill = li.querySelector(".fill");
      if (reduce) fill.style.width = p * 100 + "%";
      else setTimeout(() => (fill.style.width = p * 100 + "%"), 80 + idx * 90);
    });
  }

  function step() {
    const ex = examples[i];
    show(ex, false);
    timer = setTimeout(() => {
      show(ex, true);
      i = (i + 1) % examples.length;
      if (playing) timer = setTimeout(step, 3200);
    }, 1500);
  }

  toggle.addEventListener("click", () => {
    playing = !playing;
    toggle.textContent = playing ? "Pause" : "Play";
    toggle.setAttribute("aria-pressed", String(!playing));
    clearTimeout(timer);
    if (playing) step();
  });

  if (playing) { step(); }
  else {
    show(examples[0], true);
    toggle.textContent = "Play";
  }
});
