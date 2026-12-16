"use strict";

const $ = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
const examples = {
  volume: {
    question: "In which sequence does all the liquid reach the second glass?",
    answer: 0,
    why: "The first glass ends up empty in A. In B, some liquid stays behind.",
    scenes: ["Yellow liquid in the tall glass", "Liquid pouring into the short glass", "Empty tall glass beside the short glass",
      "Two glasses before the pour", "Liquid flowing from the tall glass", "Liquid in both glasses"]
  },
  number: {
    question: "Which sequence ends with the same number of coins in both rows?",
    answer: 1,
    why: "B ends with three coins in each row. In A, a fourth coin joins the top row.",
    scenes: ["Two rows of three coins", "A hand moves the coins apart", "Three coins in each row, with the top row spread out",
      "Two rows of three coins on a brown table", "A hand at the end of the upper row", "Four coins above and three below"]
  },
  length: {
    question: "In which sequence do the straws stay the same length?",
    answer: 1,
    why: "In B, one straw slides sideways. In A, the experimenter extends the yellow straw.",
    scenes: ["Two striped straws aligned at both ends", "A finger moves one straw", "Two straws with offset endpoints",
      "A yellow straw above an orange straw", "Two hands pull on the yellow straw", "The yellow straw extends farther than the orange one"]
  },
  size: {
    question: "Which sequence keeps the same amount of dough in the final shape?",
    answer: 0,
    why: "In A, the whole ball is flattened. In B, some dough stays in the hand.",
    scenes: ["A small ball of yellow dough", "A palm presses on the dough", "The dough after flattening",
      "A ball of dough on a tabletop", "A hand grasps the dough", "The remaining dough on the table"]
  }
};
const domains = Object.keys(examples);
const choices = ["A", "B"];
const answers = new Map();
const viewer = $("dialog");
let current = "volume";
let frameIndex = 0;

function frameAt(index) {
  const slot = Math.floor(index / 3);
  const step = index % 3;
  const source = (slot === examples[current].answer ? 0 : 3) + step;
  return {
    url: "figure/" + current + "-" + (source + 1) + ".jpg",
    alt: examples[current].scenes[source],
    label: "Sequence " + choices[slot] + " · " + ["Before", "During", "After"][step]
  };
}

function showFrame(index) {
  frameIndex = (index + 6) % 6;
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

function checkAnswer(slot) {
  const {answer, why} = examples[current];
  answers.set(current, slot);
  all(".select").forEach((button, i) => {
    button.classList.add(i === answer ? "correct" : "incorrect");
    button.setAttribute("aria-pressed", i === slot);
    button.disabled = true;
  });
  const verdict = document.createElement("strong");
  verdict.textContent = (slot === answer ? "Correct. " : "The answer is " + choices[answer] + ". ");
  $("#feedback").replaceChildren(verdict, why);
}

function displayPair(domain) {
  current = domain;
  all("[data-domain]").forEach(button => {
    button.setAttribute("aria-pressed", button.dataset.domain === domain);
  });
  $("#question").textContent = examples[domain].question;
  $("#sequences").replaceChildren();
  choices.forEach((name, slot) => {
    const row = document.createElement("div");
    row.className = "sequence";
    const pick = document.createElement("button");
    pick.className = "select";
    pick.textContent = "Sequence " + name;
    pick.setAttribute("aria-pressed", false);
    pick.onclick = () => checkAnswer(slot);
    row.append(pick);
    for (let step = 0; step < 3; step++) {
      const index = slot * 3 + step;
      const {label, alt, url} = frameAt(index);
      const button = document.createElement("button");
      button.className = "frame";
      button.setAttribute("aria-label", "Enlarge " + label + ". " + alt);
      button.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#expand"/></svg>';
      const image = new Image(1072, 608);
      image.alt = alt;
      image.src = url;
      button.append(image);
      button.onclick = () => showFrame(index);
      row.append(button);
    }
    $("#sequences").append(row);
  });
  $("#feedback").textContent = "Choose sequence A or B.";
  if (answers.has(domain)) checkAnswer(answers.get(domain));
}
all("[data-domain]").forEach(button => button.onclick = () => displayPair(button.dataset.domain));
$("#next").onclick = () => {
  const next = domains[(domains.indexOf(current) + 1) % domains.length];
  displayPair(next);
  $('.domains [aria-pressed="true"]').focus({preventScroll:true});
  $(".domains").scrollIntoView({block:"nearest"});
};
displayPair(current);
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
