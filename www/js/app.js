/* স্ক্রিন ও সব ইন্টারঅ্যাকশন */
(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const view = $('#view'), header = $('#header'), sheet = $('#sheet'), confirmBox = $('#confirm');

  const state = { screen: 'home', memberId: null, search: '', filter: '' };

  /* ---------- ছোট টুকরো ---------- */
  const initial = (name) => esc([...new Intl.Segmenter('bn').segment(name.trim())][0]?.segment || '?');
  const avatar = (m) => `<span class="avatar">${initial(m.name)}</span>`;
  const bar = (percent, big) => `<div class="progress${big ? ' big' : ''}${percent >= 100 ? ' done' : ''}" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.min(Math.floor(percent), 100)}"><i style="width:${Math.min(percent, 100)}%"></i></div>`;
  const emptyState = (title, text, buttons = '') => `<div class="empty"><div class="cow">🐄</div><h3>${title}</h3><p>${text}</p>${buttons}</div>`;

  function depositRow(d, name) {
    return `<button class="row" data-action="edit-deposit" data-id="${d.id}">
      <span class="row-main"><b>${name ? esc(name) : Fmt.date(d.date)}</b>
        <small>${name ? Fmt.date(d.date) : ''}${d.note ? (name ? ' • ' : '') + esc(d.note) : ''}${d.editedAt ? ' <em class="tag">সংশোধিত</em>' : ''}</small></span>
      <span class="amount">${Fmt.taka(d.amount)}</span>
      <svg class="pencil" viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4"/></svg>
    </button>`;
  }

  /* ---------- স্ক্রিন ---------- */
  function chart(members) {
    const sorted = [...members].sort((a, b) => b.total - a.total);
    const max = Math.max(1, ...sorted.map((m) => Math.max(m.total, m.targetAmount)));
    const target = Store.settings.target;
    return `<section class="card">
      <h2>কে কত টাকা দিয়েছেন</h2>
      <p class="hint">${target ? `<span class="dash"></span> সাধারণ টার্গেট ${Fmt.taka(target)} • ` : ''}বিস্তারিত দেখতে বারে চাপ দিন${sorted.length > 6 ? ' • বাকিদের দেখতে পাশে সরান →' : ''}</p>
      <div class="chart-scroll"><div class="chart">
        ${target ? `<div class="target-line" style="--h:${target / max}"></div>` : ''}
        ${sorted.map((m) => `<button class="col" data-action="open-member" data-id="${m.id}" title="${esc(m.name)}: ${Fmt.taka(m.total)}" aria-label="${esc(m.name)}: ${Fmt.taka(m.total)}">
          <span class="plot"><span class="value" style="--h:${m.total / max}">${Fmt.short(m.total)}</span><span class="bar" style="--h:${m.total / max}"></span></span>
          <span class="name">${esc(m.name.split(' ')[0])}</span>
        </button>`).join('')}
      </div></div>
    </section>`;
  }

  function homeScreen() {
    const s = Store.summary();
    if (!s.count) {
      return emptyState('স্বাগতম!', 'প্রথমে সমিতির সদস্য যোগ করুন। অথবা নমুনা ডাটা দিয়ে অ্যাপটি ঘুরে দেখুন।',
        `<button class="btn primary" data-action="add-member">+ সদস্য যোগ করুন</button>
         <button class="btn" data-action="sample">নমুনা ডাটা দেখুন</button>`);
    }
    const recent = Store.deposits().slice(0, 4);
    const names = new Map(s.members.map((m) => [m.id, m.name]));
    return `
      <section class="hero">
        <small>সর্বমোট জমা</small>
        <div class="hero-value">${Fmt.taka(s.total)}</div>
        <div class="hero-sub"><span>টার্গেট ${Fmt.taka(s.target)}</span><b>${Fmt.percent(s.percent)} পূরণ</b></div>
        ${bar(s.percent, true)}
      </section>
      <section class="tiles">
        <div class="tile"><small>মোট সদস্য</small><b>${Fmt.num(s.count)} জন</b></div>
        <div class="tile"><small>টার্গেট পূরণ</small><b>${Fmt.num(s.completed)} জন</b></div>
        <div class="tile"><small>বাকি আছে</small><b>${Fmt.taka(s.remaining)}</b></div>
      </section>
      ${chart(s.members)}
      ${recent.length ? `<section class="card"><h2>সাম্প্রতিক জমা</h2><div class="list">${recent.map((d) => depositRow(d, names.get(d.memberId))).join('')}</div></section>` : ''}`;
  }

  function memberList() {
    const q = state.search.trim().toLowerCase();
    const list = Store.memberStats().filter((m) => !q || m.name.toLowerCase().includes(q) || m.phone.includes(q));
    if (!list.length) return `<p class="none">কোনো সদস্য পাওয়া যায়নি</p>`;
    return list.map((m) => `<button class="member card" data-action="open-member" data-id="${m.id}">
        ${avatar(m)}
        <span class="member-body">
          <span class="line"><b>${esc(m.name)}</b><span class="amount">${Fmt.taka(m.total)}</span></span>
          ${bar(m.percent)}
          <span class="line"><small>টার্গেট ${Fmt.taka(m.targetAmount)}</small><small>${m.percent >= 100 ? '✓ পূরণ হয়েছে' : Fmt.percent(m.percent)}</small></span>
        </span>
      </button>`).join('');
  }

  function membersScreen() {
    if (!Store.summary().count) return emptyState('এখনো কোনো সদস্য নেই', 'সমিতির সদস্যদের যোগ করুন।', `<button class="btn primary" data-action="add-member">+ সদস্য যোগ করুন</button>`);
    return `<div class="toolbar">
        <input id="search" type="search" placeholder="নাম বা মোবাইল দিয়ে খুঁজুন" value="${esc(state.search)}">
        <button class="btn primary" data-action="add-member">+ সদস্য</button>
      </div>
      <div id="member-list">${memberList()}</div>`;
  }

  function memberScreen() {
    const m = Store.member(state.memberId);
    const deposits = Store.deposits(m.id);
    return `
      <section class="card profile">
        <div class="profile-top">${avatar(m)}
          <div><h2>${esc(m.name)}</h2>
            <small>${esc(m.phone) || 'মোবাইল নম্বর নেই'}</small>
            ${m.note ? `<small>${esc(m.note)}</small>` : ''}</div></div>
        <div class="percent">${Fmt.percent(m.percent)} <small>পূরণ হয়েছে</small></div>
        ${bar(m.percent, true)}
        <div class="tiles">
          <div class="tile"><small>মোট জমা</small><b>${Fmt.taka(m.total)}</b></div>
          <div class="tile"><small>টার্গেট</small><b>${Fmt.taka(m.targetAmount)}</b></div>
          <div class="tile"><small>${m.total > m.targetAmount && m.targetAmount ? 'অতিরিক্ত' : 'বাকি'}</small><b>${Fmt.taka(m.total > m.targetAmount && m.targetAmount ? m.total - m.targetAmount : m.remaining)}</b></div>
        </div>
        <div class="actions">
          <button class="btn primary" data-action="add-deposit">+ জমা দিন</button>
          <button class="btn" data-action="member-pdf">⬇ PDF রিপোর্ট</button>
        </div>
        <div class="actions">
          <button class="btn ghost" data-action="edit-member">তথ্য সম্পাদনা</button>
          <button class="btn ghost danger" data-action="delete-member">সদস্য মুছুন</button>
        </div>
      </section>
      <section class="card">
        <h2>জমার ইতিহাস (${Fmt.num(deposits.length)})</h2>
        ${deposits.length ? `<div class="list">${deposits.map((d) => depositRow(d)).join('')}</div>` : '<p class="none">এখনো কোনো জমা নেই</p>'}
      </section>`;
  }

  function historyScreen() {
    const members = Store.memberStats();
    if (!Store.deposits().length) return emptyState('কোনো লেনদেন নেই', 'নিচের + বাটন চেপে প্রথম জমা যোগ করুন।');
    if (!members.some((m) => m.id === state.filter)) state.filter = '';
    const names = new Map(members.map((m) => [m.id, m.name]));
    const list = Store.deposits(state.filter);
    return `
      <select id="filter" aria-label="সদস্য বাছাই">
        <option value="">সকল সদস্য</option>
        ${members.map((m) => `<option value="${m.id}"${m.id === state.filter ? ' selected' : ''}>${esc(m.name)}</option>`).join('')}
      </select>
      <div class="sum-line"><span>${Fmt.num(list.length)} টি জমা</span><b>${Fmt.taka(list.reduce((s, d) => s + d.amount, 0))}</b></div>
      <section class="card">${list.length ? `<div class="list">${list.map((d) => depositRow(d, names.get(d.memberId))).join('')}</div>` : '<p class="none">এই সদস্যের কোনো জমা নেই</p>'}</section>`;
  }

  const themes = [['green', 'সবুজ', '#0f7a4f'], ['blue', 'নীল', '#1d5fbf'], ['purple', 'বেগুনি', '#6d3fb5'], ['maroon', 'মেরুন', '#9c2f45']];

  function moreScreen() {
    const s = Store.settings;
    return `
      <section class="card">
        <h2>রিপোর্ট ডাউনলোড</h2>
        <p class="hint">সবার সারাংশ ও সকল জমার তালিকা</p>
        <div class="actions">
          <button class="btn primary" data-action="all-pdf">⬇ PDF শিট</button>
          <button class="btn primary" data-action="all-csv">⬇ CSV (Excel)</button>
        </div>
      </section>
      <section class="card">
        <h2>সদস্যভিত্তিক PDF</h2>
        ${Store.memberStats().length ? `<div class="list">${Store.memberStats().map((m) => `<button class="row" data-action="member-pdf" data-id="${m.id}">
          <span class="row-main"><b>${esc(m.name)}</b><small>জমা ${Fmt.taka(m.total)}</small></span><span class="pdf-chip">⬇ PDF</span></button>`).join('')}</div>` : '<p class="none">কোনো সদস্য নেই</p>'}
      </section>
      <form class="card" id="settings-form" novalidate>
        <h2>সমিতির সেটিংস</h2>
        <label>সমিতির নাম<input name="name" maxlength="60" value="${esc(s.name)}"></label>
        <label>প্রত্যেক সদস্যের টার্গেট (৳)<input name="target" inputmode="numeric" value="${s.target || ''}" placeholder="যেমন ১০০০০"></label>
        <p class="hint">যাদের আলাদা টার্গেট দেওয়া নেই, তাদের সবার জন্য এটি প্রযোজ্য।</p>
        <p class="error" hidden></p>
        <button class="btn primary block">সেভ করুন</button>
      </form>
      <section class="card">
        <h2>থিম রং</h2>
        <div class="themes">${themes.map(([id, label, color]) => `<button data-action="theme" data-value="${id}" aria-pressed="${s.theme === id}"><i style="background:${color}"></i>${label}</button>`).join('')}</div>
      </section>
      <section class="card">
        <h2>ব্যাকআপ</h2>
        <p class="hint">সব ডাটা শুধু এই ফোনেই থাকে। ফোন হারালে বা অ্যাপ মুছলে ডাটা চলে যাবে, তাই মাঝে মাঝে ব্যাকআপ নিয়ে অন্য জায়গায় রাখুন।</p>
        <div class="actions">
          <button class="btn" data-action="backup">ব্যাকআপ নিন</button>
          <button class="btn" data-action="restore">ব্যাকআপ ফিরিয়ে আনুন</button>
        </div>
        <button class="btn ghost danger block" data-action="reset">সব ডাটা মুছে ফেলুন</button>
      </section>`;
  }

  const screens = {
    home: { title: () => Store.settings.name, sub: 'হিসাব-নিকাশ', render: homeScreen },
    members: { title: () => 'সদস্য তালিকা', sub: '', render: membersScreen },
    member: { title: () => 'সদস্যের বিবরণ', sub: '', render: memberScreen, back: true },
    history: { title: () => 'লেনদেন', sub: '', render: historyScreen },
    more: { title: () => 'রিপোর্ট ও সেটিংস', sub: '', render: moreScreen },
  };

  function render() {
    if (state.screen === 'member' && !Store.member(state.memberId)) state.screen = 'members';
    const s = screens[state.screen];
    document.documentElement.dataset.theme = Store.settings.theme;
    $('meta[name=theme-color]').content = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
    header.innerHTML = `${s.back ? '<button class="back" data-action="back" aria-label="পেছনে"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button>' : '<span class="logo">🐄</span>'}
      <div><h1>${esc(s.title())}</h1>${s.sub ? `<small>${s.sub}</small>` : ''}</div>`;
    view.innerHTML = s.render();
    const active = state.screen === 'member' ? 'members' : state.screen;
    document.querySelectorAll('[data-nav]').forEach((b) => b.classList.toggle('active', b.dataset.nav === active));
  }

  function go(screen, memberId = null) {
    state.screen = screen;
    state.memberId = memberId;
    render();
    view.scrollTop = 0;
  }

  /* ---------- টোস্ট, কনফার্ম, শিট ---------- */
  let toastTimer;
  function toast(message) {
    const t = $('#toast');
    t.textContent = message;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (t.hidden = true), 2800);
  }

  let confirmDone = null;
  function ask({ title, html, ok = 'হ্যাঁ', cancel = 'না', danger = false }) {
    $('.box', confirmBox).innerHTML = `<h3>${title}</h3><div class="msg">${html}</div>
      <div class="actions"><button class="btn" data-answer="no">${cancel}</button><button class="btn ${danger ? 'red' : 'primary'}" data-answer="yes">${ok}</button></div>`;
    confirmBox.hidden = false;
    return new Promise((resolve) => (confirmDone = resolve));
  }
  function answer(value) {
    confirmBox.hidden = true;
    confirmDone?.(value);
    confirmDone = null;
  }

  function openSheet(title, body) {
    $('.panel', sheet).innerHTML = `<div class="sheet-head"><h2>${title}</h2><button type="button" class="close" data-action="close-sheet" aria-label="বন্ধ করুন">✕</button></div>${body}`;
    sheet.hidden = false;
  }
  const closeSheet = () => (sheet.hidden = true);

  function showError(form, message, field) {
    const p = $('.error', form);
    p.textContent = message;
    p.hidden = false;
    form.elements[field]?.focus();
  }

  /* সেভ ব্যর্থ হলে ব্যবহারকারীকে জানানো */
  function attempt(fn) {
    try { fn(); return true; } catch (e) {
      console.error(e);
      toast('সেভ করা যায়নি! ফোনের জায়গা পরীক্ষা করুন।');
      return false;
    }
  }

  /* ---------- জমা ফর্ম ---------- */
  function depositForm(id) {
    const d = id ? Store.deposit(id) : null;
    const members = Store.memberStats();
    if (!members.length) { memberForm(); toast('আগে একজন সদস্য যোগ করুন'); return; }
    const selected = d?.memberId || (state.screen === 'member' ? state.memberId : '');
    openSheet(d ? 'জমা সংশোধন' : 'নতুন জমা', `
      <form id="deposit-form" data-id="${d?.id || ''}" novalidate>
        <label>সদস্য<select name="memberId">
          <option value="">— সদস্য বাছাই করুন —</option>
          ${members.map((m) => `<option value="${m.id}"${m.id === selected ? ' selected' : ''}>${esc(m.name)}</option>`).join('')}
        </select></label>
        <label>টাকার পরিমাণ (৳)<input name="amount" class="big-input" inputmode="numeric" autocomplete="off" value="${d?.amount || ''}" placeholder="০"></label>
        <div class="chips">${[50, 100, 200, 500].map((n) => `<button type="button" data-action="chip" data-value="${n}">${Fmt.taka(n)}</button>`).join('')}</div>
        <label>তারিখ<input name="date" type="date" value="${d?.date || Fmt.today()}"></label>
        <label>নোট (ঐচ্ছিক)<input name="note" maxlength="200" value="${esc(d?.note)}" placeholder="যেমন: বিকাশে দিয়েছেন"></label>
        <p class="error" hidden></p>
        <button class="btn primary block">${d ? 'আপডেট করুন' : 'জমা সেভ করুন'}</button>
        ${d ? `<button type="button" class="btn ghost danger block" data-action="delete-deposit" data-id="${d.id}">এই জমা মুছে ফেলুন</button>` : ''}
      </form>`);
  }

  async function submitDeposit(form) {
    const f = form.elements;
    const old = form.dataset.id ? Store.deposit(form.dataset.id) : null;
    const next = { id: old?.id, memberId: f.memberId.value, amount: Fmt.parseAmount(f.amount.value), date: f.date.value, note: f.note.value.trim() };
    if (!next.memberId) return showError(form, 'সদস্য বাছাই করুন', 'memberId');
    if (!(next.amount > 0)) return showError(form, 'সঠিক টাকার পরিমাণ লিখুন (পূর্ণ সংখ্যা)', 'amount');
    if (!next.date) return showError(form, 'তারিখ দিন', 'date');

    const name = (id) => esc(Store.rawMember(id).name);
    const compare = (label, a, b) => `<div class="change"><span>${label}</span><div>${a === b ? b : `<s>${a}</s> → <b>${b}</b>`}</div></div>`;
    if (old && ['memberId', 'amount', 'date', 'note'].every((k) => old[k] === next[k])) { closeSheet(); return; }

    const ok = await ask(old
      ? {
        title: 'পরিবর্তন নিশ্চিত করুন',
        html: compare('সদস্য', name(old.memberId), name(next.memberId)) + compare('টাকা', Fmt.taka(old.amount), Fmt.taka(next.amount))
          + compare('তারিখ', Fmt.date(old.date), Fmt.date(next.date)) + (old.note !== next.note ? compare('নোট', esc(old.note) || '—', esc(next.note) || '—') : ''),
        ok: 'হ্যাঁ, আপডেট করুন', cancel: 'বাতিল',
      }
      : {
        title: 'জমা নিশ্চিত করুন',
        html: `<div class="big-amount">${Fmt.taka(next.amount)}</div><p><b>${name(next.memberId)}</b><br>${Fmt.date(next.date)}</p>`,
        ok: 'হ্যাঁ, সেভ করুন', cancel: 'বাতিল',
      });
    if (!ok) return;
    if (!attempt(() => Store.saveDeposit(next))) return;
    closeSheet();
    render();
    toast(old ? '✓ জমা আপডেট হয়েছে' : '✓ জমা সেভ হয়েছে');
  }

  /* ---------- সদস্য ফর্ম ---------- */
  function memberForm(id) {
    const m = id ? Store.rawMember(id) : null;
    openSheet(m ? 'সদস্যের তথ্য সম্পাদনা' : 'নতুন সদস্য', `
      <form id="member-form" data-id="${m?.id || ''}" novalidate>
        <label>নাম<input name="name" maxlength="60" value="${esc(m?.name)}" placeholder="সদস্যের নাম"></label>
        <label>মোবাইল (ঐচ্ছিক)<input name="phone" type="tel" maxlength="20" value="${esc(m?.phone)}" placeholder="01XXXXXXXXX"></label>
        <label>আলাদা টার্গেট (ঐচ্ছিক)<input name="target" inputmode="numeric" value="${m?.target || ''}" placeholder="খালি রাখলে ${Fmt.taka(Store.settings.target)}"></label>
        <label>ঠিকানা / নোট (ঐচ্ছিক)<input name="note" maxlength="200" value="${esc(m?.note)}"></label>
        <p class="error" hidden></p>
        <button class="btn primary block">${m ? 'আপডেট করুন' : 'সদস্য যোগ করুন'}</button>
      </form>`);
  }

  async function submitMember(form) {
    const f = form.elements;
    const id = form.dataset.id || null;
    const name = f.name.value.trim();
    const rawTarget = f.target.value.trim();
    const target = rawTarget ? Fmt.parseAmount(rawTarget) : null;
    if (!name) return showError(form, 'নাম লিখুন', 'name');
    if (rawTarget && !(target > 0)) return showError(form, 'টার্গেট সঠিক সংখ্যায় লিখুন', 'target');
    if (Store.memberStats().some((m) => m.id !== id && m.name === name)) {
      const ok = await ask({ title: 'একই নাম আছে', html: `<p><b>${esc(name)}</b> নামে আরেকজন সদস্য আছেন। তবুও সেভ করবেন?</p>` });
      if (!ok) return;
    }
    if (!attempt(() => Store.saveMember({ id, name, phone: f.phone.value.trim(), note: f.note.value.trim(), target }))) return;
    closeSheet();
    render();
    toast(id ? '✓ তথ্য আপডেট হয়েছে' : '✓ সদস্য যোগ হয়েছে');
  }

  /* ---------- ডাউনলোড ---------- */
  const fileSafe = (s) => s.replace(/[\\/:*?"<>|\s]+/g, '-').slice(0, 40);

  let exporting = false;
  async function download(filename, makeBlob) {
    if (exporting) return;
    exporting = true;
    toast('ফাইল তৈরি হচ্ছে…');
    try {
      const result = await Exporter.save(filename, await makeBlob());
      if (!result.share) toast('✓ ডাউনলোড হয়েছে: ' + filename);
      else {
        const share = await ask({
          title: result.saved ? '✓ ফাইল সেভ হয়েছে' : 'ফাইল তৈরি হয়েছে',
          html: `<p>${result.saved ? 'ফোনের <b>Documents/GoruShomiti</b> ফোল্ডারে রাখা হয়েছে।' : 'ফাইলটি রাখতে “শেয়ার / সেভ” চাপুন।'}<br><small>${esc(filename)}</small></p>`,
          ok: 'শেয়ার / সেভ', cancel: 'বন্ধ',
        });
        if (share) await result.share().catch((e) => console.warn(e)); // ব্যবহারকারী বাতিল করলে
      }
    } catch (e) {
      console.error(e);
      toast('ফাইল তৈরি করা যায়নি');
    } finally {
      exporting = false;
    }
  }

  /* ---------- অ্যাকশন ---------- */
  const actions = {
    'back': () => go('members'),
    'open-member': (el) => go('member', el.dataset.id),
    'add-member': () => memberForm(),
    'edit-member': () => memberForm(state.memberId),
    'add-deposit': () => depositForm(),
    'edit-deposit': (el) => depositForm(el.dataset.id),
    'close-sheet': closeSheet,
    'chip': (el) => { $('#deposit-form').elements.amount.value = el.dataset.value; },

    async 'delete-deposit'(el) {
      const d = Store.deposit(el.dataset.id);
      const ok = await ask({
        title: 'জমা মুছে ফেলবেন?',
        html: `<p><b>${esc(Store.rawMember(d.memberId).name)}</b> — ${Fmt.taka(d.amount)}<br>${Fmt.date(d.date)}</p><p>এটি আর ফেরত আনা যাবে না।</p>`,
        ok: 'মুছে ফেলুন', cancel: 'বাতিল', danger: true,
      });
      if (!ok || !attempt(() => Store.removeDeposit(d.id))) return;
      closeSheet();
      render();
      toast('জমা মুছে ফেলা হয়েছে');
    },

    async 'delete-member'() {
      const m = Store.member(state.memberId);
      const ok = await ask({
        title: 'সদস্য মুছে ফেলবেন?',
        html: `<p><b>${esc(m.name)}</b> এবং তার ${Fmt.num(m.count)} টি জমার হিসাব (${Fmt.taka(m.total)}) স্থায়ীভাবে মুছে যাবে।</p>`,
        ok: 'মুছে ফেলুন', cancel: 'বাতিল', danger: true,
      });
      if (!ok || !attempt(() => Store.removeMember(m.id))) return;
      go('members');
      toast('সদস্য মুছে ফেলা হয়েছে');
    },

    'all-csv': () => download(`shomiti-hishab-${Fmt.today()}.csv`, Exporter.csvBlob),
    'all-pdf': () => download(`shomiti-hishab-${Fmt.today()}.pdf`, Exporter.allPdf),
    'member-pdf': (el) => {
      const m = Store.rawMember(el.dataset.id || state.memberId);
      download(`${fileSafe(m.name)}-${Fmt.today()}.pdf`, () => Exporter.memberPdf(m.id));
    },
    'backup': () => download(`shomiti-backup-${Fmt.today()}.json`, () => new Blob([Store.backup()], { type: 'application/json' })),
    'restore': () => $('#restore-file').click(),

    async 'reset'() {
      const ok = await ask({ title: 'সব ডাটা মুছবেন?', html: '<p>সকল সদস্য ও জমার হিসাব মুছে যাবে। আগে ব্যাকআপ নিয়ে রাখুন।</p>', ok: 'সব মুছুন', cancel: 'বাতিল', danger: true });
      if (!ok || !attempt(() => Store.reset())) return;
      go('home');
      toast('সব ডাটা মুছে ফেলা হয়েছে');
    },

    'theme': (el) => {
      const top = view.scrollTop;
      if (attempt(() => Store.setTheme(el.dataset.value))) { render(); view.scrollTop = top; }
    },

    'sample': () => { if (attempt(() => Store.loadSample())) { render(); toast('নমুনা ডাটা যোগ হয়েছে'); } },
  };

  document.addEventListener('click', (e) => {
    const reply = e.target.closest('[data-answer]');
    if (reply) return answer(reply.dataset.answer === 'yes');
    const nav = e.target.closest('[data-nav]');
    if (nav) return go(nav.dataset.nav);
    const el = e.target.closest('[data-action]');
    if (el) return actions[el.dataset.action](el);
    if (e.target === sheet) closeSheet();
  });

  document.addEventListener('submit', (e) => {
    e.preventDefault();
    const form = e.target;
    if (form.id === 'deposit-form') submitDeposit(form);
    if (form.id === 'member-form') submitMember(form);
    if (form.id === 'settings-form') {
      const raw = form.elements.target.value.trim();
      const target = raw ? Fmt.parseAmount(raw) : 0;
      if (Number.isNaN(target)) return showError(form, 'টার্গেট সঠিক সংখ্যায় লিখুন', 'target');
      if (attempt(() => Store.saveSettings({ name: form.elements.name.value.trim(), target }))) { render(); toast('✓ সেটিংস সেভ হয়েছে'); }
    }
  });

  document.addEventListener('input', (e) => {
    if (e.target.id === 'search') { state.search = e.target.value; $('#member-list').innerHTML = memberList(); }
  });
  document.addEventListener('change', async (e) => {
    if (e.target.id === 'filter') { state.filter = e.target.value; render(); }
    if (e.target.id !== 'restore-file') return;
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    let data;
    try { data = Store.parseBackup(await file.text()); } catch { return toast('এটি সঠিক ব্যাকআপ ফাইল নয়'); }
    const ok = await ask({
      title: 'ব্যাকআপ ফিরিয়ে আনবেন?',
      html: `<p>ফাইলে ${Fmt.num(data.members.length)} জন সদস্য ও ${Fmt.num(data.deposits.length)} টি জমা আছে।</p><p>এখনকার সব ডাটা এর দ্বারা প্রতিস্থাপিত হবে।</p>`,
      ok: 'ফিরিয়ে আনুন', cancel: 'বাতিল', danger: true,
    });
    if (ok && attempt(() => Store.replaceAll(data))) { go('home'); toast('✓ ব্যাকআপ ফিরিয়ে আনা হয়েছে'); }
  });

  /* অ্যান্ড্রয়েডের ব্যাক বাটন (ব্রাউজারে Esc) */
  function goBack() {
    if (!confirmBox.hidden) answer(false);
    else if (!sheet.hidden) closeSheet();
    else if (state.screen === 'member') go('members');
    else if (state.screen !== 'home') go('home');
    else return false;
    return true;
  }
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') goBack(); });
  if (Exporter.isNative()) {
    const App = window.Capacitor.Plugins.App;
    App.addListener('backButton', () => { if (!goBack()) App.exitApp(); });
  }

  render();
  if (Store.loadError) toast('আগের ডাটা পড়া যায়নি। ব্যাকআপ থাকলে ফিরিয়ে আনুন।');
})();
