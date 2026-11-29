// Quiz-Kategorien, Quellen und Sammelstelle für die Fragen.
// Jede Frage ist eine Zeile:
//   'Frage?|richtige Antwort|falsch|falsch|falsch|Erklärung|Quelle;Quelle'
// Eine Quelle ist "Kürzel:Pfad~Prüfwort~Prüfwort" (Kürzel siehe SOURCES) oder eine volle https-Adresse.
// Die Prüfwörter sind Kernaussagen der Erklärung; tools/quellen-pruefen.py kontrolliert,
// dass sie wirklich im Text der Quelle stehen. In der App werden sie nicht angezeigt.
// Neue Fragen bitte am Ende der jeweiligen Datei anhängen.
(function (root) {
  'use strict';

  const SOURCES = {
    wd: { base: 'https://wissen.de/lexikon/', name: 'wissen.de Lexikon' },
    wdx: { base: 'https://wissen.de/', name: 'wissen.de' },
    af: { base: 'https://austria-forum.org/af/AEIOU/', name: 'Austria-Forum (AEIOU)' },
    hb: { base: 'https://www.habsburger.net/de/', name: 'Die Welt der Habsburger' },
    lemo: { base: 'https://www.hdg.de/lemo/', name: 'LeMO – Haus der Geschichte' },
    nobel: { base: 'https://www.nobelprize.org/prizes/', name: 'Nobelpreis-Stiftung' },
    nasa: { base: 'https://science.nasa.gov/', name: 'NASA' },
    hist: { base: 'https://www.history.com/articles/', name: 'HISTORY' },
    pg: { base: 'https://projekt-gutenberg.org/authors/', name: 'Projekt Gutenberg' },
    ng: { base: 'https://www.nationalgeographic.com/animals/', name: 'National Geographic' },
  };
  const HOST_NAMES = {
    'www.who.int': 'WHO', 'www.fifa.com': 'FIFA', 'www.fis-ski.com': 'FIS', 'www.louvre.fr': 'Louvre',
    'www.belvedere.at': 'Belvedere', 'mozarteum.at': 'Mozarteum', 'www.wienerphilharmoniker.at': 'Wiener Philharmoniker',
    'www.statistik.at': 'Statistik Austria', 'www.spektrum.de': 'Spektrum der Wissenschaft',
  };

  // "wd:wolga~Prüfwort" -> { url, name }
  function parseSource(spec) {
    const ref = spec.split('~')[0].trim();
    const m = ref.match(/^([a-z]+):(?!\/\/)(.*)$/);
    if (m && SOURCES[m[1]]) {
      const s = SOURCES[m[1]];
      return { url: s.base + encodeURI(m[2]), name: s.name };
    }
    let host = '';
    try { host = new URL(ref).hostname; } catch (e) { /* ignorieren */ }
    return { url: ref, name: HOST_NAMES[host] || host.replace(/^www\./, '') };
  }

  const QUIZ = {
    categories: [
      { id: 'geo', name: 'Geografie', emoji: '🌍', color: '#3b82f6' },
      { id: 'hist', name: 'Geschichte', emoji: '🏛️', color: '#eab308' },
      { id: 'sci', name: 'Wissenschaft & Natur', emoji: '🔬', color: '#22c55e' },
      { id: 'sport', name: 'Sport & Freizeit', emoji: '⚽', color: '#f97316' },
      { id: 'art', name: 'Kunst & Literatur', emoji: '🎨', color: '#a855f7' },
      { id: 'media', name: 'Musik & Klassik', emoji: '🎵', color: '#ec4899' },
      { id: 'pop', name: 'Popkultur & Hollywood', emoji: '🍿', color: '#ef4444' },
      { id: 'alltag', name: 'Alltagsgegenstände', emoji: '🔧', color: '#14b8a6' },
      { id: 'essen', name: 'Essen & Trinken', emoji: '🍝', color: '#84cc16' },
      { id: 'sights', name: 'Sehenswürdigkeiten', emoji: '🗼', color: '#06b6d4' },
    ],
    SOURCES,
    parseSource,
    questions: {},
    add(cat, lines) {
      QUIZ.questions[cat] = (QUIZ.questions[cat] || []).concat(
        lines.map((l) => {
          const [q, a1, a2, a3, a4, explanation = '', sources = ''] = l.split('|').map((x) => x.trim());
          return {
            q,
            answers: [a1, a2, a3, a4], // answers[0] ist richtig
            explanation,
            sources: sources ? sources.split(';').map((s) => s.trim()).filter(Boolean) : [],
          };
        })
      );
    },
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = QUIZ;
  else root.QUIZ = QUIZ;
})(this);
