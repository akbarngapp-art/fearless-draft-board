/**
 * Headless rule checks for the Fearless Draft engine.
 * Run: node test/engine.test.js
 */
"use strict";
const assert = require("assert");
const E = require("../draft-engine.js");

// The pro draft has exactly 20 steps: 10 bans + 10 picks.
assert.equal(E.DRAFT_ORDER.length, 20);
assert.equal(E.DRAFT_ORDER.filter((s) => s.type === "ban").length, 10);
assert.equal(E.DRAFT_ORDER.filter((s) => s.type === "pick").length, 10);

// Play a complete game with 20 distinct champions.
const series = E.createSeries("Cloud9", "Team Liquid", "BO3");
const champs = Array.from({ length: 60 }, (_, i) => "Champ" + i);
for (let i = 0; i < 20; i++) E.applyAction(series, champs[i]);
assert.equal(E.isGameComplete(E.currentGame(series)), true);
assert.equal(E.currentStep(series), null);

// Fearless rule: a champion PICKED in game 1 is locked in game 2...
E.currentGame(series).winner = "blue";
assert.equal(E.nextGame(series), true);
const game1Picks = E.picksOf(series.games[0], "blue").concat(E.picksOf(series.games[0], "red"));
assert.equal(game1Picks.length, 10);
assert.equal(E.isLegal(series, game1Picks[0]).reason, "fearless-locked");
assert.equal(E.fearlessLocked(series)[game1Picks[0]], 1);

// ...but a champion that was only BANNED in game 1 stays available.
const game1Bans = E.bansOf(series.games[0], "blue");
assert.equal(E.isLegal(series, game1Bans[0]).ok, true);

// A champion cannot be used twice inside one game; undo frees it again.
E.applyAction(series, "FreshPick");
assert.equal(E.isLegal(series, "FreshPick").reason, "already-used");
E.undo(series);
assert.equal(E.isLegal(series, "FreshPick").ok, true);

// Series statistics and score.
const stats = E.seriesStats(series);
assert.equal(stats[game1Picks[0]].picks, 1);
assert.equal(stats[game1Bans[0]].bans, 1);
assert.deepEqual(E.seriesScore(series), { blue: 1, red: 0 });
assert.equal(E.seriesWinner(series), null); // BO3 needs 2 wins

console.log("engine.test.js: all checks passed");
