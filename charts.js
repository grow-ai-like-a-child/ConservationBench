"use strict";

// Figure 2. Both plots use the same row numbers as the published tables.
function drawModelCharts() {
  const names = $("#pin-model");
  const chartSize = 6;
  const fit = modelFit();
  let selected = 1;
  let offset = 0;
  let sorted = [...models];

  publishedScores.forEach(([name], id) => names.add(new Option(name, id)));
  $("#correlation").textContent = "Fit · r = " + fit.r.toFixed(3);
  function choose(id, follow = true) {
    selected = id;
    names.value = id;
    const [,x,y] = publishedScores[id];
    $("#point-values").textContent = "Conserving " + x.toFixed(2) + "%  ·  Control " + y.toFixed(2) + "%";
    if (follow && id) {
      const pos = sorted.findIndex(m => m.rank === id);
      const start = Math.floor(pos / chartSize) * chartSize;
      if (offset !== start) {
        offset = start;
        drawRanks();
      }
    }
    all(".rank-item").forEach(b => b.setAttribute("aria-pressed", +b.dataset.id === id));
    const dot = $("#scatter [data-id='" + id + "']");
    $("#highlight").setAttribute("cx", dot.getAttribute("cx"));
    $("#highlight").setAttribute("cy", dot.getAttribute("cy"));
  }

  function drawRanks() {
    const rows = [{rank:0,row:publishedScores[0]}, ...sorted.slice(offset, offset+chartSize)];
    $("#rank-chart").replaceChildren();
    for (const {rank,row} of rows) {
      const button = document.createElement("button");
      button.className = "rank-item";
      button.dataset.id = rank;
      button.setAttribute("aria-pressed", rank === selected);
      button.setAttribute("aria-label", row[0] + ", average " + row[3] + "%, strict pair " + row[4] + "%");
      button.title = row[0];
      button.innerHTML = '<span class="model-name"></span><b></b><b></b><span class="tracks"><i></i><i></i></span>';
      button.firstChild.textContent = row[0];
      button.querySelectorAll("b").forEach((b,i) => { b.textContent = row[3+i].toFixed(2) + "%"; });
      button.querySelectorAll("i").forEach((bar,i) => { bar.style.width = row[3+i] + "%"; });
      button.onclick = () => choose(rank);
      $("#rank-chart").append(button);
    }
    const last = offset + rows.length - 1;
    $("#rank-range").textContent = (offset+1) + "–" + last + " of " + models.length + " models";
    $("#bars-prev").disabled = !offset;
    $("#bars-next").disabled = last === models.length;
  }

  function scatter() {
    const host = $("#scatter");
    const width = Math.max(Math.round(host.clientWidth),240);
    const height = Math.min(342, Math.round(width * .93));
    const x = v => 36 + (width - 54) * v/100;
    const y = v => height - 44 - (height - 74) * v/100;
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 " + width + " " + height);
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", "Conserving accuracy on the horizontal axis, control accuracy on the vertical axis. Pearson correlation " + fit.r.toFixed(3) + " across 112 models. Select a model below to inspect exact scores.");
    const add = (parent, tag, attrs, label) => {
      const node = document.createElementNS(svg.namespaceURI, tag);
      Object.entries(attrs).forEach(([key,v]) => node.setAttribute(key,v));
      if (label !== undefined) node.textContent = label;
      parent.append(node);
      return node;
    };
    const line = (a,b,c,d,cls) => add(svg, "line", {x1:x(a),y1:y(b),x2:x(c),y2:y(d),class:cls});
    for (let v=0;v<=100;v+=20) {
      line(0,v,100,v,"grid");
      line(v,0,v,100,"grid");
      add(svg,"text",{x:x(v),y:y(0)+17,"text-anchor":"middle"},v);
      add(svg,"text",{x:x(0)-9,y:y(v)+4,"text-anchor":"end"},v);
    }
    add(svg,"text",{x:x(0), y:13, class:"axis"},"Control accuracy (%)");
    add(svg,"text",{x:x(50), y:height-3, class:"axis","text-anchor":"middle"},"Conserving accuracy (%)");
    line(0,0,100,100,"equal");
    line(0,fit.intercept,100,fit.intercept+100*fit.slope,"fit");
    publishedScores.forEach(([name,conserve,control],id) => {
      const dot = add(svg,"circle",{cx:x(conserve),cy:y(control),r:id ? 4.6 : 6,
        "data-id":id,class:id ? "point" : "point human"});
      add(dot,"title",{},name + " · " + conserve.toFixed(2) + "% conserving · " + control.toFixed(2) + "% control");
      dot.onclick = () => choose(id);
    });
    add(svg,"circle",{id:"highlight",r:8.5,cx:x(publishedScores[selected][1]),cy:y(publishedScores[selected][2])});
    host.replaceChildren(svg);
  }
  $("#rank-by").onchange = e => {
    const key = +e.target.value;
    sorted.sort((a,b) => b.row[key] - a.row[key] || a.rank - b.rank);
    offset = 0;
    drawRanks();
    choose(sorted[0].rank);
  };
  function flip(dir) {
    offset += dir*chartSize;
    drawRanks();
    choose(sorted[offset].rank);
  }
  $("#bars-prev").onclick = () => flip(-1);
  $("#bars-next").onclick = () => flip(1);
  names.onchange = () => choose(+names.value);
  $("#bias-example").onclick = () => {
    choose(publishedScores.findIndex(row => row[0] === "InternVL-3.5-1B-MPO"));
    $(".main-plots").scrollIntoView({block:"center"});
  };
  $(".main-plots").hidden = false;
  scatter();
  drawRanks();
  choose(selected);
  new ResizeObserver(scatter).observe($("#scatter"));
}

// Figures 3–6 and 16. Values below are published aggregate values, not trial data.
function drawFindings() {
  function matrix(host, title, columns, data, paint) {
    const table = document.createElement("table");
    table.className = "matrix";
    table.createCaption().textContent = title;
    const head = table.createTHead().insertRow();
    for (const label of columns) {
      const th = document.createElement("th");
      th.scope = "col";
      th.textContent = label;
      head.append(th);
    }
    const body = table.createTBody();
    for (const [label,...values] of data) {
      const row = body.insertRow();
      const th = document.createElement("th");
      th.scope = "row";
      th.textContent = label;
      row.append(th);
      values.forEach(value => paint(row.insertCell(),value));
    }
    host.replaceChildren(table);
  }
  const transitions = [
    [["Same",85.7,8.1,6.3],["More",71.5,17.1,11.4],["Less",75.4,13.7,10.9]],
    [["Same",73.7,11.3,15.0],["More",69.1,14.0,16.9],["Less",68.2,13.8,18.0]]
  ];
  const tabs = all("#transitions button");
  function changeInput(index) {
    tabs.forEach((b,i) => b.setAttribute("aria-pressed",i === index));
    matrix($("#matrix"),"Answer transitions · " + tabs[index].textContent,
      ["Original","Same","More","Less"],transitions[index],(cell,p) => {
        cell.textContent = p.toFixed(1) + "%";
        cell.style.backgroundColor = "rgba(34,59,234," + (p/100) + ")";
        if (p >= 60) cell.style.color = "white";
      });
  }
  tabs.forEach((b,i) => b.onclick = () => changeInput(i));
  changeInput(0);

  // §4.4 reports repeated-measures ANOVA p-values. No reconstruction of box plots.
  matrix($("#effects"),"Main effects · ANOVA p-values",
    ["Factor","Number & length","Volume & size"],
    [["Prompt","<0.001","0.114"],["Frame count","0.416","0.032"],["Sampling","0.258","0.0002"]],
    (cell,p) => {
      cell.textContent = p;
      if (+p.replace("<","") < .05) cell.className = "significant";
    });
  $("#effects").insertAdjacentHTML("beforeend","<p>Blue marks p &lt; 0.05. A significant effect does not imply that adding frames helps.</p>");

  function bars(target,title,rows,maximum,digits) {
    const box = $(target);
    const label = document.createElement("h4");
    label.textContent = title;
    box.append(label);
    for (const [name, value, n] of rows) {
      const row = document.createElement("div");
      row.className = "measure";
      row.innerHTML = "<span></span><i><i></i></i><b></b>";
      row.firstChild.textContent = name;
      row.querySelector("i i").style.width = (value/maximum*100) + "%";
      row.lastChild.textContent = digits ? value.toFixed(digits) : value.toLocaleString("en");
      if (n) {
        const sample = document.createElement("small");
        sample.textContent = "n=" + n;
        row.append(sample);
      }
      box.append(row);
    }
  }
  bars("#scaling","Variance explained by model size · R²",
    [["Conserving",.019],["Control",.239]],1,3);
  bars("#benchmarks","Pearson r and number of shared models",
    [["NaturalBench",.86,11],["RealWorldQA",.70,56],["MMStar",.69,65],["PhysBench",.64,18],
     ["BLINK",.62,52],["MME-RealWorld",.59,7],["MMBench-Video",.58,12],["Video-MME",.56,12],["MLVU",.45,12]],1,2);
  bars("#attention","Qwen2.5-VL-7B-Instruct · 2,304 control trials",
    [["False “same”",1512],["Correct",439],["Other errors",353]],2304,0);
  all(".mini").forEach(node => node.hidden = false);
}
drawModelCharts();
drawFindings();
