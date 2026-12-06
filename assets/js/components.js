/**
 * Shared Modern Minimal UI components: badges, KPI cards, SVG chart,
 * modals, slide-over drawer, confirmation dialog, and toasts.
 */
window.BackOffice = window.BackOffice || {};

(function (BO) {
  const { escapeHtml, formatCurrency, formatNumber } = BO.utils;

  const BADGE_MAP = {
    // Order statuses
    completed: { label: 'สำเร็จ', cls: 'bg-emerald-50 text-emerald-700 ring-emerald-200/70', dot: 'bg-emerald-500' },
    shipping: { label: 'กำลังจัดส่ง', cls: 'bg-indigo-50 text-indigo-700 ring-indigo-200/70', dot: 'bg-indigo-500' },
    pending: { label: 'รอดำเนินการ', cls: 'bg-amber-50 text-amber-700 ring-amber-200/70', dot: 'bg-amber-500' },
    cancelled: { label: 'ยกเลิก', cls: 'bg-rose-50 text-rose-700 ring-rose-200/70', dot: 'bg-rose-500' },
    // Stock statuses
    in: { label: 'พร้อมขาย', cls: 'bg-emerald-50 text-emerald-700 ring-emerald-200/70', dot: 'bg-emerald-500' },
    low: { label: 'ใกล้หมด', cls: 'bg-amber-50 text-amber-700 ring-amber-200/70', dot: 'bg-amber-500' },
    out: { label: 'หมดสต็อก', cls: 'bg-rose-50 text-rose-700 ring-rose-200/70', dot: 'bg-rose-500' },
    // User statuses & roles
    active: { label: 'ใช้งานอยู่', cls: 'bg-emerald-50 text-emerald-700 ring-emerald-200/70', dot: 'bg-emerald-500' },
    suspended: { label: 'ระงับชั่วคราว', cls: 'bg-slate-100 text-slate-600 ring-slate-200', dot: 'bg-slate-400' },
    Admin: { label: 'Admin', cls: 'bg-slate-900 text-white ring-slate-900', dot: 'bg-indigo-400' },
    Manager: { label: 'Manager', cls: 'bg-indigo-50 text-indigo-700 ring-indigo-200/70', dot: 'bg-indigo-500' },
    Staff: { label: 'Staff', cls: 'bg-slate-100 text-slate-700 ring-slate-200', dot: 'bg-slate-500' },
    // Log actions
    create: { label: 'Create', cls: 'bg-emerald-50 text-emerald-700 ring-emerald-200/70', dot: 'bg-emerald-500' },
    update: { label: 'Update', cls: 'bg-indigo-50 text-indigo-700 ring-indigo-200/70', dot: 'bg-indigo-500' },
    delete: { label: 'Delete', cls: 'bg-rose-50 text-rose-700 ring-rose-200/70', dot: 'bg-rose-500' },
    security: { label: 'Security', cls: 'bg-slate-100 text-slate-700 ring-slate-200', dot: 'bg-slate-600' },
    alert: { label: 'Alert', cls: 'bg-amber-50 text-amber-700 ring-amber-200/70', dot: 'bg-amber-500' },
    // Meeting rooms & bookings
    available: { label: 'พร้อมใช้งาน', cls: 'bg-emerald-50 text-emerald-700 ring-emerald-200/70', dot: 'bg-emerald-500' },
    maintenance: { label: 'ปิดปรับปรุง', cls: 'bg-amber-50 text-amber-700 ring-amber-200/70', dot: 'bg-amber-500' },
    unavailable: { label: 'งดให้บริการ', cls: 'bg-slate-100 text-slate-600 ring-slate-200', dot: 'bg-slate-400' },
    pendingApproval: { label: 'รออนุมัติ', cls: 'bg-amber-50 text-amber-700 ring-amber-200/70', dot: 'bg-amber-500' },
    approved: { label: 'อนุมัติแล้ว', cls: 'bg-emerald-50 text-emerald-700 ring-emerald-200/70', dot: 'bg-emerald-500' },
    rejected: { label: 'ไม่อนุมัติ', cls: 'bg-rose-50 text-rose-700 ring-rose-200/70', dot: 'bg-rose-500' },
    ssoVerified: { label: 'SSO Verified', cls: 'bg-indigo-50 text-indigo-700 ring-indigo-200/70', dot: 'bg-indigo-500' },
    ssoPending: { label: 'ยังไม่ยืนยัน SSO', cls: 'bg-amber-50 text-amber-700 ring-amber-200/70', dot: 'bg-amber-500' },
  };

  BO.ui = {
    badge(key, customLabel) {
      const cfg = BADGE_MAP[key] || {
        label: key,
        cls: 'bg-slate-100 text-slate-700 ring-slate-200',
        dot: 'bg-slate-400',
      };
      return `
        <span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium ring-1 ring-inset ${cfg.cls}">
          <span class="w-1.5 h-1.5 rounded-full ${cfg.dot}"></span>
          ${escapeHtml(customLabel || cfg.label)}
        </span>
      `;
    },

    bookingBadge(status) {
      return this.badge(status === 'pending' ? 'pendingApproval' : status);
    },

    kpiCard({ title, value, delta, deltaLabel, positive = true, iconName }) {
      const deltaClass = positive
        ? 'text-emerald-700 bg-emerald-50'
        : 'text-rose-700 bg-rose-50';
      return `
        <div class="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-soft hover:shadow-card transition-shadow">
          <div class="flex items-start justify-between gap-3">
            <div>
              <p class="text-xs font-medium text-slate-500 tracking-wide">${escapeHtml(title)}</p>
              <p class="mt-2 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">${escapeHtml(value)}</p>
            </div>
            <div class="w-9 h-9 rounded-xl bg-slate-50 border border-slate-200/70 flex items-center justify-center text-slate-600 shrink-0">
              ${BO.icon(iconName, 'w-4 h-4')}
            </div>
          </div>
          <div class="mt-3.5 flex items-center gap-2 text-xs">
            <span class="px-2 py-0.5 rounded-md font-medium tabular-nums ${deltaClass}">${escapeHtml(delta)}</span>
            <span class="text-slate-400">${escapeHtml(deltaLabel)}</span>
          </div>
        </div>
      `;
    },

    emptyState({ iconName = 'search', title, description, actionHtml = '' }) {
      return `
        <div class="py-14 px-6 text-center">
          <div class="w-11 h-11 mx-auto rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center">
            ${BO.icon(iconName, 'w-5 h-5')}
          </div>
          <h3 class="mt-3 text-sm font-semibold text-slate-900">${escapeHtml(title)}</h3>
          <p class="mt-1 text-xs text-slate-500 max-w-xs mx-auto">${escapeHtml(description)}</p>
          ${actionHtml ? `<div class="mt-4">${actionHtml}</div>` : ''}
        </div>
      `;
    },

    /**
     * Pure SVG smooth area/bar revenue chart with clean axis labels and hover dots.
     */
    revenueChart(points) {
      if (!points || points.length === 0) return '';
      const width = 640;
      const height = 220;
      const padX = 36;
      const padY = 24;
      const chartW = width - padX * 2;
      const chartH = height - padY * 2;
      const maxVal = Math.max(...points.map((p) => p.revenue), 1) * 1.12;

      const coords = points.map((p, idx) => {
        const x =
          points.length === 1
            ? padX + chartW / 2
            : padX + (idx / (points.length - 1)) * chartW;
        const y = padY + chartH - (p.revenue / maxVal) * chartH;
        return { ...p, x, y };
      });

      const linePath = coords
        .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
        .join(' ');
      const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${
        padY + chartH
      } L ${coords[0].x.toFixed(1)} ${padY + chartH} Z`;

      const gridLines = [0.25, 0.5, 0.75, 1].map((ratio) => {
        const y = padY + chartH - ratio * chartH;
        const val = Math.round((maxVal * ratio) / 1000);
        return `
          <line x1="${padX}" y1="${y.toFixed(1)}" x2="${width - padX}" y2="${y.toFixed(1)}" stroke="#E2E8F0" stroke-dasharray="3 3" stroke-width="1"/>
          <text x="${padX - 8}" y="${(y + 3).toFixed(1)}" text-anchor="end" fill="#94A3B8" font-size="10">${val}k</text>
        `;
      });

      const dotsAndLabels = coords
        .map(
          (c) => `
          <g class="group cursor-pointer">
            <line x1="${c.x.toFixed(1)}" y1="${padY}" x2="${c.x.toFixed(1)}" y2="${
            padY + chartH
          }" stroke="#4F46E5" stroke-opacity="0" class="group-hover:stroke-opacity-20 transition-all" stroke-width="1.5"/>
            <circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="4.5" fill="#FFFFFF" stroke="#4F46E5" stroke-width="2.2" class="transition-all"/>
            <title>${escapeHtml(c.label)}: ${escapeHtml(formatCurrency(c.revenue))} (${formatNumber(c.orders)} ออเดอร์)</title>
            <text x="${c.x.toFixed(1)}" y="${height - 4}" text-anchor="middle" fill="#64748B" font-size="10.5">${escapeHtml(
            c.label
          )}</text>
          </g>
        `
        )
        .join('');

      return `
        <svg viewBox="0 0 ${width} ${height}" class="w-full h-56 overflow-visible" role="img" aria-label="กราฟรายได้">
          <defs>
            <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#4F46E5" stop-opacity="0.16"/>
              <stop offset="100%" stop-color="#4F46E5" stop-opacity="0.0"/>
            </linearGradient>
          </defs>
          ${gridLines.join('')}
          <path d="${areaPath}" fill="url(#revGrad)" />
          <path d="${linePath}" fill="none" stroke="#4F46E5" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" />
          ${dotsAndLabels}
        </svg>
      `;
    },

    toast(message, type = 'success') {
      const root = document.getElementById('toast-root');
      if (!root) return;
      const styles = {
        success: 'bg-slate-900 text-white border-slate-800',
        error: 'bg-rose-600 text-white border-rose-500',
        info: 'bg-white text-slate-900 border-slate-200 shadow-float',
      };
      const iconName = type === 'error' ? 'alert' : 'check';
      const el = document.createElement('div');
      el.className = `pointer-events-auto animate-toast flex items-center gap-2.5 px-4 py-3 rounded-xl border text-xs font-medium shadow-float ${
        styles[type] || styles.success
      }`;
      el.innerHTML = `${BO.icon(iconName, 'w-4 h-4 shrink-0')}<span>${escapeHtml(message)}</span>`;
      root.appendChild(el);
      setTimeout(() => {
        el.style.opacity = '0';
        el.style.transform = 'translateY(6px)';
        el.style.transition = 'all 180ms ease';
        setTimeout(() => el.remove(), 200);
      }, 2800);
    },

    openModal({ title, subtitle = '', bodyHtml, maxWidth = 'max-w-lg', onMount }) {
      const root = document.getElementById('modal-root');
      if (!root) return;
      root.classList.remove('hidden');
      root.classList.add('flex');
      root.innerHTML = `
        <div class="bg-white w-full ${maxWidth} rounded-2xl border border-slate-200/80 shadow-float overflow-hidden animate-modal">
          <div class="flex items-start justify-between gap-4 px-6 py-4 border-b border-slate-100">
            <div>
              <h3 class="text-base font-semibold text-slate-900">${escapeHtml(title)}</h3>
              ${subtitle ? `<p class="mt-0.5 text-xs text-slate-500">${escapeHtml(subtitle)}</p>` : ''}
            </div>
            <button type="button" data-close-modal class="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors" aria-label="ปิดหน้าต่าง">
              ${BO.icon('close', 'w-4 h-4')}
            </button>
          </div>
          <div class="p-6 max-h-[78vh] overflow-y-auto">${bodyHtml}</div>
        </div>
      `;
      root.querySelectorAll('[data-close-modal]').forEach((btn) => {
        btn.addEventListener('click', () => BO.ui.closeModal());
      });
      root.onclick = (e) => {
        if (e.target === root) BO.ui.closeModal();
      };
      if (typeof onMount === 'function') onMount(root);
    },

    closeModal() {
      const root = document.getElementById('modal-root');
      if (!root) return;
      root.classList.add('hidden');
      root.classList.remove('flex');
      root.innerHTML = '';
    },

    confirm({ title, message, confirmLabel = 'ยืนยันการลบ', danger = true, onConfirm }) {
      const btnCls = danger
        ? 'bg-rose-600 hover:bg-rose-700 text-white'
        : 'bg-slate-900 hover:bg-slate-800 text-white';
      this.openModal({
        title,
        maxWidth: 'max-w-md',
        bodyHtml: `
          <p class="text-sm text-slate-600 leading-relaxed">${escapeHtml(message)}</p>
          <div class="mt-6 flex items-center justify-end gap-2.5">
            <button type="button" data-close-modal class="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors">ยกเลิก</button>
            <button type="button" id="confirm-action-btn" class="px-4 py-2 text-xs font-medium rounded-xl transition-colors ${btnCls}">${escapeHtml(confirmLabel)}</button>
          </div>
        `,
        onMount(root) {
          root.querySelector('#confirm-action-btn').addEventListener('click', () => {
            BO.ui.closeModal();
            if (typeof onConfirm === 'function') onConfirm();
          });
        },
      });
    },

    openDrawer({ title, subtitle = '', bodyHtml, onMount }) {
      const root = document.getElementById('drawer-root');
      if (!root) return;
      root.classList.remove('hidden');
      root.classList.add('flex');
      root.innerHTML = `
        <div class="bg-white w-full max-w-md h-full border-l border-slate-200 shadow-float flex flex-col animate-drawer">
          <div class="flex items-start justify-between gap-4 px-6 py-5 border-b border-slate-100">
            <div>
              <h3 class="text-base font-semibold text-slate-900">${escapeHtml(title)}</h3>
              ${subtitle ? `<p class="mt-0.5 text-xs text-slate-500">${escapeHtml(subtitle)}</p>` : ''}
            </div>
            <button type="button" data-close-drawer class="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors" aria-label="ปิดรายละเอียด">
              ${BO.icon('close', 'w-4 h-4')}
            </button>
          </div>
          <div class="flex-1 overflow-y-auto p-6">${bodyHtml}</div>
        </div>
      `;
      root.querySelectorAll('[data-close-drawer]').forEach((btn) => {
        btn.addEventListener('click', () => BO.ui.closeDrawer());
      });
      root.onclick = (e) => {
        if (e.target === root) BO.ui.closeDrawer();
      };
      if (typeof onMount === 'function') onMount(root);
    },

    closeDrawer() {
      const root = document.getElementById('drawer-root');
      if (!root) return;
      root.classList.add('hidden');
      root.classList.remove('flex');
      root.innerHTML = '';
    },
  };
})(window.BackOffice);
