// Master Data · Loyalty Customer Group, mengikuti mockup Final Design S29–S34:
// S29 Daftar Group (baris bisa dibuka, drawer Filter) · S30 Detail · S31 Buat Group · S32 Ubah Group · S33 Hapus · S34 Keluarkan Toko
(function () {
  const { route, go, flash } = UI;
  const L = window.LP; const DB = window.DB;
  const { esc } = L;
  const X = L.cx; const { tag, modal, ico } = X;
  const clone = (x) => JSON.parse(JSON.stringify(x));
  const canUse = (u) => ['CBD', 'ADMIN_HO', 'SUPERADMIN'].includes(u.role);
  const userDc = (u) => (u.role === 'CBD' ? u.lp_dc || null : null);
  const chName = (code) => L.channelOf(code).name;
  const storeName = (c) => (L.store(c) || {}).name || c;
  const storeCh = (c) => (L.store(c) || {}).channel;
  const groupCh = (g) => g.channel || storeCh(g.members[0]);
  const statusOf = (g) => g.status || 'Aktif';
  const dDate = (iso) => L.dateTxt(iso);
  // pendaftaran aktif yang memakai group / toko
  const regOfGroup = (g) => L.regs().filter((r) => r.code === g.code && r.status !== 'CANCELLED').sort((a, b) => b.id - a.id)[0];
  const regOfStore = (c) => L.regs().filter((r) => r.code === c && r.status !== 'CANCELLED').sort((a, b) => b.id - a.id)[0];
  const progCode = (r) => (L.program(r.program_id) || {}).code || '';
  const versionsOf = (g) => g.versions && g.versions.length ? g.versions : [{ v: 1, at: g.created_at, note: `Group dibuat: ${g.members.map(storeName).join(', ')} · ${chName(groupCh(g))}` }];
  const ICO_FILTER = '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M2 3h12l-4.5 5.5V13l-3 1.5V8.5z"/></svg>';
  const ICO_CHEV = (open) => `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="${open ? 'M4 6l4 4 4-4' : 'M6 4l4 4-4 4'}"/></svg>`;
  const ICO_SORT = '<svg width="10" height="12" viewBox="0 0 10 12" fill="currentColor" aria-hidden="true"><path d="M5 1l3 4H2zM5 11L2 7h6z"/></svg>';

  // ---------------------------------------------------------------- S29 · Daftar Group
  route('/customer-group', ({}, q, { user }) => {
    if (!canUse(user)) UI.fail('Tidak ada akses');
    const dc = userDc(user);
    const D0 = { dc: [], ch: [], st: '' };
    return X.page('Loyalty Customer Group', (root) => {
      L.view(root, {
        state: { q: '', open: {}, fl: clone(D0), df: null, sort: { k: null, dir: 1 }, dlg: null, sel: null },
        html: (S) => {
          const groups = L.custGroups().filter((g) => !dc || g.dc === dc);
          const storesIn = groups.reduce((a, g) => a + g.members.length, 0);
          const singles = L.stores().filter((s) => (!dc || s.dc === dc) && !L.groupOfStore(s.code)).length;
          const qq = S.q.trim().toLowerCase(); const fl = S.fl;
          let rows = groups.filter((g) => (!qq || [g.code, g.name].concat(g.members, g.members.map(storeName)).join(' ').toLowerCase().includes(qq))
            && (!fl.dc.length || fl.dc.includes(g.dc)) && (!fl.ch.length || fl.ch.includes(groupCh(g))) && (!fl.st || statusOf(g) === fl.st));
          const key = { code: (g) => g.code, name: (g) => g.name, dc: (g) => g.dc, ch: (g) => chName(groupCh(g)), n: (g) => g.members.length, st: (g) => statusOf(g) };
          if (S.sort.k) rows = rows.slice().sort((a, b) => { const x = key[S.sort.k](a), y = key[S.sort.k](b); return (x > y ? 1 : x < y ? -1 : 0) * S.sort.dir; });
          const th = (k, l) => `<th><button type="button" class="cx-sortth" data-on="sort" data-k="${k}">${l}<span>${ICO_SORT}</span></button></th>`;
          const chips = [fl.dc.length && ['dc', `DC: ${fl.dc.join(', ')}`], fl.ch.length && ['ch', `Channel: ${fl.ch.map(chName).join(', ')}`], fl.st && ['st', `Status: ${fl.st}`]].filter(Boolean);
          const tile = (l, v, d) => `<div class="cx-card" style="padding:20px;gap:6px"><span class="t-sm-b">${l}</span><span style="font:700 24px/32px Lato,sans-serif">${v}</span><span class="t-sm">${d}</span></div>`;
          const body = rows.map((g) => { const op = !!S.open[g.code]; const st = statusOf(g);
            return `<tr class="${op ? 'sel' : ''}"><td style="width:40px"><button type="button" class="cx-icon-btn" aria-expanded="${op}" aria-label="${op ? 'Tutup' : 'Lihat'} anggota ${esc(g.name)}" data-on="tog" data-code="${esc(g.code)}">${ICO_CHEV(op)}</button></td>
              <td class="t-strong">${esc(g.code)}</td><td class="t-strong">${esc(g.name)}</td><td>${esc(g.dc)}</td><td>${esc(chName(groupCh(g)))}</td><td>${g.members.length} toko</td><td>${tag(st, st === 'Aktif' ? 'ok' : '')}</td>
              <td><div class="cx-row" style="gap:8px;flex-wrap:nowrap"><a class="cx-btn cx-s sm" href="#/customer-group/${g.id}">Detail</a><button type="button" class="cx-icon-btn red" aria-label="Hapus ${esc(g.name)}" data-on="askDel" data-id="${g.id}">${ico.trash}</button></div></td></tr>
              ${op ? `<tr class="sel"><td></td><td colspan="7" style="padding:8px 12px 20px"><div class="cx-col" style="gap:12px"><span class="t-h5">Anggota Saat Ini</span>
                <div class="cx-table"><table><thead><tr><th>Cust ID</th><th>Nama Toko</th><th>Channel</th><th>Status</th></tr></thead><tbody>${g.members.map((c) => `<tr><td class="t-strong">${esc(c)}</td><td>${esc(storeName(c))}</td><td>${esc(chName(storeCh(c)))}</td><td>${tag('Aktif', 'ok')}</td></tr>`).join('')}</tbody></table></div></div></td></tr>` : ''}`; }).join('');
          // drawer filter
          let drawer = '';
          if (S.df) { const df = S.df; const dcs = [...new Set(L.custGroups().map((g) => g.dc))]; const chs = [...new Set(L.custGroups().map(groupCh))];
            const box = (k, list, lbl) => `<div class="cx-field"><span class="cx-label">${lbl}</span><div class="cx-sub" style="padding:8px 12px;gap:4px">${list.map((v) => `<label class="cx-check"><input type="checkbox" data-chg="dfTg" data-k="${k}" data-v="${esc(v)}" ${df[k].includes(v) ? 'checked' : ''}><span>${esc(k === 'ch' ? chName(v) : v)}</span></label>`).join('')}</div></div>`;
            drawer = `<div class="cx-ov" style="justify-content:flex-end;padding:0" data-on="dfClose"></div><aside class="cx-drawer" role="dialog" aria-modal="true" aria-label="Filter"><div class="cx-between" style="padding:24px"><h2 class="t-h4">Filter</h2><button type="button" class="cx-icon-btn" aria-label="Tutup" data-on="dfClose">${ico.x}</button></div>
              <div class="cx-col" style="gap:20px;padding:0 24px;flex:1;overflow-y:auto">${dc ? '' : box('dc', dcs, 'DC')}${box('ch', chs, 'Channel')}
                <label class="cx-field"><span class="cx-label">Status</span><select class="cx-in md" data-chg="dfSt"><option value="">Semua status</option>${['Aktif', 'Nonaktif'].map((s) => `<option ${df.st === s ? 'selected' : ''}>${s}</option>`).join('')}</select></label></div>
              <div class="cx-between" style="padding:24px">${df.dc.length || df.ch.length || df.st ? '<button type="button" class="cx-link" data-on="dfReset">Hapus Filter</button>' : '<span></span>'}<div class="cx-row"><button type="button" class="cx-btn cx-s" data-on="dfClose">Batal</button><button type="button" class="cx-btn cx-p" data-on="dfApply">Terapkan</button></div></div></aside>`; }
          // dialog hapus
          let dlg = '';
          const sel = S.sel ? L.custGroup(S.sel) : null;
          if (S.dlg === 'hapus' && sel) { const r = regOfGroup(sel);
            dlg = r ? modal(`Hapus ${sel.name}?`, `<span class="t-body">Group yang sudah terdaftar di program tidak dapat dihapus.</span><div class="cx-alert warn"><span class="ic">!</span><div><b>${esc(sel.name)} terdaftar di ${esc(progCode(r))}</b>Nonaktifkan group ini sebagai gantinya agar tidak muncul untuk pendaftaran berikutnya.</div></div>`, '<button type="button" class="cx-btn cx-t" data-on="closeDlg">Tutup</button>')
              : modal(`Hapus ${sel.name}?`, `<span class="t-body">${esc(sel.name)} dan ${sel.members.length} anggotanya dilepas. Toko tersebut kembali menjadi toko single.</span>`, '<button type="button" class="cx-btn cx-t" data-on="closeDlg">Batal</button><button type="button" class="cx-btn cx-danger-p" data-on="doDel">Hapus Group</button>'); }
          return `<div class="cx-between"><h1 class="t-h3" style="font-size:24px;line-height:32px">Loyalty Customer Group</h1><a class="cx-btn cx-p" href="#/customer-group/new">Buat Group</a></div>
            <div class="cx-grid3">${tile('Customer Group', groups.length, `${groups.filter((g) => statusOf(g) === 'Aktif').length} aktif`)}${tile('Toko dalam Group', storesIn, 'didaftarkan lewat group')}${tile('Toko Single', singles, 'bisa ditambahkan ke group')}</div>
            <section class="cx-card" style="gap:16px"><h2 class="t-h5">Daftar Group</h2>
              <div class="cx-row" style="gap:12px"><div class="cx-search" style="flex:0 1 440px"><input class="cx-in md" type="search" data-k="q" data-inp="q" value="${esc(S.q)}" placeholder="Cari Group ID, nama group, atau toko" aria-label="Cari group"></div>
                <button type="button" class="cx-btn cx-t" data-on="dfOpen">${ICO_FILTER}Filter${chips.length ? ` (${chips.length})` : ''}</button></div>
              ${chips.length ? `<div class="cx-row" style="gap:8px">${chips.map(([k, l]) => `<span class="cx-pill">${esc(l)}<button type="button" aria-label="Hapus filter" data-on="clrChip" data-k="${k}">${ico.x}</button></span>`).join('')}<button type="button" class="cx-link" data-on="clrAll">Hapus Filter</button></div>` : ''}
              ${!groups.length ? '<div class="cx-sub" style="align-items:center;text-align:center;padding:40px 24px;gap:6px"><span class="t-h5">Belum ada Customer Group</span><span class="t-sm">Buat group untuk mendaftarkan beberapa toko sebagai satu kesatuan.</span><a class="cx-btn cx-p" href="#/customer-group/new">Buat Group</a></div>'
                : !rows.length ? `<div class="cx-sub" style="align-items:center;text-align:center;padding:40px 24px;gap:6px"><span class="t-h5">Tidak ada group yang cocok</span><span class="t-sm">Ubah kata kunci atau filter.</span><button type="button" class="cx-btn cx-s sm" data-on="clrAll">Atur Ulang Filter</button></div>`
                : `<div class="cx-table"><table><thead><tr><th></th>${th('code', 'Group ID')}${th('name', 'Nama Group')}${th('dc', 'DC')}${th('ch', 'Channel')}${th('n', 'Jumlah Toko')}${th('st', 'Status')}<th>Aksi</th></tr></thead><tbody>${body}</tbody></table></div>`}
              <span class="t-sm">Menampilkan ${rows.length} dari ${groups.length} group</span></section>${drawer}${dlg}`;
        },
        on: {
          q: (S, el) => { S.q = el.value; return true; },
          tog: (S, el) => { S.open[el.dataset.code] = !S.open[el.dataset.code]; },
          sort: (S, el) => { const k = el.dataset.k; S.sort = S.sort.k === k ? { k, dir: -S.sort.dir } : { k, dir: 1 }; },
          dfOpen: (S) => { S.df = clone(S.fl); }, dfClose: (S) => { S.df = null; },
          dfTg: (S, el) => { const a = S.df[el.dataset.k]; const v = el.dataset.v; const i = a.indexOf(v); if (i >= 0) a.splice(i, 1); else a.push(v); },
          dfSt: (S, el) => { S.df.st = el.value; }, dfReset: (S) => { S.df = clone(D0); }, dfApply: (S) => { S.fl = S.df; S.df = null; },
          clrChip: (S, el) => { const k = el.dataset.k; S.fl[k] = k === 'st' ? '' : []; }, clrAll: (S) => { S.fl = clone(D0); S.q = ''; },
          askDel: (S, el) => { S.sel = Number(el.dataset.id); S.dlg = 'hapus'; }, closeDlg: (S) => { S.dlg = null; },
          doDel: (S) => { const g = L.custGroup(S.sel); DB.remove(L.T.groups, (x) => x.id === S.sel); DB.save(); S.dlg = null; flash('success', `<b>Group dihapus.</b> ${esc(g.name)} dihapus dan anggotanya kembali menjadi toko single.`); },
        },
      });
    });
  });

  // ---------------------------------------------------------------- S30 Detail · S31 Buat · S32 Ubah
  function groupPage(user, g, mode) {
    // mode: view | edit | new
    const dc = userDc(user);
    return X.page(mode === 'new' ? 'Buat Loyalty Customer Group' : g.name, (root) => {
      const blank = () => ({ name: '', status: 'Aktif', dc: dc || '', ch: '', members: [] });
      const fromG = () => ({ name: g.name, status: statusOf(g), dc: g.dc, ch: groupCh(g), members: g.members.slice() });
      L.view(root, {
        state: { mode, f: mode === 'new' ? blank() : fromG(), dlg: null, rm: null, pk: null, err: {} },
        html: (S) => {
          const f = S.f; const isNew = S.mode === 'new'; const isEdit = S.mode === 'edit'; const editing = isNew || isEdit;
          const orig = isNew ? blank() : fromG(); const dirty = JSON.stringify(f) !== JSON.stringify(orig);
          const reg = g ? regOfGroup(g) : null; const vers = g ? versionsOf(g) : [];
          const vNow = vers[0] ? vers[0].v : 0;
          const regTag = (c) => { const r = g && reg && g.members.includes(c) ? reg : regOfStore(c); if (!r) return ''; const via = r.code === (g && g.code) ? ` lewat ${g.name}` : '';
            return tag(`Mengikuti ${progCode(r)}${via} · ${L.REG_STATUS[r.status][0]}`, 'info plain'); };
          const hist = !g ? '' : `<section class="cx-card" style="gap:0"><h2 class="t-h4" style="padding-bottom:12px">Riwayat Perubahan</h2>${vers.map((v, i) => `<div class="cx-col" style="gap:2px;padding:14px 0;border-top:1px solid #EBEBEB"><div class="cx-between"><span class="t-strong">Versi ${v.v}${i === 0 ? ' · berlaku' : ''}</span><span class="t-sm">${dDate(v.at)}</span></div><span class="t-body">${esc(v.note)}</span><span class="t-sm">${v.reg ? 'Terdaftar di program ' + esc(v.reg) : i === 0 && reg ? 'Terdaftar di program ' + esc(progCode(reg)) : 'Belum terdaftar di program'}</span></div>`).join('')}</section>`;
          let main = ''; let aside = '';
          if (!editing) {
            main = `<section class="cx-card"><h2 class="t-h4">Informasi Group</h2><div class="cx-grid2">${[['Nama group', g.name], ['Status', statusOf(g)], ['DC', g.dc], ['Channel', chName(groupCh(g))]].map(([l, v]) => `<div class="cx-col"><span class="t-sm-b">${l}</span><span class="t-body">${esc(v)}</span></div>`).join('')}</div></section>
              <section class="cx-card"><h2 class="t-h4">Toko Anggota · ${g.members.length} toko</h2><div class="cx-table"><table><thead><tr><th>Cust ID</th><th>Nama Toko</th><th>Channel</th><th>Status</th></tr></thead><tbody>${g.members.map((c) => `<tr><td class="t-strong">${esc(c)}</td><td>${esc(storeName(c))}</td><td>${esc(chName(storeCh(c)))}</td><td>${tag('Aktif', 'ok')}</td></tr>`).join('')}</tbody></table></div></section>${hist}`;
            aside = `<div class="cx-col"><h2 class="t-h5">Versi ${vNow}</h2><span class="t-sm">Berlaku sejak ${dDate(vers[0].at)}.</span></div><hr class="cx-hr"><a class="cx-btn cx-p lg full" href="#/customer-group/${g.id}/edit">Ubah Group</a><button type="button" class="cx-btn cx-danger lg full" data-on="askDel">Hapus Group</button>`;
          } else {
            const locked = f.members.length > 0;
            const dcs = dc ? [dc] : L.DCS; const chs = L.CHANNELS.map((c) => c.code);
            main = `<section class="cx-card"><h2 class="t-h4">Informasi Group</h2>
                ${isEdit && reg ? `<div class="cx-alert blue"><span class="ic">i</span><div><b>${esc(g.name)} terdaftar di ${esc(progCode(reg))} (${esc(L.REG_STATUS[reg.status][0])})</b>Pendaftaran itu tetap memakai susunan saat didaftarkan, yaitu ${esc(reg.codes.map(storeName).join(', '))} · ${esc(chName(groupCh(g)))}. Perubahan di sini disimpan sebagai versi baru dan berlaku untuk pendaftaran berikutnya.</div></div>` : ''}
                <div style="display:grid;grid-template-columns:minmax(0,2fr) minmax(0,1fr);gap:16px"><label class="cx-field"><span class="cx-label">Nama group</span><input class="cx-in ${S.err.name ? 'bad' : ''}" data-k="gname" data-inp="fName" value="${esc(f.name)}" placeholder="Contoh: Group Dahlia">${S.err.name ? `<span class="cx-err">${esc(S.err.name)}</span>` : ''}</label>
                  <label class="cx-field"><span class="cx-label">Status</span><select class="cx-in" data-chg="fSt">${['Aktif', 'Nonaktif'].map((s) => `<option ${f.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select></label></div>
                <div class="cx-grid2"><label class="cx-field"><span class="cx-label">DC</span><select class="cx-in ${S.err.dc ? 'bad' : ''}" data-chg="fDc" ${locked ? 'disabled' : ''}><option value="">Pilih DC</option>${dcs.map((d) => `<option ${f.dc === d ? 'selected' : ''}>${d}</option>`).join('')}</select></label>
                  <label class="cx-field"><span class="cx-label">Channel group</span><select class="cx-in ${S.err.ch ? 'bad' : ''}" data-chg="fCh" ${locked ? 'disabled' : ''}><option value="">Pilih channel</option>${chs.map((c) => `<option value="${c}" ${f.ch === c ? 'selected' : ''}>${esc(chName(c))}</option>`).join('')}</select></label></div>
                ${locked ? `<span class="t-sm">${isEdit ? 'DC dan channel tidak bisa diubah karena group sudah punya anggota.' : 'DC dan channel terkunci selama ada toko anggota. Keluarkan semua toko untuk mengubahnya.'}</span>` : S.err.dc || S.err.ch ? '<span class="cx-err">Pilih DC dan channel group.</span>' : ''}</section>
              <section class="cx-card"><div class="cx-between"><h2 class="t-h4">Toko Anggota · ${f.members.length} toko</h2><div class="cx-row"><span class="t-sm-b">Minimal 2 toko</span><button type="button" class="cx-btn cx-s" data-on="pkOpen">${ico.plus}Tambah Toko</button></div></div>
                ${S.err.members ? `<span class="cx-err">${esc(S.err.members)}</span>` : ''}
                ${f.members.length ? `<div class="cx-table">${f.members.map((c) => `<div class="cx-between" style="padding:12px 16px;border-top:1px solid #EBEBEB;align-items:flex-start"><div class="cx-col" style="gap:4px"><span class="t-strong">${esc(c)} · ${esc(storeName(c))}</span><span class="t-sm">${esc(chName(storeCh(c)))}</span>${regTag(c) ? `<span>${regTag(c)}</span>` : ''}</div>
                  <button type="button" class="cx-btn cx-danger sm" data-on="askRm" data-c="${esc(c)}">Keluarkan Toko</button></div>`).join('')}</div>`
                  : `<div class="cx-sub" style="padding:20px"><span class="t-sm">${f.dc && f.ch ? 'Belum ada toko anggota. Pilih Tambah Toko untuk menambahkan.' : 'Pilih DC dan channel group dulu, lalu tambahkan toko anggota.'}</span></div>`}</section>${isEdit ? hist : ''}`;
            aside = isNew ? `<div class="cx-col"><h2 class="t-h5">Group Baru</h2><span class="t-sm">Group ID dibuat otomatis setelah disimpan.</span></div><hr class="cx-hr"><button type="button" class="cx-btn cx-p lg full" data-on="primary">Buat Group</button><button type="button" class="cx-btn cx-t lg full" data-on="askCancel">Batal</button>`
              : `<div class="cx-col"><h2 class="t-h5">Mode Ubah · Versi ${vNow + 1}</h2><span class="t-sm">${dirty ? 'Ada perubahan belum disimpan.' : 'Belum ada perubahan.'}</span></div><hr class="cx-hr"><button type="button" class="cx-btn cx-p lg full" data-on="primary" ${dirty ? '' : 'disabled'}>Simpan Perubahan</button><button type="button" class="cx-btn cx-t lg full" data-on="askCancel">Batal Ubah</button>`;
          }
          // dialog
          let dlg = '';
          const foot = (a, b, act, danger) => `<button type="button" class="cx-btn cx-t" data-on="closeDlg">${a}</button><button type="button" class="cx-btn ${danger ? 'cx-danger-p' : 'cx-p'}" data-on="${act}">${b}</button>`;
          if (S.dlg === 'simpan') dlg = modal(`Simpan perubahan ${g.name}?`, `<span class="t-body">Perubahan disimpan sebagai Versi ${vNow + 1} dan berlaku untuk pendaftaran berikutnya.${reg ? ' Pendaftaran yang sudah berjalan tidak berubah.' : ''}</span>`, foot('Batal', 'Simpan Perubahan', 'doSave'));
          if (S.dlg === 'batal') dlg = isNew ? modal('Buang isian?', `<span class="t-body">${dirty ? 'Isian yang belum disimpan akan dibuang.' : 'Tidak ada isian yang akan dibuang.'}</span>`, foot('Lanjut Mengisi', 'Buang Isian', 'doCancel', true))
            : modal('Batalkan perubahan?', `<span class="t-body">${dirty ? 'Perubahan yang belum disimpan akan dibuang dan group kembali ke versi tersimpan.' : 'Tidak ada perubahan yang akan dibuang. Anda kembali ke tampilan detail.'}</span>`, foot('Lanjut Mengubah', 'Batal Ubah', 'doCancel', true));
          if (S.dlg === 'keluarkan') dlg = modal(`Keluarkan ${storeName(S.rm)} dari ${f.name || 'group'}?`, '<span class="t-body">Toko dikeluarkan dari daftar anggota. Perubahan baru tersimpan setelah Anda menekan Simpan Perubahan.</span>', foot('Batal', 'Keluarkan Toko', 'doRm', true));
          if (S.dlg === 'buat') dlg = modal(`Buat Group ${f.name.trim()}?`, `<span class="t-body">${f.members.length} toko menjadi anggota dan Group ID dibuat otomatis.</span>`, foot('Batal', 'Buat Group', 'doCreate'));
          if (S.dlg === 'hapus') { const r = reg; dlg = r ? modal(`Hapus ${g.name}?`, `<span class="t-body">Group yang sudah terdaftar di program tidak dapat dihapus.</span><div class="cx-alert warn"><span class="ic">!</span><div><b>${esc(g.name)} terdaftar di ${esc(progCode(r))}</b>Nonaktifkan group ini sebagai gantinya agar tidak muncul untuk pendaftaran berikutnya.</div></div>`, '<button type="button" class="cx-btn cx-t" data-on="closeDlg">Tutup</button>')
            : modal(`Hapus ${g.name}?`, `<span class="t-body">${esc(g.name)} dan ${g.members.length} anggotanya dilepas. Toko tersebut kembali menjadi toko single.</span>`, foot('Batal', 'Hapus Group', 'doDel', true)); }
          if (S.dlg === 'picker') {
            const pk = S.pk; const qq = pk.q.trim().toLowerCase();
            const cand = L.stores().filter((s) => s.dc === f.dc && !f.members.includes(s.code));
            const ok = cand.filter((s) => s.channel === f.ch && (!L.groupOfStore(s.code) || (g && L.groupOfStore(s.code).id === g.id)));
            const no = cand.filter((s) => !ok.includes(s));
            const why = (s) => (s.channel !== f.ch ? `Channel ${chName(s.channel)}` : `Anggota ${L.groupOfStore(s.code).name}`);
            const vis = ok.filter((s) => !qq || (s.code + ' ' + s.name).toLowerCase().includes(qq));
            dlg = modal('Tambah Toko', `<span class="t-body" style="margin-top:-12px">${esc(f.dc)} · ${esc(chName(f.ch))}</span>
              <div class="cx-search"><input class="cx-in md" type="search" data-k="pkq" data-inp="pkQ" value="${esc(pk.q)}" placeholder="Cari Cust ID atau nama toko" aria-label="Cari toko"></div>
              <span class="t-strong">${pk.sel.length} toko dipilih</span>
              <div class="cx-table">${vis.map((s) => { const r = regOfStore(s.code); return `<label class="cx-between" style="padding:10px 12px;border-top:1px solid #EBEBEB;cursor:pointer;flex-wrap:nowrap"><span class="cx-row" style="gap:10px;flex-wrap:nowrap"><input type="checkbox" data-chg="pkTg" data-c="${esc(s.code)}" ${pk.sel.includes(s.code) ? 'checked' : ''}><b>${esc(s.code)}</b><span class="t-body">${esc(s.name)} · ${esc(chName(s.channel))}</span></span>${r ? `<span class="t-sm">Mengikuti ${esc(progCode(r))}</span>` : ''}</label>`; }).join('')
                || `<div style="padding:16px" class="t-sm">${ok.length ? 'Tidak ada toko yang cocok.' : 'Tidak ada toko yang tersedia untuk DC dan channel ini.'}</div>`}</div>
              ${no.length ? `<button type="button" class="cx-link" style="align-self:flex-start;display:inline-flex;gap:6px;align-items:center" data-on="pkNo">${ICO_CHEV(pk.showNo)}Tidak Dapat Dipilih · ${no.length}</button>
                ${pk.showNo ? `<div class="cx-table">${no.map((s) => `<div class="cx-between" style="padding:10px 12px;border-top:1px solid #EBEBEB;color:#77848D"><span><b>${esc(s.code)}</b> ${esc(s.name)}</span><span class="t-sm">${esc(why(s))}</span></div>`).join('')}</div>` : ''}` : ''}`,
              `<button type="button" class="cx-btn cx-t" data-on="closeDlg">Batal</button><button type="button" class="cx-btn cx-p" data-on="pkAdd" ${pk.sel.length ? '' : 'disabled'}>Tambah ${pk.sel.length} Toko</button>`, 'l');
          }
          const title = isNew ? 'Buat Loyalty Customer Group' : isEdit ? `Ubah ${esc(g.name)}` : esc(g.name);
          const st = isNew ? '' : tag(statusOf(g), statusOf(g) === 'Aktif' ? 'ok' : '');
          return `${X.head({ back: isEdit ? `#/customer-group/${g.id}` : '#/customer-group', title, tagHtml: st, sub: isNew ? 'Group baru' : `${esc(g.code)} · ${esc(g.dc)} · ${esc(chName(groupCh(g)))}` })}
            <div class="cx-layout"><div class="cx-main">${main}</div><aside class="cx-side">${aside}</aside></div>${dlg}`;
        },
        on: {
          fName: (S, el) => { S.f.name = el.value; return true; },
          fSt: (S, el) => { S.f.status = el.value; }, fDc: (S, el) => { S.f.dc = el.value; }, fCh: (S, el) => { S.f.ch = el.value; },
          pkOpen: (S) => { if (!S.f.dc || !S.f.ch) { S.err = { dc: !S.f.dc, ch: !S.f.ch }; return; } S.pk = { q: '', sel: [], showNo: false }; S.dlg = 'picker'; },
          pkQ: (S, el) => { S.pk.q = el.value; return true; },
          pkTg: (S, el) => { const a = S.pk.sel; const c = el.dataset.c; const i = a.indexOf(c); if (i >= 0) a.splice(i, 1); else a.push(c); },
          pkNo: (S) => { S.pk.showNo = !S.pk.showNo; },
          pkAdd: (S) => { S.f.members = S.f.members.concat(S.pk.sel); S.dlg = null; S.pk = null; S.err = {}; },
          askRm: (S, el) => { S.rm = el.dataset.c; S.dlg = 'keluarkan'; },
          doRm: (S) => { S.f.members = S.f.members.filter((c) => c !== S.rm); S.dlg = null; },
          askDel: (S) => { S.dlg = 'hapus'; },
          doDel: () => { DB.remove(L.T.groups, (x) => x.id === g.id); DB.save(); flash('success', `<b>Group dihapus.</b> ${esc(g.name)} dihapus dan anggotanya kembali menjadi toko single.`); go('/customer-group'); return false; },
          askCancel: (S) => { S.dlg = 'batal'; },
          doCancel: (S) => { go(S.mode === 'new' ? '/customer-group' : `/customer-group/${g.id}`); return false; },
          closeDlg: (S) => { S.dlg = null; },
          primary: (S) => { const f = S.f; const e = {};
            if (!f.name.trim()) e.name = 'Nama group wajib diisi.';
            else if (L.custGroups().some((x) => x.name.toLowerCase() === f.name.trim().toLowerCase() && (!g || x.id !== g.id))) e.name = 'Nama group sudah dipakai.';
            if (!f.dc) e.dc = true; if (!f.ch) e.ch = true;
            if (f.members.length < 2) e.members = 'Group minimal berisi 2 toko. Hapus group jika ingin melepas semua toko.';
            S.err = e; if (Object.keys(e).length) return;
            S.dlg = S.mode === 'new' ? 'buat' : 'simpan'; },
          doSave: (S) => { const f = S.f; const vers = versionsOf(g); const v = vers[0].v + 1;
            const added = f.members.filter((c) => !g.members.includes(c)).map(storeName); const removed = g.members.filter((c) => !f.members.includes(c)).map(storeName);
            const note = [added.length && `${added.join(', ')} ditambahkan`, removed.length && `${removed.join(', ')} dikeluarkan`, f.name.trim() !== g.name && `Nama diubah menjadi ${f.name.trim()}`, f.status !== statusOf(g) && `Status diubah menjadi ${f.status}`].filter(Boolean).join('; ') || 'Perubahan disimpan';
            Object.assign(g, { name: f.name.trim(), status: f.status, channel: f.ch, members: f.members.slice(), versions: [{ v, at: L.now(), note: note[0].toUpperCase() + note.slice(1) }].concat(vers) });
            DB.save(); flash('success', `<b>Versi ${v} disimpan.</b> Perubahan ${esc(g.name)} berlaku untuk pendaftaran berikutnya.`); go(`/customer-group/${g.id}`); return false; },
          doCreate: (S) => { const f = S.f; const pre = `G-${({ 'DC Pekanbaru': 'PKU', 'DC Padang': 'PDG', 'DC Medan': 'MDN', 'DC Batam': 'BTM' })[f.dc] || 'HO'}-`;
            const n = L.custGroups().filter((x) => x.code.startsWith(pre)).map((x) => Number(x.code.slice(pre.length)) || 0);
            const code = pre + String((n.length ? Math.max(...n) : 0) + 1).padStart(2, '0');
            const ng = DB.insert(L.T.groups, { code, name: f.name.trim(), dc: f.dc, channel: f.ch, status: f.status, members: f.members.slice(), owner_id: user.id, created_at: L.now(),
              versions: [{ v: 1, at: L.now(), note: `Group dibuat: ${f.members.map(storeName).join(', ')} · ${chName(f.ch)}` }] });
            DB.save(); flash('success', `<b>Group dibuat.</b> ${esc(ng.name)} (${esc(code)}) dengan ${f.members.length} toko.`); go(`/customer-group/${ng.id}`); return false; },
        },
      });
    });
  }
  route('/customer-group/new', ({}, q, { user }) => { if (!canUse(user)) UI.fail('Tidak ada akses'); return groupPage(user, null, 'new'); });
  route('/customer-group/:id', ({ id }, q, { user }) => { if (!canUse(user)) UI.fail('Tidak ada akses'); const g = L.custGroup(id); if (!g) UI.fail('Group tidak ditemukan'); return groupPage(user, g, 'view'); });
  route('/customer-group/:id/edit', ({ id }, q, { user }) => { if (!canUse(user)) UI.fail('Tidak ada akses'); const g = L.custGroup(id); if (!g) UI.fail('Group tidak ditemukan'); return groupPage(user, g, 'edit'); });
})();
