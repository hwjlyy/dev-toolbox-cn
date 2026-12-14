'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const T = require('../tools.js');

test('JSON 格式化与压缩', () => {
  const r = T.formatJSON('{"name":"张三","site":"example.com"}');
  assert.equal(r.ok, true);
  assert.equal(r.output, '{\n  "name": "张三",\n  "site": "example.com"\n}');
  const m = T.minifyJSON('{ "a" : [1, 2] }');
  assert.equal(m.ok, true);
  assert.equal(m.output, '{"a":[1,2]}');
});

test('JSON 校验报错带位置', () => {
  assert.equal(T.validateJSON('[1,2,3]').ok, true);
  const bad = T.formatJSON('{\n  "a": 1,\n  "b": }');
  assert.equal(bad.ok, false);
  assert.match(bad.error, /JSON 不合法/);
  // 报错必须带行列位置（部分浏览器原生报错不带 position，靠兜底定位）
  assert.equal(bad.line, 3);
  assert.equal(bad.column, 8);
  assert.match(bad.error, /第 3 行，第 8 列/);
  assert.equal(T.formatJSON('').ok, false);
});

test('时间戳转北京时间（秒/毫秒自动判断）', () => {
  const sec = T.timestampToDate(1735689600);
  assert.equal(sec.ok, true);
  assert.equal(sec.unit, 's');
  assert.equal(sec.beijing, '2025-01-01 08:00:00');
  const ms = T.timestampToDate(1735689600000);
  assert.equal(ms.unit, 'ms');
  assert.equal(ms.beijing, '2025-01-01 08:00:00');
  assert.equal(T.timestampToDate('不是数字').ok, false);
});

test('日期按北京时间转时间戳（与上一条互逆）', () => {
  const r = T.dateToTimestamp('2025-01-01 08:00:00');
  assert.equal(r.ok, true);
  assert.equal(r.seconds, 1735689600);
  assert.equal(r.milliseconds, 1735689600000);
  assert.equal(T.dateToTimestamp('2025-13-01').ok, false);
  assert.equal(T.dateToTimestamp('随便写').ok, false);
});

test('Base64 中文 UTF-8 编解码往返', () => {
  const enc = T.base64Encode('你好，开发工具箱！');
  assert.equal(enc.ok, true);
  assert.match(enc.output, /^[A-Za-z0-9+/=]+$/);
  const dec = T.base64Decode(enc.output);
  assert.equal(dec.ok, true);
  assert.equal(dec.output, '你好，开发工具箱！');
  assert.equal(T.base64Encode('你好').output, '5L2g5aW9');
  assert.equal(T.base64Decode('!!!').ok, false);
});

test('URL 编解码往返与非法输入', () => {
  const enc = T.urlEncode('开发 工具&测试=1');
  assert.equal(enc.ok, true);
  assert.ok(enc.output.includes('%'));
  assert.equal(T.urlDecode(enc.output).output, '开发 工具&测试=1');
  assert.equal(T.urlDecode('%E5%BC').ok, false);
});

test('UUID 格式与批量唯一', () => {
  const list = T.generateUUIDs(20);
  assert.equal(list.length, 20);
  list.forEach((u) => assert.equal(T.isValidUUID(u), true, u));
  assert.equal(new Set(list).size, 20);
  assert.equal(T.isValidUUID('not-a-uuid'), false);
  assert.equal(T.generateUUIDs(999).length, 100);
});

test('正则测试：匹配、位置与捕获组', () => {
  const r = T.testRegex('(\\d{4})-(\\d{2})-(\\d{2})', '', '日期 2026-01-01 和 2026-12-31');
  assert.equal(r.ok, true);
  assert.equal(r.count, 2);
  assert.equal(r.matches[0].match, '2026-01-01');
  assert.deepEqual(r.matches[0].groups, ['2026', '01', '01']);
  assert.equal(T.testRegex('(', '', '文本').ok, false);
  assert.equal(T.testRegex('abc', 'x', 'abc').ok, false);
});

test('字数统计：汉字/英文单词/行数', () => {
  const c = T.countText('你好 world\n第二行 test');
  assert.equal(c.han, 5);
  assert.equal(c.englishWords, 2);
  assert.equal(c.lines, 2);
  assert.equal(T.countText('').chars, 0);
  assert.equal(T.countText('').lines, 0);
});

test('颜色转换 HEX/RGB/HSL 互转', () => {
  const r = T.convertColor('#FF6600');
  assert.equal(r.ok, true);
  assert.deepEqual(r.rgb, { r: 255, g: 102, b: 0 });
  assert.deepEqual(r.hsl, { h: 24, s: 100, l: 50 });
  assert.equal(T.convertColor('rgb(255, 102, 0)').hex, '#FF6600');
  assert.equal(T.convertColor('hsl(24, 100%, 50%)').hex, '#FF6600');
  assert.equal(T.rgbToHex(37, 99, 235), '#2563EB');
  assert.equal(T.convertColor('不是颜色').ok, false);
});
