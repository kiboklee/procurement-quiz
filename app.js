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
        return s;
      }
    } catch (e) { /* 저장소를 쓸 수 없으면 기본값 */ }
    return { font: 1, cards: {}, ox: {}, wrong: {}, exams: [] };
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
  }

  var ALL = (window.QUESTIONS || []).slice();
  var CARDS = window.CARDS || [];
  var OX = window.OX || [];
  var SUBJECTS = { 1: "공공조달과 법제도 이해", 2: "공공조달계획 수립 및 분석", 3: "공공계약관리" };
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
    ["home", "cards", "ox", "exam", "wrong", "record"].forEach(function (n) {
      var el = document.getElementById("screen-" + n);
      if (el) el.hidden = (n !== name);
    });
    $$(".tabbar button").forEach(function (b) {
      b.classList.toggle("active", b.getAttribute("data-tab") === name);
    });
    window.scrollTo(0, 0);
    if (name === "home") renderHome();
    if (name === "cards") renderCards();
    if (name === "ox") renderOXStart();
    if (name === "exam") renderExamSetup();
    if (name === "wrong") renderWrong();
    if (name === "record") renderRecord();
  }

  /* ── 홈 ── */
  function renderHome() {
    var answered = Object.keys(state.ox).length;
    var correctOx = Object.keys(state.ox).filter(function (k) { return state.ox[k]; }).length;
    var examTotal = 0, examCorrect = 0;
    state.exams.forEach(function (e) { examTotal += e.total; examCorrect += e.correct; });
    var rate = pct(correctOx + examCorrect, answered + examTotal);

    $("#home-stats").innerHTML =
      '<div class="hero-stat"><strong>' + ALL.length + '</strong><span>4지선다 문항</span></div>' +
      '<div class="hero-stat"><strong>' + CARDS.length + '</strong><span>암기카드</span></div>' +
      '<div class="hero-stat"><strong>' + (answered + examTotal ? rate + "%" : "—") + '</strong><span>내 정답률</span></div>';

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
      state = { font: state.font, cards: {}, ox: {}, wrong: {}, exams: [] };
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

  /* ── 시작 ── */
  applyFont();
  bind();
  show("home");

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("sw.js").catch(function () {});
    });
  }
})();
