'use strict';
/* 开发工具箱 - 界面交互（原创，全部本地运行） */
(function () {
  var T = window.DevTools;
  function $(id) { return document.getElementById(id); }
  function setMsg(id, text, ok) {
    var el = $(id);
    el.textContent = text || '';
    el.className = 'msg' + (text ? (ok ? ' ok' : ' err') : '');
  }

  // 工具切换
  var tabs = document.querySelectorAll('#tabs button');
  tabs.forEach(function (btn) {
    btn.addEventListener('click', function () {
      tabs.forEach(function (b) { b.classList.remove('active'); });
      btn.classList.add('active');
      document.querySelectorAll('.panel').forEach(function (p) { p.classList.remove('active'); });
      $('panel-' + btn.dataset.tool).classList.add('active');
    });
  });

  // 复制按钮
  document.querySelectorAll('[data-copy]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var target = $(btn.dataset.copy);
      var text = target.value || target.textContent || '';
      if (!text) return;
      var originalLabel = btn.textContent;
      function done() { btn.textContent = '已复制 ✓'; setTimeout(function () { btn.textContent = originalLabel; }, 1500); }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done, function () { fallback(); });
      } else fallback();
      function fallback() {
        target.removeAttribute('readonly');
        target.select();
        try { document.execCommand('copy'); done(); } catch (e) { /* 忽略 */ }
        target.setAttribute('readonly', '');
      }
    });
  });

  // JSON
  $('json-sample').addEventListener('click', function () {
    $('json-input').value = '{"name":"张三","site":"example.com","tags":["开发","工具"],"level":3}';
    setMsg('json-msg', '');
  });
  $('json-format').addEventListener('click', function () {
    var r = T.formatJSON($('json-input').value, parseInt($('json-indent').value, 10));
    if (r.ok) { $('json-output').value = r.output; setMsg('json-msg', '格式化完成，JSON 合法 ✓', true); }
    else { $('json-output').value = ''; setMsg('json-msg', r.error, false); }
  });
  $('json-minify').addEventListener('click', function () {
    var r = T.minifyJSON($('json-input').value);
    if (r.ok) { $('json-output').value = r.output; setMsg('json-msg', '压缩完成 ✓', true); }
    else { $('json-output').value = ''; setMsg('json-msg', r.error, false); }
  });
  $('json-validate').addEventListener('click', function () {
    var r = T.validateJSON($('json-input').value);
    setMsg('json-msg', r.ok ? r.message + ' ✓' : r.error, r.ok);
  });

  // 时间戳
  function showTs(r, msgId, resultId) {
    if (!r.ok) { setMsg(msgId, r.error, false); return; }
    setMsg(msgId, '转换完成 ✓', true);
    $(resultId).textContent =
      '北京时间：' + r.beijing + '\n' +
      '秒级时间戳：' + r.seconds + '\n' +
      '毫秒级时间戳：' + r.milliseconds + '\n' +
      'ISO（UTC）：' + r.iso;
  }
  $('ts-to-date').addEventListener('click', function () {
    showTs(T.timestampToDate($('ts-input').value, $('ts-unit').value), 'ts-msg', 'ts-result');
  });
  $('ts-now').addEventListener('click', function () {
    var now = Date.now();
    $('ts-input').value = String(now);
    $('ts-unit').value = 'ms';
    showTs(T.timestampToDate(now, 'ms'), 'ts-msg', 'ts-result');
  });
  $('date-to-ts').addEventListener('click', function () {
    showTs(T.dateToTimestamp($('date-input').value), 'date-msg', 'date-result');
  });

  // Base64
  $('b64-sample').addEventListener('click', function () {
    $('b64-input').value = '你好，开发工具箱！Hello';
    setMsg('b64-msg', '');
  });
  $('b64-encode').addEventListener('click', function () {
    var r = T.base64Encode($('b64-input').value);
    if (r.ok) { $('b64-output').value = r.output; setMsg('b64-msg', '编码完成 ✓', true); }
    else setMsg('b64-msg', r.error, false);
  });
  $('b64-decode').addEventListener('click', function () {
    var r = T.base64Decode($('b64-input').value);
    if (r.ok) { $('b64-output').value = r.output; setMsg('b64-msg', '解码完成 ✓', true); }
    else { $('b64-output').value = ''; setMsg('b64-msg', r.error, false); }
  });

  // URL
  $('url-encode').addEventListener('click', function () {
    var r = T.urlEncode($('url-input').value);
    if (r.ok) { $('url-output').value = r.output; setMsg('url-msg', '编码完成 ✓', true); }
    else setMsg('url-msg', r.error, false);
  });
  $('url-decode').addEventListener('click', function () {
    var r = T.urlDecode($('url-input').value);
    if (r.ok) { $('url-output').value = r.output; setMsg('url-msg', '解码完成 ✓', true); }
    else { $('url-output').value = ''; setMsg('url-msg', r.error, false); }
  });

  // UUID
  $('uuid-gen').addEventListener('click', function () {
    var list = T.generateUUIDs($('uuid-count').value);
    $('uuid-output').value = list.join('\n');
    setMsg('uuid-msg', '已生成 ' + list.length + ' 个 UUID ✓', true);
  });

  // 正则
  $('regex-sample').addEventListener('click', function () {
    $('regex-pattern').value = '(\\d{4})-(\\d{2})-(\\d{2})';
    $('regex-text').value = '示例日期：2026-01-01 和 2026-12-31，都是虚拟示例。';
    setMsg('regex-msg', '');
  });
  function escapeHtml(s) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
  $('regex-run').addEventListener('click', function () {
    var text = $('regex-text').value;
    var r = T.testRegex($('regex-pattern').value, $('regex-flags').value, text);
    if (!r.ok) {
      setMsg('regex-msg', r.error, false);
      $('regex-result').textContent = '无结果';
      $('regex-highlight').textContent = text || '（待测文本为空）';
      return;
    }
    setMsg('regex-msg', '共匹配 ' + r.count + ' 处 ✓', true);
    // 高亮：按匹配位置拼 HTML（先转义再插 mark）
    var html = '', last = 0;
    r.matches.forEach(function (m) {
      if (m.match === '') return;
      html += escapeHtml(text.slice(last, m.index)) + '<mark>' + escapeHtml(m.match) + '</mark>';
      last = m.index + m.match.length;
    });
    html += escapeHtml(text.slice(last));
    $('regex-highlight').innerHTML = html || '（待测文本为空）';
    $('regex-result').textContent = r.count === 0 ? '没有匹配' : r.matches.map(function (m, i) {
      var groups = m.groups.length
        ? '，捕获组：' + m.groups.map(function (g, j) { return '$' + (j + 1) + '=' + (g === null ? '(未参与)' : g); }).join('，')
        : '';
      return (i + 1) + '. 「' + m.match + '」位置 ' + m.index + groups;
    }).join('\n');
  });

  // 字数统计
  function renderCount() {
    var c = T.countText($('count-input').value);
    var items = [
      [c.chars, '总字符'], [c.charsNoSpace, '不含空白字符'], [c.han, '汉字'],
      [c.englishWords, '英文单词'], [c.digits, '数字字符'], [c.lines, '行数'], [c.paragraphs, '段落']
    ];
    $('count-stats').innerHTML = items.map(function (it) {
      return '<div class="stat"><b>' + it[0] + '</b><span>' + it[1] + '</span></div>';
    }).join('');
  }
  $('count-input').addEventListener('input', renderCount);
  renderCount();

  // 颜色
  function runColor() {
    var r = T.convertColor($('color-input').value);
    if (!r.ok) {
      setMsg('color-msg', r.error, false);
      $('color-result').textContent = '结果会出现在这里';
      $('color-swatch').style.background = 'transparent';
      return;
    }
    setMsg('color-msg', '转换完成 ✓', true);
    $('color-swatch').style.background = r.hex;
    $('color-picker').value = r.hex.toLowerCase();
    $('color-result').textContent =
      'HEX：' + r.hex + '\nRGB：' + r.rgbText + '\nHSL：' + r.hslText;
  }
  $('color-run').addEventListener('click', runColor);
  $('color-picker').addEventListener('input', function () {
    $('color-input').value = $('color-picker').value.toUpperCase();
    runColor();
  });
  runColor();
})();
