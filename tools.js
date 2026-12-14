'use strict';
/* 开发工具箱 - 纯函数逻辑（浏览器 + Node 双可用，原创实现） */
(function (global) {

  // ---------- JSON ----------
  // 兜底定位：部分浏览器（如旧版 Chromium）的 JSON.parse 报错不带 position，
  // 用一个小型递归下降校验器找出第一个出错位置，保证能提示行列。
  function locateJSONError(text) {
    var i = 0, n = text.length;
    function fail(pos) { throw { pos: pos }; }
    function skipWs() { while (i < n && ' \t\n\r'.indexOf(text[i]) !== -1) i++; }
    function parseString() {
      i++; // 跳过开引号
      while (i < n) {
        var c = text[i];
        if (c === '"') { i++; return; }
        if (c === '\\') {
          var e = text[i + 1];
          if ('"\\/bfnrt'.indexOf(e) !== -1) { i += 2; continue; }
          if (e === 'u' && /^[0-9a-fA-F]{4}$/.test(text.substr(i + 2, 4))) { i += 6; continue; }
          fail(i);
        }
        if (c < ' ') fail(i); // 字符串内不允许裸控制字符（含换行）
        i++;
      }
      fail(n); // 字符串未闭合
    }
    function parseNumber() {
      var m = /^-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?/.exec(text.slice(i));
      if (!m) fail(i);
      i += m[0].length;
    }
    function parseLiteral(word) {
      if (text.substr(i, word.length) !== word) fail(i);
      i += word.length;
    }
    function parseValue() {
      skipWs();
      if (i >= n) fail(i);
      var c = text[i];
      if (c === '{') {
        i++; skipWs();
        if (text[i] === '}') { i++; return; }
        while (true) {
          skipWs();
          if (text[i] !== '"') fail(i);
          parseString(); skipWs();
          if (text[i] !== ':') fail(i);
          i++; parseValue(); skipWs();
          if (text[i] === ',') { i++; continue; }
          if (text[i] === '}') { i++; return; }
          fail(i);
        }
      }
      if (c === '[') {
        i++; skipWs();
        if (text[i] === ']') { i++; return; }
        while (true) {
          parseValue(); skipWs();
          if (text[i] === ',') { i++; continue; }
          if (text[i] === ']') { i++; return; }
          fail(i);
        }
      }
      if (c === '"') { parseString(); return; }
      if (c === 't') { parseLiteral('true'); return; }
      if (c === 'f') { parseLiteral('false'); return; }
      if (c === 'n') { parseLiteral('null'); return; }
      if (c === '-' || (c >= '0' && c <= '9')) { parseNumber(); return; }
      fail(i);
    }
    try {
      parseValue(); skipWs();
      if (i < n) return i; // 顶层值之后还有多余内容
      return null;
    } catch (e) {
      return (e && typeof e.pos === 'number') ? Math.min(e.pos, n) : null;
    }
  }

  function jsonErrorInfo(text, err) {
    var message = err && err.message ? err.message : 'JSON 解析失败';
    var position = null;
    var m = /position\s+(\d+)/i.exec(message);
    if (m) position = parseInt(m[1], 10);
    if (position === null && typeof text === 'string') position = locateJSONError(text);
    var line = null, column = null;
    if (position !== null && typeof text === 'string') {
      var before = text.slice(0, position);
      var lines = before.split('\n');
      line = lines.length;
      column = lines[lines.length - 1].length + 1;
    }
    return { message: message, position: position, line: line, column: column };
  }

  function parseJSON(text) {
    if (typeof text !== 'string' || text.trim() === '') {
      return { ok: false, error: '输入为空，请粘贴 JSON 内容', position: null, line: null, column: null };
    }
    try {
      return { ok: true, value: JSON.parse(text) };
    } catch (err) {
      var info = jsonErrorInfo(text, err);
      var hint = info.line !== null
        ? '（第 ' + info.line + ' 行，第 ' + info.column + ' 列附近）'
        : '';
      return { ok: false, error: 'JSON 不合法' + hint + '：' + info.message, position: info.position, line: info.line, column: info.column };
    }
  }

  function formatJSON(text, indent) {
    var size = typeof indent === 'number' ? indent : 2;
    var r = parseJSON(text);
    if (!r.ok) return r;
    return { ok: true, output: JSON.stringify(r.value, null, size) };
  }

  function minifyJSON(text) {
    var r = parseJSON(text);
    if (!r.ok) return r;
    return { ok: true, output: JSON.stringify(r.value) };
  }

  function validateJSON(text) {
    var r = parseJSON(text);
    if (!r.ok) return r;
    var type = Array.isArray(r.value) ? '数组' : (r.value === null ? 'null' : typeof r.value);
    return { ok: true, message: 'JSON 合法，顶层类型：' + type };
  }

  // ---------- 时间戳（北京时间 Asia/Shanghai） ----------
  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  function formatBeijing(ms) {
    // 用 Intl 按 Asia/Shanghai 取各字段，避免依赖本机时区
    var fmt = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Shanghai',
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit',
      hourCycle: 'h23'
    });
    var parts = {};
    fmt.formatToParts(new Date(ms)).forEach(function (p) { parts[p.type] = p.value; });
    return parts.year + '-' + parts.month + '-' + parts.day + ' ' +
      parts.hour + ':' + parts.minute + ':' + parts.second;
  }

  function timestampToDate(input, unit) {
    var num = typeof input === 'number' ? input : Number(String(input).trim());
    if (!isFinite(num) || String(input).trim() === '') {
      return { ok: false, error: '请输入数字时间戳' };
    }
    var u = unit;
    if (!u || u === 'auto') {
      u = Math.abs(num) < 100000000000 ? 's' : 'ms';
    }
    var ms = u === 's' ? Math.round(num * 1000) : Math.round(num);
    if (isNaN(new Date(ms).getTime())) return { ok: false, error: '时间戳超出可表示范围' };
    return {
      ok: true,
      unit: u,
      seconds: Math.floor(ms / 1000),
      milliseconds: ms,
      beijing: formatBeijing(ms),
      iso: new Date(ms).toISOString()
    };
  }

  function dateToTimestamp(input) {
    var s = String(input || '').trim();
    if (!s) return { ok: false, error: '请输入日期时间，例如 2026-01-01 12:00:00' };
    var ms;
    if (/Z$|[+-]\d{2}:?\d{2}$/.test(s)) {
      ms = Date.parse(s);
    } else {
      var m = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{1,2})(?::(\d{1,2})(?:\.(\d{1,3}))?)?)?$/.exec(s);
      if (!m) return { ok: false, error: '日期格式不对，请用 2026-01-01 12:00:00 这种格式（按北京时间）' };
      var y = +m[1], mo = +m[2], d = +m[3], h = +(m[4] || 0), mi = +(m[5] || 0), sec = +(m[6] || 0);
      var milli = m[7] ? parseInt((m[7] + '00').slice(0, 3), 10) : 0;
      if (mo < 1 || mo > 12 || d < 1 || d > 31 || h > 23 || mi > 59 || sec > 59) {
        return { ok: false, error: '日期数值超出范围，请检查月/日/时分秒' };
      }
      // 按北京时间（UTC+8）解释：先当 UTC 算，再减 8 小时
      ms = Date.UTC(y, mo - 1, d, h, mi, sec, milli) - 8 * 60 * 60 * 1000;
    }
    if (isNaN(ms)) return { ok: false, error: '日期无法解析' };
    return { ok: true, seconds: Math.floor(ms / 1000), milliseconds: ms, beijing: formatBeijing(ms), iso: new Date(ms).toISOString() };
  }

  // ---------- Base64（UTF-8，支持中文） ----------
  function base64Encode(text) {
    var s = String(text == null ? '' : text);
    try {
      if (typeof Buffer !== 'undefined') {
        return { ok: true, output: Buffer.from(s, 'utf8').toString('base64') };
      }
      var bytes = new TextEncoder().encode(s);
      var bin = '';
      bytes.forEach(function (b) { bin += String.fromCharCode(b); });
      return { ok: true, output: btoa(bin) };
    } catch (err) {
      return { ok: false, error: '编码失败：' + err.message };
    }
  }

  function base64Decode(text) {
    var s = String(text == null ? '' : text).replace(/\s+/g, '');
    if (!s) return { ok: false, error: '输入为空' };
    if (!/^[A-Za-z0-9+/=_-]+$/.test(s)) return { ok: false, error: '包含 Base64 之外的字符' };
    try {
      var normalized = s.replace(/-/g, '+').replace(/_/g, '/');
      while (normalized.length % 4 !== 0) normalized += '=';
      if (typeof Buffer !== 'undefined') {
        return { ok: true, output: Buffer.from(normalized, 'base64').toString('utf8') };
      }
      var bin = atob(normalized);
      var bytes = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return { ok: true, output: new TextDecoder('utf-8', { fatal: true }).decode(bytes) };
    } catch (err) {
      return { ok: false, error: '解码失败，内容可能不是合法的 Base64 / UTF-8 文本' };
    }
  }

  // ---------- URL 编解码 ----------
  function urlEncode(text) {
    try { return { ok: true, output: encodeURIComponent(String(text == null ? '' : text)) }; }
    catch (err) { return { ok: false, error: '编码失败：' + err.message }; }
  }
  function urlDecode(text) {
    try { return { ok: true, output: decodeURIComponent(String(text == null ? '' : text)) }; }
    catch (err) { return { ok: false, error: '解码失败，百分号编码不完整或不合法' }; }
  }

  // ---------- UUID ----------
  function generateUUID() {
    var c = global.crypto;
    if (c && typeof c.randomUUID === 'function') return c.randomUUID();
    // 兜底：用 getRandomValues 拼 v4
    var bytes = new Uint8Array(16);
    if (c && typeof c.getRandomValues === 'function') c.getRandomValues(bytes);
    else for (var i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    var hex = Array.prototype.map.call(bytes, function (b) {
      return (b < 16 ? '0' : '') + b.toString(16);
    }).join('');
    return hex.slice(0, 8) + '-' + hex.slice(8, 12) + '-' + hex.slice(12, 16) + '-' +
      hex.slice(16, 20) + '-' + hex.slice(20);
  }

  function generateUUIDs(count) {
    var n = Math.max(1, Math.min(100, parseInt(count, 10) || 1));
    var list = [];
    for (var i = 0; i < n; i++) list.push(generateUUID());
    return list;
  }

  function isValidUUID(text) {
    return /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-5][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}$/.test(String(text || '').trim());
  }

  // ---------- 正则测试 ----------
  function testRegex(pattern, flags, text) {
    var f = String(flags || '');
    if (!/^[dgimsuvy]*$/.test(f)) return { ok: false, error: '标志位只能包含 d g i m s u v y' };
    if (f.indexOf('g') === -1) f += 'g';
    var re;
    try { re = new RegExp(String(pattern), f); }
    catch (err) { return { ok: false, error: '正则不合法：' + err.message }; }
    var src = String(text == null ? '' : text);
    var matches = [];
    var m;
    var guard = 0;
    while ((m = re.exec(src)) !== null && guard < 10000) {
      guard++;
      matches.push({
        match: m[0],
        index: m.index,
        groups: Array.prototype.slice.call(m, 1).map(function (g) { return g === undefined ? null : g; })
      });
      if (m[0] === '') re.lastIndex++;
    }
    return { ok: true, count: matches.length, matches: matches };
  }

  // ---------- 字数统计 ----------
  function countText(text) {
    var s = String(text == null ? '' : text);
    var chars = Array.from(s).length;
    var charsNoSpace = Array.from(s.replace(/\s/g, '')).length;
    var han = (s.match(/[\u4e00-\u9fff\u3400-\u4dbf]/g) || []).length;
    var englishWords = (s.match(/[A-Za-z]+(?:['-][A-Za-z]+)*/g) || []).length;
    var digits = (s.match(/\d/g) || []).length;
    var lines = s === '' ? 0 : s.split('\n').length;
    var paragraphs = s.trim() === '' ? 0 : s.split(/\n\s*\n/).filter(function (p) { return p.trim() !== ''; }).length;
    return { chars: chars, charsNoSpace: charsNoSpace, han: han, englishWords: englishWords, digits: digits, lines: lines, paragraphs: paragraphs };
  }

  // ---------- 颜色转换 ----------
  function clamp255(n) { return Math.max(0, Math.min(255, Math.round(n))); }

  function hexToRgb(hex) {
    var s = String(hex || '').trim().replace(/^#/, '');
    if (/^[0-9a-fA-F]{3}$/.test(s)) s = s.split('').map(function (c) { return c + c; }).join('');
    if (!/^[0-9a-fA-F]{6}$/.test(s)) return null;
    return { r: parseInt(s.slice(0, 2), 16), g: parseInt(s.slice(2, 4), 16), b: parseInt(s.slice(4, 6), 16) };
  }

  function rgbToHex(r, g, b) {
    function h(n) { var v = clamp255(n).toString(16); return v.length === 1 ? '0' + v : v; }
    return ('#' + h(r) + h(g) + h(b)).toUpperCase();
  }

  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    var max = Math.max(r, g, b), min = Math.min(r, g, b);
    var h = 0, s = 0, l = (max + min) / 2;
    if (max !== min) {
      var d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h *= 60;
    }
    return { h: Math.round(h), s: Math.round(s * 100), l: Math.round(l * 100) };
  }

  function hslToRgb(h, s, l) {
    h = ((h % 360) + 360) % 360 / 360;
    s = Math.max(0, Math.min(100, s)) / 100;
    l = Math.max(0, Math.min(100, l)) / 100;
    if (s === 0) { var v = clamp255(l * 255); return { r: v, g: v, b: v }; }
    var q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    var p = 2 * l - q;
    function hue(t) {
      if (t < 0) t += 1;
      if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    }
    return { r: clamp255(hue(h + 1 / 3) * 255), g: clamp255(hue(h) * 255), b: clamp255(hue(h - 1 / 3) * 255) };
  }

  function convertColor(input) {
    var s = String(input || '').trim();
    var rgb = null;
    var m;
    if (/^#?[0-9a-fA-F]{3}$/.test(s) || /^#?[0-9a-fA-F]{6}$/.test(s)) {
      rgb = hexToRgb(s);
    } else if ((m = /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})(?:\s*,\s*[\d.]+)?\s*\)$/i.exec(s))) {
      rgb = { r: clamp255(+m[1]), g: clamp255(+m[2]), b: clamp255(+m[3]) };
    } else if ((m = /^hsla?\(\s*(\d{1,3})\s*,\s*(\d{1,3})%\s*,\s*(\d{1,3})%(?:\s*,\s*[\d.]+)?\s*\)$/i.exec(s))) {
      rgb = hslToRgb(+m[1], +m[2], +m[3]);
    }
    if (!rgb) return { ok: false, error: '颜色格式不对，支持 #FF6600、rgb(255,102,0)、hsl(24,100%,50%)' };
    var hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
    return {
      ok: true,
      hex: rgbToHex(rgb.r, rgb.g, rgb.b),
      rgb: rgb,
      rgbText: 'rgb(' + rgb.r + ', ' + rgb.g + ', ' + rgb.b + ')',
      hsl: hsl,
      hslText: 'hsl(' + hsl.h + ', ' + hsl.s + '%, ' + hsl.l + '%)'
    };
  }

  var api = {
    formatJSON: formatJSON, minifyJSON: minifyJSON, validateJSON: validateJSON, parseJSON: parseJSON,
    timestampToDate: timestampToDate, dateToTimestamp: dateToTimestamp, formatBeijing: formatBeijing,
    base64Encode: base64Encode, base64Decode: base64Decode,
    urlEncode: urlEncode, urlDecode: urlDecode,
    generateUUID: generateUUID, generateUUIDs: generateUUIDs, isValidUUID: isValidUUID,
    testRegex: testRegex, countText: countText,
    hexToRgb: hexToRgb, rgbToHex: rgbToHex, rgbToHsl: rgbToHsl, hslToRgb: hslToRgb, convertColor: convertColor
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.DevTools = api;
})(typeof window !== 'undefined' ? window : globalThis);
