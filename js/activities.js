/* Interactive activities. Each one only runs if its container is on the page. */

/* Shared tokenizer: lowercase words, keep sentence-ending periods as their own token */
function tokenize(text) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9'.\s]/g, " ")
    .replace(/\./g, " . ")
    .split(/\s+/)
    .filter(Boolean);
}

/* Count which word follows which (a "bigram" model) */
function trainBigrams(tokens) {
  const counts = {};
  for (let i = 0; i < tokens.length - 1; i++) {
    const a = tokens[i], b = tokens[i + 1];
    counts[a] = counts[a] || {};
    counts[a][b] = (counts[a][b] || 0) + 1;
  }
  return counts;
}

function nextWordProbs(model, word) {
  const row = model[word];
  if (!row) return [];
  const total = Object.values(row).reduce((s, n) => s + n, 0);
  return Object.entries(row)
    .map(([w, n]) => ({ word: w, p: n / total }))
    .sort((a, b) => b.p - a.p);
}

function renderProbRows(ul, probs, chosen) {
  ul.innerHTML = "";
  probs.slice(0, 5).forEach(({ word, p }) => {
    const li = document.createElement("li");
    li.className = "prob-row" + (word === chosen ? " chosen" : "");
    li.innerHTML = `<span class="word"></span><span class="track"><span class="fill"></span></span><span class="pct"></span>`;
    li.querySelector(".word").textContent = word === "." ? "(end)" : word;
    li.querySelector(".pct").textContent = Math.round(p * 100) + "%";
    ul.appendChild(li);
    requestAnimationFrame(() => { li.querySelector(".fill").style.width = (p * 100) + "%"; });
  });
}

/* ---------- Activity 1: tiny language model ---------- */
function initBigram() {
  const root = document.getElementById("bigram");
  if (!root) return;
  const corpus = root.querySelector("#corpus");
  const trainBtn = root.querySelector("#train-btn");
  const startIn = root.querySelector("#start-word");
  const genBtn = root.querySelector("#gen-btn");
  const out = root.querySelector("#gen-out");
  const probs = root.querySelector("#bigram-probs");
  const info = root.querySelector("#train-info");
  let model = null;
  let generated = false;

  trainBtn.addEventListener("click", () => {
    const tokens = tokenize(corpus.value);
    if (tokens.length < 10) {
      info.textContent = "Add more text first. The model needs at least 10 words to find any patterns.";
      model = null;
      genBtn.disabled = true;
      return;
    }
    model = trainBigrams(tokens);
    const vocab = Object.keys(model).length;
    info.textContent = `Trained on ${tokens.length} words with ${vocab} different words in its vocabulary. Now pick a start word.`;
    genBtn.disabled = false;
    showProbs();
  });

  function showProbs() {
    if (!model) return;
    const w = tokenize(startIn.value)[0];
    const p = w ? nextWordProbs(model, w) : [];
    if (!w) { probs.innerHTML = ""; return; }
    if (!p.length) {
      probs.innerHTML = "";
      out.textContent = `The model never saw "${w}" followed by anything, so it has no guess. A real model has the same blind spot for things missing from its training data.`;
      return;
    }
    renderProbRows(probs, p);
  }
  startIn.addEventListener("input", showProbs);

  genBtn.addEventListener("click", () => {
    if (!model) return;
    let w = tokenize(startIn.value)[0];
    if (!w || !model[w]) {
      out.textContent = "Pick a start word that appears in your training text.";
      return;
    }
    const words = [w];
    for (let i = 0; i < 14; i++) {
      const p = nextWordProbs(model, w);
      if (!p.length) break;
      // Sample by probability, like a chatbot with some "temperature"
      let r = Math.random(), pick = p[p.length - 1].word;
      for (const { word, p: pr } of p) { if ((r -= pr) <= 0) { pick = word; break; } }
      words.push(pick);
      if (pick === ".") break;
      w = pick;
    }
    out.textContent = words.join(" ").replace(/ \./g, ".");
    if (!generated) {
      generated = true;
      SL.completeActivity("act-bigram", "Train a tiny language model");
    }
  });

  root.querySelectorAll("[data-corpus]").forEach(chip => {
    chip.addEventListener("click", () => {
      corpus.value = document.getElementById(chip.dataset.corpus).textContent.trim();
      info.textContent = "New text loaded. Select Train model to learn from it.";
      model = null;
      genBtn.disabled = true;
      probs.innerHTML = "";
    });
  });
}

/* ---------- Activity 2: prompt builder ---------- */
function initPromptBuilder() {
  const root = document.getElementById("prompt-builder");
  if (!root) return;
  const parts = ["role", "context", "task", "format", "constraints"];
  const labels = {
    role: "a role for the AI",
    context: "context about you",
    task: "a clear task",
    format: "the output format",
    constraints: "limits or rules",
  };
  const fields = Object.fromEntries(parts.map(p => [p, root.querySelector(`#pb-${p}`)]));
  const out = root.querySelector("#pb-out");
  const meter = root.querySelectorAll(".meter span");
  const tip = root.querySelector("#pb-tip");
  const copyBtn = root.querySelector("#pb-copy");
  let awarded = false;

  const examples = {
    biology: {
      role: "Act as a patient biology tutor.",
      context: "I'm a 10th grader studying for a test on cell respiration. I understand glycolysis but get lost after that.",
      task: "Explain the Krebs cycle step by step, then ask me 3 questions to check I understood.",
      format: "Use short numbered steps and one everyday analogy.",
      constraints: "Don't give me the answers to your questions until I reply. Keep it under 250 words.",
    },
    essay: {
      role: "Act as a writing coach who gives feedback but never rewrites my work.",
      context: "This is my draft introduction for an English essay on The Great Gatsby. My teacher allows AI feedback but not AI writing.",
      task: "Point out where my thesis is unclear and what evidence would strengthen it.",
      format: "Give 3 bullet points, most important first.",
      constraints: "Don't write any sentences for me. Quote my own words when you point to a problem.",
    },
  };

  function update() {
    const filled = parts.filter(p => fields[p].value.trim().split(/\s+/).filter(Boolean).length >= 3);
    meter.forEach((m, i) => m.classList.toggle("on", i < filled.length));
    const text = parts.map(p => fields[p].value.trim()).filter(Boolean).join("\n\n");
    out.textContent = text || "Your prompt will appear here as you fill in the parts.";
    const missing = parts.filter(p => !filled.includes(p));
    if (missing.length === 0) {
      tip.textContent = "All five parts are in. This prompt tells the AI who to be, who you are, what to do, how to answer and what to avoid.";
      if (!awarded) { awarded = true; SL.completeActivity("act-prompt", "Build a five-part prompt"); }
    } else {
      tip.textContent = `Strength ${filled.length}/5. Still missing: ${missing.map(m => labels[m]).join(", ")}. Each part needs at least three words.`;
    }
  }
  parts.forEach(p => fields[p].addEventListener("input", update));

  root.querySelectorAll("[data-example]").forEach(btn => {
    btn.addEventListener("click", () => {
      const ex = examples[btn.dataset.example];
      parts.forEach(p => (fields[p].value = ex[p]));
      update();
    });
  });
  root.querySelector("#pb-clear").addEventListener("click", () => {
    parts.forEach(p => (fields[p].value = ""));
    update();
  });
  copyBtn.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(out.textContent);
      copyBtn.textContent = "Copied";
    } catch (e) {
      copyBtn.textContent = "Copy failed. Select the text instead.";
    }
    setTimeout(() => (copyBtn.textContent = "Copy prompt"), 2000);
  });
  update();
}

/* ---------- Activity 3: ethics scenarios ---------- */
function initScenarios() {
  const root = document.getElementById("scenarios");
  if (!root) return;
  const choices = { ok: "Fine to do", ask: "Check the rules first", no: "Crosses the line" };
  const items = [
    {
      text: "You paste your finished history essay into an AI tool and ask it to list grammar mistakes. You fix them yourself.",
      answer: "ok",
      why: "This is like using a spell checker. The ideas and writing are still yours. If your teacher's policy says no AI at all, it would still need permission.",
    },
    {
      text: "Your take-home quiz says \"no outside help.\" You ask a chatbot to solve question 4.",
      answer: "no",
      why: "The rules for this task were already stated. Using AI here is the same as asking another person for the answer.",
    },
    {
      text: "You ask an AI to write your college application essay, then change a few words so it sounds like you.",
      answer: "no",
      why: "The essay is meant to show who you are. Presenting AI writing as your own story is dishonest, even with edits. Always read each college's rules on AI before you apply.",
    },
    {
      text: "You use an AI image generator to make a poster image for a class project and don't mention it.",
      answer: "ask",
      why: "Some teachers allow AI images; some don't. Either way, say that the image was AI-generated, the same way you'd credit a photo you found.",
    },
    {
      text: "Before a chemistry test, you ask an AI to quiz you with practice questions on balancing equations.",
      answer: "ok",
      why: "Using AI as a study partner builds your own understanding. Double-check any answer key it gives you, because it can make arithmetic mistakes.",
    },
    {
      text: "To get better feedback, you paste a group chat with your friends' names and messages into an AI tool.",
      answer: "no",
      why: "Those messages belong to your friends too. Don't share other people's personal information with an AI service without their permission.",
    },
  ];

  const answered = new Set();
  items.forEach((it, i) => {
    const div = document.createElement("div");
    div.className = "scenario";
    div.innerHTML = `<p><strong>Scenario ${i + 1}.</strong> <span class="txt"></span></p><div class="choices" role="group" aria-label="Your decision for scenario ${i + 1}"></div><p class="feedback" aria-live="polite"></p>`;
    div.querySelector(".txt").textContent = it.text;
    const group = div.querySelector(".choices");
    Object.entries(choices).forEach(([key, label]) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "chip choice-btn";
      b.textContent = label;
      b.setAttribute("aria-pressed", "false");
      b.addEventListener("click", () => {
        group.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", "false"));
        b.setAttribute("aria-pressed", "true");
        div.classList.add("answered");
        const fb = div.querySelector(".feedback");
        const right = key === it.answer;
        fb.innerHTML = `<strong class="${right ? "right" : "wrong"}"></strong> `;
        fb.firstChild.textContent = right ? "Good call." : `Most schools would say: ${choices[it.answer].toLowerCase()}.`;
        fb.append(it.why);
        answered.add(i);
        root.querySelector("#scen-count").textContent = `${answered.size} of ${items.length} decided`;
        if (answered.size === items.length) SL.completeActivity("act-scenarios", "Make the call: six scenarios");
      });
      group.appendChild(b);
    });
    root.querySelector(".scenario-list").appendChild(div);
  });
}

document.addEventListener("DOMContentLoaded", () => {
  initBigram();
  initPromptBuilder();
  initScenarios();
});
