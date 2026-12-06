/**
 * Main application shell: sidebar navigation, topbar, global search (Ctrl+K),
 * profile role switcher, and reactive state re-rendering.
 */
window.BackOffice = window.BackOffice || {};

(function (BO) {
  const { store, ui, pages, icon, utils } = BO;
  const { escapeHtml, formatCurrency } = utils;

  const NAV_ITEMS = [
    { id: 'overview', label: 'ภาพรวมระบบ', icon: 'dashboard' },
    { id: 'orders', label: 'คำสั่งซื้อ', icon: 'orders' },
    { id: 'products', label: 'สินค้าและสต็อก', icon: 'products' },
    { id: 'meetings', label: 'จองห้องประชุม', icon: 'calendar' },
    { id: 'users', label: 'ผู้ใช้งานและสิทธิ์', icon: 'users' },
    { id: 'logs', label: 'ประวัติการใช้งาน', icon: 'logs' },
    { id: 'settings', label: 'ตั้งค่าระบบ', icon: 'settings' },
  ];

  let currentPage = 'overview';
  let mobileMenuOpen = false;

  function openCommandSearch() {
    const state = store.getState();
    ui.openModal({
      title: 'ค้นหาด่วน (Quick Search)',
      subtitle: 'ค้นหาคำสั่งซื้อ ห้องประชุม การจอง สินค้า หรือผู้ใช้งานได้จากทุกหน้า',
      maxWidth: 'max-w-lg',
      bodyHtml: `
        <div class="space-y-4">
          <div class="relative">
            <span class="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400">${icon('search', 'w-4 h-4')}</span>
            <input id="global-cmd-input" autofocus placeholder="พิมพ์รหัส ORD-..., MTG-..., ชื่อห้อง, SKU หรือชื่อผู้ใช้..." class="w-full pl-10 pr-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 transition-all" />
          </div>
          <div id="global-cmd-results" class="divide-y divide-slate-100 max-h-72 overflow-y-auto"></div>
        </div>
      `,
      onMount(root) {
        const input = root.querySelector('#global-cmd-input');
        const resultsEl = root.querySelector('#global-cmd-results');

        function renderResults(query) {
          const q = query.trim().toLowerCase();
          const items = [];

          state.orders.forEach((o) => {
            if (!q || o.id.toLowerCase().includes(q) || o.customerName.toLowerCase().includes(q)) {
              items.push({
                type: 'Order',
                title: `${o.id} — ${o.customerName}`,
                sub: formatCurrency(store.calcOrderTotals(o.items).total),
                onClick: () => {
                  ui.closeModal();
                  BO.app.navigate('orders');
                  pages.openOrderDrawer(o.id);
                },
              });
            }
          });

          state.products.forEach((p) => {
            if (!q || p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q)) {
              items.push({
                type: 'Product',
                title: `${p.sku} — ${p.name}`,
                sub: `คงเหลือ ${p.stock} ชิ้น`,
                onClick: () => {
                  ui.closeModal();
                  BO.app.navigate('products');
                },
              });
            }
          });

          (state.meetingBookings || []).forEach((b) => {
            if (!q || b.id.toLowerCase().includes(q) || b.title.toLowerCase().includes(q) || b.requesterName.toLowerCase().includes(q)) {
              const rm = store.getRoomById(b.roomId);
              items.push({
                type: 'Booking',
                title: `${b.id} — ${b.title}`,
                sub: `${rm?.name || b.roomId} • ${utils.formatDateRangeThai(b.startDate, b.endDate)}`,
                onClick: () => {
                  ui.closeModal();
                  BO.app.navigate('meetings');
                  if (BO.sso.isVerified()) {
                    pages.openBookingDrawer(b.id);
                  }
                },
              });
            }
          });

          (state.meetingRooms || []).forEach((r) => {
            if (!q || r.name.toLowerCase().includes(q) || r.code.toLowerCase().includes(q) || r.location.toLowerCase().includes(q)) {
              items.push({
                type: 'Room',
                title: `${r.code} — ${r.name}`,
                sub: `${r.location} • ${r.capacity} ที่นั่ง`,
                onClick: () => {
                  ui.closeModal();
                  BO.app.navigate('meetings');
                },
              });
            }
          });

          state.users.forEach((u) => {
            if (!q || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)) {
              items.push({
                type: 'User',
                title: u.name,
                sub: `${u.role} • ${u.email}`,
                onClick: () => {
                  ui.closeModal();
                  BO.app.navigate('users');
                },
              });
            }
          });

          if (items.length === 0) {
            resultsEl.innerHTML = '<p class="py-8 text-center text-xs text-slate-400">ไม่พบข้อมูลที่ตรงกับคำค้นหา</p>';
            return;
          }

          resultsEl.innerHTML = items
            .slice(0, 8)
            .map(
              (item, idx) => `
            <button type="button" data-cmd-idx="${idx}" class="w-full py-2.5 px-2 flex items-center justify-between gap-3 hover:bg-slate-50 rounded-lg text-left transition-colors">
              <div class="min-w-0">
                <p class="text-xs font-medium text-slate-900 truncate">${escapeHtml(item.title)}</p>
                <p class="text-[11px] text-slate-400">${escapeHtml(item.sub)}</p>
              </div>
              <span class="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-medium shrink-0">${item.type}</span>
            </button>
          `
            )
            .join('');

          resultsEl.querySelectorAll('[data-cmd-idx]').forEach((btn) => {
            btn.addEventListener('click', () => items[Number(btn.dataset.cmdIdx)].onClick());
          });
        }

        renderResults('');
        input.addEventListener('input', (e) => renderResults(e.target.value));
        setTimeout(() => input.focus(), 40);
      },
    });
  }

  function renderApp() {
    const root = document.getElementById('app');
    if (!root) return;
    const state = store.getState();

    if (!state.session.authenticated) {
      pages.login(root);
      return;
    }

    const currentUser = store.getCurrentUser();
    const pendingCount = state.orders.filter((o) => o.status === 'pending').length;
    const pendingMeetingsCount = (state.meetingBookings || []).filter((b) => b.status === 'pending').length;
    const ssoVerified = BO.sso.isVerified();

    const navHtml = NAV_ITEMS.map((item) => {
      const active = currentPage === item.id;
      const badgeCount =
        item.id === 'orders'
          ? pendingCount
          : item.id === 'meetings'
          ? pendingMeetingsCount
          : 0;
      const badge =
        badgeCount > 0
          ? `<span class="ml-auto px-1.5 py-0.5 rounded-md text-[10px] font-semibold tabular-nums ${
              active ? 'bg-white/15 text-white' : 'bg-amber-100 text-amber-800'
            }">${badgeCount}</span>`
          : '';
      return `
        <button type="button" data-nav="${item.id}" class="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-medium transition-all ${
        active
          ? 'bg-slate-900 text-white shadow-soft'
          : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
      }">
          ${icon(item.icon, 'w-4 h-4 shrink-0')}
          <span>${escapeHtml(item.label)}</span>
          ${badge}
        </button>
      `;
    }).join('');

    root.innerHTML = `
      <div class="min-h-screen flex bg-surface">
        <!-- Mobile Sidebar Backdrop -->
        ${
          mobileMenuOpen
            ? '<div id="mobile-backdrop" class="fixed inset-0 z-30 bg-slate-900/30 backdrop-blur-[1px] lg:hidden"></div>'
            : ''
        }

        <!-- Sidebar -->
        <aside class="fixed lg:sticky top-0 left-0 z-40 h-screen w-64 bg-white border-r border-slate-200/80 flex flex-col justify-between transition-transform duration-200 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }">
          <div class="p-4 space-y-6 overflow-y-auto">
            <div class="flex items-center justify-between px-2 pt-1">
              <div class="flex items-center gap-2.5">
                <div class="w-8 h-8 rounded-xl bg-slate-900 text-white flex items-center justify-center text-xs font-bold tracking-tight">BO</div>
                <div>
                  <p class="text-sm font-semibold text-slate-900 leading-tight">${escapeHtml(state.settings.orgName)}</p>
                  <p class="text-[11px] text-slate-400">BackOffice Console</p>
                </div>
              </div>
              <button type="button" id="close-mobile-nav" class="lg:hidden p-1.5 rounded-lg text-slate-400 hover:bg-slate-100">
                ${icon('close', 'w-4 h-4')}
              </button>
            </div>

            <nav class="space-y-1" aria-label="เมนูหลัก">
              ${navHtml}
            </nav>
          </div>

          <div class="p-4 border-t border-slate-100 space-y-3">
            <div class="p-3 rounded-xl bg-slate-50 border border-slate-200/70">
              <div class="flex items-center justify-between">
                <span class="text-[11px] font-medium text-slate-500">ผู้ใช้งานปัจจุบัน</span>
                ${ui.badge(currentUser.role)}
              </div>
              <p class="mt-1.5 text-xs font-semibold text-slate-900 truncate">${escapeHtml(currentUser.name)}</p>
              <p class="text-[11px] text-slate-400 truncate">${escapeHtml(currentUser.email)}</p>
            </div>
            <button type="button" id="signout-btn" class="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-slate-600 hover:text-rose-600 hover:bg-rose-50 transition-colors">
              ${icon('logout', 'w-3.5 h-3.5')} ออกจากระบบ / สลับสิทธิ์
            </button>
          </div>
        </aside>

        <!-- Main Column -->
        <div class="flex-1 min-w-0 flex flex-col">
          <!-- Topbar -->
          <header class="sticky top-0 z-20 h-16 bg-white/85 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-8 flex items-center justify-between gap-4">
            <div class="flex items-center gap-3">
              <button type="button" id="open-mobile-nav" class="lg:hidden p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50" aria-label="เปิดเมนู">
                ${icon('menu', 'w-4 h-4')}
              </button>
              <button type="button" id="topbar-cmd-search" class="flex items-center gap-2.5 px-3.5 py-1.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200/80 text-xs text-slate-500 transition-colors w-48 sm:w-72">
                ${icon('search', 'w-3.5 h-3.5 text-slate-400')}
                <span class="truncate">ค้นหาด่วน...</span>
                <kbd class="ml-auto hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-mono bg-white border border-slate-200 rounded text-slate-400">Ctrl K</kbd>
              </button>
            </div>

            <div class="flex items-center gap-3">
              <button type="button" id="topbar-sso-status" class="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs transition-colors ${
                ssoVerified
                  ? 'bg-indigo-50/70 border-indigo-200/80 text-indigo-700 hover:bg-indigo-100/70'
                  : 'bg-amber-50/70 border-amber-200/80 text-amber-700 hover:bg-amber-100/70'
              }">
                <span class="w-2 h-2 rounded-full ${ssoVerified ? 'bg-indigo-500' : 'bg-amber-500'}"></span>
                <span>${ssoVerified ? 'SSO Verified' : 'SSO Pending'}</span>
              </button>
              <div class="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200/70 text-xs">
                <span class="w-2 h-2 rounded-full bg-emerald-500"></span>
                <span class="text-slate-600">Local Mode</span>
              </div>
              <button type="button" data-nav="users" class="flex items-center gap-2.5 pl-2 pr-3 py-1.5 rounded-xl hover:bg-slate-100 transition-colors">
                <div class="w-7 h-7 rounded-full bg-slate-900 text-white text-[10px] font-semibold flex items-center justify-center">
                  ${escapeHtml(currentUser.name.slice(0, 2))}
                </div>
                <span class="hidden md:inline text-xs font-medium text-slate-700">${escapeHtml(currentUser.name)}</span>
              </button>
            </div>
          </header>

          <!-- Page Content -->
          <main id="page-content" class="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto"></main>
        </div>
      </div>
    `;

    // Bind navigation
    root.querySelectorAll('[data-nav]').forEach((btn) => {
      btn.addEventListener('click', () => {
        mobileMenuOpen = false;
        BO.app.navigate(btn.dataset.nav);
      });
    });

    root.querySelector('#open-mobile-nav')?.addEventListener('click', () => {
      mobileMenuOpen = true;
      renderApp();
    });
    root.querySelector('#close-mobile-nav')?.addEventListener('click', () => {
      mobileMenuOpen = false;
      renderApp();
    });
    root.querySelector('#mobile-backdrop')?.addEventListener('click', () => {
      mobileMenuOpen = false;
      renderApp();
    });
    root.querySelector('#topbar-cmd-search')?.addEventListener('click', openCommandSearch);
    root.querySelector('#topbar-sso-status')?.addEventListener('click', () => {
      if (BO.sso.isVerified()) {
        pages.openSsoInspectorModal();
      } else {
        BO.app.navigate('meetings');
      }
    });
    root.querySelector('#signout-btn')?.addEventListener('click', () => store.signOut());

    const content = root.querySelector('#page-content');
    const renderer = pages[currentPage] || pages.overview;
    renderer(content);
  }

  BO.app = {
    navigate(pageId) {
      if (!pages[pageId]) return;
      currentPage = pageId;
      renderApp();
    },

    init() {
      store.subscribe(() => renderApp());
      document.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
          e.preventDefault();
          if (store.getState().session.authenticated) openCommandSearch();
        }
        if (e.key === 'Escape') {
          ui.closeModal();
          ui.closeDrawer();
        }
      });
      renderApp();
    },
  };

  document.addEventListener('DOMContentLoaded', () => BO.app.init());
})(window.BackOffice);
