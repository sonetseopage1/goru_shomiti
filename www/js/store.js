/* ডাটা রাখা ও হিসাব করা। সব ডাটা ফোনের ভেতরেই (localStorage) থাকে। */
const Store = (() => {
  const KEY = 'goru-shomiti-v1';
  const theme = (v) => (['green', 'blue', 'purple', 'maroon'].includes(v) ? v : 'blue');
  const empty = () => ({ version: 1, settings: { name: 'গরু সমিতি', target: 10000, theme: 'blue' }, members: [], deposits: [] });

  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const str = (v, max) => String(v ?? '').slice(0, max);
  const money = (v) => (Number.isFinite(+v) && +v > 0 ? Math.round(+v) : 0);
  const safeId = (v) => /^[\w-]{1,40}$/.test(v);

  /* ব্যাকআপ বা পুরোনো ডাটা থেকে শুধু সঠিক ফিল্ডগুলো নেয় */
  function clean(raw) {
    if (!raw || !Array.isArray(raw.members) || !Array.isArray(raw.deposits)) throw new Error('bad data');
    const d = empty();
    d.settings.name = str(raw.settings?.name, 60) || d.settings.name;
    d.settings.target = money(raw.settings?.target);
    d.settings.theme = theme(raw.settings?.theme);
    d.members = raw.members.filter((m) => m && safeId(m.id) && m.name).map((m) => ({
      id: m.id, name: str(m.name, 60), phone: str(m.phone, 20), note: str(m.note, 200),
      target: money(m.target) || null, createdAt: Number(m.createdAt) || Date.now(),
    }));
    const ids = new Set(d.members.map((m) => m.id));
    d.deposits = raw.deposits
      .filter((x) => x && safeId(x.id) && ids.has(x.memberId) && money(x.amount) && /^\d{4}-\d{2}-\d{2}$/.test(x.date))
      .map((x) => ({
        id: x.id, memberId: x.memberId, amount: money(x.amount), date: x.date, note: str(x.note, 200),
        createdAt: Number(x.createdAt) || Date.now(), editedAt: Number(x.editedAt) || null,
      }));
    return d;
  }

  let loadError = false;
  let data = empty();
  try {
    const saved = localStorage.getItem(KEY);
    if (saved) data = clean(JSON.parse(saved));
  } catch (e) {
    console.error(e);
    loadError = true;
    // নষ্ট ডাটা মুছে না ফেলে আলাদা করে রেখে দিই
    try { localStorage.setItem(KEY + '-broken', localStorage.getItem(KEY)); } catch {}
  }

  /* সেভ ব্যর্থ হলে আগের অবস্থাই থাকে */
  function commit(change) {
    const next = JSON.parse(JSON.stringify(data));
    change(next);
    localStorage.setItem(KEY, JSON.stringify(next));
    data = next;
  }

  const byNewest = (a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt;

  function memberStats() {
    const totals = new Map(), counts = new Map();
    for (const d of data.deposits) {
      totals.set(d.memberId, (totals.get(d.memberId) || 0) + d.amount);
      counts.set(d.memberId, (counts.get(d.memberId) || 0) + 1);
    }
    return data.members.map((m) => {
      const total = totals.get(m.id) || 0, target = m.target || data.settings.target;
      return {
        ...m, total, targetAmount: target, count: counts.get(m.id) || 0,
        remaining: Math.max(target - total, 0),
        percent: target ? (total / target) * 100 : 0,
      };
    });
  }

  function summary() {
    const members = memberStats();
    const sum = (key) => members.reduce((s, m) => s + m[key], 0);
    const total = sum('total'), target = sum('targetAmount');
    return {
      members, total, target,
      remaining: sum('remaining'),
      count: members.length,
      completed: members.filter((m) => m.targetAmount && m.total >= m.targetAmount).length,
      percent: target ? (total / target) * 100 : 0,
    };
  }

  return {
    get settings() { return data.settings; },
    get loadError() { return loadError; },
    summary, memberStats,
    member: (id) => memberStats().find((m) => m.id === id),
    rawMember: (id) => data.members.find((m) => m.id === id),
    deposit: (id) => data.deposits.find((d) => d.id === id),
    deposits: (memberId) => data.deposits.filter((d) => !memberId || d.memberId === memberId).sort(byNewest),

    saveSettings(s) { commit((n) => { n.settings = { ...n.settings, name: str(s.name, 60) || 'গরু সমিতি', target: money(s.target) }; }); },
    setTheme(t) { commit((n) => { n.settings.theme = theme(t); }); },
    saveMember(m) {
      const id = m.id || uid();
      commit((n) => {
        const row = { id, name: str(m.name, 60), phone: str(m.phone, 20), note: str(m.note, 200), target: money(m.target) || null };
        const i = n.members.findIndex((x) => x.id === id);
        if (i >= 0) n.members[i] = { ...n.members[i], ...row };
        else n.members.push({ ...row, createdAt: Date.now() });
      });
      return id;
    },
    removeMember(id) {
      commit((n) => {
        n.members = n.members.filter((m) => m.id !== id);
        n.deposits = n.deposits.filter((d) => d.memberId !== id);
      });
    },
    saveDeposit(d) {
      commit((n) => {
        const row = { memberId: d.memberId, amount: money(d.amount), date: d.date, note: str(d.note, 200) };
        const i = n.deposits.findIndex((x) => x.id === d.id);
        if (i >= 0) n.deposits[i] = { ...n.deposits[i], ...row, editedAt: Date.now() };
        else n.deposits.push({ id: uid(), ...row, createdAt: Date.now(), editedAt: null });
      });
    },
    removeDeposit(id) { commit((n) => { n.deposits = n.deposits.filter((d) => d.id !== id); }); },

    backup: () => JSON.stringify({ app: 'goru-shomiti', exportedAt: new Date().toISOString(), ...data }, null, 2),
    parseBackup: (text) => clean(JSON.parse(text)),
    replaceAll(next) { commit((n) => Object.assign(n, clean(next))); },
    reset() { commit((n) => Object.assign(n, empty())); },

    loadSample() {
      const names = ['আব্দুল করিম', 'রহিম উদ্দিন', 'সালমা বেগম', 'জাহিদ হাসান', 'নূর মোহাম্মদ', 'ফাতেমা খাতুন', 'শফিকুল ইসলাম', 'মোস্তফা কামাল'];
      const paid = [[3000, 3000, 4000], [2000, 2000, 2000], [5000, 3000], [1500, 1500, 1000], [4000, 4000], [2500], [3000, 2000, 2500], [1000, 1000]];
      const now = new Date();
      const day = (back) => {
        const t = new Date(now.getFullYear(), now.getMonth() - back, Math.min(now.getDate(), 28));
        return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
      };
      commit((n) => {
        n.settings = { ...n.settings, name: 'গরু সমিতি', target: 10000 };
        n.members = names.map((name, i) => ({ id: 'sample' + i, name, phone: '01700-00000' + i, note: '', target: null, createdAt: Date.now() + i }));
        n.deposits = paid.flatMap((list, i) => list.map((amount, j) => ({
          id: `sd${i}-${j}`, memberId: 'sample' + i, amount, date: day(list.length - 1 - j), note: '', createdAt: Date.now() + i * 10 + j, editedAt: null,
        })));
      });
    },
  };
})();

/* ---------- ফরম্যাটিং ---------- */
const Fmt = (() => {
  const nf = new Intl.NumberFormat('bn-BD', { maximumFractionDigits: 0 });
  const compact = new Intl.NumberFormat('bn-BD', { maximumFractionDigits: 1 });
  const year = new Intl.NumberFormat('bn-BD', { useGrouping: false });
  const months = ['জানু', 'ফেব্রু', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টে', 'অক্টো', 'নভে', 'ডিসে'];
  const pad = (n) => String(n).padStart(2, '0');
  return {
    num: (n) => nf.format(n),
    taka: (n) => '৳' + nf.format(n),
    short: (n) => (n >= 1e5 ? compact.format(n / 1e5) + ' লাখ' : nf.format(n)),
    /* পুরো না হওয়া পর্যন্ত কখনো ১০০% দেখাবে না */
    percent: (p) => nf.format(Math.floor(p)) + '%',
    date: (iso) => { const [y, m, d] = iso.split('-').map(Number); return `${nf.format(d)} ${months[m - 1]} ${year.format(y)}`; },
    today: () => { const t = new Date(); return `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`; },
    /* "১,৫০০" বা "1500" → 1500; ভুল হলে NaN */
    parseAmount: (s) => {
      const en = String(s).replace(/[০-৯]/g, (c) => '০১২৩৪৫৬৭৮৯'.indexOf(c)).replace(/[,\s৳]/g, '');
      return /^\d{1,9}$/.test(en) ? Number(en) : NaN;
    },
  };
})();
