/**
 * Fearless Draft Board — UI controller.
 * Draft rules live in draft-engine.js (pure, unit-tested); this file owns
 * data loading (Riot Data Dragon with a bundled fallback), rendering,
 * the phase timer, persistence and series file export/import.
 */
(function () {
  "use strict";
  var E = window.DraftEngine;
  var STORAGE_KEY = "fdb-series-v1";
  var DDRAGON = "https://ddragon.leagueoflegends.com";

  var state = {
    champions: [],        // [{id, name, title, tags}]
    byId: {},
    version: null,
    dataSource: "",
    series: loadSeries(),
    selectedId: null,
    roleFilter: "All",
    search: "",
    timerSeconds: 30,
    timerLeft: 30,
    timerRunning: true,
    swapSidesNext: false
  };

  // ---------- persistence ----------
  function loadSeries() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (err) { /* fresh start */
    }
    return E.createSeries("Blue Team", "Red Team", "BO3");
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.series));
    } catch (err) {
    }
  }

  // ---------- data ----------
  function iconUrl(id) {
    return DDRAGON + "/cdn/" + state.version + "/img/champion/" + id + ".png";
  }

  function setChampions(list, version, source) {
    state.champions = list;
    state.version = version;
    state.dataSource = source;
    state.byId = {};
    list.forEach(function (c) {
      state.byId[c.id] = c;
    });
    document.getElementById("dataSourceNote").textContent =
        "Champion pool: " + list.length + " champions · Patch " + version + " · Source: " + source;
    renderAll();
  }

  function loadChampions() {
    fetch(DDRAGON + "/api/versions.json")
        .then(function (r) {
          return r.json();
        })
        .then(function (versions) {
          var v = versions[0];
          return fetch(DDRAGON + "/cdn/" + v + "/data/en_US/champion.json")
              .then(function (r) {
                return r.json();
              })
              .then(function (data) {
                var list = Object.keys(data.data).map(function (id) {
                  var c = data.data[id];
                  return {id: id, name: c.name, title: c.title, tags: c.tags};
                });
                list.sort(function (a, b) {
                  return a.name.localeCompare(b.name);
                });
                setChampions(list, v, "Riot Data Dragon (live)");
              });
        })
        .catch(function () {
          fetch("data/champions-fallback.json")
              .then(function (r) {
                return r.json();
              })
              .then(function (data) {
                setChampions(data.champions, data.version,
                    "bundled snapshot of Riot Data Dragon (offline fallback)");
              })
              .catch(function () {
                document.getElementById("dataSourceNote").textContent =
                    "Could not load champion data. Check your connection and reload.";
              });
        });
  }

  // ---------- helpers ----------
  function el(id) {
    return document.getElementById(id);
  }

  function champName(id) {
    return state.byId[id] ? state.byId[id].name : id;
  }

  function teamName(side) {
    return side === "blue" ? state.series.teamBlue : state.series.teamRed;
  }

  // ---------- rendering ----------
  function renderScoreboard() {
    var s = E.seriesScore(state.series);
    el("scoreDisplay").textContent = s.blue + " — " + s.red;
    el("teamBlueInput").value = state.series.teamBlue;
    el("teamRedInput").value = state.series.teamRed;
    el("formatSelect").value = state.series.format;
    el("bluePanelTitle").textContent = state.series.teamBlue + " (Blue)";
    el("redPanelTitle").textContent = state.series.teamRed + " (Red)";
  }

  function renderPhase() {
    var g = E.currentGame(state.series);
    var step = E.currentStep(state.series);
    if (!step) {
      el("phaseLabel").textContent = "Draft Complete";
      el("turnLabel").textContent = "Game " + g.number + " · All 20 steps locked in";
      return;
    }
    el("phaseLabel").textContent = E.phaseLabel(g.actions.length) + " · Game " + g.number;
    var sideHtml = step.side === "blue"
        ? '<span class="to-blue">' + escapeHtml(state.series.teamBlue) + "</span>"
        : '<span class="to-red">' + escapeHtml(state.series.teamRed) + "</span>";
    var actHtml = step.type === "ban"
        ? '<span class="act-ban">BAN</span>' : '<span class="act-pick">PICK</span>';
    el("turnLabel").innerHTML = "Game " + g.number + " · " + sideHtml + " to " + actHtml +
        " · Step " + (g.actions.length + 1) + " of 20";
  }

  function slotHtml(championId, isActive, isPreview) {
    var cls = "slot" + (isActive ? " active-slot" : "") + (isPreview ? " preview" : "");
    if (!championId) {
      return '<div class="' + cls + '"><span class="slot-empty">' +
          (isActive ? "— on the clock —" : "— empty —") + "</span></div>";
    }
    return '<div class="' + cls + '"><img src="' + iconUrl(championId) + '" alt="">' +
        '<span class="slot-name">' + escapeHtml(champName(championId)) + "</span></div>";
  }

  function renderSide(side) {
    var g = E.currentGame(state.series);
    var step = E.currentStep(state.series);
    var picks = E.picksOf(g, side);
    var bans = E.bansOf(g, side);
    var pickHtml = "", banHtml = "", i;
    for (i = 0; i < 5; i++) {
      var isActivePick = step && step.type === "pick" && step.side === side && picks.length === i;
      var previewPick = isActivePick && state.selectedId ? state.selectedId : null;
      pickHtml += slotHtml(picks[i] || previewPick, isActivePick, !!previewPick && !picks[i]);
    }
    for (i = 0; i < 5; i++) {
      var isActiveBan = step && step.type === "ban" && step.side === side && bans.length === i;
      var previewBan = isActiveBan && state.selectedId ? state.selectedId : null;
      banHtml += slotHtml(bans[i] || previewBan, isActiveBan, !!previewBan && !bans[i]);
    }
    el(side + "Picks").innerHTML = pickHtml;
    el(side + "Bans").innerHTML = banHtml;
  }

  function renderGrid() {
    var locked = E.fearlessLocked(state.series);
    var used = E.usedThisGame(state.series);
    var html = "";
    state.champions.forEach(function (c) {
      if (state.roleFilter !== "All" && c.tags.indexOf(state.roleFilter) === -1) return;
      if (state.search && c.name.toLowerCase().indexOf(state.search) === -1) return;
      var badge = "", unavailable = "";
      if (locked[c.id]) {
        badge = '<span class="badge lock">🔒 G' + locked[c.id] + "</span>";
        unavailable = " unavailable";
      } else if (used[c.id]) {
        badge = '<span class="badge used">' + (used[c.id] === "pick" ? "PICKED" : "BANNED") + "</span>";
        unavailable = " unavailable";
      }
      var sel = state.selectedId === c.id ? " selected" : "";
      html += '<button class="champ' + sel + unavailable + '" data-id="' + c.id + '">' +
          '<img src="' + iconUrl(c.id) + '" alt="" loading="lazy">' +
          '<span class="cname">' + escapeHtml(c.name) + "</span>" + badge + "</button>";
    });
    el("championGrid").innerHTML = html || '<p class="empty">No champions match your filters.</p>';
  }

  function renderSelected() {
    var info = el("selectedInfo");
    var btn = el("lockInBtn");
    var step = E.currentStep(state.series);
    if (!step) {
      info.textContent = "Draft complete — review the scouting panel.";
      btn.disabled = true;
      return;
    }
    if (!state.selectedId) {
      info.textContent = "Select a champion, then lock it in.";
      btn.disabled = true;
      return;
    }
    var legal = E.isLegal(state.series, state.selectedId);
    var c = state.byId[state.selectedId];
    if (!legal.ok) {
      info.innerHTML = "<strong>" + escapeHtml(c.name) + "</strong> — " +
          '<span class="warn">' + reasonText(legal.reason) + "</span>";
      btn.disabled = true;
      return;
    }
    info.innerHTML = "<strong>" + escapeHtml(c.name) + "</strong> · " + escapeHtml(c.title) +
        " → " + teamName(step.side) + " " + step.type.toUpperCase();
    btn.disabled = false;
  }

  function reasonText(reason) {
    if (reason === "fearless-locked") return "Fearless-locked: picked in an earlier game of this series.";
    if (reason === "already-used") return "Already picked or banned in this game.";
    if (reason === "draft-complete") return "This draft is complete.";
    return reason;
  }

  function renderScouting() {
    var locked = E.fearlessLocked(state.series);
    var lockedIds = Object.keys(locked);
    el("lockedList").innerHTML = lockedIds.length
        ? lockedIds.sort(function (a, b) {
          return champName(a).localeCompare(champName(b));
        }).map(function (id) {
          return '<span class="locked-item"><img src="' + iconUrl(id) + '" alt="">' +
              escapeHtml(champName(id)) + '<span class="gnum">G' + locked[id] + "</span></span>";
        }).join("")
        : '<p class="empty">None yet — finish a game to lock its picks.</p>';

    var stats = E.seriesStats(state.series);
    var rows = Object.keys(stats).map(function (id) {
      return {id: id, picks: stats[id].picks, bans: stats[id].bans, total: stats[id].picks + stats[id].bans};
    }).sort(function (a, b) {
      return b.total - a.total || b.picks - a.picks;
    }).slice(0, 10);
    el("contestedBody").innerHTML = rows.length
        ? rows.map(function (r) {
          return "<tr><td>" + escapeHtml(champName(r.id)) + "</td><td class='num'>" + r.picks +
              "</td><td class='num'>" + r.bans + "</td><td class='num'><strong>" + r.total + "</strong></td></tr>";
        }).join("")
        : '<tr><td colspan="4" class="empty">No actions yet.</td></tr>';

    var used = E.usedThisGame(state.series);
    var power = rows.filter(function (r) {
      return !locked[r.id] && !used[r.id];
    }).slice(0, 6);
    el("powerPicks").innerHTML = power.length
        ? power.map(function (r) {
          return '<span class="power-pick">' + escapeHtml(champName(r.id)) + "</span>";
        }).join("")
        : '<p class="empty">Contested champions that are still draftable will appear here.</p>';

    var done = state.series.games.filter(function (g) {
      return E.isGameComplete(g);
    });
    el("historyList").innerHTML = done.length
        ? done.map(function (g) {
          var bp = E.picksOf(g, "blue").map(champName).join(", ");
          var rp = E.picksOf(g, "red").map(champName).join(", ");
          var w = g.winner ? ' · <span class="winner-tag">Won by ' +
              escapeHtml(g.winner === "blue" ? state.series.teamBlue : state.series.teamRed) + "</span>" : "";
          return '<div class="history-item"><div class="h-title">Game ' + g.number + w + "</div>" +
              '<div class="comp"><strong>Blue:</strong> ' + escapeHtml(bp) + "<br><strong>Red:</strong> " +
              escapeHtml(rp) + "</div>" +
              (g.notes ? '<div class="comp">📝 ' + escapeHtml(g.notes) + "</div>" : "") + "</div>";
        }).join("")
        : '<p class="empty">No completed games yet.</p>';

    var complete = E.isGameComplete(E.currentGame(state.series));
    el("gameCompleteBox").classList.toggle("hidden", !complete);
    if (complete) {
      var g = E.currentGame(state.series);
      el("gameNotes").value = g.notes || "";
      el("winnerBlueBtn").classList.toggle("selected-winner", g.winner === "blue");
      el("winnerRedBtn").classList.toggle("selected-winner", g.winner === "red");
      var isLast = state.series.currentGame >= E.maxGames(state.series) || !!E.seriesWinner(state.series);
      el("nextGameBtn").textContent = isLast ? "Series finished ✓" : "Start next game →";
      el("nextGameBtn").disabled = isLast;
    }
  }

  function renderAll() {
    renderScoreboard();
    renderPhase();
    renderSide("blue");
    renderSide("red");
    renderGrid();
    renderSelected();
    renderScouting();
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (ch) {
      return {"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[ch];
    });
  }

  // ---------- actions ----------
  function doLockIn() {
    if (!state.selectedId) return;
    try {
      E.applyAction(state.series, state.selectedId);
    } catch (err) {
      return;
    }
    state.selectedId = null;
    resetTimer();
    save();
    renderAll();
  }

  function resetTimer() {
    state.timerLeft = state.timerSeconds;
    renderTimer();
  }

  function renderTimer() {
    var t = el("timerDisplay");
    var m = Math.floor(state.timerLeft / 60), s = state.timerLeft % 60;
    t.textContent = m + ":" + (s < 10 ? "0" : "") + s;
    t.classList.toggle("low", state.timerLeft <= 5);
  }

  setInterval(function () {
    if (!state.timerRunning || !E.currentStep(state.series)) return;
    state.timerLeft = Math.max(0, state.timerLeft - 1);
    renderTimer();
  }, 1000);

  // ---------- events ----------
  el("championGrid").addEventListener("click", function (ev) {
    var btn = ev.target.closest(".champ");
    if (!btn) return;
    state.selectedId = btn.getAttribute("data-id");
    renderGrid();
    renderSelected();
    renderSide("blue");
    renderSide("red");
  });
  el("championGrid").addEventListener("dblclick", function () {
    doLockIn();
  });
  el("lockInBtn").addEventListener("click", doLockIn);
  document.addEventListener("keydown", function (ev) {
    if (ev.key === "Enter" && state.selectedId && document.activeElement.tagName !== "INPUT" &&
        document.activeElement.tagName !== "TEXTAREA") doLockIn();
  });
  el("undoBtn").addEventListener("click", function () {
    E.undo(state.series);
    state.selectedId = null;
    resetTimer();
    save();
    renderAll();
  });
  el("searchInput").addEventListener("input", function (ev) {
    state.search = ev.target.value.trim().toLowerCase();
    renderGrid();
  });

  var roles = ["All", "Fighter", "Mage", "Assassin", "Tank", "Support", "Marksman"];
  el("roleFilters").innerHTML = roles.map(function (r) {
    return '<button class="chip' + (r === "All" ? " active" : "") + '" data-role="' + r + '">' + r + "</button>";
  }).join("");
  el("roleFilters").addEventListener("click", function (ev) {
    var chip = ev.target.closest(".chip");
    if (!chip) return;
    state.roleFilter = chip.getAttribute("data-role");
    Array.prototype.forEach.call(el("roleFilters").children, function (c) {
      c.classList.toggle("active", c.getAttribute("data-role") === state.roleFilter);
    });
    renderGrid();
  });

  el("teamBlueInput").addEventListener("change", function (ev) {
    state.series.teamBlue = ev.target.value.trim() || "Blue Team";
    save();
    renderAll();
  });
  el("teamRedInput").addEventListener("change", function (ev) {
    state.series.teamRed = ev.target.value.trim() || "Red Team";
    save();
    renderAll();
  });
  el("formatSelect").addEventListener("change", function (ev) {
    if (!confirm("Changing the format resets the current series. Continue?")) {
      ev.target.value = state.series.format;
      return;
    }
    state.series = E.createSeries(state.series.teamBlue, state.series.teamRed, ev.target.value);
    state.selectedId = null;
    resetTimer();
    save();
    renderAll();
  });
  el("resetSeriesBtn").addEventListener("click", function () {
    if (!confirm("Reset the whole series? This clears every game.")) return;
    state.series = E.createSeries(state.series.teamBlue, state.series.teamRed, state.series.format);
    state.selectedId = null;
    state.swapSidesNext = false;
    resetTimer();
    save();
    renderAll();
  });

  el("timerToggle").addEventListener("click", function () {
    state.timerRunning = !state.timerRunning;
    el("timerToggle").textContent = state.timerRunning ? "Pause" : "Resume";
  });

  el("winnerBlueBtn").addEventListener("click", function () {
    E.currentGame(state.series).winner = "blue";
    save();
    renderAll();
  });
  el("winnerRedBtn").addEventListener("click", function () {
    E.currentGame(state.series).winner = "red";
    save();
    renderAll();
  });
  el("gameNotes").addEventListener("input", function (ev) {
    E.currentGame(state.series).notes = ev.target.value;
    save();
  });
  el("swapSidesBtn").addEventListener("click", function () {
    state.swapSidesNext = !state.swapSidesNext;
    el("swapSidesBtn").textContent = state.swapSidesNext
        ? "Sides will swap ✓ (click to undo)" : "Swap sides next game";
  });
  el("nextGameBtn").addEventListener("click", function () {
    if (state.swapSidesNext) {
      var t = state.series.teamBlue;
      state.series.teamBlue = state.series.teamRed;
      state.series.teamRed = t;
      state.swapSidesNext = false;
      el("swapSidesBtn").textContent = "Swap sides next game";
    }
    if (E.nextGame(state.series)) {
      state.selectedId = null;
      resetTimer();
      save();
      renderAll();
      window.scrollTo({top: 0, behavior: "smooth"});
    }
  });

  el("exportBtn").addEventListener("click", function () {
    var blob = new Blob([JSON.stringify(state.series, null, 2)], {type: "application/json"});
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "fearless-series-" + state.series.teamBlue + "-vs-" + state.series.teamRed + ".json";
    a.click();
    URL.revokeObjectURL(a.href);
  });
  el("importFile").addEventListener("change", function (ev) {
    var file = ev.target.files[0];
    if (!file) return;
    file.text().then(function (text) {
      try {
        var parsed = JSON.parse(text);
        if (!parsed.games || !parsed.format) throw new Error("bad file");
        state.series = parsed;
        state.selectedId = null;
        resetTimer();
        save();
        renderAll();
      } catch (err) {
        alert("That file is not a valid Fearless Draft Board series export.");
      }
    });
  });

  // ---------- init ----------
  renderTimer();
  loadChampions();
  renderAll();
})();
