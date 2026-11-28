// Quiz – Spielregeln ohne Oberfläche (Brett, Zugziele, Schnellspiel-Wertung).
(function (root) {
  'use strict';

  const CATS = 6;
  const SEG = 6; // Felder pro Abschnitt: Hauptfeld + 5
  const SIZE = CATS * SEG; // 36 Felder im Ring

  // Ring: Abschnitt s beginnt mit dem Hauptfeld der Kategorie s.
  // Danach 4 Kategoriefelder der anderen Kategorien und in der Mitte ein „Nochmal würfeln“-Feld.
  const BOARD = [];
  for (let s = 0; s < CATS; s++) {
    BOARD.push({ type: 'hub', cat: s });
    BOARD.push({ type: 'cat', cat: (s + 1) % CATS });
    BOARD.push({ type: 'cat', cat: (s + 2) % CATS });
    BOARD.push({ type: 'again' });
    BOARD.push({ type: 'cat', cat: (s + 4) % CATS });
    BOARD.push({ type: 'cat', cat: (s + 5) % CATS });
  }

  // Mögliche Zielfelder nach einem Wurf: im und gegen den Uhrzeigersinn
  function targets(pos, roll) {
    const a = (pos + roll) % SIZE;
    const b = (pos - roll + SIZE) % SIZE;
    return a === b ? [a] : [a, b];
  }

  // Felder auf dem Weg (für die Animation), ohne Start, mit Ziel
  function path(from, to, dir) {
    const out = [];
    let p = from;
    while (p !== to) {
      p = (p + dir + SIZE) % SIZE;
      out.push(p);
    }
    return out;
  }

  // ---------- Schnellspiel
  // Reihum je eine Frage. Erreicht jemand das Ziel, wird die Runde zu Ende gespielt,
  // damit alle gleich oft dran waren. Bei Gleichstand: Stechen unter den Besten.
  function quickNew(players, target) {
    return { scores: Array(players).fill(0), active: [...Array(players).keys()], ti: 0, target, tiebreak: false };
  }

  const quickCurrent = (q) => q.active[q.ti];

  // Nach einer Antwort: Punkte vergeben, weiterschalten. Gibt den Sieger zurück oder null.
  function quickAnswer(q, correct) {
    if (correct) q.scores[quickCurrent(q)]++;
    q.ti++;
    if (q.ti < q.active.length) return null;
    q.ti = 0;
    const best = Math.max(...q.active.map((p) => q.scores[p]));
    if (!q.tiebreak && best < q.target) return null;
    const leaders = q.active.filter((p) => q.scores[p] === best);
    if (leaders.length === 1) return leaders[0];
    q.active = leaders;
    q.tiebreak = true;
    return null;
  }

  const api = { BOARD, SIZE, CATS, targets, path, quickNew, quickAnswer, quickCurrent };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.QuizLogic = api;
})(this);
