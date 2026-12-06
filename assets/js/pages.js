/**
 * Page views & interactive handlers for BackOffice modules:
 * overview, orders, products, users, logs, settings, and login.
 */
window.BackOffice = window.BackOffice || {};

(function (BO) {
  const { store, ui, utils, icon } = BO;
  const { escapeHtml, formatCurrency, formatNumber, formatDateTime, getStockStatus, downloadFile } = utils;

  const viewState = {
    chartRange: '7d',
    orders: { search: '', status: 'all' },
    products: { search: '', category: 'all', stock: 'all', view: 'table' },
    users: { search: '', role: 'all' },
    logs: { search: '', action: 'all' },
    meetings: {
      tab: 'schedule',
      scheduleMode: 'day',
      selectedDate: utils.getTodayStr(),
      monthCursor: utils.getTodayStr().slice(0, 7),
      calendarRoomId: 'all',
      finderStartDate: utils.getTodayStr(),
      finderEndDate: utils.getTodayStr(),
      finderStartTime: '09:00',
      finderEndTime: '11:00',
      finderAttendees: 6,
      finderActive: false,
      bookingFilter: 'all',
      bookingSearch: '',
      roomSearch: '',
      roomView: 'grid',
      ssoGateTab: 'signin',
    },
  };

  function inputCls() {
    return 'w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 transition-all';
  }

  function btnPrimaryCls() {
    return 'inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-xl shadow-soft transition-colors disabled:opacity-40 disabled:cursor-not-allowed';
  }

  function btnSecondaryCls() {
    return 'inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl transition-colors';
  }

  function openOrderDrawer(orderId) {
    const state = store.getState();
    const order = state.orders.find((o) => o.id === orderId);
    if (!order) return;
    const perms = store.getPermissions();
    const totals = store.calcOrderTotals(order.items);

    ui.openDrawer({
      title: order.id,
      subtitle: `สร้างเมื่อ ${formatDateTime(order.createdAt)}`,
      bodyHtml: `
        <div class="space-y-6">
          <div class="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 border border-slate-200/70">
            <span class="text-xs font-medium text-slate-500">สถานะปัจจุบัน</span>
            ${ui.badge(order.status)}
          </div>

          <div>
            <h4 class="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2.5">ข้อมูลลูกค้า</h4>
            <div class="p-4 rounded-xl border border-slate-200/80 space-y-2 text-xs">
              <div class="flex justify-between"><span class="text-slate-500">ชื่อลูกค้า</span><span class="font-medium text-slate-900">${escapeHtml(order.customerName)}</span></div>
              <div class="flex justify-between"><span class="text-slate-500">อีเมล</span><span class="text-slate-700">${escapeHtml(order.customerEmail)}</span></div>
              <div class="flex justify-between"><span class="text-slate-500">ช่องทาง</span><span class="text-slate-700">${escapeHtml(order.channel)}</span></div>
              <div class="flex justify-between"><span class="text-slate-500">การชำระเงิน</span><span class="text-slate-700">${escapeHtml(order.paymentMethod)}</span></div>
            </div>
          </div>

          <div>
            <h4 class="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2.5">รายการสินค้า (${order.items.length})</h4>
            <div class="divide-y divide-slate-100 border border-slate-200/80 rounded-xl overflow-hidden">
              ${order.items
                .map(
                  (item) => `
                <div class="p-3.5 flex items-center justify-between gap-3 text-xs bg-white">
                  <div>
                    <p class="font-medium text-slate-900">${escapeHtml(item.name)}</p>
                    <p class="text-slate-400 tabular-nums">${formatNumber(item.qty)} x ${formatCurrency(item.price)}</p>
                  </div>
                  <span class="font-semibold text-slate-900 tabular-nums">${formatCurrency(item.qty * item.price)}</span>
                </div>
              `
                )
                .join('')}
            </div>
          </div>

          <div class="p-4 rounded-xl bg-slate-50 border border-slate-200/70 space-y-2 text-xs">
            <div class="flex justify-between text-slate-600"><span>ยอดรวมสินค้า</span><span class="tabular-nums">${formatCurrency(totals.subtotal)}</span></div>
            <div class="flex justify-between text-slate-600"><span>ภาษีมูลค่าเพิ่ม (${state.settings.vatRate}%)</span><span class="tabular-nums">${formatCurrency(totals.vat)}</span></div>
            <div class="pt-2 border-t border-slate-200 flex justify-between text-sm font-semibold text-slate-900"><span>ยอดสุทธิ</span><span class="tabular-nums">${formatCurrency(totals.total)}</span></div>
          </div>

          ${
            order.note
              ? `<div class="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200/70 text-xs text-amber-900"><span class="font-semibold">หมายเหตุ:</span> ${escapeHtml(order.note)}</div>`
              : ''
          }

          <div class="pt-2 border-t border-slate-100 space-y-3">
            <label class="block text-xs font-medium text-slate-700">อัปเดตสถานะคำสั่งซื้อ</label>
            <div class="flex items-center gap-2">
              <select id="drawer-order-status" class="${inputCls()}" ${!perms.canEdit ? 'disabled' : ''}>
                <option value="pending" ${order.status === 'pending' ? 'selected' : ''}>รอดำเนินการ (Pending)</option>
                <option value="shipping" ${order.status === 'shipping' ? 'selected' : ''}>กำลังจัดส่ง (Shipping)</option>
                <option value="completed" ${order.status === 'completed' ? 'selected' : ''}>สำเร็จ (Completed)</option>
                <option value="cancelled" ${order.status === 'cancelled' ? 'selected' : ''}>ยกเลิก (Cancelled)</option>
              </select>
              <button type="button" id="drawer-save-status" class="${btnPrimaryCls()} shrink-0" ${!perms.canEdit ? 'disabled' : ''}>บันทึก</button>
            </div>
            ${
              !perms.canEdit
                ? '<p class="text-[11px] text-slate-400">สิทธิ์ Staff ไม่สามารถเปลี่ยนสถานะคำสั่งซื้อได้</p>'
                : ''
            }
            ${
              perms.canDelete
                ? `<button type="button" id="drawer-delete-order" class="w-full py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 rounded-xl border border-rose-200/70 transition-colors">ลบคำสั่งซื้อนี้</button>`
                : ''
            }
          </div>
        </div>
      `,
      onMount(root) {
        const saveBtn = root.querySelector('#drawer-save-status');
        if (saveBtn) {
          saveBtn.addEventListener('click', () => {
            const nextStatus = root.querySelector('#drawer-order-status').value;
            store.updateOrderStatus(order.id, nextStatus);
            ui.toast(`อัปเดตสถานะ ${order.id} เรียบร้อย`);
            openOrderDrawer(order.id);
          });
        }
        const delBtn = root.querySelector('#drawer-delete-order');
        if (delBtn) {
          delBtn.addEventListener('click', () => {
            ui.confirm({
              title: 'ลบคำสั่งซื้อ',
              message: `ต้องการลบคำสั่งซื้อ ${order.id} ของ ${order.customerName} ใช่หรือไม่? การดำเนินการนี้ไม่สามารถย้อนกลับได้`,
              onConfirm() {
                store.deleteOrder(order.id);
                ui.closeDrawer();
                ui.toast(`ลบคำสั่งซื้อ ${order.id} แล้ว`);
              },
            });
          });
        }
      },
    });
  }

  function openCreateOrderModal() {
    const state = store.getState();
    const activeProducts = state.products.filter((p) => p.status === 'active');

    ui.openModal({
      title: 'สร้างคำสั่งซื้อใหม่',
      subtitle: 'กรอกข้อมูลลูกค้าและเลือกรายการสินค้า ระบบจะคำนวณ VAT ให้อัตโนมัติ',
      maxWidth: 'max-w-xl',
      bodyHtml: `
        <form id="create-order-form" class="space-y-4">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label class="block text-xs font-medium text-slate-700 mb-1">ชื่อลูกค้า *</label>
              <input name="customerName" required placeholder="เช่น สมชาย ใจดี" class="${inputCls()}" />
            </div>
            <div>
              <label class="block text-xs font-medium text-slate-700 mb-1">อีเมลลูกค้า *</label>
              <input name="customerEmail" type="email" required placeholder="customer@example.com" class="${inputCls()}" />
            </div>
            <div>
              <label class="block text-xs font-medium text-slate-700 mb-1">ช่องทางการขาย</label>
              <select name="channel" class="${inputCls()}">
                <option value="Web Store">Web Store</option>
                <option value="LINE OA">LINE OA</option>
                <option value="Marketplace">Marketplace</option>
              </select>
            </div>
            <div>
              <label class="block text-xs font-medium text-slate-700 mb-1">วิธีชำระเงิน</label>
              <select name="paymentMethod" class="${inputCls()}">
                <option value="PromptPay">PromptPay</option>
                <option value="Credit Card">Credit Card</option>
                <option value="Bank Transfer">Bank Transfer</option>
              </select>
            </div>
          </div>

          <div class="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-3">
            <div class="flex items-center justify-between">
              <span class="text-xs font-semibold text-slate-700">เลือกรายการสินค้า</span>
              <button type="button" id="add-order-line" class="text-xs font-medium text-indigo-600 hover:text-indigo-700">+ เพิ่มแถวสินค้า</button>
            </div>
            <div id="order-lines" class="space-y-2"></div>
            <div id="order-preview-total" class="pt-2 border-t border-slate-200 flex items-center justify-between text-xs font-semibold text-slate-900">
              <span>ยอดสุทธิ (รวม VAT ${state.settings.vatRate}%)</span>
              <span class="tabular-nums text-sm">฿0</span>
            </div>
          </div>

          <div>
            <label class="block text-xs font-medium text-slate-700 mb-1">หมายเหตุเพิ่มเติม</label>
            <input name="note" placeholder="ระบุข้อความถึงทีมจัดส่ง (ถ้ามี)" class="${inputCls()}" />
          </div>

          <div class="pt-2 flex justify-end gap-2.5">
            <button type="button" data-close-modal class="${btnSecondaryCls()}">ยกเลิก</button>
            <button type="submit" class="${btnPrimaryCls()}">บันทึกคำสั่งซื้อ</button>
          </div>
        </form>
      `,
      onMount(root) {
        const linesWrap = root.querySelector('#order-lines');
        const totalEl = root.querySelector('#order-preview-total span:last-child');

        function addLine() {
          const row = document.createElement('div');
          row.className = 'flex items-center gap-2';
          row.innerHTML = `
            <select class="line-product ${inputCls()} flex-1">
              ${activeProducts
                .map(
                  (p) =>
                    `<option value="${escapeHtml(p.id)}">${escapeHtml(p.name)} (${formatCurrency(p.price)})</option>`
                )
                .join('')}
            </select>
            <input type="number" min="1" value="1" class="line-qty ${inputCls()} w-20 text-center tabular-nums" />
            <button type="button" class="remove-line p-2 text-slate-400 hover:text-rose-600 rounded-lg">${icon('trash', 'w-4 h-4')}</button>
          `;
          linesWrap.appendChild(row);
          row.querySelector('.line-product').addEventListener('change', recalc);
          row.querySelector('.line-qty').addEventListener('input', recalc);
          row.querySelector('.remove-line').addEventListener('click', () => {
            if (linesWrap.children.length > 1) {
              row.remove();
              recalc();
            }
          });
          recalc();
        }

        function collectItems() {
          return Array.from(linesWrap.children).map((row) => {
            const prodId = row.querySelector('.line-product').value;
            const qty = Math.max(1, Number(row.querySelector('.line-qty').value || 1));
            const prod = activeProducts.find((p) => p.id === prodId) || activeProducts[0];
            return { productId: prod.id, name: prod.name, qty, price: prod.price };
          });
        }

        function recalc() {
          const items = collectItems();
          const totals = store.calcOrderTotals(items);
          totalEl.textContent = formatCurrency(totals.total);
        }

        addLine();
        root.querySelector('#add-order-line').addEventListener('click', addLine);
        root.querySelector('#create-order-form').addEventListener('submit', (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const created = store.createOrder({
            customerName: fd.get('customerName'),
            customerEmail: fd.get('customerEmail'),
            channel: fd.get('channel'),
            paymentMethod: fd.get('paymentMethod'),
            note: fd.get('note'),
            items: collectItems(),
          });
          ui.closeModal();
          ui.toast(`สร้างคำสั่งซื้อ ${created.id} สำเร็จ`);
        });
      },
    });
  }

  function openProductModal(product = null) {
    const isEdit = Boolean(product);
    ui.openModal({
      title: isEdit ? `แก้ไขสินค้า ${product.sku}` : 'เพิ่มสินค้าใหม่',
      subtitle: 'จัดการรายละเอียด SKU ราคา และจำนวนสต็อกคงเหลือ',
      bodyHtml: `
        <form id="product-form" class="space-y-4">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label class="block text-xs font-medium text-slate-700 mb-1">รหัส SKU *</label>
              <input name="sku" required value="${escapeHtml(product?.sku || '')}" placeholder="MIN-DSK-08" class="${inputCls()} uppercase" />
            </div>
            <div>
              <label class="block text-xs font-medium text-slate-700 mb-1">หมวดหมู่</label>
              <select name="category" class="${inputCls()}">
                ${['Lighting', 'Homeware', 'Workspace', 'Accessories', 'Electronics', 'Stationery']
                  .map(
                    (cat) =>
                      `<option value="${cat}" ${product?.category === cat ? 'selected' : ''}>${cat}</option>`
                  )
                  .join('')}
              </select>
            </div>
          </div>
          <div>
            <label class="block text-xs font-medium text-slate-700 mb-1">ชื่อสินค้า *</label>
            <input name="name" required value="${escapeHtml(product?.name || '')}" placeholder="ชื่อสินค้า" class="${inputCls()}" />
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label class="block text-xs font-medium text-slate-700 mb-1">ราคา (บาท) *</label>
              <input name="price" type="number" min="0" required value="${product?.price ?? 990}" class="${inputCls()} tabular-nums" />
            </div>
            <div>
              <label class="block text-xs font-medium text-slate-700 mb-1">สต็อกคงเหลือ *</label>
              <input name="stock" type="number" min="0" required value="${product?.stock ?? 20}" class="${inputCls()} tabular-nums" />
            </div>
            <div>
              <label class="block text-xs font-medium text-slate-700 mb-1">สถานะการขาย</label>
              <select name="status" class="${inputCls()}">
                <option value="active" ${product?.status !== 'suspended' ? 'selected' : ''}>เปิดขาย</option>
                <option value="suspended" ${product?.status === 'suspended' ? 'selected' : ''}>ซ่อนชั่วคราว</option>
              </select>
            </div>
          </div>
          <div class="pt-2 flex justify-end gap-2.5">
            <button type="button" data-close-modal class="${btnSecondaryCls()}">ยกเลิก</button>
            <button type="submit" class="${btnPrimaryCls()}">${isEdit ? 'บันทึกการแก้ไข' : 'เพิ่มสินค้า'}</button>
          </div>
        </form>
      `,
      onMount(root) {
        root.querySelector('#product-form').addEventListener('submit', (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          store.upsertProduct(
            {
              sku: fd.get('sku'),
              name: fd.get('name'),
              category: fd.get('category'),
              price: fd.get('price'),
              stock: fd.get('stock'),
              status: fd.get('status'),
            },
            product?.id || null
          );
          ui.closeModal();
          ui.toast(isEdit ? 'อัปเดตข้อมูลสินค้าแล้ว' : 'เพิ่มสินค้าใหม่เรียบร้อย');
        });
      },
    });
  }

  function openUserModal(user = null) {
    const isEdit = Boolean(user);
    ui.openModal({
      title: isEdit ? `แก้ไขข้อมูลผู้ใช้งาน` : 'เชิญผู้ใช้งานใหม่เข้าสู่ระบบ',
      subtitle: 'กำหนดบทบาท (Role) เพื่อควบคุมสิทธิ์การเข้าถึงเมนูและข้อมูล',
      bodyHtml: `
        <form id="user-form" class="space-y-4">
          <div>
            <label class="block text-xs font-medium text-slate-700 mb-1">ชื่อ-นามสกุล *</label>
            <input name="name" required value="${escapeHtml(user?.name || '')}" placeholder="เช่น วริศรา พงษ์พานิช" class="${inputCls()}" />
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label class="block text-xs font-medium text-slate-700 mb-1">อีเมล *</label>
              <input name="email" type="email" required value="${escapeHtml(user?.email || '')}" placeholder="name@atelier.co.th" class="${inputCls()}" />
            </div>
            <div>
              <label class="block text-xs font-medium text-slate-700 mb-1">แผนก / ฝ่าย</label>
              <input name="department" value="${escapeHtml(user?.department || '')}" placeholder="Operations" class="${inputCls()}" />
            </div>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label class="block text-xs font-medium text-slate-700 mb-1">บทบาท (Role)</label>
              <select name="role" class="${inputCls()}">
                <option value="Admin" ${user?.role === 'Admin' ? 'selected' : ''}>Admin (สิทธิ์เต็ม)</option>
                <option value="Manager" ${user?.role === 'Manager' ? 'selected' : ''}>Manager (จัดการออเดอร์/สินค้า)</option>
                <option value="Staff" ${user?.role === 'Staff' ? 'selected' : ''}>Staff (ดูข้อมูล/สร้างออเดอร์)</option>
              </select>
            </div>
            <div>
              <label class="block text-xs font-medium text-slate-700 mb-1">สถานะบัญชี</label>
              <select name="status" class="${inputCls()}">
                <option value="active" ${user?.status !== 'suspended' ? 'selected' : ''}>ใช้งานอยู่ (Active)</option>
                <option value="suspended" ${user?.status === 'suspended' ? 'selected' : ''}>ระงับชั่วคราว</option>
              </select>
            </div>
          </div>
          <div class="pt-2 flex justify-end gap-2.5">
            <button type="button" data-close-modal class="${btnSecondaryCls()}">ยกเลิก</button>
            <button type="submit" class="${btnPrimaryCls()}">${isEdit ? 'บันทึกข้อมูล' : 'ส่งคำเชิญ'}</button>
          </div>
        </form>
      `,
      onMount(root) {
        root.querySelector('#user-form').addEventListener('submit', (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          store.upsertUser(
            {
              name: fd.get('name'),
              email: fd.get('email'),
              department: fd.get('department'),
              role: fd.get('role'),
              status: fd.get('status'),
            },
            user?.id || null
          );
          ui.closeModal();
          ui.toast(isEdit ? 'อัปเดตข้อมูลผู้ใช้งานแล้ว' : 'เพิ่มผู้ใช้งานใหม่เรียบร้อย');
        });
      },
    });
  }

  // --- Meeting Room Booking Helpers, Modals & Drawers ---

  function getOptionMeta(optionId) {
    return (
      BO.constants.BOOKING_OPTIONS.find((o) => o.id === optionId) || {
        id: optionId,
        label: optionId,
        hint: '',
      }
    );
  }

  function renderBookingOptionsTags(options = [], maxVisible = 3) {
    if (!options || options.length === 0) {
      return '<span class="text-[11px] text-slate-400">ไม่มีอุปกรณ์เสริม</span>';
    }
    const shown = options.slice(0, maxVisible);
    const rest = options.length - shown.length;
    return `
      <div class="flex flex-wrap gap-1">
        ${shown
          .map(
            (id) =>
              `<span class="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[10px] font-medium">${escapeHtml(
                getOptionMeta(id).label.split(' / ')[0]
              )}</span>`
          )
          .join('')}
        ${
          rest > 0
            ? `<span class="inline-flex items-center px-1.5 py-0.5 rounded-md bg-indigo-50 text-indigo-700 text-[10px] font-medium">+${rest}</span>`
            : ''
        }
      </div>
    `;
  }

  function openReasonActionModal({
    title,
    subtitle = '',
    label = 'ระบุเหตุผล *',
    placeholder = 'กรอกเหตุผลอย่างชัดเจน...',
    presets = [],
    confirmLabel = 'ยืนยัน',
    danger = true,
    required = true,
    onConfirm,
  }) {
    const btnCls = danger
      ? 'bg-rose-600 hover:bg-rose-700 text-white'
      : 'bg-emerald-600 hover:bg-emerald-700 text-white';

    ui.openModal({
      title,
      subtitle,
      maxWidth: 'max-w-md',
      bodyHtml: `
        <form id="reason-action-form" class="space-y-4">
          ${
            presets.length
              ? `
            <div>
              <p class="text-[11px] font-medium text-slate-500 mb-2">เหตุผลแนะนำ (คลิกเพื่อเลือก):</p>
              <div class="flex flex-wrap gap-1.5">
                ${presets
                  .map(
                    (p) =>
                      `<button type="button" data-reason-preset="${escapeHtml(
                        p
                      )}" class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] text-slate-700 transition-colors">${escapeHtml(
                        p
                      )}</button>`
                  )
                  .join('')}
              </div>
            </div>
          `
              : ''
          }
          <div>
            <label class="block text-xs font-medium text-slate-700 mb-1">${escapeHtml(label)}</label>
            <textarea id="reason-action-input" rows="3" ${required ? 'required' : ''} placeholder="${escapeHtml(
        placeholder
      )}" class="${inputCls()}"></textarea>
          </div>
          <div class="pt-2 flex justify-end gap-2.5">
            <button type="button" data-close-modal class="${btnSecondaryCls()}">ปิด</button>
            <button type="submit" class="px-4 py-2 text-xs font-medium rounded-xl transition-colors ${btnCls}">${escapeHtml(
        confirmLabel
      )}</button>
          </div>
        </form>
      `,
      onMount(root) {
        const inputEl = root.querySelector('#reason-action-input');
        root.querySelectorAll('[data-reason-preset]').forEach((btn) => {
          btn.addEventListener('click', () => {
            inputEl.value = btn.dataset.reasonPreset;
            inputEl.focus();
          });
        });
        root.querySelector('#reason-action-form').addEventListener('submit', (e) => {
          e.preventDefault();
          const val = inputEl.value.trim();
          if (required && !val) {
            ui.toast('กรุณาระบุเหตุผลก่อนดำเนินการ', 'error');
            inputEl.focus();
            return;
          }
          try {
            if (typeof onConfirm === 'function') onConfirm(val);
            ui.closeModal();
          } catch (err) {
            ui.toast(err.message || 'ไม่สามารถดำเนินการได้', 'error');
          }
        });
        setTimeout(() => inputEl?.focus(), 40);
      },
    });
  }

  function openRoomModal(room = null) {
    const isEdit = Boolean(room);
    const approvers = store.getApprovers();
    ui.openModal({
      title: isEdit ? `แก้ไขห้องประชุม ${room.code}` : 'สร้างห้องประชุมใหม่',
      subtitle: 'กำหนดชื่อห้อง สถานที่/ชั้น ความจุ ผู้รับผิดชอบอนุมัติ และสถานะพร้อมใช้งาน',
      maxWidth: 'max-w-xl',
      bodyHtml: `
        <form id="room-form" class="space-y-4">
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label class="block text-xs font-medium text-slate-700 mb-1">รหัสห้อง *</label>
              <input name="code" required value="${escapeHtml(room?.code || '')}" placeholder="HQ-12B" class="${inputCls()} uppercase" />
            </div>
            <div class="sm:col-span-2">
              <label class="block text-xs font-medium text-slate-700 mb-1">ชื่อห้องประชุม *</label>
              <input name="name" required value="${escapeHtml(room?.name || '')}" placeholder="เช่น Innovation Studio" class="${inputCls()}" />
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div class="sm:col-span-2">
              <label class="block text-xs font-medium text-slate-700 mb-1">สถานที่ / อาคาร / ชั้น *</label>
              <input name="location" required value="${escapeHtml(room?.location || '')}" placeholder="เช่น อาคาร HQ • ชั้น 12 โซน South" class="${inputCls()}" />
            </div>
            <div>
              <label class="block text-xs font-medium text-slate-700 mb-1">ความจุ (ที่นั่ง) *</label>
              <input name="capacity" type="number" min="1" max="500" required value="${room?.capacity ?? 10}" class="${inputCls()} tabular-nums" />
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label class="block text-xs font-medium text-slate-700 mb-1">ผู้รับผิดชอบอนุมัติห้อง *</label>
              <select name="approverId" class="${inputCls()}">
                ${approvers
                  .map(
                    (u) =>
                      `<option value="${escapeHtml(u.id)}" ${room?.approverId === u.id ? 'selected' : ''}>${escapeHtml(
                        u.name
                      )} (${escapeHtml(u.role)})</option>`
                  )
                  .join('')}
              </select>
            </div>
            <div>
              <label class="block text-xs font-medium text-slate-700 mb-1">สถานะพร้อมใช้งาน</label>
              <select name="status" class="${inputCls()}">
                <option value="available" ${room?.status === 'available' || !room ? 'selected' : ''}>พร้อมใช้งาน (เปิดจอง)</option>
                <option value="maintenance" ${room?.status === 'maintenance' ? 'selected' : ''}>ปิดปรับปรุงชั่วคราว</option>
                <option value="unavailable" ${room?.status === 'unavailable' ? 'selected' : ''}>งดให้บริการ</option>
              </select>
            </div>
          </div>

          <div>
            <label class="block text-xs font-medium text-slate-700 mb-1">อุปกรณ์ประจำห้อง (คั่นด้วยเครื่องหมายจุลภาค)</label>
            <input name="equipment" value="${escapeHtml(
              (room?.equipment || []).join(', ')
            )}" placeholder="เช่น 4K Display, Video Conference, Whiteboard" class="${inputCls()}" />
          </div>

          <div>
            <label class="block text-xs font-medium text-slate-700 mb-1">รายละเอียดเพิ่มเติม</label>
            <textarea name="description" rows="2" placeholder="ระบุข้อมูลห้องหรือข้อควรปฏิบัติในการใช้งาน..." class="${inputCls()}">${escapeHtml(
        room?.description || ''
      )}</textarea>
          </div>

          <div class="pt-2 flex justify-end gap-2.5">
            <button type="button" data-close-modal class="${btnSecondaryCls()}">ยกเลิก</button>
            <button type="submit" class="${btnPrimaryCls()}">${isEdit ? 'บันทึกการแก้ไข' : 'สร้างห้องประชุม'}</button>
          </div>
        </form>
      `,
      onMount(root) {
        root.querySelector('#room-form').addEventListener('submit', (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          try {
            store.upsertRoom(
              {
                code: fd.get('code'),
                name: fd.get('name'),
                location: fd.get('location'),
                capacity: fd.get('capacity'),
                approverId: fd.get('approverId'),
                status: fd.get('status'),
                equipment: fd.get('equipment'),
                description: fd.get('description'),
              },
              room?.id || null
            );
            ui.closeModal();
            ui.toast(isEdit ? 'อัปเดตข้อมูลห้องประชุมแล้ว' : 'เพิ่มห้องประชุมใหม่เรียบร้อย');
          } catch (err) {
            ui.toast(err.message || 'ไม่สามารถบันทึกข้อมูลห้องได้', 'error');
          }
        });
      },
    });
  }

  function openBookingModal(prefill = {}) {
    if (!BO.sso.isVerified()) {
      ui.toast('กรุณายืนยันตัวตนผ่านระบบ SSO ก่อนจองห้องประชุม', 'error');
      return;
    }

    const rooms = store.getRooms();
    const defaultRoom =
      rooms.find((r) => r.id === prefill.roomId) ||
      rooms.find((r) => r.status === 'available') ||
      rooms[0];

    const today = utils.getTodayStr();
    const initStartDate = prefill.startDate || today;
    const initEndDate = prefill.endDate || initStartDate;
    const initMultiDay = initEndDate > initStartDate;
    const initStartTime = prefill.startTime || '09:00';
    const initEndTime = prefill.endTime || '11:00';
    const initAttendees = Math.min(Number(prefill.attendees || 4), defaultRoom?.capacity || 4);

    ui.openModal({
      title: 'จองห้องประชุมใหม่',
      subtitle: 'รองรับการจองวันเดียวหรือหลายวันต่อเนื่อง พร้อมตรวจการจองชนกันอัตโนมัติ',
      maxWidth: 'max-w-2xl',
      bodyHtml: `
        <form id="booking-create-form" class="space-y-4">
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div class="sm:col-span-2">
              <label class="block text-xs font-medium text-slate-700 mb-1">เลือกห้องประชุม *</label>
              <select id="bk-room" name="roomId" class="${inputCls()}">
                ${rooms
                  .map(
                    (r) => `
                  <option value="${escapeHtml(r.id)}" ${defaultRoom?.id === r.id ? 'selected' : ''}>
                    ${escapeHtml(r.name)} (${escapeHtml(r.location)} • ${r.capacity} ที่นั่ง)${
                      r.status !== 'available' ? ' [ไม่พร้อมใช้งาน]' : ''
                    }
                  </option>
                `
                  )
                  .join('')}
              </select>
            </div>
            <div>
              <label class="block text-xs font-medium text-slate-700 mb-1">จำนวนผู้เข้าร่วม (คน) *</label>
              <input id="bk-attendees" name="attendees" type="number" min="1" max="500" required value="${initAttendees}" class="${inputCls()} tabular-nums" />
            </div>
          </div>

          <div>
            <label class="block text-xs font-medium text-slate-700 mb-1">หัวข้อการประชุม / วัตถุประสงค์ *</label>
            <input name="title" required placeholder="เช่น ประชุมสรุปแผนงานไตรมาส 1 หรือ Workshop ทีมพัฒนา" class="${inputCls()}" />
          </div>

          <!-- Single / Multi-day Selection -->
          <div class="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3.5">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="inline-flex p-1 rounded-xl bg-white border border-slate-200">
                <button type="button" data-bk-mode="single" class="px-3 py-1 rounded-lg text-xs font-medium transition-colors ${
                  !initMultiDay ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
                }">จองวันเดียว</button>
                <button type="button" data-bk-mode="multi" class="px-3 py-1 rounded-lg text-xs font-medium transition-colors ${
                  initMultiDay ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
                }">จองหลายวันต่อเนื่อง</button>
              </div>
              <span id="bk-days-pill" class="px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 text-[11px] font-semibold tabular-nums">1 วัน</span>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label class="block text-[11px] font-medium text-slate-600 mb-1">วันที่เริ่มต้น *</label>
                <input id="bk-start-date" name="startDate" type="date" required value="${initStartDate}" class="${inputCls()} text-xs tabular-nums" />
              </div>
              <div>
                <label class="block text-[11px] font-medium text-slate-600 mb-1">ถึงวันที่ (วันสุดท้าย) *</label>
                <input id="bk-end-date" name="endDate" type="date" required value="${initEndDate}" class="${inputCls()} text-xs tabular-nums" />
              </div>
              <div>
                <label class="block text-[11px] font-medium text-slate-600 mb-1">เวลาเริ่มต้น *</label>
                <select id="bk-start-time" name="startTime" class="${inputCls()} text-xs tabular-nums">
                  ${BO.constants.MEETING_TIME_SLOTS.slice(0, -1)
                    .map(
                      (t) => `<option value="${t}" ${initStartTime === t ? 'selected' : ''}>${t} น.</option>`
                    )
                    .join('')}
                </select>
              </div>
              <div>
                <label class="block text-[11px] font-medium text-slate-600 mb-1">เวลาสิ้นสุด *</label>
                <select id="bk-end-time" name="endTime" class="${inputCls()} text-xs tabular-nums">
                  ${BO.constants.MEETING_TIME_SLOTS.slice(1)
                    .map(
                      (t) => `<option value="${t}" ${initEndTime === t ? 'selected' : ''}>${t} น.</option>`
                    )
                    .join('')}
                </select>
              </div>
            </div>

            <!-- Live Conflict Detection & Multi-Day Availability Status -->
            <div id="bk-availability-panel" class="rounded-xl p-3 border text-xs"></div>
          </div>

          <!-- Additional Options -->
          <div class="space-y-2.5">
            <label class="block text-xs font-medium text-slate-700">อุปกรณ์และ Option เสริม (เลือกได้หลายรายการ)</label>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
              ${BO.constants.BOOKING_OPTIONS.map(
                (opt) => `
                <label class="flex items-start gap-2.5 p-2.5 rounded-xl border border-slate-200/80 hover:border-slate-300 bg-white cursor-pointer transition-colors">
                  <input type="checkbox" name="options" value="${escapeHtml(opt.id)}" class="mt-0.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500" />
                  <div class="min-w-0">
                    <p class="text-xs font-medium text-slate-800">${escapeHtml(opt.label)}</p>
                    <p class="text-[11px] text-slate-400">${escapeHtml(opt.hint)}</p>
                  </div>
                </label>
              `
              ).join('')}
            </div>
          </div>

          <div>
            <label class="block text-xs font-medium text-slate-700 mb-1">ระบุความต้องการเพิ่มเติม (ถ้ามี)</label>
            <textarea name="additionalNotes" rows="2" placeholder="เช่น จัดโต๊ะแบบ U-Shape, เมนูอาหารว่าง, ไมโครโฟนไร้สาย 2 ตัว..." class="${inputCls()}"></textarea>
          </div>

          <div id="bk-approver-bar" class="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200/70 text-xs text-slate-600"></div>

          <div class="pt-2 flex justify-end gap-2.5">
            <button type="button" data-close-modal class="${btnSecondaryCls()}">ยกเลิก</button>
            <button type="submit" id="bk-submit-btn" class="${btnPrimaryCls()}">ส่งคำขอจองห้องประชุม</button>
          </div>
        </form>
      `,
      onMount(root) {
        let isMultiDay = initMultiDay;
        const roomEl = root.querySelector('#bk-room');
        const attEl = root.querySelector('#bk-attendees');
        const startDateEl = root.querySelector('#bk-start-date');
        const endDateEl = root.querySelector('#bk-end-date');
        const startTimeEl = root.querySelector('#bk-start-time');
        const endTimeEl = root.querySelector('#bk-end-time');
        const daysPill = root.querySelector('#bk-days-pill');
        const panelEl = root.querySelector('#bk-availability-panel');
        const approverBar = root.querySelector('#bk-approver-bar');
        const submitBtn = root.querySelector('#bk-submit-btn');
        const modeBtns = root.querySelectorAll('[data-bk-mode]');

        function syncModeButtons() {
          modeBtns.forEach((b) => {
            const active = (b.dataset.bkMode === 'multi') === isMultiDay;
            b.className = `px-3 py-1 rounded-lg text-xs font-medium transition-colors ${
              active ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
            }`;
          });
          endDateEl.readOnly = !isMultiDay;
          endDateEl.classList.toggle('bg-slate-100', !isMultiDay);
          endDateEl.classList.toggle('text-slate-500', !isMultiDay);
        }

        function refreshCheck() {
          if (!isMultiDay) {
            endDateEl.value = startDateEl.value;
          }
          const check = store.checkBookingAvailability({
            roomId: roomEl.value,
            startDate: startDateEl.value,
            endDate: endDateEl.value,
            startTime: startTimeEl.value,
            endTime: endTimeEl.value,
            attendees: attEl.value,
          });

          const daysCount = check.totalDays || 1;
          daysPill.textContent = daysCount > 1 ? `ต่อเนื่อง ${daysCount} วัน` : '1 วัน';

          if (check.room) {
            const approver =
              store.getState().users.find((u) => u.id === check.room.approverId) ||
              store.getState().users[0];
            approverBar.innerHTML = `
              <span>ผู้รับผิดชอบอนุมัติห้องนี้: <strong class="text-slate-900">${escapeHtml(approver.name)}</strong> (${escapeHtml(approver.department)})</span>
              <span class="text-[11px] text-slate-400">ความจุสูงสุด ${check.room.capacity} ที่นั่ง</span>
            `;
          }

          const dailyChips = check.dailyStatus.length
            ? `
              <div class="mt-2.5 flex flex-wrap gap-1.5">
                ${check.dailyStatus
                  .map(
                    (d) => `
                  <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium tabular-nums ${
                    d.available
                      ? 'bg-emerald-100/80 text-emerald-800'
                      : 'bg-rose-100 text-rose-800'
                  }">
                    ${d.available ? '✓' : '✗'} ${escapeHtml(utils.formatThaiDate(d.date, false))}
                  </span>
                `
                  )
                  .join('')}
              </div>
            `
            : '';

          if (check.ok) {
            panelEl.className = 'rounded-xl p-3 border border-emerald-200 bg-emerald-50/70 text-emerald-900 text-xs';
            panelEl.innerHTML = `
              <div class="flex items-center gap-2 font-semibold">
                ${icon('checkCircle', 'w-4 h-4 text-emerald-600 shrink-0')}
                <span>${escapeHtml(check.message)}</span>
              </div>
              ${dailyChips}
            `;
            submitBtn.disabled = false;
          } else {
            const conflictList = check.conflicts.length
              ? `
                <ul class="mt-2 space-y-1 text-[11px] text-rose-800">
                  ${check.conflicts
                    .map(
                      (c) => `
                    <li class="flex flex-wrap items-center gap-1.5">
                      <span class="font-mono font-semibold">${escapeHtml(c.id)}</span>
                      <span>• ${escapeHtml(c.title)}</span>
                      <span class="tabular-nums">(${escapeHtml(c.startTime)}-${escapeHtml(c.endTime)} น.)</span>
                      <span>วันที่ชน: ${c.overlappingDates.map((d) => utils.formatThaiDate(d, false)).join(', ')}</span>
                    </li>
                  `
                    )
                    .join('')}
                </ul>
              `
              : '';
            panelEl.className = 'rounded-xl p-3 border border-rose-200 bg-rose-50/80 text-rose-900 text-xs';
            panelEl.innerHTML = `
              <div class="flex items-center gap-2 font-semibold">
                ${icon('alert', 'w-4 h-4 text-rose-600 shrink-0')}
                <span>${escapeHtml(check.message)}</span>
              </div>
              ${dailyChips}
              ${conflictList}
            `;
            submitBtn.disabled = true;
          }
        }

        modeBtns.forEach((btn) => {
          btn.addEventListener('click', () => {
            isMultiDay = btn.dataset.bkMode === 'multi';
            if (isMultiDay && endDateEl.value <= startDateEl.value) {
              endDateEl.value = utils.addDays(startDateEl.value, 1);
            }
            syncModeButtons();
            refreshCheck();
          });
        });

        startDateEl.addEventListener('change', () => {
          if (!isMultiDay || endDateEl.value < startDateEl.value) {
            endDateEl.value = startDateEl.value;
          }
          refreshCheck();
        });
        endDateEl.addEventListener('change', () => {
          if (endDateEl.value > startDateEl.value && !isMultiDay) {
            isMultiDay = true;
            syncModeButtons();
          }
          refreshCheck();
        });
        [roomEl, attEl, startTimeEl, endTimeEl].forEach((el) => {
          el.addEventListener('change', refreshCheck);
          el.addEventListener('input', refreshCheck);
        });

        syncModeButtons();
        refreshCheck();

        root.querySelector('#booking-create-form').addEventListener('submit', (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          try {
            const created = store.createMeetingBooking({
              roomId: fd.get('roomId'),
              title: fd.get('title'),
              attendees: fd.get('attendees'),
              startDate: fd.get('startDate'),
              endDate: fd.get('endDate'),
              startTime: fd.get('startTime'),
              endTime: fd.get('endTime'),
              options: fd.getAll('options'),
              additionalNotes: fd.get('additionalNotes'),
            });
            ui.closeModal();
            ui.toast(`ส่งคำขอจอง ${created.id} เข้าสู่คิวรออนุมัติแล้ว`);
            openBookingDrawer(created.id);
          } catch (err) {
            ui.toast(err.message || 'ไม่สามารถส่งคำขอจองได้', 'error');
          }
        });
      },
    });
  }

  function openBookingDrawer(bookingId) {
    const booking = store.getBookingById(bookingId);
    if (!booking) return;
    const room = store.getRoomById(booking.roomId);
    const canApprove = store.canApproveBooking(booking);
    const canCancel = store.canCancelBooking(booking);
    const isPending = booking.status === 'pending';
    const isActiveBooking = booking.status === 'pending' || booking.status === 'approved';
    const currentUser = store.getCurrentUser();

    const step1Done = true;
    const step2Done = booking.status !== 'pending';
    const step3State =
      booking.status === 'approved'
        ? { label: 'อนุมัติแล้ว', cls: 'bg-emerald-600 text-white', sub: booking.approvedByName || booking.approverName }
        : booking.status === 'rejected'
        ? { label: 'ไม่อนุมัติ', cls: 'bg-rose-600 text-white', sub: booking.rejectedByName || booking.approverName }
        : booking.status === 'cancelled'
        ? { label: 'ยกเลิกแล้ว', cls: 'bg-slate-700 text-white', sub: booking.cancelledByName || 'ผู้ดำเนินการ' }
        : { label: 'รอผลการพิจารณา', cls: 'bg-slate-200 text-slate-500', sub: 'ยังไม่ตัดสิน' };

    ui.openDrawer({
      title: booking.id,
      subtitle: `ส่งคำขอเมื่อ ${formatDateTime(booking.createdAt)}`,
      bodyHtml: `
        <div class="space-y-5">
          <!-- Status Header -->
          <div class="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 border border-slate-200/70">
            <div>
              <span class="text-[11px] font-medium text-slate-500">สถานะคำขอจอง</span>
              <p class="text-xs font-semibold text-slate-900 mt-0.5">${escapeHtml(booking.title)}</p>
            </div>
            ${ui.bookingBadge(booking.status)}
          </div>

          <!-- 3-Step Workflow Tracker -->
          <div class="p-4 rounded-xl border border-slate-200/80 bg-white">
            <p class="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-3">ขั้นตอนการดำเนินการ</p>
            <div class="grid grid-cols-3 gap-2 text-center">
              <div class="flex flex-col items-center">
                <div class="w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-semibold ${
                  step1Done ? 'bg-slate-900 text-white' : 'bg-slate-200 text-slate-500'
                }">1</div>
                <p class="mt-1.5 text-[11px] font-medium text-slate-900">ส่งคำขอ</p>
                <p class="text-[10px] text-slate-400 truncate w-full">${escapeHtml(booking.requesterName.split(' ')[0])}</p>
              </div>
              <div class="flex flex-col items-center">
                <div class="w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-semibold ${
                  step2Done ? 'bg-slate-900 text-white' : 'bg-amber-500 text-white'
                }">2</div>
                <p class="mt-1.5 text-[11px] font-medium text-slate-900">รออนุมัติ</p>
                <p class="text-[10px] text-slate-400 truncate w-full">${escapeHtml(booking.approverName.split(' ')[0])}</p>
              </div>
              <div class="flex flex-col items-center">
                <div class="w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-semibold ${step3State.cls}">3</div>
                <p class="mt-1.5 text-[11px] font-medium text-slate-900">${escapeHtml(step3State.label)}</p>
                <p class="text-[10px] text-slate-400 truncate w-full">${escapeHtml(step3State.sub)}</p>
              </div>
            </div>
          </div>

          ${
            booking.status === 'approved' && booking.decisionReason
              ? `<div class="p-3.5 rounded-xl bg-emerald-50/80 border border-emerald-200 text-xs text-emerald-900"><span class="font-semibold">หมายเหตุผู้อนุมัติ:</span> ${escapeHtml(booking.decisionReason)}</div>`
              : ''
          }
          ${
            booking.status === 'rejected' && booking.decisionReason
              ? `<div class="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-900"><span class="font-semibold">เหตุผลที่ไม่อนุมัติ:</span> ${escapeHtml(booking.decisionReason)}</div>`
              : ''
          }
          ${
            booking.status === 'cancelled' && booking.cancelReason
              ? `<div class="p-3.5 rounded-xl bg-slate-100 border border-slate-200 text-xs text-slate-800"><span class="font-semibold">เหตุผลการยกเลิก (${escapeHtml(booking.cancelledByRole || 'ผู้ดำเนินการ')}):</span> ${escapeHtml(booking.cancelReason)}</div>`
              : ''
          }

          <!-- Booking Metadata -->
          <div>
            <h4 class="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">รายละเอียดห้องและช่วงเวลา</h4>
            <div class="p-4 rounded-xl border border-slate-200/80 space-y-2 text-xs bg-white">
              <div class="flex justify-between gap-3"><span class="text-slate-500">ห้องประชุม</span><span class="font-medium text-slate-900 text-right">${escapeHtml(room?.name || booking.roomId)}</span></div>
              <div class="flex justify-between gap-3"><span class="text-slate-500">สถานที่ / ชั้น</span><span class="text-slate-700 text-right">${escapeHtml(room?.location || '-')}</span></div>
              <div class="flex justify-between gap-3"><span class="text-slate-500">ช่วงวันที่จอง</span><span class="font-medium text-slate-900 tabular-nums text-right">${escapeHtml(utils.formatDateRangeThai(booking.startDate, booking.endDate))}</span></div>
              <div class="flex justify-between gap-3"><span class="text-slate-500">เวลา</span><span class="font-medium text-slate-900 tabular-nums">${escapeHtml(booking.startTime)} - ${escapeHtml(booking.endTime)} น.</span></div>
              <div class="flex justify-between gap-3"><span class="text-slate-500">ผู้เข้าร่วม</span><span class="text-slate-700 tabular-nums">${formatNumber(booking.attendees)} คน</span></div>
              <div class="pt-2 border-t border-slate-100 flex justify-between gap-3"><span class="text-slate-500">ผู้ขอจอง</span><span class="font-medium text-slate-900 text-right">${escapeHtml(booking.requesterName)} (${escapeHtml(booking.requesterDept)})</span></div>
              <div class="flex justify-between gap-3"><span class="text-slate-500">ผู้รับผิดชอบอนุมัติ</span><span class="text-slate-700 text-right">${escapeHtml(booking.approverName)}</span></div>
            </div>
          </div>

          <!-- Options & Custom Requirements -->
          <div>
            <h4 class="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">อุปกรณ์และ Option เสริม</h4>
            <div class="p-4 rounded-xl border border-slate-200/80 space-y-2.5 bg-white">
              ${
                booking.options?.length
                  ? `<div class="flex flex-wrap gap-1.5">${booking.options
                      .map(
                        (optId) =>
                          `<span class="inline-flex items-center px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 text-[11px] font-medium">${escapeHtml(
                            getOptionMeta(optId).label
                          )}</span>`
                      )
                      .join('')}</div>`
                  : '<p class="text-xs text-slate-400">ไม่ได้ขออุปกรณ์เสริมเพิ่มเติม</p>'
              }
              ${
                booking.additionalNotes
                  ? `<div class="pt-2 border-t border-slate-100 text-xs text-slate-700"><span class="font-medium text-slate-900">ความต้องการเพิ่มเติม:</span> ${escapeHtml(booking.additionalNotes)}</div>`
                  : ''
              }
            </div>
          </div>

          <!-- Workflow Action Buttons -->
          ${
            isActiveBooking
              ? `
            <div class="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2.5">
              <p class="text-xs font-semibold text-slate-800">จัดการคำขอจอง</p>
              ${
                isPending && canApprove
                  ? `
                <div class="grid grid-cols-2 gap-2">
                  <button type="button" id="drawer-approve-booking" class="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium transition-colors">
                    ${icon('check', 'w-3.5 h-3.5')} อนุมัติคำขอ
                  </button>
                  <button type="button" id="drawer-reject-booking" class="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-medium transition-colors">
                    ${icon('close', 'w-3.5 h-3.5')} ไม่อนุมัติ
                  </button>
                </div>
              `
                  : isPending
                  ? `<p class="text-[11px] text-slate-500">รอพิจารณาอนุมัติโดย <strong>${escapeHtml(booking.approverName)}</strong> หรือ Admin (คุณคือ ${escapeHtml(currentUser.name)} • ${escapeHtml(currentUser.role)})</p>`
                  : ''
              }
              ${
                canCancel
                  ? `
                <button type="button" id="drawer-cancel-booking" class="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200 hover:border-rose-300 hover:text-rose-600 text-slate-700 text-xs font-medium transition-colors">
                  ยกเลิกการจอง (ระบุเหตุผล)
                </button>
              `
                  : ''
              }
            </div>
          `
              : ''
          }

          <!-- Complete Audit & Status Timeline -->
          <div>
            <h4 class="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">ประวัติการดำเนินการ (Audit & Status Timeline)</h4>
            <div class="relative pl-5 space-y-4 before:content-[''] before:absolute before:left-[7px] before:top-1.5 before:bottom-1.5 before:w-px before:bg-slate-200">
              ${(booking.timeline || [])
                .map((ev) => {
                  const dotCls =
                    ev.status === 'approved'
                      ? 'bg-emerald-500 ring-emerald-100'
                      : ev.status === 'rejected'
                      ? 'bg-rose-500 ring-rose-100'
                      : ev.status === 'cancelled'
                      ? 'bg-slate-500 ring-slate-200'
                      : 'bg-amber-500 ring-amber-100';
                  return `
                  <div class="relative">
                    <span class="absolute -left-5 top-1 w-3.5 h-3.5 rounded-full ring-4 ${dotCls}"></span>
                    <div class="bg-white rounded-xl border border-slate-200/80 p-3">
                      <div class="flex items-start justify-between gap-2">
                        <p class="text-xs font-semibold text-slate-900">${escapeHtml(ev.label)}</p>
                        <span class="text-[10px] text-slate-400 tabular-nums shrink-0">${formatDateTime(ev.timestamp)}</span>
                      </div>
                      <p class="mt-0.5 text-[11px] text-slate-500">ผู้ดำเนินการ: ${escapeHtml(ev.actorName)} (${escapeHtml(ev.actorRole)})</p>
                      ${ev.note ? `<p class="mt-1.5 text-xs text-slate-700 bg-slate-50 rounded-lg px-2.5 py-1.5">${escapeHtml(ev.note)}</p>` : ''}
                    </div>
                  </div>
                `;
                })
                .join('')}
            </div>
          </div>
        </div>
      `,
      onMount(root) {
        root.querySelector('#drawer-approve-booking')?.addEventListener('click', () => {
          openReasonActionModal({
            title: `อนุมัติคำขอ ${booking.id}`,
            subtitle: `${room?.name || ''} • ${utils.formatDateRangeThai(booking.startDate, booking.endDate)} (${booking.startTime}-${booking.endTime})`,
            label: 'หมายเหตุการอนุมัติ (ไม่บังคับ)',
            placeholder: 'เช่น อนุมัติเรียบร้อย ประสานเตรียมห้องให้แล้ว',
            presets: ['อนุมัติตามคำขอ เตรียมอุปกรณ์พร้อมใช้งาน', 'อนุมัติเรียบร้อย ประสานทีมแม่บ้านและโสตฯ แล้ว'],
            confirmLabel: 'ยืนยันอนุมัติ',
            danger: false,
            required: false,
            onConfirm(note) {
              store.approveMeetingBooking(booking.id, note);
              ui.toast(`อนุมัติการจอง ${booking.id} แล้ว`);
              openBookingDrawer(booking.id);
            },
          });
        });

        root.querySelector('#drawer-reject-booking')?.addEventListener('click', () => {
          openReasonActionModal({
            title: `ไม่อนุมัติคำขอ ${booking.id}`,
            subtitle: 'กรุณาระบุเหตุผลเพื่อให้ผู้ขอจองรับทราบและเลือกช่วงเวลาอื่น',
            label: 'เหตุผลที่ไม่อนุมัติ *',
            placeholder: 'ระบุเหตุผล...',
            presets: [
              'ห้องมีภารกิจเร่งด่วนของผู้บริหารในช่วงเวลาดังกล่าว',
              'จำนวนผู้เข้าร่วมและอุปกรณ์ไม่สอดคล้องกับห้องที่เลือก',
              'ระบบภาพ/เสียงของห้องอยู่ระหว่างตรวจสอบ',
            ],
            confirmLabel: 'ยืนยันไม่อนุมัติ',
            danger: true,
            required: true,
            onConfirm(reason) {
              store.rejectMeetingBooking(booking.id, reason);
              ui.toast(`ปฏิเสธคำขอ ${booking.id} แล้ว`);
              openBookingDrawer(booking.id);
            },
          });
        });

        root.querySelector('#drawer-cancel-booking')?.addEventListener('click', () => {
          openReasonActionModal({
            title: `ยกเลิกการจอง ${booking.id}`,
            subtitle: 'การยกเลิกจะคืนคิวห้องประชุมให้ว่างและบันทึกผู้ดำเนินการลงในประวัติ',
            label: 'เหตุผลการยกเลิก *',
            placeholder: 'ระบุเหตุผลในการยกเลิก...',
            presets: [
              'เลื่อนกำหนดการประชุมเป็นวันอื่น',
              'เปลี่ยนสถานที่หรือรูปแบบเป็นประชุมออนไลน์',
              'ผู้ดูแลจำเป็นต้องใช้ห้องสำหรับภารกิจเร่งด่วน',
            ],
            confirmLabel: 'ยืนยันยกเลิกการจอง',
            danger: true,
            required: true,
            onConfirm(reason) {
              store.cancelMeetingBooking(booking.id, reason);
              ui.toast(`ยกเลิกการจอง ${booking.id} แล้ว`);
              openBookingDrawer(booking.id);
            },
          });
        });
      },
    });
  }

  function openSsoInspectorModal() {
    const sso = BO.sso.getSession();
    const cfg = BO.sso.getConfig();
    const preview = BO.sso.buildProtocolPreview(cfg.adapterMode);
    const verified = BO.sso.isVerified();

    ui.openModal({
      title: 'SSO Identity & Adapter Layer',
      subtitle: 'โครงสร้าง Mock SSO + Adapter Layer สำหรับสลับเชื่อมต่อ OAuth2 / OIDC / SAML 2.0 จริง',
      maxWidth: 'max-w-xl',
      bodyHtml: `
        <div class="space-y-4 text-xs">
          <div class="p-4 rounded-xl border border-slate-200/80 bg-slate-50 flex items-center justify-between gap-3">
            <div>
              <p class="font-semibold text-slate-900">${verified ? escapeHtml(sso.name) : 'ยังไม่ได้ยืนยันตัวตนผ่าน SSO'}</p>
              <p class="text-[11px] text-slate-500 mt-0.5">${
                verified
                  ? `${escapeHtml(sso.email)} • ${escapeHtml(sso.providerName)} (${escapeHtml(sso.protocol)})`
                  : 'กรุณายืนยันตัวตนหรือลงทะเบียนผ่าน SSO เพื่อรับสิทธิ์ใช้งานโมดูลห้องประชุม'
              }</p>
            </div>
            ${ui.badge(verified ? 'ssoVerified' : 'ssoPending')}
          </div>

          <div class="p-4 rounded-xl border border-slate-200/80 space-y-2">
            <div class="flex justify-between"><span class="text-slate-500">Adapter Mode</span><span class="font-mono font-semibold text-slate-900 uppercase">${escapeHtml(cfg.adapterMode)}</span></div>
            <div class="flex justify-between"><span class="text-slate-500">Protocol</span><span class="text-slate-800">${escapeHtml(preview.protocol)}</span></div>
            <div class="flex justify-between"><span class="text-slate-500">Client / Entity ID</span><span class="font-mono text-slate-700">${escapeHtml(cfg.adapterMode === 'saml' ? cfg.samlEntityId : cfg.clientId)}</span></div>
            <div class="flex justify-between"><span class="text-slate-500">Redirect / ACS URI</span><span class="font-mono text-slate-700 truncate max-w-[260px]">${escapeHtml(cfg.redirectUri)}</span></div>
            ${
              verified
                ? `<div class="flex justify-between"><span class="text-slate-500">Token หมดอายุ</span><span class="tabular-nums text-slate-700">${formatDateTime(sso.expiresAt)}</span></div>`
                : ''
            }
          </div>

          <div>
            <p class="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Protocol Endpoint / Auth Request Preview</p>
            <pre class="p-3 rounded-xl bg-slate-900 text-slate-100 text-[11px] overflow-x-auto font-mono whitespace-pre-wrap break-all">${escapeHtml(
              preview.payload || preview.endpoint
            )}</pre>
          </div>

          ${
            verified && sso.claims
              ? `
            <div>
              <p class="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Decoded SSO Claims (ID Token / Assertion)</p>
              <pre class="p-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-700 text-[11px] overflow-x-auto font-mono">${escapeHtml(
                JSON.stringify(sso.claims, null, 2)
              )}</pre>
            </div>
          `
              : ''
          }

          <div class="pt-2 flex flex-wrap items-center justify-between gap-2">
            <button type="button" id="sso-modal-settings" class="${btnSecondaryCls()}">ตั้งค่า SSO Adapter</button>
            <div class="flex items-center gap-2">
              ${
                verified
                  ? `<button type="button" id="sso-modal-logout" class="px-3.5 py-2 rounded-xl text-xs font-medium text-rose-600 bg-rose-50 hover:bg-rose-100 transition-colors">ออกจากเซสชัน SSO</button>`
                  : ''
              }
              <button type="button" data-close-modal class="${btnPrimaryCls()}">ปิดหน้าต่าง</button>
            </div>
          </div>
        </div>
      `,
      onMount(root) {
        root.querySelector('#sso-modal-settings')?.addEventListener('click', () => {
          ui.closeModal();
          BO.app.navigate('settings');
        });
        root.querySelector('#sso-modal-logout')?.addEventListener('click', () => {
          BO.sso.signOutSso();
          ui.closeModal();
          ui.toast('ออกจากเซสชัน SSO แล้ว');
        });
      },
    });
  }

  BO.pages = {
    openOrderDrawer,
    openBookingDrawer,
    openBookingModal,
    openSsoInspectorModal,

    overview(container) {
      const state = store.getState();
      const completedRevenue = state.orders
        .filter((o) => o.status !== 'cancelled')
        .reduce((sum, o) => sum + store.calcOrderTotals(o.items).total, 0);
      const activeUsersCount = state.users.filter((u) => u.status === 'active').length;
      const lowStockProducts = state.products.filter((p) => getStockStatus(p.stock) !== 'in');
      const series = state.revenueSeries[viewState.chartRange] || state.revenueSeries['7d'];
      const seriesTotal = series.reduce((s, x) => s + x.revenue, 0);

      const rooms = store.getRooms();
      const bookings = store.getBookings();
      const todayStr = utils.getTodayStr();
      const availableRoomsCount = rooms.filter((r) => r.status === 'available').length;
      const pendingBookings = bookings.filter((b) => b.status === 'pending');
      const todayBookings = bookings.filter(
        (b) => (b.status === 'pending' || b.status === 'approved') && todayStr >= b.startDate && todayStr <= b.endDate
      );
      const ssoVerified = BO.sso.isVerified();

      const statusCounts = {
        completed: state.orders.filter((o) => o.status === 'completed').length,
        shipping: state.orders.filter((o) => o.status === 'shipping').length,
        pending: state.orders.filter((o) => o.status === 'pending').length,
        cancelled: state.orders.filter((o) => o.status === 'cancelled').length,
      };

      container.innerHTML = `
        <div class="space-y-6">
          <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h1 class="text-xl font-semibold tracking-tight text-slate-900">ภาพรวมระบบ (Overview)</h1>
              <p class="text-xs text-slate-500 mt-0.5">สรุปยอดขาย สถานะคำสั่งซื้อ ห้องประชุม และความเคลื่อนไหวล่าสุดแบบเรียลไทม์</p>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <button type="button" data-go-page="meetings" class="${btnSecondaryCls()}">${icon('calendar', 'w-3.5 h-3.5')} จองห้องประชุม</button>
              <button type="button" data-go-page="orders" class="${btnSecondaryCls()}">ดูคำสั่งซื้อทั้งหมด</button>
              <button type="button" id="overview-new-order" class="${btnPrimaryCls()}">${icon('plus', 'w-3.5 h-3.5')} สร้างคำสั่งซื้อ</button>
            </div>
          </div>

          <!-- KPI Cards -->
          <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            ${ui.kpiCard({
              title: 'ยอดขายรวมสุทธิ (รวม VAT)',
              value: formatCurrency(completedRevenue),
              delta: '+14.2%',
              deltaLabel: 'เทียบสัปดาห์ก่อน',
              positive: true,
              iconName: 'dashboard',
            })}
            ${ui.kpiCard({
              title: 'คำสั่งซื้อทั้งหมด',
              value: `${formatNumber(state.orders.length)} รายการ`,
              delta: `${statusCounts.pending} รอดำเนินการ`,
              deltaLabel: 'อัปเดตล่าสุดวันนี้',
              positive: true,
              iconName: 'orders',
            })}
            ${ui.kpiCard({
              title: 'ผู้ใช้งานที่เปิดใช้งาน',
              value: `${formatNumber(activeUsersCount)} / ${state.users.length}`,
              delta: 'RBAC Active',
              deltaLabel: 'พร้อมสิทธิ์ 3 ระดับ',
              positive: true,
              iconName: 'users',
            })}
            ${ui.kpiCard({
              title: 'สินค้าต้องเติมสต็อก',
              value: `${formatNumber(lowStockProducts.length)} รายการ`,
              delta: lowStockProducts.length > 0 ? 'ต้องตรวจสอบ' : 'ปกติ',
              deltaLabel: `เกณฑ์ <= ${state.settings.lowStockThreshold} ชิ้น`,
              positive: lowStockProducts.length === 0,
              iconName: 'products',
            })}
          </div>

          <!-- Chart + Right Insights -->
          <div class="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div class="lg:col-span-2 bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-soft">
              <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                <div>
                  <h2 class="text-sm font-semibold text-slate-900">แนวโน้มรายได้</h2>
                  <p class="text-xs text-slate-500 mt-0.5">ยอดรวมช่วงที่เลือก: <span class="font-semibold text-slate-900 tabular-nums">${formatCurrency(seriesTotal)}</span></p>
                </div>
                <div class="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200/60 self-start">
                  ${[
                    { id: '7d', label: '7 วัน' },
                    { id: '30d', label: '30 วัน' },
                    { id: '6m', label: '6 เดือน' },
                  ]
                    .map(
                      (r) => `
                    <button type="button" data-chart-range="${r.id}" class="px-3 py-1 rounded-lg text-xs font-medium transition-all ${
                        viewState.chartRange === r.id
                          ? 'bg-white text-slate-900 shadow-soft'
                          : 'text-slate-500 hover:text-slate-800'
                      }">${r.label}</button>
                  `
                    )
                    .join('')}
                </div>
              </div>
              ${ui.revenueChart(series)}
            </div>

            <div class="bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-soft flex flex-col justify-between gap-5">
              <div>
                <h2 class="text-sm font-semibold text-slate-900">สัดส่วนสถานะออเดอร์</h2>
                <div class="mt-4 space-y-3">
                  ${[
                    { key: 'completed', label: 'สำเร็จ', count: statusCounts.completed, bar: 'bg-emerald-500' },
                    { key: 'shipping', label: 'กำลังจัดส่ง', count: statusCounts.shipping, bar: 'bg-indigo-500' },
                    { key: 'pending', label: 'รอดำเนินการ', count: statusCounts.pending, bar: 'bg-amber-500' },
                    { key: 'cancelled', label: 'ยกเลิก', count: statusCounts.cancelled, bar: 'bg-rose-400' },
                  ]
                    .map((row) => {
                      const pct = state.orders.length
                        ? Math.round((row.count / state.orders.length) * 100)
                        : 0;
                      return `
                        <div>
                          <div class="flex justify-between text-xs mb-1">
                            <span class="text-slate-600">${row.label}</span>
                            <span class="font-medium text-slate-900 tabular-nums">${row.count} (${pct}%)</span>
                          </div>
                          <div class="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                            <div class="h-full rounded-full ${row.bar}" style="width: ${pct}%"></div>
                          </div>
                        </div>
                      `;
                    })
                    .join('')}
                </div>
              </div>

              <div class="pt-4 border-t border-slate-100">
                <div class="flex items-center justify-between mb-2.5">
                  <h3 class="text-xs font-semibold text-slate-700">แจ้งเตือนสต็อกต่ำ</h3>
                  <button type="button" data-go-page="products" class="text-[11px] font-medium text-indigo-600 hover:underline">จัดการสต็อก</button>
                </div>
                ${
                  lowStockProducts.length === 0
                    ? '<p class="text-xs text-slate-400">สินค้าทุกรายการมีสต็อกเพียงพอ</p>'
                    : `<div class="space-y-2">${lowStockProducts
                        .slice(0, 3)
                        .map(
                          (p) => `
                      <div class="flex items-center justify-between text-xs">
                        <span class="text-slate-700 truncate pr-2">${escapeHtml(p.name)}</span>
                        ${ui.badge(getStockStatus(p.stock), `${p.stock} ชิ้น`)}
                      </div>
                    `
                        )
                        .join('')}</div>`
                }
              </div>
            </div>
          </div>

          <!-- Recent Orders + Audit Activity -->
          <div class="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div class="lg:col-span-2 bg-white rounded-2xl border border-slate-200/80 shadow-soft overflow-hidden">
              <div class="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                <h2 class="text-sm font-semibold text-slate-900">คำสั่งซื้อล่าสุด</h2>
                <button type="button" data-go-page="orders" class="text-xs font-medium text-indigo-600 hover:text-indigo-700 inline-flex items-center gap-1">ทั้งหมด ${icon('chevronRight', 'w-3.5 h-3.5')}</button>
              </div>
              <div class="overflow-x-auto">
                <table class="w-full text-left border-collapse">
                  <thead>
                    <tr class="border-b border-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-400 bg-slate-50/60">
                      <th class="py-3 px-5">รหัส</th>
                      <th class="py-3 px-4">ลูกค้า</th>
                      <th class="py-3 px-4">สถานะ</th>
                      <th class="py-3 px-5 text-right">ยอดสุทธิ</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-slate-100 text-xs">
                    ${state.orders
                      .slice(0, 5)
                      .map((o) => {
                        const totals = store.calcOrderTotals(o.items);
                        return `
                          <tr data-open-order="${escapeHtml(o.id)}" class="hover:bg-slate-50/80 cursor-pointer transition-colors">
                            <td class="py-3.5 px-5 font-medium text-slate-900 tabular-nums">${escapeHtml(o.id)}</td>
                            <td class="py-3.5 px-4">
                              <div class="font-medium text-slate-800">${escapeHtml(o.customerName)}</div>
                              <div class="text-[11px] text-slate-400">${escapeHtml(o.channel)}</div>
                            </td>
                            <td class="py-3.5 px-4">${ui.badge(o.status)}</td>
                            <td class="py-3.5 px-5 text-right font-semibold text-slate-900 tabular-nums">${formatCurrency(totals.total)}</td>
                          </tr>
                        `;
                      })
                      .join('')}
                  </tbody>
                </table>
              </div>
            </div>

            <div class="bg-white rounded-2xl border border-slate-200/80 shadow-soft overflow-hidden">
              <div class="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                <h2 class="text-sm font-semibold text-slate-900">กิจกรรมล่าสุด</h2>
                <button type="button" data-go-page="logs" class="text-xs font-medium text-indigo-600 hover:text-indigo-700">ดูทั้งหมด</button>
              </div>
              <div class="p-5 space-y-4">
                ${state.logs
                  .slice(0, 4)
                  .map(
                    (log) => `
                  <div class="flex items-start gap-3">
                    <div class="mt-0.5">${ui.badge(log.action)}</div>
                    <div class="min-w-0 flex-1">
                      <p class="text-xs text-slate-800 leading-snug">${escapeHtml(log.detail)}</p>
                      <p class="mt-1 text-[11px] text-slate-400">${escapeHtml(log.actor)} • ${formatDateTime(log.timestamp)}</p>
                    </div>
                  </div>
                `
                  )
                  .join('')}
              </div>
            </div>
          </div>

          <!-- Meeting Room Booking Quick Module Summary -->
          <div class="bg-white rounded-2xl border border-slate-200/80 shadow-soft overflow-hidden">
            <div class="px-5 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div class="flex items-center gap-3">
                <div class="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                  ${icon('calendar', 'w-4 h-4')}
                </div>
                <div>
                  <div class="flex items-center gap-2">
                    <h2 class="text-sm font-semibold text-slate-900">ระบบจองห้องประชุม (Meeting Room Booking)</h2>
                    ${ui.badge(ssoVerified ? 'ssoVerified' : 'ssoPending')}
                  </div>
                  <p class="text-xs text-slate-500 mt-0.5">
                    พร้อมใช้งาน ${availableRoomsCount}/${rooms.length} ห้อง • จองวันนี้ ${todayBookings.length} คิว • รออนุมัติ ${pendingBookings.length} รายการ
                  </p>
                </div>
              </div>
              <div class="flex items-center gap-2">
                <button type="button" data-go-page="meetings" class="${btnPrimaryCls()}">
                  ${ssoVerified ? 'เข้าสู่ระบบจองห้องประชุม' : 'ยืนยัน SSO & จองห้องประชุม'} ${icon('arrowUpRight', 'w-3.5 h-3.5')}
                </button>
              </div>
            </div>
            <div class="p-5 grid grid-cols-1 md:grid-cols-3 gap-3.5">
              ${bookings
                .slice(0, 3)
                .map((b) => {
                  const rm = store.getRoomById(b.roomId);
                  return `
                  <button type="button" data-open-booking-overview="${escapeHtml(b.id)}" class="p-3.5 rounded-xl border border-slate-200/80 hover:border-indigo-300 hover:bg-slate-50/70 text-left transition-all">
                    <div class="flex items-center justify-between gap-2">
                      <span class="text-[11px] font-mono text-slate-400">${escapeHtml(b.id)}</span>
                      ${ui.bookingBadge(b.status)}
                    </div>
                    <p class="mt-2 text-xs font-semibold text-slate-900 truncate">${escapeHtml(b.title)}</p>
                    <p class="mt-1 text-[11px] text-slate-500 truncate">${escapeHtml(rm?.name || b.roomId)} • ${escapeHtml(utils.formatDateRangeThai(b.startDate, b.endDate))}</p>
                    <p class="mt-0.5 text-[11px] text-slate-400 tabular-nums">${escapeHtml(b.startTime)}-${escapeHtml(b.endTime)} น. • ผู้จอง ${escapeHtml(b.requesterName.split(' ')[0])}</p>
                  </button>
                `;
                })
                .join('')}
            </div>
          </div>
        </div>
      `;

      container.querySelector('#overview-new-order')?.addEventListener('click', openCreateOrderModal);
      container.querySelectorAll('[data-chart-range]').forEach((btn) => {
        btn.addEventListener('click', () => {
          viewState.chartRange = btn.dataset.chartRange;
          BO.pages.overview(container);
        });
      });
      container.querySelectorAll('[data-open-order]').forEach((row) => {
        row.addEventListener('click', () => openOrderDrawer(row.dataset.openOrder));
      });
      container.querySelectorAll('[data-open-booking-overview]').forEach((btn) => {
        btn.addEventListener('click', () => {
          BO.app.navigate('meetings');
          if (BO.sso.isVerified()) {
            openBookingDrawer(btn.dataset.openBookingOverview);
          }
        });
      });
      container.querySelectorAll('[data-go-page]').forEach((btn) => {
        btn.addEventListener('click', () => BO.app.navigate(btn.dataset.goPage));
      });
    },

    orders(container) {
      const state = store.getState();
      const q = viewState.orders.search.trim().toLowerCase();
      const statusFilter = viewState.orders.status;

      const filtered = state.orders.filter((o) => {
        const matchStatus = statusFilter === 'all' || o.status === statusFilter;
        const matchQuery =
          !q ||
          o.id.toLowerCase().includes(q) ||
          o.customerName.toLowerCase().includes(q) ||
          o.customerEmail.toLowerCase().includes(q);
        return matchStatus && matchQuery;
      });

      container.innerHTML = `
        <div class="space-y-5">
          <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h1 class="text-xl font-semibold tracking-tight text-slate-900">จัดการคำสั่งซื้อ (Orders)</h1>
              <p class="text-xs text-slate-500 mt-0.5">ตรวจสอบรายการสั่งซื้อ อัปเดตสถานะจัดส่ง และส่งออกรายงาน CSV</p>
            </div>
            <div class="flex items-center gap-2">
              <button type="button" id="orders-export-csv" class="${btnSecondaryCls()}">${icon('download', 'w-3.5 h-3.5')} Export CSV</button>
              <button type="button" id="orders-create-btn" class="${btnPrimaryCls()}">${icon('plus', 'w-3.5 h-3.5')} สร้างคำสั่งซื้อ</button>
            </div>
          </div>

          <div class="bg-white rounded-2xl border border-slate-200/80 shadow-soft overflow-hidden">
            <div class="p-4 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div class="flex flex-wrap items-center gap-1.5">
                ${[
                  { id: 'all', label: 'ทั้งหมด' },
                  { id: 'pending', label: 'รอดำเนินการ' },
                  { id: 'shipping', label: 'กำลังจัดส่ง' },
                  { id: 'completed', label: 'สำเร็จ' },
                  { id: 'cancelled', label: 'ยกเลิก' },
                ]
                  .map(
                    (tab) => `
                  <button type="button" data-order-status="${tab.id}" class="px-3 py-1.5 rounded-xl text-xs font-medium transition-colors ${
                      statusFilter === tab.id
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:bg-slate-100'
                    }">${tab.label}</button>
                `
                  )
                  .join('')}
              </div>
              <div class="relative w-full lg:w-72">
                <span class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">${icon('search', 'w-4 h-4')}</span>
                <input id="orders-search" value="${escapeHtml(viewState.orders.search)}" placeholder="ค้นหารหัสออเดอร์ หรือชื่อลูกค้า..." class="${inputCls()} pl-9" />
              </div>
            </div>

            ${
              filtered.length === 0
                ? ui.emptyState({
                    title: 'ไม่พบคำสั่งซื้อที่ตรงกับเงื่อนไข',
                    description: 'ลองเปลี่ยนคำค้นหาหรือตัวกรองสถานะใหม่อีกครั้ง',
                  })
                : `
              <div class="overflow-x-auto">
                <table class="w-full text-left border-collapse">
                  <thead>
                    <tr class="border-b border-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-400 bg-slate-50/60">
                      <th class="py-3 px-5">รหัสคำสั่งซื้อ</th>
                      <th class="py-3 px-4">ลูกค้า</th>
                      <th class="py-3 px-4">ช่องทาง</th>
                      <th class="py-3 px-4">สถานะ</th>
                      <th class="py-3 px-4">วันที่สร้าง</th>
                      <th class="py-3 px-5 text-right">ยอดสุทธิ</th>
                      <th class="py-3 px-5 text-right">จัดการ</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-slate-100 text-xs">
                    ${filtered
                      .map((o) => {
                        const totals = store.calcOrderTotals(o.items);
                        return `
                        <tr class="hover:bg-slate-50/70 transition-colors">
                          <td class="py-3.5 px-5 font-semibold text-slate-900 tabular-nums">${escapeHtml(o.id)}</td>
                          <td class="py-3.5 px-4">
                            <div class="font-medium text-slate-900">${escapeHtml(o.customerName)}</div>
                            <div class="text-[11px] text-slate-400">${escapeHtml(o.customerEmail)}</div>
                          </td>
                          <td class="py-3.5 px-4 text-slate-600">${escapeHtml(o.channel)}</td>
                          <td class="py-3.5 px-4">${ui.badge(o.status)}</td>
                          <td class="py-3.5 px-4 text-slate-500 tabular-nums">${formatDateTime(o.createdAt)}</td>
                          <td class="py-3.5 px-5 text-right font-semibold text-slate-900 tabular-nums">${formatCurrency(totals.total)}</td>
                          <td class="py-3.5 px-5 text-right">
                            <button type="button" data-view-order="${escapeHtml(o.id)}" class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors">
                              ${icon('eye', 'w-3.5 h-3.5')} รายละเอียด
                            </button>
                          </td>
                        </tr>
                      `;
                      })
                      .join('')}
                  </tbody>
                </table>
              </div>
            `
            }
          </div>
        </div>
      `;

      container.querySelector('#orders-create-btn')?.addEventListener('click', openCreateOrderModal);
      container.querySelector('#orders-export-csv')?.addEventListener('click', () => {
        const headers = ['OrderID', 'Customer', 'Email', 'Channel', 'Status', 'TotalTHB', 'CreatedAt'];
        const rows = filtered.map((o) => {
          const t = store.calcOrderTotals(o.items).total;
          return [o.id, o.customerName, o.customerEmail, o.channel, o.status, t, o.createdAt]
            .map((v) => `"${String(v).replace(/"/g, '""')}"`)
            .join(',');
        });
        downloadFile('orders-export.csv', '\uFEFF' + [headers.join(','), ...rows].join('\n'), 'text/csv;charset=utf-8;');
        ui.toast(`ส่งออกไฟล์ CSV (${filtered.length} รายการ) แล้ว`);
      });

      container.querySelectorAll('[data-order-status]').forEach((btn) => {
        btn.addEventListener('click', () => {
          viewState.orders.status = btn.dataset.orderStatus;
          BO.pages.orders(container);
        });
      });

      const searchInput = container.querySelector('#orders-search');
      searchInput?.addEventListener('input', (e) => {
        viewState.orders.search = e.target.value;
        BO.pages.orders(container);
        const el = container.querySelector('#orders-search');
        el?.focus();
        el?.setSelectionRange(el.value.length, el.value.length);
      });

      container.querySelectorAll('[data-view-order]').forEach((btn) => {
        btn.addEventListener('click', () => openOrderDrawer(btn.dataset.viewOrder));
      });
    },

    products(container) {
      const state = store.getState();
      const perms = store.getPermissions();
      const q = viewState.products.search.trim().toLowerCase();
      const categories = ['all', ...new Set(state.products.map((p) => p.category))];

      const filtered = state.products.filter((p) => {
        const matchCat = viewState.products.category === 'all' || p.category === viewState.products.category;
        const matchStock = viewState.products.stock === 'all' || getStockStatus(p.stock) === viewState.products.stock;
        const matchQuery =
          !q || p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q);
        return matchCat && matchStock && matchQuery;
      });

      container.innerHTML = `
        <div class="space-y-5">
          <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h1 class="text-xl font-semibold tracking-tight text-slate-900">สินค้าและคลังสต็อก (Products)</h1>
              <p class="text-xs text-slate-500 mt-0.5">บริหารจัดการรหัส SKU ราคาขาย และติดตามระดับสต็อกสินค้า</p>
            </div>
            <div class="flex items-center gap-2">
              <div class="inline-flex p-1 rounded-xl bg-white border border-slate-200">
                <button type="button" data-prod-view="table" class="p-1.5 rounded-lg ${viewState.products.view === 'table' ? 'bg-slate-900 text-white' : 'text-slate-500'}">${icon('list', 'w-3.5 h-3.5')}</button>
                <button type="button" data-prod-view="grid" class="p-1.5 rounded-lg ${viewState.products.view === 'grid' ? 'bg-slate-900 text-white' : 'text-slate-500'}">${icon('grid', 'w-3.5 h-3.5')}</button>
              </div>
              <button type="button" id="products-add-btn" class="${btnPrimaryCls()}" ${!perms.canEdit ? 'disabled' : ''}>${icon('plus', 'w-3.5 h-3.5')} เพิ่มสินค้า</button>
            </div>
          </div>

          <div class="bg-white rounded-2xl border border-slate-200/80 shadow-soft overflow-hidden">
            <div class="p-4 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div class="flex flex-wrap items-center gap-2">
                <select id="prod-cat-filter" class="${inputCls()} w-auto text-xs py-1.5">
                  ${categories
                    .map(
                      (c) =>
                        `<option value="${escapeHtml(c)}" ${viewState.products.category === c ? 'selected' : ''}>${
                          c === 'all' ? 'ทุกหมวดหมู่' : escapeHtml(c)
                        }</option>`
                    )
                    .join('')}
                </select>
                <select id="prod-stock-filter" class="${inputCls()} w-auto text-xs py-1.5">
                  <option value="all" ${viewState.products.stock === 'all' ? 'selected' : ''}>สต็อกทั้งหมด</option>
                  <option value="in" ${viewState.products.stock === 'in' ? 'selected' : ''}>พร้อมขาย</option>
                  <option value="low" ${viewState.products.stock === 'low' ? 'selected' : ''}>ใกล้หมด</option>
                  <option value="out" ${viewState.products.stock === 'out' ? 'selected' : ''}>หมดสต็อก</option>
                </select>
              </div>
              <div class="relative w-full md:w-72">
                <span class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">${icon('search', 'w-4 h-4')}</span>
                <input id="products-search" value="${escapeHtml(viewState.products.search)}" placeholder="ค้นหาชื่อสินค้า หรือ SKU..." class="${inputCls()} pl-9" />
              </div>
            </div>

            ${
              filtered.length === 0
                ? ui.emptyState({
                    iconName: 'products',
                    title: 'ไม่พบสินค้าในหมวดหมู่นี้',
                    description: 'ลองปรับตัวกรองหรือเพิ่มรายการสินค้าใหม่เข้าสู่ระบบ',
                  })
                : viewState.products.view === 'grid'
                ? `
              <div class="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                ${filtered
                  .map((p) => {
                    const st = getStockStatus(p.stock);
                    return `
                    <div class="p-4 rounded-2xl border border-slate-200/80 hover:border-slate-300 transition-all flex flex-col justify-between gap-4">
                      <div>
                        <div class="flex items-center justify-between gap-2">
                          <span class="text-[11px] font-mono text-slate-400">${escapeHtml(p.sku)}</span>
                          ${ui.badge(st)}
                        </div>
                        <h3 class="mt-2 text-sm font-semibold text-slate-900">${escapeHtml(p.name)}</h3>
                        <p class="text-xs text-slate-500 mt-0.5">${escapeHtml(p.category)}</p>
                      </div>
                      <div class="pt-3 border-t border-slate-100 flex items-center justify-between">
                        <div>
                          <p class="text-sm font-semibold text-slate-900 tabular-nums">${formatCurrency(p.price)}</p>
                          <p class="text-[11px] text-slate-400 tabular-nums">คงเหลือ ${formatNumber(p.stock)} ชิ้น</p>
                        </div>
                        <div class="flex items-center gap-1">
                          <button type="button" data-edit-prod="${escapeHtml(p.id)}" class="p-2 rounded-lg text-slate-500 hover:bg-slate-100" ${!perms.canEdit ? 'disabled' : ''}>${icon('edit', 'w-3.5 h-3.5')}</button>
                          ${
                            perms.canDelete
                              ? `<button type="button" data-del-prod="${escapeHtml(p.id)}" class="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50">${icon('trash', 'w-3.5 h-3.5')}</button>`
                              : ''
                          }
                        </div>
                      </div>
                    </div>
                  `;
                  })
                  .join('')}
              </div>
            `
                : `
              <div class="overflow-x-auto">
                <table class="w-full text-left border-collapse">
                  <thead>
                    <tr class="border-b border-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-400 bg-slate-50/60">
                      <th class="py-3 px-5">SKU</th>
                      <th class="py-3 px-4">ชื่อสินค้า</th>
                      <th class="py-3 px-4">หมวดหมู่</th>
                      <th class="py-3 px-4">สถานะสต็อก</th>
                      <th class="py-3 px-4 text-right">คงเหลือ</th>
                      <th class="py-3 px-4 text-right">ราคา</th>
                      <th class="py-3 px-5 text-right">จัดการ</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-slate-100 text-xs">
                    ${filtered
                      .map((p) => {
                        const st = getStockStatus(p.stock);
                        return `
                        <tr class="hover:bg-slate-50/70 transition-colors">
                          <td class="py-3.5 px-5 font-mono text-[11px] text-slate-500">${escapeHtml(p.sku)}</td>
                          <td class="py-3.5 px-4 font-medium text-slate-900">${escapeHtml(p.name)}</td>
                          <td class="py-3.5 px-4 text-slate-600">${escapeHtml(p.category)}</td>
                          <td class="py-3.5 px-4">${ui.badge(st)}</td>
                          <td class="py-3.5 px-4 text-right tabular-nums text-slate-700">${formatNumber(p.stock)}</td>
                          <td class="py-3.5 px-4 text-right font-semibold text-slate-900 tabular-nums">${formatCurrency(p.price)}</td>
                          <td class="py-3.5 px-5 text-right">
                            <div class="inline-flex items-center gap-1">
                              <button type="button" data-edit-prod="${escapeHtml(p.id)}" class="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-30" ${!perms.canEdit ? 'disabled' : ''}>${icon('edit', 'w-3.5 h-3.5')}</button>
                              ${
                                perms.canDelete
                                  ? `<button type="button" data-del-prod="${escapeHtml(p.id)}" class="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50">${icon('trash', 'w-3.5 h-3.5')}</button>`
                                  : ''
                              }
                            </div>
                          </td>
                        </tr>
                      `;
                      })
                      .join('')}
                  </tbody>
                </table>
              </div>
            `
            }
          </div>
        </div>
      `;

      container.querySelector('#products-add-btn')?.addEventListener('click', () => openProductModal());
      container.querySelectorAll('[data-prod-view]').forEach((btn) => {
        btn.addEventListener('click', () => {
          viewState.products.view = btn.dataset.prodView;
          BO.pages.products(container);
        });
      });
      container.querySelector('#prod-cat-filter')?.addEventListener('change', (e) => {
        viewState.products.category = e.target.value;
        BO.pages.products(container);
      });
      container.querySelector('#prod-stock-filter')?.addEventListener('change', (e) => {
        viewState.products.stock = e.target.value;
        BO.pages.products(container);
      });
      const searchInput = container.querySelector('#products-search');
      searchInput?.addEventListener('input', (e) => {
        viewState.products.search = e.target.value;
        BO.pages.products(container);
        const el = container.querySelector('#products-search');
        el?.focus();
        el?.setSelectionRange(el.value.length, el.value.length);
      });
      container.querySelectorAll('[data-edit-prod]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const prod = state.products.find((p) => p.id === btn.dataset.editProd);
          if (prod) openProductModal(prod);
        });
      });
      container.querySelectorAll('[data-del-prod]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const prod = state.products.find((p) => p.id === btn.dataset.delProd);
          if (!prod) return;
          ui.confirm({
            title: 'ลบสินค้า',
            message: `ต้องการลบ "${prod.name}" (${prod.sku}) ออกจากระบบใช่หรือไม่?`,
            onConfirm() {
              store.deleteProduct(prod.id);
              ui.toast(`ลบสินค้า ${prod.sku} แล้ว`);
            },
          });
        });
      });
    },

    users(container) {
      const state = store.getState();
      const currentUser = store.getCurrentUser();
      const perms = store.getPermissions();
      const q = viewState.users.search.trim().toLowerCase();

      const filtered = state.users.filter((u) => {
        const matchRole = viewState.users.role === 'all' || u.role === viewState.users.role;
        const matchQuery =
          !q ||
          u.name.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          u.department.toLowerCase().includes(q);
        return matchRole && matchQuery;
      });

      container.innerHTML = `
        <div class="space-y-5">
          <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h1 class="text-xl font-semibold tracking-tight text-slate-900">ผู้ใช้งานและสิทธิ์ (Users & RBAC)</h1>
              <p class="text-xs text-slate-500 mt-0.5">จัดการบัญชีทีมงาน บทบาท Admin / Manager / Staff และทดสอบสลับสิทธิ์ได้ทันที</p>
            </div>
            <button type="button" id="users-add-btn" class="${btnPrimaryCls()}" ${!perms.canManageUsers ? 'disabled' : ''}>${icon('plus', 'w-3.5 h-3.5')} เชิญผู้ใช้งาน</button>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            ${[
              { role: 'Admin', desc: 'เข้าถึงทุกโมดูล ลบข้อมูล จัดการผู้ใช้ และแก้ไข Settings ได้' },
              { role: 'Manager', desc: 'สร้างและแก้ไขคำสั่งซื้อ/สินค้าได้ แต่ไม่สามารถลบหรือแก้ Settings' },
              { role: 'Staff', desc: 'ดูข้อมูลและสร้างคำสั่งซื้อใหม่ได้ (Read-mostly + Create Order)' },
            ]
              .map(
                (r) => `
              <div class="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-soft flex items-start gap-3">
                <div class="mt-0.5">${ui.badge(r.role)}</div>
                <p class="text-xs text-slate-600 leading-relaxed">${escapeHtml(r.desc)}</p>
              </div>
            `
              )
              .join('')}
          </div>

          <div class="bg-white rounded-2xl border border-slate-200/80 shadow-soft overflow-hidden">
            <div class="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div class="flex items-center gap-1.5">
                ${['all', 'Admin', 'Manager', 'Staff']
                  .map(
                    (role) => `
                  <button type="button" data-user-role="${role}" class="px-3 py-1.5 rounded-xl text-xs font-medium transition-colors ${
                      viewState.users.role === role
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:bg-slate-100'
                    }">${role === 'all' ? 'ทั้งหมด' : role}</button>
                `
                  )
                  .join('')}
              </div>
              <div class="relative w-full sm:w-72">
                <span class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">${icon('search', 'w-4 h-4')}</span>
                <input id="users-search" value="${escapeHtml(viewState.users.search)}" placeholder="ค้นหาชื่อ อีเมล หรือแผนก..." class="${inputCls()} pl-9" />
              </div>
            </div>

            <div class="overflow-x-auto">
              <table class="w-full text-left border-collapse">
                <thead>
                  <tr class="border-b border-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-400 bg-slate-50/60">
                    <th class="py-3 px-5">ผู้ใช้งาน</th>
                    <th class="py-3 px-4">แผนก</th>
                    <th class="py-3 px-4">บทบาท</th>
                    <th class="py-3 px-4">สถานะ</th>
                    <th class="py-3 px-4">ใช้งานล่าสุด</th>
                    <th class="py-3 px-5 text-right">จัดการ</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100 text-xs">
                  ${filtered
                    .map((u) => {
                      const isSelf = u.id === currentUser.id;
                      return `
                      <tr class="hover:bg-slate-50/70 transition-colors">
                        <td class="py-3.5 px-5">
                          <div class="flex items-center gap-3">
                            <div class="w-8 h-8 rounded-full bg-slate-900 text-white text-[11px] font-semibold flex items-center justify-center shrink-0">
                              ${escapeHtml(u.name.slice(0, 2))}
                            </div>
                            <div>
                              <div class="font-medium text-slate-900">${escapeHtml(u.name)} ${
                        isSelf
                          ? '<span class="ml-1 text-[10px] px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 font-semibold">คุณ</span>'
                          : ''
                      }</div>
                              <div class="text-[11px] text-slate-400">${escapeHtml(u.email)}</div>
                            </div>
                          </div>
                        </td>
                        <td class="py-3.5 px-4 text-slate-600">${escapeHtml(u.department)}</td>
                        <td class="py-3.5 px-4">${ui.badge(u.role)}</td>
                        <td class="py-3.5 px-4">${ui.badge(u.status)}</td>
                        <td class="py-3.5 px-4 text-slate-500 tabular-nums">${formatDateTime(u.lastActive)}</td>
                        <td class="py-3.5 px-5 text-right">
                          <div class="inline-flex items-center gap-1">
                            ${
                              !isSelf
                                ? `<button type="button" data-impersonate="${escapeHtml(u.id)}" class="px-2.5 py-1 rounded-lg text-[11px] font-medium text-indigo-600 hover:bg-indigo-50 transition-colors">สลับมุมมอง</button>`
                                : ''
                            }
                            ${
                              perms.canManageUsers
                                ? `
                              <button type="button" data-edit-user="${escapeHtml(u.id)}" class="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100">${icon('edit', 'w-3.5 h-3.5')}</button>
                              ${
                                !isSelf
                                  ? `<button type="button" data-del-user="${escapeHtml(u.id)}" class="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50">${icon('trash', 'w-3.5 h-3.5')}</button>`
                                  : ''
                              }
                            `
                                : ''
                            }
                          </div>
                        </td>
                      </tr>
                    `;
                    })
                    .join('')}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      `;

      container.querySelector('#users-add-btn')?.addEventListener('click', () => openUserModal());
      container.querySelectorAll('[data-user-role]').forEach((btn) => {
        btn.addEventListener('click', () => {
          viewState.users.role = btn.dataset.userRole;
          BO.pages.users(container);
        });
      });
      const searchInput = container.querySelector('#users-search');
      searchInput?.addEventListener('input', (e) => {
        viewState.users.search = e.target.value;
        BO.pages.users(container);
        const el = container.querySelector('#users-search');
        el?.focus();
        el?.setSelectionRange(el.value.length, el.value.length);
      });
      container.querySelectorAll('[data-impersonate]').forEach((btn) => {
        btn.addEventListener('click', () => {
          store.switchUser(btn.dataset.impersonate);
          ui.toast(`สลับมุมมองผู้ใช้งานแล้ว`);
        });
      });
      container.querySelectorAll('[data-edit-user]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const u = state.users.find((x) => x.id === btn.dataset.editUser);
          if (u) openUserModal(u);
        });
      });
      container.querySelectorAll('[data-del-user]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const u = state.users.find((x) => x.id === btn.dataset.delUser);
          if (!u) return;
          ui.confirm({
            title: 'ลบบัญชีผู้ใช้งาน',
            message: `ยืนยันการลบบัญชี "${u.name}" (${u.email}) ออกจากระบบใช่หรือไม่?`,
            onConfirm() {
              store.deleteUser(u.id);
              ui.toast(`ลบบัญชี ${u.name} แล้ว`);
            },
          });
        });
      });
    },

    logs(container) {
      const state = store.getState();
      const q = viewState.logs.search.trim().toLowerCase();
      const filtered = state.logs.filter((log) => {
        const matchAction = viewState.logs.action === 'all' || log.action === viewState.logs.action;
        const matchQuery =
          !q ||
          log.detail.toLowerCase().includes(q) ||
          log.actor.toLowerCase().includes(q) ||
          log.target.toLowerCase().includes(q);
        return matchAction && matchQuery;
      });

      container.innerHTML = `
        <div class="space-y-5">
          <div>
            <h1 class="text-xl font-semibold tracking-tight text-slate-900">ประวัติการใช้งาน (Audit Logs)</h1>
            <p class="text-xs text-slate-500 mt-0.5">บันทึกทุกการสร้าง แก้ไข ลบ และเปลี่ยนสิทธิ์ภายในระบบเพื่อตรวจสอบย้อนหลัง</p>
          </div>

          <div class="bg-white rounded-2xl border border-slate-200/80 shadow-soft overflow-hidden">
            <div class="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div class="flex flex-wrap items-center gap-1.5">
                ${['all', 'create', 'update', 'delete', 'security', 'alert']
                  .map(
                    (act) => `
                  <button type="button" data-log-action="${act}" class="px-3 py-1.5 rounded-xl text-xs font-medium capitalize transition-colors ${
                      viewState.logs.action === act
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:bg-slate-100'
                    }">${act === 'all' ? 'ทั้งหมด' : act}</button>
                `
                  )
                  .join('')}
              </div>
              <div class="relative w-full sm:w-72">
                <span class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">${icon('search', 'w-4 h-4')}</span>
                <input id="logs-search" value="${escapeHtml(viewState.logs.search)}" placeholder="ค้นหารายละเอียดหรือผู้ดำเนินการ..." class="${inputCls()} pl-9" />
              </div>
            </div>

            ${
              filtered.length === 0
                ? ui.emptyState({
                    iconName: 'logs',
                    title: 'ยังไม่มีประวัติตามเงื่อนไขที่เลือก',
                    description: 'ลองเปลี่ยนตัวกรองประเภทกิจกรรมหรือล้างคำค้นหา',
                  })
                : `
              <div class="divide-y divide-slate-100">
                ${filtered
                  .map(
                    (log) => `
                  <div class="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-slate-50/60 transition-colors">
                    <div class="flex items-start sm:items-center gap-3">
                      ${ui.badge(log.action)}
                      <div>
                        <p class="text-xs font-medium text-slate-900">${escapeHtml(log.detail)}</p>
                        <p class="text-[11px] text-slate-400 mt-0.5">ผู้ดำเนินการ: ${escapeHtml(log.actor)} • Target: <span class="font-mono">${escapeHtml(log.target)}</span></p>
                      </div>
                    </div>
                    <span class="text-[11px] text-slate-400 tabular-nums shrink-0">${formatDateTime(log.timestamp)}</span>
                  </div>
                `
                  )
                  .join('')}
              </div>
            `
            }
          </div>
        </div>
      `;

      container.querySelectorAll('[data-log-action]').forEach((btn) => {
        btn.addEventListener('click', () => {
          viewState.logs.action = btn.dataset.logAction;
          BO.pages.logs(container);
        });
      });
      const searchInput = container.querySelector('#logs-search');
      searchInput?.addEventListener('input', (e) => {
        viewState.logs.search = e.target.value;
        BO.pages.logs(container);
        const el = container.querySelector('#logs-search');
        el?.focus();
        el?.setSelectionRange(el.value.length, el.value.length);
      });
    },

    settings(container) {
      const state = store.getState();
      const perms = store.getPermissions();

      container.innerHTML = `
        <div class="space-y-6 max-w-4xl">
          <div>
            <h1 class="text-xl font-semibold tracking-tight text-slate-900">ตั้งค่าระบบ (Settings)</h1>
            <p class="text-xs text-slate-500 mt-0.5">กำหนดค่าพื้นฐานองค์กร อัตราภาษี เกณฑ์แจ้งเตือนสต็อก และการสำรองข้อมูล</p>
          </div>

          <form id="settings-form" class="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-soft space-y-5">
            <div class="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <h2 class="text-sm font-semibold text-slate-900">ข้อมูลองค์กรและการคำนวณ</h2>
                <p class="text-xs text-slate-400 mt-0.5">${
                  perms.canManageSettings
                    ? 'แก้ไขค่าด้านล่างแล้วกดบันทึกเพื่อใช้งานทันที'
                    : 'คุณกำลังใช้งานในโหมดอ่านอย่างเดียว (เฉพาะ Admin ที่แก้ไขได้)'
                }</p>
              </div>
              ${ui.badge(store.getCurrentUser().role)}
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label class="block text-xs font-medium text-slate-700 mb-1">ชื่อระบบ / แบรนด์</label>
                <input name="orgName" value="${escapeHtml(state.settings.orgName)}" class="${inputCls()}" ${!perms.canManageSettings ? 'disabled' : ''} />
              </div>
              <div>
                <label class="block text-xs font-medium text-slate-700 mb-1">คำอธิบายย่อย</label>
                <input name="tagline" value="${escapeHtml(state.settings.tagline)}" class="${inputCls()}" ${!perms.canManageSettings ? 'disabled' : ''} />
              </div>
              <div>
                <label class="block text-xs font-medium text-slate-700 mb-1">อีเมลติดต่อฝ่ายดูแล</label>
                <input name="supportEmail" type="email" value="${escapeHtml(state.settings.supportEmail)}" class="${inputCls()}" ${!perms.canManageSettings ? 'disabled' : ''} />
              </div>
              <div>
                <label class="block text-xs font-medium text-slate-700 mb-1">สกุลเงินหลัก</label>
                <select name="currency" class="${inputCls()}" ${!perms.canManageSettings ? 'disabled' : ''}>
                  <option value="THB" ${state.settings.currency === 'THB' ? 'selected' : ''}>THB (฿)</option>
                  <option value="USD" ${state.settings.currency === 'USD' ? 'selected' : ''}>USD ($)</option>
                </select>
              </div>
              <div>
                <label class="block text-xs font-medium text-slate-700 mb-1">อัตราภาษี VAT (%)</label>
                <input name="vatRate" type="number" min="0" max="30" value="${state.settings.vatRate}" class="${inputCls()} tabular-nums" ${!perms.canManageSettings ? 'disabled' : ''} />
              </div>
              <div>
                <label class="block text-xs font-medium text-slate-700 mb-1">เกณฑ์แจ้งเตือนสินค้าใกล้หมด (ชิ้น)</label>
                <input name="lowStockThreshold" type="number" min="1" value="${state.settings.lowStockThreshold}" class="${inputCls()} tabular-nums" ${!perms.canManageSettings ? 'disabled' : ''} />
              </div>
            </div>

            <div class="pt-2 flex justify-end">
              <button type="submit" class="${btnPrimaryCls()}" ${!perms.canManageSettings ? 'disabled' : ''}>บันทึกการตั้งค่า</button>
            </div>
          </form>

          <div class="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-soft space-y-4">
            <div>
              <h2 class="text-sm font-semibold text-slate-900">สำรองและกู้คืนข้อมูล (JSON Backup)</h2>
              <p class="text-xs text-slate-500 mt-0.5">ข้อมูลทั้งหมดถูกจัดเก็บบนเบราว์เซอร์ (localStorage) สามารถส่งออกเป็นไฟล์ JSON เพื่อสำรองไว้ได้</p>
            </div>
            <div class="flex flex-wrap items-center gap-2.5">
              <button type="button" id="backup-export-btn" class="${btnSecondaryCls()}">${icon('download', 'w-3.5 h-3.5')} ดาวน์โหลด Backup JSON</button>
              <label class="${btnSecondaryCls()} cursor-pointer">
                ${icon('upload', 'w-3.5 h-3.5')} นำเข้า Backup JSON
                <input type="file" id="backup-import-input" accept=".json,application/json" class="hidden" />
              </label>
              <button type="button" id="backup-reset-btn" class="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-rose-600 bg-rose-50 hover:bg-rose-100 rounded-xl transition-colors ml-auto">
                ${icon('refresh', 'w-3.5 h-3.5')} รีเซ็ตเป็นข้อมูลตัวอย่าง
              </button>
            </div>
          </div>

          <!-- SSO Adapter Configuration -->
          <form id="sso-adapter-form" class="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-soft space-y-5">
            <div class="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <h2 class="text-sm font-semibold text-slate-900">การเชื่อมต่อ SSO Adapter (Mock / OAuth2 / OIDC / SAML 2.0)</h2>
                <p class="text-xs text-slate-400 mt-0.5">สลับโหมด Adapter ได้ทันทีเมื่อระบบ SSO องค์กรจริงพร้อมใช้งาน</p>
              </div>
              <button type="button" id="settings-inspect-sso" class="${btnSecondaryCls()}">ดู Protocol Preview</button>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label class="block text-xs font-medium text-slate-700 mb-1">โหมดการทำงาน (Adapter Mode)</label>
                <select name="adapterMode" class="${inputCls()}" ${!perms.canManageSettings ? 'disabled' : ''}>
                  <option value="mock" ${state.settings.sso.adapterMode === 'mock' ? 'selected' : ''}>Mock IdP (จำลองภายในระหว่างรอ SSO จริง)</option>
                  <option value="oidc" ${state.settings.sso.adapterMode === 'oidc' ? 'selected' : ''}>OAuth 2.0 / OIDC (PKCE)</option>
                  <option value="saml" ${state.settings.sso.adapterMode === 'saml' ? 'selected' : ''}>SAML 2.0 Enterprise</option>
                </select>
              </div>
              <div>
                <label class="block text-xs font-medium text-slate-700 mb-1">Identity Provider (IdP)</label>
                <select name="providerId" class="${inputCls()}" ${!perms.canManageSettings ? 'disabled' : ''}>
                  ${BO.constants.SSO_PROVIDERS.map(
                    (p) =>
                      `<option value="${escapeHtml(p.id)}" ${state.settings.sso.providerId === p.id ? 'selected' : ''}>${escapeHtml(
                        p.name
                      )}</option>`
                  ).join('')}
                </select>
              </div>
              <div>
                <label class="block text-xs font-medium text-slate-700 mb-1">OIDC Issuer URL</label>
                <input name="issuerUrl" value="${escapeHtml(state.settings.sso.issuerUrl)}" class="${inputCls()} font-mono text-xs" ${!perms.canManageSettings ? 'disabled' : ''} />
              </div>
              <div>
                <label class="block text-xs font-medium text-slate-700 mb-1">Client ID</label>
                <input name="clientId" value="${escapeHtml(state.settings.sso.clientId)}" class="${inputCls()} font-mono text-xs" ${!perms.canManageSettings ? 'disabled' : ''} />
              </div>
              <div>
                <label class="block text-xs font-medium text-slate-700 mb-1">Redirect / Callback URI</label>
                <input name="redirectUri" value="${escapeHtml(state.settings.sso.redirectUri)}" class="${inputCls()} font-mono text-xs" ${!perms.canManageSettings ? 'disabled' : ''} />
              </div>
              <div>
                <label class="block text-xs font-medium text-slate-700 mb-1">SAML Entry Point URL</label>
                <input name="samlEntryPoint" value="${escapeHtml(state.settings.sso.samlEntryPoint)}" class="${inputCls()} font-mono text-xs" ${!perms.canManageSettings ? 'disabled' : ''} />
              </div>
            </div>

            <div class="pt-2 flex justify-end">
              <button type="submit" class="${btnPrimaryCls()}" ${!perms.canManageSettings ? 'disabled' : ''}>บันทึกค่า SSO Adapter</button>
            </div>
          </form>
        </div>
      `;

      container.querySelector('#settings-form')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        store.updateSettings({
          orgName: fd.get('orgName'),
          tagline: fd.get('tagline'),
          supportEmail: fd.get('supportEmail'),
          currency: fd.get('currency'),
          vatRate: fd.get('vatRate'),
          lowStockThreshold: fd.get('lowStockThreshold'),
        });
        ui.toast('บันทึกการตั้งค่าระบบแล้ว');
      });

      container.querySelector('#sso-adapter-form')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const provider = BO.constants.SSO_PROVIDERS.find((p) => p.id === fd.get('providerId'));
        try {
          store.updateSsoConfig({
            adapterMode: fd.get('adapterMode'),
            providerId: fd.get('providerId'),
            providerName: provider?.name || state.settings.sso.providerName,
            issuerUrl: fd.get('issuerUrl'),
            clientId: fd.get('clientId'),
            redirectUri: fd.get('redirectUri'),
            samlEntryPoint: fd.get('samlEntryPoint'),
          });
          ui.toast('อัปเดตการตั้งค่า SSO Adapter แล้ว');
        } catch (err) {
          ui.toast(err.message || 'ไม่สามารถบันทึกการตั้งค่า SSO ได้', 'error');
        }
      });

      container.querySelector('#settings-inspect-sso')?.addEventListener('click', openSsoInspectorModal);

      container.querySelector('#backup-export-btn')?.addEventListener('click', () => {
        downloadFile(
          `backoffice-backup-${new Date().toISOString().slice(0, 10)}.json`,
          JSON.stringify(store.getState(), null, 2),
          'application/json'
        );
        ui.toast('ส่งออกไฟล์สำรองข้อมูล JSON แล้ว');
      });

      container.querySelector('#backup-import-input')?.addEventListener('change', (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          try {
            store.importBackup(reader.result);
            ui.toast('นำเข้าข้อมูลสำรองสำเร็จ');
          } catch (err) {
            ui.toast(err.message || 'ไม่สามารถอ่านไฟล์ JSON ได้', 'error');
          }
        };
        reader.readAsText(file);
      });

      container.querySelector('#backup-reset-btn')?.addEventListener('click', () => {
        ui.confirm({
          title: 'รีเซ็ตข้อมูลทั้งหมด',
          message: 'ข้อมูลคำสั่งซื้อ สินค้า และผู้ใช้ที่แก้ไขไว้จะกลับสู่ค่าเริ่มต้นทั้งหมด ยืนยันใช่หรือไม่?',
          confirmLabel: 'รีเซ็ตข้อมูล',
          onConfirm() {
            store.resetDemoData();
            ui.toast('รีเซ็ตข้อมูลตัวอย่างเรียบร้อย');
          },
        });
      });
    },

    meetings(container) {
      if (!BO.sso.isVerified()) {
        renderMeetingsSsoGate(container);
        return;
      }

      const rooms = store.getRooms();
      const bookings = store.getBookings();
      const currentUser = store.getCurrentUser();
      const perms = store.getPermissions();
      const sso = BO.sso.getSession();
      const pendingApprovalsForMe = bookings.filter(
        (b) => b.status === 'pending' && store.canApproveBooking(b, currentUser)
      ).length;
      const totalPending = bookings.filter((b) => b.status === 'pending').length;

      container.innerHTML = `
        <div class="space-y-5">
          <!-- Header -->
          <div class="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <div>
              <div class="flex flex-wrap items-center gap-2">
                <h1 class="text-xl font-semibold tracking-tight text-slate-900">ระบบจองห้องประชุม (Meeting Room Booking)</h1>
                <button type="button" id="mtg-sso-pill" class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[11px] font-medium transition-colors">
                  ${icon('userCheck', 'w-3.5 h-3.5')}
                  <span>SSO: ${escapeHtml(sso.name || currentUser.name)}</span>
                  <span class="text-indigo-400">• ${escapeHtml(sso.protocol || 'OIDC')}</span>
                </button>
              </div>
              <p class="text-xs text-slate-500 mt-0.5">ตรวจสอบตารางห้องว่างออนไลน์ จองต่อเนื่องหลายวัน เลือกอุปกรณ์เสริม และติดตามสถานะอนุมัติ</p>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <button type="button" id="mtg-add-room-btn" class="${btnSecondaryCls()}" ${!perms.canManageRooms ? 'disabled title="เฉพาะ Admin หรือ Manager"' : ''}>
                ${icon('plus', 'w-3.5 h-3.5')} เพิ่มห้องประชุม
              </button>
              <button type="button" id="mtg-new-booking-btn" class="${btnPrimaryCls()}">
                ${icon('plus', 'w-3.5 h-3.5')} จองห้องประชุม
              </button>
            </div>
          </div>

          <!-- Top Metrics Strip -->
          <div class="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            ${ui.kpiCard({
              title: 'ห้องประชุมพร้อมใช้งาน',
              value: `${rooms.filter((r) => r.status === 'available').length} / ${rooms.length} ห้อง`,
              delta: `${rooms.filter((r) => r.status !== 'available').length} ปิดปรับปรุง`,
              deltaLabel: 'อัปเดตออนไลน์',
              positive: true,
              iconName: 'calendar',
            })}
            ${ui.kpiCard({
              title: 'คำขอรออนุมัติทั้งหมด',
              value: `${formatNumber(totalPending)} รายการ`,
              delta: pendingApprovalsForMe > 0 ? `${pendingApprovalsForMe} รอคุณอนุมัติ` : 'ไม่มีค้างในคิวคุณ',
              deltaLabel: 'Workflow อนุมัติ',
              positive: pendingApprovalsForMe === 0,
              iconName: 'clock',
            })}
            ${ui.kpiCard({
              title: 'การจองที่อนุมัติแล้ว',
              value: `${formatNumber(bookings.filter((b) => b.status === 'approved').length)} รายการ`,
              delta: 'ยืนยันคิวแล้ว',
              deltaLabel: 'กันจองชนอัตโนมัติ',
              positive: true,
              iconName: 'checkCircle',
            })}
            ${ui.kpiCard({
              title: 'การจองของฉัน',
              value: `${formatNumber(bookings.filter((b) => b.requesterId === currentUser.id).length)} รายการ`,
              delta: escapeHtml(currentUser.role),
              deltaLabel: escapeHtml(currentUser.department),
              positive: true,
              iconName: 'users',
            })}
          </div>

          <!-- Sub-Navigation Tabs -->
          <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 pb-3">
            <div class="inline-flex p-1 rounded-xl bg-white border border-slate-200/80 shadow-soft">
              ${[
                { id: 'schedule', label: 'ตารางห้องว่าง Online' },
                {
                  id: 'bookings',
                  label: 'รายการจอง & อนุมัติ',
                  badge: pendingApprovalsForMe > 0 ? pendingApprovalsForMe : null,
                },
                { id: 'rooms', label: 'จัดการห้องประชุม' },
              ]
                .map(
                  (t) => `
                <button type="button" data-mtg-tab="${t.id}" class="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    viewState.meetings.tab === t.id
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                  }">
                  <span>${t.label}</span>
                  ${
                    t.badge
                      ? `<span class="px-1.5 py-0.2 rounded-full text-[10px] font-semibold ${
                          viewState.meetings.tab === t.id
                            ? 'bg-white/20 text-white'
                            : 'bg-amber-100 text-amber-800'
                        }">${t.badge}</span>`
                      : ''
                  }
                </button>
              `
                )
                .join('')}
            </div>

            <button type="button" id="mtg-sso-switch-btn" class="text-xs font-medium text-slate-500 hover:text-slate-900 transition-colors">
              สลับบัญชี / ออกจากเซสชัน SSO
            </button>
          </div>

          <!-- Active Tab Content -->
          <div id="mtg-tab-body"></div>
        </div>
      `;

      container.querySelector('#mtg-sso-pill')?.addEventListener('click', openSsoInspectorModal);
      container.querySelector('#mtg-sso-switch-btn')?.addEventListener('click', openSsoInspectorModal);
      container.querySelector('#mtg-add-room-btn')?.addEventListener('click', () => openRoomModal());
      container.querySelector('#mtg-new-booking-btn')?.addEventListener('click', () => openBookingModal());
      container.querySelectorAll('[data-mtg-tab]').forEach((btn) => {
        btn.addEventListener('click', () => {
          viewState.meetings.tab = btn.dataset.mtgTab;
          BO.pages.meetings(container);
        });
      });

      const tabBody = container.querySelector('#mtg-tab-body');
      if (viewState.meetings.tab === 'bookings') {
        renderMeetingsBookingsTab(tabBody, container);
      } else if (viewState.meetings.tab === 'rooms') {
        renderMeetingsRoomsTab(tabBody, container);
      } else {
        renderMeetingsScheduleTab(tabBody, container);
      }
    },

    login(root) {
      const state = store.getState();
      const ssoAccounts = BO.sso.getDirectoryAccounts();
      root.innerHTML = `
        <div class="min-h-screen flex items-center justify-center p-4 bg-surface">
          <div class="w-full max-w-lg bg-white rounded-3xl border border-slate-200/80 p-8 shadow-float animate-modal">
            <div class="flex items-center justify-between gap-3 mb-6">
              <div class="flex items-center gap-3">
                <div class="w-10 h-10 rounded-2xl bg-slate-900 text-white flex items-center justify-center font-bold text-sm">BO</div>
                <div>
                  <h1 class="text-base font-semibold text-slate-900">${escapeHtml(state.settings.orgName)}</h1>
                  <p class="text-xs text-slate-500">${escapeHtml(state.settings.tagline)}</p>
                </div>
              </div>
              <span class="px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 text-[11px] font-medium">SSO Ready</span>
            </div>

            <h2 class="text-lg font-semibold text-slate-900">เข้าสู่ระบบ BackOffice & จองห้องประชุม</h2>
            <p class="text-xs text-slate-500 mt-1">เข้าสู่ระบบด้วย Enterprise SSO (Mock OIDC/SAML Adapter) หรือเลือกบัญชีตัวอย่าง</p>

            <!-- Primary SSO Sign-In -->
            <div class="mt-5 p-4 rounded-2xl bg-indigo-50/50 border border-indigo-200/70 space-y-3">
              <div class="flex items-center justify-between">
                <span class="text-xs font-semibold text-indigo-950 flex items-center gap-1.5">
                  ${icon('shield', 'w-4 h-4 text-indigo-600')} เข้าสู่ระบบผ่านองค์กร SSO (Mock IdP)
                </span>
                <span class="text-[11px] text-indigo-600 font-medium">${escapeHtml(state.settings.sso.adapterMode.toUpperCase())}</span>
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <select id="login-sso-account" class="${inputCls()} text-xs">
                  ${ssoAccounts
                    .map(
                      (acc) =>
                        `<option value="${escapeHtml(acc.email)}">${escapeHtml(acc.name)} (${escapeHtml(acc.role)})</option>`
                    )
                    .join('')}
                </select>
                <button type="button" id="login-sso-btn" class="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-soft transition-colors">
                  ${icon('userCheck', 'w-3.5 h-3.5')} ยืนยันตัวตนผ่าน SSO
                </button>
              </div>
            </div>

            <form id="login-form" class="mt-5 space-y-4">
              <div>
                <label class="block text-xs font-medium text-slate-700 mb-1">หรือเข้าสู่ระบบแบบปกติด้วยอีเมล (ต้องยืนยัน SSO เมื่อเข้าโมดูลห้องประชุม)</label>
                <div class="flex gap-2">
                  <input name="email" type="email" value="nattapol@atelier.co.th" required class="${inputCls()}" />
                  <button type="submit" class="${btnPrimaryCls()} shrink-0">เข้าสู่ระบบ</button>
                </div>
              </div>
            </form>

            <div class="mt-6 pt-5 border-t border-slate-100">
              <p class="text-[11px] font-medium text-slate-400 uppercase tracking-wider mb-2.5">สลับบัญชีทดสอบด่วนตามสิทธิ์</p>
              <div class="grid grid-cols-3 gap-2">
                ${state.users
                  .slice(0, 3)
                  .map(
                    (u) => `
                  <button type="button" data-quick-login="${escapeHtml(u.id)}" class="p-2.5 rounded-xl border border-slate-200 hover:border-slate-400 hover:bg-slate-50 text-left transition-all">
                    <div class="text-xs font-semibold text-slate-900">${escapeHtml(u.role)}</div>
                    <div class="text-[11px] text-slate-500 truncate mt-0.5">${escapeHtml(u.name.split(' ')[0])}</div>
                  </button>
                `
                  )
                  .join('')}
              </div>
            </div>
          </div>
        </div>
      `;

      root.querySelector('#login-sso-btn')?.addEventListener('click', () => {
        const email = root.querySelector('#login-sso-account')?.value;
        try {
          const { user } = BO.sso.signInWithMockSso({ userIdOrEmail: email });
          ui.toast(`ยืนยันตัวตนผ่าน SSO สำเร็จ: ${user.name}`);
        } catch (err) {
          ui.toast(err.message || 'ไม่สามารถเข้าสู่ระบบ SSO ได้', 'error');
        }
      });

      root.querySelector('#login-form')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const email = new FormData(e.target).get('email');
        const user = store.signIn(email);
        ui.toast(`ยินดีต้อนรับ ${user.name}`);
      });

      root.querySelectorAll('[data-quick-login]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const user = store.signIn(btn.dataset.quickLogin);
          ui.toast(`เข้าสู่ระบบในสิทธิ์ ${user.role}`);
        });
      });
    },
  };

  // --- Meeting Room Module Views ---

  function renderMeetingsSsoGate(container) {
    const currentUser = store.getCurrentUser();
    const cfg = BO.sso.getConfig();
    const directory = BO.sso.getDirectoryAccounts();
    const preview = BO.sso.buildProtocolPreview(cfg.adapterMode);
    const activeTab = viewState.meetings.ssoGateTab || 'signin';

    container.innerHTML = `
      <div class="max-w-3xl mx-auto py-4 space-y-5">
        <div class="bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-8 shadow-soft space-y-6">
          <div class="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-slate-100 pb-5">
            <div class="flex items-start gap-3.5">
              <div class="w-11 h-11 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                ${icon('shield', 'w-5 h-5')}
              </div>
              <div>
                <div class="flex flex-wrap items-center gap-2">
                  <h1 class="text-lg font-semibold text-slate-900">ยืนยันตัวตนผ่าน SSO ก่อนเข้าใช้โมดูลจองห้องประชุม</h1>
                  ${ui.badge('ssoPending')}
                </div>
                <p class="text-xs text-slate-500 mt-1">
                  ระบบใช้ <strong>Mock SSO + SSO Adapter Layer</strong> (${escapeHtml(preview.protocol)}) เพื่อให้ผู้จองและผู้อนุมัติทุกขั้นตอนมีตัวตนยืนยันชัดเจน และพร้อมต่อเชื่อม OAuth2/OIDC/SAML จริงได้ทันที
                </p>
              </div>
            </div>
            <button type="button" id="sso-gate-inspect" class="${btnSecondaryCls()} shrink-0">ดู Adapter Config</button>
          </div>

          <!-- Switch between SSO Sign-in & SSO Self-Registration -->
          <div class="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200/60">
            <button type="button" data-sso-tab="signin" class="px-4 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              activeTab === 'signin' ? 'bg-white text-slate-900 shadow-soft' : 'text-slate-600 hover:text-slate-900'
            }">ยืนยันตัวตนด้วยบัญชี SSO องค์กร</button>
            <button type="button" data-sso-tab="register" class="px-4 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              activeTab === 'register' ? 'bg-white text-slate-900 shadow-soft' : 'text-slate-600 hover:text-slate-900'
            }">ลงทะเบียนพนักงานใหม่ผ่าน SSO</button>
          </div>

          ${
            activeTab === 'signin'
              ? `
            <div class="space-y-4">
              <div class="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p class="text-[11px] font-medium text-slate-500 uppercase tracking-wider">บัญชี BackOffice ปัจจุบัน</p>
                  <p class="text-sm font-semibold text-slate-900 mt-0.5">${escapeHtml(currentUser.name)} <span class="font-normal text-slate-500">(${escapeHtml(currentUser.email)})</span></p>
                  <p class="text-xs text-slate-500 mt-0.5">${escapeHtml(currentUser.department)} • สิทธิ์ ${escapeHtml(currentUser.role)}</p>
                </div>
                <button type="button" id="sso-verify-current" class="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-soft transition-colors shrink-0">
                  ${icon('userCheck', 'w-4 h-4')} ยืนยันตัวตนผ่าน Mock SSO
                </button>
              </div>

              <div>
                <div class="flex items-center justify-between mb-2">
                  <p class="text-xs font-semibold text-slate-700">หรือเลือกบัญชีจาก Corporate SSO Directory (Mock IdP)</p>
                  <select id="sso-provider-select" class="${inputCls()} w-auto text-xs py-1">
                    ${BO.constants.SSO_PROVIDERS.map(
                      (p) => `<option value="${escapeHtml(p.id)}" ${cfg.providerId === p.id ? 'selected' : ''}>${escapeHtml(p.name)}</option>`
                    ).join('')}
                  </select>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  ${directory
                    .map(
                      (acc) => `
                    <button type="button" data-sso-login-email="${escapeHtml(acc.email)}" class="p-3 rounded-xl border border-slate-200/80 hover:border-indigo-400 hover:bg-indigo-50/30 text-left transition-all flex items-center justify-between gap-2">
                      <div class="min-w-0">
                        <p class="text-xs font-semibold text-slate-900 truncate">${escapeHtml(acc.name)}</p>
                        <p class="text-[11px] text-slate-500 truncate">${escapeHtml(acc.email)} • ${escapeHtml(acc.department)}</p>
                      </div>
                      <div class="flex flex-col items-end gap-1 shrink-0">
                        ${ui.badge(acc.role)}
                        ${
                          !acc.registeredInBackOffice
                            ? '<span class="text-[10px] text-indigo-600 font-medium">Auto-Register</span>'
                            : ''
                        }
                      </div>
                    </button>
                  `
                    )
                    .join('')}
                </div>
              </div>
            </div>
          `
              : `
            <form id="sso-register-form" class="space-y-4">
              <div class="p-3.5 rounded-xl bg-indigo-50/60 border border-indigo-200/70 text-xs text-indigo-900">
                สำหรับการลงทะเบียนผู้ใช้งานครั้งแรกผ่าน SSO ระบบจะสร้างบัญชีใน BackOffice ให้อัตโนมัติพร้อมผูกตัวตน SSO Token
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label class="block text-xs font-medium text-slate-700 mb-1">ชื่อ-นามสกุล *</label>
                  <input name="name" required placeholder="เช่น ปวีณา สุขสวัสดิ์" class="${inputCls()}" />
                </div>
                <div>
                  <label class="block text-xs font-medium text-slate-700 mb-1">อีเมลองค์กร *</label>
                  <input name="email" type="email" required placeholder="paweena@atelier.co.th" class="${inputCls()}" />
                </div>
                <div>
                  <label class="block text-xs font-medium text-slate-700 mb-1">รหัสพนักงาน</label>
                  <input name="employeeId" placeholder="EMP-2099" class="${inputCls()} uppercase" />
                </div>
                <div>
                  <label class="block text-xs font-medium text-slate-700 mb-1">แผนก / ฝ่าย *</label>
                  <input name="department" required placeholder="เช่น People & Culture" class="${inputCls()}" />
                </div>
                <div>
                  <label class="block text-xs font-medium text-slate-700 mb-1">ผู้ให้บริการ SSO (Provider)</label>
                  <select name="providerId" class="${inputCls()}">
                    ${BO.constants.SSO_PROVIDERS.map(
                      (p) => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.name)}</option>`
                    ).join('')}
                  </select>
                </div>
                <div>
                  <label class="block text-xs font-medium text-slate-700 mb-1">บทบาทเริ่มต้น</label>
                  <select name="role" class="${inputCls()}">
                    <option value="Staff">Staff (จองห้องและจัดการคำขอของตนเอง)</option>
                    <option value="Manager">Manager (สร้างห้อง / อนุมัติห้องที่รับผิดชอบ)</option>
                  </select>
                </div>
              </div>
              <div class="pt-1 flex justify-end">
                <button type="submit" class="${btnPrimaryCls()} py-2.5">${icon('userCheck', 'w-4 h-4')} ลงทะเบียนและยืนยันตัวตนผ่าน SSO</button>
              </div>
            </form>
          `
          }
        </div>
      </div>
    `;

    container.querySelector('#sso-gate-inspect')?.addEventListener('click', openSsoInspectorModal);
    container.querySelectorAll('[data-sso-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        viewState.meetings.ssoGateTab = btn.dataset.ssoTab;
        renderMeetingsSsoGate(container);
      });
    });

    container.querySelector('#sso-verify-current')?.addEventListener('click', () => {
      const providerId = container.querySelector('#sso-provider-select')?.value || cfg.providerId;
      try {
        const { user } = BO.sso.signInWithMockSso({ userIdOrEmail: currentUser.email, providerId });
        ui.toast(`ยืนยันตัวตน SSO สำเร็จ (${user.name})`);
      } catch (err) {
        ui.toast(err.message || 'ไม่สามารถยืนยัน SSO ได้', 'error');
      }
    });

    container.querySelectorAll('[data-sso-login-email]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const providerId = container.querySelector('#sso-provider-select')?.value || cfg.providerId;
        try {
          const { user } = BO.sso.signInWithMockSso({
            userIdOrEmail: btn.dataset.ssoLoginEmail,
            providerId,
          });
          ui.toast(`ยืนยันตัวตนผ่าน SSO สำเร็จ: ${user.name}`);
        } catch (err) {
          ui.toast(err.message || 'ไม่สามารถเข้าสู่ระบบ SSO ได้', 'error');
        }
      });
    });

    container.querySelector('#sso-register-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      try {
        const { user } = BO.sso.registerViaSso({
          name: fd.get('name'),
          email: fd.get('email'),
          employeeId: fd.get('employeeId'),
          department: fd.get('department'),
          providerId: fd.get('providerId'),
          role: fd.get('role'),
        });
        ui.toast(`ลงทะเบียนและยืนยันตัวตนผ่าน SSO สำเร็จ: ${user.name}`);
      } catch (err) {
        ui.toast(err.message || 'ไม่สามารถลงทะเบียน SSO ได้', 'error');
      }
    });
  }

  function renderMeetingsScheduleTab(tabBody, pageContainer) {
    const rooms = store.getRooms();
    const bookings = store.getBookings();
    const activeBookings = bookings.filter((b) => b.status === 'pending' || b.status === 'approved');
    const ms = viewState.meetings;

    const finderResults = ms.finderActive
      ? store.findAvailableRooms({
          startDate: ms.finderStartDate,
          endDate: ms.finderEndDate,
          startTime: ms.finderStartTime,
          endTime: ms.finderEndTime,
          attendees: ms.finderAttendees,
        })
      : [];

    tabBody.innerHTML = `
      <div class="space-y-5">
        <!-- Quick Online Availability Finder -->
        <div class="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-soft space-y-4">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 class="text-sm font-semibold text-slate-900">เช็กห้องว่างแบบ Online (รองรับจองหลายวันต่อเนื่อง)</h2>
              <p class="text-xs text-slate-500">เลือกช่วงวันที่และเวลา ระบบจะตรวจสอบห้องว่างและคิวชนทุกวันให้อัตโนมัติ</p>
            </div>
            ${
              ms.finderActive
                ? `<button type="button" id="finder-clear-btn" class="text-xs font-medium text-slate-500 hover:text-slate-900 self-start">ล้างผลการค้นหา</button>`
                : ''
            }
          </div>

          <form id="availability-finder-form" class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 items-end">
            <div>
              <label class="block text-[11px] font-medium text-slate-600 mb-1">วันที่เริ่ม</label>
              <input id="f-start-date" type="date" value="${escapeHtml(ms.finderStartDate)}" class="${inputCls()} text-xs tabular-nums" />
            </div>
            <div>
              <label class="block text-[11px] font-medium text-slate-600 mb-1">ถึงวันที่ (หลายวัน)</label>
              <input id="f-end-date" type="date" value="${escapeHtml(ms.finderEndDate)}" class="${inputCls()} text-xs tabular-nums" />
            </div>
            <div>
              <label class="block text-[11px] font-medium text-slate-600 mb-1">เวลาเริ่ม</label>
              <select id="f-start-time" class="${inputCls()} text-xs tabular-nums">
                ${BO.constants.MEETING_TIME_SLOTS.slice(0, -1)
                  .map((t) => `<option value="${t}" ${ms.finderStartTime === t ? 'selected' : ''}>${t} น.</option>`)
                  .join('')}
              </select>
            </div>
            <div>
              <label class="block text-[11px] font-medium text-slate-600 mb-1">เวลาสิ้นสุด</label>
              <select id="f-end-time" class="${inputCls()} text-xs tabular-nums">
                ${BO.constants.MEETING_TIME_SLOTS.slice(1)
                  .map((t) => `<option value="${t}" ${ms.finderEndTime === t ? 'selected' : ''}>${t} น.</option>`)
                  .join('')}
              </select>
            </div>
            <div>
              <label class="block text-[11px] font-medium text-slate-600 mb-1">ผู้เข้าร่วม (คน)</label>
              <input id="f-attendees" type="number" min="1" max="500" value="${ms.finderAttendees}" class="${inputCls()} text-xs tabular-nums" />
            </div>
            <button type="submit" class="${btnPrimaryCls()} py-2.5 w-full">${icon('search', 'w-3.5 h-3.5')} เช็กห้องว่าง</button>
          </form>

          ${
            ms.finderActive
              ? `
            <div class="pt-3 border-t border-slate-100 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
              ${finderResults
                .map(
                  ({ room, check }) => `
                <div class="p-3.5 rounded-xl border ${
                    check.ok
                      ? 'border-emerald-200 bg-emerald-50/40'
                      : 'border-slate-200 bg-slate-50/60'
                  } flex flex-col justify-between gap-3">
                  <div>
                    <div class="flex items-center justify-between gap-2">
                      <span class="text-xs font-semibold text-slate-900">${escapeHtml(room.name)}</span>
                      <span class="px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                        check.ok ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-700'
                      }">${check.ok ? 'ว่างครบทุกวัน' : 'ไม่ว่าง'}</span>
                    </div>
                    <p class="text-[11px] text-slate-500 mt-0.5">${escapeHtml(room.location)} • ${room.capacity} ที่นั่ง</p>
                    <p class="text-[11px] mt-1.5 ${check.ok ? 'text-emerald-800' : 'text-rose-700'}">${escapeHtml(check.message)}</p>
                  </div>
                  ${
                    check.ok
                      ? `<button type="button" data-finder-book="${escapeHtml(room.id)}" class="w-full py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-medium transition-colors">จองห้องนี้ทันที</button>`
                      : `<span class="text-[10px] text-slate-400">กรุณาเลือกห้องอื่นหรือเปลี่ยนช่วงเวลา</span>`
                  }
                </div>
              `
                )
                .join('')}
            </div>
          `
              : ''
          }
        </div>

        <!-- Schedule & Calendar Board -->
        <div class="bg-white rounded-2xl border border-slate-200/80 shadow-soft overflow-hidden">
          <div class="p-4 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div class="flex flex-wrap items-center gap-2">
              <div class="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200/60">
                ${[
                  { id: 'day', label: 'รายวัน (Timeline)' },
                  { id: 'week', label: '7 วันต่อเนื่อง (Matrix)' },
                  { id: 'month', label: 'ปฏิทินเดือน' },
                ]
                  .map(
                    (m) => `
                  <button type="button" data-sch-mode="${m.id}" class="px-3 py-1 rounded-lg text-xs font-medium transition-all ${
                      ms.scheduleMode === m.id ? 'bg-white text-slate-900 shadow-soft' : 'text-slate-600 hover:text-slate-900'
                    }">${m.label}</button>
                `
                  )
                  .join('')}
              </div>

              <div class="flex items-center gap-2 text-[11px] text-slate-500 pl-1">
                <span class="inline-flex items-center gap-1"><span class="w-2.5 h-2.5 rounded-sm bg-emerald-500"></span>อนุมัติแล้ว</span>
                <span class="inline-flex items-center gap-1"><span class="w-2.5 h-2.5 rounded-sm bg-amber-400"></span>รออนุมัติ</span>
                <span class="inline-flex items-center gap-1"><span class="w-2.5 h-2.5 rounded-sm bg-slate-300"></span>ปิดปรับปรุง</span>
              </div>
            </div>

            <div id="sch-nav-controls" class="flex flex-wrap items-center gap-2"></div>
          </div>

          <div id="sch-board-body"></div>
        </div>
      </div>
    `;

    tabBody.querySelector('#availability-finder-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      ms.finderStartDate = tabBody.querySelector('#f-start-date').value;
      ms.finderEndDate = tabBody.querySelector('#f-end-date').value;
      ms.finderStartTime = tabBody.querySelector('#f-start-time').value;
      ms.finderEndTime = tabBody.querySelector('#f-end-time').value;
      ms.finderAttendees = Math.max(1, Number(tabBody.querySelector('#f-attendees').value || 1));
      ms.finderActive = true;
      renderMeetingsScheduleTab(tabBody, pageContainer);
    });

    tabBody.querySelector('#finder-clear-btn')?.addEventListener('click', () => {
      ms.finderActive = false;
      renderMeetingsScheduleTab(tabBody, pageContainer);
    });

    tabBody.querySelectorAll('[data-finder-book]').forEach((btn) => {
      btn.addEventListener('click', () => {
        openBookingModal({
          roomId: btn.dataset.finderBook,
          startDate: ms.finderStartDate,
          endDate: ms.finderEndDate,
          startTime: ms.finderStartTime,
          endTime: ms.finderEndTime,
          attendees: ms.finderAttendees,
        });
      });
    });

    tabBody.querySelectorAll('[data-sch-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ms.scheduleMode = btn.dataset.schMode;
        renderMeetingsScheduleTab(tabBody, pageContainer);
      });
    });

    const navCtrl = tabBody.querySelector('#sch-nav-controls');
    const boardEl = tabBody.querySelector('#sch-board-body');

    if (ms.scheduleMode === 'day') {
      renderDayTimeline(navCtrl, boardEl, rooms, activeBookings, tabBody, pageContainer);
    } else if (ms.scheduleMode === 'week') {
      renderWeekMatrix(navCtrl, boardEl, rooms, activeBookings, tabBody, pageContainer);
    } else {
      renderMonthCalendar(navCtrl, boardEl, rooms, activeBookings, tabBody, pageContainer);
    }
  }

  function renderDayTimeline(navCtrl, boardEl, rooms, activeBookings, tabBody, pageContainer) {
    const ms = viewState.meetings;
    const dateStr = ms.selectedDate;
    const hours = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19];
    const startBound = 8 * 60;
    const totalMins = 12 * 60; // 08:00 - 20:00

    navCtrl.innerHTML = `
      <button type="button" id="sch-prev-day" class="${btnSecondaryCls()} px-2.5 py-1.5">${icon('chevronLeft', 'w-3.5 h-3.5')}</button>
      <button type="button" id="sch-today-day" class="${btnSecondaryCls()} px-3 py-1.5">วันนี้</button>
      <input type="date" id="sch-date-picker" value="${escapeHtml(dateStr)}" class="${inputCls()} w-auto text-xs py-1.5 tabular-nums" />
      <button type="button" id="sch-next-day" class="${btnSecondaryCls()} px-2.5 py-1.5">${icon('chevronRight', 'w-3.5 h-3.5')}</button>
    `;

    boardEl.innerHTML = `
      <div class="px-5 py-2.5 bg-slate-50/70 border-b border-slate-100 flex items-center justify-between text-xs">
        <span class="font-semibold text-slate-900">ตารางการใช้ห้องประจำวัน: ${escapeHtml(utils.formatThaiDateFull(dateStr))}</span>
        <span class="text-[11px] text-slate-500">คลิกช่วงเวลาว่างเพื่อจองด่วน หรือคลิกแท่งการจองเพื่อดูรายละเอียด</span>
      </div>
      <div class="overflow-x-auto">
        <div class="min-w-[820px]">
          <!-- Timeline Header -->
          <div class="grid grid-cols-[220px_1fr] border-b border-slate-100 bg-slate-50/40">
            <div class="px-5 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">ห้องประชุม</div>
            <div class="grid grid-cols-12">
              ${hours
                .map(
                  (h) => `
                <div class="py-2.5 text-center text-[11px] font-medium text-slate-400 border-l border-slate-100 tabular-nums">
                  ${String(h).padStart(2, '0')}:00
                </div>
              `
                )
                .join('')}
            </div>
          </div>

          <!-- Room Rows -->
          <div class="divide-y divide-slate-100">
            ${rooms
              .map((room) => {
                const dayBookings = activeBookings.filter(
                  (b) => b.roomId === room.id && dateStr >= b.startDate && dateStr <= b.endDate
                );
                const isAvail = room.status === 'available';
                return `
                <div class="grid grid-cols-[220px_1fr] items-stretch">
                  <div class="px-5 py-3.5 bg-white flex flex-col justify-center">
                    <div class="flex items-center justify-between gap-2">
                      <span class="text-xs font-semibold text-slate-900 truncate">${escapeHtml(room.name)}</span>
                      <span class="text-[10px] text-slate-400 tabular-nums shrink-0">${room.capacity} ที่นั่ง</span>
                    </div>
                    <p class="text-[11px] text-slate-400 truncate mt-0.5">${escapeHtml(room.location)}</p>
                    ${!isAvail ? `<div class="mt-1.5">${ui.badge(room.status)}</div>` : ''}
                  </div>

                  <div class="relative min-h-[72px] ${!isAvail ? 'bg-slate-100/80' : 'bg-white'}">
                    <!-- Clickable Hourly Grid -->
                    <div class="grid grid-cols-12 h-full">
                      ${hours
                        .map((h) => {
                          const slotTime = `${String(h).padStart(2, '0')}:00`;
                          const slotEnd = `${String(h + 1).padStart(2, '0')}:00`;
                          return `
                          <button type="button" ${
                            isAvail
                              ? `data-slot-room="${escapeHtml(room.id)}" data-slot-start="${slotTime}" data-slot-end="${slotEnd}" title="จอง ${escapeHtml(
                                  room.name
                                )} เวลา ${slotTime}-${slotEnd}"`
                              : 'disabled'
                          } class="h-full border-l border-slate-100 ${
                            isAvail ? 'hover:bg-indigo-50/40 cursor-pointer' : 'cursor-not-allowed'
                          } transition-colors"></button>
                        `;
                        })
                        .join('')}
                    </div>

                    <!-- Positioned Booking Bars -->
                    ${dayBookings
                      .map((b) => {
                        const sMin = Math.max(startBound, utils.timeToMinutes(b.startTime));
                        const eMin = Math.min(startBound + totalMins, utils.timeToMinutes(b.endTime));
                        if (eMin <= sMin) return '';
                        const leftPct = ((sMin - startBound) / totalMins) * 100;
                        const widthPct = ((eMin - sMin) / totalMins) * 100;
                        const barCls =
                          b.status === 'approved'
                            ? 'bg-emerald-50 border-emerald-300 text-emerald-950 hover:bg-emerald-100/90'
                            : 'bg-amber-50 border-amber-300 text-amber-950 hover:bg-amber-100/90 border-dashed';
                        return `
                        <button type="button" data-open-booking="${escapeHtml(b.id)}" style="left: ${leftPct.toFixed(
                          2
                        )}%; width: ${widthPct.toFixed(
                          2
                        )}%;" class="absolute top-2 bottom-2 px-2 py-1 rounded-lg border text-left overflow-hidden shadow-soft transition-colors z-10 ${barCls}">
                          <div class="flex items-center justify-between gap-1">
                            <span class="text-[10px] font-semibold tabular-nums truncate">${escapeHtml(b.startTime)}-${escapeHtml(b.endTime)}</span>
                            ${b.endDate > b.startDate ? '<span class="text-[9px] px-1 rounded bg-white/80 font-medium shrink-0">หลายวัน</span>' : ''}
                          </div>
                          <p class="text-[11px] font-medium truncate leading-tight mt-0.5">${escapeHtml(b.title)}</p>
                        </button>
                      `;
                      })
                      .join('')}
                  </div>
                </div>
              `;
              })
              .join('')}
          </div>
        </div>
      </div>
    `;

    navCtrl.querySelector('#sch-prev-day')?.addEventListener('click', () => {
      ms.selectedDate = utils.addDays(ms.selectedDate, -1);
      renderMeetingsScheduleTab(tabBody, pageContainer);
    });
    navCtrl.querySelector('#sch-next-day')?.addEventListener('click', () => {
      ms.selectedDate = utils.addDays(ms.selectedDate, 1);
      renderMeetingsScheduleTab(tabBody, pageContainer);
    });
    navCtrl.querySelector('#sch-today-day')?.addEventListener('click', () => {
      ms.selectedDate = utils.getTodayStr();
      renderMeetingsScheduleTab(tabBody, pageContainer);
    });
    navCtrl.querySelector('#sch-date-picker')?.addEventListener('change', (e) => {
      if (e.target.value) {
        ms.selectedDate = e.target.value;
        renderMeetingsScheduleTab(tabBody, pageContainer);
      }
    });

    boardEl.querySelectorAll('[data-slot-room]').forEach((btn) => {
      btn.addEventListener('click', () => {
        openBookingModal({
          roomId: btn.dataset.slotRoom,
          startDate: dateStr,
          endDate: dateStr,
          startTime: btn.dataset.slotStart,
          endTime: btn.dataset.slotEnd,
        });
      });
    });

    boardEl.querySelectorAll('[data-open-booking]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        openBookingDrawer(btn.dataset.openBooking);
      });
    });
  }

  function renderWeekMatrix(navCtrl, boardEl, rooms, activeBookings, tabBody, pageContainer) {
    const ms = viewState.meetings;
    const days = Array.from({ length: 7 }, (_, idx) => utils.addDays(ms.selectedDate, idx));

    navCtrl.innerHTML = `
      <button type="button" id="wk-prev" class="${btnSecondaryCls()} px-2.5 py-1.5">${icon('chevronLeft', 'w-3.5 h-3.5')}</button>
      <button type="button" id="wk-today" class="${btnSecondaryCls()} px-3 py-1.5">เริ่มวันนี้</button>
      <span class="text-xs font-medium text-slate-700 px-2 tabular-nums">${escapeHtml(
        utils.formatThaiDate(days[0])
      )} - ${escapeHtml(utils.formatThaiDate(days[6]))}</span>
      <button type="button" id="wk-next" class="${btnSecondaryCls()} px-2.5 py-1.5">${icon('chevronRight', 'w-3.5 h-3.5')}</button>
    `;

    boardEl.innerHTML = `
      <div class="overflow-x-auto">
        <table class="w-full min-w-[920px] text-left border-collapse">
          <thead>
            <tr class="border-b border-slate-100 bg-slate-50/60 text-[11px] font-semibold text-slate-500">
              <th class="py-3 px-5 w-52">ห้องประชุม</th>
              ${days
                .map(
                  (d) => `
                <th class="py-3 px-2.5 border-l border-slate-100 text-center ${
                    d === utils.getTodayStr() ? 'bg-indigo-50/50 text-indigo-700' : ''
                  }">
                  <div>${escapeHtml(utils.formatThaiDateFull(d))}</div>
                </th>
              `
                )
                .join('')}
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 text-xs">
            ${rooms
              .map((room) => {
                const isAvail = room.status === 'available';
                return `
                <tr>
                  <td class="py-3.5 px-5 align-top">
                    <p class="font-semibold text-slate-900">${escapeHtml(room.name)}</p>
                    <p class="text-[11px] text-slate-400 mt-0.5">${escapeHtml(room.location)}</p>
                    <div class="mt-1.5 flex items-center gap-1.5">
                      <span class="text-[10px] text-slate-500">${room.capacity} ที่นั่ง</span>
                      ${!isAvail ? ui.badge(room.status) : ''}
                    </div>
                  </td>
                  ${days
                    .map((d) => {
                      const dayList = activeBookings
                        .filter((b) => b.roomId === room.id && d >= b.startDate && d <= b.endDate)
                        .sort((a, b) => a.startTime.localeCompare(b.startTime));
                      return `
                      <td class="p-2 border-l border-slate-100 align-top ${
                        !isAvail ? 'bg-slate-50/80' : d === utils.getTodayStr() ? 'bg-indigo-50/15' : ''
                      }">
                        <div class="space-y-1.5 min-h-[76px]">
                          ${dayList
                            .map(
                              (b) => `
                            <button type="button" data-open-booking="${escapeHtml(b.id)}" class="w-full text-left px-2 py-1.5 rounded-lg border text-[11px] transition-colors ${
                                b.status === 'approved'
                                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900 hover:bg-emerald-100'
                                  : 'bg-amber-50 border-amber-200 text-amber-900 hover:bg-amber-100'
                              }">
                              <div class="font-semibold tabular-nums">${escapeHtml(b.startTime)}-${escapeHtml(b.endTime)}</div>
                              <div class="truncate text-[10px]">${escapeHtml(b.title)}</div>
                            </button>
                          `
                            )
                            .join('')}
                          ${
                            isAvail
                              ? `<button type="button" data-wk-book-room="${escapeHtml(room.id)}" data-wk-book-date="${d}" class="w-full py-1 rounded-lg border border-dashed border-slate-200 hover:border-indigo-400 hover:text-indigo-600 text-[10px] text-slate-400 transition-colors">+ จองวันนี้</button>`
                              : '<span class="block text-center text-[10px] text-slate-400 pt-2">งดจอง</span>'
                          }
                        </div>
                      </td>
                    `;
                    })
                    .join('')}
                </tr>
              `;
              })
              .join('')}
          </tbody>
        </table>
      </div>
    `;

    navCtrl.querySelector('#wk-prev')?.addEventListener('click', () => {
      ms.selectedDate = utils.addDays(ms.selectedDate, -7);
      renderMeetingsScheduleTab(tabBody, pageContainer);
    });
    navCtrl.querySelector('#wk-next')?.addEventListener('click', () => {
      ms.selectedDate = utils.addDays(ms.selectedDate, 7);
      renderMeetingsScheduleTab(tabBody, pageContainer);
    });
    navCtrl.querySelector('#wk-today')?.addEventListener('click', () => {
      ms.selectedDate = utils.getTodayStr();
      renderMeetingsScheduleTab(tabBody, pageContainer);
    });

    boardEl.querySelectorAll('[data-open-booking]').forEach((btn) => {
      btn.addEventListener('click', () => openBookingDrawer(btn.dataset.openBooking));
    });
    boardEl.querySelectorAll('[data-wk-book-room]').forEach((btn) => {
      btn.addEventListener('click', () => {
        openBookingModal({
          roomId: btn.dataset.wkBookRoom,
          startDate: btn.dataset.wkBookDate,
          endDate: btn.dataset.wkBookDate,
        });
      });
    });
  }

  function renderMonthCalendar(navCtrl, boardEl, rooms, activeBookings, tabBody, pageContainer) {
    const ms = viewState.meetings;
    const [year, month] = ms.monthCursor.split('-').map(Number);
    const firstDay = new Date(year, month - 1, 1, 12, 0, 0);
    const daysInMonth = new Date(year, month, 0).getDate();
    const startOffset = (firstDay.getDay() + 6) % 7; // Mon = 0 .. Sun = 6
    const monthTitle = firstDay.toLocaleDateString('th-TH', { month: 'long', year: 'numeric' });
    const filteredBookings =
      ms.calendarRoomId === 'all'
        ? activeBookings
        : activeBookings.filter((b) => b.roomId === ms.calendarRoomId);

    navCtrl.innerHTML = `
      <select id="cal-room-filter" class="${inputCls()} w-auto text-xs py-1.5">
        <option value="all" ${ms.calendarRoomId === 'all' ? 'selected' : ''}>ทุกห้องประชุม</option>
        ${rooms
          .map(
            (r) =>
              `<option value="${escapeHtml(r.id)}" ${ms.calendarRoomId === r.id ? 'selected' : ''}>${escapeHtml(r.name)}</option>`
          )
          .join('')}
      </select>
      <button type="button" id="cal-prev" class="${btnSecondaryCls()} px-2.5 py-1.5">${icon('chevronLeft', 'w-3.5 h-3.5')}</button>
      <span class="text-xs font-semibold text-slate-900 min-w-[110px] text-center">${escapeHtml(monthTitle)}</span>
      <button type="button" id="cal-next" class="${btnSecondaryCls()} px-2.5 py-1.5">${icon('chevronRight', 'w-3.5 h-3.5')}</button>
    `;

    const cells = [];
    for (let i = 0; i < startOffset; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push(`${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`);
    }
    while (cells.length % 7 !== 0) cells.push(null);

    boardEl.innerHTML = `
      <div class="grid grid-cols-7 border-b border-slate-100 bg-slate-50/60 text-center text-[11px] font-semibold text-slate-500">
        ${['จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส', 'อา'].map((wd) => `<div class="py-2.5">${wd}</div>`).join('')}
      </div>
      <div class="grid grid-cols-7 divide-x divide-y divide-slate-100">
        ${cells
          .map((dateStr) => {
            if (!dateStr) return '<div class="min-h-[104px] bg-slate-50/40"></div>';
            const dayNum = Number(dateStr.slice(-2));
            const isToday = dateStr === utils.getTodayStr();
            const dayEvents = filteredBookings
              .filter((b) => dateStr >= b.startDate && dateStr <= b.endDate)
              .sort((a, b) => a.startTime.localeCompare(b.startTime));

            return `
              <div class="min-h-[104px] p-2 flex flex-col gap-1 ${isToday ? 'bg-indigo-50/30' : 'bg-white'}">
                <div class="flex items-center justify-between">
                  <button type="button" data-cal-jump-day="${dateStr}" class="w-6 h-6 rounded-full text-xs font-semibold tabular-nums flex items-center justify-center transition-colors ${
              isToday ? 'bg-indigo-600 text-white' : 'text-slate-700 hover:bg-slate-100'
            }" title="ดูตารางรายวัน">${dayNum}</button>
                  <button type="button" data-cal-add-day="${dateStr}" class="text-[10px] text-slate-400 hover:text-indigo-600 px-1 rounded">+</button>
                </div>
                <div class="space-y-1">
                  ${dayEvents
                    .slice(0, 3)
                    .map(
                      (b) => `
                    <button type="button" data-open-booking="${escapeHtml(b.id)}" class="w-full text-left px-1.5 py-1 rounded text-[10px] truncate transition-colors ${
                        b.status === 'approved'
                          ? 'bg-emerald-50 text-emerald-900 hover:bg-emerald-100'
                          : 'bg-amber-50 text-amber-900 hover:bg-amber-100'
                      }">
                      <span class="font-semibold tabular-nums">${escapeHtml(b.startTime)}</span> ${escapeHtml(b.title)}
                    </button>
                  `
                    )
                    .join('')}
                  ${
                    dayEvents.length > 3
                      ? `<button type="button" data-cal-jump-day="${dateStr}" class="text-[10px] font-medium text-indigo-600 hover:underline pl-1">+${
                          dayEvents.length - 3
                        } รายการ</button>`
                      : ''
                  }
                </div>
              </div>
            `;
          })
          .join('')}
      </div>
    `;

    navCtrl.querySelector('#cal-room-filter')?.addEventListener('change', (e) => {
      ms.calendarRoomId = e.target.value;
      renderMeetingsScheduleTab(tabBody, pageContainer);
    });
    navCtrl.querySelector('#cal-prev')?.addEventListener('click', () => {
      const prev = new Date(year, month - 2, 1, 12, 0, 0);
      ms.monthCursor = `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, '0')}`;
      renderMeetingsScheduleTab(tabBody, pageContainer);
    });
    navCtrl.querySelector('#cal-next')?.addEventListener('click', () => {
      const next = new Date(year, month, 1, 12, 0, 0);
      ms.monthCursor = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}`;
      renderMeetingsScheduleTab(tabBody, pageContainer);
    });

    boardEl.querySelectorAll('[data-open-booking]').forEach((btn) => {
      btn.addEventListener('click', () => openBookingDrawer(btn.dataset.openBooking));
    });
    boardEl.querySelectorAll('[data-cal-jump-day]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ms.selectedDate = btn.dataset.calJumpDay;
        ms.scheduleMode = 'day';
        renderMeetingsScheduleTab(tabBody, pageContainer);
      });
    });
    boardEl.querySelectorAll('[data-cal-add-day]').forEach((btn) => {
      btn.addEventListener('click', () => {
        openBookingModal({
          roomId: ms.calendarRoomId !== 'all' ? ms.calendarRoomId : undefined,
          startDate: btn.dataset.calAddDay,
          endDate: btn.dataset.calAddDay,
        });
      });
    });
  }

  function renderMeetingsBookingsTab(tabBody, pageContainer) {
    const bookings = store.getBookings();
    const currentUser = store.getCurrentUser();
    const ms = viewState.meetings;
    const q = ms.bookingSearch.trim().toLowerCase();

    const myApprovalCount = bookings.filter(
      (b) => b.status === 'pending' && store.canApproveBooking(b, currentUser)
    ).length;

    const filtered = bookings.filter((b) => {
      const room = store.getRoomById(b.roomId);
      let matchFilter = true;
      if (ms.bookingFilter === 'mine') matchFilter = b.requesterId === currentUser.id;
      else if (ms.bookingFilter === 'my_approvals')
        matchFilter = b.status === 'pending' && store.canApproveBooking(b, currentUser);
      else if (ms.bookingFilter !== 'all') matchFilter = b.status === ms.bookingFilter;

      const matchQuery =
        !q ||
        b.id.toLowerCase().includes(q) ||
        b.title.toLowerCase().includes(q) ||
        b.requesterName.toLowerCase().includes(q) ||
        (room?.name || '').toLowerCase().includes(q);

      return matchFilter && matchQuery;
    });

    tabBody.innerHTML = `
      <div class="bg-white rounded-2xl border border-slate-200/80 shadow-soft overflow-hidden">
        <div class="p-4 border-b border-slate-100 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div class="flex flex-wrap items-center gap-1.5">
            ${[
              { id: 'all', label: 'ทั้งหมด' },
              { id: 'mine', label: 'การจองของฉัน' },
              { id: 'my_approvals', label: `รอฉันอนุมัติ (${myApprovalCount})` },
              { id: 'pending', label: 'รออนุมัติ' },
              { id: 'approved', label: 'อนุมัติแล้ว' },
              { id: 'rejected', label: 'ไม่อนุมัติ' },
              { id: 'cancelled', label: 'ยกเลิกแล้ว' },
            ]
              .map(
                (f) => `
              <button type="button" data-bk-filter="${f.id}" class="px-3 py-1.5 rounded-xl text-xs font-medium transition-colors ${
                  ms.bookingFilter === f.id ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
                }">${escapeHtml(f.label)}</button>
            `
              )
              .join('')}
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <div class="relative w-full sm:w-64">
              <span class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">${icon('search', 'w-4 h-4')}</span>
              <input id="mtg-bookings-search" value="${escapeHtml(ms.bookingSearch)}" placeholder="ค้นหารหัส หัวข้อ ห้อง หรือผู้จอง..." class="${inputCls()} pl-9" />
            </div>
            <button type="button" id="mtg-export-csv" class="${btnSecondaryCls()}">${icon('download', 'w-3.5 h-3.5')} Export CSV</button>
          </div>
        </div>

        ${
          filtered.length === 0
            ? ui.emptyState({
                iconName: 'calendar',
                title: 'ไม่พบรายการจองตามเงื่อนไข',
                description: 'ลองเปลี่ยนตัวกรองสถานะ หรือสร้างคำขอจองห้องประชุมใหม่',
                actionHtml: `<button type="button" id="empty-new-booking" class="${btnPrimaryCls()}">${icon('plus', 'w-3.5 h-3.5')} จองห้องประชุม</button>`,
              })
            : `
          <div class="overflow-x-auto">
            <table class="w-full text-left border-collapse">
              <thead>
                <tr class="border-b border-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-400 bg-slate-50/60">
                  <th class="py-3 px-5">รหัส & หัวข้อประชุม</th>
                  <th class="py-3 px-4">ห้องประชุม</th>
                  <th class="py-3 px-4">วัน-เวลาที่จอง</th>
                  <th class="py-3 px-4">Option เสริม</th>
                  <th class="py-3 px-4">ผู้จอง / ผู้อนุมัติ</th>
                  <th class="py-3 px-4">สถานะ</th>
                  <th class="py-3 px-5 text-right">จัดการ</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100 text-xs">
                ${filtered
                  .map((b) => {
                    const room = store.getRoomById(b.roomId);
                    const canApprove = b.status === 'pending' && store.canApproveBooking(b, currentUser);
                    const canCancel =
                      (b.status === 'pending' || b.status === 'approved') &&
                      store.canCancelBooking(b, currentUser);
                    const statusReason =
                      b.status === 'rejected'
                        ? b.decisionReason
                        : b.status === 'cancelled'
                        ? b.cancelReason
                        : '';
                    return `
                    <tr class="hover:bg-slate-50/70 transition-colors">
                      <td class="py-3.5 px-5 align-top">
                        <div class="font-mono text-[11px] text-slate-400">${escapeHtml(b.id)}</div>
                        <div class="font-semibold text-slate-900 mt-0.5">${escapeHtml(b.title)}</div>
                        ${
                          b.additionalNotes
                            ? `<p class="text-[11px] text-slate-500 mt-0.5 max-w-xs truncate" title="${escapeHtml(b.additionalNotes)}">หมายเหตุ: ${escapeHtml(b.additionalNotes)}</p>`
                            : ''
                        }
                      </td>
                      <td class="py-3.5 px-4 align-top">
                        <div class="font-medium text-slate-900">${escapeHtml(room?.name || b.roomId)}</div>
                        <div class="text-[11px] text-slate-400">${escapeHtml(room?.location || '')} • ${b.attendees} คน</div>
                      </td>
                      <td class="py-3.5 px-4 align-top tabular-nums">
                        <div class="font-medium text-slate-800">${escapeHtml(utils.formatDateRangeThai(b.startDate, b.endDate))}</div>
                        <div class="text-[11px] text-slate-500">${escapeHtml(b.startTime)} - ${escapeHtml(b.endTime)} น.</div>
                      </td>
                      <td class="py-3.5 px-4 align-top">${renderBookingOptionsTags(b.options, 2)}</td>
                      <td class="py-3.5 px-4 align-top">
                        <div class="text-slate-800 font-medium">${escapeHtml(b.requesterName)}</div>
                        <div class="text-[11px] text-slate-400">ผู้อนุมัติ: ${escapeHtml(b.approverName)}</div>
                      </td>
                      <td class="py-3.5 px-4 align-top">
                        <div>${ui.bookingBadge(b.status)}</div>
                        ${
                          statusReason
                            ? `<p class="mt-1 text-[11px] text-slate-500 max-w-[180px] truncate" title="${escapeHtml(statusReason)}">${escapeHtml(statusReason)}</p>`
                            : ''
                        }
                      </td>
                      <td class="py-3.5 px-5 align-top text-right">
                        <div class="inline-flex flex-wrap justify-end items-center gap-1">
                          ${
                            canApprove
                              ? `
                            <button type="button" data-quick-approve="${escapeHtml(b.id)}" class="px-2 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-[11px] font-medium transition-colors">อนุมัติ</button>
                            <button type="button" data-quick-reject="${escapeHtml(b.id)}" class="px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-medium transition-colors">ไม่อนุมัติ</button>
                          `
                              : ''
                          }
                          ${
                            canCancel
                              ? `<button type="button" data-quick-cancel="${escapeHtml(b.id)}" class="px-2 py-1 rounded-lg border border-slate-200 hover:border-rose-300 hover:text-rose-600 text-slate-600 text-[11px] font-medium transition-colors">ยกเลิก</button>`
                              : ''
                          }
                          <button type="button" data-view-booking="${escapeHtml(b.id)}" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium text-slate-700 hover:bg-slate-100 transition-colors">
                            ${icon('eye', 'w-3.5 h-3.5')} ประวัติ
                          </button>
                        </div>
                      </td>
                    </tr>
                  `;
                  })
                  .join('')}
              </tbody>
            </table>
          </div>
        `
        }
      </div>
    `;

    tabBody.querySelector('#empty-new-booking')?.addEventListener('click', () => openBookingModal());
    tabBody.querySelectorAll('[data-bk-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ms.bookingFilter = btn.dataset.bkFilter;
        renderMeetingsBookingsTab(tabBody, pageContainer);
      });
    });

    const searchInput = tabBody.querySelector('#mtg-bookings-search');
    searchInput?.addEventListener('input', (e) => {
      ms.bookingSearch = e.target.value;
      renderMeetingsBookingsTab(tabBody, pageContainer);
      const el = tabBody.querySelector('#mtg-bookings-search');
      el?.focus();
      el?.setSelectionRange(el.value.length, el.value.length);
    });

    tabBody.querySelector('#mtg-export-csv')?.addEventListener('click', () => {
      const headers = ['BookingID', 'Title', 'Room', 'StartDate', 'EndDate', 'Time', 'Attendees', 'Options', 'Requester', 'Approver', 'Status', 'Reason'];
      const rows = filtered.map((b) => {
        const rm = store.getRoomById(b.roomId);
        return [
          b.id,
          b.title,
          rm?.name || b.roomId,
          b.startDate,
          b.endDate,
          `${b.startTime}-${b.endTime}`,
          b.attendees,
          (b.options || []).join('; '),
          b.requesterName,
          b.approverName,
          b.status,
          b.cancelReason || b.decisionReason || '',
        ]
          .map((v) => `"${String(v).replace(/"/g, '""')}"`)
          .join(',');
      });
      downloadFile('meeting-bookings-export.csv', '\uFEFF' + [headers.join(','), ...rows].join('\n'), 'text/csv;charset=utf-8;');
      ui.toast(`ส่งออกรายงานการจอง ${filtered.length} รายการแล้ว`);
    });

    tabBody.querySelectorAll('[data-view-booking]').forEach((btn) => {
      btn.addEventListener('click', () => openBookingDrawer(btn.dataset.viewBooking));
    });

    tabBody.querySelectorAll('[data-quick-approve]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const b = store.getBookingById(btn.dataset.quickApprove);
        if (!b) return;
        openReasonActionModal({
          title: `อนุมัติคำขอ ${b.id}`,
          subtitle: `${b.title} (${utils.formatDateRangeThai(b.startDate, b.endDate)})`,
          label: 'หมายเหตุการอนุมัติ (ไม่บังคับ)',
          presets: ['อนุมัติตามคำขอ เตรียมอุปกรณ์พร้อมใช้งาน'],
          confirmLabel: 'ยืนยันอนุมัติ',
          danger: false,
          required: false,
          onConfirm(note) {
            store.approveMeetingBooking(b.id, note);
            ui.toast(`อนุมัติคำขอ ${b.id} แล้ว`);
          },
        });
      });
    });

    tabBody.querySelectorAll('[data-quick-reject]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const b = store.getBookingById(btn.dataset.quickReject);
        if (!b) return;
        openReasonActionModal({
          title: `ไม่อนุมัติคำขอ ${b.id}`,
          subtitle: b.title,
          label: 'เหตุผลที่ไม่อนุมัติ *',
          presets: ['ห้องมีภารกิจเร่งด่วนของผู้บริหาร', 'ช่วงเวลาหรืออุปกรณ์ไม่สอดคล้องกับห้อง'],
          confirmLabel: 'ยืนยันไม่อนุมัติ',
          danger: true,
          required: true,
          onConfirm(reason) {
            store.rejectMeetingBooking(b.id, reason);
            ui.toast(`ไม่อนุมัติคำขอ ${b.id} แล้ว`);
          },
        });
      });
    });

    tabBody.querySelectorAll('[data-quick-cancel]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const b = store.getBookingById(btn.dataset.quickCancel);
        if (!b) return;
        openReasonActionModal({
          title: `ยกเลิกการจอง ${b.id}`,
          subtitle: b.title,
          label: 'เหตุผลการยกเลิก *',
          presets: ['เลื่อนกำหนดการประชุม', 'เปลี่ยนสถานที่ประชุม', 'ผู้ดูแลจำเป็นต้องใช้ห้องด่วน'],
          confirmLabel: 'ยืนยันยกเลิก',
          danger: true,
          required: true,
          onConfirm(reason) {
            store.cancelMeetingBooking(b.id, reason);
            ui.toast(`ยกเลิกการจอง ${b.id} แล้ว`);
          },
        });
      });
    });
  }

  function renderMeetingsRoomsTab(tabBody, pageContainer) {
    const state = store.getState();
    const rooms = store.getRooms();
    const perms = store.getPermissions();
    const ms = viewState.meetings;
    const q = ms.roomSearch.trim().toLowerCase();

    const filtered = rooms.filter(
      (r) =>
        !q ||
        r.name.toLowerCase().includes(q) ||
        r.code.toLowerCase().includes(q) ||
        r.location.toLowerCase().includes(q)
    );

    const getApproverName = (approverId) =>
      state.users.find((u) => u.id === approverId)?.name || 'ผู้ดูแลระบบ';

    tabBody.innerHTML = `
      <div class="bg-white rounded-2xl border border-slate-200/80 shadow-soft overflow-hidden">
        <div class="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div class="flex items-center gap-2">
            <div class="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200/60">
              <button type="button" data-room-view="grid" class="p-1.5 rounded-lg ${ms.roomView === 'grid' ? 'bg-white text-slate-900 shadow-soft' : 'text-slate-500'}">${icon('grid', 'w-3.5 h-3.5')}</button>
              <button type="button" data-room-view="table" class="p-1.5 rounded-lg ${ms.roomView === 'table' ? 'bg-white text-slate-900 shadow-soft' : 'text-slate-500'}">${icon('list', 'w-3.5 h-3.5')}</button>
            </div>
            <span class="text-xs text-slate-500">ทั้งหมด ${filtered.length} ห้อง</span>
          </div>

          <div class="relative w-full sm:w-72">
            <span class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">${icon('search', 'w-4 h-4')}</span>
            <input id="mtg-rooms-search" value="${escapeHtml(ms.roomSearch)}" placeholder="ค้นหาชื่อห้อง รหัส หรือชั้น..." class="${inputCls()} pl-9" />
          </div>
        </div>

        ${
          filtered.length === 0
            ? ui.emptyState({
                iconName: 'calendar',
                title: 'ไม่พบห้องประชุมที่ค้นหา',
                description: 'ลองเปลี่ยนคำค้นหาหรือเพิ่มห้องประชุมใหม่',
              })
            : ms.roomView === 'grid'
            ? `
          <div class="p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
            ${filtered
              .map(
                (r) => `
              <div class="p-5 rounded-2xl border border-slate-200/80 hover:border-slate-300 transition-all flex flex-col justify-between gap-4 bg-white">
                <div class="space-y-2.5">
                  <div class="flex items-start justify-between gap-2">
                    <div>
                      <span class="text-[11px] font-mono text-slate-400">${escapeHtml(r.code)}</span>
                      <h3 class="text-base font-semibold text-slate-900">${escapeHtml(r.name)}</h3>
                    </div>
                    ${ui.badge(r.status)}
                  </div>
                  <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                    <span class="inline-flex items-center gap-1">${icon('mapPin', 'w-3.5 h-3.5 text-slate-400')} ${escapeHtml(r.location)}</span>
                    <span class="inline-flex items-center gap-1 tabular-nums">${icon('users', 'w-3.5 h-3.5 text-slate-400')} ความจุ ${r.capacity} ที่นั่ง</span>
                  </div>
                  <p class="text-xs text-slate-500">ผู้รับผิดชอบอนุมัติ: <strong class="text-slate-800">${escapeHtml(getApproverName(r.approverId))}</strong></p>
                  ${r.description ? `<p class="text-xs text-slate-400">${escapeHtml(r.description)}</p>` : ''}
                  ${
                    r.equipment?.length
                      ? `<div class="flex flex-wrap gap-1 pt-1">${r.equipment
                          .map((eq) => `<span class="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[11px]">${escapeHtml(eq)}</span>`)
                          .join('')}</div>`
                      : ''
                  }
                </div>

                <div class="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <div class="flex items-center gap-1.5">
                    <button type="button" data-room-schedule="${escapeHtml(r.id)}" class="${btnSecondaryCls()} px-3 py-1.5">ดูตาราง</button>
                    ${
                      r.status === 'available'
                        ? `<button type="button" data-room-book="${escapeHtml(r.id)}" class="${btnPrimaryCls()} px-3 py-1.5">จองห้องนี้</button>`
                        : ''
                    }
                  </div>
                  ${
                    perms.canManageRooms
                      ? `
                    <div class="flex items-center gap-1">
                      <button type="button" data-room-toggle="${escapeHtml(r.id)}" class="px-2.5 py-1.5 rounded-lg text-[11px] font-medium text-slate-600 hover:bg-slate-100" title="สลับสถานะพร้อมใช้งาน">
                        ${r.status === 'available' ? 'ปิดปรับปรุง' : 'เปิดใช้งาน'}
                      </button>
                      <button type="button" data-room-edit="${escapeHtml(r.id)}" class="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100">${icon('edit', 'w-3.5 h-3.5')}</button>
                      ${
                        perms.canDelete
                          ? `<button type="button" data-room-del="${escapeHtml(r.id)}" class="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50">${icon('trash', 'w-3.5 h-3.5')}</button>`
                          : ''
                      }
                    </div>
                  `
                      : ''
                  }
                </div>
              </div>
            `
              )
              .join('')}
          </div>
        `
            : `
          <div class="overflow-x-auto">
            <table class="w-full text-left border-collapse">
              <thead>
                <tr class="border-b border-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-400 bg-slate-50/60">
                  <th class="py-3 px-5">รหัส</th>
                  <th class="py-3 px-4">ชื่อห้อง</th>
                  <th class="py-3 px-4">สถานที่ / ชั้น</th>
                  <th class="py-3 px-4 text-right">ความจุ</th>
                  <th class="py-3 px-4">ผู้รับผิดชอบอนุมัติ</th>
                  <th class="py-3 px-4">สถานะ</th>
                  <th class="py-3 px-5 text-right">จัดการ</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100 text-xs">
                ${filtered
                  .map(
                    (r) => `
                  <tr class="hover:bg-slate-50/70 transition-colors">
                    <td class="py-3.5 px-5 font-mono text-[11px] text-slate-500">${escapeHtml(r.code)}</td>
                    <td class="py-3.5 px-4 font-semibold text-slate-900">${escapeHtml(r.name)}</td>
                    <td class="py-3.5 px-4 text-slate-600">${escapeHtml(r.location)}</td>
                    <td class="py-3.5 px-4 text-right tabular-nums text-slate-700">${r.capacity} ที่นั่ง</td>
                    <td class="py-3.5 px-4 text-slate-700">${escapeHtml(getApproverName(r.approverId))}</td>
                    <td class="py-3.5 px-4">${ui.badge(r.status)}</td>
                    <td class="py-3.5 px-5 text-right">
                      <div class="inline-flex items-center gap-1">
                        ${
                          r.status === 'available'
                            ? `<button type="button" data-room-book="${escapeHtml(r.id)}" class="px-2.5 py-1 rounded-lg bg-slate-900 text-white text-[11px] font-medium">จอง</button>`
                            : ''
                        }
                        ${
                          perms.canManageRooms
                            ? `<button type="button" data-room-edit="${escapeHtml(r.id)}" class="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100">${icon('edit', 'w-3.5 h-3.5')}</button>`
                            : ''
                        }
                        ${
                          perms.canDelete
                            ? `<button type="button" data-room-del="${escapeHtml(r.id)}" class="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50">${icon('trash', 'w-3.5 h-3.5')}</button>`
                            : ''
                        }
                      </div>
                    </td>
                  </tr>
                `
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
        `
        }
      </div>
    `;

    tabBody.querySelectorAll('[data-room-view]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ms.roomView = btn.dataset.roomView;
        renderMeetingsRoomsTab(tabBody, pageContainer);
      });
    });

    const searchInput = tabBody.querySelector('#mtg-rooms-search');
    searchInput?.addEventListener('input', (e) => {
      ms.roomSearch = e.target.value;
      renderMeetingsRoomsTab(tabBody, pageContainer);
      const el = tabBody.querySelector('#mtg-rooms-search');
      el?.focus();
      el?.setSelectionRange(el.value.length, el.value.length);
    });

    tabBody.querySelectorAll('[data-room-schedule]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ms.calendarRoomId = btn.dataset.roomSchedule;
        ms.scheduleMode = 'month';
        ms.tab = 'schedule';
        BO.pages.meetings(pageContainer);
      });
    });

    tabBody.querySelectorAll('[data-room-book]').forEach((btn) => {
      btn.addEventListener('click', () => openBookingModal({ roomId: btn.dataset.roomBook }));
    });

    tabBody.querySelectorAll('[data-room-edit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const rm = store.getRoomById(btn.dataset.roomEdit);
        if (rm) openRoomModal(rm);
      });
    });

    tabBody.querySelectorAll('[data-room-toggle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const rm = store.getRoomById(btn.dataset.roomToggle);
        if (!rm) return;
        const nextStatus = rm.status === 'available' ? 'maintenance' : 'available';
        try {
          store.toggleRoomStatus(rm.id, nextStatus);
          ui.toast(`เปลี่ยนสถานะห้อง ${rm.name} เป็น ${nextStatus === 'available' ? 'พร้อมใช้งาน' : 'ปิดปรับปรุง'} แล้ว`);
        } catch (err) {
          ui.toast(err.message || 'ไม่สามารถเปลี่ยนสถานะห้องได้', 'error');
        }
      });
    });

    tabBody.querySelectorAll('[data-room-del]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const rm = store.getRoomById(btn.dataset.roomDel);
        if (!rm) return;
        ui.confirm({
          title: 'ลบห้องประชุม',
          message: `ต้องการลบห้อง "${rm.name}" (${rm.code}) ออกจากระบบใช่หรือไม่?`,
          onConfirm() {
            try {
              store.deleteRoom(rm.id);
              ui.toast(`ลบห้อง ${rm.name} แล้ว`);
            } catch (err) {
              ui.toast(err.message || 'ไม่สามารถลบห้องได้', 'error');
            }
          },
        });
      });
    });
  }
})(window.BackOffice);
