(function () {
  'use strict';

  var DATA_URL = 'data/conferences.yml';
  var DAY = 86400000;
  var STORE_KEY = 'confddl:v1';
  var $ = function (s) { return document.querySelector(s); };

  var state = { data: null, editions: [], cats: {}, filters: load() };

  /* ---------- persistence (per browser, optional) ---------- */
  function load() {
    var d = { starred: [], hiddenTopics: [], starredOnly: false, showEst: true, showPast: true, q: '' };
    try { var s = JSON.parse(localStorage.getItem(STORE_KEY) || '{}'); for (var k in s) d[k] = s[k]; } catch (e) {}
    return d;
  }
  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state.filters)); } catch (e) {}
  }

  /* ---------- formatting ---------- */
  var userTz = (Intl.DateTimeFormat().resolvedOptions().timeZone) || 'local time';
  var fmtLocal = new Intl.DateTimeFormat(undefined, { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  var fmtClock = new Intl.DateTimeFormat(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function origStr(raw, tz) {
    var s = String(raw).trim();
    if (s.length === 10) s += ' 23:59:59';
    return s.slice(0, 16) + ' ' + (tz || 'AoE');
  }

  /* ---------- data model ---------- */
  function build(data) {
    var eds = [];
    (data.conferences || []).forEach(function (c) {
      (c.confs || []).forEach(function (e) {
        var tz = e.timezone || 'AoE';
        var events = [];
        (e.timeline || []).forEach(function (t) {
          if (t.abstract_deadline) events.push({ kind: 'Abstract', at: ConfData.parseDeadline(t.abstract_deadline, tz), raw: t.abstract_deadline, comment: t.comment, showNote: true });
          events.push({ kind: 'Paper', at: ConfData.parseDeadline(t.deadline, tz), raw: t.deadline, comment: t.comment, showNote: !t.abstract_deadline });
        });
        events = events.filter(function (x) { return x.at; }).sort(function (a, b) { return a.at - b.at; });
        if (!events.length) return;
        eds.push({
          id: (c.title + '-' + e.year).replace(/[^a-z0-9]+/gi, '-').toLowerCase(),
          series: c, ed: e, tz: tz, events: events,
          last: events[events.length - 1].at,
          haystack: [c.title, c.description, e.place, e.date, e.year].concat(c._topics).join(' ').toLowerCase()
        });
      });
    });
    return eds;
  }

  function nextEvent(ed, now) {
    for (var i = 0; i < ed.events.length; i++) if (ed.events[i].at > now) return ed.events[i];
    return null;
  }

  function visible(ed) {
    var f = state.filters, c = ed.series;
    if (f.starredOnly && f.starred.indexOf(c.title) < 0) return false;
    if (!f.showEst && ed.ed.estimated) return false;
    if (c._topics.length && c._topics.every(function (t) { return f.hiddenTopics.indexOf(t) >= 0; })) return false;
    if (f.q && ed.haystack.indexOf(f.q.toLowerCase()) < 0) return false;
    return true;
  }

  /* topics: any name used in a conference's "topics:" list; colours optional */
  var PALETTE = ['#0f766e', '#7c3aed', '#b91c1c', '#c2410c', '#1d4ed8', '#a16207', '#be185d', '#4d7c0f', '#0e7490', '#6d28d9'];
  function collectTopics(data) {
    var colors = data.topic_colors || {}, names = [];
    data.conferences.forEach(function (c) {
      var t = c.topics == null ? [] : Array.isArray(c.topics) ? c.topics : [c.topics];
      c._topics = t.map(function (x) { return String(x).trim(); }).filter(Boolean);
      c._topics.forEach(function (x) { if (names.indexOf(x) < 0) names.push(x); });
    });
    var out = {};
    names.forEach(function (n, i) { out[n] = colors[n] || PALETTE[i % PALETTE.length]; });
    return out;
  }

  /* ---------- rendering ---------- */
  function chip(label, pressed, color, onClick) {
    var b = document.createElement('button');
    b.className = 'chip'; b.type = 'button';
    b.setAttribute('aria-pressed', pressed ? 'true' : 'false');
    if (color) { var d = document.createElement('span'); d.className = 'dot'; d.style.background = color; b.appendChild(d); }
    b.appendChild(document.createTextNode(label));
    b.addEventListener('click', onClick);
    return b;
  }
  function toggleIn(arr, v) { var i = arr.indexOf(v); if (i >= 0) arr.splice(i, 1); else arr.push(v); }

  function renderChips() {
    var f = state.filters;
    var cc = $('#cat-chips'); cc.textContent = '';
    var names = Object.keys(state.cats);
    if (names.length < 2) return;
    var lab = document.createElement('span'); lab.className = 'label'; lab.textContent = 'Topic'; cc.appendChild(lab);
    names.forEach(function (k) {
      cc.appendChild(chip(k, f.hiddenTopics.indexOf(k) < 0, state.cats[k], function () {
        toggleIn(f.hiddenTopics, k); save(); renderChips(); render();
      }));
    });
  }

  function makeCard(ed, now) {
    var c = ed.series, e = ed.ed;
    var node = $('#card-tpl').content.firstElementChild.cloneNode(true);
    node.style.setProperty('--cat', state.cats[c._topics[0]] || 'var(--accent)');
    node.dataset.id = ed.id;
    if (e.estimated) node.classList.add('estimated');
    var nx = nextEvent(ed, now);
    if (!nx) node.classList.add('passed');

    var star = node.querySelector('.star');
    var starred = state.filters.starred.indexOf(c.title) >= 0;
    star.textContent = starred ? '★' : '☆';
    star.classList.toggle('on', starred);
    star.addEventListener('click', function () { toggleIn(state.filters.starred, c.title); save(); render(); });

    var a = node.querySelector('.name');
    a.textContent = c.title;
    if (e.link) a.href = e.link; else a.removeAttribute('href');
    node.querySelector('.year').textContent = e.year;

    var badges = node.querySelector('.badges');
    function badge(txt, cls) { var s = document.createElement('span'); s.className = 'badge ' + (cls || ''); s.textContent = txt; badges.appendChild(s); return s; }
    c._topics.forEach(function (t) { var b = badge(t, 'cat'); b.style.background = state.cats[t]; });
    if (e.estimated) badge('~ estimated', 'est');

    node.querySelector('.desc').textContent = c.description || '';
    node.querySelector('.meta').textContent = [e.date, e.place].filter(Boolean).join(' · ');

    var ul = node.querySelector('.timeline');
    ed.events.forEach(function (ev) {
      var li = document.createElement('li');
      if (ev.at <= now) li.className = 'done';
      else if (ev === nx) li.className = 'next';
      var k = document.createElement('span'); k.className = 'k'; k.textContent = ev.kind;
      var t = document.createElement('span'); t.textContent = fmtLocal.format(ev.at);
      var o = document.createElement('span'); o.className = 'orig'; o.textContent = '(' + origStr(ev.raw, ed.tz) + ')';
      li.appendChild(k); li.appendChild(t); li.appendChild(o);
      if (ev.comment && ev.showNote) { var n = document.createElement('span'); n.className = 'note'; n.textContent = ev.comment; li.appendChild(n); }
      ul.appendChild(li);
    });

    node._ed = ed;
    node._next = nx;
    updateCountdown(node, now);
    return node;
  }

  function updateCountdown(node, now) {
    var ed = node._ed, nx = nextEvent(ed, now);
    var cd = node.querySelector('.cd'), lab = node.querySelector('.cd-label');
    if (!nx) {
      cd.textContent = 'Passed'; cd.className = 'cd mono';
      lab.textContent = 'last deadline ' + Math.floor((now - ed.last) / DAY) + ' days ago';
      return;
    }
    var ms = nx.at - now, d = Math.floor(ms / DAY), h = Math.floor(ms % DAY / 3600000),
        m = Math.floor(ms % 3600000 / 60000);
    cd.className = 'cd mono' + (d < 7 ? ' urgent' : d < 30 ? ' soon' : '');
    cd.innerHTML = d + '<span class="u">d</span>' + pad(h) + '<span class="u">h</span>' + pad(m) + '<span class="u">m</span>';
    lab.textContent = 'until ' + nx.kind.toLowerCase() + ' deadline' + (nx.comment ? ' · ' + nx.comment : '');
  }

  function render() {
    var now = new Date();
    var vis = state.editions.filter(visible);
    var up = vis.filter(function (x) { return nextEvent(x, now); })
                .sort(function (a, b) { return nextEvent(a, now).at - nextEvent(b, now).at; });
    var past = vis.filter(function (x) { return !nextEvent(x, now); })
                  .sort(function (a, b) { return b.last - a.last; });

    var U = $('#upcoming'), P = $('#past');
    U.textContent = ''; P.textContent = '';
    up.forEach(function (x) { U.appendChild(makeCard(x, now)); });
    if (!up.length) { var em = document.createElement('div'); em.className = 'empty'; em.textContent = 'No upcoming deadlines match these filters.'; U.appendChild(em); }
    past.forEach(function (x) { P.appendChild(makeCard(x, now)); });
    $('#past-wrap').hidden = !state.filters.showPast || !past.length;
    $('#past-count').textContent = '(' + past.length + ')';
  }

  function tick() {
    var now = new Date();
    $('#clock').textContent = fmtClock.format(now);
    var needRerender = false;
    document.querySelectorAll('#upcoming .card').forEach(function (n) {
      if (nextEvent(n._ed, now) !== n._next) needRerender = true;
      else updateCountdown(n, now);
    });
    if (needRerender) render();
  }

  /* ---------- calendar export ---------- */
  function icsDate(d) { return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, ''); }
  function icsEsc(s) { return String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n'); }
  function downloadIcs(eds, filename) {
    var now = new Date(), stamp = icsDate(now);
    var L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//confddl//deadlines//EN', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Conference deadlines'];
    eds.forEach(function (ed) {
      ed.events.forEach(function (ev, i) {
        if (ev.at <= now) return;
        var title = ed.series.title + ' ' + ed.ed.year + ' — ' + ev.kind + ' deadline' + (ev.comment ? ' (' + ev.comment + ')' : '') + (ed.ed.estimated ? ' [estimated]' : '');
        L.push('BEGIN:VEVENT',
          'UID:' + ed.id + '-' + i + '-' + ev.at.getTime() + '@confddl',
          'DTSTAMP:' + stamp,
          'DTSTART:' + icsDate(new Date(ev.at.getTime() - 3600000)),
          'DTEND:' + icsDate(ev.at),
          'SUMMARY:' + icsEsc(title),
          'DESCRIPTION:' + icsEsc((ed.series.description || '') + '\nOriginal: ' + origStr(ev.raw, ed.tz) + (ed.ed.link ? '\n' + ed.ed.link : '')),
          ed.ed.link ? 'URL:' + ed.ed.link : 'X-NOOP:',
          'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + icsEsc(title), 'TRIGGER:-P7D', 'END:VALARM',
          'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + icsEsc(title), 'TRIGGER:-P1D', 'END:VALARM',
          'END:VEVENT');
      });
    });
    L.push('END:VCALENDAR');
    var fold = function (l) { var o = []; while (l.length > 73) { o.push(l.slice(0, 73)); l = ' ' + l.slice(73); } o.push(l); return o.join('\r\n'); };
    var blob = new Blob([L.filter(function (l) { return l !== 'X-NOOP:'; }).map(fold).join('\r\n')], { type: 'text/calendar' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }

  /* ---------- wiring ---------- */
  function notice(msg) { var n = $('#notice'); n.textContent = msg; n.hidden = false; }

  function bind() {
    var f = state.filters;
    var s = $('#search'); s.value = f.q || '';
    s.addEventListener('input', function () { f.q = s.value.trim(); save(); render(); });
    [['#opt-starred', 'starredOnly'], ['#opt-estimated', 'showEst'], ['#opt-past', 'showPast']].forEach(function (p) {
      var el = $(p[0]); el.checked = !!f[p[1]];
      el.addEventListener('change', function () { f[p[1]] = el.checked; save(); render(); });
    });
    $('#ics-all').addEventListener('click', function () {
      var now = new Date();
      var eds = state.editions.filter(visible).filter(function (x) { return nextEvent(x, now); });
      if (!eds.length) return notice('No upcoming deadlines to export with the current filters.');
      downloadIcs(eds, 'conference_deadlines.ics');
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === '/' && document.activeElement !== s) { e.preventDefault(); s.focus(); }
    });
  }

  function start(text) {
    var data;
    try { data = jsyaml.load(text); }
    catch (e) { return notice('Could not read data/conferences.yml — YAML syntax error:\n\n' + e.message); }
    var errs = ConfData.validateData(data);
    if (errs.length) notice('Some entries in data/conferences.yml have problems and may be skipped:\n• ' + errs.join('\n• '));
    if (!data || !Array.isArray(data.conferences)) return;
    state.data = data; state.cats = collectTopics(data);
    state.editions = build(data);
    if (data.site) {
      if (data.site.title) { $('#site-title').textContent = data.site.title; document.title = data.site.title; }
      if (data.site.subtitle) $('#site-subtitle').textContent = data.site.subtitle;
    }
    bind(); renderChips(); render(); tick();
    setInterval(tick, 1000);
  }

  fetch(DATA_URL, { cache: 'no-cache' })
    .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
    .then(start)
    .catch(function (e) {
      notice('Could not load ' + DATA_URL + ' (' + e.message + ').\n\n' +
        (location.protocol === 'file:'
          ? 'Browsers block loading data from a page opened as a file. To preview locally, run\n    python3 -m http.server\nin this folder and open http://localhost:8000'
          : 'Check that the file exists in the repository.'));
    });
})();
