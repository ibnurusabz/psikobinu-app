/* ==========================================================================
   PsikoNusa — Application Controller, Test Engine & HR Admin Portal
   ========================================================================== */

(function () {
  "use strict";

  const STORAGE_KEY = "psikonusa_state_v1";
  const SESSION_KEY = "psikonusa_candidate_session_v1";
  const { DISC_PROFILES, getRecommendation, createInitialState } = window.PsikoNusa.data;
  const { renderBarChart, renderDonutChart, renderRadarChart, renderLineChart, ICONS } = window.PsikoNusa.charts;

  // --------------------------------------------------------------------------
  // State & Persistence
  // --------------------------------------------------------------------------

  let state = loadState();
  let ui = {
    view: "landing", // landing | candidate | admin
    adminTab: "dashboard", // dashboard | candidates | qbank | settings
    qbankTab: "logic", // logic | disc | sjt
    sidebarOpen: false,
    filters: {
      search: "",
      status: "all",
      recommendation: "all"
    },
    candidateTokenInput: "",
    activeCandidateId: null,
    session: loadSession(), // ongoing candidate test session
    timerInterval: null,
    kraepelinInterval: null,
    kraepelinPair: [3, 4],
    lastBlurLogAt: 0
  };

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.version === 1 && Array.isArray(parsed.candidates)) {
          return parsed;
        }
      }
    } catch (e) {
      // Fallback to seed data
    }
    const initial = createInitialState();
    saveState(initial);
    return initial;
  }

  function saveState(nextState) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState || state));
    } catch (e) {
      // Ignore storage quota errors
    }
  }

  function loadSession() {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function saveSession() {
    try {
      if (ui.session) {
        localStorage.setItem(SESSION_KEY, JSON.stringify(ui.session));
      } else {
        localStorage.removeItem(SESSION_KEY);
      }
    } catch (e) {
      // Ignore
    }
  }

  // --------------------------------------------------------------------------
  // Utilities
  // --------------------------------------------------------------------------

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function initials(name) {
    const parts = String(name || "?").trim().split(/\s+/);
    return ((parts[0] || "")[0] || "").toUpperCase() + ((parts[1] || "")[0] || (parts[0] || "")[1] || "").toUpperCase();
  }

  function formatDate(iso) {
    if (!iso) return "-";
    const d = new Date(iso);
    if (isNaN(d.getTime())) return "-";
    return d.toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });
  }

  function formatClockTime() {
    return new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
  }

  function formatMMSS(totalSec) {
    const sec = Math.max(0, Math.floor(totalSec));
    const m = String(Math.floor(sec / 60)).padStart(2, "0");
    const s = String(sec % 60).padStart(2, "0");
    return `${m}:${s}`;
  }

  function generateToken() {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let code = "";
    for (let i = 0; i < 5; i++) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
    return "PSY-" + code;
  }

  function copyText(text, successMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        () => showToast(successMsg || "Berhasil disalin ke clipboard.", "success"),
        () => fallbackCopy(text, successMsg)
      );
    } else {
      fallbackCopy(text, successMsg);
    }
  }

  function fallbackCopy(text, successMsg) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
      showToast(successMsg || "Berhasil disalin ke clipboard.", "success");
    } catch (e) {
      showToast("Gagal menyalin otomatis. Salin manual: " + text, "warning");
    }
    document.body.removeChild(ta);
  }

  function showToast(message, type) {
    const root = document.getElementById("toast-root");
    if (!root) return;
    const el = document.createElement("div");
    el.className = `toast ${type || "info"}`;
    el.textContent = message;
    root.appendChild(el);
    setTimeout(() => {
      el.style.opacity = "0";
      el.style.transition = "opacity 220ms ease";
      setTimeout(() => el.remove(), 240);
    }, 3400);
  }

  function statusMeta(status) {
    switch (status) {
      case "completed":
        return { label: "Selesai", badge: "badge-success" };
      case "in_progress":
        return { label: "Sedang Tes", badge: "badge-primary" };
      default:
        return { label: "Belum Mulai", badge: "badge-neutral" };
    }
  }

  function decisionBadge(decision) {
    if (decision === "Lolos Tahap Berikutnya") return "badge-success";
    if (decision === "Dipertimbangkan") return "badge-warning";
    if (decision === "Perlu Review") return "badge-purple";
    if (decision === "Ditolak") return "badge-danger";
    return "badge-neutral";
  }

  function getActiveQuestions() {
    return {
      logic: state.logicQuestions.filter((q) => q.active),
      disc: state.discGroups.filter((g) => g.active),
      sjt: state.sjtQuestions.filter((q) => q.active)
    };
  }

  function getCandidateById(id) {
    return state.candidates.find((c) => c.id === id) || null;
  }

  // --------------------------------------------------------------------------
  // Modals
  // --------------------------------------------------------------------------

  function openModal(html, sizeClass) {
    const root = document.getElementById("modal-root");
    root.innerHTML = `
      <div class="modal-backdrop" id="modal-backdrop" role="dialog" aria-modal="true">
        <div class="modal ${sizeClass || ""}" onclick="event.stopPropagation()">
          ${html}
        </div>
      </div>`;
    const backdrop = document.getElementById("modal-backdrop");
    backdrop.addEventListener("click", closeModal);
  }

  function closeModal() {
    const root = document.getElementById("modal-root");
    if (root) root.innerHTML = "";
  }

  // --------------------------------------------------------------------------
  // Timers & Proctoring (Anti-Cheat)
  // --------------------------------------------------------------------------

  function stopTimers() {
    if (ui.timerInterval) {
      clearInterval(ui.timerInterval);
      ui.timerInterval = null;
    }
    if (ui.kraepelinInterval) {
      clearInterval(ui.kraepelinInterval);
      ui.kraepelinInterval = null;
    }
  }

  function isCandidateActivelyTesting() {
    return (
      ui.view === "candidate" &&
      ui.session &&
      ["logic", "kraepelin", "disc", "sjt"].includes(ui.session.stage)
    );
  }

  function recordProctorEvent(type, text, counterKey) {
    if (!ui.session) return;
    const cand = getCandidateById(ui.session.candidateId);
    if (!cand) return;
    if (!cand.proctoring) cand.proctoring = { tabSwitches: 0, windowBlurs: 0, events: [] };
    if (counterKey === "tabSwitches") cand.proctoring.tabSwitches += 1;
    if (counterKey === "windowBlurs") cand.proctoring.windowBlurs += 1;
    cand.proctoring.events.push({ time: formatClockTime(), type, text });
    saveState();
  }

  function bindGlobalListeners() {
    document.addEventListener("visibilitychange", () => {
      if (document.hidden && isCandidateActivelyTesting()) {
        const cand = getCandidateById(ui.session.candidateId);
        const nextCount = ((cand && cand.proctoring && cand.proctoring.tabSwitches) || 0) + 1;
        const limit = state.settings.maxTabSwitches;
        const over = nextCount >= limit;
        recordProctorEvent(
          over ? "danger" : "warning",
          `Perpindahan tab terdeteksi (${nextCount}x)${over ? " — Melewati batas toleransi HR" : ""}`,
          "tabSwitches"
        );
        if (over) {
          showToast(`Peringatan integritas (${nextCount}/${limit}): Perpindahan tab dicatat untuk review HR.`, "danger");
        } else {
          showToast(`Aktivitas keluar tab terdeteksi (${nextCount}/${limit}). Tetap fokus di jendela tes.`, "warning");
        }
        renderCandidateTopbarOnly();
      }
    });

    window.addEventListener("blur", () => {
      if (!isCandidateActivelyTesting()) return;
      const now = Date.now();
      if (now - ui.lastBlurLogAt < 4000) return;
      ui.lastBlurLogAt = now;
      recordProctorEvent("warning", "Jendela tes sempat kehilangan fokus", "windowBlurs");
    });

    document.addEventListener("copy", (e) => {
      if (isCandidateActivelyTesting()) {
        e.preventDefault();
        recordProctorEvent("warning", "Percobaan menyalin teks soal dicegah sistem", null);
        showToast("Menyalin soal tidak diizinkan selama sesi psikotes berlangsung.", "warning");
      }
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        closeModal();
        return;
      }
      if (
        ui.view === "candidate" &&
        ui.session &&
        ui.session.stage === "kraepelin" &&
        ui.session.kraepelin.started &&
        /^[0-9]$/.test(e.key)
      ) {
        e.preventDefault();
        submitKraepelinDigit(Number(e.key));
      }
    });
  }

  function startModuleTimer() {
    stopTimers();
    if (!isCandidateActivelyTesting()) return;
    if (ui.session.stage === "kraepelin" && !ui.session.kraepelin.started) return;

    ui.timerInterval = setInterval(() => {
      if (!ui.session || !isCandidateActivelyTesting()) {
        stopTimers();
        return;
      }
      ui.session.remainingSec = Math.max(0, ui.session.remainingSec - 1);
      if (ui.session.stage === "kraepelin") {
        ui.session.kraepelin.elapsedSec += 1;
      }
      saveSession();
      updateTimerDisplay();

      if (ui.session.remainingSec <= 0) {
        stopTimers();
        showToast("Waktu modul selesai! Menyimpan jawaban dan melanjutkan...", "info");
        advanceCandidateStage();
      }
    }, 1000);
  }

  function updateTimerDisplay() {
    const el = document.getElementById("candidate-timer-pill");
    if (!el || !ui.session) return;
    const rem = ui.session.remainingSec;
    el.className = "timer-pill" + (rem <= 30 ? " danger" : rem <= 90 ? " warning" : "");
    el.innerHTML = `${ICONS.clock} <span>${formatMMSS(rem)}</span>`;
    const kEl = document.getElementById("k-elapsed");
    if (kEl) kEl.textContent = formatMMSS(rem);
  }

  function renderCandidateTopbarOnly() {
    const badge = document.getElementById("candidate-proctor-chip");
    if (!badge || !ui.session) return;
    const cand = getCandidateById(ui.session.candidateId);
    const tabs = (cand && cand.proctoring && cand.proctoring.tabSwitches) || 0;
    if (tabs > 0) {
      badge.className = tabs >= state.settings.maxTabSwitches ? "badge badge-danger" : "badge badge-warning";
      badge.innerHTML = `${ICONS.alert} Pindah Tab: ${tabs}x`;
    }
  }

  // --------------------------------------------------------------------------
  // Scoring Engine
  // --------------------------------------------------------------------------

  function computeResults(session) {
    const active = getActiveQuestions();
    const w = state.settings.weights;
    const weightTotal = Math.max(1, Number(w.logic) + Number(w.kraepelin) + Number(w.sjt));

    // 1. Logic
    let logicCorrect = 0;
    active.logic.forEach((q) => {
      if (session.logicAnswers[q.id] === q.correctIndex) logicCorrect += 1;
    });
    const logicTotal = Math.max(1, active.logic.length);
    const logicScore = Math.round((logicCorrect / logicTotal) * 100);

    // 2. Kraepelin
    const k = session.kraepelin;
    const kAttempted = k.attempted;
    const kCorrect = k.correct;
    const kAccuracy = kAttempted > 0 ? Math.round((kCorrect / kAttempted) * 100) : 0;
    const speedNorm = Math.min(100, Math.round((kCorrect / 32) * 100));
    const kraepelinScore = kAttempted === 0 ? 0 : Math.min(100, Math.round(speedNorm * 0.55 + kAccuracy * 0.45));
    const curve = k.buckets.length === 4 ? k.buckets : [0, 0, 0, 0];

    // 3. DISC (Most +2, Least -1)
    const rawCounts = { D: 0, I: 0, S: 0, C: 0 };
    const mostCounts = { D: 0, I: 0, S: 0, C: 0 };
    active.disc.forEach((g) => {
      const ans = session.discAnswers[g.id];
      if (!ans) return;
      if (ans.most !== undefined && g.statements[ans.most]) {
        const t = g.statements[ans.most].trait;
        rawCounts[t] += 2;
        mostCounts[t] += 1;
      }
      if (ans.least !== undefined && g.statements[ans.least]) {
        const t = g.statements[ans.least].trait;
        rawCounts[t] -= 1;
      }
    });
    const nDisc = Math.max(1, active.disc.length);
    const discScores = {};
    ["D", "I", "S", "C"].forEach((t) => {
      // normalize from [-nDisc, +2*nDisc] to [10, 96]
      const ratio = (rawCounts[t] + nDisc) / (3 * nDisc);
      discScores[t] = Math.round(Math.max(10, Math.min(96, 10 + ratio * 86)));
    });
    const sortedTraits = ["D", "I", "S", "C"].sort((a, b) => discScores[b] - discScores[a]);

    // 4. SJT
    let sjtRaw = 0;
    const sjtMax = Math.max(1, active.sjt.length * 4);
    active.sjt.forEach((q) => {
      const idx = session.sjtAnswers[q.id];
      if (idx !== undefined && q.options[idx]) {
        sjtRaw += Number(q.options[idx].score) || 0;
      }
    });
    const sjtScore = Math.round((sjtRaw / sjtMax) * 100);

    const compositeScore = Math.round(
      (logicScore * Number(w.logic) + kraepelinScore * Number(w.kraepelin) + sjtScore * Number(w.sjt)) / weightTotal
    );

    const durationMin = Math.max(1, Math.round((Date.now() - session.startedTimestamp) / 60000));

    return {
      logicScore,
      logicCorrect,
      logicTotal: active.logic.length,
      kraepelinScore,
      kraepelinAttempted: kAttempted,
      kraepelinCorrect: kCorrect,
      kraepelinAccuracy: kAccuracy,
      kraepelinCurve: curve,
      discCounts: mostCounts,
      discScores,
      discPrimary: sortedTraits[0],
      discSecondary: sortedTraits[1],
      sjtScore,
      sjtRaw,
      sjtMax: active.sjt.length * 4,
      compositeScore,
      durationMin
    };
  }

  // --------------------------------------------------------------------------
  // Rendering Entry
  // --------------------------------------------------------------------------

  function scrollToTop() {
    try {
      window.scrollTo({ top: 0, behavior: "instant" });
    } catch (e) {
      window.scrollTo(0, 0);
    }
  }

  function render() {
    const app = document.getElementById("app");
    if (!app) return;

    if (ui.view === "landing") {
      stopTimers();
      app.innerHTML = renderLandingView();
    } else if (ui.view === "candidate") {
      app.innerHTML = renderCandidateView();
      updateTimerDisplay();
    } else if (ui.view === "admin") {
      stopTimers();
      app.innerHTML = renderAdminView();
    }
  }

  // --------------------------------------------------------------------------
  // VIEW: Landing (Role Selector)
  // --------------------------------------------------------------------------

  function renderLandingView() {
    const demoInvited = state.candidates.filter((c) => c.status !== "completed").slice(0, 3);
    const activeQ = getActiveQuestions();
    const totalMin =
      Number(state.settings.durations.logicMin) +
      Math.ceil(Number(state.settings.durations.kraepelinSec) / 60) +
      Number(state.settings.durations.discMin) +
      Number(state.settings.durations.sjtMin);

    return `
      <div class="landing-wrapper">
        <header class="landing-nav">
          <div class="brand">
            <span class="brand-mark">${ICONS.brain}</span>
            <span>
              PsikoNusa
              <span class="brand-sub">${esc(state.settings.companyName)}</span>
            </span>
          </div>
          <button class="btn btn-secondary btn-sm" onclick="PsikoNusa.app.enterAdmin()">
            ${ICONS.shield} Portal HR
          </button>
        </header>

        <main class="landing-main">
          <section class="hero-header">
            <div class="hero-eyebrow">${ICONS.award} Platform Asesmen Psikotes Terpadu</div>
            <h1 class="hero-title">
              Seleksi kandidat lebih objektif dengan <span>psikotes digital & psikogram HR</span>.
            </h1>
            <p class="hero-desc">
              Satu aplikasi lengkap untuk pengalaman pengerjaan tes kandidat yang fokus dan anti-distraksi,
              terhubung langsung dengan dashboard evaluasi, skoring otomatis, dan log integritas untuk tim HR.
            </p>
          </section>

          <section class="portal-grid">
            <article class="portal-card">
              <div class="portal-icon portal-icon-candidate">${ICONS.user}</div>
              <div>
                <h2>Portal Kandidat</h2>
                <p>Masukkan kode undangan dari tim HR untuk memulai rangkaian tes psikotes online dengan timer otomatis.</p>
              </div>
              <ul class="feature-list">
                <li>${ICONS.check} ${activeQ.logic.length} soal Logika & Penalaran dengan navigator soal</li>
                <li>${ICONS.check} Tes Ketelitian & Kecepatan (Kraepelin Mini)</li>
                <li>${ICONS.check} Tes Kepribadian DISC (Most & Least) & SJT Integritas</li>
                <li>${ICONS.check} Auto-save progres & pengawasan fokus anti-cheat</li>
              </ul>
              <form class="token-box" onsubmit="PsikoNusa.app.startCandidateByToken(event)">
                <label class="form-label" for="token-input">Kode Undangan Kandidat</label>
                <div class="token-row">
                  <input id="token-input" class="input mono" type="text" placeholder="Contoh: PSY-DEMO1"
                    value="${esc(ui.candidateTokenInput)}" oninput="PsikoNusa.app.setTokenInput(this.value)" required />
                  <button type="submit" class="btn btn-primary">Mulai ${ICONS.arrowRight}</button>
                </div>
                ${
                  demoInvited.length > 0
                    ? `<div class="demo-chips">
                        <span style="font-size:11.5px;color:var(--text-muted)">Token demo siap pakai:</span>
                        ${demoInvited
                          .map(
                            (c) => `<button type="button" class="demo-chip" onclick="PsikoNusa.app.quickFillToken('${esc(c.token)}')">${esc(c.token)} (${esc(c.name.split(" ")[0])})</button>`
                          )
                          .join("")}
                      </div>`
                    : `<span class="form-hint">Semua token demo sudah selesai. Tambah kandidat baru di Portal HR.</span>`
                }
              </form>
            </article>

            <article class="portal-card">
              <div class="portal-icon portal-icon-hr">${ICONS.building}</div>
              <div>
                <h2>Portal Admin HR</h2>
                <p>Kelola kandidat, pantau hasil asesmen real-time, tinjau psikogram DISC & log anti-cheat, hingga cetak laporan PDF.</p>
              </div>
              <ul class="feature-list">
                <li>${ICONS.check} Dashboard analitik KPI, grafik skor & distribusi DISC</li>
                <li>${ICONS.check} Manajemen kandidat, generate token & export CSV</li>
                <li>${ICONS.check} Psikogram lengkap dengan Radar Chart & cetak PDF</li>
                <li>${ICONS.check} Editor Bank Soal, bobot penilaian & passing grade</li>
              </ul>
              <div style="margin-top:auto;display:flex;flex-direction:column;gap:10px;">
                <button class="btn btn-primary btn-lg" style="width:100%;" onclick="PsikoNusa.app.enterAdmin()">
                  Masuk Portal Admin HR ${ICONS.arrowRight}
                </button>
                <div style="font-size:12px;color:var(--text-muted);text-align:center;">
                  Mode Demo • Akun: <strong>${esc(state.settings.hrName)}</strong> (${esc(state.settings.hrRole)})
                </div>
              </div>
            </article>
          </section>

          <section class="modules-strip" aria-label="Ringkasan modul tes">
            <div class="module-mini">
              <strong>1. Logika & Penalaran</strong>
              <span>${activeQ.logic.length} soal • ±${state.settings.durations.logicMin} menit</span>
            </div>
            <div class="module-mini">
              <strong>2. Ketelitian Kraepelin</strong>
              <span>Penjumlahan cepat • ${state.settings.durations.kraepelinSec} detik</span>
            </div>
            <div class="module-mini">
              <strong>3. Kepribadian DISC</strong>
              <span>${activeQ.disc.length} grup Most/Least • ±${state.settings.durations.discMin} menit</span>
            </div>
            <div class="module-mini">
              <strong>4. Integritas & SJT</strong>
              <span>${activeQ.sjt.length} skenario kerja • Total ±${totalMin} menit</span>
            </div>
          </section>
        </main>

        <footer class="landing-footer">
          PsikoNusa Demo Platform • Seluruh data tersimpan secara lokal di browser Anda (localStorage) — siap dikembangkan ke backend API/database.
        </footer>
      </div>`;
  }

  // --------------------------------------------------------------------------
  // VIEW: Candidate Portal
  // --------------------------------------------------------------------------

  function renderCandidateView() {
    const sess = ui.session;
    const cand = sess ? getCandidateById(sess.candidateId) : null;
    if (!sess || !cand) {
      ui.view = "landing";
      return renderLandingView();
    }

    const tabs = (cand.proctoring && cand.proctoring.tabSwitches) || 0;
    const showTimer = ["logic", "kraepelin", "disc", "sjt"].includes(sess.stage);
    const isWide = sess.stage === "logic" || sess.stage === "sjt";

    let bodyHtml = "";
    if (sess.stage === "lobby") bodyHtml = renderCandidateLobby(cand);
    else if (sess.stage === "logic") bodyHtml = renderLogicModule(sess);
    else if (sess.stage === "kraepelin") bodyHtml = renderKraepelinModule(sess);
    else if (sess.stage === "disc") bodyHtml = renderDiscModule(sess);
    else if (sess.stage === "sjt") bodyHtml = renderSjtModule(sess);
    else if (sess.stage === "done") bodyHtml = renderCandidateDone(cand);

    return `
      <div class="candidate-shell">
        <header class="candidate-topbar">
          <div class="brand" style="font-size:16px;">
            <span class="brand-mark" style="width:32px;height:32px;">${ICONS.brain}</span>
            <span>
              PsikoNusa
              <span class="brand-sub">${esc(cand.name)} • ${esc(cand.position)}</span>
            </span>
          </div>
          <div class="candidate-topbar-meta">
            ${
              showTimer
                ? `<span id="candidate-proctor-chip" class="badge ${tabs >= state.settings.maxTabSwitches ? "badge-danger" : tabs > 0 ? "badge-warning" : "badge-success"}">
                    ${tabs > 0 ? `${ICONS.alert} Pindah Tab: ${tabs}x` : `${ICONS.shield} Fokus Aman`}
                  </span>
                  <div id="candidate-timer-pill" class="timer-pill">${ICONS.clock} <span>${formatMMSS(sess.remainingSec)}</span></div>`
                : `<button class="btn btn-ghost btn-sm" onclick="PsikoNusa.app.exitCandidateToLanding()">${ICONS.arrowLeft} Kembali</button>`
            }
          </div>
        </header>

        <main class="candidate-container ${isWide ? "wide" : ""}">
          ${sess.stage !== "done" ? renderModuleStepper(sess.stage) : ""}
          ${bodyHtml}
        </main>
      </div>`;
  }

  function renderModuleStepper(stage) {
    const order = ["logic", "kraepelin", "disc", "sjt"];
    const meta = [
      { key: "logic", label: "Logika", sub: "Penalaran Kognitif" },
      { key: "kraepelin", label: "Kraepelin", sub: "Ketelitian & Cepat" },
      { key: "disc", label: "DISC", sub: "Profil Kepribadian" },
      { key: "sjt", label: "SJT", sub: "Integritas & Etika" }
    ];
    const currentIdx = order.indexOf(stage);
    return `
      <nav class="module-stepper" aria-label="Tahapan tes psikotes">
        ${meta
          .map((m, idx) => {
            const cls = currentIdx === idx ? "active" : currentIdx > idx ? "done" : "";
            return `
              <div class="step-item ${cls}">
                <div class="step-num">${currentIdx > idx ? ICONS.check : idx + 1}</div>
                <div class="step-info">
                  <strong>${m.label}</strong>
                  <span>${m.sub}</span>
                </div>
              </div>`;
          })
          .join("")}
      </nav>`;
  }

  function renderCandidateLobby(cand) {
    const activeQ = getActiveQuestions();
    const d = state.settings.durations;
    return `
      <div class="card">
        <div class="card-header">
          <div>
            <h1 class="card-title" style="font-size:20px;">Selamat datang, ${esc(cand.name)}!</h1>
            <p class="card-subtitle">Kode Undangan: <strong class="mono">${esc(cand.token)}</strong> • Posisi: <strong>${esc(cand.position)}</strong></p>
          </div>
          <span class="badge badge-primary">${esc(state.settings.companyName)}</span>
        </div>
        <div class="card-body">
          <p style="color:var(--text-secondary);margin-bottom:14px;">
            Anda akan mengerjakan 4 modul asesmen secara berurutan. Pastikan koneksi internet stabil dan Anda berada di tempat yang tenang tanpa gangguan.
          </p>
          <div class="table-wrap" style="border:1px solid var(--border);border-radius:var(--radius-md);margin-bottom:18px;">
            <table class="table">
              <thead>
                <tr>
                  <th>Modul Tes</th>
                  <th>Deskripsi Singkat</th>
                  <th>Jumlah</th>
                  <th>Durasi</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><strong>1. Logika & Penalaran</strong></td>
                  <td>Deret angka, silogisme, analogi verbal & numerik</td>
                  <td>${activeQ.logic.length} soal</td>
                  <td>${d.logicMin} menit</td>
                </tr>
                <tr>
                  <td><strong>2. Ketelitian Kraepelin</strong></td>
                  <td>Jumlahkan dua angka dan masukkan digit terakhir</td>
                  <td>Kecepatan bebas</td>
                  <td>${d.kraepelinSec} detik</td>
                </tr>
                <tr>
                  <td><strong>3. Kepribadian DISC</strong></td>
                  <td>Pilih 1 pernyataan Paling Sesuai & Paling Tidak Sesuai</td>
                  <td>${activeQ.disc.length} grup</td>
                  <td>${d.discMin} menit</td>
                </tr>
                <tr>
                  <td><strong>4. Integritas & SJT</strong></td>
                  <td>Respons terbaik pada skenario etika kerja nyata</td>
                  <td>${activeQ.sjt.length} kasus</td>
                  <td>${d.sjtMin} menit</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div class="rules-grid">
            <div class="rule-box">
              <span style="color:var(--primary);">${ICONS.shield}</span>
              <div><strong>Pengawasan Fokus Aktif</strong><br><span style="color:var(--text-muted);font-size:12.5px;">Sistem mencatat perpindahan tab browser dan kehilangan fokus (toleransi ${state.settings.maxTabSwitches}x).</span></div>
            </div>
            <div class="rule-box">
              <span style="color:var(--teal);">${ICONS.clock}</span>
              <div><strong>Timer & Auto-Save</strong><br><span style="color:var(--text-muted);font-size:12.5px;">Jawaban tersimpan otomatis. Jika waktu habis, sistem langsung lanjut ke modul berikutnya.</span></div>
            </div>
          </div>

          <label style="display:flex;align-items:flex-start;gap:10px;padding:12px 14px;background:var(--primary-light);border:1px solid var(--primary-border);border-radius:var(--radius-md);cursor:pointer;margin-bottom:20px;">
            <input type="checkbox" id="agree-rules" style="margin-top:3px;width:16px;height:16px;" />
            <span style="font-size:13px;color:var(--text);">
              Saya menyatakan mengerjakan seluruh rangkaian tes ini secara mandiri, jujur, tanpa bantuan pihak lain, dan menyetujui pencatatan aktivitas fokus selama ujian.
            </span>
          </label>

          <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
            <button class="btn btn-secondary" onclick="PsikoNusa.app.exitCandidateToLanding()">${ICONS.arrowLeft} Ganti Token</button>
            <button class="btn btn-primary btn-lg" onclick="PsikoNusa.app.beginTestFromLobby()">
              Mulai Psikotes Sekarang ${ICONS.arrowRight}
            </button>
          </div>
        </div>
      </div>`;
  }

  function renderLogicModule(sess) {
    const questions = getActiveQuestions().logic;
    if (questions.length === 0) {
      return `<div class="card"><div class="card-body">Tidak ada soal logika aktif. <button class="btn btn-primary" onclick="PsikoNusa.app.advanceCandidateStage()">Lanjut</button></div></div>`;
    }
    const idx = Math.min(sess.logicIndex, questions.length - 1);
    const q = questions[idx];
    const selected = sess.logicAnswers[q.id];
    const isFlagged = Boolean(sess.logicFlags[q.id]);
    const answeredCount = questions.filter((item) => sess.logicAnswers[item.id] !== undefined).length;
    const pct = Math.round((answeredCount / questions.length) * 100);
    const letters = ["A", "B", "C", "D", "E"];

    return `
      <div class="test-layout">
        <section class="question-card">
          <div class="question-meta">
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
              <span class="badge badge-primary">Soal ${idx + 1} dari ${questions.length}</span>
              <span class="badge badge-neutral">${esc(q.category)}</span>
              <span class="badge ${q.difficulty === "Sulit" ? "badge-danger" : q.difficulty === "Sedang" ? "badge-warning" : "badge-success"}">${esc(q.difficulty)}</span>
            </div>
            <button type="button" class="btn btn-sm ${isFlagged ? "btn-danger-outline" : "btn-ghost"}" onclick="PsikoNusa.app.toggleLogicFlag('${esc(q.id)}')">
              ${ICONS.flag} ${isFlagged ? "Ditandai Ragu" : "Tandai Ragu"}
            </button>
          </div>

          <div class="question-stem">${esc(q.stem)}</div>

          <div class="options-list" role="radiogroup" aria-label="Pilihan jawaban">
            ${q.options
              .map(
                (opt, oi) => `
              <button type="button" class="option-btn ${selected === oi ? "selected" : ""}"
                onclick="PsikoNusa.app.selectLogicAnswer('${esc(q.id)}', ${oi})">
                <span class="option-key">${letters[oi]}</span>
                <span>${esc(opt)}</span>
              </button>`
              )
              .join("")}
          </div>

          <div class="question-footer">
            <button type="button" class="btn btn-secondary" ${idx === 0 ? "disabled" : ""} onclick="PsikoNusa.app.gotoLogic(${idx - 1})">
              ${ICONS.arrowLeft} Sebelumnya
            </button>
            ${
              idx < questions.length - 1
                ? `<button type="button" class="btn btn-primary" onclick="PsikoNusa.app.gotoLogic(${idx + 1})">Berikutnya ${ICONS.arrowRight}</button>`
                : `<button type="button" class="btn btn-success" onclick="PsikoNusa.app.confirmFinishModule('Logika & Penalaran', ${questions.length - answeredCount})">
                    Lanjut ke Kraepelin ${ICONS.arrowRight}
                  </button>`
            }
          </div>
        </section>

        <aside class="nav-panel">
          <h3>Navigator Soal</h3>
          <div style="display:flex;justify-content:space-between;font-size:12px;color:var(--text-muted);margin-bottom:6px;">
            <span>Terjawab</span><strong>${answeredCount}/${questions.length} (${pct}%)</strong>
          </div>
          <div class="progress-bar-track" style="margin-bottom:14px;">
            <div class="progress-bar-fill" style="width:${pct}%"></div>
          </div>
          <div class="nav-grid">
            ${questions
              .map((item, i) => {
                const cls =
                  i === idx
                    ? "current"
                    : sess.logicFlags[item.id]
                    ? "flagged"
                    : sess.logicAnswers[item.id] !== undefined
                    ? "answered"
                    : "";
                return `<button type="button" class="nav-num ${cls}" onclick="PsikoNusa.app.gotoLogic(${i})" aria-label="Soal ${i + 1}">${i + 1}</button>`;
              })
              .join("")}
          </div>
          <div class="nav-legend">
            <span><i class="legend-dot" style="background:var(--primary)"></i>Aktif</span>
            <span><i class="legend-dot" style="background:var(--success-border)"></i>Terjawab</span>
            <span><i class="legend-dot" style="background:var(--warning-border)"></i>Ragu-ragu</span>
            <span><i class="legend-dot" style="background:var(--border)"></i>Kosong</span>
          </div>
          <button type="button" class="btn btn-secondary btn-sm" style="width:100%;" onclick="PsikoNusa.app.confirmFinishModule('Logika & Penalaran', ${questions.length - answeredCount})">
            Selesaikan Modul Ini
          </button>
        </aside>
      </div>`;
  }

  function renderKraepelinModule(sess) {
    const k = sess.kraepelin;
    if (!k.started) {
      return `
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Modul 2 — Tes Ketelitian & Kecepatan (Kraepelin Mini)</h2>
              <p class="card-subtitle">Mengukur kecepatan kerja, ketelitian numerik, dan stabilitas fokus di bawah tekanan waktu.</p>
            </div>
            <span class="badge badge-teal">${state.settings.durations.kraepelinSec} Detik</span>
          </div>
          <div class="card-body" style="text-align:center;padding:34px 24px;">
            <p style="max-width:540px;margin:0 auto 20px;color:var(--text-secondary);font-size:14.5px;">
              Jumlahkan <strong>2 angka</strong> yang tampil di layar, lalu tekan <strong>digit satuan (angka terakhir)</strong> dari hasil penjumlahan tersebut menggunakan keyboard angka atau tombol layar.
            </p>
            <div style="display:inline-flex;align-items:center;gap:14px;padding:16px 24px;border-radius:var(--radius-lg);background:var(--bg-subtle);border:1px solid var(--border);margin-bottom:24px;">
              <span class="mono" style="font-size:26px;font-weight:800;color:var(--primary);">7 + 8 = 1<span style="text-decoration:underline;color:var(--teal);">5</span></span>
              <span style="color:var(--text-muted);">→</span>
              <span class="badge badge-teal" style="font-size:14px;padding:6px 12px;">Tekan angka 5</span>
            </div>
            <div>
              <button type="button" class="btn btn-primary btn-lg" onclick="PsikoNusa.app.startKraepelin()">
                Mulai Tes ${state.settings.durations.kraepelinSec} Detik ${ICONS.arrowRight}
              </button>
            </div>
          </div>
        </div>`;
    }

    const [a, b] = ui.kraepelinPair;
    const acc = k.attempted > 0 ? Math.round((k.correct / k.attempted) * 100) : 100;

    return `
      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Ketelitian & Kecepatan (Kraepelin Mini)</h2>
            <p class="card-subtitle">Masukkan digit terakhir hasil penjumlahan. Bisa pakai keyboard 0–9 atau tombol di bawah.</p>
          </div>
          <button type="button" class="btn btn-ghost btn-sm" onclick="PsikoNusa.app.advanceCandidateStage()">Selesai Lebih Awal</button>
        </div>
        <div class="card-body">
          <div class="k-stats-bar">
            <div class="k-stat"><strong id="k-attempted">${k.attempted}</strong><span>Total Dijawab</span></div>
            <div class="k-stat"><strong id="k-accuracy" style="color:var(--teal);">${acc}%</strong><span>Akurasi</span></div>
            <div class="k-stat"><strong id="k-elapsed">${formatMMSS(sess.remainingSec)}</strong><span>Sisa Waktu</span></div>
          </div>

          <div class="kraepelin-stage">
            <div class="kraepelin-pair" aria-live="polite">
              <div class="k-num" id="k-num-a">${a}</div>
              <div class="k-plus">+</div>
              <div class="k-num" id="k-num-b">${b}</div>
            </div>
            <div id="k-feedback" style="height:20px;font-size:13px;font-weight:600;color:var(--text-muted);">Ketik digit satuan dari ${a} + ${b}</div>
            <div class="k-keypad" role="group" aria-label="Papan angka 0 sampai 9">
              ${[1, 2, 3, 4, 5, 6, 7, 8, 9, 0]
                .map((n) => `<button type="button" class="k-key" onclick="PsikoNusa.app.submitKraepelinDigit(${n})">${n}</button>`)
                .join("")}
            </div>
          </div>
        </div>
      </div>`;
  }

  function renderDiscModule(sess) {
    const groups = getActiveQuestions().disc;
    if (groups.length === 0) {
      return `<div class="card"><div class="card-body">Tidak ada grup DISC aktif. <button class="btn btn-primary" onclick="PsikoNusa.app.advanceCandidateStage()">Lanjut</button></div></div>`;
    }
    const idx = Math.min(sess.discIndex, groups.length - 1);
    const g = groups[idx];
    const ans = sess.discAnswers[g.id] || {};
    const completeCount = groups.filter((item) => {
      const a = sess.discAnswers[item.id];
      return a && a.most !== undefined && a.least !== undefined;
    }).length;
    const isCurrentValid = ans.most !== undefined && ans.least !== undefined;
    const pct = Math.round((completeCount / groups.length) * 100);

    return `
      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Modul 3 — Profil Kepribadian DISC</h2>
            <p class="card-subtitle">Pilih satu pernyataan yang <strong>Paling Sesuai (M)</strong> dan satu yang <strong>Paling Tidak Sesuai (L)</strong> dengan diri Anda.</p>
          </div>
          <span class="badge badge-primary">Grup ${idx + 1} / ${groups.length}</span>
        </div>
        <div class="card-body">
          <div style="display:flex;justify-content:space-between;font-size:12px;color:var(--text-muted);margin-bottom:6px;">
            <span>Progres pengisian grup</span><strong>${completeCount}/${groups.length} grup selesai (${pct}%)</strong>
          </div>
          <div class="progress-bar-track" style="margin-bottom:18px;">
            <div class="progress-bar-fill" style="width:${pct}%"></div>
          </div>

          <div class="table-wrap">
            <table class="disc-table">
              <thead>
                <tr>
                  <th>Pernyataan Gambaran Diri</th>
                  <th class="center" style="color:var(--success);">Paling Sesuai (M)</th>
                  <th class="center" style="color:var(--danger);">Kurang Sesuai (L)</th>
                </tr>
              </thead>
              <tbody>
                ${g.statements
                  .map(
                    (st, si) => `
                  <tr>
                    <td>${esc(st.text)}</td>
                    <td class="center">
                      <button type="button" class="disc-choice-btn most ${ans.most === si ? "selected" : ""}"
                        onclick="PsikoNusa.app.selectDisc('${esc(g.id)}', 'most', ${si})"
                        aria-label="Pilih paling sesuai: ${esc(st.text)}">M</button>
                    </td>
                    <td class="center">
                      <button type="button" class="disc-choice-btn least ${ans.least === si ? "selected" : ""}"
                        onclick="PsikoNusa.app.selectDisc('${esc(g.id)}', 'least', ${si})"
                        aria-label="Pilih paling tidak sesuai: ${esc(st.text)}">L</button>
                    </td>
                  </tr>`
                  )
                  .join("")}
              </tbody>
            </table>
          </div>

          <p class="form-hint" style="margin-bottom:18px;">
            Tips: Tidak ada jawaban benar atau salah. Jawablah secara jujur sesuai gaya kerja Anda sehari-hari. Satu pernyataan tidak bisa dipilih untuk M dan L sekaligus.
          </p>

          <div class="question-footer" style="margin-top:10px;">
            <button type="button" class="btn btn-secondary" ${idx === 0 ? "disabled" : ""} onclick="PsikoNusa.app.gotoDisc(${idx - 1})">
              ${ICONS.arrowLeft} Sebelumnya
            </button>
            ${
              idx < groups.length - 1
                ? `<button type="button" class="btn btn-primary" ${isCurrentValid ? "" : "disabled"} onclick="PsikoNusa.app.gotoDisc(${idx + 1})">
                    Grup Berikutnya ${ICONS.arrowRight}
                  </button>`
                : `<button type="button" class="btn btn-success" ${isCurrentValid ? "" : "disabled"} onclick="PsikoNusa.app.advanceCandidateStage()">
                    Lanjut ke SJT Integritas ${ICONS.arrowRight}
                  </button>`
            }
          </div>
        </div>
      </div>`;
  }

  function renderSjtModule(sess) {
    const questions = getActiveQuestions().sjt;
    if (questions.length === 0) {
      return `<div class="card"><div class="card-body">Tidak ada skenario SJT aktif. <button class="btn btn-success" onclick="PsikoNusa.app.finalizeCandidateTest()">Selesaikan Tes</button></div></div>`;
    }
    const idx = Math.min(sess.sjtIndex, questions.length - 1);
    const q = questions[idx];
    const selected = sess.sjtAnswers[q.id];
    const answeredCount = questions.filter((item) => sess.sjtAnswers[item.id] !== undefined).length;
    const pct = Math.round((answeredCount / questions.length) * 100);
    const letters = ["A", "B", "C", "D"];

    return `
      <div class="test-layout">
        <section class="question-card">
          <div class="question-meta">
            <div style="display:flex;gap:8px;align-items:center;">
              <span class="badge badge-purple">Kasus ${idx + 1} dari ${questions.length}</span>
              <span class="badge badge-neutral">Aspek: ${esc(q.dimension)}</span>
            </div>
          </div>
          <div class="question-stem">${esc(q.stem)}</div>
          <div class="options-list">
            ${q.options
              .map(
                (opt, oi) => `
              <button type="button" class="option-btn ${selected === oi ? "selected" : ""}"
                onclick="PsikoNusa.app.selectSjtAnswer('${esc(q.id)}', ${oi})">
                <span class="option-key">${letters[oi]}</span>
                <span>${esc(opt.text)}</span>
              </button>`
              )
              .join("")}
          </div>
          <div class="question-footer">
            <button type="button" class="btn btn-secondary" ${idx === 0 ? "disabled" : ""} onclick="PsikoNusa.app.gotoSjt(${idx - 1})">
              ${ICONS.arrowLeft} Sebelumnya
            </button>
            ${
              idx < questions.length - 1
                ? `<button type="button" class="btn btn-primary" onclick="PsikoNusa.app.gotoSjt(${idx + 1})">Kasus Berikutnya ${ICONS.arrowRight}</button>`
                : `<button type="button" class="btn btn-success" onclick="PsikoNusa.app.confirmSubmitAll(${questions.length - answeredCount})">
                    ${ICONS.check} Kirim Semua Jawaban
                  </button>`
            }
          </div>
        </section>

        <aside class="nav-panel">
          <h3>Navigator Kasus</h3>
          <div style="display:flex;justify-content:space-between;font-size:12px;color:var(--text-muted);margin-bottom:6px;">
            <span>Terjawab</span><strong>${answeredCount}/${questions.length} (${pct}%)</strong>
          </div>
          <div class="progress-bar-track" style="margin-bottom:14px;">
            <div class="progress-bar-fill" style="width:${pct}%"></div>
          </div>
          <div class="nav-grid">
            ${questions
              .map((item, i) => {
                const cls = i === idx ? "current" : sess.sjtAnswers[item.id] !== undefined ? "answered" : "";
                return `<button type="button" class="nav-num ${cls}" onclick="PsikoNusa.app.gotoSjt(${i})">${i + 1}</button>`;
              })
              .join("")}
          </div>
          <button type="button" class="btn btn-success btn-sm" style="width:100%;" onclick="PsikoNusa.app.confirmSubmitAll(${questions.length - answeredCount})">
            Selesaikan & Kirim Tes
          </button>
        </aside>
      </div>`;
  }

  function renderCandidateDone(cand) {
    const r = cand.results;
    const showScore = state.settings.showResultToCandidate && r;
    const discInfo = r ? DISC_PROFILES[r.discPrimary] : null;
    return `
      <div class="card">
        <div class="completion-hero">
          <div class="completion-icon">${ICONS.check}</div>
          <h1 style="font-size:24px;font-weight:800;margin-bottom:8px;">Terima kasih, ${esc(cand.name)}!</h1>
          <p style="color:var(--text-secondary);max-width:520px;margin:0 auto 22px;font-size:14.5px;">
            Seluruh jawaban psikotes Anda untuk posisi <strong>${esc(cand.position)}</strong> telah berhasil dikirim dan tersimpan dengan aman untuk evaluasi tim HR <strong>${esc(state.settings.companyName)}</strong>.
          </p>

          <div style="display:inline-flex;gap:14px;flex-wrap:wrap;justify-content:center;margin-bottom:24px;">
            <div class="k-stat"><strong class="mono">${esc(cand.token)}</strong><span>Kode Referensi</span></div>
            <div class="k-stat"><strong>4 / 4</strong><span>Modul Selesai</span></div>
            <div class="k-stat"><strong>${r ? r.durationMin + " mnt" : "-"}</strong><span>Durasi Pengerjaan</span></div>
            <div class="k-stat"><strong>${(cand.proctoring && cand.proctoring.tabSwitches) || 0}x</strong><span>Catatan Pindah Tab</span></div>
          </div>

          ${
            showScore
              ? `<div style="max-width:520px;margin:0 auto 24px;padding:18px;border-radius:var(--radius-lg);background:var(--primary-light);border:1px solid var(--primary-border);text-align:left;">
                  <div style="font-size:12px;font-weight:700;color:var(--primary);text-transform:uppercase;margin-bottom:6px;">Ringkasan Hasil Anda (Mode Pratinjau Aktif)</div>
                  <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;">
                    <div>
                      <div style="font-size:26px;font-weight:800;">Skor Komposit: ${r.compositeScore}/100</div>
                      <div style="font-size:13px;color:var(--text-secondary);">Logika: ${r.logicScore} • Kraepelin: ${r.kraepelinScore} • SJT: ${r.sjtScore}</div>
                    </div>
                    <span class="disc-pill disc-pill-${r.discPrimary}" style="height:36px;padding:0 14px;font-size:14px;">DISC: ${r.discPrimary}-${r.discSecondary}</span>
                  </div>
                  <p style="font-size:12.5px;color:var(--text-secondary);margin-top:8px;">${esc(discInfo.summary)}</p>
                </div>`
              : `<div style="max-width:500px;margin:0 auto 24px;padding:12px 16px;border-radius:var(--radius-md);background:var(--bg-subtle);border:1px solid var(--border);font-size:13px;color:var(--text-secondary);">
                  Sesuai kebijakan rekrutmen, skor rinci bersifat rahasia internal HR. Hasil seleksi tahap berikutnya akan diinformasikan melalui email <strong>${esc(cand.email)}</strong>.
                </div>`
          }

          <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
            <button class="btn btn-secondary" onclick="PsikoNusa.app.exitCandidateToLanding()">Kembali ke Beranda</button>
            <button class="btn btn-primary" onclick="PsikoNusa.app.openAdminAndViewCandidate('${esc(cand.id)}')">
              Lihat Laporan di Portal HR ${ICONS.arrowRight}
            </button>
          </div>
        </div>
      </div>`;
  }

  // --------------------------------------------------------------------------
  // VIEW: HR Admin Portal
  // --------------------------------------------------------------------------

  function renderAdminView() {
    const flaggedCount = state.candidates.filter(
      (c) => c.proctoring && c.proctoring.tabSwitches >= state.settings.maxTabSwitches
    ).length;

    const titles = {
      dashboard: "Ringkasan Asesmen HR",
      candidates: "Manajemen Kandidat & Hasil",
      qbank: "Bank Soal & Paket Tes",
      settings: "Pengaturan Rekrutmen"
    };

    let content = "";
    if (ui.adminTab === "dashboard") content = renderAdminDashboard();
    else if (ui.adminTab === "candidates") content = renderAdminCandidates();
    else if (ui.adminTab === "qbank") content = renderAdminQBank();
    else if (ui.adminTab === "settings") content = renderAdminSettings();

    return `
      <div class="admin-shell">
        <div class="sidebar-overlay ${ui.sidebarOpen ? "open" : ""}" onclick="PsikoNusa.app.toggleSidebar(false)"></div>
        <aside class="sidebar ${ui.sidebarOpen ? "open" : ""}" aria-label="Navigasi Portal HR">
          <div class="sidebar-brand">
            <span class="brand-mark" style="width:32px;height:32px;">${ICONS.brain}</span>
            <span>PsikoNusa <span style="font-size:11px;font-weight:600;color:#93c5fd;">HR</span></span>
          </div>
          <nav class="sidebar-nav">
            <div class="sidebar-section-label">Menu Utama</div>
            <button class="nav-item ${ui.adminTab === "dashboard" ? "active" : ""}" onclick="PsikoNusa.app.setAdminTab('dashboard')">
              ${ICONS.dashboard} Ringkasan
            </button>
            <button class="nav-item ${ui.adminTab === "candidates" ? "active" : ""}" onclick="PsikoNusa.app.setAdminTab('candidates')">
              ${ICONS.users} Kandidat
              <span class="nav-badge">${state.candidates.length}</span>
            </button>
            <button class="nav-item ${ui.adminTab === "qbank" ? "active" : ""}" onclick="PsikoNusa.app.setAdminTab('qbank')">
              ${ICONS.book} Bank Soal
            </button>
            <div class="sidebar-section-label">Konfigurasi</div>
            <button class="nav-item ${ui.adminTab === "settings" ? "active" : ""}" onclick="PsikoNusa.app.setAdminTab('settings')">
              ${ICONS.settings} Pengaturan
            </button>
            ${
              flaggedCount > 0
                ? `<div style="margin-top:16px;padding:12px;border-radius:var(--radius-md);background:rgba(220,38,38,0.14);border:1px solid rgba(254,202,202,0.28);font-size:12px;color:#fecaca;">
                    <div style="display:flex;align-items:center;gap:6px;font-weight:700;margin-bottom:4px;">${ICONS.alert} Perlu Review Integritas</div>
                    <div>${flaggedCount} kandidat melewati batas pindah tab (${state.settings.maxTabSwitches}x).</div>
                  </div>`
                : ""
            }
          </nav>
          <div class="sidebar-footer">
            <div class="hr-profile">
              <div class="avatar">${esc(initials(state.settings.hrName))}</div>
              <div style="min-width:0;">
                <div style="color:#fff;font-weight:600;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(state.settings.hrName)}</div>
                <div style="font-size:11.5px;color:#94a3b8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(state.settings.hrRole)}</div>
              </div>
            </div>
            <button class="nav-item" style="padding:8px 10px;font-size:12.5px;" onclick="PsikoNusa.app.goLanding()">
              ${ICONS.logout} Keluar ke Beranda
            </button>
          </div>
        </aside>

        <div class="admin-main">
          <header class="admin-topbar">
            <div class="topbar-left">
              <button class="btn btn-ghost btn-icon mobile-menu-btn" aria-label="Buka menu" onclick="PsikoNusa.app.toggleSidebar(true)">
                ${ICONS.menu}
              </button>
              <h1 class="page-heading">${titles[ui.adminTab]}</h1>
            </div>
            <div style="display:flex;align-items:center;gap:8px;">
              <button class="btn btn-secondary btn-sm no-print" onclick="PsikoNusa.app.exportCSV()">
                ${ICONS.download} <span class="hide-xs">Export CSV</span>
              </button>
              <button class="btn btn-primary btn-sm no-print" onclick="PsikoNusa.app.openAddCandidateModal()">
                ${ICONS.plus} Tambah Kandidat
              </button>
            </div>
          </header>

          <main class="admin-content">
            ${content}
          </main>
        </div>
      </div>`;
  }

  function renderAdminDashboard() {
    const total = state.candidates.length;
    const completed = state.candidates.filter((c) => c.status === "completed" && c.results);
    const avgComposite = completed.length
      ? Math.round(completed.reduce((s, c) => s + c.results.compositeScore, 0) / completed.length)
      : 0;
    const avgLogic = completed.length
      ? Math.round(completed.reduce((s, c) => s + c.results.logicScore, 0) / completed.length)
      : 0;
    const passed = completed.filter((c) => c.results.compositeScore >= state.settings.passingScore).length;
    const flagged = state.candidates.filter(
      (c) => c.proctoring && c.proctoring.tabSwitches >= state.settings.maxTabSwitches
    );

    const discCounts = { D: 0, I: 0, S: 0, C: 0 };
    completed.forEach((c) => {
      if (discCounts[c.results.discPrimary] !== undefined) {
        discCounts[c.results.discPrimary] += 1;
      }
    });

    const barItems = completed.slice(0, 8).map((c) => ({
      label: c.name.split(" ")[0],
      value: c.results.compositeScore,
      color: c.results.compositeScore >= state.settings.passingScore ? "#1d4ed8" : "#d97706"
    }));

    const donutItems = [
      { label: "D — Dominance", value: discCounts.D, color: "#dc2626" },
      { label: "I — Influence", value: discCounts.I, color: "#d97706" },
      { label: "S — Steadiness", value: discCounts.S, color: "#059669" },
      { label: "C — Conscientiousness", value: discCounts.C, color: "#2563eb" }
    ];

    const topCandidates = [...completed].sort((a, b) => b.results.compositeScore - a.results.compositeScore).slice(0, 5);

    const recentAlerts = [];
    state.candidates.forEach((c) => {
      if (c.proctoring && c.proctoring.tabSwitches > 0) {
        recentAlerts.push({
          candidate: c,
          severity: c.proctoring.tabSwitches >= state.settings.maxTabSwitches ? "danger" : "warning",
          text: `${c.proctoring.tabSwitches}x perpindahan tab terdeteksi (${c.position})`
        });
      }
    });

    return `
      <section class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Total Kandidat</span>
            <div class="kpi-icon" style="background:var(--primary-light);color:var(--primary);">${ICONS.users}</div>
          </div>
          <div class="kpi-value">${total}</div>
          <div class="kpi-foot">${total - completed.length} menunggu pengerjaan</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Tes Selesai</span>
            <div class="kpi-icon" style="background:var(--success-bg);color:var(--success);">${ICONS.check}</div>
          </div>
          <div class="kpi-value">${completed.length}</div>
          <div class="kpi-foot">${passed} memenuhi passing grade (≥${state.settings.passingScore})</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Rata-rata Komposit</span>
            <div class="kpi-icon" style="background:var(--teal-light);color:var(--teal);">${ICONS.award}</div>
          </div>
          <div class="kpi-value">${avgComposite}<span style="font-size:16px;color:var(--text-muted);font-weight:600;">/100</span></div>
          <div class="kpi-foot">Rata-rata Logika: ${avgLogic}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Flag Anti-Cheat</span>
            <div class="kpi-icon" style="background:var(--danger-bg);color:var(--danger);">${ICONS.alert}</div>
          </div>
          <div class="kpi-value" style="color:${flagged.length > 0 ? "var(--danger)" : "var(--success)"};">${flagged.length}</div>
          <div class="kpi-foot">Toleransi batas: ${state.settings.maxTabSwitches}x pindah tab</div>
        </div>
      </section>

      <section class="charts-grid">
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Skor Komposit Kandidat</h2>
              <p class="card-subtitle">Biru: lolos ambang batas (${state.settings.passingScore}) • Oranye: di bawah ambang batas</p>
            </div>
          </div>
          <div class="card-body">
            ${renderBarChart(barItems, { maxVal: 100, label: "Grafik skor komposit kandidat" })}
          </div>
        </div>
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Distribusi Profil DISC</h2>
              <p class="card-subtitle">Berdasarkan tipe kepribadian dominan kandidat selesai</p>
            </div>
          </div>
          <div class="card-body">
            ${renderDonutChart(donutItems, { centerLabel: "Selesai", label: "Distribusi tipe DISC" })}
          </div>
        </div>
      </section>

      <section class="split-grid">
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Peringkat Kandidat Teratas</h2>
              <p class="card-subtitle">Klik nama untuk membuka laporan psikogram lengkap</p>
            </div>
            <button class="btn btn-ghost btn-sm" onclick="PsikoNusa.app.setAdminTab('candidates')">Lihat Semua</button>
          </div>
          <div class="table-wrap">
            <table class="table">
              <thead>
                <tr>
                  <th>Kandidat</th>
                  <th>DISC</th>
                  <th>Skor</th>
                  <th>Status HR</th>
                </tr>
              </thead>
              <tbody>
                ${
                  topCandidates.length
                    ? topCandidates
                        .map(
                          (c) => `
                        <tr style="cursor:pointer" onclick="PsikoNusa.app.openReportModal('${esc(c.id)}')">
                          <td>
                            <div class="candidate-cell">
                              <div class="avatar avatar-sm">${esc(initials(c.name))}</div>
                              <div><strong>${esc(c.name)}</strong><span>${esc(c.position)}</span></div>
                            </div>
                          </td>
                          <td><span class="disc-pill disc-pill-${c.results.discPrimary}">${c.results.discPrimary}-${c.results.discSecondary}</span></td>
                          <td><strong>${c.results.compositeScore}</strong></td>
                          <td><span class="badge ${decisionBadge(c.decision)}">${esc(c.decision)}</span></td>
                        </tr>`
                        )
                        .join("")
                    : `<tr><td colspan="4" class="empty-state">Belum ada hasil tes selesai.</td></tr>`
                }
              </tbody>
            </table>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Catatan Pengawasan (Anti-Cheat)</h2>
              <p class="card-subtitle">Pemantauan perpindahan tab selama ujian</p>
            </div>
          </div>
          <div class="card-body">
            ${
              recentAlerts.length
                ? `<div class="activity-list">
                    ${recentAlerts
                      .map(
                        (a) => `
                      <div class="activity-item">
                        <span class="activity-dot" style="background:${a.severity === "danger" ? "var(--danger)" : "#f59e0b"}"></span>
                        <div style="flex:1;min-width:0;">
                          <div style="display:flex;justify-content:space-between;gap:8px;align-items:center;">
                            <strong style="font-size:13.5px;">${esc(a.candidate.name)}</strong>
                            <span class="badge ${a.severity === "danger" ? "badge-danger" : "badge-warning"}">${a.severity === "danger" ? "Tinggi" : "Ringan"}</span>
                          </div>
                          <div style="font-size:12.5px;color:var(--text-secondary);margin-top:2px;">${esc(a.text)}</div>
                        </div>
                        <button class="btn btn-secondary btn-sm" onclick="PsikoNusa.app.openReportModal('${esc(a.candidate.id)}')">Tinjau</button>
                      </div>`
                      )
                      .join("")}
                  </div>`
                : `<div class="empty-state" style="padding:28px;">${ICONS.shield}<p>Semua sesi berjalan bersih tanpa peringatan pindah tab.</p></div>`
            }
          </div>
        </div>
      </section>`;
  }

  function renderAdminCandidates() {
    const f = ui.filters;
    const list = state.candidates.filter((c) => {
      const q = f.search.trim().toLowerCase();
      if (q) {
        const hay = `${c.name} ${c.email} ${c.position} ${c.token}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (f.status !== "all" && c.status !== f.status) return false;
      if (f.recommendation !== "all") {
        const rec = getRecommendation(c.results ? c.results.compositeScore : null, state.settings.passingScore).label;
        if (rec !== f.recommendation) return false;
      }
      return true;
    });

    return `
      <div class="card">
        <div class="card-header" style="flex-wrap:wrap;">
          <div class="filter-group">
            <div class="search-wrap">
              ${ICONS.search}
              <input id="candidate-search-input" type="search" class="input" placeholder="Cari nama, posisi, email, token..."
                value="${esc(f.search)}" oninput="PsikoNusa.app.updateFilter('search', this.value)" />
            </div>
            <select class="select" style="width:auto;" aria-label="Filter status" onchange="PsikoNusa.app.updateFilter('status', this.value)">
              <option value="all" ${f.status === "all" ? "selected" : ""}>Semua Status</option>
              <option value="completed" ${f.status === "completed" ? "selected" : ""}>Selesai</option>
              <option value="in_progress" ${f.status === "in_progress" ? "selected" : ""}>Sedang Tes</option>
              <option value="invited" ${f.status === "invited" ? "selected" : ""}>Belum Mulai</option>
            </select>
            <select class="select" style="width:auto;" aria-label="Filter rekomendasi" onchange="PsikoNusa.app.updateFilter('recommendation', this.value)">
              <option value="all" ${f.recommendation === "all" ? "selected" : ""}>Semua Rekomendasi</option>
              <option value="Sangat Disarankan" ${f.recommendation === "Sangat Disarankan" ? "selected" : ""}>Sangat Disarankan</option>
              <option value="Disarankan" ${f.recommendation === "Disarankan" ? "selected" : ""}>Disarankan</option>
              <option value="Dipertimbangkan" ${f.recommendation === "Dipertimbangkan" ? "selected" : ""}>Dipertimbangkan</option>
              <option value="Tidak Disarankan" ${f.recommendation === "Tidak Disarankan" ? "selected" : ""}>Tidak Disarankan</option>
            </select>
          </div>
          <span style="font-size:12.5px;color:var(--text-muted);">${list.length} dari ${state.candidates.length} kandidat</span>
        </div>

        <div class="table-wrap">
          <table class="table">
            <thead>
              <tr>
                <th>Kandidat</th>
                <th>Token</th>
                <th>Status</th>
                <th>Skor Komposit</th>
                <th>DISC</th>
                <th>Integritas</th>
                <th>Rekomendasi</th>
                <th>Keputusan HR</th>
                <th style="text-align:right;">Aksi</th>
              </tr>
            </thead>
            <tbody>
              ${
                list.length
                  ? list
                      .map((c) => {
                        const sm = statusMeta(c.status);
                        const score = c.results ? c.results.compositeScore : null;
                        const rec = getRecommendation(score, state.settings.passingScore);
                        const tabs = (c.proctoring && c.proctoring.tabSwitches) || 0;
                        return `
                        <tr>
                          <td>
                            <div class="candidate-cell">
                              <div class="avatar avatar-sm">${esc(initials(c.name))}</div>
                              <div>
                                <strong>${esc(c.name)}</strong>
                                <span>${esc(c.position)} • ${esc(c.email)}</span>
                              </div>
                            </div>
                          </td>
                          <td>
                            <button type="button" class="demo-chip" title="Salin token" onclick="PsikoNusa.app.copyToken('${esc(c.token)}')">
                              ${esc(c.token)}
                            </button>
                          </td>
                          <td><span class="badge ${sm.badge}"><span class="badge-dot"></span>${sm.label}</span></td>
                          <td>
                            ${
                              score !== null
                                ? `<div class="score-bar-inline">
                                    <strong style="min-width:26px;">${score}</strong>
                                    <div class="progress-bar-track"><div class="progress-bar-fill" style="width:${score}%"></div></div>
                                  </div>`
                                : `<span style="color:var(--text-muted);">-</span>`
                            }
                          </td>
                          <td>
                            ${
                              c.results
                                ? `<span class="disc-pill disc-pill-${c.results.discPrimary}">${c.results.discPrimary}-${c.results.discSecondary}</span>`
                                : `<span style="color:var(--text-muted);">-</span>`
                            }
                          </td>
                          <td>
                            ${
                              c.status === "completed"
                                ? tabs >= state.settings.maxTabSwitches
                                  ? `<span class="badge badge-danger">${ICONS.alert} ${tabs}x tab</span>`
                                  : tabs > 0
                                  ? `<span class="badge badge-warning">${tabs}x tab</span>`
                                  : `<span class="badge badge-success">Bersih</span>`
                                : `<span style="color:var(--text-muted);">-</span>`
                            }
                          </td>
                          <td><span class="badge ${rec.badge}">${rec.label}</span></td>
                          <td><span class="badge ${decisionBadge(c.decision)}">${esc(c.decision)}</span></td>
                          <td>
                            <div class="table-actions">
                              ${
                                c.status === "completed"
                                  ? `<button type="button" class="btn btn-primary btn-sm" onclick="PsikoNusa.app.openReportModal('${esc(c.id)}')" title="Lihat Psikogram">${ICONS.eye} Laporan</button>`
                                  : `<button type="button" class="btn btn-secondary btn-sm" onclick="PsikoNusa.app.quickFillAndStart('${esc(c.token)}')" title="Simulasikan tes kandidat">Mulai Tes</button>`
                              }
                              <button type="button" class="btn btn-ghost btn-icon" aria-label="Salin token undangan" onclick="PsikoNusa.app.copyToken('${esc(c.token)}')">${ICONS.copy}</button>
                              <button type="button" class="btn btn-ghost btn-icon" style="color:var(--danger);" aria-label="Hapus kandidat" onclick="PsikoNusa.app.confirmDeleteCandidate('${esc(c.id)}')">${ICONS.trash}</button>
                            </div>
                          </td>
                        </tr>`;
                      })
                      .join("")
                  : `<tr><td colspan="9"><div class="empty-state">Tidak ada kandidat yang cocok dengan filter pencarian.</div></td></tr>`
              }
            </tbody>
          </table>
        </div>
      </div>`;
  }

  function renderAdminQBank() {
    const t = ui.qbankTab;
    let body = "";

    if (t === "logic") {
      body = `
        <div class="toolbar" style="margin-bottom:14px;">
          <p style="font-size:13px;color:var(--text-secondary);">Menampilkan ${state.logicQuestions.length} soal (${state.logicQuestions.filter((q) => q.active).length} aktif untuk sesi tes berikutnya).</p>
          <button class="btn btn-primary btn-sm" onclick="PsikoNusa.app.openLogicQuestionModal(null)">${ICONS.plus} Tambah Soal Logika</button>
        </div>
        <div class="qbank-list">
          ${state.logicQuestions
            .map(
              (q, i) => `
            <div class="qbank-item ${q.active ? "" : "inactive"}">
              <div class="qbank-head">
                <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
                  <span class="badge badge-primary">${esc(q.id)}</span>
                  <span class="badge badge-neutral">${esc(q.category)}</span>
                  <span class="badge ${q.difficulty === "Sulit" ? "badge-danger" : q.difficulty === "Sedang" ? "badge-warning" : "badge-success"}">${esc(q.difficulty)}</span>
                  ${q.active ? "" : `<span class="badge badge-neutral">Nonaktif</span>`}
                </div>
                <div style="display:flex;align-items:center;gap:6px;">
                  <button class="btn btn-ghost btn-sm" onclick="PsikoNusa.app.toggleQuestionActive('logic', '${esc(q.id)}')">${q.active ? "Nonaktifkan" : "Aktifkan"}</button>
                  <button class="btn btn-ghost btn-icon" aria-label="Edit soal" onclick="PsikoNusa.app.openLogicQuestionModal('${esc(q.id)}')">${ICONS.edit}</button>
                  <button class="btn btn-ghost btn-icon" style="color:var(--danger);" aria-label="Hapus soal" onclick="PsikoNusa.app.deleteQuestion('logic', '${esc(q.id)}')">${ICONS.trash}</button>
                </div>
              </div>
              <div style="font-weight:600;white-space:pre-line;">${i + 1}. ${esc(q.stem)}</div>
              <div class="qbank-options">
                ${q.options
                  .map(
                    (opt, oi) =>
                      `<div class="qbank-opt ${oi === q.correctIndex ? "correct" : ""}">${["A", "B", "C", "D"][oi]}. ${esc(opt)} ${oi === q.correctIndex ? "✓" : ""}</div>`
                  )
                  .join("")}
              </div>
            </div>`
            )
            .join("")}
        </div>`;
    } else if (t === "disc") {
      body = `
        <div class="toolbar" style="margin-bottom:14px;">
          <p style="font-size:13px;color:var(--text-secondary);">${state.discGroups.length} grup pernyataan DISC (${state.discGroups.filter((g) => g.active).length} aktif). Setiap grup berisi 4 sifat (D, I, S, C).</p>
        </div>
        <div class="qbank-list">
          ${state.discGroups
            .map(
              (g) => `
            <div class="qbank-item ${g.active ? "" : "inactive"}">
              <div class="qbank-head">
                <div style="display:flex;gap:8px;align-items:center;">
                  <span class="badge badge-teal">${esc(g.id)}</span>
                  ${g.active ? `<span class="badge badge-success">Aktif</span>` : `<span class="badge badge-neutral">Nonaktif</span>`}
                </div>
                <button class="btn btn-ghost btn-sm" onclick="PsikoNusa.app.toggleQuestionActive('disc', '${esc(g.id)}')">${g.active ? "Nonaktifkan" : "Aktifkan"}</button>
              </div>
              <div class="qbank-options">
                ${g.statements
                  .map(
                    (st) => `
                  <div style="display:flex;align-items:center;gap:8px;">
                    <span class="disc-pill disc-pill-${st.trait}" style="min-width:24px;height:20px;font-size:11px;">${st.trait}</span>
                    <span>${esc(st.text)}</span>
                  </div>`
                  )
                  .join("")}
              </div>
            </div>`
            )
            .join("")}
        </div>`;
    } else {
      body = `
        <div class="toolbar" style="margin-bottom:14px;">
          <p style="font-size:13px;color:var(--text-secondary);">${state.sjtQuestions.length} skenario SJT (${state.sjtQuestions.filter((q) => q.active).length} aktif). Skor opsi berkisar 1 hingga 4.</p>
          <button class="btn btn-primary btn-sm" onclick="PsikoNusa.app.openSjtQuestionModal(null)">${ICONS.plus} Tambah Kasus SJT</button>
        </div>
        <div class="qbank-list">
          ${state.sjtQuestions
            .map(
              (q, i) => `
            <div class="qbank-item ${q.active ? "" : "inactive"}">
              <div class="qbank-head">
                <div style="display:flex;gap:8px;align-items:center;">
                  <span class="badge badge-purple">${esc(q.id)}</span>
                  <span class="badge badge-neutral">${esc(q.dimension)}</span>
                </div>
                <div style="display:flex;align-items:center;gap:6px;">
                  <button class="btn btn-ghost btn-sm" onclick="PsikoNusa.app.toggleQuestionActive('sjt', '${esc(q.id)}')">${q.active ? "Nonaktifkan" : "Aktifkan"}</button>
                  <button class="btn btn-ghost btn-icon" style="color:var(--danger);" aria-label="Hapus kasus" onclick="PsikoNusa.app.deleteQuestion('sjt', '${esc(q.id)}')">${ICONS.trash}</button>
                </div>
              </div>
              <div style="font-weight:600;">${i + 1}. ${esc(q.stem)}</div>
              <div style="display:grid;gap:6px;font-size:13px;color:var(--text-secondary);">
                ${q.options
                  .map(
                    (o) => `
                  <div style="display:flex;gap:8px;align-items:flex-start;">
                    <span class="badge ${o.score === 4 ? "badge-success" : o.score >= 3 ? "badge-primary" : "badge-neutral"}">Skor ${o.score}</span>
                    <span>${esc(o.text)}</span>
                  </div>`
                  )
                  .join("")}
              </div>
            </div>`
            )
            .join("")}
        </div>`;
    }

    return `
      <div class="card">
        <div class="tabs" role="tablist">
          <button class="tab-btn ${t === "logic" ? "active" : ""}" role="tab" onclick="PsikoNusa.app.setQbankTab('logic')">Logika & Penalaran (${state.logicQuestions.length})</button>
          <button class="tab-btn ${t === "disc" ? "active" : ""}" role="tab" onclick="PsikoNusa.app.setQbankTab('disc')">DISC Kepribadian (${state.discGroups.length})</button>
          <button class="tab-btn ${t === "sjt" ? "active" : ""}" role="tab" onclick="PsikoNusa.app.setQbankTab('sjt')">Integritas / SJT (${state.sjtQuestions.length})</button>
        </div>
        <div class="card-body">${body}</div>
      </div>`;
  }

  function renderAdminSettings() {
    const s = state.settings;
    return `
      <form onsubmit="PsikoNusa.app.saveSettings(event)" style="display:grid;gap:18px;max-width:860px;">
        <div class="card">
          <div class="card-header"><h2 class="card-title">Identitas Perusahaan & Tim HR</h2></div>
          <div class="card-body form-grid-3">
            <div class="form-group">
              <label class="form-label" for="set-company">Nama Perusahaan</label>
              <input id="set-company" class="input" type="text" value="${esc(s.companyName)}" required />
            </div>
            <div class="form-group">
              <label class="form-label" for="set-hr-name">Nama Admin HR</label>
              <input id="set-hr-name" class="input" type="text" value="${esc(s.hrName)}" required />
            </div>
            <div class="form-group">
              <label class="form-label" for="set-hr-role">Jabatan HR</label>
              <input id="set-hr-role" class="input" type="text" value="${esc(s.hrRole)}" required />
            </div>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Standar Penilaian & Bobot Skor Komposit</h2>
              <p class="card-subtitle">Bobot akan dinormalisasi otomatis jika jumlahnya tidak tepat 100%.</p>
            </div>
          </div>
          <div class="card-body" style="display:grid;gap:16px;">
            <div class="form-grid-2">
              <div class="form-group">
                <label class="form-label" for="set-passing">Passing Grade (Ambang Batas Rekomendasi)</label>
                <input id="set-passing" class="input" type="number" min="40" max="95" value="${s.passingScore}" required />
              </div>
              <div class="form-group">
                <label class="form-label" for="set-tabs">Toleransi Maks. Pindah Tab (Anti-Cheat)</label>
                <input id="set-tabs" class="input" type="number" min="1" max="15" value="${s.maxTabSwitches}" required />
              </div>
            </div>
            <div class="form-grid-3">
              <div class="form-group">
                <label class="form-label" for="set-w-logic">Bobot Logika (%)</label>
                <input id="set-w-logic" class="input" type="number" min="10" max="80" value="${s.weights.logic}" required />
              </div>
              <div class="form-group">
                <label class="form-label" for="set-w-kraepelin">Bobot Kraepelin (%)</label>
                <input id="set-w-kraepelin" class="input" type="number" min="10" max="80" value="${s.weights.kraepelin}" required />
              </div>
              <div class="form-group">
                <label class="form-label" for="set-w-sjt">Bobot SJT Integritas (%)</label>
                <input id="set-w-sjt" class="input" type="number" min="10" max="80" value="${s.weights.sjt}" required />
              </div>
            </div>
            <div class="form-grid-2">
              <div class="form-group">
                <label class="form-label" for="set-d-logic">Durasi Tes Logika (menit)</label>
                <input id="set-d-logic" class="input" type="number" min="2" max="60" value="${s.durations.logicMin}" required />
              </div>
              <div class="form-group">
                <label class="form-label" for="set-d-kraepelin">Durasi Kraepelin Mini (detik)</label>
                <input id="set-d-kraepelin" class="input" type="number" min="20" max="180" value="${s.durations.kraepelinSec}" required />
              </div>
            </div>
          </div>
        </div>

        <div class="card">
          <div class="card-header"><h2 class="card-title">Privasi & Data Demo</h2></div>
          <div class="card-body">
            <div class="toggle-row">
              <div>
                <strong>Tampilkan Ringkasan Skor ke Kandidat</strong>
                <div class="form-hint">Jika aktif, kandidat dapat melihat skor komposit dan tipe DISC setelah mengirim tes.</div>
              </div>
              <label class="switch">
                <input type="checkbox" id="set-show-result" ${s.showResultToCandidate ? "checked" : ""} />
                <span class="slider"></span>
              </label>
            </div>
            <div class="toggle-row">
              <div>
                <strong>Reset Data Demo ke Kondisi Awal</strong>
                <div class="form-hint">Mengembalikan kandidat, hasil tes, bank soal, dan pengaturan ke data awal aplikasi.</div>
              </div>
              <button type="button" class="btn btn-danger-outline btn-sm" onclick="PsikoNusa.app.confirmResetDemo()">Reset Data Demo</button>
            </div>
          </div>
        </div>

        <div style="display:flex;justify-content:flex-end;">
          <button type="submit" class="btn btn-primary btn-lg">Simpan Pengaturan</button>
        </div>
      </form>`;
  }

  // --------------------------------------------------------------------------
  // Modals: Candidate, Report Psychogram, Question Editor
  // --------------------------------------------------------------------------

  function openAddCandidateModal() {
    const token = generateToken();
    openModal(`
      <div class="modal-header">
        <h3>Tambah Kandidat & Buat Token Undangan</h3>
        <button class="btn btn-ghost btn-icon" aria-label="Tutup" onclick="PsikoNusa.app.closeModal()">${ICONS.x}</button>
      </div>
      <form onsubmit="PsikoNusa.app.submitNewCandidate(event)">
        <div class="modal-body" style="display:grid;gap:14px;">
          <div class="form-grid-2">
            <div class="form-group">
              <label class="form-label" for="nc-name">Nama Lengkap *</label>
              <input id="nc-name" class="input" type="text" placeholder="Contoh: Ratna Wijaya" required />
            </div>
            <div class="form-group">
              <label class="form-label" for="nc-position">Posisi Dilamar *</label>
              <input id="nc-position" class="input" type="text" placeholder="Contoh: UX Designer" required />
            </div>
          </div>
          <div class="form-grid-2">
            <div class="form-group">
              <label class="form-label" for="nc-email">Email Kandidat *</label>
              <input id="nc-email" class="input" type="email" placeholder="nama@email.id" required />
            </div>
            <div class="form-group">
              <label class="form-label" for="nc-phone">No. WhatsApp / HP</label>
              <input id="nc-phone" class="input" type="text" placeholder="0812-xxxx-xxxx" />
            </div>
          </div>
          <div class="form-group">
            <label class="form-label" for="nc-token">Token Undangan (Otomatis)</label>
            <input id="nc-token" class="input mono" type="text" value="${esc(token)}" required />
            <span class="form-hint">Bagikan kode token ini kepada kandidat untuk login di Portal Kandidat.</span>
          </div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-secondary" onclick="PsikoNusa.app.closeModal()">Batal</button>
          <button type="submit" class="btn btn-primary">${ICONS.plus} Simpan & Salin Token</button>
        </div>
      </form>
    `);
  }

  function openReportModal(candidateId) {
    const c = getCandidateById(candidateId);
    if (!c || !c.results) {
      showToast("Kandidat ini belum menyelesaikan tes psikotes.", "warning");
      return;
    }
    const r = c.results;
    const rec = getRecommendation(r.compositeScore, state.settings.passingScore);
    const disc = DISC_PROFILES[r.discPrimary];
    const tabs = (c.proctoring && c.proctoring.tabSwitches) || 0;
    const events = (c.proctoring && c.proctoring.events) || [];

    const radarAxes = [
      { label: "Logika", value: r.logicScore },
      { label: "Kecepatan", value: Math.min(100, Math.round((r.kraepelinCorrect / 32) * 100)) },
      { label: "Akurasi", value: r.kraepelinAccuracy },
      { label: "Integritas", value: r.sjtScore },
      { label: "Komposit", value: r.compositeScore }
    ];

    const discBars = [
      { label: "D (Dominan)", value: r.discScores.D, color: "#dc2626" },
      { label: "I (Pengaruh)", value: r.discScores.I, color: "#d97706" },
      { label: "S (Stabil)", value: r.discScores.S, color: "#059669" },
      { label: "C (Teliti)", value: r.discScores.C, color: "#2563eb" }
    ];

    openModal(
      `
      <div class="modal-header">
        <div>
          <h3>Laporan Psikogram Kandidat</h3>
          <span style="font-size:12px;color:var(--text-muted);">${esc(state.settings.companyName)} • Dicetak ${formatDate(new Date().toISOString())}</span>
        </div>
        <div style="display:flex;align-items:center;gap:8px;">
          <button type="button" class="btn btn-secondary btn-sm no-print" onclick="window.print()">${ICONS.printer} Cetak / PDF</button>
          <button type="button" class="btn btn-ghost btn-icon no-print" aria-label="Tutup" onclick="PsikoNusa.app.closeModal()">${ICONS.x}</button>
        </div>
      </div>
      <div class="modal-body" style="display:grid;gap:18px;">
        <div class="report-header-card">
          <div>
            <div style="font-size:12px;opacity:0.8;margin-bottom:4px;">${esc(c.token)} • ${esc(c.email)} • ${esc(c.phone || "-")}</div>
            <h2 style="font-size:22px;font-weight:800;margin-bottom:4px;">${esc(c.name)}</h2>
            <div style="font-size:13.5px;opacity:0.9;margin-bottom:10px;">Posisi: <strong>${esc(c.position)}</strong> • Durasi tes: ${r.durationMin} menit</div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <span class="badge ${rec.badge}">${rec.label}</span>
              <span class="badge ${tabs >= state.settings.maxTabSwitches ? "badge-danger" : tabs > 0 ? "badge-warning" : "badge-success"}">
                ${tabs >= state.settings.maxTabSwitches ? `⚠ ${tabs}x Pindah Tab` : tabs > 0 ? `${tabs}x Pindah Tab` : "Integritas Fokus Bersih"}
              </span>
            </div>
          </div>
          <div class="report-score-box">
            <strong>${r.compositeScore}</strong>
            <span>Skor Komposit / 100</span>
          </div>
        </div>

        <div class="form-grid-2">
          <div class="report-section">
            <h4>Profil Kompetensi Utama</h4>
            ${renderRadarChart(radarAxes, { size: 260 })}
            <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:10px;text-align:center;">
              <div class="k-stat" style="min-width:0;padding:8px;"><strong>${r.logicCorrect}/${r.logicTotal}</strong><span>Logika (${r.logicScore})</span></div>
              <div class="k-stat" style="min-width:0;padding:8px;"><strong>${r.kraepelinAccuracy}%</strong><span>Akurasi (${r.kraepelinCorrect}/${r.kraepelinAttempted})</span></div>
              <div class="k-stat" style="min-width:0;padding:8px;"><strong>${r.sjtRaw}/${r.sjtMax}</strong><span>SJT (${r.sjtScore})</span></div>
            </div>
          </div>

          <div class="report-section">
            <h4>
              <span>Profil Kepribadian DISC</span>
              <span class="disc-pill disc-pill-${r.discPrimary}">${r.discPrimary}-${r.discSecondary}</span>
            </h4>
            ${renderBarChart(discBars, { height: 185, maxVal: 100, label: "Skor profil DISC" })}
            <div style="margin-top:10px;font-size:13px;color:var(--text-secondary);">
              <strong style="color:var(--text);">${esc(disc.name)}</strong><br/>
              ${esc(disc.summary)}
            </div>
          </div>
        </div>

        <div class="form-grid-2">
          <div class="report-section">
            <h4>Analisis Kekuatan & Area Pengembangan</h4>
            <div style="font-size:13px;margin-bottom:10px;">
              <strong style="color:var(--success);">Kekuatan Utama:</strong>
              <ul style="margin:6px 0 0 18px;padding:0;color:var(--text-secondary);">
                ${disc.strengths.map((s) => `<li>${esc(s)}</li>`).join("")}
              </ul>
            </div>
            <div style="font-size:13px;margin-bottom:10px;">
              <strong style="color:var(--warning);">Area Pengembangan:</strong>
              <ul style="margin:6px 0 0 18px;padding:0;color:var(--text-secondary);">
                ${disc.development.map((s) => `<li>${esc(s)}</li>`).join("")}
              </ul>
            </div>
            <div style="font-size:12.5px;color:var(--text-muted);"><strong>Rekomendasi Peran:</strong> ${esc(disc.fitRoles)}</div>
          </div>

          <div class="report-section">
            <h4>Kurva Konsistensi Kerja (Kraepelin)</h4>
            ${renderLineChart(r.kraepelinCurve, ["Q1", "Q2", "Q3", "Q4"])}
            <p class="form-hint" style="margin-top:6px;">
              Menampilkan jumlah jawaban benar pada 4 kuartal waktu. Grafik yang stabil menandakan daya tahan konsentrasi yang konsisten.
            </p>
          </div>
        </div>

        <div class="form-grid-2">
          <div class="report-section">
            <h4>Keputusan & Catatan Reviewer HR</h4>
            <div class="form-group" style="margin-bottom:10px;">
              <label class="form-label" for="rep-decision">Status Seleksi</label>
              <select id="rep-decision" class="select">
                ${["Belum Dinilai", "Lolos Tahap Berikutnya", "Dipertimbangkan", "Perlu Review", "Ditolak"]
                  .map((d) => `<option value="${d}" ${c.decision === d ? "selected" : ""}>${d}</option>`)
                  .join("")}
              </select>
            </div>
            <div class="form-group" style="margin-bottom:12px;">
              <label class="form-label" for="rep-note">Catatan Wawancara / Evaluasi</label>
              <textarea id="rep-note" class="textarea" placeholder="Tambahkan catatan kualitatif untuk tim hiring manager...">${esc(c.hrNote || "")}</textarea>
            </div>
            <button type="button" class="btn btn-primary btn-sm no-print" onclick="PsikoNusa.app.saveCandidateDecision('${esc(c.id)}')">Simpan Keputusan HR</button>
          </div>

          <div class="report-section">
            <h4>Log Aktivitas & Anti-Cheat (${events.length})</h4>
            ${
              events.length
                ? `<div class="activity-list" style="max-height:200px;overflow-y:auto;">
                    ${events
                      .map(
                        (ev) => `
                      <div class="activity-item" style="padding:8px 0;">
                        <span class="activity-dot" style="background:${ev.type === "danger" ? "var(--danger)" : ev.type === "warning" ? "#f59e0b" : ev.type === "success" ? "var(--success)" : "var(--primary)"}"></span>
                        <div style="font-size:12.5px;">
                          <span class="mono" style="color:var(--text-muted);font-size:11.5px;">${esc(ev.time)}</span>
                          <div style="color:var(--text);">${esc(ev.text)}</div>
                        </div>
                      </div>`
                      )
                      .join("")}
                  </div>`
                : `<p class="form-hint">Tidak ada catatan peristiwa pada sesi ini.</p>`
            }
          </div>
        </div>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-secondary" onclick="PsikoNusa.app.closeModal()">Tutup</button>
      </div>`,
      "modal-xl"
    );
  }

  function openLogicQuestionModal(questionId) {
    const existing = questionId ? state.logicQuestions.find((q) => q.id === questionId) : null;
    const opts = existing ? existing.options : ["", "", "", ""];
    openModal(
      `
      <div class="modal-header">
        <h3>${existing ? "Edit Soal Logika" : "Tambah Soal Logika Baru"}</h3>
        <button class="btn btn-ghost btn-icon" aria-label="Tutup" onclick="PsikoNusa.app.closeModal()">${ICONS.x}</button>
      </div>
      <form onsubmit="PsikoNusa.app.saveLogicQuestion(event, '${existing ? esc(existing.id) : ""}')">
        <div class="modal-body" style="display:grid;gap:12px;">
          <div class="form-grid-2">
            <div class="form-group">
              <label class="form-label" for="lq-cat">Kategori</label>
              <select id="lq-cat" class="select">
                ${["Deret Angka", "Silogisme", "Analogi Verbal", "Penalaran Numerik", "Logika Analitis"]
                  .map((cat) => `<option value="${cat}" ${existing && existing.category === cat ? "selected" : ""}>${cat}</option>`)
                  .join("")}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label" for="lq-diff">Kesulitan</label>
              <select id="lq-diff" class="select">
                ${["Mudah", "Sedang", "Sulit"]
                  .map((df) => `<option value="${df}" ${existing && existing.difficulty === df ? "selected" : ""}>${df}</option>`)
                  .join("")}
              </select>
            </div>
          </div>
          <div class="form-group">
            <label class="form-label" for="lq-stem">Pertanyaan *</label>
            <textarea id="lq-stem" class="textarea" required>${existing ? esc(existing.stem) : ""}</textarea>
          </div>
          <div class="form-grid-2">
            ${["A", "B", "C", "D"]
              .map(
                (letter, idx) => `
              <div class="form-group">
                <label class="form-label" for="lq-opt-${idx}">Opsi ${letter} *</label>
                <input id="lq-opt-${idx}" class="input" type="text" value="${esc(opts[idx])}" required />
              </div>`
              )
              .join("")}
          </div>
          <div class="form-group">
            <label class="form-label" for="lq-correct">Kunci Jawaban Benar</label>
            <select id="lq-correct" class="select">
              ${["A", "B", "C", "D"]
                .map((l, i) => `<option value="${i}" ${existing && existing.correctIndex === i ? "selected" : ""}>Opsi ${l}</option>`)
                .join("")}
            </select>
          </div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-secondary" onclick="PsikoNusa.app.closeModal()">Batal</button>
          <button type="submit" class="btn btn-primary">Simpan Soal</button>
        </div>
      </form>`,
      "modal-lg"
    );
  }

  function openSjtQuestionModal() {
    openModal(
      `
      <div class="modal-header">
        <h3>Tambah Skenario Integritas (SJT)</h3>
        <button class="btn btn-ghost btn-icon" aria-label="Tutup" onclick="PsikoNusa.app.closeModal()">${ICONS.x}</button>
      </div>
      <form onsubmit="PsikoNusa.app.saveSjtQuestion(event)">
        <div class="modal-body" style="display:grid;gap:12px;">
          <div class="form-group">
            <label class="form-label" for="sq-dim">Aspek Kompetensi *</label>
            <input id="sq-dim" class="input" type="text" placeholder="Contoh: Adaptabilitas" required />
          </div>
          <div class="form-group">
            <label class="form-label" for="sq-stem">Skenario Kasus *</label>
            <textarea id="sq-stem" class="textarea" placeholder="Deskripsikan dilema kerja..." required></textarea>
          </div>
          ${[4, 3, 2, 1]
            .map(
              (score, idx) => `
            <div class="form-group">
              <label class="form-label" for="sq-opt-${idx}">Pilihan Jawaban (Skor ${score}) *</label>
              <input id="sq-opt-${idx}" class="input" type="text" required />
            </div>`
            )
            .join("")}
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-secondary" onclick="PsikoNusa.app.closeModal()">Batal</button>
          <button type="submit" class="btn btn-primary">Tambah Kasus</button>
        </div>
      </form>`,
      "modal-lg"
    );
  }

  // --------------------------------------------------------------------------
  // Actions / Public API
  // --------------------------------------------------------------------------

  const api = {
    closeModal,

    setTokenInput(val) {
      ui.candidateTokenInput = val.toUpperCase();
    },

    quickFillToken(token) {
      ui.candidateTokenInput = token;
      const input = document.getElementById("token-input");
      if (input) input.value = token;
      showToast(`Token ${token} siap digunakan. Klik "Mulai".`, "info");
    },

    quickFillAndStart(token) {
      ui.candidateTokenInput = token;
      this.startCandidateByToken(null, token);
    },

    startCandidateByToken(event, directToken) {
      if (event) event.preventDefault();
      const raw = (directToken || ui.candidateTokenInput || "").trim().toUpperCase();
      const cand = state.candidates.find((c) => c.token.toUpperCase() === raw);
      if (!cand) {
        showToast(`Kode undangan "${raw}" tidak ditemukan. Cek kembali token Anda.`, "danger");
        return;
      }
      if (cand.status === "completed") {
        ui.session = { candidateId: cand.id, stage: "done" };
        ui.view = "candidate";
        render();
        return;
      }

      // Resume existing session if same candidate
      if (!ui.session || ui.session.candidateId !== cand.id || ui.session.stage === "done") {
        ui.session = {
          candidateId: cand.id,
          stage: "lobby",
          startedTimestamp: Date.now(),
          remainingSec: state.settings.durations.logicMin * 60,
          logicIndex: 0,
          logicAnswers: {},
          logicFlags: {},
          kraepelin: { started: false, attempted: 0, correct: 0, elapsedSec: 0, buckets: [0, 0, 0, 0] },
          discIndex: 0,
          discAnswers: {},
          sjtIndex: 0,
          sjtAnswers: {}
        };
        saveSession();
      }

      ui.view = "candidate";
      render();
      scrollToTop();
    },

    beginTestFromLobby() {
      const agree = document.getElementById("agree-rules");
      if (agree && !agree.checked) {
        showToast("Silakan centang pernyataan integritas terlebih dahulu.", "warning");
        return;
      }
      const cand = getCandidateById(ui.session.candidateId);
      if (cand) {
        cand.status = "in_progress";
        cand.proctoring = cand.proctoring || { tabSwitches: 0, windowBlurs: 0, events: [] };
        cand.proctoring.startedAt = new Date().toISOString();
        cand.proctoring.events.push({ time: formatClockTime(), type: "info", text: "Kandidat memulai sesi psikotes" });
        saveState();
      }
      ui.session.stage = "logic";
      ui.session.startedTimestamp = Date.now();
      ui.session.remainingSec = state.settings.durations.logicMin * 60;
      saveSession();
      render();
      scrollToTop();
      startModuleTimer();
    },

    selectLogicAnswer(qId, optIndex) {
      ui.session.logicAnswers[qId] = optIndex;
      saveSession();
      render();
    },

    toggleLogicFlag(qId) {
      ui.session.logicFlags[qId] = !ui.session.logicFlags[qId];
      saveSession();
      render();
    },

    gotoLogic(index) {
      ui.session.logicIndex = index;
      saveSession();
      render();
    },

    confirmFinishModule(name, unanswered) {
      if (unanswered > 0) {
        openModal(`
          <div class="modal-header">
            <h3>Konfirmasi Lanjut Modul</h3>
            <button class="btn btn-ghost btn-icon" onclick="PsikoNusa.app.closeModal()">${ICONS.x}</button>
          </div>
          <div class="modal-body">
            <p>Masih ada <strong>${unanswered} soal</strong> pada modul <strong>${esc(name)}</strong> yang belum dijawab. Yakin ingin melanjutkan ke modul berikutnya?</p>
          </div>
          <div class="modal-footer">
            <button class="btn btn-secondary" onclick="PsikoNusa.app.closeModal()">Kembali Periksa</button>
            <button class="btn btn-primary" onclick="PsikoNusa.app.closeModal(); PsikoNusa.app.advanceCandidateStage();">Ya, Lanjutkan</button>
          </div>`);
      } else {
        this.advanceCandidateStage();
      }
    },

    startKraepelin() {
      ui.session.kraepelin.started = true;
      ui.session.remainingSec = state.settings.durations.kraepelinSec;
      ui.kraepelinPair = [Math.floor(Math.random() * 9) + 1, Math.floor(Math.random() * 9) + 1];
      saveSession();
      render();
      startModuleTimer();
    },

    submitKraepelinDigit(digit) {
      const k = ui.session.kraepelin;
      if (!k.started || ui.session.stage !== "kraepelin") return;
      const [a, b] = ui.kraepelinPair;
      const expected = (a + b) % 10;
      const isRight = digit === expected;
      k.attempted += 1;
      if (isRight) {
        k.correct += 1;
        const totalDur = Math.max(1, state.settings.durations.kraepelinSec);
        const qIdx = Math.min(3, Math.floor((k.elapsedSec / totalDur) * 4));
        k.buckets[qIdx] += 1;
      }
      ui.kraepelinPair = [Math.floor(Math.random() * 9) + 1, Math.floor(Math.random() * 9) + 1];
      saveSession();

      // Update DOM directly for snappy zero-lag keypad input
      const [na, nb] = ui.kraepelinPair;
      const elA = document.getElementById("k-num-a");
      const elB = document.getElementById("k-num-b");
      const elAtt = document.getElementById("k-attempted");
      const elAcc = document.getElementById("k-accuracy");
      const elFb = document.getElementById("k-feedback");
      if (elA) elA.textContent = na;
      if (elB) elB.textContent = nb;
      if (elAtt) elAtt.textContent = k.attempted;
      if (elAcc) elAcc.textContent = `${Math.round((k.correct / k.attempted) * 100)}%`;
      if (elFb) {
        elFb.style.color = isRight ? "var(--success)" : "var(--danger)";
        elFb.textContent = isRight ? `Benar! Berikutnya: ${na} + ${nb}` : `Kurang tepat (${a}+${b}=${a + b} → ${expected}). Lanjut: ${na} + ${nb}`;
      }
    },

    selectDisc(groupId, type, stmtIndex) {
      if (!ui.session.discAnswers[groupId]) ui.session.discAnswers[groupId] = {};
      const entry = ui.session.discAnswers[groupId];
      if (type === "most") {
        entry.most = stmtIndex;
        if (entry.least === stmtIndex) delete entry.least;
      } else {
        entry.least = stmtIndex;
        if (entry.most === stmtIndex) delete entry.most;
      }
      saveSession();
      render();
    },

    gotoDisc(idx) {
      ui.session.discIndex = idx;
      saveSession();
      render();
    },

    selectSjtAnswer(qId, optIndex) {
      ui.session.sjtAnswers[qId] = optIndex;
      saveSession();
      render();
    },

    gotoSjt(idx) {
      ui.session.sjtIndex = idx;
      saveSession();
      render();
    },

    confirmSubmitAll(unanswered) {
      openModal(`
        <div class="modal-header">
          <h3>Kirim Seluruh Jawaban Psikotes?</h3>
          <button class="btn btn-ghost btn-icon" onclick="PsikoNusa.app.closeModal()">${ICONS.x}</button>
        </div>
        <div class="modal-body">
          <p>${
            unanswered > 0
              ? `Masih ada <strong>${unanswered} skenario</strong> yang belum dijawab. `
              : "Semua skenario telah terjawab lengkap. "
          }Setelah dikirim, jawaban tidak dapat diubah kembali.</p>
        </div>
        <div class="modal-footer">
          <button class="btn btn-secondary" onclick="PsikoNusa.app.closeModal()">Periksa Kembali</button>
          <button class="btn btn-success" onclick="PsikoNusa.app.closeModal(); PsikoNusa.app.finalizeCandidateTest();">Ya, Kirim Sekarang</button>
        </div>`);
    },

    advanceCandidateStage() {
      stopTimers();
      const s = ui.session;
      if (s.stage === "logic") {
        s.stage = "kraepelin";
        s.remainingSec = state.settings.durations.kraepelinSec;
        saveSession();
        render();
        scrollToTop();
      } else if (s.stage === "kraepelin") {
        s.stage = "disc";
        s.remainingSec = state.settings.durations.discMin * 60;
        saveSession();
        render();
        scrollToTop();
        startModuleTimer();
      } else if (s.stage === "disc") {
        s.stage = "sjt";
        s.remainingSec = state.settings.durations.sjtMin * 60;
        saveSession();
        render();
        scrollToTop();
        startModuleTimer();
      } else if (s.stage === "sjt") {
        this.finalizeCandidateTest();
      }
    },

    finalizeCandidateTest() {
      stopTimers();
      const cand = getCandidateById(ui.session.candidateId);
      if (!cand) return;
      const results = computeResults(ui.session);
      cand.status = "completed";
      cand.results = results;
      cand.decision = cand.proctoring.tabSwitches >= state.settings.maxTabSwitches ? "Perlu Review" : "Belum Dinilai";
      cand.proctoring.completedAt = new Date().toISOString();
      cand.proctoring.events.push({ time: formatClockTime(), type: "success", text: "Seluruh modul selesai dan dikirim" });
      saveState();

      ui.session.stage = "done";
      saveSession();
      showToast("Psikotes selesai! Hasil berhasil dikirim ke Portal HR.", "success");
      render();
      scrollToTop();
    },

    exitCandidateToLanding() {
      stopTimers();
      ui.view = "landing";
      render();
      scrollToTop();
    },

    goLanding() {
      stopTimers();
      ui.view = "landing";
      ui.sidebarOpen = false;
      render();
      scrollToTop();
    },

    enterAdmin() {
      stopTimers();
      ui.view = "admin";
      ui.sidebarOpen = false;
      render();
      scrollToTop();
    },

    openAdminAndViewCandidate(id) {
      this.enterAdmin();
      ui.adminTab = "candidates";
      render();
      scrollToTop();
      openReportModal(id);
    },

    setAdminTab(tab) {
      ui.adminTab = tab;
      ui.sidebarOpen = false;
      render();
      scrollToTop();
    },

    setQbankTab(tab) {
      ui.qbankTab = tab;
      render();
      scrollToTop();
    },

    toggleSidebar(open) {
      ui.sidebarOpen = Boolean(open);
      render();
    },

    updateFilter(key, value) {
      ui.filters[key] = value;
      if (key === "search") {
        const input = document.getElementById("candidate-search-input");
        const caret = input ? input.selectionStart : value.length;
        render();
        const nextInput = document.getElementById("candidate-search-input");
        if (nextInput) {
          nextInput.focus();
          try { nextInput.setSelectionRange(caret, caret); } catch (e) {}
        }
      } else {
        render();
      }
    },

    copyToken(token) {
      copyText(token, `Token undangan ${token} berhasil disalin.`);
    },

    openAddCandidateModal,
    openReportModal,
    openLogicQuestionModal,
    openSjtQuestionModal,

    submitNewCandidate(event) {
      event.preventDefault();
      const name = document.getElementById("nc-name").value.trim();
      const position = document.getElementById("nc-position").value.trim();
      const email = document.getElementById("nc-email").value.trim();
      const phone = document.getElementById("nc-phone").value.trim();
      const token = document.getElementById("nc-token").value.trim().toUpperCase();

      if (state.candidates.some((c) => c.token.toUpperCase() === token)) {
        showToast("Token tersebut sudah digunakan. Silakan ubah token.", "danger");
        return;
      }

      const newCand = {
        id: "CND-" + Math.floor(1000 + Math.random() * 9000),
        token,
        name,
        email,
        phone,
        position,
        invitedAt: new Date().toISOString(),
        status: "invited",
        decision: "Belum Dinilai",
        hrNote: "",
        proctoring: { tabSwitches: 0, windowBlurs: 0, events: [] },
        results: null
      };
      state.candidates.unshift(newCand);
      saveState();
      closeModal();
      copyText(token, `Kandidat ${name} ditambahkan & token ${token} disalin!`);
      ui.adminTab = "candidates";
      render();
    },

    saveCandidateDecision(id) {
      const c = getCandidateById(id);
      if (!c) return;
      c.decision = document.getElementById("rep-decision").value;
      c.hrNote = document.getElementById("rep-note").value.trim();
      saveState();
      showToast("Keputusan dan catatan HR berhasil disimpan.", "success");
      render();
    },

    confirmDeleteCandidate(id) {
      const c = getCandidateById(id);
      if (!c) return;
      openModal(`
        <div class="modal-header">
          <h3>Hapus Kandidat?</h3>
          <button class="btn btn-ghost btn-icon" onclick="PsikoNusa.app.closeModal()">${ICONS.x}</button>
        </div>
        <div class="modal-body">
          <p>Hapus data kandidat <strong>${esc(c.name)}</strong> beserta seluruh hasil psikotes dan log aktivitasnya?</p>
        </div>
        <div class="modal-footer">
          <button class="btn btn-secondary" onclick="PsikoNusa.app.closeModal()">Batal</button>
          <button class="btn btn-danger" onclick="PsikoNusa.app.deleteCandidate('${esc(c.id)}')">Hapus Permanen</button>
        </div>`);
    },

    deleteCandidate(id) {
      state.candidates = state.candidates.filter((c) => c.id !== id);
      saveState();
      closeModal();
      showToast("Data kandidat telah dihapus.", "info");
      render();
    },

    toggleQuestionActive(type, id) {
      const list = type === "logic" ? state.logicQuestions : type === "disc" ? state.discGroups : state.sjtQuestions;
      const item = list.find((q) => q.id === id);
      if (!item) return;
      item.active = !item.active;
      saveState();
      render();
    },

    saveLogicQuestion(event, existingId) {
      event.preventDefault();
      const payload = {
        id: existingId || "LOG-" + String(state.logicQuestions.length + 1).padStart(2, "0"),
        category: document.getElementById("lq-cat").value,
        difficulty: document.getElementById("lq-diff").value,
        active: true,
        stem: document.getElementById("lq-stem").value.trim(),
        options: [0, 1, 2, 3].map((i) => document.getElementById(`lq-opt-${i}`).value.trim()),
        correctIndex: Number(document.getElementById("lq-correct").value)
      };
      if (existingId) {
        const idx = state.logicQuestions.findIndex((q) => q.id === existingId);
        if (idx >= 0) {
          payload.active = state.logicQuestions[idx].active;
          state.logicQuestions[idx] = payload;
        }
      } else {
        state.logicQuestions.push(payload);
      }
      saveState();
      closeModal();
      showToast(existingId ? "Soal logika berhasil diperbarui." : "Soal logika baru ditambahkan.", "success");
      render();
    },

    saveSjtQuestion(event) {
      event.preventDefault();
      const newQ = {
        id: "SJT-" + String(state.sjtQuestions.length + 1).padStart(2, "0"),
        dimension: document.getElementById("sq-dim").value.trim(),
        active: true,
        stem: document.getElementById("sq-stem").value.trim(),
        options: [4, 3, 2, 1].map((score, i) => ({
          text: document.getElementById(`sq-opt-${i}`).value.trim(),
          score
        }))
      };
      state.sjtQuestions.push(newQ);
      saveState();
      closeModal();
      showToast("Kasus SJT baru berhasil ditambahkan.", "success");
      render();
    },

    deleteQuestion(type, id) {
      if (type === "logic") state.logicQuestions = state.logicQuestions.filter((q) => q.id !== id);
      if (type === "sjt") state.sjtQuestions = state.sjtQuestions.filter((q) => q.id !== id);
      saveState();
      showToast("Soal dihapus dari bank soal.", "info");
      render();
    },

    saveSettings(event) {
      event.preventDefault();
      state.settings.companyName = document.getElementById("set-company").value.trim();
      state.settings.hrName = document.getElementById("set-hr-name").value.trim();
      state.settings.hrRole = document.getElementById("set-hr-role").value.trim();
      state.settings.passingScore = Number(document.getElementById("set-passing").value) || 70;
      state.settings.maxTabSwitches = Number(document.getElementById("set-tabs").value) || 3;
      state.settings.weights = {
        logic: Number(document.getElementById("set-w-logic").value) || 40,
        kraepelin: Number(document.getElementById("set-w-kraepelin").value) || 30,
        sjt: Number(document.getElementById("set-w-sjt").value) || 30
      };
      state.settings.durations.logicMin = Number(document.getElementById("set-d-logic").value) || 12;
      state.settings.durations.kraepelinSec = Number(document.getElementById("set-d-kraepelin").value) || 60;
      state.settings.showResultToCandidate = document.getElementById("set-show-result").checked;
      saveState();
      showToast("Pengaturan rekrutmen berhasil disimpan.", "success");
      render();
    },

    confirmResetDemo() {
      openModal(`
        <div class="modal-header">
          <h3>Reset Data Demo?</h3>
          <button class="btn btn-ghost btn-icon" onclick="PsikoNusa.app.closeModal()">${ICONS.x}</button>
        </div>
        <div class="modal-body">
          <p>Seluruh perubahan kandidat, soal tambahan, dan pengaturan akan dikembalikan ke data awal demo.</p>
        </div>
        <div class="modal-footer">
          <button class="btn btn-secondary" onclick="PsikoNusa.app.closeModal()">Batal</button>
          <button class="btn btn-danger" onclick="PsikoNusa.app.resetDemo()">Reset Sekarang</button>
        </div>`);
    },

    resetDemo() {
      state = createInitialState();
      saveState(state);
      ui.session = null;
      saveSession();
      closeModal();
      showToast("Data demo berhasil direset ke kondisi awal.", "success");
      render();
    },

    exportCSV() {
      const headers = [
        "ID", "Token", "Nama", "Email", "No HP", "Posisi", "Status",
        "Skor Logika", "Skor Kraepelin", "Akurasi Kraepelin (%)",
        "Skor SJT", "Skor Komposit", "DISC Utama", "DISC Sekunder",
        "Pindah Tab", "Rekomendasi", "Keputusan HR", "Catatan HR"
      ];
      const csvEsc = (v) => `"${String(v == null ? "" : v).replace(/"/g, '""')}"`;
      const rows = state.candidates.map((c) => {
        const r = c.results;
        const rec = getRecommendation(r ? r.compositeScore : null, state.settings.passingScore).label;
        return [
          c.id, c.token, c.name, c.email, c.phone, c.position, statusMeta(c.status).label,
          r ? r.logicScore : "", r ? r.kraepelinScore : "", r ? r.kraepelinAccuracy : "",
          r ? r.sjtScore : "", r ? r.compositeScore : "",
          r ? r.discPrimary : "", r ? r.discSecondary : "",
          (c.proctoring && c.proctoring.tabSwitches) || 0,
          rec, c.decision, c.hrNote || ""
        ].map(csvEsc).join(",");
      });
      const csvContent = "\uFEFF" + [headers.map(csvEsc).join(","), ...rows].join("\r\n");
      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `psikonusa-kandidat-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast("File CSV kandidat berhasil diunduh.", "success");
    }
  };

  window.PsikoNusa.app = api;

  bindGlobalListeners();
  render();
})();
