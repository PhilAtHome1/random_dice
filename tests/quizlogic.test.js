const test = require('node:test');
const assert = require('node:assert');
const L = require('../js/quizlogic.js');

test('Brett: 36 Felder, je Kategorie 1 Hauptfeld und 4 Kategoriefelder, 6 Nochmal-Felder', () => {
  assert.strictEqual(L.BOARD.length, 36);
  for (let c = 0; c < 6; c++) {
    assert.strictEqual(L.BOARD.filter((f) => f.type === 'hub' && f.cat === c).length, 1);
    assert.strictEqual(L.BOARD.filter((f) => f.type === 'cat' && f.cat === c).length, 4);
  }
  assert.strictEqual(L.BOARD.filter((f) => f.type === 'again').length, 6);
});

test('Zielfelder in beide Richtungen, über den Ringanfang hinweg', () => {
  assert.deepStrictEqual(L.targets(0, 3), [3, 33]);
  assert.deepStrictEqual(L.targets(34, 4), [2, 30]);
  assert.deepStrictEqual(L.path(34, 2, 1), [35, 0, 1, 2]);
  assert.deepStrictEqual(L.path(1, 34, -1), [0, 35, 34]);
});

test('Schnellspiel: Runde wird zu Ende gespielt, wer vorne liegt gewinnt', () => {
  const q = L.quickNew(3, 2);
  // Runde 1: alle richtig -> 1/1/1
  assert.strictEqual(L.quickAnswer(q, true), null);
  assert.strictEqual(L.quickAnswer(q, true), null);
  assert.strictEqual(L.quickAnswer(q, true), null);
  // Runde 2: Spieler 0 erreicht das Ziel, die anderen kommen noch dran
  assert.strictEqual(L.quickAnswer(q, true), null);
  assert.strictEqual(L.quickCurrent(q), 1);
  assert.strictEqual(L.quickAnswer(q, false), null);
  assert.strictEqual(L.quickAnswer(q, false), 0);
});

test('Schnellspiel: Gleichstand führt zum Stechen nur unter den Besten', () => {
  const q = L.quickNew(3, 1);
  L.quickAnswer(q, true); // 0
  L.quickAnswer(q, false); // 1
  assert.strictEqual(L.quickAnswer(q, true), null); // 2 -> Gleichstand 0 und 2
  assert.deepStrictEqual(q.active, [0, 2]);
  assert.strictEqual(q.tiebreak, true);
  assert.strictEqual(L.quickCurrent(q), 0);
  L.quickAnswer(q, false); // beide falsch -> weiter Stechen
  assert.strictEqual(L.quickAnswer(q, false), null);
  L.quickAnswer(q, false);
  assert.strictEqual(L.quickAnswer(q, true), 2);
});

test('Schnellspiel allein: gewinnt sofort beim Erreichen des Ziels', () => {
  const q = L.quickNew(1, 2);
  assert.strictEqual(L.quickAnswer(q, true), null);
  assert.strictEqual(L.quickAnswer(q, false), null);
  assert.strictEqual(L.quickAnswer(q, true), 0);
});
