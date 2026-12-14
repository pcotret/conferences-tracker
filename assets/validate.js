/* Shared data checker — used by the web page (shows warnings) and by
 * scripts/validate.cjs (GitHub Action that checks every commit).          */
(function (root) {
  'use strict';

  var DATE_RE = /^\d{4}-\d{2}-\d{2}( \d{2}:\d{2}(:\d{2})?)?$/;
  var TZ_RE = /^(AoE|UTC|GMT|UTC[+-]\d{1,2}(:\d{2})?)$/i;

  function parseOffsetHours(tz) {
    tz = String(tz || 'AoE').trim();
    if (/^aoe$/i.test(tz)) return -12;
    if (/^(utc|gmt)$/i.test(tz)) return 0;
    var m = tz.match(/^(?:UTC|GMT)([+-])(\d{1,2})(?::(\d{2}))?$/i);
    if (!m) return null;
    var h = parseInt(m[2], 10) + (m[3] ? parseInt(m[3], 10) / 60 : 0);
    return m[1] === '-' ? -h : h;
  }

  /* 'YYYY-MM-DD[ HH:MM[:SS]]' in a given offset -> Date (UTC instant) */
  function parseDeadline(str, tz) {
    if (str instanceof Date) str = str.toISOString().slice(0, 10);
    str = String(str).trim();
    if (!DATE_RE.test(str)) return null;
    var off = parseOffsetHours(tz);
    if (off === null) return null;
    var p = str.split(/[- :]/).map(Number);
    var hasTime = p.length > 3;
    var ms = Date.UTC(p[0], p[1] - 1, p[2],
      hasTime ? p[3] : 23, hasTime ? p[4] : 59, hasTime && p[5] != null ? p[5] : 59);
    return new Date(ms - off * 3600000);
  }

  function validateData(data) {
    var errors = [];
    function err(where, msg) { errors.push(where + ': ' + msg); }
    if (!data || typeof data !== 'object') return ['File is empty or not a YAML mapping'];
    if (!Array.isArray(data.conferences)) return ['Top-level "conferences:" list is missing'];

    data.conferences.forEach(function (c, i) {
      var w = (c && c.title) ? '"' + c.title + '"' : 'conference #' + (i + 1);
      if (!c || typeof c !== 'object') return err(w, 'entry is not a mapping');
      if (!c.title) err(w, 'missing "title"');
      if (c.topics != null && !Array.isArray(c.topics) && typeof c.topics !== 'string')
        err(w, '"topics" should be a list like [Security & Privacy]');
      if (!Array.isArray(c.confs) || !c.confs.length) return err(w, 'needs a non-empty "confs:" list');
      c.confs.forEach(function (e, j) {
        var we = w + ' ' + (e && e.year ? e.year : 'edition #' + (j + 1));
        if (!e || typeof e !== 'object') return err(we, 'edition is not a mapping');
        if (!e.year) err(we, 'missing "year"');
        if (e.timezone != null && !TZ_RE.test(String(e.timezone).trim()))
          err(we, 'timezone "' + e.timezone + '" not understood (use AoE, UTC, UTC+8, UTC-7 ...)');
        if (!Array.isArray(e.timeline) || !e.timeline.length) return err(we, 'needs a non-empty "timeline:" list');
        e.timeline.forEach(function (t, k) {
          var wt = we + ' timeline #' + (k + 1);
          if (!t || !t.deadline) return err(wt, 'missing "deadline"');
          ['deadline', 'abstract_deadline'].forEach(function (f) {
            if (t[f] == null) return;
            if (!parseDeadline(t[f], e.timezone || 'AoE'))
              err(wt, f + ' "' + t[f] + '" should look like \'YYYY-MM-DD HH:MM:SS\' (in quotes)');
          });
        });
      });
    });
    return errors;
  }

  var api = { validateData: validateData, parseDeadline: parseDeadline, parseOffsetHours: parseOffsetHours };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ConfData = api;
})(this);
