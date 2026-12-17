"use strict";

const $ = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];

function setupGallery() {
  const images = all(".art img");
  const controls = all("[data-slide]");
  const playback = $("#autoplay");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let index = images.findIndex(image => image.getAttribute("aria-hidden") === "false");
  let playing = !motion.matches;
  let timer;

  function show(next) {
    index = next;
    images.forEach((image, i) => {
      image.setAttribute("aria-hidden", i !== next);
      controls[i].setAttribute("aria-pressed", i === next);
    });
  }
  function schedule() {
    clearInterval(timer);
    if (playing && !document.hidden) {
      timer = setInterval(() => show((index + 1) % images.length), 5000);
    }
    playback.setAttribute("aria-label", playing ? "Pause rotation" : "Start rotation");
    playback.querySelector("path").setAttribute("d", playing ? "M6 4h4v16H6zM14 4h4v16h-4z" : "M6 3v18l15-9z");
  }
  controls.forEach((button, i) => button.onclick = () => {
    playing = false;
    show(i);
    schedule();
  });
  playback.onclick = () => { playing = !playing; schedule(); };
  motion.addEventListener("change", () => { if (motion.matches) { playing = false; schedule(); } });
  document.addEventListener("visibilitychange", schedule);
  $(".slides").hidden = false;
  schedule();
}
setupGallery();

// Each question uses one three-panel sequence from Figure 1.
const examples = {
  volume: {
    question: "Is the amount of liquid in the left glass in the first image the same as in the right glass in the final image?",
    choices: ["No, the left glass in the first image has more liquid", "Yes, they are the same", "No, the right glass in the final image has more liquid"],
    trials: [
      { first: 1, answer: "B", why: "All the liquid moves from the tall glass into the short one.",
        frames: ["Yellow liquid in the tall glass", "Liquid pouring into the short glass", "Empty tall glass beside the short glass"] },
      { first: 4, answer: "A", why: "Some liquid stays in the left glass, so the right glass receives only part of the original amount.",
        frames: ["Two glasses before the pour", "Liquid flowing from the tall glass", "Liquid in both glasses"] }
    ]
  },
  number: {
    question: "Is the number of coins in the upper row the same as in the lower row in the final image?",
    choices: ["No, the lower row has more coins", "No, the upper row has more coins", "Yes, they are the same"],
    trials: [
      { first: 4, answer: "B", why: "A fourth coin joins the upper row. The lower row still has three.",
        frames: ["Two rows of three coins on a brown table", "A hand at the end of the upper row", "Four coins above and three below"] },
      { first: 1, answer: "C", why: "The upper row spreads out, but each row still has three coins.",
        frames: ["Two rows of three coins", "A hand moves the coins apart", "Three coins in each row, with the upper row spread out"] }
    ]
  },
  length: {
    question: "Is the length of the upper straw the same as the length of the lower straw in the final image?",
    choices: ["No, the upper straw is longer", "No, the lower straw is longer", "Yes, they are the same"],
    trials: [
      { first: 4, answer: "A", why: "Pulling the yellow straw at both ends makes it longer than the orange straw.",
        frames: ["A yellow straw above an orange straw", "Two hands pull on the yellow straw", "The yellow straw extends farther than the orange one"] },
      { first: 1, answer: "C", why: "The upper straw slides to the left. Both straws keep their original length.",
        frames: ["Two striped straws aligned at both ends", "A finger moves one straw", "Two straws with offset endpoints"] }
    ]
  },
  size: {
    question: "Is the size of the playdough in the first image the same as in the final image?",
    choices: ["No, the playdough in the final image is larger", "No, the playdough in the first image is larger", "Yes, they are the same"],
    trials: [
      { first: 1, answer: "C", why: "Flattening the ball changes its shape. All the playdough stays on the table.",
        frames: ["A small ball of yellow playdough", "A palm presses on the playdough", "The playdough after flattening"] },
      { first: 4, answer: "A", why: "The hand presses more playdough onto the ball before flattening it.",
        frames: ["A ball of playdough on a tabletop", "A hand holding playdough against the ball", "A wide, flattened piece of playdough"] }
    ]
  }
};
const questions = Object.entries(examples).flatMap(([domain, example]) =>
  example.trials.map(trial => ({domain, ...trial}))
);
const letters = ["A", "B", "C"];
const stages = ["Before", "During", "After"];
const viewer = $("dialog");
let current = 0;
let frameIndex = 0;

function frameAt(index) {
  const {domain, first, frames} = questions[current];
  return {
    url: "figure/" + domain + "-" + (first + index) + ".jpg",
    alt: frames[index],
    label: stages[index]
  };
}

function showFrame(index) {
  frameIndex = (index + stages.length) % stages.length;
  const frame = frameAt(frameIndex);
  $("#large").src = frame.url;
  $("#large").alt = frame.alt;
  $("#frame-label").textContent = frame.label;
  if (!viewer.open) viewer.showModal();
}
$("#back").onclick = () => showFrame(frameIndex - 1);
$("#forward").onclick = () => showFrame(frameIndex + 1);
viewer.addEventListener("keydown", event => {
  if (event.key === "ArrowLeft") showFrame(frameIndex - 1);
  if (event.key === "ArrowRight") showFrame(frameIndex + 1);
});
viewer.addEventListener("click", event => {
  if (event.target === viewer) viewer.close();
});

function checkAnswer(letter) {
  const trial = questions[current];
  trial.selected = letter;
  all(".select").forEach((button, i) => {
    const chosen = letters[i] === letter;
    const correct = letters[i] === trial.answer;
    button.classList.toggle("correct", correct);
    button.classList.toggle("incorrect", chosen && !correct);
    button.setAttribute("aria-pressed", chosen);
    button.disabled = true;
  });
  const verdict = document.createElement("strong");
  verdict.textContent = letter === trial.answer ? "Correct. " : "The answer is " + trial.answer + ". ";
  $("#feedback").replaceChildren(verdict, trial.why);
}

function displayQuestion(index) {
  current = index;
  const {domain, selected} = questions[current];
  const {question, choices} = examples[domain];
  all("[data-domain]").forEach(button => {
    button.setAttribute("aria-pressed", button.dataset.domain === domain);
  });
  $("#progress").textContent = "Question " + (index + 1) + " of " + questions.length;
  $("#question").textContent = question;
  $("#frames").replaceChildren(...stages.map((label, step) => {
    const {alt, url} = frameAt(step);
    const button = document.createElement("button");
    button.className = "frame";
    button.setAttribute("aria-label", "Enlarge " + label + ". " + alt);
    button.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#expand"/></svg>';
    const image = new Image(1072, 608);
    image.alt = alt;
    image.src = url;
    button.append(image, label);
    button.onclick = () => showFrame(step);
    return button;
  }));
  $("#choices").replaceChildren(...choices.map((choice, i) => {
    const pick = document.createElement("button");
    pick.className = "select";
    pick.setAttribute("aria-pressed", false);
    const letter = document.createElement("span");
    letter.textContent = letters[i];
    pick.append(letter, " " + choice);
    pick.onclick = () => checkAnswer(letters[i]);
    return pick;
  }));
  $("#feedback").textContent = "Choose one answer.";
  if (selected) checkAnswer(selected);
}

all("[data-domain]").forEach(button => {
  button.onclick = () => displayQuestion(questions.findIndex(q => q.domain === button.dataset.domain));
});
function stepQuestion(step) {
  displayQuestion((current + step + questions.length) % questions.length);
  $("#question").focus({preventScroll:true});
  $(".domains").scrollIntoView({block:"nearest"});
}
$("#previous").onclick = () => stepQuestion(-1);
$("#next").onclick = () => stepQuestion(1);
displayQuestion(current);
$("#quiz").hidden = false;

const citation = $("#bib").textContent.trim();
all("[data-copy]").forEach(button => {
  let timer;
  button.onclick = async () => {
    let ok = false;
    try {
      await navigator.clipboard.writeText(citation);
      ok = true;
    } catch {
      const selection = window.getSelection();
      selection.selectAllChildren($("#bib"));
      try { ok = document.execCommand("copy"); } catch { /* manual copy */ }
      if (ok) selection.removeAllRanges();
      else $("#bib").scrollIntoView({block:"center"});
    }
    const status = ok ? "Copied!" : "Text selected";
    button.querySelector("span").textContent = status;
    $("#notice").textContent = ok ? "BibTeX copied" : "Use the copy command to copy the selected citation.";
    clearTimeout(timer);
    timer = setTimeout(() => {
      button.querySelector("span").textContent = "Copy BibTeX";
      $("#notice").textContent = "";
    }, 2400);
  };
});

const models = publishedScores.slice(1).map((row,i) => ({rank:i+1,row}));

// Both the scatter plot and the reproduction panel use the full table.
function modelFit() {
  const mean = col => models.reduce((sum,{row}) => sum + row[col],0) / models.length;
  const x = mean(1), y = mean(2);
  let xx = 0, yy = 0, xy = 0;
  for (const {row} of models) {
    xx += (row[1]-x)**2;
    yy += (row[2]-y)**2;
    xy += (row[1]-x) * (row[2]-y);
  }
  return {r: xy / Math.sqrt(xx * yy), slope: xy / xx, intercept: y - x * xy / xx};
}
$("#calculate").hidden = false;
$("#calculate").onclick = () => {
  const best = models.reduce((a,b) => a.row[3] >= b.row[3] ? a : b).row;
  const below = models.filter(({row}) => row[4] < 10).length;
  const {r} = modelFit();
  $("#computed").textContent = [
    best[0] + " leads at " + best[3].toFixed(2) + "% average accuracy.",
    below + "/" + models.length + " models (" + (below/models.length*100).toFixed(1) + "%) scored below 10% on pairs.",
    "Conserving vs. control accuracy · Pearson r = " + r.toFixed(3)
  ].join("\n");
};

const size = 10;
let sortBy = 3, descending = true, page = 0;
const normalize = name => name.toLowerCase().replace(/[^a-z0-9]/g, "");
function updateTable() {
  const input = $("#filter").value.trim();
  const query = normalize(input);
  const filtered = models.filter(({row}) => !input || (query && normalize(row[0]).includes(query)));
  filtered.sort((a,b) => {
    const diff = sortBy ? a.row[sortBy] - b.row[sortBy] : a.row[0].localeCompare(b.row[0], "en", {numeric:true});
    return (descending ? -diff : diff) || a.rank - b.rank;
  });
  all("[data-sort]").forEach(button => {
    const th = button.parentElement;
    if (+button.dataset.sort === sortBy) th.setAttribute("aria-sort", descending ? "descending" : "ascending");
    else th.removeAttribute("aria-sort");
  });
  const first = page * size;
  $("#metric").value = String(sortBy);
  $("#order").textContent = descending ? "↓" : "↑";
  $("#order").setAttribute("aria-label", descending ? "Sort ascending" : "Sort descending");
  const body = $("#scores");
  body.replaceChildren();
  filtered.slice(first, first + size).forEach(({rank,row}) => {
    const tr = body.insertRow();
    tr.insertCell().textContent = rank;
    row.forEach((value, index) => {
      const cell = tr.insertCell();
      cell.textContent = index ? value.toFixed(2) : value;
      if (index) cell.dataset.metric = $("#metric").options[index].textContent;
      if (index === sortBy) cell.className = "sorted";
    });
  });
  const end = Math.min(first + size, filtered.length);
  $("#count").textContent = filtered.length ? (first+1) + "–" + end + " of " + filtered.length + (filtered.length === 1 ? " model" : " models") : "No matching models. Try a shorter name.";
  $("#prev-page").disabled = page === 0;
  $("#next-page").disabled = end === filtered.length;
}
function sortResults(col) {
  descending = col === sortBy ? !descending : col !== 0;
  sortBy = col;
  page = 0;
  updateTable();
}
all("[data-sort]").forEach(button => button.onclick = () => sortResults(+button.dataset.sort));
$("#metric").onchange = event => sortResults(+event.target.value);
$("#order").onclick = () => sortResults(sortBy);
$("#filter").oninput = () => { page = 0; updateTable(); };
function turnPage(delta) {
  page += delta;
  updateTable();
  $(".table-top").scrollIntoView({block:"nearest"});
}
$("#prev-page").onclick = () => turnPage(-1);
$("#next-page").onclick = () => turnPage(1);
updateTable();
$("#leaderboard").hidden = false;
