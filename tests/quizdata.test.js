// Prüft die Quizfragen auf Formfehler. Ausführen mit: node --test tests/*.test.js
const test = require('node:test');
const assert = require('node:assert');
const QUIZ = require('../js/fragen/kategorien.js');
for (const f of ['geografie', 'geschichte', 'wissenschaft', 'sport', 'kunst', 'medien', 'pop', 'alltag', 'essen', 'sehenswuerdigkeiten']) require(`../js/fragen/${f}.js`);

test('10 Kategorien, jede mit mindestens 80 Fragen', () => {
  assert.strictEqual(QUIZ.categories.length, 10);
  for (const c of QUIZ.categories) {
    assert.ok((QUIZ.questions[c.id] || []).length >= 80, `${c.name}: ${(QUIZ.questions[c.id] || []).length}`);
  }
});

test('jede Frage hat genau 4 verschiedene, nicht leere Antworten', () => {
  for (const [cat, list] of Object.entries(QUIZ.questions)) {
    list.forEach((x, i) => {
      assert.strictEqual(x.answers.length, 4, `${cat} #${i}: ${x.q}`);
      assert.ok(x.q.endsWith('?'), `${cat} #${i} endet nicht mit ?: ${x.q}`);
      assert.ok(x.answers.every((a) => a.length > 0), `${cat} #${i}: leere Antwort`);
      assert.strictEqual(new Set(x.answers.map((a) => a.toLowerCase())).size, 4, `${cat} #${i}: doppelte Antwort: ${x.q}`);
    });
  }
});

test('keine doppelten Fragen', () => {
  const seen = new Map();
  for (const [cat, list] of Object.entries(QUIZ.questions)) {
    for (const x of list) {
      const k = x.q.toLowerCase();
      assert.ok(!seen.has(k), `doppelt: ${x.q} (${seen.get(k)} und ${cat})`);
      seen.set(k, cat);
    }
  }
});

test('jede Frage hat eine Erklärung und mindestens eine Quelle mit Prüfwort (keine Wikipedia)', () => {
  for (const [cat, list] of Object.entries(QUIZ.questions)) {
    list.forEach((x, i) => {
      assert.ok(x.explanation.length >= 40, `${cat} #${i}: Erklärung fehlt/zu kurz: ${x.q}`);
      assert.ok(x.sources.length >= 1, `${cat} #${i}: keine Quelle: ${x.q}`);
      for (const s of x.sources) {
        assert.ok(s.includes('~'), `${cat} #${i}: Quelle ohne Prüfwort: ${s}`);
        const { url, name } = QUIZ.parseSource(s);
        assert.ok(/^https:\/\//.test(url) && name, `${cat} #${i}: ungültige Quelle: ${s}`);
        assert.ok(!/wikipedia/i.test(url), `${cat} #${i}: Wikipedia ist als Quelle nicht erwünscht`);
      }
    });
  }
});

test('die richtige Antwort steht nicht schon in der Frage', () => {
  for (const [cat, list] of Object.entries(QUIZ.questions)) {
    for (const x of list) {
      const a = x.answers[0];
      if (a.length < 4) continue; // kurze Zahlen wie „4“ ignorieren
      assert.ok(!x.q.toLowerCase().includes(a.toLowerCase()), `${cat}: Antwort „${a}“ steckt in „${x.q}“`);
    }
  }
});
