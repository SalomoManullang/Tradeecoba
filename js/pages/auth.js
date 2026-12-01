// Login demo, pilih / tambah tahun, ganti role, dashboard.
(function () {
  const { h, route, actions, clicks, session, done, go, flash, render } = UI;
  const { esc } = h;

  // Pilih role (tanpa login). Sementara hanya Admin HO dan satu CBD; role lain tetap ada di kode, nanti dibuka lagi di sini.
  // satu akun per role: Admin HO dan CBD Pekanbaru (akun lain tetap ada di data)
  const PICK_USERS = ['admin.ho@tradee.test', 'cbd.pku@tradee.test'];
  const roleLabel = (u) => { const r = h.ROLE_LABEL[u.role] || u.role; const extra = u.channel_codes ? u.channel_codes.join(', ') : u.lp_dc || '';
    const nm = String(u.name || '').replace(/\s*\(Demo\)$/, ''); const showName = nm && !nm.toLowerCase().startsWith(r.toLowerCase()) && nm !== extra;
    return [r, extra].filter(Boolean).join(' · ') + (showName ? ` (${nm})` : ''); };
  function roleSelect(sel) {
    return `<select class="form-control" id="role-pick" name="uid" required>${DB.t('users').filter((u) => PICK_USERS.includes(u.email) || u.id === sel).map((u) => `<option value="${u.id}" ${u.id === sel ? 'selected' : ''}>${esc(roleLabel(u))}</option>`).join('')}</select>`;
  }

  // Kerangka halaman login-3 Tradee: background login6.png + kotak di kiri / tengah
  function loginShell(colLeft, colMain, inner) {
    return `<div class="kt-grid kt-grid--ver kt-grid--root kt-page">
      <div class="kt-grid kt-grid--hor kt-grid--root kt-login kt-login--v3 kt-login--signin" id="kt_login">
        <div class="login-bg"></div>
        <div class="login-wrap"><div class="row m-0">
          <div class="${colLeft}"></div>
          <div class="${colMain}">
            <div class="kt-grid__item kt-grid__item--fluid kt-login__wrapper"><div class="kt-login__container">
              <div class="kt-login__logo text-center">
                <a><img style="width:100%; max-width:400px; margin-bottom:10px" src="assets/paragon/tradee_highrest.png"></a><br>
                <a>powered by</a> <a><img style="width:100px" src="assets/paragon/logo-paragon-blue.png"></a>
              </div>
              ${inner}
            </div></div>
          </div>
        </div></div>
      </div></div>`;
  }

  route('/login', () => {
    if (UI.currentUser()) UI.redirect('/lobby');
    return {
      title: 'Login', bare: true, html: loginShell('col-lg-1', 'col-lg-4', `
        <div class="kt-login__signin">
          <div class="kt-login__head"><h3 class="kt-login__title">Pilih Role</h3></div>
          <!--flash-->
          <form data-action="login">
            <label class="kt-font-bold mb-2" for="role-pick">Masuk sebagai</label>
            ${roleSelect()}<br>
            <button type="submit" class="btn btn-brand btn-elevate kt-login__btn-primary">Masuk</button>
          </form>
          <div class="small text-muted mt-4">Prototype front-end: tanpa login. Pilih role untuk masuk; data dummy tersimpan di browser ini.</div>
        </div>`),
    };
  }, { public: true });

  actions.login = (f) => {
    const u = DB.byId('users', Number(f.get('uid')));
    if (!u) { flash('danger', 'Pilih role terlebih dahulu.'); render(); return; }
    session.set({ userId: u.id });
    go('/lobby');
  };
  clicks.loginAs = (d) => {
    const s = session.get();
    session.set({ userId: Number(d.id) });
    go(s.year ? '/' : '/lobby');
  };
  actions.switchRole = (f) => { const s_ = session.get(); session.set({ userId: Number(f.get('uid')) }); go(s_.year ? '/' : '/lobby'); };
  clicks.goLobby = () => go('/lobby');
  clicks.toggleAside = () => { const a = document.getElementById('kt_aside'); if (a) a.classList.toggle('kt-aside--on'); };

  route('/logout', () => { session.clear(); UI.redirect('/login'); }, { noYear: true });

  route('/switch', ({}, q, { user }) => ({
    title: 'Ganti Role', bare: true, html: loginShell('col-lg-4', 'col-lg-4', `
      <div class="kt-login__signin">
        <div class="kt-login__head"><h3 class="kt-login__title">Ganti Role (demo)</h3></div>
        <p class="text-center text-muted">Sekarang: ${esc(user.name)} (${h.ROLE_LABEL[user.role]})</p>
        <form data-action="switchRole"><label class="kt-font-bold mb-2" for="role-pick">Masuk sebagai</label>${roleSelect(user.id)}<br>
          <button type="submit" class="btn btn-brand btn-elevate kt-login__btn-primary">Ganti Role</button></form>
        <div class="text-center mt-3"><a href="#/" class="btn btn-secondary btn-sm">Batal</a></div>
      </div>`),
  }), { noYear: true });

  // ---------------------------------------------------------------- lobby (Choose Year)
  route('/lobby', ({}, q, { user }) => {
    const isHo = h.SETUP_ROLES.includes(user.role);
    const years = DB.t('years').filter((y) => y.is_active || isHo).sort((a, b) => a.year - b.year);
    return {
      title: 'Lobby', bare: true, html: loginShell('col-lg-4', 'col-lg-4', `
        <div class="kt-login__signin">
          <div class="kt-login__head" style="margin-bottom:10px"><h3 class="kt-login__title">Choose Year</h3></div>
          <!--flash-->
          <br>
          <div class="row">
            ${years.map((y) => `<div class="col-lg-4 mb-3"><button type="button" class="btn ${y.is_active ? 'btn-brand' : 'btn-secondary'} btn-elevate kt-login__btn-primary" style="width:100%"
              data-click="chooseYear" data-year="${y.year}" title="${y.is_active ? '' : 'Nonaktif'}"><p style="font-size:30px; margin:0px; font-weight:600">${y.year}</p></button></div>`).join('')}
          </div>
          ${isHo ? `<div class="kt-portlet mt-3"><div class="kt-portlet__body p-3">
            <div class="kt-font-bold mb-2">Tambah tahun program <span class="menu-new">BARU</span></div>
            <form data-action="addYear" class="d-flex gap-2">
              <input type="number" name="year" class="form-control" min="2020" max="2100" placeholder="${new Date().getFullYear() + 1}" required>
              <input type="text" name="note" class="form-control" placeholder="Catatan (opsional)">
              <button class="btn btn-brand">Tambah</button>
            </form>
            <div class="form-text small text-muted mt-2">Aktif/nonaktifkan: ${years.map((y) => `<a href="#" class="mr-2" data-click="toggleYear" data-year="${y.year}">${y.year} <i class="la la-toggle-${y.is_active ? 'on' : 'off'}"></i></a>`).join('')}</div>
          </div></div>` : ''}
          <div class="text-center mt-2"><span class="text-muted small">${esc(user.name)} (${h.ROLE_LABEL[user.role]}) · </span><a href="#/logout" class="small">Logout</a></div>
        </div>`),
    };
  }, { noYear: true });

  clicks.chooseYear = (d) => { session.set({ year: Number(d.year) }); go('/'); };
  clicks.toggleYear = (d) => { const y = DB.t('years').find((x) => x.year === Number(d.year)); y.is_active = !y.is_active; DB.save(); render(); };
  actions.addYear = (f) => {
    const year = Number(f.get('year'));
    if (!Number.isInteger(year) || year < 2020 || year > 2100) { flash('danger', 'Tahun tidak valid'); render(); return; }
    const ex = DB.t('years').find((y) => y.year === year);
    if (ex) ex.is_active = true; else DB.t('years').push({ year, is_active: true, note: f.get('note') || null });
    done('success', `Tahun ${year} ditambahkan. Silakan pilih tahun lalu buat program.`, '/lobby');
  };
  clicks.resetData = () => {
    if (!confirm('Kembalikan semua data demo ke kondisi awal? Semua perubahan Anda akan hilang.')) return;
    DB.reset();
    session.set({ year: 2027 });
    flash('success', 'Data demo sudah di-reset.');
    go('/');
  };

  // ---------------------------------------------------------------- dashboard
  // Dashboard: langsung ke halaman utama role (mengikuti mockup Program Setup)
  route('/', ({}, q, { user }) => {
    if (h.SETUP_ROLES.includes(user.role)) UI.redirect('/setup');
    if (user.role === 'CBD') UI.redirect('/pendaftaran');
    if (['ADMIN_SALES_DC', 'ADMIN_DC'].includes(user.role)) UI.redirect('/berkas/generate');
    UI.redirect('/approval');
  });
  route('/dashboard-lama', ({}, q, { user, year }) => {
    const programs = DB.where('programs', (p) => p.year === year);
    const isHo = h.SETUP_ROLES.includes(user.role);
    const pending = UI.pendingFor(user, year);
    const SM = window.SetupModel;
    const cards = programs.map((p) => {
      const phaseSum = SM.programSummary(p.id);
      const regs = DB.where('registrations', (x) => x.program_id === p.id);
      const pays = DB.where('payouts', (d) => regs.some((x) => x.id === d.registration_id));
      const sum = (st, comp) => pays.filter((d) => d.status === st && (!comp || d.component === comp)).reduce((s, d) => s + d.amount, 0);
      const chs = DB.where('programChannels', (c) => c.program_id === p.id).map((c) => {
        return `<span class="mr-2">${esc(window.Engine.channelName(c))} (${regs.filter((x) => x.program_channel_id === c.id && x.status !== 'rejected').length})</span>`;
      }).join('');
      const stat = (label, val) => `<div class="col-6 col-lg-3"><div class="stat bg-light rounded"><div class="label">${label}</div><div class="value">${val}</div></div></div>`;
      return `<div class="card mb-3">
        <div class="card-header d-flex justify-content-between align-items-center"><span>${esc(p.name)}&nbsp;<span class="text-muted fw-normal">· ${esc(p.code)}</span></span><span class="badge badge-light">${SM.summaryLabel(p.id)}</span></div>
        <div class="card-body">
          <div class="row g-3">${stat('Registrasi disetujui', regs.filter((x) => x.status === 'approved').length)}${stat('Menunggu approval', regs.filter((x) => x.status === 'in_review').length)}
            ${stat('Dibayar · Conditional', h.rpShort(sum('paid', 'CONDITIONAL')))}${stat('Dibayar · Fix', h.rpShort(sum('paid', 'FIX')))}</div>
          <div class="d-flex gap-3 flex-wrap mt-3 small text-muted">
            <span><i class="bi bi-calendar3"></i> ${h.date(p.period_start)} – ${h.date(p.period_end)}</span>
            <span><i class="bi bi-diagram-3"></i> Channel: ${chs || '-'}</span>
          </div>
          <div class="mt-3 d-flex gap-2 flex-wrap">
            ${isHo ? `<a class="btn btn-sm btn-outline-brand" href="#/setup/${p.id}/header"><i class="bi bi-sliders"></i> Program Setup</a>` : ''}
            ${user.role === 'CBD' && SM.programHas(p.id, 'REGISTRATION', SM.isPublished) ? '<a class="btn btn-sm btn-outline-brand" href="#/registration"><i class="bi bi-shop"></i> Registrasi toko</a><a class="btn btn-sm btn-outline-brand" href="#/monitoring"><i class="bi bi-camera"></i> Monitoring</a>' : ''}
            ${phaseSum.anyRunning ? `<a class="btn btn-sm btn-outline-brand" href="#/registration/participants?program=${p.id}"><i class="bi bi-people"></i> Peserta</a>
              <a class="btn btn-sm btn-outline-brand" href="#/payout/program/${p.id}"><i class="bi bi-cash-coin"></i> Payout</a>` : ''}
          </div>
        </div></div>`;
    }).join('');
    const tips = {
      ADMIN_HO: 'Coba: Program Setup → clone program / ubah kelas per brand, rumus, approval layer → Simulasi → Validasi & publish.',
      SUPERADMIN: 'Superadmin punya akses Program Setup yang sama dengan Admin HO, plus memantau audit log.',
      CBD: 'Coba: Registration → pilih channel → isi baseline & growth per brand. Lalu Monitoring → upload evidence per lead measure.',
      ADMIN_DC: 'Coba: Inbox Approval (layer Admin DC) atau Payout → ajukan Conditional / Fix.',
      ABL: 'Coba: Inbox Approval. Registrasi dengan growth per brand ≥ 70% sudah auto-approved di layer ABL.',
      CHADEV: 'Coba: Inbox Approval → layer akhir Registration.',
      FINANCE: 'Coba: Inbox Approval → payout Conditional / Fix.',
      HEAD_FINANCE: 'Coba: Inbox Approval → final approval payout.',
    };
    const n = pending.registration.length + pending.monitoring.length + pending.payout.length;
    return {
      title: 'Dashboard', html: `<div class="cps cps-app"><div class="cps-list">
      <div class="page-head"><div><h1>Dashboard ${year}</h1><div class="sub">Ringkasan program loyalty tahun ${year}</div></div>
        ${!isHo && n ? `<a href="#/inbox" class="btn btn-brand"><i class="bi bi-inbox"></i> ${n} menunggu Anda</a>` : ''}</div>
      <div class="alert alert-light alert-elevate py-2 small"><i class="flaticon2-light kt-font-brand mr-2"></i> ${tips[user.role] || ''} Gunakan <a href="#/switch">Ganti role</a> untuk melihat alur dari sisi lain.</div>
      ${cards || `<div class="card"><div class="card-body text-center py-5"><i class="bi bi-inboxes fs-1 text-muted"></i><p class="mt-2 mb-3">Belum ada program di tahun ${year}.</p>
        ${isHo ? '<a href="#/setup/new" class="btn btn-brand">Buat program</a> <a href="#/setup" class="btn btn-outline-brand">Clone dari tahun lain</a>' : '<p class="text-muted small">Program dibuat oleh Admin HO lewat Program Setup.</p>'}</div></div>`}</div></div>`,
    };
  });
})();
