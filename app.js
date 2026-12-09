/* 공공조달관리사 암기·모의고사 — 앱 로직 (직접 작성) */
(function () {
  "use strict";

  var KEY = "pq_v1";
  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  /* ── 상태 ── */
  var state = load();
  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) {
        var s = JSON.parse(raw);
        s.font = typeof s.font === "number" ? s.font : 1;
        s.cards = s.cards || {};
        s.ox = s.ox || {};
        s.wrong = s.wrong || {};
        s.exams = s.exams || [];
        s.pr = s.pr || {};
        s.pr.records = s.pr.records || [];
        s.pr.drafts = s.pr.drafts || {};
        s.th = s.th || {};
        return s;
      }
    } catch (e) { /* 저장소를 쓸 수 없으면 기본값 */ }
    return { font: 1, cards: {}, ox: {}, wrong: {}, exams: [], pr: { records: [], drafts: {} }, th: {} };
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
  }

  var ALL = (window.QUESTIONS || []).slice();
  var CARDS = window.CARDS || [];
  var OX = window.OX || [];
  var SUBJECTS = { 1: "공공조달과 법제도 이해", 2: "공공조달계획 수립 및 분석", 3: "공공계약관리" };
  var THEORY = window.THEORY || [];
  var QBYID = {};
  ALL.forEach(function (q) { QBYID[q.id] = q; });

  /* ── 공통 ── */
  function applyFont() {
    var sizes = ["16.5px", "18px", "21px"];
    document.documentElement.style.setProperty("--fs", sizes[state.font] || sizes[1]);
    $$(".font-ctl button").forEach(function (b, i) {
      b.classList.toggle("on", i === state.font);
    });
  }
  var toastTimer = null;
  function toast(msg) {
    var t = $("#toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove("show"); }, 1800);
  }
  function shuffle(a) {
    var r = a.slice();
    for (var i = r.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = r[i]; r[i] = r[j]; r[j] = tmp;
    }
    return r;
  }
  function pct(n, d) { return d ? Math.round((n / d) * 100) : 0; }
  function fmtDate(ts) {
    var d = new Date(ts);
    var mm = ("0" + (d.getMonth() + 1)).slice(-2);
    var dd = ("0" + d.getDate()).slice(-2);
    var hh = ("0" + d.getHours()).slice(-2);
    var mi = ("0" + d.getMinutes()).slice(-2);
    return mm + "." + dd + " " + hh + ":" + mi;
  }

  /* ── 화면 이동 ── */
  var current = "home";
  function show(name) {
    current = name;
    ["home", "theory", "cards", "ox", "exam", "practical", "wrong", "record"].forEach(function (n) {
      var el = document.getElementById("screen-" + n);
      if (el) el.hidden = (n !== name);
    });
    $$(".tabbar button").forEach(function (b) {
      b.classList.toggle("active", b.getAttribute("data-tab") === name);
    });
    window.scrollTo(0, 0);
    if (name === "home") renderHome();
    if (name === "theory") { $("#th-list").hidden = false; $("#th-detail").hidden = true; renderTheory(); }
    if (name === "cards") renderCards();
    if (name === "ox") renderOXStart();
    if (name === "exam") renderExamSetup();
    if (name === "practical") renderPrSetup();
    if (name === "wrong") renderWrong();
    if (name === "record") renderRecord();
    if (name !== "practical") clearInterval(prTimerId);
  }

  /* ── 홈 ── */
  function renderHome() {
    var answered = Object.keys(state.ox).length;
    var correctOx = Object.keys(state.ox).filter(function (k) { return state.ox[k]; }).length;
    var examTotal = 0, examCorrect = 0;
    state.exams.forEach(function (e) { examTotal += e.total; examCorrect += e.correct; });
    var rate = pct(correctOx + examCorrect, answered + examTotal);

    $("#home-stats").innerHTML =
      '<div class="hero-stat"><strong>' + thDoneCount() + '/' + THEORY.length + '</strong><span>이론 단원</span></div>' +
      '<div class="hero-stat"><strong>' + ALL.length + '</strong><span>4지선다</span></div>' +
      '<div class="hero-stat"><strong>' + PR.length + '</strong><span>실기 문항</span></div>' +
      '<div class="hero-stat"><strong>' + (answered + examTotal ? rate + "%" : "—") + '</strong><span>필기 정답률</span></div>';

    var wrongCount = Object.keys(state.wrong).length;
    var box = $("#resume-box");
    if (wrongCount > 0) {
      box.hidden = false;
      $("#resume-text").textContent = "틀린 문제 " + wrongCount + "개가 쌓여 있습니다. 지금 다시 보면 기억에 오래 남습니다.";
      $("#resume-btn").textContent = "오답 복습하기";
      $("#resume-btn").onclick = function () { show("wrong"); };
    } else {
      box.hidden = true;
    }
  }

  /* ── 이론 핵심정리 ── */
  var thIdx = 0;
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }
  function thDoneCount() {
    return THEORY.filter(function (u) { return state.th[u.id]; }).length;
  }
  function renderTheory() {
    var done = thDoneCount();
    if ($("#th-bar")) {
      $("#th-bar").style.width = pct(done, THEORY.length) + "%";
      $("#th-progress").textContent = "읽은 단원 " + done + " / " + THEORY.length;
    }
    var flow = $("#th-flow");
    if (!flow) return;
    flow.innerHTML = "";
    THEORY.forEach(function (u, i) {
      var b = document.createElement("button");
      b.className = "th-unit card" + (state.th[u.id] ? " done" : "");
      b.innerHTML =
        '<div class="th-main">' +
          '<div class="th-top"><span class="th-badge">' + esc(u.badge) + '</span><span class="th-emoji">' + u.emoji + '</span></div>' +
          '<h3>' + (u.n === 5 ? "" : "제" + u.n + "단원 · ") + esc(u.title) + '</h3>' +
          '<p>' + esc(u.sub) + '</p>' +
          '<div class="th-meta"><span>개념 ' + u.cards.length + '개</span><span>비교표 ' + u.tables.length + '개</span><span>' + esc(u.basis) + '</span></div>' +
        '</div>' +
        '<span class="th-check"><span class="dot">✓</span>' + (state.th[u.id] ? "완료" : "체크") + '</span>';
      b.addEventListener("click", function () { openTheory(i); });
      flow.appendChild(b);
    });
  }
  function openTheory(i) {
    thIdx = i;
    var u = THEORY[i];
    $("#th-list").hidden = true;
    $("#th-detail").hidden = false;
    var html = '<div class="card th-head">' +
      '<div class="th-top"><span class="th-badge">' + esc(u.badge) + '</span><span class="th-emoji">' + u.emoji + '</span></div>' +
      '<h1 class="th-detail-title">' + esc(u.title) + '</h1>' +
      '<p class="muted tiny">' + esc(u.sub) + '</p>' +
      '<p class="th-src">출제기준 연결 · ' + esc(u.basis) + '</p>' +
      '<p class="th-lead">' + esc(u.lead) + '</p></div>';

    html += '<div class="th-part"><h2>① 핵심 개념 카드</h2>';
    u.cards.forEach(function (c, ci) {
      html += '<div class="th-card"><h3><span class="num">' + (ci + 1) + '</span>' + esc(c.t) + '</h3>' +
        '<p>' + esc(c.b) + '</p>' +
        (c.tip ? '<p class="th-tip">💡 ' + esc(c.tip) + '</p>' : '') +
        (c.ref ? '<p class="th-ref">근거 · ' + esc(c.ref) + '</p>' : '') + '</div>';
    });
    html += '</div>';

    html += '<div class="th-part"><h2>② 한눈에 보는 비교표</h2>';
    u.tables.forEach(function (t) {
      html += '<div class="th-table-wrap"><table class="th-table"><thead><tr>' +
        t.head.map(function (h) { return '<th>' + esc(h) + '</th>'; }).join("") + '</tr></thead><tbody>' +
        t.rows.map(function (r) {
          return '<tr>' + r.map(function (c) { return '<td>' + esc(c) + '</td>'; }).join("") + '</tr>';
        }).join("") + '</tbody></table></div>';
      if (t.note) html += '<p class="th-tnote">※ ' + esc(t.note) + '</p>';
    });
    html += '</div>';

    html += '<div class="th-part"><h2>③ 관련 법령 조문</h2><ul class="th-laws">' +
      u.laws.map(function (l) { return '<li>' + esc(l) + '</li>'; }).join("") + '</ul></div>';

    $("#th-body").innerHTML = html;
    drawThDone();
    $("#th-prev").disabled = i === 0;
    $("#th-next").disabled = i === THEORY.length - 1;
    $("#th-prev").style.opacity = i === 0 ? .4 : 1;
    $("#th-next").style.opacity = i === THEORY.length - 1 ? .4 : 1;
    window.scrollTo(0, 0);
  }
  function drawThDone() {
    var u = THEORY[thIdx];
    if (!u) return;
    var done = !!state.th[u.id];
    $("#th-done").textContent = done ? "✓ 완료한 단원" : "완료 체크";
    $("#th-done").className = "btn " + (done ? "ok-btn" : "primary");
  }
  function thBind() {
    if (!$("#th-flow")) return;
    $("#th-back").addEventListener("click", function () {
      $("#th-detail").hidden = true;
      $("#th-list").hidden = false;
      renderTheory();
      window.scrollTo(0, 0);
    });
    $("#th-prev").addEventListener("click", function () {
      if (thIdx > 0) openTheory(thIdx - 1);
    });
    $("#th-next").addEventListener("click", function () {
      if (thIdx < THEORY.length - 1) openTheory(thIdx + 1);
    });
    $("#th-done").addEventListener("click", function () {
      var u = THEORY[thIdx];
      if (!u) return;
      if (state.th[u.id]) {
        delete state.th[u.id];
        toast("완료 체크를 풀었습니다.");
      } else {
        state.th[u.id] = true;
        toast(thDoneCount() === THEORY.length ? "이론 5단원을 모두 읽었습니다!" : "이 단원 완료! 다음 단원으로 이어가세요.");
      }
      save();
      drawThDone();
      renderTheory();
    });
  }

  /* ── 암기카드 ── */
  var cardFilter = 0, cardIdx = 0, cardList = [];
  function buildCardList() {
    cardList = CARDS.filter(function (c) { return cardFilter === 0 || c.s === cardFilter; });
    if (cardIdx >= cardList.length) cardIdx = 0;
  }
  function renderCards() {
    buildCardList();
    var known = cardList.filter(function (c) { return state.cards[c.id] === "known"; }).length;
    $("#card-bar").style.width = pct(known, cardList.length) + "%";
    $("#card-progress").textContent = "외움 " + known + " / " + cardList.length;
    drawCard();
  }
  function drawCard() {
    var el = $("#flip-card");
    el.classList.remove("flipped");
    if (!cardList.length) {
      $("#card-front").textContent = "카드가 없습니다.";
      $("#card-back").textContent = "";
      $("#card-ref").textContent = "";
      $("#card-tag").textContent = "";
      $("#card-counter").textContent = "";
      return;
    }
    var c = cardList[cardIdx];
    $("#card-tag").textContent = SUBJECTS[c.s] + (state.cards[c.id] === "known" ? " · 외움" : state.cards[c.id] === "unsure" ? " · 헷갈림" : "");
    $("#card-front").textContent = c.f;
    $("#card-back").textContent = c.b;
    $("#card-ref").textContent = c.r;
    $("#card-counter").textContent = (cardIdx + 1) + " / " + cardList.length;
  }
  function moveCard(delta) {
    if (!cardList.length) return;
    cardIdx = (cardIdx + delta + cardList.length) % cardList.length;
    drawCard();
  }
  function markCard(status) {
    if (!cardList.length) return;
    var c = cardList[cardIdx];
    state.cards[c.id] = status;
    save();
    if (status === "known") toast("외운 카드로 표시했습니다");
    moveCard(1);
    renderCards();
  }

  /* ── OX ── */
  var oxRound = [], oxIdx = 0, oxCorrect = 0, oxLocked = false;
  function renderOXStart() {
    $("#ox-start").hidden = false;
    $("#ox-play").hidden = true;
    $("#ox-done").hidden = true;
    var seen = Object.keys(state.ox).length;
    var good = Object.keys(state.ox).filter(function (k) { return state.ox[k]; }).length;
    $("#ox-total").textContent = OX.length;
    $("#ox-seen").textContent = seen;
    $("#ox-rate").textContent = seen ? pct(good, seen) + "%" : "—";
  }
  function startOX() {
    oxRound = shuffle(OX).slice(0, 10);
    oxIdx = 0; oxCorrect = 0;
    $("#ox-start").hidden = true;
    $("#ox-done").hidden = true;
    $("#ox-play").hidden = false;
    drawOX();
  }
  function drawOX() {
    var q = oxRound[oxIdx];
    oxLocked = false;
    $("#ox-count").textContent = (oxIdx + 1) + " / " + oxRound.length;
    $("#ox-score").textContent = oxCorrect + "점";
    $("#ox-q").textContent = q.q;
    $("#ox-feedback").hidden = true;
    $("#ox-next").hidden = true;
    $$(".ox-btn").forEach(function (b) {
      b.classList.remove("picked", "dim");
      b.disabled = false;
    });
  }
  function answerOX(ans) {
    if (oxLocked) return;
    oxLocked = true;
    var q = oxRound[oxIdx];
    var picked = ans === 1;
    var right = (picked === !!q.a);
    if (right) oxCorrect++;
    state.ox[q.id] = right;
    if (right) {
      delete state.wrong["ox:" + q.id];
    } else {
      state.wrong["ox:" + q.id] = { id: q.id, type: "ox", at: Date.now() };
    }
    save();
    $$(".ox-btn").forEach(function (b) {
      var bv = b.getAttribute("data-ans") === "1";
      b.disabled = true;
      if (bv === !!q.a) b.classList.add("right");
      else if (bv === picked) b.classList.add("wrong");
      else b.classList.add("dim");
    });
    var fb = $("#ox-feedback");
    fb.hidden = false;
    fb.className = "feedback " + (right ? "good" : "bad");
    $("#ox-fb-head").textContent = right ? "정답입니다." : "틀렸습니다. 정답은 " + (q.a ? "O" : "X") + "입니다.";
    $("#ox-fb-body").textContent = q.e;
    $("#ox-fb-ref").textContent = "근거: " + q.r;
    $("#ox-score").textContent = oxCorrect + "점";
    $("#ox-next").hidden = false;
    $("#ox-next").textContent = (oxIdx === oxRound.length - 1) ? "결과 보기" : "다음 문제";
  }
  function nextOX() {
    if (oxIdx < oxRound.length - 1) {
      oxIdx++;
      drawOX();
    } else {
      $("#ox-play").hidden = true;
      $("#ox-done").hidden = false;
      $("#ox-final").textContent = oxCorrect;
      var msg = oxCorrect === 10 ? "완벽합니다. 이 정도면 실전에서도 자신 있어요." :
        oxCorrect >= 7 ? "좋습니다. 틀린 문제만 한 번 더 확인하세요." :
        oxCorrect >= 4 ? "기본은 잡혔습니다. 암기카드로 숫자를 다시 정리해 보세요." :
        "조문 숫자가 아직 낯섭니다. 암기카드부터 천천히 보세요.";
      $("#ox-msg").textContent = msg;
    }
  }

  /* ── 모의고사 ── */
  var exam = null, timerId = null;
  function renderExamSetup() {
    $("#exam-setup").hidden = false;
    $("#exam-play").hidden = true;
    $("#exam-result").hidden = true;
    $("#exam-sheet").style.display = "none";
    var inv = $("#exam-inventory");
    inv.innerHTML = "";
    [1, 2, 3].forEach(function (s) {
      var n = ALL.filter(function (q) { return q.s === s; }).length;
      var row = document.createElement("div");
      row.className = "inv-row";
      row.innerHTML = "<span>" + SUBJECTS[s] + "</span><strong>" + n + "문항</strong>";
      inv.appendChild(row);
    });
    var total = document.createElement("div");
    total.className = "inv-row";
    total.innerHTML = "<span>합계</span><strong>" + ALL.length + "문항</strong>";
    inv.appendChild(total);
  }
  function buildExam(mode) {
    var list, limit;
    if (mode === "full") { list = ALL.slice(); limit = 120 * 60; }
    else if (mode === "quick") { list = shuffle(ALL).slice(0, 20); limit = 30 * 60; }
    else {
      var s = parseInt(mode, 10);
      list = ALL.filter(function (q) { return q.s === s; });
      limit = s === 2 ? 30 * 60 : 45 * 60;
    }
    return {
      mode: mode,
      list: list,
      answers: new Array(list.length).fill(-1),
      marks: {},
      cur: 0,
      limit: limit,
      left: limit
    };
  }
  function startExam(mode) {
    exam = buildExam(mode);
    $("#exam-setup").hidden = true;
    $("#exam-result").hidden = true;
    $("#exam-play").hidden = false;
    $("#exam-sheet").hidden = true;
    $("#exam-sheet").style.display = "none";
    window.scrollTo(0, 0);
    showExamQ();
    clearInterval(timerId);
    timerId = setInterval(tick, 1000);
    updateTimer();
  }
  function tick() {
    if (!exam) return;
    exam.left--;
    if (exam.left <= 0) {
      exam.left = 0;
      updateTimer();
      clearInterval(timerId);
      toast("시험 시간이 끝났습니다. 자동 제출합니다.");
      submitExam(true);
      return;
    }
    updateTimer();
  }
  function updateTimer() {
    var m = Math.floor(exam.left / 60), s = exam.left % 60;
    var el = $("#exam-timer");
    el.textContent = m + ":" + ("0" + s).slice(-2);
    el.classList.toggle("warn", exam.left <= 300);
  }
  function showExamQ() {
    var q = exam.list[exam.cur];
    $("#exam-count").textContent = (exam.cur + 1) + " / " + exam.list.length;
    $("#exam-subject").textContent = SUBJECTS[q.s];
    $("#exam-topic").textContent = q.t || "";
    $("#exam-q").textContent = q.q;
    var box = $("#exam-options");
    box.innerHTML = "";
    q.o.forEach(function (text, i) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "opt" + (exam.answers[exam.cur] === i ? " sel" : "");
      b.setAttribute("data-i", String(i));
      b.innerHTML = '<span class="num">' + (i + 1) + '</span><span class="txt">' + text + '</span>';
      b.addEventListener("click", function () { pick(i); });
      box.appendChild(b);
    });
    $("#exam-prev").disabled = exam.cur === 0;
    $("#exam-mark").textContent = exam.marks[exam.cur] ? "★ 표시됨" : "★ 표시";
    $("#exam-next").textContent = exam.cur === exam.list.length - 1 ? "답안 제출" : "다음 →";
  }
  function pick(i) {
    exam.answers[exam.cur] = i;
    $$("#exam-options .opt").forEach(function (b) {
      b.classList.toggle("sel", parseInt(b.getAttribute("data-i"), 10) === i);
    });
  }
  function nav(delta) {
    var n = exam.cur + delta;
    if (delta > 0 && exam.cur === exam.list.length - 1) { submitExam(false); return; }
    if (n < 0 || n >= exam.list.length) return;
    exam.cur = n;
    showExamQ();
    window.scrollTo(0, 0);
  }
  function toggleMark() {
    if (exam.marks[exam.cur]) delete exam.marks[exam.cur];
    else exam.marks[exam.cur] = true;
    $("#exam-mark").textContent = exam.marks[exam.cur] ? "★ 표시됨" : "★ 표시";
  }
  function openSheet() {
    var sheet = $("#exam-sheet");
    sheet.hidden = false;
    sheet.style.display = "flex";
    var g = $("#sheet-grid");
    g.innerHTML = "";
    exam.list.forEach(function (q, i) {
      var b = document.createElement("button");
      b.type = "button";
      b.textContent = String(i + 1);
      if (exam.answers[i] >= 0) b.classList.add("answered");
      if (exam.marks[i]) b.classList.add("marked");
      if (i === exam.cur) b.classList.add("cur");
      b.addEventListener("click", function () {
        exam.cur = i;
        closeSheet();
        showExamQ();
      });
      g.appendChild(b);
    });
    $("#exam-sheet").style.display = "flex";
  }
  function closeSheet() {
    var sheet = $("#exam-sheet");
    sheet.style.display = "none";
    sheet.hidden = true;
  }

  function submitExam(auto) {
    if (!exam) return;
    var unanswered = exam.answers.filter(function (a) { return a < 0; }).length;
    if (!auto) {
      var msg = unanswered > 0
        ? "아직 " + unanswered + "문항의 답을 고르지 않았습니다. 그래도 제출할까요?"
        : "답안을 제출하고 채점할까요?";
      if (!window.confirm(msg)) return;
    }
    clearInterval(timerId);
    closeSheet();

    var byS = { 1: { c: 0, t: 0 }, 2: { c: 0, t: 0 }, 3: { c: 0, t: 0 } };
    var correct = 0;
    exam.list.forEach(function (q, i) {
      byS[q.s].t++;
      if (exam.answers[i] === q.a) {
        byS[q.s].c++;
        correct++;
      } else {
        state.wrong["q:" + q.id] = { id: q.id, type: "q", at: Date.now() };
      }
    });
    var total = exam.list.length;
    var overall = pct(correct, total);
    var pass;
    if (exam.mode === "full") {
      pass = overall >= 60 && [1, 2, 3].every(function (s) { return pct(byS[s].c, byS[s].t) >= 40; });
    } else {
      pass = overall >= 60;
    }
    var log = {
      at: Date.now(), mode: exam.mode, total: total, correct: correct,
      pct: overall, pass: pass,
      byS: { 1: pct(byS[1].c, byS[1].t), 2: pct(byS[2].c, byS[2].t), 3: pct(byS[3].c, byS[3].t) },
      counts: byS, used: exam.limit - exam.left
    };
    state.exams.unshift(log);
    if (state.exams.length > 30) state.exams.length = 30;
    save();
    renderResult(log);
  }

  function renderResult(log) {
    $("#exam-play").hidden = true;
    var box = $("#exam-result");
    box.hidden = false;
    var isFull = log.mode === "full";
    var usedMin = Math.floor((log.used || 0) / 60), usedSec = (log.used || 0) % 60;
    var subHtml = "";
    [1, 2, 3].forEach(function (s) {
      if (!log.counts[s].t) return;
      var low = isFull && log.byS[s] < 40;
      subHtml += '<div><strong class="' + (low ? "low" : "") + '">' + log.byS[s] + '점</strong>' +
        (s === 1 ? "법제도" : s === 2 ? "계획·분석" : "계약관리") + '</div>';
    });
    var html = '<div class="card res-head">' +
      '<p class="result-kicker">' + (isFull ? "전체 모의고사" : (log.mode === "quick" ? "빠른 점검" : "과목별 모의고사")) + ' 채점 결과</p>' +
      '<p class="result-score"><strong>' + log.pct + '</strong><span>점</span></p>' +
      '<p class="result-msg ' + (log.pass ? "pass" : "fail") + '">' +
      (log.pass ? "합격 기준을 통과했습니다." : (isFull ? "과목당 40점, 평균 60점 기준에 미달했습니다." : "60점 기준에 미달했습니다.")) +
      '</p>' +
      '<p class="muted tiny">' + log.correct + ' / ' + log.total + '문항 정답 · ' +
      (log.total - log.correct) + '문항 오답 · 풀이 ' + usedMin + '분 ' + ("0" + usedSec).slice(-2) + '초</p>' +
      '<div class="res-sub">' + subHtml + '</div>' +
      '<div class="res-actions">' +
      '<button class="btn primary" id="res-wrong">틀린 문제 해설</button>' +
      '<button class="btn ghost" id="res-again">다시 풀기</button>' +
      '</div></div>';

    html += '<div id="res-review"></div>';
    box.innerHTML = html;

    $("#res-again").onclick = function () { renderExamSetup(); startExam(log.mode); };
    $("#res-wrong").onclick = function () {
      var target = $("#res-review");
      if (target.getAttribute("data-open") === "1") {
        target.innerHTML = "";
        target.setAttribute("data-open", "0");
        return;
      }
      target.setAttribute("data-open", "1");
      target.innerHTML = reviewHtml(log);
    };
  }

  function reviewHtml(log) {
    var items = "";
    exam.list.forEach(function (q, i) {
      if (exam.answers[i] === q.a) return;
      items += reviewItem(q, exam.answers[i]);
    });
    if (!items) return '<div class="empty">틀린 문제가 없습니다. 훌륭합니다!</div>';
    return items;
  }
  function reviewItem(q, myAns) {
    var mine = myAns >= 0 ? (myAns + 1) + "번) " + q.o[myAns] : "고르지 않음";
    return '<div class="card review-item">' +
      '<p class="q-meta"><span class="subject-tag">' + SUBJECTS[q.s] + '</span><span class="tiny muted">' + (q.t || "") + '</span></p>' +
      '<p class="review-q">' + q.q + '</p>' +
      '<div class="review-line no">내 답: ' + mine + '</div>' +
      '<div class="review-line ok">정답: ' + (q.a + 1) + '번) ' + q.o[q.a] + '</div>' +
      '<p class="review-exp">' + q.e + '</p>' +
      '<p class="review-ref">근거: ' + q.r + '</p></div>';
  }

  /* ── 오답 ── */
  var wrongFilter = 0;
  function wrongEntries() {
    return Object.keys(state.wrong).map(function (k) { return state.wrong[k]; })
      .sort(function (a, b) { return b.at - a.at; });
  }
  function renderWrong() {
    var list = $("#wrong-list");
    list.innerHTML = "";
    var entries = wrongEntries();
    var filtered = entries.filter(function (w) {
      if (w.type === "q") {
        var q = QBYID[w.id];
        return q && (wrongFilter === 0 || q.s === wrongFilter);
      }
      var o = OX.filter(function (x) { return x.id === w.id; })[0];
      return o && (wrongFilter === 0 || o.s === wrongFilter);
    });
    if (!filtered.length) {
      list.innerHTML = '<div class="card empty">' + (entries.length ? "이 과목에는 오답이 없습니다." : "아직 오답이 없습니다. 모의고사나 OX를 풀면 틀린 문제가 여기에 모입니다.") + '</div>';
      return;
    }
    filtered.forEach(function (w) {
      if (w.type === "q") {
        var q = QBYID[w.id];
        if (!q) return;
        var d = document.createElement("div");
        d.className = "card wrong-item";
        d.innerHTML = '<div class="wrong-head"><p class="wrong-q">' + q.q + '</p>' +
          '<span class="subject-tag">' + (q.s) + '과목</span></div>' +
          '<p class="wrong-ans">정답: <b>' + q.o[q.a] + '</b></p>' +
          '<p class="wrong-exp">' + q.e + '</p>' +
          '<p class="wrong-ref">근거: ' + q.r + '</p>' +
          '<div class="wrong-foot"><button class="btn ghost" data-del="q:' + q.id + '">이해했어요</button></div>';
        list.appendChild(d);
      } else {
        var o = OX.filter(function (x) { return x.id === w.id; })[0];
        if (!o) return;
        var d2 = document.createElement("div");
        d2.className = "card wrong-item";
        d2.innerHTML = '<div class="wrong-head"><p class="wrong-q">' + o.q + '</p>' +
          '<span class="subject-tag">' + o.s + '과목 OX</span></div>' +
          '<p class="wrong-ans">정답: <b>' + (o.a ? "O" : "X") + '</b></p>' +
          '<p class="wrong-exp">' + o.e + '</p>' +
          '<p class="wrong-ref">근거: ' + o.r + '</p>' +
          '<div class="wrong-foot"><button class="btn ghost" data-del="ox:' + o.id + '">이해했어요</button></div>';
        list.appendChild(d2);
      }
    });
    $$("[data-del]", list).forEach(function (b) {
      b.addEventListener("click", function () {
        delete state.wrong[b.getAttribute("data-del")];
        save();
        renderWrong();
        toast("오답에서 지웠습니다");
      });
    });
  }

  /* ── 기록 ── */
  function renderRecord() {
    var answeredOx = Object.keys(state.ox).length;
    var correctOx = Object.keys(state.ox).filter(function (k) { return state.ox[k]; }).length;
    var examTotal = 0, examCorrect = 0;
    state.exams.forEach(function (e) { examTotal += e.total; examCorrect += e.correct; });
    var known = CARDS.filter(function (c) { return state.cards[c.id] === "known"; }).length;
    var rate = pct(correctOx + examCorrect, answeredOx + examTotal);

    $("#record-stats").innerHTML =
      '<div class="stat"><strong>' + (answeredOx + examTotal) + '</strong><span>푼 문제</span></div>' +
      '<div class="stat"><strong>' + (answeredOx + examTotal ? rate + "%" : "—") + '</strong><span>정답률</span></div>' +
      '<div class="stat"><strong>' + known + " / " + CARDS.length + '</strong><span>외운 암기카드</span></div>' +
      '<div class="stat"><strong>' + state.exams.length + '</strong><span>모의고사 응시</span></div>';

    var logs = $("#record-exams");
    if (!state.exams.length) {
      logs.innerHTML = '<p class="empty">아직 모의고사 기록이 없습니다.</p>';
    } else {
      var html = '<div class="exam-log">';
      state.exams.forEach(function (e) {
        var label = e.mode === "full" ? "전체 80문항" : e.mode === "quick" ? "빠른 20문항" : SUBJECTS[parseInt(e.mode, 10)] + " " + e.total + "문항";
        html += '<div class="log-row"><div><div class="date">' + fmtDate(e.at) + '</div><div>' + label + '</div></div>' +
          '<div style="text-align:right"><div class="log-score">' + e.pct + '점</div>' +
          '<span class="log-badge ' + (e.pass ? "pass" : "fail") + '">' + (e.pass ? "합격권" : "미달") + '</span></div></div>';
      });
      html += '</div>';
      logs.innerHTML = html;
    }

    var sub = $("#record-subjects");
    var rows = "";
    [1, 2, 3].forEach(function (s) {
      var tt = 0, cc = 0;
      state.exams.forEach(function (e) {
        if (e.counts && e.counts[s]) { tt += e.counts[s].t; cc += e.counts[s].c; }
      });
      OX.forEach(function (o) {
        if (o.s === s && typeof state.ox[o.id] === "boolean") {
          tt++; if (state.ox[o.id]) cc++;
        }
      });
      var p = pct(cc, tt);
      rows += '<div class="bar-row"><div><div class="tiny muted">' + SUBJECTS[s] + "</div>" +
        '<div class="bar-track"><i style="width:' + p + '%"></i></div></div><strong>' + (tt ? p + "%" : "—") + '</strong></div>';
    });
    sub.innerHTML = '<div class="bars">' + rows + '</div>';
  }

  /* ── 이벤트 ── */
  function bind() {
    $$(".tabbar button").forEach(function (b) {
      b.addEventListener("click", function () { show(b.getAttribute("data-tab")); });
    });
    $$("[data-go]").forEach(function (b) {
      b.addEventListener("click", function () { show(b.getAttribute("data-go")); });
    });
    $$(".font-ctl button").forEach(function (b, i) {
      b.addEventListener("click", function () {
        state.font = i; save(); applyFont();
        if (current === "cards") drawCard();
      });
    });

    // 카드
    $("#flip-card").addEventListener("click", function () {
      this.classList.toggle("flipped");
    });
    $$("#card-filter .chip").forEach(function (c) {
      c.addEventListener("click", function () {
        $$("#card-filter .chip").forEach(function (x) { x.classList.remove("active"); });
        c.classList.add("active");
        cardFilter = parseInt(c.getAttribute("data-s"), 10);
        cardIdx = 0;
        renderCards();
      });
    });
    $("#card-prev").addEventListener("click", function () { moveCard(-1); });
    $("#card-next").addEventListener("click", function () { moveCard(1); });
    $("#card-known").addEventListener("click", function () { markCard("known"); });
    $("#card-unsure").addEventListener("click", function () { markCard("unsure"); });

    // OX
    $("#ox-begin").addEventListener("click", startOX);
    $$(".ox-btn").forEach(function (b) {
      b.addEventListener("click", function () { answerOX(parseInt(b.getAttribute("data-ans"), 10)); });
    });
    $("#ox-next").addEventListener("click", nextOX);
    $("#ox-again").addEventListener("click", function () { renderOXStart(); startOX(); });

    // 모의고사
    $$(".mode").forEach(function (m) {
      m.addEventListener("click", function () { startExam(m.getAttribute("data-mode")); });
    });
    $("#exam-prev").addEventListener("click", function () { nav(-1); });
    $("#exam-next").addEventListener("click", function () { nav(1); });
    $("#exam-mark").addEventListener("click", toggleMark);
    $("#exam-open-sheet").addEventListener("click", openSheet);
    $("#sheet-close").addEventListener("click", closeSheet);
    $("#exam-sheet").addEventListener("click", function (e) {
      if (e.target === this) closeSheet();
    });
    $("#exam-submit").addEventListener("click", function () { submitExam(false); });
    $("#sheet-submit").addEventListener("click", function () { submitExam(false); });

    // 오답
    $$("#wrong-filter .chip").forEach(function (c) {
      c.addEventListener("click", function () {
        $$("#wrong-filter .chip").forEach(function (x) { x.classList.remove("active"); });
        c.classList.add("active");
        wrongFilter = parseInt(c.getAttribute("data-s"), 10);
        renderWrong();
      });
    });

    // 기록 초기화
    $("#reset-all").addEventListener("click", function () {
      if (!window.confirm("암기카드 표시, OX 결과, 모의고사 기록, 오답을 모두 지웁니다. 계속할까요?")) return;
      state = { font: state.font, cards: {}, ox: {}, wrong: {}, exams: [], pr: { records: [], drafts: {} } };
      save();
      renderRecord();
      toast("학습 기록을 지웠습니다");
    });

    document.addEventListener("keydown", function (e) {
      if (current === "cards") {
        if (e.key === "ArrowLeft") moveCard(-1);
        if (e.key === "ArrowRight") moveCard(1);
        if (e.key === " " || e.key === "Enter") {
          if (document.activeElement === document.body) {
            e.preventDefault();
            $("#flip-card").classList.toggle("flipped");
          }
        }
      }
    });
  }

  /* ════════ 실기(필답형) 모의고사 ════════ */
  var PR = window.PRACTICAL || [];
  var PR_AREAS = window.PR_AREAS || {};
  var PR_BYID = {};
  PR.forEach(function (p) { PR_BYID[p.id] = p; });

  var prSession = null;
  var prTimerId = null;
  var prSaveTimer = null;

  function prNorm(s) {
    return String(s || "")
      .toLowerCase()
      /* 문항 번호 (1), 1) 같은 표시가 답 숫자와 붙어 "12년"이 되는 것을 막는다 */
      .replace(/\(\s*\d+\s*\)/g, " ")
      .replace(/\d+\s*\)/g, " ")
      .replace(/\s+/g, "")
      .replace(/[.,·・:;'"“”‘’()\[\]{}<>~!?\-_/\\]/g, "");
  }
  function prHit(text, key) {
    if (!key || key.h === "__manual__") return false;
    var t = prNorm(text);
    return key.h.split("|").some(function (alt) {
      var a = prNorm(alt);
      if (!a) return false;
      var numeric = /^\d/.test(a);
      var from = 0, i;
      while ((i = t.indexOf(a, from)) >= 0) {
        var prev1 = i > 0 ? t.charAt(i - 1) : "";
        var prev2 = t.slice(Math.max(0, i - 2), i);
        /* "15일"이 "5일"로, "불가능"이 "가능"으로 잘못 잡히지 않게 한다 */
        var wrongNumber = numeric && /[\d.]/.test(prev1);
        var negated = /(불|안|미)/.test(prev2);
        if (!wrongNumber && !negated) return true;
        from = i + 1;
      }
      return false;
    });
  }
  function prRound(x) { return Math.round(x * 2) / 2; }
  function prScoreOf(q, checked) {
    if (!q.keys.length) return 0;
    var n = checked.filter(Boolean).length;
    return prRound(q.pts * (n / q.keys.length));
  }
  function prFmtClock(sec) {
    var m = Math.floor(sec / 60), s = sec % 60;
    return m + ":" + ("0" + s).slice(-2);
  }

  function renderPrSetup() {
    if (!PR.length) return;
    $("#pr-setup").hidden = false;
    $("#pr-play").hidden = true;
    $("#pr-result").hidden = true;
    clearInterval(prTimerId);

    var list = $("#pr-area-list");
    list.innerHTML = "";
    Object.keys(PR_AREAS).forEach(function (k) {
      var items = PR.filter(function (p) { return p.a === parseInt(k, 10); });
      if (!items.length) return;
      var pts = items.reduce(function (s, p) { return s + p.pts; }, 0);
      var b = document.createElement("button");
      b.type = "button";
      b.className = "pr-area";
      b.innerHTML = "<b>" + k + ". " + PR_AREAS[k] + "</b><small>" + items.length + "문항 · " + pts + "점</small><span class=\"pr-area-go\">연습</span>";
      b.addEventListener("click", function () {
        prStart(items.map(function (p) { return p.id; }), null, k + ". " + PR_AREAS[k]);
      });
      list.appendChild(b);
    });

    var box = $("#pr-record-box");
    var rl = $("#pr-record-list");
    var recs = (state.pr.records || []).slice(0, 5);
    var html = "";
    if (prSession) {
      var doneN = Object.keys(prSession.results || {}).length;
      html += '<div class="pr-brief-row" style="border-bottom:0;padding-bottom:2px"><span>풀던 문제 ' + doneN + ' / ' + prSession.ids.length + '문항 채점됨</span></div>' +
        '<button class="btn primary wide" id="pr-resume" style="margin-top:6px">이어서 풀기</button>';
    }
    if (recs.length) {
      html += '<div class="exam-log" style="margin-top:10px">';
      recs.forEach(function (r) {
        html += '<div class="log-row"><div><div class="date">' + fmtDate(r.at) + '</div><div>' + r.label + '</div></div>' +
          '<div style="text-align:right"><div class="log-score">' + r.earned + ' / ' + r.total + '점</div>' +
          '<span class="log-badge ' + (r.pass ? "pass" : "fail") + '">' + (r.pass ? "합격권" : "미달") + '</span></div></div>';
      });
      html += '</div>';
    }
    if (!html) {
      box.hidden = true;
    } else {
      box.hidden = false;
      rl.innerHTML = html;
      var rb = $("#pr-resume");
      if (rb) rb.addEventListener("click", function () { prOpenPlay(); });
    }
  }

  function prStart(ids, limitMin, label) {
    if (!ids || !ids.length) return;
    var answers = {};
    ids.forEach(function (id) {
      if (state.pr.drafts[id]) answers[id] = state.pr.drafts[id];
    });
    prSession = {
      ids: ids,
      idx: 0,
      answers: answers,
      results: {},
      startedAt: Date.now(),
      limit: limitMin ? limitMin * 60 : null,
      label: label || (ids.length + "문항 연습")
    };
    prOpenPlay();
  }

  function prOpenPlay() {
    if (!prSession) return;
    $("#pr-setup").hidden = true;
    $("#pr-result").hidden = true;
    $("#pr-play").hidden = false;
    window.scrollTo(0, 0);
    prDraw();
    clearInterval(prTimerId);
    prTick();
    prTimerId = setInterval(prTick, 1000);
  }

  function prTick() {
    if (!prSession) return;
    var elapsed = Math.floor((Date.now() - prSession.startedAt) / 1000);
    var el = $("#pr-timer");
    if (prSession.limit) {
      var left = prSession.limit - elapsed;
      if (left < 0) left = 0;
      el.textContent = "남은 " + prFmtClock(left);
      el.classList.toggle("warn", left <= 600);
    } else {
      el.textContent = prFmtClock(elapsed);
      el.classList.remove("warn");
    }
  }

  function prDraw() {
    var q = PR_BYID[prSession.ids[prSession.idx]];
    if (!q) return;
    $("#pr-count").textContent = (prSession.idx + 1) + " / " + prSession.ids.length;
    $("#pr-area").textContent = q.a + ". " + (PR_AREAS[q.a] || "");
    $("#pr-type").textContent = q.type;
    $("#pr-pts").textContent = q.pts + "점";
    $("#pr-sub").textContent = q.sub || "";
    $("#pr-q").textContent = q.q;
    var ta = $("#pr-answer");
    ta.value = prSession.answers[q.id] || "";
    $("#pr-len").textContent = ta.value.length + "자";
    $("#pr-prev").disabled = prSession.idx === 0;
    $("#pr-next").textContent = prSession.idx === prSession.ids.length - 1 ? "마지막 문제" : "다음 →";
    $("#pr-next").disabled = prSession.idx === prSession.ids.length - 1;
    $("#pr-grade").textContent = prSession.results[q.id] ? "다시 채점" : "채점하기";
    prDrawFeedback(q);
    window.scrollTo(0, 0);
  }

  function prDrawFeedback(q) {
    var box = $("#pr-feedback");
    var res = prSession.results[q.id];
    if (!res) { box.hidden = true; box.innerHTML = ""; return; }
    var checked = res.checked;
    var score = prScoreOf(q, checked);
    var allOk = score >= q.pts;
    var html = '<div class="pr-fb ' + (allOk ? "good" : "bad") + '" data-q="' + q.id + '">' +
      '<div class="pr-score">예상 <strong data-score>' + score + '</strong><span>/ ' + q.pts + '점</span>' +
      '<span class="pr-score-note" data-note>' + (allOk ? "핵심 키워드를 모두 담았습니다." : "넣지 못한 키워드를 확인하세요.") + '</span></div>' +
      '<div class="kw-head">핵심 키워드 — 내 답안에 쓴 것만 체크 (직접 고칠 수 있습니다)</div><ul class="kw-list">';
    q.keys.forEach(function (k, i) {
      var on = !!checked[i];
      html += '<li class="kw-item ' + (on ? "on" : "") + '"><input type="checkbox" data-i="' + i + '"' + (on ? " checked" : "") + '>' +
        '<label>' + k.l + (k.h === "__manual__" ? '<span class="kw-auto">(직접 판단)</span>' : '') + '</label></li>';
    });
    html += '</ul>' +
      '<div class="pr-model"><h3>모범답안</h3><p>' + q.model + '</p></div>' +
      (q.tip ? '<div class="pr-tip"><h3>감점 포인트</h3><p>' + q.tip + '</p></div>' : '') +
      '<p class="pr-ref">근거: ' + q.ref + '</p></div>';
    box.hidden = false;
    box.innerHTML = html;

    $$("input[type=checkbox]", box).forEach(function (cb) {
      cb.addEventListener("change", function () {
        var i = parseInt(cb.getAttribute("data-i"), 10);
        var r = prSession.results[q.id];
        if (!r) return;
        r.checked[i] = cb.checked;
        cb.closest(".kw-item").classList.toggle("on", cb.checked);
        var s = prScoreOf(q, r.checked);
        r.score = s;
        $("[data-score]", box).textContent = s;
        var ok = s >= q.pts;
        $("[data-note]", box).textContent = ok ? "핵심 키워드를 모두 담았습니다." : "넣지 못한 키워드를 확인하세요.";
        box.querySelector(".pr-fb").classList.toggle("good", ok);
        box.querySelector(".pr-fb").classList.toggle("bad", !ok);
        state.pr.drafts[q.id] = prSession.answers[q.id] || state.pr.drafts[q.id] || "";
        save();
      });
    });
  }

  function prGrade() {
    var q = PR_BYID[prSession.ids[prSession.idx]];
    var ta = $("#pr-answer");
    var text = ta.value;
    prSession.answers[q.id] = text;
    state.pr.drafts[q.id] = text;
    save();
    var checked = q.keys.map(function (k) { return prHit(text, k); });
    prSession.results[q.id] = { checked: checked, score: prScoreOf(q, checked), at: Date.now() };
    prDrawFeedback(q);
    $("#pr-grade").textContent = "다시 채점";
    var fb = $("#pr-feedback");
    if (fb && fb.scrollIntoView) fb.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function prMove(delta) {
    if (!prSession) return;
    var n = prSession.idx + delta;
    if (n < 0 || n >= prSession.ids.length) return;
    var q = PR_BYID[prSession.ids[prSession.idx]];
    prSession.answers[q.id] = $("#pr-answer").value;
    state.pr.drafts[q.id] = prSession.answers[q.id];
    save();
    prSession.idx = n;
    prDraw();
  }

  function prFinish() {
    if (!prSession) return;
    var q = PR_BYID[prSession.ids[prSession.idx]];
    prSession.answers[q.id] = $("#pr-answer").value;
    state.pr.drafts[q.id] = prSession.answers[q.id];
    var graded = Object.keys(prSession.results).length;
    var total = prSession.ids.reduce(function (s, id) { return s + PR_BYID[id].pts; }, 0);
    if (graded < prSession.ids.length) {
      if (!window.confirm("아직 " + (prSession.ids.length - graded) + "문항을 채점하지 않았습니다. 채점하지 않은 문항은 0점으로 계산합니다. 결과를 볼까요?")) return;
    }
    var earned = 0, byArea = {}, areaPts = {};
    prSession.ids.forEach(function (id) {
      var p = PR_BYID[id];
      byArea[p.a] = byArea[p.a] || 0;
      areaPts[p.a] = areaPts[p.a] || 0;
      areaPts[p.a] += p.pts;
      var r = prSession.results[id];
      if (r) { earned += r.score; byArea[p.a] += r.score; }
    });
    earned = Math.round(earned * 10) / 10;
    var pctScore = total ? Math.round((earned / total) * 100) : 0;
    var rec = {
      at: Date.now(), label: prSession.label, ids: prSession.ids.slice(),
      total: total, earned: earned, pct: pctScore, pass: pctScore >= 60,
      byArea: byArea, areaPts: areaPts, results: JSON.parse(JSON.stringify(prSession.results))
    };
    state.pr.records.unshift(rec);
    if (state.pr.records.length > 20) state.pr.records.length = 20;
    save();
    clearInterval(prTimerId);
    prRenderResult(rec);
    prSession = null;
  }

  function prRenderResult(rec) {
    $("#pr-play").hidden = true;
    $("#pr-setup").hidden = true;
    var box = $("#pr-result");
    box.hidden = false;
    var areas = Object.keys(rec.areaPts).sort();
    var bars = areas.map(function (a) {
      var p = rec.areaPts[a] ? Math.round((rec.byArea[a] / rec.areaPts[a]) * 100) : 0;
      return '<div class="pr-res-area"><div><div class="tiny muted">' + a + '. ' + (PR_AREAS[a] || "") + ' (' + rec.byArea[a] + ' / ' + rec.areaPts[a] + '점)</div>' +
        '<div class="bar-track"><i style="width:' + p + '%"></i></div></div><strong class="tiny">' + p + '%</strong></div>';
    }).join("");

    var items = rec.ids.map(function (id, i) {
      var q = PR_BYID[id];
      var r = rec.results[id];
      var s = r ? r.score : 0;
      return '<button class="pr-res-item ' + (s < q.pts ? "low" : "") + '" data-id="' + id + '"><span class="t">' + (i + 1) + '. ' + q.type + ' · ' + q.sub + '</span><b>' + s + ' / ' + q.pts + '</b></button>';
    }).join("");

    box.innerHTML = '<div class="card pr-res-head">' +
      '<p class="result-kicker">실기(필답형) 자기채점 결과</p>' +
      '<p class="result-score"><strong>' + rec.earned + '</strong><span>/ ' + rec.total + '점</span></p>' +
      '<p class="result-msg ' + (rec.pass ? "pass" : "fail") + '">' +
      (rec.pass ? "실제 합격 기준(60점)을 넘었습니다." : "실제 합격 기준(60점)에 미달했습니다.") + '</p>' +
      '<p class="muted tiny">' + rec.label + ' · 채점 ' + Object.keys(rec.results).length + ' / ' + rec.ids.length + '문항</p>' +
      '<div class="pr-res-areas">' + bars + '</div>' +
      '<div class="res-actions"><button class="btn primary" id="pr-again">같은 문제 다시 풀기</button><button class="btn ghost" id="pr-weak">부족한 문항만 다시</button></div>' +
      '<button class="btn ghost wide" id="pr-home">홈으로</button></div>' +
      '<div class="card section-card"><h2>문항별 점수 <span class="tiny muted">(누르면 그 문제로 이동)</span></h2><div class="pr-res-list">' + items + '</div></div>';

    $("#pr-again").addEventListener("click", function () { prStart(rec.ids.slice(), null, rec.label); });
    $("#pr-weak").addEventListener("click", function () {
      var weak = rec.ids.filter(function (id) { var r = rec.results[id]; return !r || r.score < PR_BYID[id].pts; });
      if (!weak.length) { toast("부족한 문항이 없습니다. 훌륭합니다!"); return; }
      prStart(weak, null, "부족한 문항 " + weak.length + "개");
    });
    $("#pr-home").addEventListener("click", function () { show("home"); });
    $$("[data-id]", box).forEach(function (b) {
      b.addEventListener("click", function () { prStart([b.getAttribute("data-id")], null, "문항 다시 보기"); });
    });
    window.scrollTo(0, 0);
  }

  function prBind() {
    if (!$("#pr-start-full")) return;
    $("#pr-start-full").addEventListener("click", function () {
      prStart(PR.map(function (p) { return p.id; }), 150, "실전 24문항");
    });
    $("#pr-start-random").addEventListener("click", function () {
      var ids = shuffle(PR).slice(0, 10).map(function (p) { return p.id; });
      var pts = ids.reduce(function (s, id) { return s + PR_BYID[id].pts; }, 0);
      prStart(ids, 60, "랜덤 10문항(" + pts + "점)");
    });
    $("#pr-answer").addEventListener("input", function () {
      if (!prSession) return;
      var q = PR_BYID[prSession.ids[prSession.idx]];
      prSession.answers[q.id] = this.value;
      $("#pr-len").textContent = this.value.length + "자";
      clearTimeout(prSaveTimer);
      prSaveTimer = setTimeout(function () { state.pr.drafts[q.id] = prSession.answers[q.id]; save(); }, 500);
    });
    $("#pr-grade").addEventListener("click", prGrade);
    $("#pr-next").addEventListener("click", function () { prMove(1); });
    $("#pr-prev").addEventListener("click", function () { prMove(-1); });
    $("#pr-finish").addEventListener("click", prFinish);
    $("#pr-quit").addEventListener("click", function () {
      if (!window.confirm("그만두고 처음 화면으로 돌아갈까요? 쓴 답안은 저장됩니다.")) return;
      clearInterval(prTimerId);
      renderPrSetup();
    });
  }

  /* ── 시작 ── */
  applyFont();
  bind();
  prBind();
  thBind();
  show("home");

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("sw.js").catch(function () {});
    });
  }
})();
