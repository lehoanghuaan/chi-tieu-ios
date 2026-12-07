(function () {
  const C = window.DailyCore;
  const STORAGE_KEY = 'daily_chitieu_v1';
  const THEME_KEY = 'daily_chitieu_theme';

  const CATEGORIES = [
    { id: 'food', name: 'Ăn uống', icon: '🍜', color: '#F97316', bg: 'rgba(249,115,22,0.14)',
      keywords: ['cf', 'cafe', 'ca phe', 'tra sua', 'ts', 'com', 'pho', 'bun', 'banh mi', 'banh', 'an', 'uong', 'nhau', 'bia', 'nuoc mia', 'sinh to', 'pizza', 'ga ran', 'tra', 'sua', 'chao', 'xoi', 'mi', 'hu tieu', 'lau', 'nuong', 'quan', 'trua', 'sang', 'toi', 'vat'] },
    { id: 'transport', name: 'Di chuyển', icon: '⛽', color: '#3B82F6', bg: 'rgba(59,130,246,0.14)',
      keywords: ['xang', 'do xang', 'grab', 'be', 'xanh sm', 'taxi', 'gui xe', 'xe om', 've xe', 've may bay', 'sua xe', 'thay nhot', 'rua xe', 'cau duong', 'bot', 'metro', 'bus'] },
    { id: 'shopping', name: 'Mua sắm', icon: '🛍️', color: '#EC4899', bg: 'rgba(236,72,153,0.14)',
      keywords: ['shopee', 'lazada', 'tiki', 'tiktok', 'sieu thi', 'bach hoa', 'cho', 'di cho', 'ao', 'quan', 'giay', 'dep', 'mua', 'do dung', 'my pham', 'coop', 'winmart', 'aeon', 'go'] },
    { id: 'bills', name: 'Hóa đơn', icon: '⚡', color: '#EAB308', bg: 'rgba(234,179,8,0.16)',
      keywords: ['dien', 'nuoc', 'mang', 'wifi', 'internet', 'nha', 'tien nha', 'phong', 'rac', 'phi', '4g', '5g', 'nap the', 'dt', 'dien thoai', 'cuoc', 'chung cu', 'gas'] },
    { id: 'health', name: 'Sức khỏe', icon: '💊', color: '#10B981', bg: 'rgba(16,185,129,0.14)',
      keywords: ['thuoc', 'kham', 'benh', 'nha khoa', 'rang', 'gym', 'tap', 'the thao', 'cau long', 'bong da', 'boi', 'vitamin', 'cat toc', 'goi dau', 'spa'] },
    { id: 'fun', name: 'Giải trí', icon: '🎬', color: '#8B5CF6', bg: 'rgba(139,92,246,0.14)',
      keywords: ['phim', 'rap', 'cgv', 'netflix', 'spotify', 'youtube', 'game', 'du lich', 'sach', 'hoc', 'khoa hoc', 'karaoke', 'bida'] },
    { id: 'family', name: 'Gia đình', icon: '🏠', color: '#06B6D4', bg: 'rgba(6,182,212,0.14)',
      keywords: ['bo me', 'ba me', 'gia dinh', 'qua', 'tang', 'sinh nhat', 'dam cuoi', 'mung', 'bieu', 'con', 'sua cho', 'hoc phi', 'pet', 'meo', 'cho'] },
    { id: 'income', name: 'Thu nhập', icon: '💰', color: '#059669', bg: 'rgba(5,150,105,0.15)',
      keywords: ['luong', 'thuong', 'hoan tien', 'ban hang', 'freelance', 'lai', 'co tuc', 'duoc cho', 'thu'] },
    { id: 'other', name: 'Khác', icon: '📦', color: '#64748B', bg: 'rgba(100,116,139,0.14)', keywords: [] }
  ];

  const DEFAULT_QUICK_CHIPS = [
    { label: '☕ Cà phê 35k', text: 'Cà phê 35k' },
    { label: '🍚 Ăn trưa 45k', text: 'Ăn trưa 45k' },
    { label: '⛽ Đổ xăng 70k', text: 'Đổ xăng 70k' },
    { label: '🛒 Đi chợ 150k', text: 'Đi chợ 150k' },
    { label: '🧋 Trà sữa 40k', text: 'Trà sữa 40k' }
  ];

  const store = C.createStore(STORAGE_KEY, 'chi-tieu', {
    transactions: [],
    monthlyBudget: 0,
    recurringRules: []
  });

  let state = store.load();
  if (!Array.isArray(state.recurringRules)) state.recurringRules = [];
  let currentMonth = C.toISODate(new Date()).slice(0, 7); // YYYY-MM
  let activeTab = 'list';
  let filterCat = 'all';
  let searchQuery = '';
  let inputType = 'expense'; // expense | income
  let overrideCatId = null;
  let editSelectedCat = 'food';

  // Init core UI
  let currentTheme = C.initTheme(THEME_KEY);
  C.initIOSInstallTip(document.getElementById('install-tip'), 'Chi Tiêu', STORAGE_KEY);
  C.registerSW('./sw.js');

  const editSheet = C.bindSheet('sheet-edit');
  const catPickSheet = C.bindSheet('sheet-cat-pick');
  const autoSheet = C.bindSheet('sheet-auto');
  const settingsSheet = C.bindSheet('sheet-settings');

  function getCategory(id) {
    return CATEGORIES.find((c) => c.id === id) || CATEGORIES[CATEGORIES.length - 1];
  }

  /* ========================================================================
     Smart Vietnamese Expense Parser
     Examples: "cf 35k", "đổ xăng 80", "tiền nhà 4tr5", "50k cơm trưa",
               "hq ăn phở 55k", "+15tr lương"
     ======================================================================== */
  function detectCategory(note, isIncome) {
    if (isIncome) return 'income';
    const cleaned = C.stripVietnamese(note).replace(/[^a-z0-9]+/g, ' ').trim();
    const norm = ' ' + cleaned + ' ';
    for (const cat of CATEGORIES) {
      if (cat.id === 'income' || cat.id === 'other') continue;
      for (const kw of cat.keywords) {
        if (norm.includes(' ' + kw + ' ')) {
          return cat.id;
        }
      }
    }
    return 'other';
  }

  function parseAmountToken(raw) {
    const s = raw.toLowerCase().replace(/\s+/g, '');
    // Case: 4tr5 or 1tr25 -> 4,500,000 / 1,250,000
    let m = s.match(/^(\d+)(?:tr|trieu|triệu|m)(\d{1,2})$/);
    if (m) {
      const whole = parseInt(m[1], 10);
      const frac = parseInt(m[2], 10) / Math.pow(10, m[2].length);
      return Math.round((whole + frac) * 1_000_000);
    }
    // Case: 4.5tr, 4,5m, 15tr
    m = s.match(/^(\d+(?:[.,]\d+)?)(?:tr|trieu|triệu|m)$/);
    if (m) {
      return Math.round(parseFloat(m[1].replace(',', '.')) * 1_000_000);
    }
    // Case: 35k, 35.5k, 35,5k
    m = s.match(/^(\d+(?:[.,]\d+)?)k$/);
    if (m) {
      return Math.round(parseFloat(m[1].replace(',', '.')) * 1_000);
    }
    // Case: 1.250.000 or 35,000 or 35000đ
    m = s.match(/^(\d{1,3}(?:[.,]\d{3})+|\d+)(?:d|đ|vnd)?$/);
    if (m) {
      const cleanDigits = m[1].replace(/[.,]/g, '');
      const n = parseInt(cleanDigits, 10);
      if (!Number.isFinite(n) || n <= 0) return 0;
      // Vietnamese shortcut: plain number < 1000 without separators -> x1000 (e.g. "cf 35" -> 35.000đ)
      if (!/[.,]/.test(m[1]) && n < 1000) return n * 1000;
      return n;
    }
    return 0;
  }

  /* Vietnamese Bank / E-wallet SMS & Notification Smart Parser */
  function parseBankNotification(rawInput) {
    const text = rawInput.trim();
    const norm = C.stripVietnamese(text);
    const looksLikeBank =
      /(vnd|so du|\bsd\b|\bgd\b|\btk\b|\bstk\b|bien dong|thanh toan|chuyen tien|chuyen khoan|momo|zalopay|vnpay|vietcombank|techcombank|mbbank)/.test(norm) &&
      text.length >= 18;
    if (!looksLikeBank) return null;

    let amount = 0;
    let type = 'expense';

    // 1. Prioritize explicit signed currency (e.g. -65,000VND or +15,000,000 VND)
    const signedMatch = text.match(/([+-])\s*(\d{1,3}(?:[.,]\d{3})+|\d{4,})\s*(?:vnd|vnđ|đ|d)?\b/i);
    if (signedMatch) {
      type = signedMatch[1] === '+' ? 'income' : 'expense';
      amount = parseInt(signedMatch[2].replace(/[.,]/g, ''), 10) || 0;
    } else {
      // 2. Strip balance & account number segments first so we never read account balance as spend
      const stripped = text
        .replace(/(?:số\s*dư|so\s*du|sd\s*ví|sd\s*vi|\bsd\b)\s*[:.]?\s*[+-]?\s*[\d.,]+\s*(?:vnd|vnđ|đ|d)?/gi, ' ')
        .replace(/(?:stk|số\s*tk|so\s*tk|\btk\b)\s*[:.]?\s*[\d*xX-]+/gi, ' ');
      const amtMatch = stripped.match(/(\d{1,3}(?:[.,]\d{3})+)\s*(?:vnd|vnđ|đ|d)\b/i);
      if (amtMatch) {
        amount = parseInt(amtMatch[1].replace(/[.,]/g, ''), 10) || 0;
        if (/(nhan duoc|duoc cong|cong |hoan tien|luong)/.test(norm)) type = 'income';
      }
    }

    if (!amount || amount <= 0) return null;

    // Extract clean transfer memo / merchant (strict word boundaries so "VND" never matches "ND")
    let note = '';
    const memoMatch = text.match(/(?:^|[\s.|;])(?:ND|Nội dung|Noi dung|Ref|tại|tai)\b\s*[:.]?\s*([^\n|]+)/i);
    if (memoMatch) {
      note = memoMatch[1]
        .replace(/\b(?:MBVCB|FT|IBFT|QR|VCB|TCB)[A-Z0-9_-]*(?:\.\d+[A-Z0-9_-]*)*\.?/gi, ' ')
        .replace(/(?:^|\s)(?:SD|So du|Số dư)\b.*$/i, '')
        .replace(/^[.,;:\s-]+|[.,;:\s-]+$/g, '')
        .replace(/\s+/g, ' ')
        .trim();
    }
    if (!note) note = type === 'income' ? 'Tiền vào tài khoản' : 'Giao dịch ngân hàng';
    if (note.length > 52) note = note.slice(0, 52).trim();
    note = note.charAt(0).toUpperCase() + note.slice(1);

    const catId = overrideCatId || detectCategory(note, type === 'income');
    return {
      amount,
      note,
      category: catId,
      type,
      date: C.toISODate(new Date()),
      isYesterday: false,
      fromBankSMS: true
    };
  }

  function parseQuickText(rawInput) {
    let text = rawInput.trim();
    if (!text) return null;

    // Check bank SMS / notification first
    const bankParsed = parseBankNotification(text);
    if (bankParsed) return bankParsed;

    let type = inputType;
    if (text.startsWith('+')) {
      type = 'income';
      text = text.slice(1).trim();
    } else if (text.startsWith('-')) {
      type = 'expense';
      text = text.slice(1).trim();
    }

    // Check yesterday shortcut ("hq" or "hôm qua")
    let date = C.toISODate(new Date());
    let isYesterday = false;
    const normCheck = C.stripVietnamese(text);
    if (/(^|\s)(hq|hom qua)(\s|$)/.test(normCheck)) {
      const y = new Date();
      y.setDate(y.getDate() - 1);
      date = C.toISODate(y);
      isYesterday = true;
      text = text.replace(/(^|\s)(hq|hôm qua|hom qua)(?=\s|$)/gi, ' ').trim();
    }

    // Match currency token
    const amountRegex = /(?:^|\s)(\d+(?:[.,]\d+)?(?:tr\d{0,2}|triệu\d{0,2}|trieu\d{0,2}|m\d{0,2}|k)|\d{1,3}(?:[.,]\d{3})+(?:đ|d)?|\d+(?:đ|d)?)(?=\s|$)/gi;
    let bestMatch = null;
    let match;
    while ((match = amountRegex.exec(text)) !== null) {
      const token = match[1];
      const val = parseAmountToken(token);
      if (val > 0) {
        bestMatch = { token, val, index: match.index, full: match[0] };
      }
    }

    if (!bestMatch) return null;

    let note = (text.slice(0, bestMatch.index) + ' ' + text.slice(bestMatch.index + bestMatch.full.length))
      .replace(/\s+/g, ' ')
      .trim();

    // Expand ultra-common shorthands cleanly
    const lowerNote = note.toLowerCase();
    if (lowerNote === 'cf' || lowerNote === 'cafe') note = 'Cà phê';
    else if (lowerNote === 'ts') note = 'Trà sữa';
    else if (note.length > 0) note = note.charAt(0).toUpperCase() + note.slice(1);

    const catId = overrideCatId || detectCategory(note, type === 'income');
    if (!note) note = getCategory(catId).name;

    return {
      amount: bestMatch.val,
      note,
      category: catId,
      type,
      date,
      isYesterday
    };
  }

  /* ========================================================================
     Rendering
     ======================================================================== */
  function getMonthTransactions() {
    return state.transactions.filter((tx) => tx.date && tx.date.startsWith(currentMonth));
  }

  function formatMonthLabel(ym) {
    const [y, m] = ym.split('-');
    return `Tháng ${parseInt(m, 10)}/${y}`;
  }

  function shiftMonth(delta) {
    const [y, m] = currentMonth.split('-').map(Number);
    const d = new Date(y, m - 1 + delta, 1);
    currentMonth = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    render();
  }

  function renderHero() {
    document.getElementById('month-label').textContent = formatMonthLabel(currentMonth);
    const monthTxs = getMonthTransactions();
    const todayISO = C.toISODate(new Date());

    let monthExpense = 0;
    let monthIncome = 0;
    let todayExpense = 0;

    for (const tx of monthTxs) {
      if (tx.type === 'income') {
        monthIncome += tx.amount;
      } else {
        monthExpense += tx.amount;
      }
    }
    for (const tx of state.transactions) {
      if (tx.type !== 'income' && tx.date === todayISO) {
        todayExpense += tx.amount;
      }
    }

    document.getElementById('hero-expense').textContent = C.formatVND(monthExpense);
    document.getElementById('hero-today').textContent = C.formatVND(todayExpense);
    document.getElementById('hero-income').textContent = C.formatVND(monthIncome);

    // Budget bar
    const budgetBox = document.getElementById('budget-box');
    const budget = Number(state.monthlyBudget) || 0;
    if (budget > 0) {
      budgetBox.classList.remove('hidden');
      const pct = Math.min(100, Math.round((monthExpense / budget) * 100));
      const fill = document.getElementById('budget-fill');
      fill.style.width = pct + '%';
      fill.className = 'budget-fill' + (monthExpense > budget ? ' over' : pct >= 80 ? ' warn' : '');

      const remain = budget - monthExpense;
      const statusText = document.getElementById('budget-status-text');
      const dailyText = document.getElementById('budget-daily-text');
      if (remain >= 0) {
        statusText.textContent = `Đã dùng ${pct}% / ${C.formatShortVND(budget)}`;
        const [y, m] = currentMonth.split('-').map(Number);
        const now = new Date();
        const daysInMonth = new Date(y, m, 0).getDate();
        const isThisMonth = currentMonth === C.toISODate(now).slice(0, 7);
        const daysLeft = isThisMonth ? Math.max(1, daysInMonth - now.getDate() + 1) : daysInMonth;
        dailyText.textContent = `Còn ~${C.formatShortVND(remain / daysLeft)}/ngày`;
      } else {
        statusText.textContent = `Vượt ngân sách ${C.formatShortVND(Math.abs(remain))}!`;
        dailyText.textContent = `${Math.round((monthExpense / budget) * 100)}%`;
      }
    } else {
      budgetBox.classList.add('hidden');
    }
  }

  function renderCategoryFilters() {
    const bar = document.getElementById('category-filter-bar');
    const pills = [{ id: 'all', icon: '✨', name: 'Tất cả' }, ...CATEGORIES];
    bar.innerHTML = pills
      .map((c) => `
        <button type="button" class="pill ${filterCat === c.id ? 'active' : ''}" data-cat="${c.id}">
          <span>${c.icon}</span><span>${C.escapeHtml(c.name)}</span>
        </button>
      `)
      .join('');
    bar.querySelectorAll('.pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        filterCat = btn.dataset.cat;
        renderList();
        renderCategoryFilters();
      });
    });
  }

  function renderList() {
    const container = document.getElementById('tx-list-container');
    let list = getMonthTransactions();

    if (filterCat !== 'all') {
      list = list.filter((tx) => tx.category === filterCat);
    }
    if (searchQuery.trim()) {
      const q = C.stripVietnamese(searchQuery.trim());
      list = list.filter((tx) => {
        const cat = getCategory(tx.category);
        return C.stripVietnamese(tx.note).includes(q) || C.stripVietnamese(cat.name).includes(q);
      });
    }

    list.sort((a, b) => (b.date.localeCompare(a.date)) || (b.createdAt - a.createdAt));

    if (list.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">💸</div>
          <h3>${state.transactions.length === 0 ? 'Bắt đầu ghi khoản chi đầu tiên' : 'Không có giao dịch phù hợp'}</h3>
          <p>${state.transactions.length === 0
            ? 'Gõ nhanh ở ô bên dưới kiểu <b>"cf 35k"</b>, <b>"đổ xăng 70"</b> hoặc chạm nút gợi ý.'
            : 'Thử chọn tháng khác hoặc xóa bộ lọc tìm kiếm.'}</p>
        </div>
      `;
      return;
    }

    // Group by date
    const groups = new Map();
    for (const tx of list) {
      if (!groups.has(tx.date)) groups.set(tx.date, []);
      groups.get(tx.date).push(tx);
    }

    container.innerHTML = Array.from(groups.entries())
      .map(([date, items]) => {
        const dayTotal = items.reduce((sum, tx) => sum + (tx.type === 'income' ? 0 : tx.amount), 0);
        const rowsHtml = items
          .map((tx) => {
            const cat = getCategory(tx.category);
            const sign = tx.type === 'income' ? '+' : '-';
            return `
              <button type="button" class="tx-row" data-id="${tx.id}">
                <div class="tx-cat-icon" style="background:${cat.bg};">${cat.icon}</div>
                <div class="tx-info">
                  <div class="tx-note">${C.escapeHtml(tx.note)}</div>
                  <div class="tx-meta">${C.escapeHtml(cat.name)} · ${C.formatTimeVN(tx.createdAt)}</div>
                </div>
                <div class="tx-amount tabular ${tx.type}">${sign}${C.formatVND(tx.amount)}</div>
              </button>
            `;
          })
          .join('');
        return `
          <div class="day-group">
            <div class="day-header">
              <span>${C.escapeHtml(C.formatDateVN(date))}</span>
              <span class="tabular">${dayTotal > 0 ? '-' + C.formatVND(dayTotal) : ''}</span>
            </div>
            <div class="card-flush">${rowsHtml}</div>
          </div>
        `;
      })
      .join('');

    container.querySelectorAll('.tx-row').forEach((row) => {
      row.addEventListener('click', () => openEditSheet(row.dataset.id));
    });
  }

  function renderStats() {
    const expenses = getMonthTransactions().filter((tx) => tx.type !== 'income');
    const total = expenses.reduce((s, t) => s + t.amount, 0);
    document.getElementById('stats-count').textContent = `${expenses.length} khoản chi`;

    const byCat = new Map();
    for (const tx of expenses) {
      byCat.set(tx.category, (byCat.get(tx.category) || 0) + tx.amount);
    }
    const sorted = Array.from(byCat.entries())
      .map(([catId, amount]) => ({ cat: getCategory(catId), amount, pct: total ? (amount / total) * 100 : 0 }))
      .sort((a, b) => b.amount - a.amount);

    const donutContainer = document.getElementById('donut-container');
    const breakdownEl = document.getElementById('cat-breakdown');

    if (sorted.length === 0) {
      donutContainer.innerHTML = `<div class="empty-state" style="padding:18px 8px;"><p>Chưa có dữ liệu chi tiêu trong ${formatMonthLabel(currentMonth)}.</p></div>`;
      breakdownEl.innerHTML = '';
    } else {
      // SVG Donut
      const r = 46;
      const circ = 2 * Math.PI * r;
      let offset = 0;
      const segs = sorted
        .map((item) => {
          const len = (item.pct / 100) * circ;
          const seg = `<circle cx="64" cy="64" r="${r}" fill="none" stroke="${item.cat.color}" stroke-width="18" stroke-dasharray="${len} ${circ - len}" stroke-dashoffset="${-offset}" transform="rotate(-90 64 64)"/>`;
          offset += len;
          return seg;
        })
        .join('');

      const legendHtml = sorted
        .slice(0, 5)
        .map((item) => `
          <div class="legend-item">
            <div class="legend-left">
              <span class="legend-dot" style="background:${item.cat.color}"></span>
              <span class="legend-name">${item.cat.icon} ${C.escapeHtml(item.cat.name)}</span>
            </div>
            <span class="tabular" style="font-weight:700;">${Math.round(item.pct)}%</span>
          </div>
        `)
        .join('');

      donutContainer.innerHTML = `
        <div class="donut-wrap">
          <svg viewBox="0 0 128 128" class="donut-svg">
            <circle cx="64" cy="64" r="${r}" fill="none" stroke="var(--fill)" stroke-width="18"/>
            ${segs}
            <text x="64" y="61" text-anchor="middle" fill="var(--text-secondary)" font-size="10" font-weight="600">TỔNG CHI</text>
            <text x="64" y="76" text-anchor="middle" fill="var(--text)" font-size="13" font-weight="800">${C.escapeHtml(C.formatShortVND(total))}</text>
          </svg>
          <div class="donut-legend">${legendHtml}</div>
        </div>
      `;

      breakdownEl.innerHTML = sorted
        .map((item) => `
          <div>
            <div class="cat-bar-top">
              <span><b>${item.cat.icon} ${C.escapeHtml(item.cat.name)}</b> <span style="color:var(--text-secondary);font-size:12px;">(${Math.round(item.pct)}%)</span></span>
              <span class="tabular" style="font-weight:700;">${C.formatVND(item.amount)}</span>
            </div>
            <div class="cat-bar-track">
              <div class="cat-bar-fill" style="width:${Math.max(4, item.pct)}%;background:${item.cat.color};"></div>
            </div>
          </div>
        `)
        .join('');
    }

    // 7-Day Bar Chart
    const days = [];
    const dayLabels = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
    let weekSum = 0;
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const iso = C.toISODate(d);
      const sum = state.transactions
        .filter((tx) => tx.type !== 'income' && tx.date === iso)
        .reduce((acc, tx) => acc + tx.amount, 0);
      weekSum += sum;
      days.push({ iso, label: i === 0 ? 'Nay' : dayLabels[d.getDay()], sum, isToday: i === 0 });
    }
    const maxVal = Math.max(1, ...days.map((d) => d.sum));
    document.getElementById('week-avg').textContent = `TB ${C.formatShortVND(weekSum / 7)}/ngày`;
    document.getElementById('week-chart').innerHTML = days
      .map((d) => {
        const h = d.sum > 0 ? Math.max(10, Math.round((d.sum / maxVal) * 72)) : 4;
        return `
          <div class="week-col">
            <span class="week-val tabular">${d.sum > 0 ? C.formatShortVND(d.sum) : ''}</span>
            <div class="week-bar ${d.isToday ? 'today' : ''}" style="height:${h}px;"></div>
            <span class="week-day">${d.label}</span>
          </div>
        `;
      })
      .join('');
  }

  function renderQuickChips() {
    const wrap = document.getElementById('quick-chips');
    // Combine user's top repeated items + starter defaults
    const freq = new Map();
    for (const tx of state.transactions) {
      if (tx.type === 'income') continue;
      const key = `${tx.note}|${tx.amount}`;
      const existing = freq.get(key) || { count: 0, tx };
      existing.count += 1;
      freq.set(key, existing);
    }
    const learned = Array.from(freq.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 4)
      .map((item) => {
        const cat = getCategory(item.tx.category);
        const shortAmt = C.formatShortVND(item.tx.amount);
        return {
          label: `${cat.icon} ${item.tx.note} ${shortAmt}`,
          text: `${item.tx.note} ${shortAmt}`
        };
      });

    const chips = learned.length >= 3 ? learned : DEFAULT_QUICK_CHIPS;
    wrap.innerHTML = chips
      .map((ch) => `<button type="button" class="quick-chip" data-text="${C.escapeHtml(ch.text)}">${C.escapeHtml(ch.label)}</button>`)
      .join('');
    wrap.querySelectorAll('.quick-chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        const parsed = parseQuickText(btn.dataset.text);
        if (parsed) addTransaction(parsed);
      });
    });
  }

  function updateLivePreview() {
    const inputEl = document.getElementById('quick-input');
    const previewEl = document.getElementById('parse-preview');
    const chipsEl = document.getElementById('quick-chips');
    const sendBtn = document.getElementById('btn-send');

    const parsed = parseQuickText(inputEl.value);
    if (!parsed) {
      previewEl.classList.add('hidden');
      chipsEl.classList.remove('hidden');
      sendBtn.disabled = true;
      return;
    }

    chipsEl.classList.add('hidden');
    previewEl.classList.remove('hidden');
    sendBtn.disabled = false;

    const cat = getCategory(parsed.category);
    document.getElementById('preview-cat-btn').textContent = `${cat.icon} ${cat.name} ▾`;
    document.getElementById('preview-note').textContent =
      parsed.note + (parsed.isYesterday ? ' (Hôm qua)' : '');
    document.getElementById('preview-amount').textContent =
      (parsed.type === 'income' ? '+' : '-') + C.formatVND(parsed.amount);
  }

  function addTransaction(parsed) {
    const tx = {
      id: C.uid(),
      amount: parsed.amount,
      note: parsed.note,
      category: parsed.category,
      type: parsed.type,
      date: parsed.date,
      createdAt: Date.now()
    };
    state.transactions.unshift(tx);
    store.save(state);
    // Switch to tx month if different
    currentMonth = tx.date.slice(0, 7);
    overrideCatId = null;
    document.getElementById('quick-input').value = '';
    updateLivePreview();
    render();
    const cat = getCategory(tx.category);
    C.showToast(`${cat.icon} Đã lưu ${tx.note} · ${C.formatVND(tx.amount)}`, 'success');
  }

  function renderCatGrid(containerId, selectedId, onSelect) {
    const el = document.getElementById(containerId);
    el.innerHTML = CATEGORIES.map((c) => `
      <button type="button" class="cat-option ${c.id === selectedId ? 'active' : ''}" data-cat="${c.id}">
        <span class="emoji">${c.icon}</span>
        <span>${C.escapeHtml(c.name)}</span>
      </button>
    `).join('');
    el.querySelectorAll('.cat-option').forEach((btn) => {
      btn.addEventListener('click', () => onSelect(btn.dataset.cat));
    });
  }

  function openEditSheet(id) {
    const tx = state.transactions.find((t) => t.id === id);
    if (!tx) return;
    document.getElementById('edit-id').value = tx.id;
    document.getElementById('edit-type').value = tx.type || 'expense';
    document.getElementById('edit-date').value = tx.date;
    document.getElementById('edit-amount').value = tx.amount;
    document.getElementById('edit-note').value = tx.note;
    editSelectedCat = tx.category;
    function selectEditCat(catId) {
      editSelectedCat = catId;
      renderCatGrid('edit-cat-grid', editSelectedCat, selectEditCat);
    }
    renderCatGrid('edit-cat-grid', editSelectedCat, selectEditCat);
    editSheet.open();
  }

  function exportCSV() {
    if (state.transactions.length === 0) {
      C.showToast('Chưa có dữ liệu để xuất CSV');
      return;
    }
    const header = ['Ngày', 'Loại', 'Danh mục', 'Nội dung', 'Số tiền (VND)'];
    const rows = state.transactions.map((tx) => [
      tx.date,
      tx.type === 'income' ? 'Thu nhập' : 'Chi tiêu',
      getCategory(tx.category).name,
      `"${String(tx.note).replace(/"/g, '""')}"`,
      tx.amount
    ]);
    const csv = '\uFEFF' + [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    C.downloadBlob(blob, `chi-tieu-${C.toISODate(new Date())}.csv`);
    C.showToast('Đã xuất file CSV!', 'success');
  }

  function render() {
    renderHero();
    renderCategoryFilters();
    renderQuickChips();
    if (activeTab === 'list') {
      document.getElementById('view-list').classList.remove('hidden');
      document.getElementById('view-stats').classList.add('hidden');
      renderList();
    } else {
      document.getElementById('view-list').classList.add('hidden');
      document.getElementById('view-stats').classList.remove('hidden');
      renderStats();
    }
  }

  /* ========================================================================
     Event Bindings
     ======================================================================== */
  document.getElementById('btn-prev-month').addEventListener('click', () => shiftMonth(-1));
  document.getElementById('btn-next-month').addEventListener('click', () => shiftMonth(1));

  document.getElementById('tab-list').addEventListener('click', () => {
    activeTab = 'list';
    document.getElementById('tab-list').classList.add('active');
    document.getElementById('tab-stats').classList.remove('active');
    render();
  });

  document.getElementById('tab-stats').addEventListener('click', () => {
    activeTab = 'stats';
    document.getElementById('tab-stats').classList.add('active');
    document.getElementById('tab-list').classList.remove('active');
    render();
  });

  // Search
  const searchInput = document.getElementById('search-input');
  const searchBox = document.getElementById('search-box');
  searchInput.addEventListener('input', () => {
    searchQuery = searchInput.value;
    searchBox.classList.toggle('has-value', searchQuery.length > 0);
    renderList();
  });
  document.getElementById('search-clear').addEventListener('click', () => {
    searchInput.value = '';
    searchQuery = '';
    searchBox.classList.remove('has-value');
    renderList();
  });

  // Composer
  const quickInput = document.getElementById('quick-input');
  const typeToggle = document.getElementById('btn-type-toggle');
  quickInput.addEventListener('input', () => {
    if (!quickInput.value.trim()) overrideCatId = null;
    updateLivePreview();
  });

  typeToggle.addEventListener('click', () => {
    inputType = inputType === 'expense' ? 'income' : 'expense';
    typeToggle.textContent = inputType === 'income' ? '+ Thu' : 'Chi';
    typeToggle.classList.toggle('income', inputType === 'income');
    overrideCatId = null;
    updateLivePreview();
  });

  document.getElementById('preview-cat-btn').addEventListener('click', () => {
    const parsed = parseQuickText(quickInput.value);
    const cur = parsed ? parsed.category : 'other';
    renderCatGrid('pick-cat-grid', cur, (catId) => {
      overrideCatId = catId;
      catPickSheet.close();
      updateLivePreview();
    });
    catPickSheet.open();
  });
  document.getElementById('close-cat-pick').addEventListener('click', () => catPickSheet.close());

  document.getElementById('quick-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const parsed = parseQuickText(quickInput.value);
    if (!parsed) {
      C.showToast('Hãy nhập kèm số tiền (VD: cf 35k)', 'error');
      return;
    }
    addTransaction(parsed);
  });

  // Edit Sheet
  document.getElementById('close-edit').addEventListener('click', () => editSheet.close());
  document.getElementById('edit-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const id = document.getElementById('edit-id').value;
    const tx = state.transactions.find((t) => t.id === id);
    if (!tx) return;
    tx.type = document.getElementById('edit-type').value;
    tx.date = document.getElementById('edit-date').value;
    tx.amount = Math.max(1, parseInt(document.getElementById('edit-amount').value, 10) || 0);
    tx.note = document.getElementById('edit-note').value.trim() || getCategory(editSelectedCat).name;
    tx.category = editSelectedCat;
    store.save(state);
    editSheet.close();
    render();
    C.showToast('Đã cập nhật!', 'success');
  });

  document.getElementById('btn-delete-tx').addEventListener('click', () => {
    const id = document.getElementById('edit-id').value;
    state.transactions = state.transactions.filter((t) => t.id !== id);
    store.save(state);
    editSheet.close();
    render();
    C.showToast('Đã xóa khoản chi');
  });

  // Settings Sheet
  function openSettings() {
    document.getElementById('budget-input').value = state.monthlyBudget || '';
    document.getElementById('theme-status').textContent = C.themeLabel(currentTheme);
    document.getElementById('last-backup-label').textContent = store.lastBackupText();
    settingsSheet.open();
  }
  document.getElementById('btn-settings').addEventListener('click', openSettings);
  document.getElementById('btn-budget-quick').addEventListener('click', () => {
    openSettings();
    setTimeout(() => document.getElementById('budget-input').focus(), 250);
  });
  document.getElementById('close-settings').addEventListener('click', () => settingsSheet.close());

  document.getElementById('btn-save-budget').addEventListener('click', () => {
    const val = parseInt(document.getElementById('budget-input').value, 10) || 0;
    state.monthlyBudget = Math.max(0, val);
    store.save(state);
    renderHero();
    C.showToast(val > 0 ? `Đã đặt ngân sách ${C.formatVND(val)}` : 'Đã tắt giới hạn ngân sách', 'success');
  });

  document.getElementById('btn-theme').addEventListener('click', () => {
    currentTheme = C.cycleTheme(THEME_KEY);
    document.getElementById('theme-status').textContent = C.themeLabel(currentTheme);
  });

  document.getElementById('btn-backup-json').addEventListener('click', () => {
    store.exportBackup(state, 'chi-tieu');
    document.getElementById('last-backup-label').textContent = store.lastBackupText();
  });

  const restoreInput = document.getElementById('restore-file-input');
  document.getElementById('btn-restore-json').addEventListener('click', () => restoreInput.click());
  restoreInput.addEventListener('change', () => {
    const file = restoreInput.files[0];
    if (!file) return;
    store.importBackup(file, (newState) => {
      state = newState;
      render();
      settingsSheet.close();
    });
    restoreInput.value = '';
  });

  document.getElementById('btn-export-csv').addEventListener('click', exportCSV);

  /* ========================================================================
     Automation: Auto-Recurring Monthly Expenses + Apple Shortcuts Deep Link
     ======================================================================== */
  function processAutoRecurring(showFeedback = true) {
    const now = new Date();
    const currentYM = C.toISODate(now).slice(0, 7);
    const todayDay = now.getDate();
    let addedCount = 0;

    for (const rule of state.recurringRules) {
      if (rule.enabled === false) continue;
      if (rule.lastAppliedMonth === currentYM) continue;
      const day = Math.min(28, Math.max(1, parseInt(rule.dayOfMonth, 10) || 1));
      if (todayDay >= day) {
        const txDate = `${currentYM}-${String(day).padStart(2, '0')}`;
        state.transactions.unshift({
          id: C.uid(),
          amount: rule.amount,
          note: rule.note,
          category: rule.category || 'bills',
          type: 'expense',
          date: txDate,
          createdAt: Date.now(),
          autoRecurringId: rule.id
        });
        rule.lastAppliedMonth = currentYM;
        addedCount += 1;
      }
    }

    if (addedCount > 0) {
      store.save(state);
      if (showFeedback) {
        C.showToast(`⚡ Tự động ghi ${addedCount} khoản chi cố định tháng này!`, 'success');
      }
    }
    return addedCount;
  }

  function renderRecurringRules() {
    const listEl = document.getElementById('recurring-list');
    if (!state.recurringRules.length) {
      listEl.innerHTML = `
        <div style="text-align:center;padding:14px;font-size:13px;color:var(--text-secondary);">
          Chưa có khoản tự động nào. Thêm tiền nhà, Wi-Fi, gửi xe ở khung trên để app tự ghi hàng tháng.
        </div>
      `;
      return;
    }
    listEl.innerHTML = state.recurringRules
      .map((r) => {
        const cat = getCategory(r.category);
        return `
          <div class="auto-rule-card">
            <div class="auto-rule-left">
              <span style="font-size:20px;">${cat.icon}</span>
              <div class="auto-rule-info">
                <div class="auto-rule-title">${C.escapeHtml(r.note)}</div>
                <div class="auto-rule-meta tabular">${C.formatVND(r.amount)} · Ngày ${r.dayOfMonth} hàng tháng</div>
              </div>
            </div>
            <div class="auto-rule-actions">
              <button type="button" class="btn btn-soft btn-sm" style="padding:5px 9px;font-size:12px;" data-rec-run="${r.id}">Ghi ngay</button>
              <button type="button" class="btn btn-danger-soft btn-sm" style="padding:5px 9px;font-size:12px;" data-rec-del="${r.id}">✕</button>
            </div>
          </div>
        `;
      })
      .join('');

    listEl.querySelectorAll('[data-rec-run]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const rule = state.recurringRules.find((x) => x.id === btn.dataset.recRun);
        if (!rule) return;
        addTransaction({
          amount: rule.amount,
          note: rule.note,
          category: rule.category,
          type: 'expense',
          date: C.toISODate(new Date())
        });
        rule.lastAppliedMonth = C.toISODate(new Date()).slice(0, 7);
        store.save(state);
      });
    });

    listEl.querySelectorAll('[data-rec-del]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.recurringRules = state.recurringRules.filter((x) => x.id !== btn.dataset.recDel);
        store.save(state);
        renderRecurringRules();
        C.showToast('Đã xóa khoản tự động');
      });
    });
  }

  function getShortcutBaseUrl() {
    const cleanUrl = location.origin + location.pathname;
    return `${cleanUrl}?auto=1&quick=`;
  }

  function handleDeepLink() {
    const params = new URLSearchParams(location.search);
    const raw = params.get('quick') || params.get('add') || params.get('text');
    if (!raw || !raw.trim()) return;

    const autoSave = params.get('auto') === '1' || params.get('auto') === 'true';
    // Clean URL immediately so pull-to-refresh never double-logs
    if (window.history && history.replaceState) {
      history.replaceState({}, document.title, location.pathname);
    }

    const parsed = parseQuickText(raw);
    if (autoSave && parsed) {
      // 10-second duplicate guard
      const sig = `${parsed.amount}|${parsed.note}|${parsed.type}`;
      const lastSig = sessionStorage.getItem('ct_last_auto_sig');
      const lastTs = Number(sessionStorage.getItem('ct_last_auto_ts') || 0);
      if (sig === lastSig && Date.now() - lastTs < 10000) return;
      sessionStorage.setItem('ct_last_auto_sig', sig);
      sessionStorage.setItem('ct_last_auto_ts', String(Date.now()));

      addTransaction(parsed);
      C.showToast(`⚡ Tự động ghi: ${parsed.note} · ${C.formatVND(parsed.amount)}`, 'success');
    } else {
      quickInput.value = raw.trim();
      updateLivePreview();
      quickInput.focus();
    }
  }

  // Automation Sheet Events
  document.getElementById('btn-auto').addEventListener('click', () => {
    renderRecurringRules();
    document.getElementById('shortcut-url-code').textContent = getShortcutBaseUrl();
    autoSheet.open();
  });
  document.getElementById('close-auto').addEventListener('click', () => autoSheet.close());

  document.getElementById('auto-tab-recurring').addEventListener('click', () => {
    document.getElementById('auto-tab-recurring').classList.add('active');
    document.getElementById('auto-tab-shortcuts').classList.remove('active');
    document.getElementById('auto-panel-recurring').classList.remove('hidden');
    document.getElementById('auto-panel-shortcuts').classList.add('hidden');
  });

  document.getElementById('auto-tab-shortcuts').addEventListener('click', () => {
    document.getElementById('auto-tab-shortcuts').classList.add('active');
    document.getElementById('auto-tab-recurring').classList.remove('active');
    document.getElementById('auto-panel-shortcuts').classList.remove('hidden');
    document.getElementById('auto-panel-recurring').classList.add('hidden');
  });

  document.getElementById('recurring-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const note = document.getElementById('rec-note').value.trim();
    const amount = parseInt(document.getElementById('rec-amount').value, 10) || 0;
    const dayOfMonth = Math.min(28, Math.max(1, parseInt(document.getElementById('rec-day').value, 10) || 1));
    const category = document.getElementById('rec-cat').value;
    if (!note || amount <= 0) return;

    state.recurringRules.push({
      id: C.uid(),
      note,
      amount,
      dayOfMonth,
      category,
      enabled: true,
      lastAppliedMonth: ''
    });
    store.save(state);
    document.getElementById('recurring-form').reset();
    document.getElementById('rec-day').value = '5';
    const triggered = processAutoRecurring(false);
    renderRecurringRules();
    render();
    C.showToast(
      triggered > 0
        ? `Đã thêm & tự ghi ngay "${note}" cho tháng này!`
        : `Đã lưu tự động "${note}" vào ngày ${dayOfMonth} hàng tháng!`,
      'success'
    );
  });

  document.getElementById('btn-copy-shortcut-url').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(getShortcutBaseUrl());
      C.showToast('Đã sao chép link Apple Shortcuts!', 'success');
    } catch {
      C.showToast('Hãy chọn & sao chép link thủ công');
    }
  });

  document.getElementById('btn-sms-sample').addEventListener('click', () => {
    document.getElementById('sms-test-input').value =
      'SD TK 1029384756 -65,000VND luc 07-12-2026 11:20. SD 12,435,000VND. Ref MBVCB.88912.Thanh toan ca phe Highlands';
  });

  document.getElementById('btn-sms-parse').addEventListener('click', () => {
    const sms = document.getElementById('sms-test-input').value.trim();
    const parsed = parseQuickText(sms);
    if (!parsed) {
      C.showToast('Không tìm thấy số tiền trong tin nhắn!', 'error');
      return;
    }
    addTransaction(parsed);
    document.getElementById('sms-test-input').value = '';
    autoSheet.close();
  });

  document.getElementById('btn-clear-all').addEventListener('click', () => {
    if (!confirm('Xóa toàn bộ lịch sử chi tiêu trên máy này? Bạn không thể hoàn tác nếu chưa sao lưu.')) return;
    state = { transactions: [], monthlyBudget: 0, recurringRules: [] };
    store.save(state);
    settingsSheet.close();
    render();
    C.showToast('Đã xóa toàn bộ dữ liệu');
  });

  processAutoRecurring(true);
  handleDeepLink();
  render();
})();
