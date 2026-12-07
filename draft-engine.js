/**
 * Fearless Draft Board — core draft engine (pure logic, no DOM).
 *
 * Implements the standard professional League of Legends pick/ban order
 * (20 steps) plus Fearless Draft series rules: any champion PICKED in a
 * completed game of the series is locked out of the champion pool for
 * every later game in that series.
 *
 * Works in the browser (window.DraftEngine) and in Node (module.exports)
 * so the state machine can be unit-tested headlessly.
 */
(function (global) {
  "use strict";

  // Standard pro draft order: 6 bans, 6 picks, 4 bans, 4 picks.
  var DRAFT_ORDER = [
    {type: "ban", side: "blue"}, {type: "ban", side: "red"},
    {type: "ban", side: "blue"}, {type: "ban", side: "red"},
    {type: "ban", side: "blue"}, {type: "ban", side: "red"},
    {type: "pick", side: "blue"},
    {type: "pick", side: "red"}, {type: "pick", side: "red"},
    {type: "pick", side: "blue"}, {type: "pick", side: "blue"},
    {type: "pick", side: "red"},
    {type: "ban", side: "red"}, {type: "ban", side: "blue"},
    {type: "ban", side: "red"}, {type: "ban", side: "blue"},
    {type: "pick", side: "red"},
    {type: "pick", side: "blue"}, {type: "pick", side: "blue"},
    {type: "pick", side: "red"}
  ];

  function phaseLabel(stepIndex) {
    if (stepIndex < 6) return "Ban Phase 1";
    if (stepIndex < 12) return "Pick Phase 1";
    if (stepIndex < 16) return "Ban Phase 2";
    if (stepIndex < 20) return "Pick Phase 2";
    return "Draft Complete";
  }

  function emptyGame(gameNumber) {
    return {
      number: gameNumber,
      actions: [], // [{type:'ban'|'pick', side:'blue'|'red', championId}]
      notes: "",
      winner: null // 'blue' | 'red' | null
    };
  }

  function createSeries(teamBlue, teamRed, format) {
    return {
      teamBlue: teamBlue || "Blue Team",
      teamRed: teamRed || "Red Team",
      format: format || "BO3", // BO1 | BO3 | BO5
      games: [emptyGame(1)],
      currentGame: 1
    };
  }

  function maxGames(series) {
    return {BO1: 1, BO3: 3, BO5: 5}[series.format] || 3;
  }

  function currentGame(series) {
    return series.games[series.currentGame - 1];
  }

  /** Champions picked in any completed (earlier) game — Fearless-locked. */
  function fearlessLocked(series) {
    var locked = {};
    series.games.forEach(function (g, idx) {
      if (idx === series.currentGame - 1) return; // not the in-progress game
      g.actions.forEach(function (a) {
        if (a.type === "pick") locked[a.championId] = g.number;
      });
    });
    return locked; // {championId: gameNumberWherePicked}
  }

  /** Champions already used (picked or banned) in the in-progress game. */
  function usedThisGame(series) {
    var used = {};
    currentGame(series).actions.forEach(function (a) {
      used[a.championId] = a.type;
    });
    return used;
  }

  function currentStep(series) {
    var g = currentGame(series);
    if (g.actions.length >= DRAFT_ORDER.length) return null;
    return DRAFT_ORDER[g.actions.length];
  }

  function isLegal(series, championId) {
    if (!currentStep(series)) return {ok: false, reason: "draft-complete"};
    if (fearlessLocked(series)[championId]) return {ok: false, reason: "fearless-locked"};
    if (usedThisGame(series)[championId]) return {ok: false, reason: "already-used"};
    return {ok: true};
  }

  function applyAction(series, championId) {
    var step = currentStep(series);
    var legal = isLegal(series, championId);
    if (!legal.ok) throw new Error("Illegal action: " + legal.reason);
    currentGame(series).actions.push({
      type: step.type, side: step.side, championId: championId
    });
    return step;
  }

  function undo(series) {
    return currentGame(series).actions.pop() || null;
  }

  function picksOf(game, side) {
    return game.actions.filter(function (a) {
      return a.type === "pick" && a.side === side;
    })
        .map(function (a) {
          return a.championId;
        });
  }

  function bansOf(game, side) {
    return game.actions.filter(function (a) {
      return a.type === "ban" && a.side === side;
    })
        .map(function (a) {
          return a.championId;
        });
  }

  function isGameComplete(game) {
    return game.actions.length >= DRAFT_ORDER.length;
  }

  /** Advance to the next game. Returns false when the series is over. */
  function nextGame(series) {
    if (series.currentGame >= maxGames(series)) return false;
    series.games.push(emptyGame(series.currentGame + 1));
    series.currentGame += 1;
    return true;
  }

  /** Series-wide pick/ban statistics for the scouting panel. */
  function seriesStats(series) {
    var stats = {}; // id -> {picks, bans, games:Set}
    series.games.forEach(function (g) {
      var seen = {};
      g.actions.forEach(function (a) {
        if (!stats[a.championId]) stats[a.championId] = {picks: 0, bans: 0, games: 0};
        if (a.type === "pick") stats[a.championId].picks += 1; else stats[a.championId].bans += 1;
        seen[a.championId] = true;
      });
      Object.keys(seen).forEach(function (id) {
        stats[id].games += 1;
      });
    });
    return stats;
  }

  /** Series score from recorded game winners. */
  function seriesScore(series) {
    var score = {blue: 0, red: 0};
    series.games.forEach(function (g) {
      if (g.winner === "blue") score.blue += 1;
      if (g.winner === "red") score.red += 1;
    });
    return score;
  }

  function seriesWinner(series) {
    var need = Math.floor(maxGames(series) / 2) + 1;
    var s = seriesScore(series);
    if (s.blue >= need) return "blue";
    if (s.red >= need) return "red";
    return null;
  }

  var api = {
    DRAFT_ORDER: DRAFT_ORDER,
    phaseLabel: phaseLabel,
    createSeries: createSeries,
    maxGames: maxGames,
    currentGame: currentGame,
    fearlessLocked: fearlessLocked,
    usedThisGame: usedThisGame,
    currentStep: currentStep,
    isLegal: isLegal,
    applyAction: applyAction,
    undo: undo,
    picksOf: picksOf,
    bansOf: bansOf,
    isGameComplete: isGameComplete,
    nextGame: nextGame,
    seriesStats: seriesStats,
    seriesScore: seriesScore,
    seriesWinner: seriesWinner
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.DraftEngine = api;
})(typeof window !== "undefined" ? window : globalThis);
