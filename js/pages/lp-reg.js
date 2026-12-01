// Pendaftaran mengikuti mockup layar 16–18 + alur spesifikasi v2.5:
// Daftar Toko (CBD) · Form Pendaftaran · Approval (Setujui / Kembalikan) · MOU & dokumen · Toko Exception (Admin HO) · Customer Group (CBD)
// Setelah approval selesai: Generate MoU, Upload Berkas, dan Review Berkas ada di lp-docs.js (Admin Sales DC / reviewer HO)
(function () {
  const { route, go, flash } = UI;
  const L = window.LP; const DB = window.DB;
  const { esc, chip, sw, fp, fj, fr, pnum, rpNum } = L;
  const clone = (x) => JSON.parse(JSON.stringify(x));
  const isHo = (u) => ['ADMIN_HO', 'SUPERADMIN'].includes(u.role);
  const userDc = (u) => (u.role === 'CBD' ? u.lp_dc || null : null);
  const chOf = (p, code) => L.channels(p.id).find((c) => c.channel_code === code);
  const MO = L.MONTHS;
  const jtx = (n) => 'Rp' + (n / 1e6).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' juta';
  const userName = (id) => { const u = DB.byId('users', id); return u ? u.name : 'Sistem'; };

  // status baris Daftar Toko untuk satu peserta di satu program
  function rowStatus(p, part) {
    const ch = chOf(p, part.channel); if (!ch) return null;
    if (!L.regOpen(ch)) return { key: 'CLOSED', ch };
    const r = L.activeReg(p.id, part.code);
    if (r) return { key: r.status, ch, r };
    const exc = L.exceptionOf(p.id, part.code);
    const el = L.eligibility(p, ch, part);
    if (!el.eligible && !exc) return null; // masuk Toko Exception
    if (!p.multi_program) {
      const other = L.regs().find((x) => x.code === part.code && x.program_id !== p.id && !['CANCELLED'].includes(x.status) && (() => { const q = L.program(x.program_id); return q && q.period_start <= p.period_end && q.period_end >= p.period_start; })());
      if (other) return { key: 'NEW', ch, blocked: `Terdaftar di ${L.program(other.program_id).code}` };
    }
    return { key: 'NEW', ch, exc };
  }
  function statusNote(st) {
    const r = st.r; if (st.blocked) return st.blocked; if (st.exc && !r) return 'Toko exception · kelas A';
    if (!r) return '';
    if (r.status === 'DRAFT') return `Disimpan ${L.dateTxt(r.updated_at)}`;
    if (r.status === 'IN_APPROVAL') { const run = r.route.filter((s) => s.status === 'RUN'); const cur = L.currentStep(r); return cur ? `Di ${L.ROLES[cur.role] || cur.role} (layer ${run.indexOf(cur) + 1} dari ${run.length})` : ''; }
    if (r.status === 'RETURNED') { if (r.dc_return) return `Dikembalikan Admin Sales DC: ${r.dc_return.note}`; const s = r.route.find((x) => x.decision === 'RETURNED'); return s ? `Dikembalikan ${L.ROLES[s.role] || s.role}: ${s.comment}` : 'Dikembalikan'; }
    if (r.status === 'MOU_PENDING') return 'Menunggu Admin Sales DC generate MoU';
    if (r.status === 'AWAITING_DOCS') return `MoU ${r.mou_no || ''} · menunggu berkas dari Admin Sales DC`;
    if (r.status === 'DOC_REVIEW') return 'Berkas sedang direview HO';
    if (r.status === 'DOC_REVISION') return 'Berkas dikembalikan HO ke Admin Sales DC';
    if (r.status === 'REGISTERED') return `Terdaftar ${L.dateTxt(r.updated_at)}`;
    return '';
  }

  // ---------------------------------------------------------------- S19 · Daftar Toko (mockup Final Design) + S22 Rincian Pendaftaran
  route('/pendaftaran', ({}, q, { user }) => {
    if (!['CBD', 'ADMIN_HO', 'SUPERADMIN'].includes(user.role)) UI.fail('Tidak ada akses', 'Daftar Toko untuk CBD dan Admin HO.');
    const X = L.cx; const { tag, modal } = X;
    const progs = L.programs().filter((p) => !L.programClosed(p) && L.channels(p.id).length).sort((a, b) => b.period_start.localeCompare(a.period_start) || a.code.localeCompare(b.code));
    const dc = userDc(user);
    const TK = { 'c-grey': '', 'c-blue': '', 'c-yellow': 'warn', 'c-red': 'err', 'c-green': 'ok' };
    const STATUS_LBL = { NEW: 'Belum didaftarkan', CLOSED: 'Belum dibuka', AWAITING_DOCS: 'Menunggu dokumen', MOU_PENDING: 'Menunggu dokumen', DOC_REVIEW: 'Menunggu dokumen', DOC_REVISION: 'Menunggu dokumen' };
    const roleUser = (role) => (DB.t('users').find((u) => u.role === role) || {}).name;
    return X.page('Daftar Toko', (root) => {
      L.view(root, {
        state: { prog: q.program ? Number(q.program) : (progs.find((p) => L.channels(p.id).some(L.regOpen)) || progs[0] || {}).id, f: 'all', q: '', open: null },
        html: (S) => {
          const p = progs.find((x) => x.id === Number(S.prog));
          const all = [];
          if (p) for (const part of L.participants(dc)) { const st = rowStatus(p, part); if (st) all.push({ p, part, st, m: L.REG_STATUS[st.key] }); }
          const grp = (x) => (x.st.blocked ? 'locked' : x.m[2] === 'todo' || x.m[2] === 'ret' ? 'act' : x.m[2]);
          const cnt = (g) => all.filter((x) => grp(x) === g).length;
          const qq = S.q.trim().toLowerCase();
          const rows = all.filter((x) => (S.f === 'all' || grp(x) === S.f) && (!qq || (x.part.code + ' ' + x.part.name).toLowerCase().includes(qq)));
          const act = (x) => { const k = x.st.key; const href = `#/pendaftaran/form/${x.p.id}/${encodeURIComponent(x.part.code)}`;
            if (k === 'CLOSED' || x.st.blocked) return '<span class="t-body">—</span>';
            if (user.role !== 'CBD' && k === 'NEW') return '<span class="t-sm">Didaftarkan CBD</span>';
            if (k === 'NEW' || k === 'CANCELLED') return `<a class="cx-btn cx-s sm" href="${href}">Daftarkan</a>`;
            if (k === 'DRAFT') return `<a class="cx-btn cx-s sm" href="${href}">Lanjutkan</a>`;
            if (k === 'RETURNED') return `<a class="cx-btn cx-s sm" href="${href}">Perbaiki</a>`;
            return `<button type="button" class="cx-btn cx-s sm" data-on="open" data-id="${x.st.r.id}">Lihat Rincian</button>`; };
          const tile = (l, v, d) => `<div class="cx-card" style="padding:20px;gap:6px"><span class="t-sm-b">${l}</span><span style="font:700 24px/32px Lato,sans-serif">${v}</span><span class="t-sm">${d}</span></div>`;
          const tabs = [['all', `Semua (${all.length})`], ['act', `Perlu tindakan (${cnt('act')})`], ['proc', `Dalam proses (${cnt('proc')})`], ['done', `Terdaftar (${cnt('done')})`]];
          // dialog Rincian Pendaftaran
          let dlg = '';
          const r = S.open ? L.reg(S.open) : null;
          if (r) {
            const { calc, checks } = L.regCalc(r); const m = L.REG_STATUS[r.status]; const ch = L.channel(r.channel_id);
            const tot = calc.reduce((a, c) => a + (c.joined ? c.annual : 0), 0);
            const ret = r.status === 'RETURNED' ? (r.dc_return ? { who: 'Admin Sales DC', note: r.dc_return.note, at: r.updated_at } : (() => { const s = r.route.find((x) => x.decision === 'RETURNED'); return s ? { who: `${userName(s.by)} (${L.ROLES[s.role] || s.role})`, note: s.comment, at: s.at, by: userName(s.by) } : null; })()) : null;
            const cur = L.currentStep(r);
            const steps = (r.route || []).map((s, i) => { const nm = `${L.ROLES[s.role] || s.role}${roleUser(s.role) ? ' · ' + roleUser(s.role) : ''}`;
              const prevDone = r.route.slice(0, i).filter((x) => x.status === 'RUN').every((x) => x.decision === 'APPROVED');
              const [t, why] = s.status === 'SKIP' ? [tag('Dilewati'), 'Kondisi layer tidak terpenuhi.'] : s.status === 'MERGED' ? [tag(`Digabung dengan layer ${s.mergedWith}`, 'plain'), ''] : s.decision === 'APPROVED' ? [tag('Disetujui', 'ok'), `${L.dateTxt(s.at)}${s.comment ? ` · "${s.comment}"` : ''}`]
                : s.decision === 'RETURNED' ? [tag('Dikembalikan', 'err'), `${X.dt(s.at)} · komentar di atas`] : cur === s && r.status === 'IN_APPROVAL' ? [tag('Menunggu keputusan', 'warn'), s.rule === 'IF' ? `Berjalan karena: ${String(s.why || '').replace(/^Terpenuhi: /, '')}` : 'Selalu wajib.']
                : [tag('Belum berjalan'), prevDone ? 'Selalu wajib setelah layer sebelumnya.' : `Menunggu layer ${i} disetujui.`];
              const bad = s.decision === 'RETURNED';
              return `<div class="cx-row" style="flex-wrap:nowrap;align-items:flex-start"><span class="cx-numdot ${bad ? 'err' : s.status === 'RUN' && (cur === s || s.decision) ? 'solid' : ''}" style="width:28px;height:28px;font-size:12px">${i + 1}</span>
                <div class="cx-col" style="gap:4px;align-items:flex-start"><span class="t-strong">${esc(nm)}</span>${t}${why ? `<span class="t-sm">${esc(why)}</span>` : ''}</div></div>`; }).join('');
            const flags = [...new Set(checks.filter((c) => c.kind !== 'info' || c.code === 'BRAND_EXCLUDED').map((c) => (L.COND.REGISTRATION.find((x) => x[0] === c.code) || [0, c.label])[1]))];
            dlg = modal(`Rincian Pendaftaran · ${r.name}`, `<div class="cx-row" style="gap:12px">${tag(m[0], TK[m[1]])}<span class="t-sm">${esc(r.code)} · ${esc(L.channelOf(ch.channel_code).name)} · ${esc(r.kind)}</span></div>
              ${ret ? `<div class="cx-alert err"><span class="ic">!</span><div><b>Dikembalikan oleh ${esc(ret.who)}</b>${ret.by ? esc(ret.by) + ', ' : ''}${X.dt(ret.at)}: "${esc(ret.note)}" Perbaiki lalu ajukan ulang.</div></div>` : ''}
              <div class="cx-grid3"><div class="cx-col"><span class="t-sm-b">Revisi</span><span class="t-body">${r.revision || 1}</span></div><div class="cx-col"><span class="t-sm-b">Diajukan</span><span class="t-body">${L.dateTxt(r.submitted_at)}</span></div><div class="cx-col"><span class="t-sm-b">Total target yearly</span><span class="t-body">Rp${(tot / 1e9).toLocaleString('id-ID', { maximumFractionDigits: 2 })} miliar</span></div></div>
              ${steps ? `<div class="cx-sub" style="padding:16px;gap:16px"><span class="t-strong">Rute Approval</span>${steps}</div>` : ''}
              ${['MOU_PENDING', 'AWAITING_DOCS', 'DOC_REVIEW', 'DOC_REVISION', 'REGISTERED'].includes(r.status) ? `<div class="cx-col"><span class="t-strong">MoU dan Berkas</span><span class="t-sm">${esc(statusNote({ r }))}</span></div>` : ''}
              <div class="cx-col" style="gap:8px"><span class="t-strong">Hasil Pengecekan</span><div class="cx-row" style="gap:8px">${flags.map((f) => tag(f, 'warn')).join('') || tag('Tidak ada temuan', 'ok')}</div></div>`,
              `<button type="button" class="cx-btn cx-t" data-on="closeDlg">Tutup</button>${r.status === 'RETURNED' && user.role === 'CBD' ? `<a class="cx-btn cx-p" href="#/pendaftaran/form/${r.program_id}/${encodeURIComponent(r.code)}">Perbaiki dan Ajukan Ulang</a>` : ''}`, 'l');
          }
          return `<div class="cx-between" style="align-items:flex-end"><div class="cx-col" style="gap:4px"><h1 class="t-h3" style="font-size:24px;line-height:32px">Daftar Toko</h1><span class="t-sm">Toko dan group di ${dc ? 'DC Anda' : 'semua DC'} untuk program yang dipilih. Pilih Daftarkan untuk mengisi pendaftaran.</span></div>
              <label class="cx-field" style="width:340px;max-width:100%"><span class="cx-label">Program</span><select class="cx-in md" data-chg="prog">${progs.map((x) => `<option value="${x.id}" ${x.id === Number(S.prog) ? 'selected' : ''}>${esc(x.code)} · ${esc(x.name)}</option>`).join('')}</select></label></div>
            <div class="cx-grid4">${tile('Perlu tindakan', cnt('act'), 'belum didaftarkan atau dikembalikan')}${tile('Dalam proses', cnt('proc'), 'draft, approval, atau dokumen')}${tile('Terdaftar', cnt('done'), 'MOU dan dokumen sudah disetujui')}${tile('Belum dibuka', cnt('locked'), 'pendaftaran channel belum dipublikasikan')}</div>
            <section class="cx-card" style="gap:16px"><div class="cx-between" style="align-items:flex-end"><div class="cx-tabs" role="tablist" style="border-bottom:0">${tabs.map(([k, l]) => `<button type="button" role="tab" class="cx-tab ${S.f === k ? 'on' : ''}" aria-selected="${S.f === k}" data-on="f" data-f="${k}">${l}</button>`).join('')}</div>
                <div class="cx-search" style="width:280px;max-width:100%"><input class="cx-in md" type="search" data-k="q" data-inp="q" value="${esc(S.q)}" placeholder="Cari kode atau nama toko" aria-label="Cari toko"></div></div>
              ${all.length ? `<div class="cx-table"><table><thead><tr><th>Kode</th><th>Toko</th><th>Channel</th><th>Tipe</th><th>Status</th><th>Terakhir Diubah</th><th>Aksi</th></tr></thead><tbody>
                ${rows.map((x) => { const lbl = x.st.blocked ? 'Belum dibuka' : STATUS_LBL[x.st.key] || x.m[0];
                  return `<tr><td>${esc(x.part.code)}</td><td><div class="cx-col" style="gap:0;max-width:150px"><span class="t-strong">${esc(x.part.name)}</span><span class="t-sm">${esc(x.part.kind === 'Group' ? x.part.sub : (L.store(x.part.code) || {}).address || x.part.sub)}${dc ? '' : ` · ${esc(x.part.dc)}`}</span></div></td>
                    <td>${esc(L.channelOf(x.part.channel).name)}</td><td>${esc(x.part.kind)}</td><td>${tag(lbl, x.st.blocked ? '' : TK[x.m[1]])}</td><td>${x.st.r ? L.dateTxt(x.st.r.updated_at) : '—'}</td><td>${act(x)}</td></tr>`; }).join('')
                  || '<tr><td colspan="7" class="t-sm" style="text-align:center;padding:24px">Tidak ada toko untuk filter ini.</td></tr>'}</tbody></table></div>
                <span class="t-sm">Menampilkan ${rows.length} dari ${all.length} toko dan group</span>`
                : `<div class="cx-sub" style="align-items:center;text-align:center;padding:40px 24px;gap:6px"><span class="t-h5">Belum ada toko</span><span class="t-sm">Belum ada toko atau group di DC Anda untuk program ini.</span></div>`}</section>${dlg}`;
        },
        on: { prog: (S, el) => { S.prog = Number(el.value); }, f: (S, el) => { S.f = el.dataset.f; }, q: (S, el) => { S.q = el.value; return true; },
          open: (S, el) => { S.open = Number(el.dataset.id); }, closeDlg: (S) => { S.open = null; } },
      });
    });
  });

  // ---------------------------------------------------------------- 17 · Form Pendaftaran (isi, lihat, approve) — langkah mengikuti mockup "Cantik Kosmetik":
  // Toko dan Group Brand · Target · Rate dan Batas Cair · Fixed Rebate Detail · Tinjau dan Ajukan, dengan panel Ringkasan di kanan.
  // Target S1 / S2 tidak diisi CBD: dihitung dari target yearly × rasio pencairan semester di Pengaturan channel.
  const X = L.cx;
  const jt = (n) => (isFinite(n) ? 'Rp' + (n / 1e6).toLocaleString('id-ID', { maximumFractionDigits: 2 }) + ' juta' : '—');
  const pc = (n) => (isFinite(n) ? fp(n) + '%' : '—');
  const nv = (n) => (isFinite(n) && n !== null ? String(n).replace('.', ',') : '—');
  const TAGK = { 'c-grey': '', 'c-blue': 'info', 'c-yellow': 'warn', 'c-red': 'err', 'c-green': 'ok' };
  const CHECK_TITLE = Object.assign(Object.fromEntries(L.COND.REGISTRATION.map(([c, l]) => [c, l])), {
    NO_SALES: 'Belum ada data penjualan', GROWTH_EMPTY: 'Growth yearly belum diisi', FR_INCOMPLETE: 'Fixed Rebate Detail belum lengkap', TOTAL_OVER_CAP: 'Total rate di atas maksimum',
    NO_BRAND_JOINED: 'Belum ada group brand yang diikuti', TAGGING_CHANGED: 'Tagging berbeda dari rekomendasi sistem' });
  const CHECK_STEP = { NO_SALES: 'brand', NO_BRAND_JOINED: 'brand', BRAND_EXCLUDED: 'brand', TAGGING_CHANGED: 'brand', OUTSIDE_CLASS: 'brand', GROWTH_EMPTY: 'target', BELOW_LOWEST_TIER: 'target',
    RATE_CHANGED: 'rate', RATE_BELOW_MIN: 'rate', TOTAL_OVER_CAP: 'rate', VALUE_OVER_BUDGET: 'fr', FR_INCOMPLETE: 'fr' };

  function regForm(p, ch, part, r, mode, user, back) {
    // mode: edit | view | approve · back: tujuan tombol Kembali
    return (root) => {
      const { ico, tag, sw } = X;
      const groups = L.groupsOf(p);
      const units = {}; for (const g of groups) { units[g.id] = clone((r && r.units[g.id]) || L.blankUnit(ch)); if (!r) { const s_ = L.salesFor(part.codes, g.members); if (!s_.si && !s_.so) units[g.id].joined = false; } }
      const viaExc = r ? r.via_exception : !!L.exceptionOf(p.id, part.code);
      const GRP = part.codes.length > 1; // customer group: detail fixed rebate diisi per toko anggota
      if (GRP) for (const u of Object.values(units)) for (const k of ['rent', 'act', 'oth']) (u.plan[k] || []).forEach((x) => { if (!x.store) x.store = part.codes[0]; });
      const storeName = (code) => (L.store(code) || {}).name || code;
      const ro = mode !== 'edit';
      const FRon = L.FR(p); const FRN = L.frName(p); const set = ch.settings; const ratio = L.ratioOf(ch); const F = ch.fr;
      const yr = String(p.period_start || '').slice(0, 4);
      const STEPS = [['brand', 'Toko dan Group Brand'], ['target', 'Target'], ['rate', 'Rate dan Batas Cair'], FRon && ['fr', 'Fixed Rebate Detail'], ['review', 'Tinjau dan Ajukan']].filter(Boolean);
      const sIdx = (k) => STEPS.findIndex(([x]) => x === k);
      const LAST = STEPS.length - 1;
      const backHref = back || (mode === 'approve' || (r && user.role !== 'CBD') ? '#/approval' : '#/pendaftaran');
      const monthSel_ = (val, attrs) => `<select class="cx-in md" ${attrs}>${MO.map((m) => `<option value="${m}" ${m === val ? 'selected' : ''}>${m} ${yr}</option>`).join('')}</select>`;
      L.view(root, {
        state: { step: ro ? LAST : 0, units, reasons: clone((r && r.reasons) || {}), err: [], comment: '', rentStore: part.codes[0] },
        html: (S) => {
          const calc = groups.map((g) => L.calcUnit(p, ch, g, part.codes, S.units[g.id], { viaException: viaExc }));
          const checks = L.checksOf(p, ch, calc);
          const tg = calc.filter((c) => c.joined);
          const hard = checks.filter((c) => c.kind === 'hard'); const appr = checks.filter((c) => c.kind === 'appr');
          const missing = appr.filter((c) => !String(S.reasons[c.key] || '').trim()).length;
          const blocked = hard.length > 0 || missing > 0;
          const planRows = (c) => { const P = S.units[c.g.id].plan; return P.rent.length + P.act.length + P.oth.length; };
          const done = {
            brand: tg.length > 0 && !checks.some((c) => c.code === 'NO_SALES'),
            target: tg.length > 0 && tg.every((c) => c.gOk),
            rate: tg.length > 0 && tg.every((c) => (!set.semester || isFinite(c.semV)) && (!set.yearly || isFinite(c.yrV)) && (!FRon || isFinite(c.frV))),
            fr: tg.length > 0 && tg.every((c) => !c.incomplete) && tg.some((c) => planRows(c) > 0),
            review: ro && !!r && r.status !== 'DRAFT',
          };
          const key = STEPS[S.step][0];
          const stepper = `<section class="cx-card" style="padding:16px 24px"><nav class="cx-steps" aria-label="Langkah pendaftaran">${STEPS.map(([k, l], i) => { const cur = i === S.step; const ok = done[k];
            return `<a href="#" class="cx-step ${cur ? 'cur' : ok ? 'done' : ''}" data-on="go" data-s="${i}" ${cur ? 'aria-current="step"' : ''}><span class="sh"><span class="sd">${ok && !cur ? ico.check : i + 1}</span>${esc(l)}</span><span class="ss">${cur ? (ro ? 'Sedang dilihat' : 'Sedang diisi') : ok ? 'Lengkap' : 'Belum diisi'}</span></a>`; }).join('')}</nav></section>`;
          let body = '';
          // ---- 1 · Toko dan Group Brand (mockup S20 Form 1)
          if (key === 'brand') {
            const st0 = L.store(part.codes[0]) || {};
            const info = [['Kode', part.code], GRP ? ['Anggota', part.codes.map(storeName).join(', ')] : ['Alamat', st0.address || part.sub], ['Channel', L.channelOf(ch.channel_code).name], ['Tipe', part.kind]];
            body = `<div class="cx-col"><h2 class="t-h4">Toko dan Group Brand</h2><span class="t-sm">Pilih group brand yang diikuti toko. Baseline dan kelas dihitung sistem dari penjualan.</span></div>
              <div class="cx-soft"><div class="cx-grid4">${info.map(([l, v]) => `<div class="cx-col"><span class="t-sm-b">${l}</span><span class="t-body">${esc(v)}</span></div>`).join('')}</div></div>
              ${calc.map((c) => { const out = !c.joined; const has = c.sales.si || c.sales.so; const tagNow = c.tag; const bv = tagNow === 'SO' ? c.sales.so : c.sales.si;
                const k = c.k || (out ? L.findClass(ch.matrix[c.g.id] || [], bv) : null);
                const kTag = !has ? tag('Tanpa penjualan', 'plain') : k ? tag(`Kelas ${k.code}${c.viaExc ? ' (exception)' : ''}`, 'info plain') : tag('Di luar kelas', 'warn plain');
                return `<div class="cx-sub cx-brandrow ${out ? 'off' : ''}">${sw(c.joined, `data-on="ikut" data-g="${c.g.id}" aria-label="Ikut ${esc(c.g.name)}"`)}
                  <div class="cx-col" style="flex:1 1 240px"><span class="t-h5">${esc(c.g.name)}</span>${has ? `<span class="t-sm">Sell-in ${jt(c.sales.si)} · Sell-out ${jt(c.sales.so)} per bulan</span><span class="t-sm-b">Baseline: ${tagNow === 'SO' ? 'Sell-out' : 'Sell-in'} ${jt(bv)} per bulan</span>` : '<span class="t-sm">Belum ada data penjualan untuk group brand ini</span>'}</div>
                  <span style="${out ? 'opacity:.6' : ''}">${kTag}</span>
                  <label class="cx-col" style="gap:6px;width:240px"><span class="t-strong">Tagging</span><select class="cx-in md" data-chg="tag" data-g="${c.g.id}" ${out ? 'disabled' : ''} aria-label="Tagging ${esc(c.g.name)}"><option value="SI" ${tagNow === 'SI' ? 'selected' : ''}>Sell-in (SI)</option><option value="SO" ${tagNow === 'SO' ? 'selected' : ''}>Sell-out (SO)</option></select></label></div>`; }).join('')}`;
          }
          // ---- 2 · Target (mockup S20 Form 2): kelas & minimum growth, target yearly / S1 / S2; di bawah tier terendah = tidak dapat ikut
          const belowTier = (c) => c.k && c.gOk && (set.yearly ? c.tierY : c.tierS) < 0;
          if (key === 'target') {
            body = `<div class="cx-col"><h2 class="t-h4">Target</h2><span class="t-sm">${set.semester ? `Isi growth yearly. Target S1 dan S2 dihitung dari rasio pencairan semester di setup (S1 ${nv(ratio.s1)}% · S2 ${nv(ratio.s2)}%).` : 'Isi growth yearly untuk menghitung target yearly.'}</span></div>
              ${tg.map((c) => { const u = S.units[c.g.id]; const tn = set.yearly ? c.tierY : c.tierS; const bad = belowTier(c);
                const tierTag = !c.k ? tag('Di luar kelas · rate diisi manual', 'warn') : !c.gOk ? tag('Isi growth yearly', 'plain') : bad ? tag('Di bawah tier terendah', 'err')
                  : tag(`Tier ${tn + 1} · ${[set.semester && 'semester ' + pc(c.rec.sem), set.yearly && 'yearly ' + pc(c.rec.yr)].filter(Boolean).join(' · ')}`, 'ok');
                const tiles = [['Target Yearly · Jan – Des', c.annual, '100% target tahunan']].concat(set.semester ? [['Target S1 · Jan – Jun', c.t1, `${nv(ratio.s1)}% dari target yearly`], ['Target S2 · Jul – Des', c.t2, `${nv(ratio.s2)}% dari target yearly`]] : []);
                return `<div class="cx-sub" style="${bad ? 'border-color:#E6001C' : ''}"><div class="cx-between" style="align-items:flex-start"><div class="cx-col"><span class="t-h5">${esc(c.g.name)}</span>${c.k ? `<span class="t-sm">Kelas ${esc(c.k.code)} · minimum growth <b>${nv(c.k.tiers[0] ? c.k.tiers[0].g : NaN)}%</b></span>` : ''}</div>${tierTag}</div>
                  <div class="cx-tgrid" style="grid-template-columns:166px repeat(${tiles.length},minmax(0,1fr))"><label class="cx-field"><span class="cx-label">Growth yearly</span><div class="cx-suffix"><input class="cx-in ${bad ? 'bad' : ''}" data-k="gy${c.g.id}" data-inp="uIn" data-f="growth" data-g="${c.g.id}" inputmode="decimal" value="${esc(u.growth)}" aria-label="Growth yearly ${esc(c.g.name)} (%)"><span>%</span></div></label>
                    ${tiles.map(([l, v, d]) => `<div class="cx-soft" style="padding:16px"><span class="t-sm-b" style="white-space:nowrap">${l}</span><span class="t-h5">${c.gOk ? jt(v) : '—'}</span><span class="t-sm">${d}</span></div>`).join('')}</div>
                  ${bad ? `<div class="cx-alert err"><span class="ic">!</span><div><b>Group brand ini tidak dapat ikut</b>Growth di bawah tier terendah (${nv(c.k.tiers[0].g)}%). Naikkan growth, atau matikan Ikut di langkah 1. Admin HO dapat menambahkan group brand ini secara manual.</div></div>` : ''}</div>`; }).join('') || '<span class="t-sm">Belum ada group brand yang diikuti.</span>'}`;
          }
          // ---- 3 · Rate dan Batas Cair (mockup S20 Form 3)
          if (key === 'rate') {
            const keys = [set.semester && ['sem', 'Semester %'], set.yearly && ['yr', 'Yearly %'], FRon && ['fr', 'Fixed rebate %']].filter(Boolean);
            body = `<div class="cx-col"><h2 class="t-h4">Rate dan Batas Cair</h2><span class="t-sm">Sesuaikan rate bila perlu. Hanya total yang dibatasi: di atas maksimum ditandai, tidak diblok. Pencairan dihitung otomatis.</span></div>
              ${tg.map((c) => { const u = S.units[c.g.id]; const over = isFinite(c.cap) && c.total > c.cap + 0.0001;
                const recTxt = c.k ? `Rekomendasi sistem: ${keys.map(([k]) => (c.rec[k] !== null ? pc(c.rec[k]) : '—')).join(' + ')}${isFinite(c.cap) ? ` · maksimum ${pc(c.cap)}` : ''}` : 'Di luar kelas: rate diisi manual, tanpa maksimum.';
                const inp = ([k, l]) => { const has = c.rec[k] !== null; const filled = u[k] !== null && u[k] !== undefined && String(u[k]).trim() !== '';
                  return `<label class="cx-field"><span class="cx-label">${l}</span><div class="cx-suffix"><input class="cx-in" data-k="${k}${c.g.id}" data-inp="uIn" data-f="${k}" data-g="${c.g.id}" inputmode="decimal" value="${esc(filled ? u[k] : has ? fp(c.rec[k]) : '')}" aria-label="${esc(c.g.name)} ${l}"><span>%</span></div></label>`; };
                const pay = FRon ? [[`Pencairan ${esc(FRN)}`, c.frBudget]] : [set.semester && ['Pencairan S1', c.semS1], set.semester && ['Pencairan S2', c.semS2], set.yearly && ['Pencairan yearly', c.yrRp]].filter(Boolean);
                return `<div class="cx-sub"><div class="cx-between"><span class="t-h5">${esc(c.g.name)}</span><span class="t-sm">${recTxt}</span></div>
                  <div class="cx-rgrid" style="--n:${keys.length}">${keys.map(inp).join('')}<div class="cx-col" style="gap:4px"><span class="t-sm-b">Total</span><span class="t-h4">${pc(c.total)}</span>
                    <span>${over ? tag(`Di atas maksimum ${pc(c.cap)}`, 'warn') : isFinite(c.cap) ? tag('Dalam batas maksimum', 'ok') : tag('Tanpa maksimum', 'plain')}</span></div></div>
                  <hr class="cx-hr"><span class="t-strong">Pencairan jika target tercapai penuh</span>
                  <div class="cx-pgrid">${pay.map(([l, v]) => `<div class="cx-col"><span class="t-sm-b">${l}</span><span class="t-strong">${jt(v)}</span></div>`).join('')}</div></div>`; }).join('') || '<span class="t-sm">Belum ada group brand yang diikuti.</span>'}`;
          }
          // ---- 4 · Fixed Rebate Detail (mockup S20 Form 4 / Group): budget gabungan; customer group pilih toko + periode pencairan per toko
          if (key === 'fr') {
            const sum = (k) => tg.reduce((a, c) => a + c[k], 0);
            const usedAll = sum('used'); const budAll = sum('frBudget'); const overB = usedAll > budAll + 0.5;
            const rowsOf = (sec) => tg.flatMap((c) => (S.units[c.g.id].plan[sec] || []).map((x, j) => ({ c, x, j })));
            const at = (c, sec, j) => `data-g="${c.g.id}" data-sec="${sec}" data-j="${j}"`;
            const kk = (c, sec, j, f) => `data-k="${sec}${c.g.id}_${j}_${f}"`;
            const need = (bad) => (bad ? 'need' : '');
            const del = ({ c, j }, sec) => `<button type="button" class="cx-icon-btn" style="margin-bottom:8px" aria-label="Hapus baris" data-on="plDel" ${at(c, sec, j)}>${ico.x}</button>`;
            const months = ({ c, x, j }, sec) => `<label class="cx-field"><span class="cx-label">Mulai</span>${monthSel_(x.from, `data-chg="pl" ${at(c, sec, j)} data-f="from" aria-label="Mulai"`)}</label><label class="cx-field"><span class="cx-label">Sampai</span>${monthSel_(x.to, `data-chg="pl" ${at(c, sec, j)} data-f="to" aria-label="Sampai"`)}</label>`;
            const rp = ({ c, x, j }, sec, opt) => `<input class="cx-in md ${opt ? '' : need(!rpNum(x.val))}" ${kk(c, sec, j, 'v')} data-chg="plRp" ${at(c, sec, j)} inputmode="numeric" placeholder="${opt ? '0' : 'Rp'}" value="${esc(x.val)}" aria-label="Nilai (Rp)">`;
            const payOpts = [set.semester && 'Semester', set.yearly && 'Yearly'].filter(Boolean);
            const paySel = (val, attrs) => `<select class="cx-in md" ${attrs}>${payOpts.concat(payOpts.includes(val) ? [] : [val]).map((v) => `<option ${v === val ? 'selected' : ''}>${v}</option>`).join('')}</select>`;
            const rents = rowsOf('rent').filter(({ x }) => !GRP || x.store === S.rentStore);
            const rentRows = rents.map((o, n) => { const { c, x, j } = o; const payV = x.pay || payOpts[0] || 'Yearly';
              const foto = `<div class="cx-field"><span class="t-sm-b">Foto / attachment</span><div class="cx-row" style="gap:8px;min-height:36px"><label class="cx-btn cx-s" style="margin:0">Unggah Foto<input type="file" accept="image/*,.pdf" hidden data-chg="plFile" ${at(c, 'rent', j)}></label>
                ${(x.files || []).map((f, fi) => `<span class="cx-tag plain" title="${esc(f)}" style="max-width:200px"><span style="overflow:hidden;text-overflow:ellipsis">${esc(f)}</span><button type="button" style="border:0;background:none;padding:0;cursor:pointer;color:#304DDE;display:inline-flex" aria-label="Hapus ${esc(f)}" data-on="plFileDel" ${at(c, 'rent', j)} data-fi="${fi}">${ico.x}</button></span>`).join('') || tag('Belum ada foto', 'plain')}</div></div>`;
              const pos = `<label class="cx-field"><span class="cx-label">Deskripsi posisi</span><input class="cx-in md" ${kk(c, 'rent', j, 'p')} data-chg="pl" ${at(c, 'rent', j)} data-f="pos" placeholder="Mis. lantai 1, dekat pintu masuk" value="${esc(x.pos || '')}" aria-label="Deskripsi posisi"></label>`;
              return `<div class="cx-frblock"><div class="cx-frrow" style="grid-template-columns:minmax(0,1.3fr) minmax(0,1fr) minmax(0,0.9fr) minmax(0,0.9fr) 32px">
                  <label class="cx-field"><span class="cx-label">Objek sewa ${n + 1}</span><select class="cx-in md" data-chg="pl" ${at(c, 'rent', j)} data-f="obj" aria-label="Objek sewa ${n + 1}">${F.rent.items.concat(F.rent.items.includes(x.obj) ? [] : [x.obj]).map((v) => `<option ${v === x.obj ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></label>
                  <label class="cx-field"><span class="cx-label">Nilai (Rp)</span>${rp(o, 'rent')}</label>${months(o, 'rent')}${del(o, 'rent')}</div>
                ${GRP ? `<div class="cx-frrow" style="grid-template-columns:minmax(0,1fr) minmax(0,1.3fr)">${foto}${pos}</div>`
                  : `<div class="cx-frrow" style="grid-template-columns:minmax(0,0.8fr) minmax(0,1fr) minmax(0,1.3fr)"><label class="cx-field"><span class="cx-label">Periode pencairan</span>${paySel(payV, `data-chg="pl" ${at(c, 'rent', j)} data-f="pay" aria-label="Periode pencairan"`)}</label>${foto}${pos}</div>`}</div>`; }).join('');
            const actRows = rowsOf('act').map((o) => { const { c, x, j } = o; return `<div class="cx-frblock"><div class="cx-frrow" style="grid-template-columns:minmax(0,1.3fr) minmax(0,1fr) minmax(0,0.9fr) minmax(0,0.9fr) 32px">
                <label class="cx-field"><span class="cx-label">Jenis aktivitas</span><select class="cx-in md" data-chg="pl" ${at(c, 'act', j)} data-f="type" aria-label="Jenis aktivitas">${F.act.items.concat(F.act.items.includes(x.type) ? [] : [x.type]).map((v) => `<option ${v === x.type ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></label>
                <div class="cx-field"><span class="cx-between" style="gap:8px;flex-wrap:nowrap"><span class="cx-label">${x.on ? 'Nilai (Rp)' : 'Catatan'}</span><button type="button" class="cx-link" style="font-size:12px" data-on="plTg" ${at(c, 'act', j)} title="${x.on ? 'Ganti ke catatan (tanpa nilai)' : 'Ganti ke nilai (Rp)'}">${x.on ? 'Teks' : 'Rp'}</button></span>
                  ${x.on ? rp(o, 'act') : `<input class="cx-in md ${need(!String(x.note || '').trim())}" ${kk(c, 'act', j, 'n')} data-chg="pl" ${at(c, 'act', j)} data-f="note" placeholder="Keterangan aktivitas" value="${esc(x.note || '')}" aria-label="Catatan">`}</div>
                ${months(o, 'act')}${del(o, 'act')}</div></div>`; }).join('');
            const othRows = rowsOf('oth').map((o) => { const { c, x, j } = o; return `<div class="cx-frblock"><div class="cx-frrow" style="grid-template-columns:minmax(0,1.6fr) minmax(0,1fr) 32px">
                <label class="cx-field"><span class="cx-label">Objek / Keterangan</span><input class="cx-in md ${need(!String(x.obj || x.note || '').trim())}" ${kk(c, 'oth', j, 'o')} data-chg="pl" ${at(c, 'oth', j)} data-f="obj" placeholder="Mis. hadiah pencapaian target toko" value="${esc(x.obj || x.note || '')}" aria-label="Objek / Keterangan"></label>
                <label class="cx-field"><span class="cx-label">Nilai (Rp) · opsional</span>${rp(o, 'oth', true)}</label>${del(o, 'oth')}</div></div>`; }).join('');
            const block = (on, sec, title, desc, inner, rowsH, what) => (!on ? '' : `<div class="cx-sub" style="gap:0"><div class="cx-col" style="padding-bottom:12px"><span class="t-h5">${title}</span><span class="t-sm">${desc}</span></div>${inner || ''}
              ${rowsH || `<span class="t-sm" style="padding:12px 0;border-top:1px solid #EBEBEB">Belum ada ${what}.</span>`}
              <div style="padding-top:12px;border-top:1px solid #EBEBEB"><button type="button" class="cx-btn cx-s" data-on="plAdd" data-sec="${sec}">Tambah Baris</button></div></div>`);
            const storeRent = (code) => { const xs = rowsOf('rent').filter(({ x }) => x.store === code); return { n: xs.length, v: xs.reduce((a, { x }) => a + rpNum(x.val), 0) }; };
            const curPay = (rents[0] && rents[0].x.pay) || (S.payStore && S.payStore[S.rentStore]) || payOpts[0] || 'Yearly';
            const grpBar = !GRP ? '' : `<div class="cx-soft" style="display:grid;grid-template-columns:minmax(0,2fr) minmax(0,1fr);gap:12px;padding:16px;margin-bottom:8px">
                <label class="cx-field"><span class="cx-label">Cust ID (Toko)</span><select class="cx-in md" data-chg="rentStore" aria-label="Pilih toko">${part.codes.map((code) => `<option value="${esc(code)}" ${code === S.rentStore ? 'selected' : ''}>${esc(code)} · ${esc(storeName(code))}</option>`).join('')}</select></label>
                <label class="cx-field"><span class="cx-label">Periode pencairan</span>${paySel(curPay, 'data-chg="payStore" aria-label="Periode pencairan toko"')}</label></div>
              <span class="t-sm" style="padding-bottom:8px">${esc(storeName(S.rentStore))}: ${storeRent(S.rentStore).n} objek sewa · total ${jt(storeRent(S.rentStore).v)}. Periode pencairan berlaku untuk semua objek sewa di toko ini.</span>`;
            body = `<div class="cx-col"><h2 class="t-h4">Fixed Rebate Detail · ${esc(FRN)}</h2><span class="t-sm">Rincikan penggunaan fixed rebate. Total bernilai tidak boleh melebihi budget.</span></div>
              <div class="cx-soft" style="gap:10px;border:1px solid #D6D6D6"><div class="cx-between"><span class="t-strong">Total bernilai ${jt(usedAll)} dari budget ${jt(budAll)}</span>${overB ? tag('Melebihi budget', 'err') : tag('Dalam budget', 'ok')}</div>
                <div style="height:8px;border-radius:4px;background:#EBEBEB;overflow:hidden" role="img" aria-label="Pemakaian budget"><div style="height:100%;width:${budAll > 0 ? Math.min(100, usedAll / budAll * 100) : usedAll > 0 ? 100 : 0}%;background:${overB ? '#E6001C' : '#304DDE'}"></div></div>
                <span class="t-sm">${[F.rent.on && `Visibility Rent ${jt(sum('rentSum'))}`, F.act.on && `Aktivitas ${jt(sum('actSum'))}`, F.oth.on && sum('othSum') > 0 && `Lainnya ${jt(sum('othSum'))}`].filter(Boolean).join(' · ')}</span>
                ${GRP ? `<span class="t-sm">Total Visibility Rent per toko: ${part.codes.map((code) => { const s_ = storeRent(code); return `${esc(storeName(code))} ${jt(s_.v)} (${s_.n} objek)`; }).join(' · ')}</span>` : ''}</div>
              ${overB ? `<div class="cx-alert err"><span class="ic">!</span><div><b>Melebihi budget</b>Total bernilai ${jt(usedAll)} melebihi budget ${jt(budAll)}. Kurangi nilai, atau isi alasan di langkah Tinjau dan Ajukan.</div></div>` : ''}
              ${!tg.length ? '<span class="t-sm">Belum ada group brand yang diikuti.</span>' : `${block(F.rent.on, 'rent', 'Visibility Rent', GRP ? 'Pilih toko, lalu isi objek sewa, nilai (Rp), dan periode. Nilai selalu wajib.' : 'Objek sewa, nilai (Rp), dan periode. Nilai selalu wajib.', grpBar, rentRows, GRP ? `objek sewa untuk ${esc(storeName(S.rentStore))}` : 'objek sewa')}
              ${block(F.act.on, 'act', 'Aktivitas', 'Jenis aktivitas dan periode. Pilih bernilai (Rp) atau cukup teks.', '', actRows, 'aktivitas')}
              ${block(F.oth.on, 'oth', 'Lainnya', 'Baris bebas. Nilai (Rp) opsional; kosongkan bila cukup keterangan.', '', othRows, 'baris lain')}`}`;
          }
          // ---- 5 · Tinjau dan Ajukan (mockup S21): ringkasan, pengecekan, tahap selanjutnya
          if (key === 'review') {
            const live = ro && r && r.route && r.route.length && r.status !== 'DRAFT';
            const rt = live ? r.route : L.buildRoute('REGISTRATION', ch.layers.REGISTRATION || [], L.factsOf(p, ch, calc, checks));
            const roles = rt.filter((s) => s.status === 'RUN').map((s) => L.ROLES[s.role] || s.role);
            const cur = live ? L.currentStep(r) : rt.find((s) => s.status === 'RUN');
            const chkRows = checks.map((c) => { const st = sIdx(CHECK_STEP[c.code]); const val = String(S.reasons[c.key] || '');
              const kindTag = c.kind === 'hard' ? tag('Memblokir pengajuan', 'err') : c.kind === 'appr' ? tag('Alasan wajib', 'warn') : tag('Alasan opsional', 'plain');
              const right = c.kind === 'hard' ? `<div class="cx-col" style="justify-content:center">${!ro && st >= 0 ? `<button type="button" class="cx-link" style="align-self:flex-start" data-on="go" data-s="${st}">Perbaiki di langkah ${st + 1}</button>` : ''}</div>`
                : ro ? `<div class="cx-col"><span class="t-sm-b">Alasan CBD</span><span class="t-body">${esc(val || '—')}</span></div>`
                : `<label class="cx-field"><span class="cx-label">Alasan${c.kind === 'appr' ? '' : ' (opsional)'}</span><input class="cx-in ${c.kind === 'appr' && !val.trim() ? 'bad' : ''}" data-k="rs${c.key}" data-inp="reason" data-chg="noop" data-key="${c.key}" data-need="${c.kind === 'appr' ? 1 : ''}" value="${esc(val)}" placeholder="${c.kind === 'appr' ? 'Tulis alasan untuk approver' : 'Tambahkan alasan bila perlu'}">${c.kind === 'appr' && !val.trim() ? '<span class="cx-err">Alasan wajib diisi.</span>' : ''}</label>`;
              return `<div class="cx-chkrow"><div class="cx-col" style="gap:8px"><span class="t-strong">${esc(CHECK_TITLE[c.code] || c.label)}</span>${c.unit !== 'Pengajuan' || c.code !== 'BRAND_EXCLUDED' ? `<span class="t-sm">${c.unit !== 'Pengajuan' ? esc(c.unit) + ': ' : ''}${esc(c.label)}</span>` : ''}<span>${kindTag}</span></div>${right}</div>`; }).join('');
            const next = live ? `<span>${tag(L.REG_STATUS[r.status][0], TAGK[L.REG_STATUS[r.status][1]])}</span><span class="t-sm">${esc(statusNote({ r }) || '')}</span>`
              : roles.length ? `<span>${tag(`Menunggu approval ${L.ROLES[cur.role] || cur.role}`, 'info')}</span><span class="t-sm">Setelah diajukan, pendaftaran masuk ke approval ${esc(roles.join(', lalu '))}.</span>`
              : `<span>${tag('Menunggu MoU', 'info')}</span><span class="t-sm">Tidak ada layer approval yang berjalan: setelah diajukan, toko langsung menunggu generate MoU.</span>`;
            body = `<div class="cx-col"><h2 class="t-h4">Tinjau dan Pengecekan</h2><span class="t-sm">Periksa ringkasan dan isi alasan untuk pengecekan yang mewajibkannya sebelum mengajukan.</span></div>
              <div class="cx-table"><table><thead><tr><th>Group brand</th><th>Kelas dan Tier</th><th>Target yearly</th><th>Total rate</th><th>${FRon ? `Rebate ${esc(FRN)}` : 'Rebate estimasi'}</th></tr></thead><tbody>
                ${tg.map((c) => { const tn = set.yearly ? c.tierY : c.tierS; return `<tr><td class="t-strong">${esc(c.g.name)}</td><td>${c.k ? `Kelas ${esc(c.k.code)} · ${tn >= 0 ? 'Tier ' + (tn + 1) : 'di bawah tier'}` : 'Di luar kelas'}</td><td>${jt(c.annual)}</td><td>${pc(c.total)}</td><td class="t-strong">${jt(FRon ? c.frBudget : c.totalRp)}</td></tr>`; }).join('')
                  || '<tr><td colspan="5" class="t-sm">Belum ada group brand yang diikuti.</td></tr>'}</tbody></table></div>
              <div class="cx-sub" style="gap:0"><span class="t-h5" style="padding-bottom:12px">Pengecekan</span>
                ${chkRows || '<span class="t-sm" style="padding:14px 0;border-top:1px solid #EBEBEB">Lolos tanpa pengecekan. Semua nilai sesuai rekomendasi dan batas.</span>'}</div>
              <div class="cx-sub" style="gap:8px"><span class="t-h5">Tahap Selanjutnya</span>${next}</div>`;
          }
          // ---- Ringkasan & panel samping
          const totT = tg.reduce((a, c) => a + c.annual, 0); const usedAll = tg.reduce((a, c) => a + c.used, 0); const frT = tg.reduce((a, c) => a + c.frBudget, 0);
          const mechTxt = set.semester && set.yearly ? 'Semester dan yearly sesuai rate' : set.semester ? 'Semester sesuai rate' : set.yearly ? 'Yearly sesuai rate' : 'Tidak ada';
          const uniq = []; checks.forEach((c) => { if (!uniq.some((x) => x.code === c.code)) uniq.push(c); });
          const kv = (l, v) => `<div class="cx-col" style="gap:2px;padding:12px 0;border-top:1px solid #EBEBEB"><span class="t-sm-b">${l}</span><span class="t-body">${v}</span></div>`;
          const summary = `<section class="cx-card" style="gap:0"><h2 class="t-h5" style="padding-bottom:12px">Ringkasan</h2>
            ${kv('Group brand ikut', `${tg.length} dari ${calc.length}`)}${kv('Total baseline', `${jt(tg.reduce((a, c) => a + c.base, 0))} per bulan`)}${kv('Target yearly', jt(totT))}${kv('Rebate kondisional', mechTxt)}
            ${FRon ? kv('Fixed rebate', usedAll > 0 ? `${jt(usedAll)} dari budget ${jt(frT)}` : `Dirinci di langkah ${sIdx('fr') + 1}`) : ''}${kv('Estimasi total rebate', jt(tg.reduce((a, c) => a + c.totalRp, 0)))}
            ${kv(`Hasil Pengecekan · ${checks.length}`, `<span class="cx-row" style="gap:6px;padding-top:4px">${uniq.map((c) => tag(CHECK_TITLE[c.code] || c.label, c.kind === 'hard' ? 'err' : c.kind === 'appr' ? 'warn' : '')).join('') || tag('Tidak ada', 'ok')}</span>`)}</section>`;
          const extra = [];
          if (r && mode === 'approve') extra.push(`<section class="cx-card" style="border:2px solid #FFCD00"><h2 class="t-h5">Menunggu Anda: ${esc(L.ROLES[user.role] || user.role)}</h2>
            <label class="cx-field"><span class="cx-label">Komentar</span><textarea class="cx-in" data-k="cmt" data-inp="cmt" placeholder="Wajib diisi jika dikembalikan">${esc(S.comment)}</textarea></label>
            <div class="cx-row"><button type="button" class="cx-btn cx-p" data-on="approve">Setujui</button><button type="button" class="cx-btn cx-s" data-on="return">Kembalikan ke CBD</button></div></section>`);
          if (r && r.mou_no && ['AWAITING_DOCS', 'DOC_REVIEW', 'DOC_REVISION', 'REGISTERED'].includes(r.status)) extra.push(`<section class="cx-card"><div class="cx-between"><h2 class="t-h5">MoU dan Berkas</h2>${tag(L.REG_STATUS[r.status][0], TAGK[L.REG_STATUS[r.status][1]])}</div>
            <span class="t-body"><b>${esc(r.mou_no)}</b> <span class="t-sm">· di-generate ${L.dateTxt(r.mou_at)}${r.mou_by ? ' oleh ' + esc(r.mou_by) : ''}</span></span>
            <span class="t-sm">${(r.files || []).length ? (r.files || []).map((f) => esc(f.name)).join(', ') : 'Belum ada berkas diunggah.'}</span><button type="button" class="cx-btn cx-s" style="align-self:flex-start" data-on="mouDl">Unduh MoU</button></section>`);
          // ---- kepala, banner status, navigasi
          const stt = r ? L.REG_STATUS[r.status] : L.REG_STATUS.NEW;
          const head = X.head({ back: backHref, title: esc(part.name), tagHtml: tag(r ? stt[0] : 'Draft', r ? TAGK[stt[1]] : '') + (GRP ? ' ' + tag('Group', 'info plain') : '') + (viaExc ? ' ' + tag('Toko whitelist', 'warn') : ''), sub: `${esc(part.code)}${GRP ? ` · ${part.codes.length} toko` : ''}${r && r.revision > 1 ? ` · revisi ${r.revision}` : ''}`,
            actions: mode === 'edit' ? `<button type="button" class="cx-btn cx-t" data-on="cancel">Batalkan Pendaftaran</button><button type="button" class="cx-btn cx-s" data-on="draft">Simpan Draft</button>` : '' });
          let banner = '';
          if (r && r.status === 'RETURNED') { const s = r.route.find((x) => x.decision === 'RETURNED'); const who = r.dc_return ? 'Admin Sales DC' : s ? L.ROLES[s.role] || s.role : ''; const note = r.dc_return ? r.dc_return.note : s ? s.comment : '';
            banner = `<div class="cx-alert err"><span class="ic">!</span><div><b>Dikembalikan ${esc(who)}</b>${esc(note)} Perbaiki lalu ajukan ulang.</div></div>`; }
          else if (r && ro) banner = `<div class="cx-alert info"><span class="ic">i</span><div><b>${esc(stt[0])}</b>${esc(statusNote({ r }) || '')}</div></div>`;
          const blockText = hard.length ? `Perbaiki ${hard.length} temuan yang memblokir.` : missing ? `Isi alasan untuk ${missing} pengecekan.` : 'Siap diajukan.';
          const nav = `<div class="cx-between" style="padding-top:20px;border-top:1px solid #EBEBEB">${S.step > 0 ? '<button type="button" class="cx-btn cx-s lg" data-on="prev">Kembali</button>' : `<a class="cx-btn cx-s lg" href="${backHref}">Kembali ke Daftar</a>`}
            ${S.step < LAST ? (() => { const stop = key === 'target' && tg.some(belowTier); return `<div class="cx-row">${stop ? '<span class="t-sm">Perbaiki group brand yang tidak dapat ikut.</span>' : ''}<button type="button" class="cx-btn cx-p lg" data-on="next" ${stop ? 'disabled' : ''}>Lanjut: ${esc(STEPS[S.step + 1][1])}</button></div>`; })()
              : mode === 'edit' ? `<div class="cx-row"><span class="t-sm" style="color:${blocked ? '#B80016' : '#267346'}">${blockText}</span><button type="button" class="cx-btn cx-p lg" data-on="submit" ${blocked ? 'disabled' : ''}>${r && r.status === 'RETURNED' ? 'Ajukan Ulang' : 'Ajukan Pendaftaran'}</button></div>` : ''}</div>`;
          return `${head}${banner}${stepper}<div class="cx-layout narrow"><section class="cx-card" style="gap:20px">
              <fieldset ${ro ? 'disabled' : ''} class="cx-col" style="gap:16px;border:0;padding:0;margin:0">${body}</fieldset>
              ${S.err.length ? `<div class="cx-alert err"><span class="ic">!</span><div><b>Belum bisa diajukan</b><ul>${S.err.map((e) => `<li>${esc(e)}</li>`).join('')}</ul></div></div>` : ''}${nav}</section>
            <aside class="cx-sidecol">${summary}${extra.join('')}</aside></div>`;
        },
        on: Object.assign({
          go: (S, el) => { S.step = Number(el.dataset.s); window.scrollTo(0, 0); },
          next: (S) => { S.step = Math.min(LAST, S.step + 1); window.scrollTo(0, 0); },
          prev: (S) => { S.step = Math.max(0, S.step - 1); window.scrollTo(0, 0); },
          ikut: (S, el) => { const u = S.units[el.dataset.g]; u.joined = u.joined === false; },
          tag: (S, el) => { S.units[el.dataset.g].tag = el.value; },
          uIn: (S, el) => { S.units[el.dataset.g][el.dataset.f] = el.value.trim(); return true; },
          reason: (S, el) => { S.reasons[el.dataset.key] = el.value; if (el.dataset.need) el.classList.toggle('need', !el.value.trim()); },
          noop: () => {},
          plAdd: (S, el) => { const g = groups.find((x) => S.units[x.id].joined !== false); if (!g) return false; const P = S.units[g.id].plan; const sec = el.dataset.sec;
            const base = { store: GRP ? S.rentStore : part.codes[0], brand: g.members[0] };
            const pay0 = (S.payStore && S.payStore[S.rentStore]) || (set.semester ? 'Semester' : 'Yearly');
            if (sec === 'rent') P.rent.push(Object.assign(base, { obj: F.rent.items[0] || '', val: '', from: 'Jan', to: 'Des', pay: pay0, files: [], pos: '' }));
            if (sec === 'act') P.act.push(Object.assign(base, { type: F.act.items[0] || '', on: true, val: '', note: '', from: 'Jan', to: 'Des' }));
            if (sec === 'oth') P.oth.push(Object.assign(base, { on: true, obj: '', val: '', note: '' })); },
          plBrand: (S, el) => { const [ng, b] = el.value.split('|'); const g = el.dataset.g; const list = S.units[g].plan[el.dataset.sec]; const row = list[Number(el.dataset.j)]; row.brand = b;
            if (ng !== g) { list.splice(Number(el.dataset.j), 1); S.units[ng].plan[el.dataset.sec].push(row); } },
          plDel: (S, el) => { S.units[el.dataset.g].plan[el.dataset.sec].splice(Number(el.dataset.j), 1); },
          plTg: (S, el) => { const x = S.units[el.dataset.g].plan[el.dataset.sec][Number(el.dataset.j)]; x.on = !x.on; },
          pl: (S, el) => { S.units[el.dataset.g].plan[el.dataset.sec][Number(el.dataset.j)][el.dataset.f] = el.value; },
          plRp: (S, el) => { S.units[el.dataset.g].plan[el.dataset.sec][Number(el.dataset.j)].val = L.fmtThousand(el.value); },
          plFile: (S, el) => { const f = el.files && el.files[0]; if (!f) return false; const x = S.units[el.dataset.g].plan.rent[Number(el.dataset.j)]; x.files = (x.files || []).concat(f.name); },
          plFileDel: (S, el) => { S.units[el.dataset.g].plan.rent[Number(el.dataset.j)].files.splice(Number(el.dataset.fi), 1); },
          rentStore: (S, el) => { S.rentStore = el.value; },
          payStore: (S, el) => { S.payStore = S.payStore || {}; S.payStore[S.rentStore] = el.value; for (const u of Object.values(S.units)) u.plan.rent.forEach((x) => { if (x.store === S.rentStore) x.pay = el.value; }); },
          draft: (S) => { saveReg(S, p, ch, part, r, viaExc, false); return false; },
          submit: (S) => { const e = saveReg(S, p, ch, part, r, viaExc, true); if (e) { S.err = e; } else return false; },
          cancel: () => { if (!r) { go('/pendaftaran'); return false; } if (!confirm('Batalkan pendaftaran ini? Data pendaftaran tidak bisa diajukan lagi.')) return false; L.setStatus(r, 'CANCELLED', 'Dibatalkan CBD', UI.currentUser().id); DB.save(); flash('success', 'Pendaftaran dibatalkan.'); go('/pendaftaran'); return false; },
        }, sideOn(p, ch, part, r, mode, user, back)),
      });
    };
  }

  function saveReg(S, p, ch, part, r, viaExc, submit) {
    const user = UI.currentUser();
    if (!r) r = DB.insert(L.T.regs, { program_id: p.id, channel_id: ch.id, code: part.code, kind: part.kind, name: part.name, codes: part.codes.slice(), status: 'DRAFT', revision: 0,
      via_exception: viaExc, units: {}, reasons: {}, route: [], docs: { mou: '', files: {} }, review: { status: null, note: '' }, history: [], created_by: user.id, created_at: L.now(), updated_at: L.now() });
    r.units = clone(S.units); r.reasons = clone(S.reasons); r.codes = part.codes.slice(); r.updated_at = L.now();
    if (!submit) { if (r.status !== 'RETURNED') r.status = 'DRAFT'; DB.save(); flash('success', 'Draft pendaftaran disimpan.'); go(`/pendaftaran/form/${p.id}/${encodeURIComponent(part.code)}`); return null; }
    const { checks } = L.regCalc(r);
    const e = checks.filter((c) => c.kind === 'hard').map((c) => `${c.unit}: ${c.label}`).concat(checks.filter((c) => c.kind === 'appr' && !String(S.reasons[c.key] || '').trim()).map((c) => `${c.unit}: isi alasan (${c.label})`));
    if (e.length) { DB.save(); return e; }
    r.revision = (r.revision || 0) + 1; r.dc_return = null; r.route = L.makeRoute(r); r.submitted_at = L.now(); r.checks = checks;
    if (!r.route.some((s) => s.status === 'RUN')) { finishApproval(r); flash('success', 'Pendaftaran diajukan. Tidak ada layer approval yang berjalan: toko langsung menunggu generate MoU.'); }
    else { L.setStatus(r, 'IN_APPROVAL', r.revision > 1 ? 'Diajukan ulang' : 'Diajukan', user.id); const c = L.currentStep(r); flash('success', `<b>Pendaftaran diajukan.</b> Menunggu approval ${esc(L.ROLES[c.role] || c.role)}.`); }
    DB.save(); go('/pendaftaran'); return null;
  }
  function finishApproval(r) {
    r.dc_return = null;
    L.setStatus(r, 'MOU_PENDING', 'Approval selesai, menunggu generate MoU', null);
  }

  function sideOn(p, ch, part, r, mode, user, back) {
    const to = back ? back.slice(1) : null;
    return {
      cmt: (S, el) => { S.comment = el.value; },
      approve: (S) => { const s = L.currentStep(r); if (!s) return; Object.assign(s, { decision: 'APPROVED', by: user.id, at: L.now(), comment: S.comment.trim() });
        if (!L.currentStep(r)) { finishApproval(r); flash('success', `${esc(part.name)} disetujui. Toko menunggu generate MoU oleh Admin Sales DC.`); }
        else { const n = L.currentStep(r); r.updated_at = L.now(); flash('success', `${esc(part.name)} disetujui, diteruskan ke ${esc(L.ROLES[n.role] || n.role)}.`); }
        DB.save(); go('/approval'); return false; },
      return: (S) => { if (!S.comment.trim()) { alert('Isi komentar untuk CBD.'); return false; } const s = L.currentStep(r);
        Object.assign(s, { decision: 'RETURNED', by: user.id, at: L.now(), comment: S.comment.trim() }); L.setStatus(r, 'RETURNED', S.comment.trim(), user.id);
        DB.save(); flash('success', `${esc(part.name)} dikembalikan ke CBD.`); go('/approval'); return false; },
      mouDl: () => { L.downloadMou(r); return false; },
    };
  }

  route('/pendaftaran/form/:pid/:code', ({ pid, code }, q, { user }) => {
    const p = L.program(pid); const part = L.participant(decodeURIComponent(code));
    if (!p || !part) UI.fail('Data tidak ditemukan');
    const ch = chOf(p, part.channel); if (!ch || !L.regOpen(ch)) UI.fail('Pendaftaran belum dibuka', 'Channel toko ini belum membuka pendaftaran.');
    const r = L.activeReg(p.id, part.code);
    const st = r ? r.status : 'NEW';
    const canEdit = user.role === 'CBD' && ['NEW', 'DRAFT', 'RETURNED'].includes(st);
    if (!r && user.role !== 'CBD') UI.fail('Belum didaftarkan', 'Toko ini belum didaftarkan CBD.');
    if (!r) { const rs = rowStatus(p, part); if (!rs || rs.blocked) UI.fail('Tidak bisa didaftarkan', rs && rs.blocked ? rs.blocked : 'Baseline toko di bawah kelas terendah. Admin HO dapat mengajukannya lewat Toko Whitelist.'); }
    return X.page(`Pendaftaran · ${part.name}`, regForm(p, ch, part, r, canEdit ? 'edit' : 'view', user));
  });

  // ---------------------------------------------------------------- Approval (antrian approver & reviewer dokumen)
  route('/approval', ({}, q, { user }) => {
    return L.page('Approval', (root) => {
      L.view(root, {
        state: { tab: 'mine' },
        html: (S) => {
          const mine = L.myQueue(user);
          const all = L.regs().filter((r) => r.status === 'IN_APPROVAL');
          const list = S.tab === 'mine' ? mine : all;
          const cols = 'grid-template-columns: 130px minmax(220px,2fr) 200px 160px 220px 130px;';
          return `<div class="col-f" style="gap:6px"><h1 class="title">Approval</h1><p class="muted" style="margin:0">Pendaftaran yang menunggu keputusan ${esc(UI.h.ROLE_LABEL[user.role] || user.role)}.</p></div>
            <div class="grid-auto"><div class="card pad-s"><span class="lbl up">Menunggu Anda</span><span class="kpi-v" style="color:#304DDE">${mine.length}</span><span class="muted xs">approval pendaftaran</span></div>
              <div class="card pad-s"><span class="lbl up">Semua dalam proses</span><span class="kpi-v">${all.length}</span><span class="muted xs">di semua approver</span></div></div>
            <section class="card" style="padding:20px;display:flex;flex-direction:column;gap:16px"><div class="seg" role="group"><button type="button" class="${S.tab === 'mine' ? 'on' : ''}" data-on="tab" data-t="mine">Menunggu saya (${mine.length})</button><button type="button" class="${S.tab === 'all' ? 'on' : ''}" data-on="tab" data-t="all">Semua dalam proses (${all.length})</button></div>
              <div class="tblbox"><div style="min-width:1000px"><div class="gr" style="${cols}"><div class="th">Kode</div><div class="th">Toko / Customer Group</div><div class="th">Program · Channel</div><div class="th">Diajukan</div><div class="th">Tahap</div><div class="th">Aksi</div></div>
              ${list.map((r) => { const p = L.program(r.program_id); const ch = L.channel(r.channel_id); const cur = L.currentStep(r); const m = L.REG_STATUS[r.status]; const isMine = mine.includes(r);
                return `<div class="gr" style="${cols}"><div class="td b">${esc(r.code)}</div><div class="td c"><b>${esc(r.name)}</b><span class="muted">${esc(r.kind)}${r.via_exception ? ' · toko exception' : ''}</span></div>
                <div class="td c"><b>${esc(p.code)}</b><span class="muted">${esc(L.channelOf(ch.channel_code).name)}</span></div><div class="td c"><span>${L.dateTxt(r.submitted_at)}</span><span class="muted">${esc(userName(r.created_by))}</span></div>
                <div class="td c" style="gap:4px">${chip(m[0], m[1])}<span class="muted">${cur ? 'Di ' + esc(L.ROLES[cur.role] || cur.role) : ''}</span></div>
                <div class="td"><a class="btn sm ${isMine ? 'btn-p' : 'btn-s'}" href="#/approval/${r.id}">${isMine ? 'Putuskan' : 'Lihat'}</a></div></div>`; }).join('')
                || `<div class="td muted" style="justify-content:center;padding:24px">${S.tab === 'mine' ? 'Tidak ada yang menunggu Anda.' : 'Tidak ada pendaftaran dalam proses.'}</div>`}</div></div></section>`;
        },
        on: { tab: (S, el) => { S.tab = el.dataset.t; } },
      });
    });
  });
  route('/approval/:id', ({ id }, q, { user }) => {
    const r = L.reg(id); if (!r) UI.fail('Pendaftaran tidak ditemukan');
    const p = L.program(r.program_id); const ch = L.channel(r.channel_id);
    const part = L.participant(r.code) || { code: r.code, name: r.name, kind: r.kind, sub: '', dc: '', channel: ch.channel_code, codes: r.codes };
    const mine = L.myQueue(user).includes(r);
    const mode = mine ? 'approve' : 'view';
    return X.page(`Approval · ${r.name}`, regForm(p, ch, Object.assign({}, part, { codes: r.codes }), r, mode, user));
  });

  // ---------------------------------------------------------------- S17 · Toko Whitelist (Admin HO) + S18 Profil Toko
  route('/exception', ({}, q, { user }) => {
    if (!isHo(user)) UI.fail('Tidak ada akses', 'Toko Whitelist untuk Admin HO.');
    const X = L.cx; const { tag, modal } = X;
    const progs = L.programs().filter((p) => !L.programClosed(p) && L.channels(p.id).length);
    const sinceOf = (code) => { const n = String(code).split('').reduce((a, ch) => a + (ch.charCodeAt(0) || 0), 0); return `${MO[n % 12]} ${2019 + (n % 6)}`; };
    return X.page('Toko Whitelist', (root) => {
      L.view(root, {
        state: { prog: (progs[0] || {}).id, q: '', dc: '', ch: '', open: null },
        html: (S) => {
          const p = L.program(S.prog); if (!p) return '<div class="cx-card"><span class="t-sm">Belum ada program aktif.</span></div>';
          const all = [];
          for (const part of L.participants()) {
            const ch = chOf(p, part.channel); if (!ch) continue;
            const el = L.eligibility(p, ch, part); if (el.eligible || !el.top) continue;
            all.push({ part, ch, el, exc: L.exceptionOf(p.id, part.code), open: L.regOpen(ch) });
          }
          const qq = S.q.trim().toLowerCase();
          const vis = all.filter((x) => (!S.dc || x.part.dc === S.dc) && (!S.ch || x.part.channel === S.ch) && (!qq || (x.part.code + ' ' + x.part.name).toLowerCase().includes(qq)));
          const sent = all.filter((x) => x.exc).length;
          const tile = (l, v, d) => `<div class="cx-card" style="padding:20px;gap:6px"><span class="t-sm-b">${l}</span><span style="font:700 24px/32px Lato,sans-serif">${v}</span><span class="t-sm">${d}</span></div>`;
          let dlg = '';
          const cur = S.open ? all.find((x) => x.part.code === S.open) : null;
          if (cur) {
            const hist = L.regs().filter((r) => r.code === cur.part.code && r.program_id !== p.id && r.status !== 'CANCELLED').map((r) => { const q_ = L.program(r.program_id); return `${q_ ? q_.code.replace(/^LP-(\d{4}).*/, 'LP $1') : 'Program lain'}: ikut${r.via_exception ? ' sebagai whitelist' : ''}`; });
            dlg = modal(`Profil Toko · ${cur.part.name}`, `<div class="cx-grid4">${[['Kode', cur.part.code], ['DC', cur.part.dc], ['Channel', L.channelOf(cur.part.channel).name], ['Pelanggan sejak', sinceOf(cur.part.code)]].map(([l, v]) => `<div class="cx-col"><span class="t-sm-b">${l}</span><span class="t-body">${esc(v)}</span></div>`).join('')}</div>
              ${cur.exc ? `<div class="cx-alert ok"><span class="ic">✓</span><div><b>Sudah diajukan ke CBD</b>Toko masuk kelas A dan muncul di Daftar Toko CBD dengan penanda via whitelist.</div></div>` : !cur.open ? '<div class="cx-alert info"><span class="ic">i</span><div><b>Pendaftaran channel belum dibuka</b>Toko tetap dapat diajukan. CBD melihat label Belum dibuka sampai Fase Pendaftaran channel dipublikasikan.</div></div>' : ''}
              <span class="t-strong">Baseline vs minimum kelas A (Rp juta per bulan)</span>
              <div class="cx-table"><table><tbody>${cur.el.brands.filter((b) => b.best > 0 && isFinite(b.min)).map((b) => { const pct = Math.min(100, b.ratio);
                return `<tr><td class="t-strong" style="width:120px">${esc(b.g.name)}</td><td><div style="height:8px;border-radius:4px;background:#EBEBEB;overflow:hidden"><div style="height:100%;width:${pct}%;background:#304DDE"></div></div></td>
                  <td class="t-sm" style="width:150px">Baseline ${jtx(b.best)} dari minimum ${jtx(b.min)}</td><td class="t-sm-b" style="width:140px">${b.best >= b.min ? 'Memenuhi' : `Kurang Rp ${((b.min - b.best) / 1e6).toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} jt (${Math.round(b.ratio)}%)`}</td></tr>`; }).join('')}</tbody></table></div>
              <span class="t-sm">Baseline memakai nilai tertinggi antara sell-in dan sell-out. Batang menunjukkan persentase terhadap minimum kelas A.</span>
              <div class="cx-col"><span class="t-sm-b">Riwayat Program</span><span class="t-body">${esc(hist.join('; ') || 'Belum pernah ikut program')}</span></div>`,
              `<button type="button" class="cx-btn cx-t" data-on="closeDlg">Tutup</button>${cur.exc ? '' : `<button type="button" class="cx-btn cx-p" data-on="ajukan" data-code="${esc(cur.part.code)}">Ajukan ke CBD</button>`}`, 'l');
          }
          return `<div class="cx-col" style="gap:4px"><h1 class="t-h3" style="font-size:24px;line-height:32px">Toko Whitelist</h1><span class="t-sm">Toko yang baseline-nya di bawah kelas A untuk semua group brand. Ajukan ke CBD agar toko dapat didaftarkan sebagai kelas A.</span></div>
            <div class="cx-grid3">${tile('Toko whitelist', all.length, 'baseline di bawah kelas A')}${tile('Sudah diajukan', sent, 'terlihat di Daftar Toko CBD')}${tile('Belum diajukan', all.length - sent, 'menunggu keputusan Admin HO')}</div>
            <section class="cx-card" style="gap:16px"><div class="cx-row" style="align-items:flex-end;gap:12px">
                <label class="cx-field" style="width:340px;max-width:100%"><span class="cx-label">Program</span><select class="cx-in md" data-chg="prog">${progs.map((x) => `<option value="${x.id}" ${x.id === p.id ? 'selected' : ''}>${esc(x.code)} · ${esc(x.name)}</option>`).join('')}</select></label>
                <label class="cx-field" style="width:180px"><span class="cx-label">DC</span><select class="cx-in md" data-chg="dc"><option value="">Semua DC</option>${L.DCS.map((d) => `<option ${S.dc === d ? 'selected' : ''}>${d}</option>`).join('')}</select></label>
                <label class="cx-field" style="width:180px"><span class="cx-label">Channel</span><select class="cx-in md" data-chg="ch"><option value="">Semua channel</option>${L.channels(p.id).map((c) => `<option value="${c.channel_code}" ${S.ch === c.channel_code ? 'selected' : ''}>${esc(L.channelOf(c.channel_code).name)}</option>`).join('')}</select></label>
                <div class="cx-search" style="width:280px;max-width:100%;margin-left:auto"><input class="cx-in md" type="search" data-k="q" data-inp="q" value="${esc(S.q)}" placeholder="Cari kode atau nama toko" aria-label="Cari toko"></div></div>
              ${all.length ? `<div class="cx-table"><table><thead><tr><th>Kode</th><th>Toko</th><th>DC</th><th>Channel</th><th>Tipe</th><th>Terdekat ke kelas A</th><th>Status</th><th>Aksi</th></tr></thead><tbody>
                ${vis.map((x) => `<tr><td>${esc(x.part.code)}</td><td><div class="cx-col" style="gap:0;max-width:150px"><span class="t-strong">${esc(x.part.name)}</span><span class="t-sm">${esc(x.part.kind === 'Group' ? x.part.sub : (L.store(x.part.code) || {}).address || x.part.sub)}</span></div></td>
                  <td>${esc(x.part.dc)}</td><td>${esc(L.channelOf(x.part.channel).name)}</td><td>${esc(x.part.kind)}</td><td class="t-strong">${esc(x.el.top.g.name)} ${Math.round(x.el.top.ratio)}%</td>
                  <td><div class="cx-col" style="gap:4px;align-items:flex-start">${x.exc ? tag('Diajukan', 'ok') : tag('Belum diajukan')}${!x.open && !x.exc ? '<span class="t-sm">Channel belum dibuka</span>' : ''}</div></td>
                  <td><div class="cx-row" style="gap:8px;flex-wrap:nowrap"><button type="button" class="cx-btn cx-s sm" data-on="open" data-code="${esc(x.part.code)}">Lihat Detail</button>${x.exc ? '' : `<button type="button" class="cx-btn cx-t sm" data-on="ajukan" data-code="${esc(x.part.code)}">Ajukan</button>`}</div></td></tr>`).join('')
                  || '<tr><td colspan="8" class="t-sm" style="text-align:center;padding:24px">Tidak ada toko untuk filter ini.</td></tr>'}</tbody></table></div>
                <span class="t-sm">Menampilkan ${vis.length} dari ${all.length} toko whitelist</span>`
                : '<div class="cx-sub" style="align-items:center;text-align:center;padding:40px 24px;gap:6px"><span class="t-h5">Belum ada toko whitelist</span><span class="t-sm">Toko dengan baseline di bawah kelas A untuk semua group brand akan muncul di sini secara otomatis.</span></div>'}</section>${dlg}`;
        },
        on: {
          prog: (S, el) => { S.prog = Number(el.value); }, dc: (S, el) => { S.dc = el.value; }, ch: (S, el) => { S.ch = el.value; }, q: (S, el) => { S.q = el.value; return true; },
          open: (S, el) => { S.open = el.dataset.code; }, closeDlg: (S) => { S.open = null; },
          ajukan: (S, el) => { const code = el.dataset.code; if (!L.exceptionOf(S.prog, code)) DB.insert(L.T.exc, { program_id: S.prog, code, status: 'SUBMITTED', note: '', by: user.id, at: L.now() }); DB.save();
            const part = L.participant(code); flash('success', `${esc(part ? part.name : code)} diajukan ke CBD sebagai toko whitelist (kelas A).`); },
        },
      });
    });
  });

  // Master Data · Loyalty Customer Group dipindah ke lp-group.js (mockup S29–S34)
})();
