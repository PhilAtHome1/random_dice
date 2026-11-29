/* Quiz – Oberfläche für Brettspiel und Schnellspiel */
(function (root) {
  'use strict';

  root.createQuizUI = function ({ $, el, store, randInt, showOverlay }) {
    const QZ = root.QUIZ;
    const L = root.QuizLogic;
    const D3 = root.Dice3D;
    const ALL = QZ.categories; // alle 10 Kategorien
    const SLOTS = L.CATS; // pro Spiel genau 6
    const DEFAULT_CATS = ['geo', 'hist', 'sci', 'sport', 'pop', 'alltag'].map((id) => ALL.findIndex((c) => c.id === id));
    // Kategorien des aktuellen Spiels (Platz 0–5 -> Kategorie). Brett, Steine und Würfel nutzen die Plätze.
    let CATS = ALL.slice(0, SLOTS);
    const NS = 'http://www.w3.org/2000/svg';
    const MAX_PLAYERS = 6;

    const defaults = {
      phase: 'setup',
      setup: { mode: 'board', answer: 'mc', names: ['Spieler 1', 'Spieler 2'], target: 15 },
    };
    let s = Object.assign({}, defaults, store.get('quiz', {}));
    s.setup = Object.assign({}, defaults.setup, s.setup);
    if (!Array.isArray(s.setup.cats) || s.setup.cats.length !== SLOTS) s.setup.cats = DEFAULT_CATS.slice();
    // Spielstand aus älterer Version: damals waren es fest die ersten 6 Kategorien
    if (s.phase !== 'setup' && !Array.isArray(s.cats)) s.cats = [0, 1, 2, 3, 4, 5];
    const save = () => store.set('quiz', s);
    let busy = false;
    let boardDie = null;
    let catDie = null;

    const isActive = () => $('view-quiz').classList.contains('active');
    const current = () => (s.mode === 'quick' ? L.quickCurrent(s.quick) : s.current);
    const catLabel = (c) => `${CATS[c].emoji} ${CATS[c].name}`;

    // ------------------------------------------------------------ Fragen ziehen
    // Bereits gestellte Fragen werden gemerkt und erst wieder gezogen, wenn alle dran waren.
    function pickQuestion(cat) {
      const id = CATS[cat].id;
      const list = QZ.questions[id];
      const seen = store.get('quizSeen', {});
      let used = new Set(seen[id] || []);
      if (used.size >= list.length) used = new Set();
      const free = list.map((_, i) => i).filter((i) => !used.has(i));
      const idx = free[randInt(free.length)];
      used.add(idx);
      seen[id] = [...used];
      store.set('quizSeen', seen);
      const order = [0, 1, 2, 3];
      for (let i = 3; i > 0; i--) {
        const j = randInt(i + 1);
        [order[i], order[j]] = [order[j], order[i]];
      }
      return { cat, idx, order, revealed: false, chosen: null, result: null };
    }
    const qData = (q) => QZ.questions[CATS[q.cat].id][q.idx];

    // ------------------------------------------------------------ Setup
    function renderSetup() {
      const st = s.setup;
      document.querySelectorAll('#quiz-mode button').forEach((b) => b.classList.toggle('active', b.dataset.mode === st.mode));
      document.querySelectorAll('#quiz-answer button').forEach((b) => b.classList.toggle('active', b.dataset.answer === st.answer));
      $('quiz-mode-hint').textContent = st.mode === 'board'
        ? 'Würfeln, übers Brett ziehen und 6 Steine sammeln – dann die Schlussfrage.'
        : `Reihum Fragen beantworten – wer zuerst ${st.target} richtig hat, gewinnt.`;
      $('quiz-answer-hint').textContent = st.answer === 'mc'
        ? 'Eine von 4 Antworten antippen, die App prüft.'
        : 'Antwort laut sagen, aufdecken und selbst bewerten.';
      $('quiz-target-card').hidden = st.mode !== 'quick';
      $('quiz-target').textContent = st.target;
      $('quiz-players-count').textContent = st.names.length;
      const box = $('quiz-names');
      box.innerHTML = '';
      st.names.forEach((n, i) => {
        const input = el('input', {
          type: 'text', value: n, maxlength: '16', 'aria-label': `Name Spieler ${i + 1}`,
          autocomplete: 'off', enterkeyhint: 'done',
        });
        input.addEventListener('input', () => { st.names[i] = input.value; save(); });
        input.addEventListener('focus', () => input.select());
        box.appendChild(el('div', { class: 'player-row' }, [el('span', { class: 'token-num', text: String(i + 1) }), input]));
      });
      const legend = $('quiz-legend');
      legend.innerHTML = '';
      ALL.forEach((c, i) => {
        const on = st.cats.includes(i);
        legend.appendChild(el('button', {
          class: 'cat-item' + (on ? ' on' : ''), 'aria-pressed': String(on), onclick: () => toggleCat(i),
        }, [el('span', { class: 'cat-dot', style: `background:${c.color}` }), `${c.emoji} ${c.name}`]));
      });
      const n = st.cats.length;
      $('quiz-cat-count').textContent = `${n} von ${SLOTS} gewählt`;
      $('quiz-cat-count').classList.toggle('bad', n !== SLOTS);
      $('quiz-start').disabled = n !== SLOTS;
      $('quiz-start').textContent = n === SLOTS ? 'Quiz starten' : `Bitte genau ${SLOTS} Kategorien wählen`;
    }

    function toggleCat(i) {
      const list = s.setup.cats;
      if (list.includes(i)) list.splice(list.indexOf(i), 1);
      else if (list.length < SLOTS) list.push(i);
      else return;
      list.sort((a, b) => a - b);
      save();
      renderSetup();
    }

    // Plätze 0–5 auf die Kategorien des laufenden Spiels abbilden
    let dieKey = '';
    function applyCats() {
      const idx = s.phase === 'setup' ? s.setup.cats : s.cats;
      if (idx.length !== SLOTS) return;
      CATS = idx.map((i) => ALL[i]);
      const key = idx.join(',');
      if (key !== dieKey) {
        dieKey = key;
        catDie = D3.createCube(CATS.map((c) => `<div style="background:${c.color}">${c.emoji}</div>`), 'catface');
        D3.setCube(catDie, randInt(SLOTS), false, 0, true);
      }
    }

    function startGame(names) {
      const n = names.length;
      s = {
        phase: 'game',
        setup: s.setup,
        mode: s.setup.mode,
        answer: s.setup.answer,
        cats: s.setup.cats.slice(),
        players: names.map((name, i) => ({ name: (name || '').trim() || `Spieler ${i + 1}` })),
        current: 0,
        q: null,
        msg: '',
      };
      if (s.mode === 'board') {
        s.board = { pos: Array(n).fill(0), wedges: names.map(() => Array(L.CATS).fill(false)), step: 'roll', roll: null, targets: [] };
      } else {
        s.quick = L.quickNew(n, s.setup.target);
      }
      save();
      render();
      announce();
    }

    function announce() {
      if (s.players.length > 1 && isActive()) {
        showOverlay(`${s.players[current()].name} ist dran`, [{ label: 'Los geht’s' }]);
      }
    }

    // ------------------------------------------------------------ Spieler-Leiste
    function renderPlayers(box) {
      box.innerHTML = '';
      s.players.forEach((p, i) => {
        const chip = el('div', { class: 'qp' + (i === current() ? ' current' : '') });
        chip.appendChild(el('span', { class: 'token-num', text: String(i + 1) }));
        const info = el('div', { class: 'qp-info' }, [el('span', { class: 'qp-name', text: p.name })]);
        if (s.mode === 'board') {
          const dots = el('div', { class: 'qp-dots' });
          s.board.wedges[i].forEach((has, c) => dots.appendChild(el('span', {
            class: 'qp-dot' + (has ? ' has' : ''), style: `--c:${CATS[c].color}`, title: CATS[c].name,
          })));
          info.appendChild(dots);
        } else {
          const q = s.quick;
          if (q.tiebreak && !q.active.includes(i)) chip.classList.add('out');
          const pct = Math.min(100, (q.scores[i] / q.target) * 100);
          info.appendChild(el('div', { class: 'qp-bar' }, [el('span', { style: `width:${pct}%` })]));
          chip.appendChild(el('span', { class: 'qp-score', text: `${q.scores[i]}/${q.target}` }));
        }
        chip.insertBefore(info, chip.children[1] || null);
        box.appendChild(chip);
      });
    }

    // ------------------------------------------------------------ Brett
    function svgEl(tag, attrs, text) {
      const n = document.createElementNS(NS, tag);
      for (const [k, v] of Object.entries(attrs || {})) n.setAttribute(k, v);
      if (text != null) n.textContent = text;
      return n;
    }

    function fieldXY(i) {
      const a = -Math.PI / 2 + (i * 2 * Math.PI) / L.SIZE;
      return [50 + 41 * Math.cos(a), 50 + 41 * Math.sin(a)];
    }

    function fieldLabel(i) {
      const f = L.BOARD[i];
      if (f.type === 'again') return '🎲 Nochmal würfeln';
      return (f.type === 'hub' ? 'Hauptfeld ' : '') + catLabel(f.cat);
    }

    function renderSvg() {
      const svg = $('qb-svg');
      svg.innerHTML = '';
      const b = s.board;
      svg.appendChild(svgEl('circle', { cx: 50, cy: 50, r: 41, fill: 'none', class: 'qb-track' }));
      const targets = b.step === 'move' ? b.targets : [];
      L.BOARD.forEach((f, i) => {
        const [x, y] = fieldXY(i);
        const g = svgEl('g', { class: 'qb-field' + (targets.includes(i) ? ' qb-target' : '') });
        if (f.type === 'hub') {
          g.appendChild(svgEl('circle', { cx: x, cy: y, r: 5.2, fill: CATS[f.cat].color, class: 'qb-hub' }));
          g.appendChild(svgEl('text', { x, y: y + 1.6, 'font-size': 4.4, 'text-anchor': 'middle' }, CATS[f.cat].emoji));
        } else if (f.type === 'again') {
          g.appendChild(svgEl('circle', { cx: x, cy: y, r: 3.3, fill: '#e2e8f0', class: 'qb-cell' }));
          g.appendChild(svgEl('text', { x, y: y + 1.1, 'font-size': 3, 'text-anchor': 'middle' }, '🎲'));
        } else {
          g.appendChild(svgEl('circle', { cx: x, cy: y, r: 3.3, fill: CATS[f.cat].color, class: 'qb-cell' }));
        }
        if (targets.includes(i)) {
          g.appendChild(svgEl('circle', { cx: x, cy: y, r: f.type === 'hub' ? 6.6 : 4.8, class: 'qb-ring' }));
          g.addEventListener('click', () => chooseTarget(i));
        }
        svg.appendChild(g);
      });

      // Mitte: Steine des aktiven Spielers
      const cur = current();
      svg.appendChild(svgEl('circle', { cx: 50, cy: 50, r: 30, class: 'qb-center' }));
      svg.appendChild(svgEl('text', { x: 50, y: 39.5, 'font-size': 4.6, 'text-anchor': 'middle', class: 'qb-name' }, s.players[cur].name));
      b.wedges[cur].forEach((has, c) => {
        const a = -Math.PI / 2 + (c * 2 * Math.PI) / L.CATS;
        const x = 50 + 9.5 * Math.cos(a);
        const y = 55 + 9.5 * Math.sin(a);
        svg.appendChild(svgEl('circle', {
          cx: x, cy: y, r: 3.4, fill: has ? CATS[c].color : 'none', stroke: CATS[c].color, 'stroke-width': 0.8,
        }));
        if (has) svg.appendChild(svgEl('text', { x, y: y + 1.2, 'font-size': 3.2, 'text-anchor': 'middle' }, CATS[c].emoji));
      });
      svg.appendChild(svgEl('text', { x: 50, y: 56.4, 'font-size': 3.4, 'text-anchor': 'middle', class: 'qb-count' },
        `${b.wedges[cur].filter(Boolean).length}/6`));

      // Spielfiguren
      const onField = {};
      s.players.forEach((_, i) => { (onField[b.pos[i]] = onField[b.pos[i]] || []).push(i); });
      for (const [pos, list] of Object.entries(onField)) {
        const [x, y] = fieldXY(Number(pos));
        list.forEach((pi, k) => {
          const a = (k / list.length) * 2 * Math.PI;
          const off = list.length > 1 ? 2.6 : 0;
          const tx = x + off * Math.cos(a);
          const ty = y + off * Math.sin(a);
          svg.appendChild(svgEl('circle', { cx: tx, cy: ty, r: 2.5, class: 'qb-token' + (pi === cur ? ' current' : '') }));
          svg.appendChild(svgEl('text', { x: tx, y: ty + 1, 'font-size': 2.8, 'text-anchor': 'middle', class: 'qb-token-num' }, String(pi + 1)));
        });
      }
    }

    const hasAll = (p) => s.board.wedges[p].every(Boolean);

    function renderControls() {
      const box = $('qb-controls');
      box.innerHTML = '';
      const b = s.board;
      const p = s.current;
      if (s.msg) box.appendChild(el('p', { class: 'qb-msg', text: s.msg }));
      if (b.step === 'roll' && hasAll(p)) {
        box.appendChild(el('p', { class: 'hint', text: 'Alle 6 Steine gesammelt! Jetzt die Schlussfrage.' }));
        box.appendChild(el('button', { class: 'primary big', text: 'Schlussfrage 🏆', onclick: startFinal }));
        return;
      }
      if (b.step === 'finalpick') {
        box.appendChild(el('p', { class: 'hint', text: 'Die Mitspieler wählen die Kategorie der Schlussfrage:' }));
        const grid = el('div', { class: 'cat-grid' });
        CATS.forEach((c, i) => grid.appendChild(el('button', {
          class: 'cat-btn', style: `--c:${c.color}`, text: `${c.emoji} ${c.name}`, onclick: () => askFinal(i),
        })));
        box.appendChild(grid);
        return;
      }
      const row = el('div', { class: 'qb-dice-row' });
      row.appendChild(boardDie);
      box.appendChild(row);
      if (b.step === 'roll') {
        box.appendChild(el('button', { class: 'primary big', text: 'Würfeln', onclick: rollBoard }));
      } else if (b.step === 'move') {
        box.appendChild(el('p', { class: 'hint', text: `Du hast eine ${b.roll} gewürfelt. Wohin ziehst du?` }));
        b.targets.forEach((t) => {
          const dir = (b.pos[p] + b.roll) % L.SIZE === t ? '↻' : '↺';
          box.appendChild(el('button', { class: 'secondary big move-btn', onclick: () => chooseTarget(t) }, [
            `${dir} `, el('span', { class: 'cat-dot', style: `background:${L.BOARD[t].type === 'again' ? '#e2e8f0' : CATS[L.BOARD[t].cat].color}` }), ` ${fieldLabel(t)}`,
          ]));
        });
        // Zug-Knöpfe auf kleinen Bildschirmen sichtbar machen
        requestAnimationFrame(() => box.lastChild && box.lastChild.scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
      }
    }

    function rollBoard() {
      if (busy || s.board.step !== 'roll') return;
      busy = true;
      s.msg = '';
      const r = randInt(6) + 1;
      renderControls();
      D3.toss(boardDie, 0);
      D3.setCube(boardDie, r - 1, true, 0);
      setTimeout(() => {
        busy = false;
        const b = s.board;
        b.roll = r;
        b.targets = L.targets(b.pos[s.current], r);
        b.step = 'move';
        save();
        render();
      }, D3.TOSS_MS);
    }

    function chooseTarget(t) {
      const b = s.board;
      if (busy || b.step !== 'move' || !b.targets.includes(t)) return;
      busy = true;
      const p = s.current;
      const dir = (b.pos[p] + b.roll) % L.SIZE === t ? 1 : -1;
      const steps = L.path(b.pos[p], t, dir);
      b.step = 'moving';
      renderControls();
      steps.forEach((pos, k) => setTimeout(() => {
        b.pos[p] = pos;
        renderSvg();
        if (k === steps.length - 1) { busy = false; land(t); }
      }, 140 * (k + 1)));
    }

    function land(t) {
      const f = L.BOARD[t];
      const b = s.board;
      if (f.type === 'again') {
        b.step = 'roll';
        s.msg = '🎲 Nochmal-würfeln-Feld!';
        save();
        render();
        return;
      }
      s.q = pickQuestion(f.cat);
      s.q.hub = f.type === 'hub';
      b.step = 'question';
      save();
      render();
    }

    function startFinal() {
      if (s.players.length > 1) {
        s.board.step = 'finalpick';
        save();
        render();
      } else {
        askFinal(randInt(L.CATS));
      }
    }

    function askFinal(cat) {
      s.q = pickQuestion(cat);
      s.q.final = true;
      s.board.step = 'question';
      save();
      render();
    }

    function resolveBoard(correct) {
      const b = s.board;
      const p = s.current;
      const q = s.q;
      s.q = null;
      if (correct && q.final) {
        s.phase = 'result';
        s.winner = p;
        save();
        render();
        return;
      }
      if (correct) {
        if (q.hub && !b.wedges[p][q.cat]) {
          b.wedges[p][q.cat] = true;
          s.msg = `✨ Stein „${CATS[q.cat].name}“ gewonnen! Nochmal würfeln.`;
        } else {
          s.msg = '✅ Richtig! Nochmal würfeln.';
        }
        b.step = 'roll';
        save();
        render();
        return;
      }
      s.msg = '';
      s.current = (p + 1) % s.players.length;
      b.step = 'roll';
      save();
      render();
      announce();
    }

    // ------------------------------------------------------------ Schnellspiel
    function renderQuick() {
      const q = s.quick;
      renderPlayers($('qq-players'));
      const banner = $('qq-banner');
      banner.hidden = !q.tiebreak;
      if (q.tiebreak) banner.textContent = `⚔️ Stechen zwischen ${q.active.map((i) => s.players[i].name).join(' und ')}!`;
      $('qq-die').innerHTML = '';
      $('qq-die').appendChild(catDie);
      $('qq-hint').textContent = `${s.players[current()].name} würfelt eine Kategorie.`;
      $('qq-roll').disabled = busy || !!s.q;
    }

    function rollCategory() {
      if (busy || s.q) return;
      busy = true;
      $('qq-roll').disabled = true;
      const c = randInt(L.CATS);
      D3.toss(catDie, 0);
      D3.setCube(catDie, c, true, 0, true);
      setTimeout(() => {
        busy = false;
        $('qq-hint').textContent = catLabel(c);
        setTimeout(() => {
          s.q = pickQuestion(c);
          save();
          render();
        }, 450);
      }, D3.TOSS_MS);
    }

    function resolveQuick(correct) {
      s.q = null;
      const winner = L.quickAnswer(s.quick, correct);
      if (winner != null) {
        s.phase = 'result';
        s.winner = winner;
        save();
        render();
        return;
      }
      save();
      render();
      announce();
    }

    // ------------------------------------------------------------ Fragenblatt
    function renderSheet() {
      const sheet = $('qsheet');
      const q = s.q;
      if (!q || s.phase !== 'game' || !isActive()) { sheet.hidden = true; return; }
      const d = qData(q);
      const c = CATS[q.cat];
      sheet.hidden = false;
      const head = $('qs-head');
      head.style.background = c.color;
      head.textContent = `${c.emoji} ${c.name}${q.final ? ' · Schlussfrage 🏆' : q.hub ? ' · Hauptfeld ✨' : ''}`;
      $('qs-player').textContent = `Frage für ${s.players[current()].name}`;
      $('qs-question').textContent = d.q;
      const answers = $('qs-answers');
      const actions = $('qs-actions');
      const fb = $('qs-feedback');
      answers.innerHTML = '';
      actions.innerHTML = '';
      fb.hidden = true;
      $('qs-explain').hidden = true;

      if (s.answer === 'mc') {
        q.order.forEach((ai, i) => {
          const cls = ['qs-answer'];
          if (q.chosen != null) {
            if (ai === 0) cls.push('right');
            else if (i === q.chosen) cls.push('wrong');
            else cls.push('dim');
          }
          const btn = el('button', { class: cls.join(' '), text: d.answers[ai], onclick: () => choose(i) });
          if (q.chosen != null) btn.disabled = true;
          answers.appendChild(btn);
        });
        if (q.chosen != null) {
          fb.hidden = false;
          fb.className = 'qs-feedback ' + (q.result ? 'ok' : 'bad');
          fb.textContent = q.result ? 'Richtig! 🎉' : 'Leider falsch.';
          renderExplanation(d);
          actions.appendChild(el('button', { class: 'primary big', text: continueLabel(q.result), onclick: () => resolve(q.result) }));
          requestAnimationFrame(() => actions.scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
        }
      } else if (!q.revealed) {
        answers.appendChild(el('p', { class: 'qs-open-hint', text: 'Sag deine Antwort laut – dann aufdecken.' }));
        actions.appendChild(el('button', { class: 'primary big', text: 'Antwort zeigen', onclick: reveal }));
      } else {
        answers.appendChild(el('div', { class: 'qs-answer right solo', text: d.answers[0] }));
        renderExplanation(d);
        actions.appendChild(el('p', { class: 'qs-judge', text: 'War deine Antwort richtig?' }));
        const row = el('div', { class: 'qs-judge-row' });
        row.appendChild(el('button', { class: 'judge bad', text: '✗ Falsch', onclick: () => resolve(false) }));
        row.appendChild(el('button', { class: 'judge ok', text: '✓ Richtig', onclick: () => resolve(true) }));
        actions.appendChild(row);
      }
    }

    // Erklärung mit Quellen (nach der Auflösung)
    function renderExplanation(d) {
      if (!d.explanation) return;
      $('qs-explain').hidden = false;
      $('qs-explain-text').textContent = d.explanation;
      const box = $('qs-sources');
      box.innerHTML = '';
      if (!d.sources.length) return;
      box.appendChild(document.createTextNode(d.sources.length > 1 ? 'Quellen: ' : 'Quelle: '));
      d.sources.forEach((spec, i) => {
        const { url, name } = QZ.parseSource(spec);
        if (i) box.appendChild(document.createTextNode(' · '));
        box.appendChild(el('a', { href: url, target: '_blank', rel: 'noopener noreferrer', title: url, text: `${name} ↗` }));
      });
    }

    function continueLabel(correct) {
      if (s.mode === 'board' && correct && !s.q.final) return 'Weiter – nochmal würfeln';
      return 'Weiter';
    }

    function choose(i) {
      const q = s.q;
      if (!q || q.chosen != null) return;
      q.chosen = i;
      q.result = q.order[i] === 0;
      save();
      renderSheet();
    }

    function reveal() {
      s.q.revealed = true;
      save();
      renderSheet();
    }

    function resolve(correct) {
      if (!s.q) return;
      $('qsheet').hidden = true;
      if (s.mode === 'board') resolveBoard(correct);
      else resolveQuick(correct);
    }

    // ------------------------------------------------------------ Ergebnis
    function renderResult() {
      const w = $('quiz-winner');
      const r = $('quiz-ranking');
      w.innerHTML = '';
      r.innerHTML = '';
      const winner = s.players[s.winner];
      w.appendChild(el('div', { class: 'trophy', text: '🏆' }));
      w.appendChild(el('h2', { text: s.players.length > 1 ? `${winner.name} gewinnt!` : 'Geschafft!' }));
      w.appendChild(el('p', {
        text: s.mode === 'board'
          ? 'Alle 6 Steine gesammelt und die Schlussfrage geknackt.'
          : `${s.quick.scores[s.winner]} richtige Antworten.`,
      }));
      const score = (i) => (s.mode === 'board' ? s.board.wedges[i].filter(Boolean).length : s.quick.scores[i]);
      const order = s.players.map((_, i) => i).sort((a, b) => (a === s.winner ? -1 : b === s.winner ? 1 : score(b) - score(a)));
      order.forEach((i, rank) => r.appendChild(el('div', { class: 'rank-row' }, [
        el('span', { text: `${rank + 1}. ${s.players[i].name}` }),
        el('b', { text: s.mode === 'board' ? `${score(i)}/6 Steine` : `${score(i)} richtig` }),
      ])));
    }

    // ------------------------------------------------------------ Rendern
    function render() {
      applyCats();
      $('quiz-setup').hidden = s.phase !== 'setup';
      $('quiz-board').hidden = !(s.phase === 'game' && s.mode === 'board');
      $('quiz-quick').hidden = !(s.phase === 'game' && s.mode === 'quick');
      $('quiz-result').hidden = s.phase !== 'result';
      $('quiz-menu').hidden = s.phase !== 'game';
      if (s.phase === 'setup') renderSetup();
      if (s.phase === 'game' && s.mode === 'board') {
        // Unterbrochene Animationen nach Neustart sauber fortsetzen
        if (!busy && s.board.step === 'moving') s.board.step = 'roll';
        if (!busy && s.board.step === 'question' && !s.q) s.board.step = 'roll';
        renderPlayers($('qb-players'));
        renderSvg();
        renderControls();
      }
      if (s.phase === 'game' && s.mode === 'quick') renderQuick();
      if (s.phase === 'result') renderResult();
      renderSheet();
    }

    function init() {
      boardDie = D3.createCube([1, 2, 3, 4, 5, 6].map((n) => D3.pipFace(n)), 'pipface');
      boardDie.classList.add('qb-die');

      document.querySelectorAll('#quiz-mode button').forEach((b) => b.addEventListener('click', () => {
        s.setup.mode = b.dataset.mode; save(); renderSetup();
      }));
      document.querySelectorAll('#quiz-answer button').forEach((b) => b.addEventListener('click', () => {
        s.setup.answer = b.dataset.answer; save(); renderSetup();
      }));
      $('quiz-players-minus').addEventListener('click', () => {
        if (s.setup.names.length > 1) { s.setup.names.pop(); save(); renderSetup(); }
      });
      $('quiz-players-plus').addEventListener('click', () => {
        if (s.setup.names.length < MAX_PLAYERS) { s.setup.names.push(`Spieler ${s.setup.names.length + 1}`); save(); renderSetup(); }
      });
      $('quiz-target-minus').addEventListener('click', () => {
        if (s.setup.target > 5) { s.setup.target -= 5; save(); renderSetup(); }
      });
      $('quiz-target-plus').addEventListener('click', () => {
        if (s.setup.target < 30) { s.setup.target += 5; save(); renderSetup(); }
      });
      $('quiz-start').addEventListener('click', () => startGame(s.setup.names.slice()));
      $('qq-roll').addEventListener('click', rollCategory);
      $('quiz-menu').addEventListener('click', () => {
        showOverlay('Quiz wirklich beenden? Der Spielstand geht verloren.', [
          { label: 'Quiz beenden', cls: 'primary', onClick: () => { s.phase = 'setup'; s.q = null; save(); render(); } },
          { label: 'Weiterspielen', cls: 'secondary' },
        ]);
      });
      $('quiz-again').addEventListener('click', () => startGame(s.players.map((p) => p.name)));
      $('quiz-new').addEventListener('click', () => { s.phase = 'setup'; save(); render(); });
      render();
    }

    return { init, render };
  };
})(this);
