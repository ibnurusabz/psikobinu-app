/* ==========================================================================
   PsikoNusa — Crisp Zero-Dependency SVG Charts & Icons
   ========================================================================== */

(function () {
  window.PsikoNusa = window.PsikoNusa || {};

  function escapeXml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  /**
   * Vertical Bar Chart — e.g. Score Distribution or Candidate Scores
   */
  function renderBarChart(items, options) {
    const opts = Object.assign({ height: 220, maxVal: 100, unit: "", barColor: "#1d4ed8", label: "Grafik batang" }, options);
    if (!items || items.length === 0) {
      return '<div class="empty-state" style="padding:24px"><p>Belum ada data grafik.</p></div>';
    }
    const width = 520;
    const height = opts.height;
    const padL = 36;
    const padR = 14;
    const padT = 22;
    const padB = 42;
    const chartW = width - padL - padR;
    const chartH = height - padT - padB;
    const maxV = Math.max(opts.maxVal, ...items.map((d) => d.value), 1);

    const gridSteps = 4;
    let grids = "";
    for (let i = 0; i <= gridSteps; i++) {
      const val = Math.round((maxV / gridSteps) * i);
      const y = padT + chartH - (chartH * i) / gridSteps;
      grids += `<line x1="${padL}" y1="${y}" x2="${width - padR}" y2="${y}" stroke="#e6ebf3" stroke-width="1" />`;
      grids += `<text x="${padL - 8}" y="${y + 4}" text-anchor="end" font-size="11" fill="#64748b">${val}</text>`;
    }

    const slotW = chartW / items.length;
    const barW = Math.min(44, Math.max(16, slotW * 0.54));

    let bars = "";
    items.forEach((d, idx) => {
      const bh = Math.max(2, (Math.max(0, d.value) / maxV) * chartH);
      const x = padL + idx * slotW + (slotW - barW) / 2;
      const y = padT + chartH - bh;
      const color = d.color || opts.barColor;
      const shortLabel = d.label.length > 16 ? d.label.slice(0, 15) + "…" : d.label;
      bars += `
        <g>
          <rect x="${x}" y="${y}" width="${barW}" height="${bh}" rx="6" ry="6" fill="${color}" opacity="0.92">
            <title>${escapeXml(d.label)}: ${d.value}${escapeXml(opts.unit)}</title>
          </rect>
          <text x="${x + barW / 2}" y="${y - 6}" text-anchor="middle" font-size="11" font-weight="700" fill="#0f172a">${d.value}${escapeXml(opts.unit)}</text>
          <text x="${x + barW / 2}" y="${height - 16}" text-anchor="middle" font-size="11" fill="#475569">${escapeXml(shortLabel)}</text>
        </g>`;
    });

    return `
      <svg viewBox="0 0 ${width} ${height}" style="width:100%;height:auto;display:block" role="img" aria-label="${escapeXml(opts.label)}">
        ${grids}
        ${bars}
      </svg>`;
  }

  /**
   * Donut Chart — e.g. DISC Distribution
   */
  function renderDonutChart(segments, options) {
    const opts = Object.assign({ size: 176, stroke: 26, centerLabel: "Total", label: "Grafik donat" }, options);
    const total = segments.reduce((sum, s) => sum + s.value, 0);
    if (total === 0) {
      return '<div class="empty-state" style="padding:24px"><p>Belum ada data distribusi.</p></div>';
    }
    const r = (opts.size - opts.stroke) / 2;
    const cx = opts.size / 2;
    const cy = opts.size / 2;
    const circ = 2 * Math.PI * r;
    let offset = 0;

    let arcs = "";
    segments.forEach((s) => {
      if (s.value <= 0) return;
      const frac = s.value / total;
      const dash = frac * circ;
      arcs += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${s.color}" stroke-width="${opts.stroke}"
        stroke-dasharray="${dash} ${circ - dash}" stroke-dashoffset="${-offset}" transform="rotate(-90 ${cx} ${cy})">
        <title>${escapeXml(s.label)}: ${s.value} (${Math.round(frac * 100)}%)</title>
      </circle>`;
      offset += dash;
    });

    const legend = segments
      .map((s) => {
        const pct = Math.round((s.value / total) * 100);
        return `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;font-size:13px;padding:4px 0;">
            <span style="display:inline-flex;align-items:center;gap:8px;color:#334155;font-weight:500;">
              <span style="width:10px;height:10px;border-radius:3px;background:${s.color};flex-shrink:0;"></span>
              ${escapeXml(s.label)}
            </span>
            <strong style="color:#0f172a;font-variant-numeric:tabular-nums;">${s.value} <span style="color:#64748b;font-weight:500;font-size:11.5px;">(${pct}%)</span></strong>
          </div>`;
      })
      .join("");

    return `
      <div style="display:flex;align-items:center;gap:22px;flex-wrap:wrap;justify-content:center;">
        <svg viewBox="0 0 ${opts.size} ${opts.size}" width="${opts.size}" height="${opts.size}" style="flex-shrink:0" role="img" aria-label="${escapeXml(opts.label)}">
          <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#edf1f7" stroke-width="${opts.stroke}" />
          ${arcs}
          <text x="${cx}" y="${cy - 2}" text-anchor="middle" font-size="24" font-weight="800" fill="#0f172a">${total}</text>
          <text x="${cx}" y="${cy + 16}" text-anchor="middle" font-size="11" font-weight="600" fill="#64748b">${escapeXml(opts.centerLabel)}</text>
        </svg>
        <div style="flex:1;min-width:165px;">${legend}</div>
      </div>`;
  }

  /**
   * Radar / Spider Chart — Candidate Competency Profile
   */
  function renderRadarChart(axes, options) {
    const opts = Object.assign({ size: 240, maxVal: 100, label: "Profil kompetensi kandidat" }, options);
    const padX = 78;
    const padY = 26;
    const vbW = opts.size + padX * 2;
    const vbH = opts.size + padY * 2;
    const cx = vbW / 2;
    const cy = vbH / 2;
    const radius = opts.size * 0.36;
    const count = axes.length;
    const angleStep = (Math.PI * 2) / count;

    const getPoint = (idx, ratio) => {
      const a = -Math.PI / 2 + idx * angleStep;
      return [cx + Math.cos(a) * radius * ratio, cy + Math.sin(a) * radius * ratio];
    };

    let rings = "";
    [0.25, 0.5, 0.75, 1].forEach((ratio) => {
      const pts = axes.map((_, i) => getPoint(i, ratio).join(",")).join(" ");
      rings += `<polygon points="${pts}" fill="none" stroke="#e2e8f0" stroke-width="1" />`;
    });

    let spokes = "";
    let labels = "";
    axes.forEach((ax, i) => {
      const [x, y] = getPoint(i, 1);
      const [lx, ly] = getPoint(i, 1.24);
      spokes += `<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" stroke="#e2e8f0" stroke-width="1" />`;
      const anchor = Math.abs(lx - cx) < 12 ? "middle" : lx > cx ? "start" : "end";
      const labelY = Math.abs(lx - cx) < 12 ? (ly < cy ? ly - 6 : ly + 8) : ly;
      labels += `<text x="${lx}" y="${labelY}" text-anchor="${anchor}" font-size="11.5" font-weight="600" fill="#334155">${escapeXml(ax.label)}</text>`;
      labels += `<text x="${lx}" y="${labelY + 13}" text-anchor="${anchor}" font-size="11" font-weight="700" fill="#1d4ed8">${ax.value}</text>`;
    });

    const dataPts = axes
      .map((ax, i) => getPoint(i, Math.min(1, Math.max(0.05, ax.value / opts.maxVal))).join(","))
      .join(" ");

    let dots = "";
    axes.forEach((ax, i) => {
      const [px, py] = getPoint(i, Math.min(1, Math.max(0.05, ax.value / opts.maxVal)));
      dots += `<circle cx="${px}" cy="${py}" r="4.5" fill="#1d4ed8" stroke="#fff" stroke-width="2" />`;
    });

    return `
      <svg viewBox="0 0 ${vbW} ${vbH}" style="width:100%;max-width:390px;height:auto;display:block;margin:0 auto" role="img" aria-label="${escapeXml(opts.label)}">
        ${rings}
        ${spokes}
        <polygon points="${dataPts}" fill="rgba(29, 78, 216, 0.18)" stroke="#1d4ed8" stroke-width="2.2" />
        ${dots}
        ${labels}
      </svg>`;
  }

  /**
   * Kraepelin Consistency Line Chart
   */
  function renderLineChart(values, labels) {
    if (!values || values.length === 0) return "";
    const width = 420;
    const height = 150;
    const padL = 32;
    const padR = 16;
    const padT = 22;
    const padB = 28;
    const chartW = width - padL - padR;
    const chartH = height - padT - padB;
    const maxV = Math.max(10, ...values, 1);

    const pts = values.map((v, i) => {
      const x = values.length === 1 ? padL + chartW / 2 : padL + (i / (values.length - 1)) * chartW;
      const y = padT + chartH - (v / maxV) * chartH;
      return { x, y, v, l: labels[i] || `Q${i + 1}` };
    });

    const linePath = pts.map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
    const areaPath = `${linePath} L${pts[pts.length - 1].x.toFixed(1)},${padT + chartH} L${pts[0].x.toFixed(1)},${padT + chartH} Z`;

    return `
      <svg viewBox="0 0 ${width} ${height}" style="width:100%;height:auto;display:block" role="img" aria-label="Kurva konsistensi kerja">
        <line x1="${padL}" y1="${padT + chartH}" x2="${width - padR}" y2="${padT + chartH}" stroke="#cbd5e1" stroke-width="1" />
        <line x1="${padL}" y1="${padT}" x2="${width - padR}" y2="${padT}" stroke="#e6ebf3" stroke-dasharray="4 4" />
        <path d="${areaPath}" fill="rgba(13, 148, 136, 0.14)" />
        <path d="${linePath}" fill="none" stroke="#0d9488" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" />
        ${pts
          .map(
            (p) => `
          <circle cx="${p.x}" cy="${p.y}" r="4" fill="#0d9488" stroke="#fff" stroke-width="2" />
          <text x="${p.x}" y="${p.y - 9}" text-anchor="middle" font-size="11" font-weight="700" fill="#0f172a">${p.v}</text>
          <text x="${p.x}" y="${height - 8}" text-anchor="middle" font-size="11" fill="#64748b">${escapeXml(p.l)}</text>`
          )
          .join("")}
      </svg>`;
  }

  /**
   * Minimalist Inline SVG Icons
   */
  const ICONS = {
    brain: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9.5 2A2.5 2.5 0 0 1 12 4.5v15a2.5 2.5 0 0 1-4.96.44 2.5 2.5 0 0 1-2.96-3.08 3 3 0 0 1-.34-5.58 2.5 2.5 0 0 1 1.32-4.24 2.5 2.5 0 0 1 1.98-3A2.5 2.5 0 0 1 9.5 2Z"/><path d="M14.5 2A2.5 2.5 0 0 0 12 4.5v15a2.5 2.5 0 0 0 4.96.44 2.5 2.5 0 0 0 2.96-3.08 3 3 0 0 0 .34-5.58 2.5 2.5 0 0 0-1.32-4.24 2.5 2.5 0 0 0-1.98-3A2.5 2.5 0 0 0 14.5 2Z"/></svg>`,
    check: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`,
    user: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`,
    users: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
    dashboard: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/></svg>`,
    book: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>`,
    settings: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`,
    shield: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`,
    clock: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`,
    alert: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`,
    plus: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>`,
    search: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>`,
    copy: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`,
    eye: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>`,
    trash: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>`,
    edit: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>`,
    printer: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>`,
    download: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`,
    logout: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>`,
    menu: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="18" x2="21" y2="18"/></svg>`,
    x: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`,
    arrowRight: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>`,
    arrowLeft: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>`,
    flag: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg>`,
    award: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="7"/><polyline points="8.21 13.89 7 23 12 20 17 23 15.79 13.88"/></svg>`,
    building: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="2" width="16" height="20" rx="2"/><path d="M9 22v-4h6v4"/><path d="M8 6h.01M16 6h.01M12 6h.01M12 10h.01M12 14h.01M16 10h.01M16 14h.01M8 10h.01M8 14h.01"/></svg>`
  };

  window.PsikoNusa.charts = {
    renderBarChart,
    renderDonutChart,
    renderRadarChart,
    renderLineChart,
    ICONS
  };
})();
