// Setup channel mengikuti mockup "Tradee - Program Setup (COMPASS)" layar S8–S16:
// Fase Pendaftaran (Pengaturan · Matriks Kelas · Fixed Rebate Detail · Layer Approval · MOU dan Dokumen · Tinjau dan Publikasikan),
// Fase Pencairan (Aturan Pencairan · Layer Approval · Tinjau dan Publikasikan), Simulasi, dan Salin Pengaturan.
(function () {
  const { route, go, flash, requireSetup } = UI;
  const L = window.LP; const DB = window.DB;
  const { esc, fp, fr, pnum } = L;
  const X = L.cx; const { ico, tag, sw, modal, field } = X;
  const clone = (x) => JSON.parse(JSON.stringify(x));
  const numOrNull = (v) => { const n = pnum(v); return isFinite(n) ? n : null; };
  const nv = (n) => (n === null || n === undefined || !isFinite(n) ? '' : String(n).replace('.', ','));
  const rpTxt = (jt) => (jt === null || jt === undefined || !isFinite(jt) ? '' : Math.round(jt * 1e6).toLocaleString('id-ID'));
  const chName = (ch) => L.channelOf(ch.channel_code).name;
  const REVIEWERS = { ADMIN_SALES_HO: 'Admin Sales HO', ADMIN_HO: 'Admin HO' };
  L.REVIEWERS = REVIEWERS;
  const reviewerOf = (ch) => (ch.mou && ch.mou.reviewer) || 'ADMIN_SALES_HO';
  const pctIn = (key, val, attrs = '') => `<div class="cx-suffix"><input class="cx-in" data-k="${key}" inputmode="decimal" value="${nv(val)}" placeholder="Tanpa batas" ${attrs}><span>%</span></div>`;

  const ICO_SEARCH = '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="7" cy="7" r="4.5"/><path d="M10.5 10.5L14 14"/></svg>';
  const ICO_DOWN = '<svg width="18" height="18" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M4 6l4 4 4-4"/></svg>';
  const ICO_UP = '<svg width="18" height="18" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M4 10l4-4 4 4"/></svg>';
  // ---------------------------------------------------------------- Layer Approval (Pendaftaran & Pencairan)
  const SAMPLE = { REGISTRATION: { BELOW_LOWEST_TIER: false, RATE_BELOW_MIN: true }, PAYOUT: {} };
  const condList = (phase, p, cur) => (L.COND[phase] || []).filter(([code, , , type]) => (type === 'flag' || code === cur) && (code !== 'VALUE_OVER_BUDGET' || L.FR(p)));
  function approvalHtml(S, phase, p, ro, part) {
    const pay = phase === 'PAYOUT'; const meta = L.condMeta(phase);
    const cards = S.layers.map((l, i) => {
      const isIf = l.rule === 'IF';
      return `<div class="cx-sub" style="gap:16px">
        <div class="cx-row" style="flex-wrap:nowrap;align-items:flex-end"><span class="cx-numdot" style="margin-bottom:6px">${i + 1}</span>
          <div style="flex:1;min-width:0">${field('Role approver', `<select class="cx-in" data-chg="apRole" data-i="${i}">${Object.entries(L.ROLES).map(([k, v]) => `<option value="${k}" ${l.role === k ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select>`, { req: true })}</div>
          <button type="button" class="cx-icon-btn" style="margin-bottom:8px" aria-label="Hapus layer ${i + 1}" data-on="apDel" data-i="${i}">${ico.x}</button></div>
        <div class="cx-col" style="gap:8px"><span class="t-sm-b">Aturan layer</span><div class="cx-row" style="gap:24px">
          <label class="cx-check"><input type="radio" name="rule${i}" data-chg="apAlways" data-i="${i}" ${isIf ? '' : 'checked'}>Selalu wajib</label>
          <label class="cx-check ${pay ? 'lock' : ''}"><input type="radio" name="rule${i}" data-chg="apIf" data-i="${i}" ${isIf ? 'checked' : ''} ${pay ? 'disabled' : ''}>Hanya jika kondisi</label></div></div>
        ${isIf ? `<div class="cx-cond"><span class="t-strong">Layer berjalan jika</span>
          <select class="cx-in" style="max-width:280px" data-chg="apMatch" data-i="${i}" aria-label="Cara menggabung kondisi"><option value="ANY" ${l.match !== 'ALL' ? 'selected' : ''}>Salah satu kondisi terpenuhi</option><option value="ALL" ${l.match === 'ALL' ? 'selected' : ''}>Semua kondisi terpenuhi</option></select>
          ${l.conds.map((c, j) => { const m = meta[c.code] || {}; return `<div class="cx-row" style="flex-wrap:nowrap;gap:8px">
            <select class="cx-in" style="max-width:340px" data-chg="apCode" data-i="${i}" data-j="${j}" aria-label="Kondisi ${j + 1}">${condList(phase, p, c.code).map(([code, label]) => `<option value="${code}" ${c.code === code ? 'selected' : ''}>${esc(label)}</option>`).join('')}</select>
            ${m.type === 'num' ? `<select class="cx-in" style="width:72px" data-chg="apOp" data-i="${i}" data-j="${j}" aria-label="Operator">${Object.entries(L.OPS).map(([k, v]) => `<option value="${k}" ${c.op === k ? 'selected' : ''}>${v}</option>`).join('')}</select><input class="cx-in" style="width:96px" data-k="v${i}_${j}" data-inp="apVal" data-i="${i}" data-j="${j}" value="${esc(c.val)}" aria-label="Nilai">` : ''}
            <button type="button" class="cx-icon-btn" aria-label="Hapus kondisi" data-on="apCondDel" data-i="${i}" data-j="${j}">${ico.x}</button></div>`; }).join('')}
          ${l.conds.length ? '' : '<span class="cx-err">Tambahkan minimal satu kondisi.</span>'}
          <button type="button" class="cx-link" style="align-self:flex-start;padding:4px 16px" data-on="apCondAdd" data-i="${i}">Tambah Kondisi</button></div>` : ''}</div>`;
    }).join('');
    const used = []; S.layers.forEach((l) => { if (l.rule === 'IF') l.conds.forEach((c) => { if (!used.includes(c.code)) used.push(c.code); }); });
    const facts = {}; for (const code of used) { const m = meta[code]; const v = S.sample[code]; facts[code] = m && m.type === 'num' ? pnum(v) : !!v; }
    const rt = L.buildRoute(phase, S.layers, facts);
    const roles = rt.filter((r) => r.status === 'RUN').map((r) => L.ROLES[r.role] || r.role);
    const preview = `<div class="cx-col" style="gap:12px"><div class="cx-col"><h3 class="t-h5">Pratinjau Rute</h3><span class="t-sm">Coba kondisi untuk melihat layer mana yang berjalan.</span></div>
      ${used.length ? `<div class="cx-col" style="gap:10px"><span class="t-sm-b">Contoh Hasil Pengecekan</span>${used.map((code) => { const m = meta[code]; if (!m) return '';
        return m.type === 'num' ? `<label class="cx-col" style="gap:4px"><span class="t-sm">${esc(m.label)}</span><input class="cx-in md" data-k="s_${code}" data-inp="apSample" data-code="${code}" value="${esc(S.sample[code] === undefined ? '' : S.sample[code])}"></label>`
          : `<label class="cx-check" style="align-items:flex-start"><input type="checkbox" data-chg="apFlag" data-code="${code}" ${S.sample[code] ? 'checked' : ''}><span>${esc(m.label)}</span></label>`; }).join('')}</div>` : ''}
      <hr class="cx-hr"><span class="t-strong">${roles.length ? `Rute: ${esc(roles.join(' → '))}` : 'Rute: belum ada layer yang berjalan'}</span>
      ${rt.map((r, i) => { const l = S.layers[i]; const hits = l.rule === 'IF' ? l.conds.filter((c) => L.testCond(meta, c, facts)).map((c) => (meta[c.code] || {}).label) : [];
        const t = r.status === 'MERGED' ? tag(`Digabung dengan layer ${r.mergedWith}`, 'plain') : r.status === 'SKIP' ? tag('Dilewati') : l.rule === 'IF' ? tag('Berjalan', 'ok') : tag('Wajib', 'info');
        const why = r.status === 'SKIP' ? 'Kondisi tidak terpenuhi.' : l.rule === 'IF' ? `Karena: ${hits.join(', ')}.` : 'Selalu berjalan.';
        return `<div class="cx-row" style="flex-wrap:nowrap;align-items:flex-start"><span class="cx-numdot ${r.status === 'RUN' ? 'solid' : 'off'}">${i + 1}</span><div class="cx-col" style="gap:6px"><span class="t-strong">${esc(L.ROLES[r.role] || r.role)}</span><span>${t}</span><span class="t-sm">${esc(why)}</span></div></div>`; }).join('')}</div>`;
    if (part === 'preview') return preview;
    return `<div class="cx-col"><h2 class="t-h4">Layer Approval · Fase ${pay ? 'Pencairan' : 'Pendaftaran'}</h2><span class="t-sm">${pay ? 'Siapa yang menyetujui pencairan rebate untuk channel ini.' : 'Siapa yang menyetujui pendaftaran toko, dan kapan tiap layer berjalan.'}</span></div>
      ${pay ? '<div class="cx-alert blue"><span class="ic">i</span><div><b>Kondisi approval Pencairan belum ditentukan</b>Layer di bawah ini selalu wajib. Kondisi untuk Pencairan dan Aturan Pencairan dibahas di fase berikutnya.</div></div>' : ''}
      <fieldset ${ro ? 'disabled' : ''} class="cx-col" style="gap:16px;border:0;padding:0;margin:0">${cards || '<span class="t-sm">Belum ada layer.</span>'}
        <button type="button" class="cx-btn cx-s" style="align-self:flex-start" data-on="apAdd">Tambah Layer</button>
        <span class="t-sm">Layer berurutan dengan role yang sama digabung otomatis saat rute dibuat.<br>Tidak ada persetujuan otomatis.</span></fieldset>`;
  }
  function approvalOn(phase, p) {
    const firstCode = () => condList(phase, p)[0][0];
    const Ly = (S, el) => S.layers[Number(el.dataset.i)];
    return {
      apRole: (S, el) => { Ly(S, el).role = el.value; },
      apAlways: (S, el) => { Ly(S, el).rule = 'ALWAYS'; },
      apIf: (S, el) => { const l = Ly(S, el); l.rule = 'IF'; if (!l.conds.length) l.conds.push({ code: firstCode(), op: '', val: '' }); },
      apMatch: (S, el) => { Ly(S, el).match = el.value; },
      apDel: (S, el) => { S.layers.splice(Number(el.dataset.i), 1); },
      apAdd: (S) => { S.layers.push({ role: phase === 'PAYOUT' ? 'HEAD_FINANCE' : 'RTP', rule: 'ALWAYS', match: 'ANY', conds: [] }); },
      apCondAdd: (S, el) => { const l = Ly(S, el); const used = l.conds.map((c) => c.code); const nx = condList(phase, p).find(([c]) => !used.includes(c)); l.conds.push({ code: nx ? nx[0] : firstCode(), op: '', val: '' }); },
      apCondDel: (S, el) => { Ly(S, el).conds.splice(Number(el.dataset.j), 1); },
      apCode: (S, el) => { const c = Ly(S, el).conds[Number(el.dataset.j)]; c.code = el.value; const m = L.condMeta(phase)[c.code]; if (m && m.type === 'num' && !c.op) c.op = 'gt'; },
      apOp: (S, el) => { Ly(S, el).conds[Number(el.dataset.j)].op = el.value; },
      apVal: (S, el) => { Ly(S, el).conds[Number(el.dataset.j)].val = el.value; },
      apSample: (S, el) => { S.sample[el.dataset.code] = el.value; return true; },
      apFlag: (S, el) => { S.sample[el.dataset.code] = el.checked; },
    };
  }
  const cleanLayers = (layers, phase) => { const meta = L.condMeta(phase); return layers.map((l) => ({ role: l.role, rule: phase === 'PAYOUT' ? 'ALWAYS' : l.rule, match: l.match || 'ANY',
    conds: l.rule === 'IF' && phase !== 'PAYOUT' ? l.conds.map((c) => { const t = (meta[c.code] || {}).type; return { code: c.code, op: t === 'num' ? c.op || 'gt' : '', val: t === 'num' ? String(c.val).trim() : '', type: t }; }) : [] })); };
  const routeTxt = (layers) => (layers || []).map((l) => `${L.ROLES[l.role] || l.role}${l.rule === 'IF' ? ' (kondisional)' : ''}`).join(' lalu ') || '—';
  const apTab = (phase, getL, setL) => ({
    init: (p, ch) => ({ layers: clone(getL(ch)), sample: clone(SAMPLE[phase] || {}) }),
    data: (S) => S.layers,
    html: (S, p, ch, ro) => approvalHtml(S, phase, p, ro),
    sideTop: phase === 'PAYOUT' ? null : (S, p, ch, ro) => approvalHtml(S, phase, p, ro, 'preview'),
    on: (p) => approvalOn(phase, p),
    save: (S) => (S.layers.length ? [] : ['Tambahkan minimal satu layer approval.']).concat(L.layersErrors(cleanLayers(S.layers, phase))),
    note: (S, p, ch) => `Rute: ${routeTxt(cleanLayers(S.layers, phase))}`,
    commit: (S, p, ch) => setL(ch, cleanLayers(S.layers, phase)),
  });

  // ---------------------------------------------------------------- langkah Fase Pendaftaran
  const TAB = {};
  const SET_LABEL = { ratio_s1: 'Rasio pencairan S1', min_yearly: 'Yearly % minimum', min_fr: 'Fixed rebate % minimum', min_sem: 'Semester % minimum' };
  TAB.settings = {
    init: (p, ch) => ({ s: clone(ch.settings) }),
    data: (S) => S.s,
    html: (S, p, ch, ro) => {
      const s = S.s; const FRon = L.FR(p);
      // mockup S8: Batas Minimum Rate 3 kolom; rasio pencairan semester (permintaan sebelumnya) di bawahnya
      const r1 = isFinite(s.ratio_s1) && s.ratio_s1 !== null ? s.ratio_s1 : NaN; const r2 = isFinite(r1) ? 100 - r1 : NaN; const bad = !(r1 > 0 && r2 > 0);
      const mins = [s.yearly && field('Yearly % minimum', pctIn('mY', s.min_yearly, 'data-inp="num" data-f="min_yearly"')), FRon && field(`${esc(L.frName(p))} % minimum`, pctIn('mF', s.min_fr, 'data-inp="num" data-f="min_fr"')), s.semester && field('Semester % minimum', pctIn('mS', s.min_sem, 'data-inp="num" data-f="min_sem"'))].filter(Boolean);
      return `<div class="cx-col"><h2 class="t-h4">Pengaturan</h2><span class="t-sm">Batas minimum rate untuk channel ini. Batas maksimum berasal dari Matriks Kelas.</span></div>
        <fieldset ${ro ? 'disabled' : ''} class="cx-col" style="gap:20px;border:0;padding:0;margin:0">
          <div class="cx-col"><h3 class="t-h5">Batas Minimum Rate</h3><span class="t-sm">Semua isian opsional. Kosong berarti tidak ada batas bawah.</span></div>
          <div class="cx-grid3" style="align-items:start">${mins.join('')}</div>
          ${s.semester ? `<div class="cx-col" style="gap:16px;border-top:1px solid #EBEBEB;padding-top:20px"><div class="cx-col"><h3 class="t-h5">Pencairan Semester</h3><span class="t-sm">Target dan pencairan semester toko dibagi dengan rasio ini.</span></div>
            <div class="cx-grid3" style="align-items:start"><label class="cx-field"><span class="cx-label">Rasio S1 · Jan – Jun</span><div class="cx-suffix"><input class="cx-in ${bad ? 'bad' : ''}" data-k="r1" data-chg="ratio" data-f="s1" inputmode="decimal" value="${nv(r1)}"><span>%</span></div></label>
              <label class="cx-field"><span class="cx-label">Rasio S2 · Jul – Des</span><div class="cx-suffix"><input class="cx-in ${bad ? 'bad' : ''}" data-k="r2" data-chg="ratio" data-f="s2" inputmode="decimal" value="${nv(r2)}"><span>%</span></div></label></div>
            ${bad ? '<span class="cx-err">S1 dan S2 harus di antara 0 dan 100%, jumlahnya 100%.</span>' : `<span class="cx-help">S1 ${nv(r1)}% : S2 ${nv(r2)}%. Isi salah satu, sisi lain menyesuaikan otomatis.</span>`}</div>` : ''}
        </fieldset>`;
    },
    on: () => ({ tg: (S, el) => { S.s[el.dataset.f] = !S.s[el.dataset.f]; }, num: (S, el) => { S.s[el.dataset.f] = numOrNull(el.value); },
      ratio: (S, el) => { const v = numOrNull(el.value); S.s.ratio_s1 = v === null ? null : el.dataset.f === 's1' ? v : 100 - v; } }),
    save: (S, p) => { const s = S.s; const e = [];
      if (s.semester && !(s.ratio_s1 > 0 && s.ratio_s1 < 100)) e.push('Rasio pencairan semester: S1 dan S2 harus di antara 0 dan 100%.');
      return e; },
    note: (S, p, ch) => { const a = ch.settings; const b = S.s; const v = (k, x) => (typeof x === 'boolean' ? (x ? 'aktif' : 'nonaktif') : x === null || x === undefined ? 'kosong' : nv(x) + '%');
      const d = Object.keys(SET_LABEL).filter((k) => a[k] !== b[k]).map((k) => `${SET_LABEL[k]}: ${v(k, a[k])} menjadi ${v(k, b[k])}`); return d.join('; ') || 'Menyimpan pengaturan'; },
    commit: (S, p, ch) => { ch.settings = clone(S.s); },
  };

  // ---- Matriks Kelas
  TAB.matrix = {
    init: (p, ch) => ({ m: clone(ch.matrix), g: (L.groupsOf(p)[0] || {}).id, dlg: null, imp: null, f: null, at: null }),
    data: (S) => S.m,
    html: (S, p, ch, ro) => {
      const FRon = L.FR(p); const s = ch.settings; const g = L.groupsOf(p).find((x) => x.id === S.g) || L.groupsOf(p)[0];
      if (!g) return '<span class="t-sm">Program belum punya group brand.</span>';
      const cls = S.m[g.id] || [];
      const errs = L.matrixErrors(p, Object.assign({}, ch, { matrix: S.m }));
      const gErrs = errs.filter((e) => e.startsWith(g.name));
      // mengikuti mockup S10: satu tabel per group brand (baris per tier), aksi + tambah tier / hapus kelas / hapus tier
      const inp = (w, attrs, v, lbl, bad) => (ro ? `<span class="t-body">${esc(v) || '—'}</span>` : `<input class="cx-in sm ${bad ? 'bad' : ''}" style="width:${w}px" ${attrs} value="${esc(v)}" aria-label="${lbl}">`);
      const rows = cls.flatMap((k, ci) => k.tiers.map((t, ti) => {
        const first = ti === 0; const last = ti === k.tiers.length - 1; const nx = k.tiers[ti + 1];
        const tot = (s.semester ? t.sem || 0 : 0) + (s.yearly ? t.yr || 0 : 0) + (FRon ? k.fr || 0 : 0);
        const badG = ti > 0 && isFinite(t.g) && t.g <= k.tiers[ti - 1].g;
        return `<tr>
          <td class="t-strong">${first ? esc(k.code) : ''}</td>
          <td>${first ? inp(116, `data-k="bmin${ci}" data-chg="mRp" data-f="bmin" data-c="${ci}" inputmode="numeric"`, rpTxt(k.bmin), `Baseline minimum kelas ${esc(k.code)}`, !isFinite(k.bmin) || k.bmin === null) : ''}</td>
          <td>${first ? (k.bmax === null && ci === cls.length - 1 ? '<span class="t-body">Tanpa batas atas</span>' : inp(116, `data-k="bmax${ci}" data-chg="mRp" data-f="bmax" data-c="${ci}" inputmode="numeric"`, rpTxt(k.bmax), `Baseline maksimum kelas ${esc(k.code)}`, false)) : ''}</td>
          ${FRon ? `<td>${first ? inp(80, `data-k="fr${ci}" data-chg="mNum" data-f="fr" data-c="${ci}" inputmode="decimal"`, nv(k.fr), `Fixed rebate persen kelas ${esc(k.code)}`, !isFinite(k.fr) || k.fr === null) : ''}</td>` : ''}
          <td class="t-strong">${ti + 1}</td>
          <td>${inp(80, `data-k="g${ci}_${ti}" data-chg="mTier" data-f="g" data-c="${ci}" data-t="${ti}" inputmode="decimal"`, nv(t.g), `Growth dari persen kelas ${esc(k.code)} tier ${ti + 1}`, badG)}</td>
          <td><span class="t-strong" style="color:#445560">${nx ? nv(nx.g) : 'Tanpa batas'}</span></td>
          ${s.semester ? `<td>${inp(80, `data-k="s${ci}_${ti}" data-chg="mTier" data-f="sem" data-c="${ci}" data-t="${ti}" inputmode="decimal"`, nv(t.sem), `Semester persen kelas ${esc(k.code)} tier ${ti + 1}`, false)}</td>` : ''}
          ${s.yearly ? `<td>${inp(80, `data-k="y${ci}_${ti}" data-chg="mTier" data-f="yr" data-c="${ci}" data-t="${ti}" inputmode="decimal"`, nv(t.yr), `Yearly persen kelas ${esc(k.code)} tier ${ti + 1}`, false)}</td>` : ''}
          <td><span class="t-strong" style="color:#445560">${fp(tot)}</span></td>
          ${ro ? '' : `<td><div class="cx-row" style="gap:4px;flex-wrap:nowrap">${last ? `<button type="button" class="cx-icon-btn" aria-label="Tambah tier pada Kelas ${esc(k.code)}" data-on="mTierOpen" data-c="${ci}">${ico.plus}</button>` : '<span style="display:inline-block;width:26px"></span>'}
            ${first ? `<button type="button" class="cx-icon-btn red" aria-label="Hapus Kelas ${esc(k.code)} beserta semua tier" data-on="mClsAsk" data-c="${ci}">${ico.trash}</button>` : `<button type="button" class="cx-icon-btn red" aria-label="Hapus tier ${ti + 1} Kelas ${esc(k.code)}" data-on="mTierAsk" data-c="${ci}" data-t="${ti}">${ico.trash}</button>`}</div></td>`}
        </tr>`; })).join('');
      const head = `<tr><th>Kelas</th><th>Baseline min</th><th>Baseline maks</th>${FRon ? '<th>Fixed rebate %</th>' : ''}<th>Tier</th><th>Growth dari %</th><th>Growth s/d %</th>${s.semester ? '<th>Semester %</th>' : ''}${s.yearly ? '<th>Yearly %</th>' : ''}<th>Total maks %</th>${ro ? '' : '<th>Aksi</th>'}</tr>`;
      // dialog
      let dlg = '';
      const F = S.f; const fin = (lbl, key, ph, extra = '') => `<label class="cx-field"><span class="cx-label">${lbl}</span><input class="cx-in" data-k="f_${key}" data-inp="fIn" data-f="${key}" placeholder="${ph}" value="${esc(F && F[key] !== undefined ? F[key] : '')}" ${extra}></label>`;
      const tierIn = (i) => `<div class="cx-grid3" style="align-items:start">${['g', 'sem', 'yr'].map((f, j) => `<label class="cx-field"><span class="cx-label">${['Growth dari %', 'Semester %', 'Yearly %'][j]}</span><input class="cx-in" data-k="ft${i}${f}" data-inp="fTier" data-i="${i}" data-f="${f}" placeholder="${j ? '0,00' : '0'}" value="${esc(F.tiers[i][f])}"></label>`).join('')}</div>`;
      if (S.dlg === 'addCls') dlg = modal('Tambah Kelas', `<div class="cx-col" style="gap:20px"><div style="display:grid;grid-template-columns:repeat(${FRon ? 4 : 3},minmax(0,1fr));gap:16px;align-items:start">
          ${fin('Kelas', 'code', 'Contoh: ' + String.fromCharCode(65 + cls.length))}${fin('Baseline min (Rp)', 'bmin', '0', 'inputmode="numeric"')}${fin('Baseline maks (Rp)', 'bmax', 'Opsional', 'inputmode="numeric"')}${FRon ? fin('Fixed rebate %', 'fr', '0,00', 'inputmode="decimal"') : ''}</div>
          <div class="cx-col" style="gap:12px;border-top:1px solid #EBEBEB;padding-top:16px">${F.tiers.map((t, i) => `<h3 class="t-h5">Tier ${i + 1}</h3>${tierIn(i)}`).join('')}
            <div><button type="button" class="cx-btn cx-t sm" data-on="fTierAdd">Tambah Tier</button></div></div>${F.err ? `<span class="cx-err">${esc(F.err)}</span>` : ''}</div>`,
        `<button type="button" class="cx-btn cx-t" data-on="closeDlg">Batal</button><button type="button" class="cx-btn cx-p" data-on="mClsAdd">Tambah Kelas</button>`, 'l');
      if (S.dlg === 'addTier') { const k = cls[S.at.c]; dlg = modal(`Tambah Tier ke Kelas ${k.code}`, `<div class="cx-col" style="gap:12px"><h3 class="t-h5">Tier ${k.tiers.length + 1}</h3>${tierIn(0)}${F.err ? `<span class="cx-err">${esc(F.err)}</span>` : ''}</div>`,
        `<button type="button" class="cx-btn cx-t" data-on="closeDlg">Batal</button><button type="button" class="cx-btn cx-p" data-on="mTierAdd">Tambah Tier</button>`); }
      if (S.dlg === 'delCls') { const k = cls[S.at.c]; dlg = modal(`Hapus Kelas ${k.code}?`, `<span class="t-body">Kelas ${esc(k.code)} beserta ${k.tiers.length} tier-nya dihapus dari matriks ${esc(g.name)}. Perubahan baru tersimpan setelah Anda menekan Simpan Matriks Kelas.</span>`,
        `<button type="button" class="cx-btn cx-t" data-on="closeDlg">Batal</button><button type="button" class="cx-btn cx-danger-p" data-on="mClsDel">Hapus Kelas</button>`); }
      if (S.dlg === 'delTier') { const k = cls[S.at.c]; dlg = modal(`Hapus tier ${S.at.t + 1} Kelas ${k.code}?`, `<span class="t-body">Tier ${S.at.t + 1} dihapus dari Kelas ${esc(k.code)} matriks ${esc(g.name)}. Perubahan baru tersimpan setelah Anda menekan Simpan Matriks Kelas.</span>`,
        `<button type="button" class="cx-btn cx-t" data-on="closeDlg">Batal</button><button type="button" class="cx-btn cx-danger-p" data-on="mTierDel">Hapus Tier</button>`); }
      return `<div class="cx-between" style="align-items:flex-start"><div class="cx-col"><div class="cx-row" style="gap:12px"><h2 class="t-h4">Matriks Kelas</h2>${errs.length ? tag('Matriks tidak valid', 'err') : tag('Matriks valid', 'ok')}</div>
          <span class="t-sm">Kelas toko dan tier rebate per group brand. Baseline dalam Rp, rata-rata per bulan.</span></div>
          <div class="cx-row"><button class="cx-btn cx-s" type="button" data-on="tpl">Unduh Template</button><button class="cx-btn cx-s" type="button" data-on="openImp" ${ro ? 'disabled' : ''}>Impor Excel</button></div></div>
        ${errs.length ? `<div class="cx-alert err"><span class="ic">!</span><div><b>${gErrs.length ? `${gErrs.length} masalah pada matriks ${esc(g.name)}` : `${errs.length} masalah pada matriks`}</b>${esc((gErrs.length ? gErrs : errs).slice(0, 4).map((e) => e.replace(g.name + ' ', '').replace(g.name + ': ', '')).join('. '))}${(gErrs.length || errs.length) > 4 ? ' …' : ''}.</div></div>` : ''}
        ${!FRon ? '<div class="cx-alert neutral"><span class="ic">i</span><div><b>Program ini tanpa fixed rebate</b>Kolom fixed rebate % tidak ditampilkan dan tidak ada di template impor. Total maksimum = semester % + yearly %.</div></div>' : ''}
        <div class="cx-tabs" role="tablist" aria-label="Group brand">${L.groupsOf(p).map((x) => { const n = errs.filter((e) => e.startsWith(x.name)).length; return `<button type="button" role="tab" class="cx-tab ${x.id === g.id ? 'on' : ''}" aria-selected="${x.id === g.id}" data-on="mGroup" data-g="${x.id}">${esc(x.name)}${n ? ` <span class="cx-badge">${n}</span>` : ''}</button>`; }).join('')}</div>
        <div class="cx-table mtx" data-keep-scroll><table><thead>${head}</thead><tbody>${rows || `<tr><td colspan="12" class="t-sm" style="text-align:center;padding:24px">Belum ada kelas untuk ${esc(g.name)}. Tambah kelas atau impor Excel.</td></tr>`}</tbody></table></div>
        ${ro ? '' : `<div><button type="button" class="cx-btn cx-s sm" data-on="mClsOpen">${ico.plus}Tambah Kelas</button></div>`}
        <span class="t-sm">Growth s/d (sampai dengan) dan Total maks dihitung otomatis. Growth dari harus naik pada tiap tier, dan batas baseline tidak boleh tumpang tindih atau bercelah.</span>
        ${S.dlg === 'imp' ? importDlg(S, p, ch) : dlg}`;
    },
    on: (p, ch) => {
      const K = (S, el) => S.m[S.g][Number(el.dataset.c)];
      const blankT = () => ({ g: '', sem: '', yr: '' });
      return {
        mGroup: (S, el) => { S.g = el.dataset.g; },
        mRp: (S, el) => { const n = L.rpNum(el.value); K(S, el)[el.dataset.f] = n ? n / 1e6 : null; },
        mNum: (S, el) => { K(S, el)[el.dataset.f] = numOrNull(el.value); },
        mTier: (S, el) => { K(S, el).tiers[Number(el.dataset.t)][el.dataset.f] = numOrNull(el.value); },
        fIn: (S, el) => { S.f[el.dataset.f] = el.value; },
        fTier: (S, el) => { S.f.tiers[Number(el.dataset.i)][el.dataset.f] = el.value; },
        fTierAdd: (S) => { S.f.tiers.push(blankT()); },
        mClsOpen: (S) => { const cls = S.m[S.g] || []; const last = cls[cls.length - 1]; S.f = { code: '', bmin: last && last.bmax !== null ? rpTxt(last.bmax) : '', bmax: '', fr: '', tiers: [blankT()] }; S.dlg = 'addCls'; },
        mClsAdd: (S) => { const f = S.f; const code = String(f.code || '').trim().toUpperCase(); const bmin = L.rpNum(f.bmin);
          const tiers = f.tiers.map((t) => ({ g: numOrNull(t.g), sem: numOrNull(t.sem), yr: numOrNull(t.yr) })).filter((t) => t.g !== null);
          if (!code || !bmin || !tiers.length) { f.err = 'Isi kelas, baseline min, dan minimal satu tier (growth dari).'; return; }
          const cls = S.m[S.g] = S.m[S.g] || []; const last = cls[cls.length - 1]; if (last && last.bmax === null) last.bmax = bmin / 1e6;
          cls.push({ code, bmin: bmin / 1e6, bmax: L.rpNum(f.bmax) ? L.rpNum(f.bmax) / 1e6 : null, fr: numOrNull(f.fr), tiers });
          cls.sort((a, b) => (a.bmin || 0) - (b.bmin || 0)); S.dlg = null; S.f = null; },
        mTierOpen: (S, el) => { S.at = { c: Number(el.dataset.c) }; S.f = { tiers: [blankT()] }; S.dlg = 'addTier'; },
        mTierAdd: (S) => { const t = S.f.tiers[0]; const g = numOrNull(t.g); if (g === null) { S.f.err = 'Growth dari wajib diisi.'; return; }
          S.m[S.g][S.at.c].tiers.push({ g, sem: numOrNull(t.sem), yr: numOrNull(t.yr) }); S.dlg = null; S.f = null; },
        mClsAsk: (S, el) => { S.at = { c: Number(el.dataset.c) }; S.dlg = 'delCls'; },
        mTierAsk: (S, el) => { S.at = { c: Number(el.dataset.c), t: Number(el.dataset.t) }; S.dlg = 'delTier'; },
        mClsDel: (S) => { S.m[S.g].splice(S.at.c, 1); S.dlg = null; },
        mTierDel: (S) => { S.m[S.g][S.at.c].tiers.splice(S.at.t, 1); S.dlg = null; },
        tpl: () => {
          const s = ch.settings; const rows = [['Group brand', 'Kelas', 'Baseline min (Rp)', 'Baseline maks (Rp)', 'Fixed rebate %', 'Tier', 'Growth dari %', 'Semester %', 'Yearly %']];
          for (const g of L.groupsOf(p)) for (const k of (ch.matrix[g.id] || [])) k.tiers.forEach((t, i) => rows.push([g.name, k.code, Math.round(k.bmin * 1e6), k.bmax === null ? '' : Math.round(k.bmax * 1e6), L.FR(p) ? k.fr : '', i + 1, t.g, s.semester ? t.sem : '', s.yearly ? t.yr : '']));
          if (rows.length === 1) for (const g of L.groupsOf(p)) rows.push([g.name, 'A', '', '', '', 1, '', '', '']);
          UI.download(`template-matriks-${ch.channel_code.toLowerCase()}.csv`, UI.toCsv(rows), 'text/csv'); return false;
        },
        openImp: (S) => { S.dlg = 'imp'; S.imp = null; },
        closeDlg: (S) => { S.dlg = null; S.imp = null; },
        impFile: (S, el) => {
          const f = el.files && el.files[0]; if (!f) return false;
          const rd = new FileReader(); rd.onload = () => { S.imp = parseMatrix(p, ch, UI.parseCsv(String(rd.result)), f); if (L._chPaint) L._chPaint(); }; rd.readAsText(f); return false;
        },
        impReset: (S) => { S.imp = null; },
        impGo: (S) => { Object.assign(S.m, clone(S.imp.matrix)); S.impNote = `Mengimpor matriks ${S.imp.names.join(', ')} (${S.imp.total} baris)`; S.dlg = null; S.imp = null; },
      };
    },
    save: (S, p, ch) => L.matrixErrors(p, Object.assign({}, ch, { matrix: S.m })),
    softSave: true,
    note: (S, p, ch) => { if (S.impNote) return S.impNote; const ch2 = L.groupsOf(p).filter((g) => JSON.stringify(ch.matrix[g.id] || []) !== JSON.stringify(S.m[g.id] || [])).map((g) => g.name); return ch2.length ? `Mengubah matriks ${ch2.join(', ')}` : 'Menyimpan matriks'; },
    commit: (S, p, ch) => { ch.matrix = clone(S.m); delete S.impNote; },
  };
  function parseMatrix(p, ch, rows, file) {
    const out = { file: file.name, size: Math.round(file.size / 1024) || 1, total: 0, bad: [], matrix: {}, names: [] };
    const body = rows.slice(1).filter((r) => r.some((c) => String(c || '').trim())); out.total = body.length;
    const byName = Object.fromEntries(L.groupsOf(p).map((g) => [g.name.toLowerCase(), g]));
    const tmp = {};
    const rp = (v) => { const n = L.rpNum(v); return String(v || '').trim() === '' ? null : n / 1e6; };
    body.forEach((r, i) => {
      const line = i + 2; const [gname, code, bmin, bmax, frp, tier, g, sem, yr] = r;
      const grp = byName[String(gname || '').toLowerCase()];
      const problem = (msg) => out.bad.push({ line, data: `${gname || '?'} · ${code || '?'} · tier ${tier || '?'}`, msg });
      if (!grp) return problem(`Group brand "${gname}" tidak ada di program`);
      if (!code) return problem('Kelas kosong');
      if (rp(bmin) === null) return problem('Baseline min kosong');
      if (numOrNull(g) === null) return problem('Growth dari kosong / bukan angka');
      const cls = (tmp[grp.id] = tmp[grp.id] || []); let k = cls.find((x) => x.code === String(code).toUpperCase());
      if (!k) { k = { code: String(code).toUpperCase(), bmin: rp(bmin), bmax: rp(bmax), fr: numOrNull(frp), tiers: [] }; cls.push(k); }
      else if (k.bmin !== rp(bmin) || k.bmax !== rp(bmax) || k.fr !== numOrNull(frp)) return problem('Kolom kelas (baseline, fixed rebate %) berbeda dengan baris lain kelas yang sama');
      k.tiers.push({ g: numOrNull(g), sem: numOrNull(sem), yr: numOrNull(yr), _no: Number(tier) || k.tiers.length + 1 });
    });
    for (const id of Object.keys(tmp)) { tmp[id].sort((a, b) => a.bmin - b.bmin); tmp[id].forEach((k) => { k.tiers.sort((a, b) => a._no - b._no); k.tiers.forEach((t) => delete t._no); }); }
    const merged = Object.assign(clone(ch.matrix), tmp);
    const names = Object.keys(tmp).map((id) => L.groupsOf(p).find((g) => g.id === id).name);
    L.matrixErrors(p, Object.assign({}, ch, { matrix: merged })).filter((e) => names.some((n) => e.startsWith(n))).forEach((m) => out.bad.push({ line: '—', data: 'Matriks', msg: m }));
    out.matrix = tmp; out.names = names;
    return out;
  }
  function importDlg(S, p) {
    const im = S.imp;
    const step = (n, title, desc, inner) => `<div class="cx-row" style="flex-wrap:nowrap;align-items:flex-start;padding:16px;border-radius:8px;background:#F8F9FD"><span class="cx-numdot">${n}</span>
      <div class="cx-col" style="gap:10px;flex:1;min-width:0"><div class="cx-col" style="gap:2px"><span class="t-strong">${title}</span><span class="t-sm">${desc}</span></div>${inner}</div></div>`;
    const res = im ? `<div class="cx-between" style="padding:10px 12px;border:1px solid #D6D6D6;border-radius:4px;background:#fff"><span class="t-sm"><b>${esc(im.file)}</b> · ${im.size} KB</span><button type="button" class="cx-link" data-on="impReset">Ganti berkas</button></div>
      ${im.bad.length ? `<div class="cx-alert err"><span class="ic">!</span><div><b>${im.bad.length} masalah ditemukan</b>Perbaiki baris berikut lalu unggah ulang. Impor hanya berjalan jika semua baris valid.<ul>${im.bad.slice(0, 8).map((b) => `<li>Baris ${b.line} · ${esc(b.data)}: ${esc(b.msg)}</li>`).join('')}</ul></div></div>`
        : `<div class="cx-alert ok"><span class="ic">✓</span><div><b>${im.total} baris valid</b>Matriks ${esc(im.names.join(', '))} akan diganti.</div></div>`}`
      : '<label class="cx-drop" style="background:#fff"><span class="t-strong">Pilih berkas template yang sudah diisi</span><span class="t-sm">Format .csv (simpan dari Excel sebagai CSV)</span><input type="file" accept=".csv,text/csv" data-chg="impFile" style="max-width:240px"></label>';
    return modal('Impor Matriks Kelas', step(1, 'Unduh template', `Kolom: Group brand, Kelas, Baseline min, Baseline maks, ${L.FR(p) ? 'Fixed rebate %, ' : ''}Tier, Growth dari %, Semester %, Yearly %.`, '<button type="button" class="cx-btn cx-s" style="align-self:flex-start" data-on="tpl">Unduh Template</button>')
      + step(2, 'Unggah berkas terisi', 'Berkas langsung divalidasi setelah diunggah.', res),
      `<button type="button" class="cx-btn cx-t" data-on="closeDlg">Batal</button><button type="button" class="cx-btn cx-p" data-on="impGo" ${im && !im.bad.length ? '' : 'disabled'}>Impor</button>`, 'l');
  }

  // ---- Fixed Rebate Detail
  // master pilihan (mockup S11): objek sewa dipilih dari master; jenis aktivitas boleh ditambah baru
  const RENT_MASTER = ['Backwall', 'Clipstrip', 'End gondola (non category)', 'End gondola face care', 'End gondola shampoo', 'Floor Display', 'Floor standing unit (FSU)', 'Gate', 'Island counter', 'Meja Kasir', 'Neon sign', 'Pilar', 'Regular shelving face care', 'Regular shelving shampoo', 'Shop sign/ board', 'Vitrin + backwall', 'Vitrin + Backwall + Regular Shelving', 'Vitrin/ etalase', 'Wing gondola'];
  const ACT_MASTER = ['Social Buzz', 'CRM', 'Relevant Beauty Lifestyle', 'Beauty class', 'In-store event', 'Sampling'];
  TAB.fr = {
    init: (p, ch) => ({ f: clone(ch.fr), open: null, q: '' }),
    data: (S) => S.f,
    html: (S, p, ch, ro) => {
      const meta = [['rent', 'Visibility Rent', 'Objek sewa, nilai (Rp), dan periode. Nilai selalu wajib.', 'Objek sewa', RENT_MASTER, false, 'Cari dan pilih objek sewa', 'Cari objek sewa', 'Tidak ada objek sewa yang cocok.'],
        ['act', 'Aktivitas', 'Jenis aktivitas dan periode. CBD memilih bernilai (Rp) atau hanya teks.', 'Jenis aktivitas', ACT_MASTER, true, 'Cari, pilih, atau tambah jenis aktivitas', 'Cari atau ketik jenis aktivitas baru', 'Tidak ada jenis aktivitas yang cocok.']];
      const head = (k, title, desc) => `<div class="cx-between" style="align-items:flex-start;flex-wrap:nowrap"><div class="cx-col"><h3 class="t-h5">${title}</h3><span class="t-sm">${desc}</span></div>
        <div class="cx-row" style="flex-wrap:nowrap;gap:12px"><span class="t-strong">Tampil</span>${sw(S.f[k].on, `data-on="frTg" data-key="${k}" aria-label="Tampilkan ${title} di form pendaftaran"`)}</div></div>`;
      const cards = meta.map(([k, title, desc, lbl, master, allowNew, trigger, search, noMatch]) => { const x = S.f[k];
        const options = master.concat(x.items.filter((it) => !master.includes(it)));
        const open = S.open === k && !ro; const raw = S.q.trim(); const q = raw.toLowerCase();
        const found = options.filter((o) => !q || o.toLowerCase().includes(q));
        const canAdd = allowNew && raw && !options.some((o) => o.toLowerCase() === q);
        const pick = `<div class="cx-pick">${open ? '<div class="cx-pick-bg" data-on="frClose"></div>' : ''}
          <button type="button" class="cx-pick-btn" aria-haspopup="listbox" aria-expanded="${open}" data-on="frOpen" data-key="${k}"><span class="ic">${ICO_SEARCH}</span><span class="tx">${trigger}</span><span class="ic">${open ? ICO_UP : ICO_DOWN}</span></button>
          ${open ? `<div class="cx-pick-pop"><input class="cx-in md" data-k="frq" data-inp="frQ" placeholder="${search}" aria-label="${search}" value="${esc(S.q)}">
            <span class="t-sm" style="padding:0 4px">${x.items.length} dari ${options.length} dipilih</span>
            <div role="listbox" aria-multiselectable="true" aria-label="${lbl}" class="cx-pick-list">${found.map((o) => `<div class="cx-pick-opt" role="option" aria-selected="${x.items.includes(o)}" tabindex="0" data-on="frPick" data-key="${k}" data-v="${esc(o)}"><input type="checkbox" tabindex="-1" ${x.items.includes(o) ? 'checked' : ''} style="pointer-events:none"><span class="t-body">${esc(o)}</span></div>`).join('')}
              ${!found.length && !canAdd ? `<span class="t-sm" style="padding:12px 10px">${noMatch}</span>` : ''}
              ${canAdd ? `<button type="button" class="cx-pick-opt add" data-on="frAdd" data-key="${k}">${ico.plus}<span class="t-body" style="font-weight:700;color:#304DDE">Tambah "${esc(raw)}" sebagai jenis aktivitas baru</span></button>` : ''}</div></div>` : ''}</div>`;
        return `<div class="cx-sub" style="gap:16px">${head(k, title, desc)}
          ${x.on ? `<span class="t-strong">${lbl} · ${x.items.length} pilihan</span><div class="cx-row" style="gap:8px">${x.items.map((it, j) => `<span class="cx-pill sq">${esc(it)}<button type="button" aria-label="Hapus ${esc(it)}" data-on="frDel" data-key="${k}" data-j="${j}">${ico.x}</button></span>`).join('')}</div>${ro ? '' : pick}`
          : '<span class="t-sm">Tidak tampil di form pendaftaran. Daftar pilihan tetap tersimpan.</span>'}</div>`; }).join('');
      return `<div class="cx-col"><h2 class="t-h4">Fixed Rebate Detail · ${esc(L.frName(p))}</h2><span class="t-sm">Bagian dan pilihan yang tampil di form pendaftaran CBD. Nilai Visibility Rent selalu wajib diisi CBD.</span></div>
        <fieldset ${ro ? 'disabled' : ''} class="cx-col" style="gap:16px;border:0;padding:0;margin:0">${cards}<div class="cx-sub">${head('oth', 'Lainnya', 'Baris bebas yang diisi CBD, bernilai (Rp) atau hanya teks.')}</div></fieldset>`;
    },
    on: () => ({
      frTg: (S, el) => { S.f[el.dataset.key].on = !S.f[el.dataset.key].on; },
      frDel: (S, el) => { S.f[el.dataset.key].items.splice(Number(el.dataset.j), 1); },
      frOpen: (S, el) => { S.open = S.open === el.dataset.key ? null : el.dataset.key; S.q = ''; },
      frClose: (S) => { S.open = null; S.q = ''; },
      frQ: (S, el) => { S.q = el.value; return true; },
      frPick: (S, el) => { const it = S.f[el.dataset.key].items; const v = el.dataset.v; const i = it.indexOf(v); if (i >= 0) it.splice(i, 1); else it.push(v); },
      frAdd: (S, el) => { const k = el.dataset.key; const v = S.q.trim(); if (v && !S.f[k].items.some((x) => x.toLowerCase() === v.toLowerCase())) { S.f[k].items.push(v); S.q = ''; } },
    }),
    save: (S) => { const e = []; for (const k of ['rent', 'act']) if (S.f[k].on && !S.f[k].items.length) e.push(`${k === 'rent' ? 'Visibility Rent' : 'Aktivitas'}: tambahkan minimal satu pilihan.`); return e; },
    note: (S, p, ch) => { const d = []; const nm = { rent: 'Visibility Rent', act: 'Aktivitas', oth: 'Lainnya' };
      for (const k of ['rent', 'act']) { const a = ch.fr[k].items; const b = S.f[k].items; b.filter((x) => !a.includes(x)).forEach((x) => d.push(`Menambah pilihan ${nm[k]} "${x}"`)); a.filter((x) => !b.includes(x)).forEach((x) => d.push(`Menghapus pilihan ${nm[k]} "${x}"`)); }
      for (const k of ['rent', 'act', 'oth']) if (ch.fr[k].on !== S.f[k].on) d.push(`${nm[k]} ${S.f[k].on ? 'ditampilkan' : 'disembunyikan'}`);
      return d.join('; ') || 'Menyimpan Fixed Rebate Detail'; },
    commit: (S, p, ch) => { ch.fr = clone(S.f); },
  };

  TAB.approval = apTab('REGISTRATION', (ch) => ch.layers.REGISTRATION, (ch, v) => { ch.layers.REGISTRATION = v; });

  // ---- MOU dan Dokumen
  const PLACEHOLDERS = [['{program.name}', 'Nama program'], ['{program.period}', 'Periode program'], ['{mou.number}', 'Nomor MOU otomatis'], ['{date.generated}', 'Tanggal MOU dibuat'],
    ['{store.name}', 'Nama customer atau group'], ['{store.code}', 'Kode customer atau group'], ['{store.address}', 'Alamat customer'], ['{group.name}', 'Channel'],
    ['{total.target}', 'Total target semua group brand'], ['{table.rebate}', 'Tabel group brand: kelas, target, semester %, yearly %, fixed rebate %'],
    ['{table.fixedRebate}', 'Tabel Fixed Rebate Detail: visibility rent, aktivitas, lainnya'], ['{signer.store}', 'Penanda tangan toko'], ['{signer.paragon}', 'Penanda tangan Paragon (CBD)']];
  L.PLACEHOLDERS = PLACEHOLDERS;
  function mouPreview(p, ch, sample, data) {
    const d = sample ? Object.assign({ program: p.name.toUpperCase(), number: 'MOU/LP2027/CS/0412', date: '12 Januari 2027', store: 'Cantik Kosmetik', code: '148795-000', address: 'Jl. Riau No. 45, Pekanbaru',
      period: L.periodTxt(p.period_start, p.period_end), signer: 'Budi Santoso', cbd: 'Rina Wulandari (CBD)',
      rows: [['Wardah', 'B', 'Rp 3.603.600.000', '0,75%', '1,25%', '1,50%'], ['Emina', 'A', 'Rp 568.371.000', '0,50%', '1,00%', '1,50%']],
      fr: 'Wardah · Visibility Rent: Gondola brand, Rp 30.000.000, Jan–Des.' }, data || {})
      : { program: '{program.name}', number: '{mou.number}', date: '{date.generated}', store: '{store.name}', code: '{store.code}', address: '{store.address}', period: '{program.period}', signer: '{signer.store}', cbd: '{signer.paragon}' };
    const FRon = L.FR(p);
    return `<div class="doc"><div style="text-align:center;font-weight:700;font-size:13px">PERJANJIAN KERJA SAMA<br>${esc(d.program)}</div><div>Nomor: ${esc(d.number)}</div>
      <div>Pada tanggal ${esc(d.date)}, yang bertanda tangan di bawah ini, <b>${esc(d.store)}</b> (${esc(d.code)}), beralamat di ${esc(d.address)}, selanjutnya disebut <b>Toko</b>, sepakat mengikuti program untuk periode ${esc(d.period)}.</div>
      <div style="font-weight:700">Lampiran 1 — Target dan Rebate</div>
      ${sample ? `<table><tr><th>Group brand</th><th>Kelas</th><th>Target / tahun</th><th>Semester</th><th>Yearly</th>${FRon ? `<th>${esc(L.frName(p))}</th>` : ''}</tr>${d.rows.map((r) => `<tr>${r.slice(0, FRon ? 6 : 5).map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</table>` : '<span class="ph">{table.rebate}</span>'}
      ${FRon ? `<div style="font-weight:700">Lampiran 2 — ${esc(L.frName(p))} Detail</div>${sample ? `<div>${esc(d.fr)}</div>` : '<span class="ph">{table.fixedRebate}</span>'}` : ''}
      <div style="display:flex;justify-content:space-between;gap:16px;margin-top:12px"><span>Toko,<br><br>${esc(d.signer)}</span><span style="text-align:right">PT Paragon,<br><br>${esc(d.cbd)}</span></div></div>`;
  }
  L.mouPreview = mouPreview;
  const lastRev = (ch, S) => { const all = ch.mou.revisions.concat(S ? S.newRevs : []); return all[all.length - 1] || null; };
  TAB.mou = {
    init: (p, ch) => ({ docs: clone(ch.mou.docs), reviewer: reviewerOf(ch), newRevs: [] }),
    data: (S) => ({ d: S.docs, r: S.reviewer, n: S.newRevs }),
    html: (S, p, ch, ro) => {
      const last = lastRev(ch, S);
      return `<div class="cx-col"><h2 class="t-h4">MOU dan Dokumen</h2><span class="t-sm">Template MOU, dokumen wajib, dan role yang memeriksa dokumen untuk channel ini.</span></div>
        <fieldset ${ro ? 'disabled' : ''} class="cx-grid2" style="gap:24px;align-items:start;border:0;padding:0;margin:0">
          <div class="cx-col" style="gap:24px">
            <div class="cx-sub" style="gap:16px"><h3 class="t-h5">Template MOU</h3>
              ${last ? `<div class="cx-soft cx-between" style="flex-wrap:nowrap;align-items:center"><div class="cx-col"><span class="t-strong" style="overflow-wrap:anywhere">${esc(last.file)}</span><span class="t-sm">Revisi ${last.no} · diunggah ${L.dateTxt(last.at)} oleh ${esc(last.by)}</span></div>${S.newRevs.length ? tag('Belum disimpan', 'warn') : tag('Revisi aktif', 'ok')}</div>`
                : '<div class="cx-soft"><span class="t-strong">Belum ada template</span><span class="t-sm">Unggah berkas .docx yang memuat placeholder.</span></div>'}
              <div class="cx-row"><label class="cx-btn cx-s" style="margin:0">Unggah Revisi Baru<input type="file" accept=".docx" data-chg="mouUp" hidden></label>${last ? '<button class="cx-btn cx-s" type="button" data-on="mouDl">Unduh</button>' : ''}</div>
              <span class="t-sm">Setiap unggahan menjadi revisi baru. Berkas harus .docx.</span></div>
            <div class="cx-sub" style="gap:0"><h3 class="t-h5" style="padding-bottom:16px">Dokumen Wajib</h3>
              ${S.docs.map((d, i) => `<div class="cx-row" style="flex-wrap:nowrap;padding:10px 0;border-top:1px solid #EBEBEB">
                <input class="cx-in md" style="flex:1" data-k="dn${i}" data-inp="docName" data-i="${i}" value="${esc(d.name)}" aria-label="Nama dokumen ${i + 1}" ${d.locked ? 'readonly' : ''}>
                <div class="cx-row" style="flex-wrap:nowrap;gap:8px;width:118px">${d.locked ? `${sw(true, 'disabled aria-label="Selalu wajib"')}<span class="t-sm">Selalu wajib</span>` : `${sw(d.req, `data-on="docReq" data-i="${i}" aria-label="Wajib"`)}<span class="t-sm">${d.req ? 'Wajib' : 'Opsional'}</span>`}</div>
                <button type="button" class="cx-icon-btn" aria-label="Hapus dokumen" data-on="docDel" data-i="${i}" ${d.locked ? 'disabled' : ''}>${ico.x}</button></div>`).join('')}
              <button type="button" class="cx-btn cx-s" style="align-self:flex-start;margin-top:12px" data-on="docAdd">Tambah Dokumen</button></div>
            <div class="cx-sub"><h3 class="t-h5">Reviewer Dokumen</h3>${field('Role reviewer', `<select class="cx-in" data-chg="rev">${Object.entries(REVIEWERS).map(([k, v]) => `<option value="${k}" ${S.reviewer === k ? 'selected' : ''}>${v}</option>`).join('')}</select>`)}
              <span class="t-sm">MoU dibuat dan berkas diunggah Admin Sales DC, lalu diperiksa reviewer ini.</span></div></div>
          <div class="cx-sub"><h3 class="t-h5">Placeholder yang Tersedia</h3><span class="t-sm">Tulis persis seperti di bawah di dalam berkas .docx. Placeholder lain ditolak.</span>
            <div class="cx-row" style="gap:8px">${PLACEHOLDERS.filter(([t]) => t !== '{table.fixedRebate}' || L.FR(p)).map(([t, d]) => `<span class="cx-tag plain" title="${esc(d)}" style="font-weight:400">${t}</span>`).join('')}</div></div>
        </fieldset>`;
    },
    on: (p, ch) => ({
      mouUp: (S, el) => { const f = el.files && el.files[0]; if (!f) return false; if (!/\.docx$/i.test(f.name)) { flash('danger', 'Berkas template harus .docx.'); UI.render(); return false; }
        const prev = lastRev(ch, S); S.newRevs.push({ no: (prev ? prev.no : 0) + 1, file: f.name, note: '', by: UI.currentUser().name, at: L.now() }); },
      mouDl: () => { const last = ch.mou.revisions[ch.mou.revisions.length - 1]; const html = `<html><head><meta charset="utf-8"></head><body>${mouPreview(p, ch, false)}</body></html>`;
        UI.download(((last && last.file) || 'template-mou').replace(/\.docx$/i, '') + '.doc', html, 'application/msword'); return false; },
      docName: (S, el) => { S.docs[Number(el.dataset.i)].name = el.value; },
      docReq: (S, el) => { const d = S.docs[Number(el.dataset.i)]; d.req = !d.req; },
      docDel: (S, el) => { S.docs.splice(Number(el.dataset.i), 1); },
      docAdd: (S) => { S.docs.push({ name: '', req: true }); },
      rev: (S, el) => { S.reviewer = el.value; },
    }),
    save: (S, p, ch) => { const e = []; if (!lastRev(ch, S)) e.push('Unggah template MOU (.docx).');
      if (S.docs.some((d) => !d.name.trim())) e.push('Nama dokumen wajib diisi.');
      const n = S.docs.map((d) => d.name.trim().toLowerCase()); if (n.some((x, i) => x && n.indexOf(x) !== i)) e.push('Nama dokumen tidak boleh sama.');
      return e; },
    note: (S, p, ch) => { const d = []; S.newRevs.forEach((r) => d.push(`Mengunggah template MOU revisi ${r.no}${r.no > 1 ? ` (sebelumnya revisi ${r.no - 1})` : ''}`));
      if (JSON.stringify(ch.mou.docs) !== JSON.stringify(S.docs)) d.push('Mengubah dokumen wajib'); if (reviewerOf(ch) !== S.reviewer) d.push(`Reviewer dokumen: ${REVIEWERS[S.reviewer]}`); return d.join('; ') || 'Menyimpan MOU dan dokumen'; },
    commit: (S, p, ch) => { ch.mou.revisions.push(...S.newRevs); ch.mou.docs = S.docs.map((d) => Object.assign({}, d, { name: d.name.trim() })); ch.mou.reviewer = S.reviewer; S.newRevs = []; },
  };

  // ---- Tinjau dan Publikasikan (Pendaftaran)
  const runningRegs = (ch) => L.regs().filter((r) => r.channel_id === ch.id && !['NEW', 'REGISTERED', 'CANCELLED'].includes(r.status)).length;
  function summaryOf(p, ch) {
    const s = ch.settings; const gs = L.groupsOf(p); const last = ch.mou.revisions[ch.mou.revisions.length - 1];
    const mech = [s.semester && 'semester', s.yearly && 'yearly'].filter(Boolean);
    const clsN = [...new Set(gs.map((g) => (ch.matrix[g.id] || []).length))];
    const tierN = [...new Set(gs.flatMap((g) => (ch.matrix[g.id] || []).map((k) => k.tiers.length)))];
    const frParts = [ch.fr.rent.on && `Visibility Rent ${ch.fr.rent.items.length} pilihan`, ch.fr.act.on && `Aktivitas ${ch.fr.act.items.length} pilihan`, ch.fr.oth.on && 'Lainnya'].filter(Boolean);
    const req = ch.mou.docs.filter((d) => d.req);
    return {
      settings: (() => { const r = L.ratioOf(ch); const mins = [s.min_yearly, s.min_fr, s.min_sem].some((x) => x !== null && x !== undefined && isFinite(x)); const t = `${s.semester ? `Rasio pencairan semester ${nv(r.s1)} : ${nv(r.s2)}` : 'Tanpa rebate semester'}, batas minimum rate ${mins ? 'terisi' : 'kosong'}`; return [t, t.replace(', batas', '; batas')]; })(),
      matrix: [`${gs.length} group brand, ${clsN.length === 1 ? clsN[0] : clsN.join('–')} kelas dan ${tierN.length === 1 ? tierN[0] : tierN.join('–')} tier per kelas`, `${gs.map((g) => g.name).join(', ')}: ${clsN.length === 1 ? clsN[0] : clsN.join('–')} kelas per group brand`],
      fr: [frParts.join(', ') || 'Semua bagian disembunyikan', frParts.length ? [ch.fr.rent.on && 'Visibility Rent', ch.fr.act.on && 'Aktivitas', ch.fr.oth.on && 'Lainnya'].filter(Boolean).join(', ') + ' tampil' : 'Tidak ada bagian yang tampil'],
      approval: [routeTxt(ch.layers.REGISTRATION), (ch.layers.REGISTRATION || []).map((l) => `${L.ROLES[l.role] || l.role}${l.rule === 'IF' ? ' (jika kondisi terpenuhi)' : ''}`).join(' lalu ') || '—'],
      mou: [`${last ? `Template revisi ${last.no}` : 'Belum ada template'}, ${req.length} dokumen wajib, reviewer ${REVIEWERS[reviewerOf(ch)]}`, `${last ? `Template revisi ${last.no}` : 'Belum ada template'}; ${req.map((d) => d.name).join(', ')}`],
    };
  }
  TAB.review = {
    html: (S, p, ch) => {
      const comp = L.completeness(p, ch); const sm = summaryOf(p, ch); const pub = ch.reg_status === 'PUBLISHED'; const cancel = ch.reg_status === 'CANCELLED';
      const open = comp.tabs.filter((t) => !t.ok); const ready = !open.length;
      const st = pub ? tag('Pendaftaran dibuka', 'ok') : cancel ? tag('Dibatalkan', 'err') : ready ? tag('Siap dipublikasikan', 'info') : tag('Belum siap', 'warn');
      const alert = pub ? `<div class="cx-alert blue"><span class="ic">i</span><div><b>Pendaftaran dibuka sejak ${X.dt(ch.reg_published_at)}</b>CBD dapat mendaftarkan toko ke channel ini. Setup terkunci, kecuali MOU dan dokumen. Channel tetap Draft sampai Fase Pencairan juga dipublikasikan.</div></div>`
        : cancel ? `<div class="cx-alert err"><span class="ic">!</span><div><b>Pendaftaran dibatalkan ${X.dt(ch.reg_cancelled_at)}</b>Pendaftaran baru ditutup permanen. Pendaftaran yang sudah berjalan tetap dilanjutkan.</div></div>`
        : open.length ? `<div class="cx-alert warn"><span class="ic">!</span><div><b>${open.length} langkah belum lengkap</b>Lengkapi ${open.map((t) => t.label).join(' dan ')} sebelum Pendaftaran dapat dipublikasikan.</div></div>`
        : '<div class="cx-alert ok"><span class="ic">✓</span><div><b>Semua langkah lengkap</b>Tinjau ringkasan di bawah, lalu publikasikan Fase Pendaftaran.</div></div>';
      const locked = ch.reg_status !== 'DRAFT';
      return `<div class="cx-between" style="align-items:flex-start"><div class="cx-col"><h2 class="t-h4">Tinjau dan Publikasikan</h2><span class="t-sm">Periksa kesiapan dan ringkasan setup sebelum membuka Fase Pendaftaran untuk CBD.</span></div>${st}</div>${alert}
        <div class="cx-grid2" style="align-items:start">
          <div class="cx-sub" style="gap:0"><h3 class="t-h5" style="padding-bottom:16px">Kesiapan Setup</h3>${comp.tabs.map((t) => `<div class="cx-row" style="flex-wrap:nowrap;padding:14px 0;border-top:1px solid #EBEBEB">
            <div class="cx-col" style="flex:1"><span class="t-strong">${esc(t.label)}</span><span class="t-sm">${esc(sm[t.k][0])}</span></div>${t.ok ? tag('Lengkap', 'ok') : tag('Belum lengkap', 'warn')}
            <a class="cx-btn cx-t sm" href="#/setup/${p.id}/ch/${ch.id}/${t.k}">${locked && t.k !== 'mou' ? 'Lihat' : t.ok ? 'Ubah' : 'Lengkapi'}</a></div>`).join('')}</div>
          <div class="cx-sub" style="gap:0"><h3 class="t-h5" style="padding-bottom:16px">Ringkasan Setup</h3>
            ${[['Pengaturan', sm.settings[1]], ['Matriks Kelas', sm.matrix[1]], L.FR(p) && ['Fixed Rebate Detail', sm.fr[1]], ['Layer Approval', sm.approval[1]], ['MOU dan Dokumen', sm.mou[1]], ['Reviewer dokumen', REVIEWERS[reviewerOf(ch)]]].filter(Boolean)
              .map(([k, v]) => `<div class="cx-kv"><span class="t-sm-b">${k}</span><span class="t-body">${esc(v)}</span></div>`).join('')}</div></div>`;
    },
    side: (S, p, ch) => {
      const ready = L.completeness(p, ch).tabs.every((t) => t.ok); const closed = L.programClosed(p);
      if (ch.reg_status === 'PUBLISHED') return `<span class="t-sm">${runningRegs(ch)} pendaftaran toko sedang berjalan. Pembatalan menutup pendaftaran baru dan tidak dapat dibuka kembali.</span><hr class="cx-hr"><button type="button" class="cx-btn cx-danger lg full" data-on="askCancel" ${closed ? 'disabled' : ''}>Batalkan Pendaftaran</button>`;
      if (ch.reg_status === 'CANCELLED') return '<span class="t-sm">Pendaftaran sudah dibatalkan dan tidak dapat dibuka kembali.</span>';
      return `<span class="t-sm">Publikasikan aktif setelah semua langkah lengkap.</span><hr class="cx-hr"><button type="button" class="cx-btn cx-p lg full" data-on="askPub" ${ready && !closed ? '' : 'disabled'}>Publikasikan Pendaftaran</button>`;
    },
  };

  // ---------------------------------------------------------------- langkah Fase Pencairan
  TAB['payout-rules'] = {
    html: () => `<div class="cx-col"><h2 class="t-h4">Aturan Pencairan</h2><span class="t-sm">Syarat yang dicek sebelum rebate dicairkan.</span></div>
      <div class="cx-alert blue"><span class="ic">i</span><div><b>Disiapkan di fase berikutnya</b>Aturan Pencairan dan kondisinya dibahas di fase berikutnya. Langkah ini tidak menghalangi publikasi Fase Pencairan.</div></div>`,
    side: () => '<span class="t-sm">Langkah ini belum perlu diisi.</span>',
  };
  TAB['payout-approval'] = apTab('PAYOUT', (ch) => ch.layers.PAYOUT || [], (ch, v) => { ch.layers.PAYOUT = v; });
  const payReady = (ch) => !!ch.saved.payout_approval && (ch.layers.PAYOUT || []).length > 0;
  TAB['payout-review'] = {
    html: (S, p, ch) => {
      const pub = ch.pay_status === 'PUBLISHED'; const ok = payReady(ch);
      return `<div class="cx-between" style="align-items:flex-start"><div class="cx-col"><h2 class="t-h4">Tinjau dan Publikasikan</h2><span class="t-sm">Periksa setup Fase Pencairan sebelum dipublikasikan.</span></div>${pub ? tag('Dipublikasikan', 'ok') : ok ? tag('Siap dipublikasikan', 'info') : tag('Belum siap', 'warn')}</div>
        ${pub ? `<div class="cx-alert ok"><span class="ic">✓</span><div><b>Fase Pencairan dipublikasikan ${X.dt(ch.pay_published_at)}</b>Setup Fase Pencairan terkunci.</div></div>` : ok ? '' : '<div class="cx-alert warn"><span class="ic">!</span><div><b>1 langkah belum lengkap</b>Lengkapi Layer Approval sebelum Fase Pencairan dapat dipublikasikan.</div></div>'}
        <div class="cx-sub" style="gap:0"><h3 class="t-h5" style="padding-bottom:16px">Kesiapan Setup</h3>
          <div class="cx-row" style="flex-wrap:nowrap;padding:14px 0;border-top:1px solid #EBEBEB"><div class="cx-col" style="flex:1"><span class="t-strong">Aturan Pencairan</span><span class="t-sm">Disiapkan di fase berikutnya</span></div>${tag('Fase berikutnya')}</div>
          <div class="cx-row" style="flex-wrap:nowrap;padding:14px 0;border-top:1px solid #EBEBEB"><div class="cx-col" style="flex:1"><span class="t-strong">Layer Approval</span><span class="t-sm">${esc(routeTxt(ch.layers.PAYOUT))}</span></div>${ok ? tag('Lengkap', 'ok') : tag('Belum lengkap', 'warn')}
            <a class="cx-btn cx-t sm" href="#/setup/${p.id}/ch/${ch.id}/payout-approval">${pub ? 'Lihat' : ok ? 'Ubah' : 'Lengkapi'}</a></div></div>`;
    },
    side: (S, p, ch) => (ch.pay_status === 'PUBLISHED' ? '<span class="t-sm">Fase Pencairan sudah dipublikasikan.</span>'
      : `<span class="t-sm">Publikasikan aktif setelah Layer Approval lengkap.</span><hr class="cx-hr"><button type="button" class="cx-btn cx-p lg full" data-on="askPubPay" ${payReady(ch) && !L.programClosed(p) ? '' : 'disabled'}>Publikasikan Pencairan</button>`),
  };

  // ---------------------------------------------------------------- kerangka halaman channel
  const REG_STEPS = (p) => L.tabsOf(p).map(([k, l]) => [k, l]).concat([['review', 'Tinjau dan Publikasikan']]);
  const PAY_STEPS = [['payout-rules', 'Aturan Pencairan'], ['payout-approval', 'Layer Approval'], ['payout-review', 'Tinjau dan Publikasikan']];
  const phaseOf = (tab) => (tab.startsWith('payout') ? 'PAY' : 'REG');
  const savedKey = (tab) => ({ 'payout-approval': 'payout_approval' })[tab] || tab;
  const payOpen = (ch) => !!ch.reg_published_at;
  function readOnly(p, ch, tab) {
    if (L.programClosed(p)) return true;
    if (phaseOf(tab) === 'PAY') return ch.pay_status === 'PUBLISHED';
    if (tab === 'mou') return ch.reg_status === 'CANCELLED';
    return ch.reg_status !== 'DRAFT';
  }
  function stepState(p, ch, k) {
    if (k === 'review') { if (ch.reg_status === 'PUBLISHED') return [true, ch.pay_status === 'PUBLISHED' ? 'Dipublikasikan' : 'Menunggu Pencairan']; if (ch.reg_status === 'CANCELLED') return [true, 'Dibatalkan'];
      return [false, L.completeness(p, ch).tabs.every((t) => t.ok) ? 'Siap' : 'Belum siap']; }
    if (k === 'payout-rules') return [false, 'Fase berikutnya'];
    if (k === 'payout-approval') { const ok = payReady(ch); return [ok, ok ? 'Lengkap' : 'Belum lengkap']; }
    if (k === 'payout-review') return ch.pay_status === 'PUBLISHED' ? [true, 'Dipublikasikan'] : [false, payReady(ch) ? 'Siap' : 'Belum siap'];
    const ok = L.tabDone(p, ch, k); return [ok, ok ? 'Lengkap' : 'Belum lengkap'];
  }
  const simReady = (p, ch) => L.tabsOf(p).filter(([k]) => k !== 'mou').every(([k]) => L.tabDone(p, ch, k));
  function chHead(p, ch) {
    const closed = L.programClosed(p);
    return X.head({ back: `#/setup/${p.id}`, title: esc(chName(ch)), tagHtml: X.statusTag(L.channelStatus(p, ch)), sub: `${esc(p.name)} · ${esc(p.code)}`,
      actions: `${simReady(p, ch) ? `<a class="cx-btn cx-s" href="#/setup/${p.id}/ch/${ch.id}/simulate" title="Coba setup dengan toko contoh">Simulasi</a>` : '<span title="Lengkapi semua langkah setup (kecuali MOU dan Dokumen) untuk membuka Simulasi" style="display:inline-flex"><button type="button" class="cx-btn cx-s" disabled>Simulasi</button></span>'}${closed ? '' : '<button type="button" class="cx-btn cx-s" data-on="openCopy">Salin Pengaturan</button>'}` });
  }
  function phasePill(p, ch, ph) {
    return `<nav class="cx-phase" aria-label="Fase channel"><a class="${ph === 'REG' ? 'on' : ''}" href="#/setup/${p.id}/ch/${ch.id}/settings">Fase Pendaftaran</a>
      ${payOpen(ch) ? `<a class="${ph === 'PAY' ? 'on' : ''}" href="#/setup/${p.id}/ch/${ch.id}/payout-approval">Fase Pencairan</a>` : '<span class="off" title="Bisa disetup setelah Fase Pendaftaran dipublikasikan">Fase Pencairan</span>'}</nav>`;
  }
  function stepper(p, ch, ph, cur) {
    const steps = ph === 'PAY' ? PAY_STEPS : REG_STEPS(p);
    return `<nav class="cx-steps" aria-label="Langkah setup">${steps.map(([k, l], i) => { const [ok, st] = stepState(p, ch, k);
      return `<a class="cx-step ${ok ? 'done' : ''} ${k === cur ? 'cur' : ''}" href="#/setup/${p.id}/ch/${ch.id}/${k}" ${k === cur ? 'aria-current="step"' : ''}><span class="sh"><span class="sd">${ok ? ico.check : i + 1}</span>${esc(l)}</span><span class="ss">${esc(st)}</span></a>`; }).join('')}</nav>`;
  }
  function history(ch) {
    const a = (ch.audit || []).slice(-5).reverse();
    return `<section class="cx-card"><div class="cx-between"><h2 class="t-h4">Riwayat Perubahan</h2><span class="t-sm-b">${a.length} perubahan terakhir</span></div>
      <div class="cx-list">${a.map((x) => `<div><div class="cx-between" style="flex-wrap:nowrap;align-items:flex-start"><span class="t-strong">${esc(x.step || x.action)}</span><span class="t-sm" style="white-space:nowrap">${X.dt(x.at)} · ${esc(x.by)}</span></div>${x.note ? `<span class="t-body">${esc(x.note)}</span>` : ''}</div>`).join('') || '<div><span class="t-sm">Belum ada perubahan.</span></div>'}</div></section>`;
  }
  // Salin Pengaturan (push ke channel lain, versi tersimpan)
  const COPYABLE = { settings: 'Mekanisme dan batas minimum rate', matrix: 'Kelas, baseline, tier, dan rate tiap group brand', fr: 'Bagian dan pilihan Fixed Rebate Detail', approval: 'Layer approval dan kondisinya', mou: 'Template MOU, dokumen wajib, dan reviewer' };
  function copyInto(p, src, dst, k) {
    if (k === 'settings') dst.settings = clone(src.settings);
    if (k === 'matrix') dst.matrix = clone(src.matrix);
    if (k === 'fr') dst.fr = clone(src.fr);
    if (k === 'approval') dst.layers.REGISTRATION = clone(src.layers.REGISTRATION);
    if (k === 'mou') { const r = src.mou.revisions[src.mou.revisions.length - 1]; if (r) dst.mou.revisions.push({ no: (dst.mou.revisions.length ? dst.mou.revisions[dst.mou.revisions.length - 1].no : 0) + 1, file: r.file, note: `Dari ${chName(src)}`, by: UI.currentUser().name, at: L.now() });
      dst.mou.docs = clone(src.mou.docs); dst.mou.reviewer = reviewerOf(src); }
    L.markSaved(dst, k);
  }
  function copyModal(S, p, ch, tab) {
    const stepOk = !!COPYABLE[tab] && (tab !== 'fr' || L.FR(p)); const scope = stepOk ? S._cp.scope : 'all';
    const lbl = (REG_STEPS(p).find(([k]) => k === tab) || [])[1];
    const others = L.channels(p.id).filter((c) => c.id !== ch.id); const drafts = others.filter((c) => c.reg_status === 'DRAFT');
    const picked = drafts.filter((c) => S._cp.pick[c.id]);
    const radio = (v, title, desc, dis) => `<label class="cx-check ${dis ? 'lock' : ''}" style="align-items:flex-start"><input type="radio" name="cpscope" data-chg="cpScope" value="${v}" ${scope === v ? 'checked' : ''} ${dis ? 'disabled' : ''}><span class="cx-col" style="gap:0"><span class="t-strong">${title}</span><span class="t-sm">${desc}</span></span></label>`;
    const body = `<div class="cx-col" style="gap:12px"><span class="t-strong">Yang dibagikan</span>
        ${radio('step', `Hanya langkah ini${stepOk ? ': ' + esc(lbl) : ''}`, stepOk ? COPYABLE[tab] : 'Langkah ini tidak dapat disalin', !stepOk)}
        ${radio('all', 'Seluruh setup channel', 'Semua langkah yang sudah lengkap')}</div>
      <div class="cx-col" style="gap:8px"><span class="t-strong">Salin ke Channel · ${picked.length} dari ${drafts.length} Draft dipilih</span>
        <div class="box rows">${others.map((c) => { const lock = c.reg_status !== 'DRAFT';
          return `<label class="cx-check ${lock ? 'lock' : ''}" style="justify-content:space-between"><span class="cx-row" style="gap:10px;flex-wrap:nowrap"><input type="checkbox" data-chg="cpPick" data-id="${c.id}" ${!lock && S._cp.pick[c.id] ? 'checked' : ''} ${lock ? 'disabled' : ''}><span class="t-strong">${esc(chName(c))}</span></span>
            <span class="t-sm" style="text-align:right">${lock ? 'Sudah dipublikasikan, tidak dapat diubah' : S._cp.pick[c.id] ? (scope === 'all' ? 'Setup akan diganti' : `${esc(lbl)} akan diganti`) : 'Tidak berubah'}</span></label>`; }).join('') || '<span class="t-sm">Belum ada channel lain di program ini.</span>'}</div></div>
      ${picked.length ? `<div class="cx-alert warn"><span class="ic">!</span><div><b>Isi channel tujuan akan diganti</b>Isi ${scope === 'all' ? 'seluruh setup' : esc(lbl)} ${picked.length} channel akan diganti dan tidak dapat dikembalikan. Setiap channel tetap dapat diubah sendiri sesudahnya.</div></div>` : ''}
      ${S._dirty ? '<span class="t-sm">Yang disalin adalah versi tersimpan. Perubahan yang belum disimpan tidak ikut.</span>' : ''}`;
    return modal(`Salin Pengaturan dari ${chName(ch)}`, body, `<button type="button" class="cx-btn cx-t" data-on="closeDlg">Batal</button><button type="button" class="cx-btn cx-p" data-on="cpGo" ${picked.length ? '' : 'disabled'}>Salin ke ${picked.length} Channel</button>`, 'l');
  }

  route('/setup/:id/ch/:pc/:tab', ({ id, pc, tab }) => {
    requireSetup();
    const p = L.program(id); const ch = L.channel(pc);
    if (!p || !ch || ch.program_id !== p.id) UI.fail('Channel tidak ditemukan');
    if (tab === 'simulate') return simulatePage(p, ch);
    if (tab.startsWith('phase-') || tab === 'payout') UI.redirect(`/setup/${p.id}/ch/${ch.id}/settings`);
    const T = TAB[tab]; if (!T) UI.fail('Halaman tidak ditemukan');
    if (tab === 'fr' && !L.FR(p)) UI.redirect(`/setup/${p.id}/ch/${ch.id}/settings`);
    const ph = phaseOf(tab);
    if (ph === 'PAY' && !payOpen(ch)) UI.redirect(`/setup/${p.id}/ch/${ch.id}/review`);
    const ro = readOnly(p, ch, tab);
    const steps = ph === 'PAY' ? PAY_STEPS : REG_STEPS(p); const idx = steps.findIndex(([k]) => k === tab); const label = steps[idx][1];
    const auditLabel = ph === 'PAY' && tab !== 'payout-review' ? `${label} Pencairan` : label;
    return X.page(`${chName(ch)} · ${p.name}`, (root) => {
      const state = Object.assign(T.init ? T.init(p, ch) : {}, { _err: [], _dlg: null, _go: null, _cp: { scope: 'step', pick: {} } });
      const snap = T.data ? JSON.stringify(T.data(state)) : null;
      const dirty = () => !ro && !!T.data && JSON.stringify(T.data(state)) !== snap;
      const tabOn = T.on ? T.on(p, ch) : {};
      const on = {};
      for (const [k, fn] of Object.entries(tabOn)) on[k] = (S, el, ev) => { const d0 = dirty(); const r = fn(S, el, ev); if (ev && ev.type === 'input') return r === true || dirty() !== d0; return r; };
      const doSave = (S) => {
        S._err = (T.save && T.save(S, p, ch)) || [];
        if (S._err.length && !T.softSave) { window.scrollTo(0, 0); return false; }
        const note = T.note ? T.note(S, p, ch) : ''; T.commit(S, p, ch); L.markSaved(ch, savedKey(tab)); L.audit(ch, auditLabel, note); L.touchProgram(p); DB.save();
        flash(S._err.length ? 'warning' : 'success', S._err.length ? `${label} disimpan, tetapi masih ada isian yang perlu diperbaiki.` : `${label} tersimpan.`);
        return true;
      };
      const v = L.view(root, {
        state,
        html: (S) => {
          S._dirty = dirty();
          const sv = ch.saved_at && ch.saved_at[savedKey(tab)];
          const savedTxt = sv ? `Tersimpan ${X.dt(sv.at)} oleh ${esc(sv.by)}` : ch.saved[savedKey(tab)] ? 'Tersimpan' : 'Belum disimpan';
          const side = T.side ? T.side(S, p, ch) : ro
            ? `<span class="t-sm">${savedTxt}</span><hr class="cx-hr"><span class="t-sm">${L.programClosed(p) ? 'Periode program sudah lewat. Setup hanya bisa dilihat.' : ph === 'PAY' ? 'Fase Pencairan sudah dipublikasikan. Langkah ini hanya bisa dilihat.' : ch.reg_status === 'CANCELLED' ? 'Pendaftaran dibatalkan. Setup hanya bisa dilihat.' : 'Fase Pendaftaran sudah dipublikasikan. Langkah ini terkunci, kecuali MOU dan Dokumen.'}</span>`
            : `<span class="t-sm">${savedTxt}</span><hr class="cx-hr"><button type="button" class="cx-btn cx-p lg full" data-on="save" ${S._dirty ? '' : 'disabled'}>Simpan ${esc(auditLabel)}</button>
              <button type="button" class="cx-btn cx-t lg full" data-on="discard" ${S._dirty ? '' : 'disabled'}>Batalkan Perubahan</button>`;
          const errs = S._err.length ? `<div class="cx-alert err"><span class="ic">!</span><div><b>${T.softSave ? 'Masih ada isian yang perlu diperbaiki' : `${esc(label)} belum bisa disimpan`}</b><ul>${S._err.map((e) => `<li>${esc(e)}</li>`).join('')}</ul></div></div>` : '';
          let dlg = '';
          if (S._dlg === 'copy') dlg = copyModal(S, p, ch, tab);
          if (S._dlg === 'leave') dlg = modal('Simpan Perubahan Dulu?', `<span class="t-body">Perubahan di langkah ${esc(label)} belum disimpan. Simpan agar tidak hilang, atau buang untuk kembali ke versi tersimpan.</span>`,
            '<button type="button" class="cx-btn cx-t" data-on="closeDlg">Tetap di Halaman</button><button type="button" class="cx-btn cx-danger" data-on="leaveDiscard">Buang Perubahan</button><button type="button" class="cx-btn cx-p" data-on="leaveSave">Simpan Perubahan</button>');
          if (S._dlg === 'pub') dlg = modal('Publikasikan Fase Pendaftaran?', `<span class="t-body">CBD dapat mendaftarkan toko ke ${esc(chName(ch))} setelah dipublikasikan. Setup Fase Pendaftaran terkunci, kecuali MOU dan dokumen.</span>`,
            '<button type="button" class="cx-btn cx-t" data-on="closeDlg">Batal</button><button type="button" class="cx-btn cx-p" data-on="doPub">Publikasikan</button>');
          if (S._dlg === 'pubPay') dlg = modal('Publikasikan Fase Pencairan?', `<span class="t-body">Layer approval pencairan ${esc(chName(ch))} dikunci. Channel menjadi Published setelah kedua fase dipublikasikan.</span>`,
            '<button type="button" class="cx-btn cx-t" data-on="closeDlg">Batal</button><button type="button" class="cx-btn cx-p" data-on="doPubPay">Publikasikan</button>');
          if (S._dlg === 'cancel') dlg = modal('Batalkan Pendaftaran?', `<span class="t-body">Pendaftaran baru ke ${esc(chName(ch))} ditutup permanen dan tidak dapat dibuka kembali. ${runningRegs(ch)} pendaftaran yang sedang berjalan tetap dilanjutkan.</span>`,
            '<button type="button" class="cx-btn cx-t" data-on="closeDlg">Kembali</button><button type="button" class="cx-btn cx-danger-p" data-on="doCancel">Batalkan Pendaftaran</button>');
          return `${chHead(p, ch)}${phasePill(p, ch, ph)}
            <div class="cx-layout"><div class="cx-main">${stepper(p, ch, ph, tab)}<section class="cx-card">${errs}${T.html(S, p, ch, ro)}</section>${history(ch)}</div>
              <aside class="cx-side">${T.sideTop ? T.sideTop(S, p, ch, ro) + '<hr class="cx-hr">' : ''}<h2 class="t-h5">Langkah ${idx + 1} dari ${steps.length}: ${esc(label)}</h2>${side}</aside></div>${dlg}`;
        },
        on: Object.assign(on, {
          save: (S) => { if (doSave(S)) { UI.render(); return false; } },
          discard: (S) => { Object.assign(S, T.init(p, ch), { _err: [] }); },
          closeDlg: (S) => { if (tabOn.closeDlg) tabOn.closeDlg(S); S._dlg = null; },
          leaveDiscard: (S) => { S._leaving = true; go(S._go); return false; },
          leaveSave: (S) => { S._dlg = null; if (doSave(S)) { S._leaving = true; go(S._go); return false; } },
          openCopy: (S) => { S._dlg = 'copy'; S._cp = { scope: COPYABLE[tab] && (tab !== 'fr' || L.FR(p)) ? 'step' : 'all', pick: {} }; },
          cpScope: (S, el) => { S._cp.scope = el.value; },
          cpPick: (S, el) => { S._cp.pick[el.dataset.id] = el.checked; },
          cpGo: (S) => {
            const targets = L.channels(p.id).filter((c) => c.id !== ch.id && c.reg_status === 'DRAFT' && S._cp.pick[c.id]);
            const keys = S._cp.scope === 'all' ? Object.keys(COPYABLE).filter((k) => (k !== 'fr' || L.FR(p)) && ch.saved[k]) : [tab];
            const names = keys.map((k) => REG_STEPS(p).find(([x]) => x === k)[1]);
            for (const t of targets) { keys.forEach((k) => copyInto(p, ch, t, k)); L.audit(t, 'Salin Pengaturan', `${names.join(', ')} disalin dari ${chName(ch)}`); }
            L.audit(ch, 'Salin Pengaturan', `${names.join(', ')} disalin ke ${targets.map(chName).join(', ')}`); L.touchProgram(p); DB.save();
            flash('success', `${names.join(', ')} disalin ke ${targets.length} channel.`); UI.render(); return false;
          },
          askPub: (S) => { S._dlg = 'pub'; }, askPubPay: (S) => { S._dlg = 'pubPay'; }, askCancel: (S) => { S._dlg = 'cancel'; },
          doPub: () => { ch.reg_status = 'PUBLISHED'; ch.reg_published_at = L.now(); L.audit(ch, 'Tinjau dan Publikasikan', 'Mempublikasikan Fase Pendaftaran'); L.touchProgram(p); DB.save();
            flash('success', `Fase Pendaftaran ${esc(chName(ch))} dipublikasikan.`); UI.render(); return false; },
          doPubPay: () => { ch.pay_status = 'PUBLISHED'; ch.pay_published_at = L.now(); L.audit(ch, 'Tinjau dan Publikasikan Pencairan', 'Mempublikasikan Fase Pencairan'); L.touchProgram(p); DB.save();
            flash('success', `Fase Pencairan ${esc(chName(ch))} dipublikasikan.`); UI.render(); return false; },
          doCancel: () => { ch.reg_status = 'CANCELLED'; ch.reg_cancelled_at = L.now(); L.audit(ch, 'Tinjau dan Publikasikan', 'Membatalkan Fase Pendaftaran'); L.touchProgram(p); DB.save();
            flash('success', `Pendaftaran ${esc(chName(ch))} dibatalkan.`); UI.render(); return false; },
        }),
      });
      L._chPaint = v.paint;
      // tinggalkan langkah dengan perubahan belum disimpan → dialog "Simpan Perubahan Dulu?"
      root.addEventListener('click', (e) => {
        const a = e.target.closest('a[href^="#/"]'); if (!a || state._leaving || !dirty()) return;
        e.preventDefault(); e.stopPropagation(); state._go = a.getAttribute('href').slice(1); state._dlg = 'leave'; v.paint();
      }, true);
    });
  });
  route('/setup/:id/ch/:pc', ({ id, pc }) => UI.redirect(`/setup/${id}/ch/${pc}/settings`));

  // ---------------------------------------------------------------- Simulasi
  // Simulasi mengikuti mockup halaman "Phase 1 TPO Initiative" layar 15 (pakai mesin hitung yang sama dengan form CBD)
  function simulatePage(p, ch) {
    // mockup S14: pilih toko contoh, kartu per group brand (Ikut, baseline Rp juta, growth), Hitung → hasil, pengecekan, rute approval
    const groups = L.groupsOf(p);
    const BASE = [231, 40, 30, 60, 80, 20]; const GROW = [30, 20, 18, 25, 25, 25];
    const PRESET = { 'Toko menengah': 1, 'Toko kecil': 0.4, 'Toko besar': 2.5 };
    const fill = (name) => Object.fromEntries(groups.map((g, i) => [g.id, name === 'Isi sendiri' ? { on: true, b: '', g: '' } : { on: i < 3, b: String(Math.round((BASE[i] || 50) * PRESET[name] * 10) / 10).replace('.', ','), g: String(GROW[i] || 25) }]));
    return X.page(`Simulasi ${chName(ch)}`, (root) => {
      L.view(root, {
        state: { preset: 'Toko menengah', vals: fill('Toko menengah'), res: null },
        html: (S) => {
          const set = ch.settings; const FRon = L.FR(p);
          const brands = groups.map((g) => { const v = S.vals[g.id];
            return `<div class="cx-sub" style="padding:16px;gap:12px;border-color:#EBEBEB"><div class="cx-between" style="flex-wrap:nowrap"><span class="t-strong">${esc(g.name)}</span><span class="cx-row" style="gap:8px;flex-wrap:nowrap"><span class="t-sm">Ikut</span>${sw(v.on, `data-on="sOn" data-g="${g.id}" aria-label="Ikut: ${esc(g.name)}"`)}</span></div>
              <div style="display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr);gap:12px;align-items:end"><label class="cx-field"><span class="cx-label">Baseline (Rp juta per bulan)</span><input class="cx-in md" data-k="b${g.id}" data-inp="sV" data-f="b" data-g="${g.id}" inputmode="decimal" placeholder="Contoh: 100" value="${esc(v.b)}"></label>
                <label class="cx-field"><span class="cx-label">Growth yearly %</span><input class="cx-in md" data-k="g${g.id}" data-inp="sV" data-f="g" data-g="${g.id}" inputmode="decimal" placeholder="Contoh: 25" value="${esc(v.g)}"></label></div></div>`; }).join('');
          let result = `<div class="cx-sub" style="align-items:center;text-align:center;padding:40px 24px;gap:6px"><span class="t-h5">Belum ada hasil</span><span class="t-sm">Isi baseline dan growth minimal satu group brand, lalu pilih Hitung.</span></div>`;
          if (S.res) {
            const calc = S.res; const flags = []; let total = 0;
            const addF = (code) => { const l = L.COND.REGISTRATION.find((c) => c[0] === code)[1]; if (!flags.includes(l)) flags.push(l); };
            const minOk = (val, min) => min === null || min === undefined || !isFinite(min) || !isFinite(val) || val >= min;
            const rows = calc.map((c) => {
              if (!c.joined) return { name: c.g.name, cls: '—', tier: '—', sem: '—', yr: '—', fr: '—', tot: '—', amt: 'Tidak ikut' };
              if (!c.k) { addF('OUTSIDE_CLASS'); return { name: c.g.name, cls: 'Di luar kelas', tier: '—', sem: 'Isi manual', yr: 'Isi manual', fr: 'Isi manual', tot: '—', amt: '—' }; }
              const tn = set.yearly ? c.tierY : c.tierS;
              if (tn < 0) { addF('BELOW_LOWEST_TIER'); return { name: c.g.name, cls: c.k.code, tier: 'Di bawah tier terendah', sem: '—', yr: '—', fr: '—', tot: '—', amt: 'Tidak ikut' }; }
              if (!minOk(c.yrV, set.min_yearly) || (set.semester && !minOk(c.semV, set.min_sem)) || (FRon && !minOk(c.frV, set.min_fr))) addF('RATE_BELOW_MIN');
              total += c.totalRp;
              return { name: c.g.name, cls: c.k.code, tier: String(tn + 1), sem: fp(c.semV) + '%', yr: fp(c.yrV) + '%', fr: fp(c.frV) + '%', tot: fp(c.total) + '%', amt: 'Rp' + Math.round(c.totalRp).toLocaleString('id-ID') };
            });
            const facts = { OUTSIDE_CLASS: flags.includes(L.COND.REGISTRATION[0][1]), BELOW_LOWEST_TIER: flags.includes(L.COND.REGISTRATION[1][1]), RATE_BELOW_MIN: flags.includes(L.COND.REGISTRATION[3][1]),
              BRAND_EXCLUDED: calc.some((c) => !c.joined), GROWTH_YEARLY_MIN: Math.min(...calc.filter((c) => c.joined && c.gOk).map((c) => c.g0)), TOTAL_PCT_MAX: Math.max(...calc.filter((c) => c.joined).map((c) => c.total || 0)), TOTAL_TARGET: calc.reduce((a, c) => a + (c.joined ? c.annual : 0), 0) / 1e6 };
            const meta = L.condMeta('REGISTRATION'); const layers = ch.layers.REGISTRATION || [];
            const rt = L.buildRoute('REGISTRATION', layers, facts);
            const route = rt.map((r, i) => { const l = layers[i]; const hits = l.rule === 'IF' ? l.conds.filter((c) => L.testCond(meta, c, facts)).map((c) => (meta[c.code] || {}).label) : [];
              const t = r.status === 'MERGED' ? tag(`Digabung dengan layer ${r.mergedWith}`, 'plain') : r.status === 'SKIP' ? tag('Dilewati') : l.rule === 'IF' ? tag('Berjalan', 'ok') : tag('Wajib', 'info');
              const why = r.status === 'SKIP' ? 'Kondisi tidak terpenuhi.' : l.rule === 'IF' ? `Karena: ${hits.join(', ')}.` : 'Selalu berjalan.';
              return `<li class="cx-row" style="flex-wrap:nowrap;align-items:flex-start"><span class="cx-numdot ${r.status === 'RUN' ? 'solid' : ''}" style="width:28px;height:28px;font-size:12px">${i + 1}</span><div class="cx-col" style="gap:4px;align-items:flex-start"><span class="t-strong">${esc(L.ROLES[r.role] || r.role)}</span>${t}<span class="t-sm">${esc(why)}</span></div></li>`; }).join('');
            const roles = rt.filter((r) => r.status === 'RUN').map((r) => L.ROLES[r.role] || r.role);
            result = `<div class="cx-col" style="gap:16px"><div class="cx-between" style="align-items:baseline"><h3 class="t-h5">Hasil per Group Brand</h3><span class="t-body">Estimasi total rebate: <b>${total ? 'Rp' + Math.round(total).toLocaleString('id-ID') : '—'}</b></span></div>
              <div class="cx-table"><table><thead><tr><th>Group brand</th><th>Kelas</th><th>Tier</th>${set.semester ? '<th>Semester</th>' : ''}${set.yearly ? '<th>Yearly</th>' : ''}${FRon ? '<th>Fixed rebate</th>' : ''}<th>Total</th><th>Rebate (Rp)</th></tr></thead>
                <tbody>${rows.map((r) => `<tr><td class="t-strong">${esc(r.name)}</td><td>${esc(r.cls)}</td><td>${esc(r.tier)}</td>${set.semester ? `<td>${r.sem}</td>` : ''}${set.yearly ? `<td>${r.yr}</td>` : ''}${FRon ? `<td>${r.fr}</td>` : ''}<td>${r.tot}</td><td class="t-strong">${r.amt}</td></tr>`).join('')}</tbody></table></div>
              <div class="cx-sub" style="padding:16px;gap:10px"><h3 class="t-h5">Hasil Pengecekan</h3><div class="cx-row" style="gap:8px">${flags.map((f) => tag(f, 'warn')).join('') || tag('Tidak ada temuan', 'ok')}</div></div>
              <div class="cx-sub" style="padding:16px;gap:12px"><h3 class="t-h5">Rute Approval: ${esc(roles.join(' → ') || 'tidak ada layer yang berjalan')}</h3><ol style="list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:12px">${route || '<span class="t-sm">Layer approval belum disetup.</span>'}</ol></div></div>`;
          }
          return `${X.head({ back: `#/setup/${p.id}/ch/${ch.id}/review`, title: esc(chName(ch)), tagHtml: X.statusTag(L.channelStatus(p, ch)), sub: `${esc(p.name)} · ${esc(p.code)}`, actions: `<a class="cx-btn cx-s" href="#/setup/${p.id}/ch/${ch.id}/review">Akhiri Simulasi</a>` })}
            ${phasePill(p, ch, 'REG')}
            <section class="cx-card" style="gap:24px"><div class="cx-between" style="align-items:flex-start"><div class="cx-col"><h2 class="t-h4">Simulasi</h2><span class="t-sm">Coba setup channel ini dengan toko contoh. Hasil tidak disimpan dan memakai mesin hitung yang sama dengan form CBD.</span></div>${tag('Tidak disimpan', 'plain')}</div>
              <div class="cx-sub" style="gap:16px"><h3 class="t-h5">Toko Contoh</h3>
                <label class="cx-field" style="max-width:360px"><span class="cx-label">Pilih toko contoh</span><select class="cx-in" data-chg="sPreset">${Object.keys(PRESET).concat('Isi sendiri').map((o) => `<option ${o === S.preset ? 'selected' : ''}>${o}</option>`).join('')}</select></label>
                <div class="cx-grid3" style="align-items:stretch">${brands}</div>
                <div style="display:flex;justify-content:flex-end"><button type="button" class="cx-btn cx-p lg" style="min-width:100px" data-on="calc">Hitung</button></div></div>
              ${result}</section>`;
        },
        on: {
          sPreset: (S, el) => { S.preset = el.value; S.vals = fill(el.value); S.res = null; },
          sOn: (S, el) => { S.vals[el.dataset.g].on = !S.vals[el.dataset.g].on; },
          sV: (S, el) => { S.vals[el.dataset.g][el.dataset.f] = el.value; },
          calc: (S) => {
            const any = groups.some((g) => { const v = S.vals[g.id]; return v.on && isFinite(pnum(v.b)) && isFinite(pnum(v.g)); });
            if (!any) { S.res = null; return; }
            S.res = groups.map((g) => { const v = S.vals[g.id]; const b = pnum(v.b) * 1e6;
              return L.calcUnit(p, ch, g, [], { joined: v.on && isFinite(b), growth: v.g }, { sales: { si: isFinite(b) ? b : 0, so: isFinite(b) ? b : 0 } }); });
          },
        },
      });
    });
  }
})();
