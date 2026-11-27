/* CSV, PDF ও ফাইল সেভ।
   PDF-এর প্রতিটি পাতা canvas-এ আঁকা হয় — এতে বাংলা যুক্তাক্ষর ঠিকভাবে আসে, কোনো বাইরের লাইব্রেরি লাগে না। */
const Exporter = (() => {
  const isNative = () => !!window.Capacitor?.isNativePlatform?.();

  /* ---------- CSV ---------- */
  const cell = (v) => {
    let s = String(v ?? '');
    if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = "'" + s; // Excel ফর্মুলা আটকানো
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };

  function allCsv() {
    const s = Store.summary();
    const names = new Map(s.members.map((m) => [m.id, m.name]));
    const rows = [
      [Store.settings.name + ' — সম্পূর্ণ হিসাব'],
      ['তারিখ', Fmt.today()],
      [],
      ['সদস্যদের সারাংশ'],
      ['ক্রম', 'নাম', 'মোবাইল', 'টার্গেট', 'মোট জমা', 'বাকি', 'পূরণ (%)'],
      ...s.members.map((m, i) => [i + 1, m.name, m.phone, m.targetAmount, m.total, m.remaining, Math.floor(m.percent)]),
      ['', 'সর্বমোট', '', s.target, s.total, s.remaining, Math.floor(s.percent)],
      [],
      ['সকল জমার তালিকা'],
      ['ক্রম', 'তারিখ', 'নাম', 'টাকা'],
      ...Store.deposits().reverse().map((d, i) => [i + 1, d.date, names.get(d.memberId), d.amount]),
    ];
    // শুরুতে BOM থাকলে Excel বাংলা ঠিকমতো দেখায়
    return '﻿' + rows.map((r) => r.map(cell).join(',')).join('\r\n');
  }

  /* ---------- PDF পাতা আঁকা ---------- */
  const W = 1240, H = 1754, M = 70; // A4 @150dpi
  const FONT = "ShomitiFont, 'Noto Sans Bengali', sans-serif";
  const INK = '#14231b', MUTED = '#5c6b62';

  function createDoc(title, subtitle) {
    const pages = [];
    // অ্যাপের বাছাই করা থিম রং PDF-এও ব্যবহার হয়
    const css = getComputedStyle(document.documentElement);
    const [GREEN, SOFT, ON, LINE, ZEBRA] = ['--green', '--green-soft', '--on-green', '--line', '--bg'].map((v) => css.getPropertyValue(v).trim());
    const segmenter = new Intl.Segmenter('bn');
    let ctx, y;

    const text = (str, x, ty, { size = 24, weight = 400, color = INK, align = 'left', max } = {}) => {
      ctx.font = `${weight} ${size}px ${FONT}`;
      ctx.fillStyle = color;
      ctx.textAlign = align;
      let s = String(str);
      if (max && ctx.measureText(s).width > max) {
        const chars = [...segmenter.segment(s)].map((p) => p.segment);
        while (chars.length && ctx.measureText(chars.join('') + '…').width > max) chars.pop();
        s = chars.join('') + '…';
      }
      ctx.fillText(s, x, ty);
    };
    const rect = (x, ry, w, h, color) => { ctx.fillStyle = color; ctx.fillRect(x, ry, w, h); };

    function newPage() {
      const canvas = document.createElement('canvas');
      canvas.width = W;
      canvas.height = H;
      ctx = canvas.getContext('2d');
      pages.push(canvas);
      rect(0, 0, W, H, '#ffffff');
      if (pages.length === 1) {
        rect(0, 0, W, 190, GREEN);
        text(title, M, 92, { size: 46, weight: 700, color: '#fff', max: W - M * 2 });
        text(subtitle, M, 145, { size: 26, color: ON, max: W - M * 2 });
        y = 240;
      } else {
        text(`${title} — ${subtitle}`, M, 70, { size: 22, color: MUTED, max: W - M * 2 });
        y = 110;
      }
    }
    const ensure = (h) => { if (y + h > H - 100) { newPage(); return true; } return false; };

    newPage();
    return {
      heading(str) {
        ensure(170); // শিরোনাম যেন পাতার একদম নিচে একা না পড়ে
        text(str, M, y + 30, { size: 30, weight: 700, color: GREEN });
        y += 56;
      },
      stats(items) {
        const gap = 18, w = (W - M * 2 - gap * (items.length - 1)) / items.length;
        items.forEach(([label, value], i) => {
          const x = M + i * (w + gap);
          rect(x, y, w, 120, ZEBRA);
          text(label, x + 20, y + 42, { size: 22, color: MUTED, max: w - 40 });
          text(value, x + 20, y + 92, { size: 36, weight: 700, max: w - 40 });
        });
        y += 150;
      },
      progress(percent) {
        const w = W - M * 2;
        rect(M, y, w, 22, LINE);
        rect(M, y, (w * Math.min(percent, 100)) / 100, 22, GREEN);
        text(`টার্গেটের ${Fmt.percent(percent)} পূরণ হয়েছে`, M, y + 60, { size: 24, color: MUTED });
        y += 95;
      },
      /* cols: [{label, width (অনুপাত), align}] */
      table(cols, rows, footer) {
        const total = cols.reduce((s, c) => s + c.width, 0);
        let x = M;
        const layout = cols.map((c) => {
          const w = ((W - M * 2) * c.width) / total;
          const out = { ...c, x, w };
          x += w;
          return out;
        });
        const row = (values, { bg, weight = 400, color = INK } = {}) => {
          if (bg) rect(M, y, W - M * 2, 52, bg);
          layout.forEach((c, i) => {
            const right = c.align === 'right';
            text(values[i] ?? '', right ? c.x + c.w - 10 : c.x + 10, y + 35,
              { size: 22, weight, color, align: right ? 'right' : 'left', max: c.w - 20 });
          });
          rect(M, y + 51, W - M * 2, 1, LINE);
          y += 52;
        };
        const head = () => row(layout.map((c) => c.label), { bg: SOFT, weight: 700 });
        ensure(104);
        head();
        rows.forEach((r, i) => {
          if (ensure(52)) head();
          row(r, { bg: i % 2 ? ZEBRA : null });
        });
        if (!rows.length) row(['', 'কোনো তথ্য নেই'], { color: MUTED });
        if (footer) { if (ensure(52)) head(); row(footer, { bg: SOFT, weight: 700 }); }
        y += 40;
      },
      toPdf() {
        pages.forEach((canvas, i) => {
          ctx = canvas.getContext('2d');
          text(`পাতা ${Fmt.num(i + 1)} / ${Fmt.num(pages.length)}`, W - M, H - 45, { size: 20, color: MUTED, align: 'right' });
          text('তৈরি: ' + Fmt.date(Fmt.today()), M, H - 45, { size: 20, color: MUTED });
        });
        return jpegsToPdf(pages.map((c) => c.toDataURL('image/jpeg', 0.92)));
      },
    };
  }

  /* JPEG পাতাগুলো দিয়ে একটি A4 PDF ফাইল */
  function jpegsToPdf(urls) {
    const enc = new TextEncoder();
    const chunks = [], offsets = [];
    let length = 0;
    const push = (part) => {
      const bytes = typeof part === 'string' ? enc.encode(part) : part;
      chunks.push(bytes);
      length += bytes.length;
    };
    const obj = (id, ...parts) => { offsets[id] = length; push(`${id} 0 obj\n`); parts.forEach(push); push('\nendobj\n'); };

    push('%PDF-1.4\n');
    const pageIds = urls.map((_, i) => 3 + i * 3);
    obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
    obj(2, `<< /Type /Pages /Count ${urls.length} /Kids [${pageIds.map((id) => id + ' 0 R').join(' ')}] >>`);
    urls.forEach((url, i) => {
      const id = pageIds[i];
      const jpg = Uint8Array.from(atob(url.split(',')[1]), (c) => c.charCodeAt(0));
      const draw = 'q 595 0 0 842 0 0 cm /Im0 Do Q';
      obj(id, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Im0 ${id + 2} 0 R >> >> /Contents ${id + 1} 0 R >>`);
      obj(id + 1, `<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`);
      obj(id + 2, `<< /Type /XObject /Subtype /Image /Width ${W} /Height ${H} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`, jpg, '\nendstream');
    });
    const size = 3 + urls.length * 3;
    const xref = length;
    push(`xref\n0 ${size}\n0000000000 65535 f \n`);
    for (let id = 1; id < size; id++) push(String(offsets[id]).padStart(10, '0') + ' 00000 n \n');
    push(`trailer\n<< /Size ${size} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
    return new Blob(chunks, { type: 'application/pdf' });
  }

  const loadFonts = () => Promise.all([400, 700].map((w) => document.fonts.load(`${w} 20px ShomitiFont`, 'বাংলা ABC ৳')));
  const R = 'right';

  async function allPdf() {
    await loadFonts();
    const s = Store.summary();
    const names = new Map(s.members.map((m) => [m.id, m.name]));
    const doc = createDoc(Store.settings.name, 'সম্পূর্ণ হিসাবের রিপোর্ট');
    doc.stats([['মোট সদস্য', Fmt.num(s.count) + ' জন'], ['মোট জমা', Fmt.taka(s.total)], ['মোট টার্গেট', Fmt.taka(s.target)], ['বাকি', Fmt.taka(s.remaining)]]);
    doc.progress(s.percent);
    doc.heading('সদস্যদের সারাংশ');
    doc.table(
      [{ label: 'ক্রম', width: 6 }, { label: 'নাম', width: 25 }, { label: 'মোবাইল', width: 17 }, { label: 'টার্গেট', width: 14, align: R }, { label: 'জমা', width: 14, align: R }, { label: 'বাকি', width: 14, align: R }, { label: 'পূরণ', width: 10, align: R }],
      s.members.map((m, i) => [Fmt.num(i + 1), m.name, m.phone, Fmt.taka(m.targetAmount), Fmt.taka(m.total), Fmt.taka(m.remaining), Fmt.percent(m.percent)]),
      ['', 'সর্বমোট', '', Fmt.taka(s.target), Fmt.taka(s.total), Fmt.taka(s.remaining), Fmt.percent(s.percent)],
    );
    doc.heading('সকল জমার তালিকা');
    doc.table(
      [{ label: 'ক্রম', width: 8 }, { label: 'তারিখ', width: 24 }, { label: 'নাম', width: 46 }, { label: 'টাকা', width: 22, align: R }],
      Store.deposits().reverse().map((d, i) => [Fmt.num(i + 1), Fmt.date(d.date), names.get(d.memberId), Fmt.taka(d.amount)]),
      ['', '', 'সর্বমোট', Fmt.taka(s.total)],
    );
    return doc.toPdf();
  }

  async function memberPdf(id) {
    await loadFonts();
    const m = Store.member(id);
    const doc = createDoc(Store.settings.name, `${m.name} এর জমার রিপোর্ট${m.phone ? ' • ' + m.phone : ''}`);
    doc.stats([['টার্গেট', Fmt.taka(m.targetAmount)], ['মোট জমা', Fmt.taka(m.total)], ['বাকি', Fmt.taka(m.remaining)], ['কিস্তি', Fmt.num(m.count) + ' বার']]);
    doc.progress(m.percent);
    doc.heading('জমার বিবরণ');
    let running = 0;
    doc.table(
      [{ label: 'ক্রম', width: 10 }, { label: 'তারিখ', width: 40 }, { label: 'টাকা', width: 25, align: R }, { label: 'এ পর্যন্ত', width: 25, align: R }],
      Store.deposits(id).reverse().map((d, i) => [Fmt.num(i + 1), Fmt.date(d.date), Fmt.taka(d.amount), Fmt.taka((running += d.amount))]),
      ['', 'সর্বমোট', Fmt.taka(m.total), ''],
    );
    return doc.toPdf();
  }

  /* ---------- সেভ ---------- */
  const toBase64 = (blob) => new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result.split(',')[1]);
    r.onerror = reject;
    r.readAsDataURL(blob);
  });

  /* ব্রাউজারে সরাসরি ডাউনলোড; ফোনে Documents ফোল্ডারে সেভ + শেয়ার করার সুযোগ */
  async function save(filename, blob) {
    if (!isNative()) {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = filename;
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
      return { saved: true };
    }
    const { Filesystem, Share } = window.Capacitor.Plugins;
    const data = await toBase64(blob);
    const cached = await Filesystem.writeFile({ path: filename, data, directory: 'CACHE' });
    let saved = false;
    try {
      await Filesystem.writeFile({ path: 'GoruShomiti/' + filename, data, directory: 'DOCUMENTS', recursive: true });
      saved = true;
    } catch (e) { console.warn('Documents-এ সেভ হয়নি', e); }
    return { saved, share: () => Share.share({ title: filename, files: [cached.uri] }) };
  }

  const csvBlob = () => new Blob([allCsv()], { type: 'text/csv;charset=utf-8' });

  return { isNative, save, csvBlob, allPdf, memberPdf };
})();
