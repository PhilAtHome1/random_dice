// Quiz-Kategorien und Sammelstelle für die Fragen.
// Jede Frage ist eine Zeile: "Frage|richtige Antwort|falsch|falsch|falsch"
// Neue Fragen einfach in der passenden Datei in js/fragen/ unten anhängen
// (nicht mittendrin einfügen, sonst verschiebt sich, welche Fragen schon gestellt wurden).
(function (root) {
  'use strict';
  const QUIZ = {
    categories: [
      { id: 'geo', name: 'Geografie', emoji: '🌍', color: '#3b82f6' },
      { id: 'hist', name: 'Geschichte', emoji: '🏛️', color: '#eab308' },
      { id: 'sci', name: 'Wissenschaft & Natur', emoji: '🔬', color: '#22c55e' },
      { id: 'sport', name: 'Sport & Freizeit', emoji: '⚽', color: '#f97316' },
      { id: 'art', name: 'Kunst & Literatur', emoji: '🎨', color: '#a855f7' },
      { id: 'media', name: 'Film, Musik & TV', emoji: '🎬', color: '#ec4899' },
    ],
    questions: {},
    add(cat, lines) {
      QUIZ.questions[cat] = (QUIZ.questions[cat] || []).concat(
        lines.map((l) => {
          const [q, ...answers] = l.split('|').map((x) => x.trim());
          return { q, answers }; // answers[0] ist richtig
        })
      );
    },
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = QUIZ;
  else root.QUIZ = QUIZ;
})(this);
