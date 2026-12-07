/* ==========================================================================
   Shared Utilities for iPhone Daily Apps (Offline-First, Zero-Cost)
   ========================================================================== */

window.DailyCore = (function () {
  function uid() {
    return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function stripVietnamese(str) {
    return String(str ?? '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .toLowerCase();
  }

  function formatVND(amount) {
    const n = Math.round(Number(amount) || 0);
    return n.toLocaleString('vi-VN') + 'đ';
  }

  function formatShortVND(amount) {
    const abs = Math.abs(Number(amount) || 0);
    const sign = amount < 0 ? '-' : '';
    if (abs >= 1_000_000) {
      const val = (abs / 1_000_000).toFixed(abs % 1_000_000 === 0 ? 0 : 1).replace('.', ',');
      return `${sign}${val}tr`;
    }
    if (abs >= 1_000) {
      const val = Math.round(abs / 1_000);
      return `${sign}${val}k`;
    }
    return `${sign}${abs}đ`;
  }

  function toISODate(date = new Date()) {
    const d = date instanceof Date ? date : new Date(date);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function parseISODate(iso) {
    const [y, m, d] = String(iso).split('-').map(Number);
    return new Date(y, (m || 1) - 1, d || 1);
  }

  function diffDaysFromToday(isoDate) {
    const today = parseISODate(toISODate(new Date()));
    const target = parseISODate(isoDate);
    return Math.round((target - today) / 86400000);
  }

  function formatDateVN(isoDate) {
    const diff = diffDaysFromToday(isoDate);
    const d = parseISODate(isoDate);
    const dayNames = ['CN', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    if (diff === 0) return `Hôm nay, ${dd}/${mm}`;
    if (diff === -1) return `Hôm qua, ${dd}/${mm}`;
    if (diff === 1) return `Ngày mai, ${dd}/${mm}`;
    return `${dayNames[d.getDay()]}, ${dd}/${mm}/${d.getFullYear()}`;
  }

  function formatShortDateVN(isoDate) {
    const d = parseISODate(isoDate);
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    return `${dd}/${mm}/${d.getFullYear()}`;
  }

  function formatTimeVN(timestamp) {
    const d = new Date(timestamp);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }

  /* Toast */
  let toastTimer = null;
  function showToast(message, type = 'default') {
    let el = document.getElementById('ios-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'ios-toast';
      el.className = 'ios-toast';
      document.body.appendChild(el);
    }
    el.textContent = message;
    el.className = 'ios-toast' + (type !== 'default' ? ' ' + type : '');
    requestAnimationFrame(() => el.classList.add('show'));
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
  }

  /* Theme Management */
  function applyTheme(mode) {
    if (mode === 'dark' || mode === 'light') {
      document.documentElement.setAttribute('data-theme', mode);
    } else {
      document.documentElement.removeAttribute('data-theme');
    }
  }

  function initTheme(themeKey) {
    const saved = localStorage.getItem(themeKey) || 'auto';
    applyTheme(saved);
    return saved;
  }

  function cycleTheme(themeKey) {
    const order = ['auto', 'light', 'dark'];
    const cur = localStorage.getItem(themeKey) || 'auto';
    const next = order[(order.indexOf(cur) + 1) % order.length];
    localStorage.setItem(themeKey, next);
    applyTheme(next);
    const labels = { auto: 'Tự động theo iPhone', light: 'Giao diện Sáng', dark: 'Giao diện Tối' };
    showToast(labels[next]);
    return next;
  }

  function themeLabel(mode) {
    return ({ auto: 'Tự động', light: 'Sáng', dark: 'Tối' })[mode] || 'Tự động';
  }

  /* Local-first Store with Backup & Restore */
  function createStore(storageKey, appId, defaultState) {
    function load() {
      try {
        const raw = localStorage.getItem(storageKey);
        if (!raw) return structuredClone(defaultState);
        const parsed = JSON.parse(raw);
        return { ...structuredClone(defaultState), ...parsed };
      } catch (e) {
        console.error('Load store error', e);
        return structuredClone(defaultState);
      }
    }

    function save(state) {
      try {
        localStorage.setItem(storageKey, JSON.stringify(state));
        return true;
      } catch (e) {
        showToast('Bộ nhớ đầy! Hãy sao lưu dữ liệu.', 'error');
        return false;
      }
    }

    async function exportBackup(state, filenamePrefix) {
      const payload = {
        app: appId,
        version: 2,
        exportedAt: new Date().toISOString(),
        data: state
      };
      const dateStr = toISODate(new Date());
      const filename = `${filenamePrefix}-backup-${dateStr}.json`;
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
      localStorage.setItem(storageKey + '_last_backup', new Date().toISOString());

      const isIOS = /iPhone|iPad|iPod/i.test(navigator.userAgent || '');
      const file = new File([blob], filename, { type: 'application/json' });
      if (isIOS && navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({ files: [file], title: 'Sao lưu ' + filenamePrefix });
          showToast('Đã mở chia sẻ lưu vào iCloud / Tệp!', 'success');
          return;
        } catch (e) {
          if (e && e.name === 'AbortError') return;
        }
      }
      downloadBlob(blob, filename);
      showToast('Đã xuất file sao lưu JSON!', 'success');
    }

    function importBackup(file, onSuccess) {
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result));
          if (!parsed || parsed.app !== appId || !parsed.data) {
            showToast('File không đúng định dạng của app này!', 'error');
            return;
          }
          const merged = { ...structuredClone(defaultState), ...parsed.data };
          save(merged);
          onSuccess(merged);
          showToast('Khôi phục dữ liệu thành công!', 'success');
        } catch (err) {
          showToast('Không đọc được file sao lưu!', 'error');
        }
      };
      reader.readAsText(file);
    }

    function lastBackupText() {
      const iso = localStorage.getItem(storageKey + '_last_backup');
      if (!iso) return 'Chưa sao lưu lần nào';
      const d = new Date(iso);
      return `Gần nhất: ${formatShortDateVN(toISODate(d))} lúc ${formatTimeVN(d)}`;
    }

    return { load, save, exportBackup, importBackup, lastBackupText };
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      a.remove();
      URL.revokeObjectURL(url);
    }, 1000);
  }

  /* Smart iOS Safari Install Banner */
  function initIOSInstallTip(containerEl, appName, storageKey) {
    if (!containerEl) return;
    const isNativeApp = Boolean(window.Capacitor) || location.protocol === 'capacitor:';
    const ua = navigator.userAgent || '';
    const isIOS = /iPhone|iPad|iPod/i.test(ua);
    const isStandalone = window.navigator.standalone === true || window.matchMedia('(display-mode: standalone)').matches;
    const dismissed = localStorage.getItem(storageKey + '_install_tip_dismissed') === '1';

    if (isNativeApp || !isIOS || isStandalone || dismissed) {
      containerEl.classList.add('hidden');
      return;
    }

    containerEl.classList.remove('hidden');
    containerEl.innerHTML = `
      <div style="font-size:20px;line-height:1;">📲</div>
      <div class="install-tip-body">
        <strong>Cài "${escapeHtml(appName)}" ra Màn hình chính</strong>
        Bấm nút <b>Chia sẻ</b> (ô vuông mũi tên lên) dưới Safari → chọn <b>Thêm vào Màn hình chính</b> trước khi nhập dữ liệu để dùng offline như app riêng.
      </div>
      <button class="install-tip-close" type="button" aria-label="Đóng">✕</button>
    `;
    containerEl.querySelector('.install-tip-close').addEventListener('click', () => {
      localStorage.setItem(storageKey + '_install_tip_dismissed', '1');
      containerEl.classList.add('hidden');
    });
  }

  /* Bottom Sheet Controller */
  function bindSheet(backdropId) {
    const backdrop = document.getElementById(backdropId);
    if (!backdrop) return { open: () => {}, close: () => {} };
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) backdrop.classList.remove('open');
    });
    return {
      open: () => backdrop.classList.add('open'),
      close: () => backdrop.classList.remove('open')
    };
  }

  /* Service Worker Registration */
  function registerSW(path = './sw.js') {
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register(path, { scope: './' }).catch(() => {});
      });
    }
  }

  return {
    uid,
    escapeHtml,
    stripVietnamese,
    formatVND,
    formatShortVND,
    toISODate,
    parseISODate,
    diffDaysFromToday,
    formatDateVN,
    formatShortDateVN,
    formatTimeVN,
    showToast,
    initTheme,
    cycleTheme,
    themeLabel,
    createStore,
    downloadBlob,
    initIOSInstallTip,
    bindSheet,
    registerSW
  };
})();
