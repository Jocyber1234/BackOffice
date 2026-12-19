/**
 * Municipal Vehicles & Fleet Booking Module
 * ระบบจองรถราชการเทศบาล: จัดการรถส่วนกลาง/เฉพาะกิจ, พนักงานขับรถ, คำขอใช้รถ, อนุมัติ และบันทึกเลขไมล์
 */
window.BackOffice = window.BackOffice || {};

(function (BO) {
  const { ui, icon, utils } = BO;
  const { escapeHtml } = utils;

  const STORAGE_KEY = 'backoffice_municipal_vehicles_v1';

  const DEPARTMENTS = [
    'สำนักปลัดเทศบาล',
    'กองคลัง',
    'กองช่าง',
    'กองสาธารณสุขและสิ่งแวดล้อม',
    'กองการศึกษา',
    'กองสวัสดิการสังคม',
    'งานป้องกันและบรรเทาสาธารณภัย',
  ];

  const MISSION_TYPES = [
    'ปฏิบัติราชการในเขตเทศบาล',
    'ประชุม/อบรมต่างอำเภอ-จังหวัด',
    'ตรวจงานภาคสนาม / โครงการ',
    'ภารกิจฉุกเฉิน / สาธารณภัย',
    'รับ-ส่งผู้บริหาร / แขกเทศบาล',
  ];

  const DRIVERS = [
    'นายสมศักดิ์ ขับดี',
    'นายวิชัย ปลอดภัย',
    'นายประเสริฐ ชำนาญทาง',
    'นายมานะ ใจเย็น',
    'พนักงานขับรถสำรอง / ขับเอง',
  ];

  const DEFAULT_DATA = {
    vehicles: [
      {
        id: 'MUN-01',
        name: 'Toyota Commuter (รถตู้ส่วนกลาง)',
        plate: 'นข 1001',
        type: 'รถตู้',
        seats: 12,
        unit: 'สำนักปลัดเทศบาล',
        driver: 'นายสมศักดิ์ ขับดี',
        mileage: 84520,
        status: 'available',
      },
      {
        id: 'MUN-02',
        name: 'Toyota Camry (รถประจำตำแหน่ง)',
        plate: 'กข 99',
        type: 'รถเก๋งผู้บริหาร',
        seats: 4,
        unit: 'สำนักปลัดเทศบาล',
        driver: 'นายวิชัย ปลอดภัย',
        mileage: 41200,
        status: 'in_use',
      },
      {
        id: 'MUN-03',
        name: 'Isuzu D-Max 4x4 (ตรวจงาน)',
        plate: 'บฉ 2045',
        type: 'รถกระบะ',
        seats: 4,
        unit: 'กองช่าง',
        driver: 'นายประเสริฐ ชำนาญทาง',
        mileage: 112340,
        status: 'available',
      },
      {
        id: 'MUN-04',
        name: 'Hino รถบรรทุกน้ำเอนกประสงค์',
        plate: '80-4512',
        type: 'รถบรรทุกน้ำ',
        seats: 3,
        unit: 'งานป้องกันฯ',
        driver: 'นายมานะ ใจเย็น',
        mileage: 65890,
        status: 'available',
      },
      {
        id: 'MUN-05',
        name: 'Ford Ranger (รถกู้ชีพ/กู้ภัย)',
        plate: 'กฉ 1669',
        type: 'รถกู้ชีพ',
        seats: 4,
        unit: 'งานป้องกันฯ',
        driver: 'นายมานะ ใจเย็น',
        mileage: 53400,
        status: 'maintenance',
      },
    ],
    bookings: [
      {
        id: 'MVB-101',
        vehicleId: 'MUN-02',
        requester: 'นายกเทศมนตรี / เลขานุการ',
        department: 'สำนักปลัดเทศบาล',
        missionType: 'รับ-ส่งผู้บริหาร / แขกเทศบาล',
        destination: 'ศาลากลางจังหวัด (ประชุมหัวหน้าส่วนราชการ)',
        passengers: 2,
        driver: 'นายวิชัย ปลอดภัย',
        date: new Date().toISOString().slice(0, 10),
        timeRange: '08:30 - 12:00',
        startMileage: 41200,
        endMileage: null,
        status: 'in_trip',
        createdAt: new Date().toISOString(),
      },
      {
        id: 'MVB-102',
        vehicleId: 'MUN-01',
        requester: 'นางสาววิภาดา สุขสันต์',
        department: 'กองสวัสดิการสังคม',
        missionType: 'ปฏิบัติราชการในเขตเทศบาล',
        destination: 'ชุมชนตลาดเก่า (ลงพื้นที่สำรวจผู้สูงอายุ)',
        passengers: 6,
        driver: 'นายสมศักดิ์ ขับดี',
        date: new Date().toISOString().slice(0, 10),
        timeRange: '13:00 - 16:30',
        startMileage: null,
        endMileage: null,
        status: 'pending',
        createdAt: new Date().toISOString(),
      },
    ],
  };

  let filterStatus = 'all';
  let searchQuery = '';

  function loadData() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    return JSON.parse(JSON.stringify(DEFAULT_DATA));
  }

  function saveData(data) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (_) {}
  }

  function statusBadge(status) {
    const map = {
      available: { label: 'ว่างพร้อมใช้', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
      in_use: { label: 'กำลังปฏิบัติภารกิจ', cls: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
      maintenance: { label: 'ซ่อมบำรุง', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
      pending: { label: 'รออนุมัติ', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
      approved: { label: 'อนุมัติแล้ว', cls: 'bg-sky-50 text-sky-700 border-sky-200' },
      in_trip: { label: 'กำลังเดินทาง', cls: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
      completed: { label: 'เสร็จสิ้นภารกิจ', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
      rejected: { label: 'ไม่อนุมัติ', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
      cancelled: { label: 'ยกเลิก', cls: 'bg-slate-100 text-slate-500 border-slate-200' },
    };
    const item = map[status] || { label: status, cls: 'bg-slate-100 text-slate-600 border-slate-200' };
    return `<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${item.cls}">${escapeHtml(item.label)}</span>`;
  }

  function openBookingModal(onDone) {
    const data = loadData();
    const usableCars = data.vehicles.filter((v) => v.status !== 'maintenance');
    const today = new Date().toISOString().slice(0, 10);

    ui.openModal({
      title: 'แบบฟอร์มขออนุญาตใช้รถยนต์ส่วนกลางเทศบาล',
      subtitle: 'ระบุรายละเอียดภารกิจ กอง/สำนัก และพนักงานขับรถ',
      maxWidth: 'max-w-xl',
      bodyHtml: `
        <form id="mun-booking-form" class="space-y-4">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-medium text-slate-700 mb-1">เลือกรถราชการ</label>
              <select name="vehicleId" required class="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:border-indigo-500">
                ${usableCars
                  .map(
                    (v) =>
                      `<option value="${escapeHtml(v.id)}">${escapeHtml(v.name)} (${escapeHtml(v.plate)}) — ${v.seats} ที่นั่ง</option>`
                  )
                  .join('')}
              </select>
            </div>
            <div>
              <label class="block text-xs font-medium text-slate-700 mb-1">พนักงานขับรถ</label>
              <select name="driver" required class="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:border-indigo-500">
                ${DRIVERS.map((d) => `<option value="${escapeHtml(d)}">${escapeHtml(d)}</option>`).join('')}
              </select>
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-medium text-slate-700 mb-1">ผู้ขอใช้รถ (ชื่อ-สกุล / ตำแหน่ง)</label>
              <input name="requester" required placeholder="เช่น นายสมชาย ใจดี" class="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:border-indigo-500" />
            </div>
            <div>
              <label class="block text-xs font-medium text-slate-700 mb-1">กอง / สำนัก</label>
              <select name="department" required class="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:border-indigo-500">
                ${DEPARTMENTS.map((dep) => `<option value="${escapeHtml(dep)}">${escapeHtml(dep)}</option>`).join('')}
              </select>
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div class="sm:col-span-2">
              <label class="block text-xs font-medium text-slate-700 mb-1">ประเภทภารกิจ</label>
              <select name="missionType" required class="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:border-indigo-500">
                ${MISSION_TYPES.map((m) => `<option value="${escapeHtml(m)}">${escapeHtml(m)}</option>`).join('')}
              </select>
            </div>
            <div>
              <label class="block text-xs font-medium text-slate-700 mb-1">จำนวนผู้โดยสาร (คน)</label>
              <input type="number" name="passengers" min="1" max="20" value="2" required class="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:border-indigo-500" />
            </div>
          </div>

          <div>
            <label class="block text-xs font-medium text-slate-700 mb-1">สถานที่ไปราชการ / รายละเอียดภารกิจ</label>
            <input name="destination" required placeholder="เช่น ตรวจงานก่อสร้างถนน ซอย 5 หมู่ที่ 2" class="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:border-indigo-500" />
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-medium text-slate-700 mb-1">วันที่ขอใช้รถ</label>
              <input type="date" name="date" value="${today}" required class="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:border-indigo-500" />
            </div>
            <div>
              <label class="block text-xs font-medium text-slate-700 mb-1">ช่วงเวลา</label>
              <input name="timeRange" value="08:30 - 16:30" required placeholder="08:30 - 16:30" class="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:border-indigo-500" />
            </div>
          </div>

          <div class="flex justify-end gap-2 pt-2">
            <button type="button" data-close-modal class="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl">ยกเลิก</button>
            <button type="submit" class="px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-xl">ส่งคำขอใช้รถ</button>
          </div>
        </form>
      `,
      onMount(root) {
        const form = root.querySelector('#mun-booking-form');
        root.querySelector('[data-close-modal]')?.addEventListener('click', () => ui.closeModal());
        form.addEventListener('submit', (e) => {
          e.preventDefault();
          const fd = new FormData(form);
          const current = loadData();
          const nextNum = 101 + current.bookings.length;
          current.bookings.unshift({
            id: `MVB-${nextNum}`,
            vehicleId: String(fd.get('vehicleId')),
            driver: String(fd.get('driver')),
            requester: String(fd.get('requester')).trim(),
            department: String(fd.get('department')),
            missionType: String(fd.get('missionType')),
            passengers: Number(fd.get('passengers')) || 1,
            destination: String(fd.get('destination')).trim(),
            date: String(fd.get('date')),
            timeRange: String(fd.get('timeRange')).trim(),
            startMileage: null,
            endMileage: null,
            status: 'pending',
            createdAt: new Date().toISOString(),
          });
          saveData(current);
          ui.closeModal();
          ui.toast('บันทึกคำขอใช้รถราชการเรียบร้อยแล้ว', 'success');
          if (onDone) onDone();
        });
      },
    });
  }

  function openMileageModal(bookingId, mode, onDone) {
    const data = loadData();
    const booking = data.bookings.find((b) => b.id === bookingId);
    if (!booking) return;
    const car = data.vehicles.find((v) => v.id === booking.vehicleId);
    const currentMileage = car ? car.mileage : 0;
    const isStart = mode === 'start';

    ui.openModal({
      title: isStart ? 'บันทึกเลขไมล์ออกเดินทาง' : 'บันทึกเลขไมล์กลับ / คืนรถ',
      subtitle: `${car ? `${car.name} (${car.plate})` : booking.vehicleId} · ${booking.destination}`,
      maxWidth: 'max-w-md',
      bodyHtml: `
        <form id="mileage-form" class="space-y-4">
          <div>
            <label class="block text-xs font-medium text-slate-700 mb-1">
              ${isStart ? 'เลขไมล์เริ่มต้น (กม.)' : `เลขไมล์สิ้นสุด (กม.) — ออกเดินทางที่ ${(booking.startMileage || currentMileage).toLocaleString()} กม.`}
            </label>
            <input type="number" name="mileage" min="${isStart ? currentMileage : booking.startMileage || currentMileage}" value="${isStart ? currentMileage : (booking.startMileage || currentMileage) + 15}" required class="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:border-indigo-500" />
          </div>
          <div class="flex justify-end gap-2 pt-2">
            <button type="button" data-close-modal class="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl">ยกเลิก</button>
            <button type="submit" class="px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-xl">${isStart ? 'ยืนยันออกเดินทาง' : 'ยืนยันคืนรถ'}</button>
          </div>
        </form>
      `,
      onMount(root) {
        root.querySelector('[data-close-modal]')?.addEventListener('click', () => ui.closeModal());
        root.querySelector('#mileage-form').addEventListener('submit', (e) => {
          e.preventDefault();
          const val = Number(new FormData(e.target).get('mileage'));
          const latest = loadData();
          const targetBooking = latest.bookings.find((b) => b.id === bookingId);
          const targetCar = latest.vehicles.find((v) => v.id === targetBooking?.vehicleId);
          if (!targetBooking) return;

          if (isStart) {
            targetBooking.startMileage = val;
            targetBooking.status = 'in_trip';
            if (targetCar) {
              targetCar.status = 'in_use';
              targetCar.mileage = val;
            }
            ui.toast('บันทึกออกเดินทางและอัปเดตสถานะรถแล้ว', 'info');
          } else {
            targetBooking.endMileage = val;
            targetBooking.status = 'completed';
            if (targetCar) {
              targetCar.status = 'available';
              targetCar.mileage = val;
            }
            ui.toast('บันทึกคืนรถเรียบร้อยแล้ว', 'success');
          }
          saveData(latest);
          ui.closeModal();
          if (onDone) onDone();
        });
      },
    });
  }

  function renderModule() {
    const data = loadData();
    const availableCount = data.vehicles.filter((v) => v.status === 'available').length;
    const inUseCount = data.vehicles.filter((v) => v.status === 'in_use').length;
    const pendingCount = data.bookings.filter((b) => b.status === 'pending').length;

    const q = searchQuery.trim().toLowerCase();
    const filteredBookings = data.bookings.filter((b) => {
      if (filterStatus !== 'all' && b.status !== filterStatus) return false;
      if (!q) return true;
      const car = data.vehicles.find((v) => v.id === b.vehicleId);
      const text = [b.id, b.requester, b.department, b.destination, b.driver, car?.name, car?.plate]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return text.includes(q);
    });

    return `
      <div class="space-y-6">
        <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 class="text-xl font-semibold text-slate-900 tracking-tight">ระบบจองรถราชการเทศบาล</h1>
            <p class="text-sm text-slate-500 mt-0.5">บริหารจัดการรถส่วนกลาง รถเฉพาะกิจ พนักงานขับรถ การอนุมัติ และบันทึกเลขไมล์</p>
          </div>
          <button id="btn-new-mun-booking" class="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-xl shadow-soft transition-colors">
            ${icon('plus', 'w-4 h-4')}
            <span>ขอใช้รถราชการ</span>
          </button>
        </div>

        <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div class="bg-white border border-slate-200 rounded-2xl p-5 shadow-card">
            <p class="text-xs font-medium text-slate-500">รถราชการทั้งหมด</p>
            <p class="text-2xl font-semibold text-slate-900 mt-1">${data.vehicles.length} คัน</p>
          </div>
          <div class="bg-white border border-slate-200 rounded-2xl p-5 shadow-card">
            <p class="text-xs font-medium text-slate-500">ว่างพร้อมใช้งาน</p>
            <p class="text-2xl font-semibold text-emerald-600 mt-1">${availableCount} คัน</p>
          </div>
          <div class="bg-white border border-slate-200 rounded-2xl p-5 shadow-card">
            <p class="text-xs font-medium text-slate-500">กำลังปฏิบัติภารกิจ</p>
            <p class="text-2xl font-semibold text-indigo-600 mt-1">${inUseCount} คัน</p>
          </div>
          <div class="bg-white border border-slate-200 rounded-2xl p-5 shadow-card">
            <p class="text-xs font-medium text-slate-500">คำขอรออนุมัติ</p>
            <p class="text-2xl font-semibold text-amber-600 mt-1">${pendingCount} รายการ</p>
          </div>
        </div>

        <div class="bg-white border border-slate-200 rounded-2xl shadow-card overflow-hidden">
          <div class="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <h2 class="text-sm font-semibold text-slate-900">รายการรถในสังกัดเทศบาล</h2>
            <span class="text-xs text-slate-400">คลิกปุ่มสถานะเพื่อสลับซ่อมบำรุง/พร้อมใช้</span>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 p-5">
            ${data.vehicles
              .map(
                (v) => `
              <div class="border border-slate-200 rounded-xl p-4 flex flex-col justify-between gap-3 hover:border-slate-300 transition-colors">
                <div>
                  <div class="flex items-start justify-between gap-2">
                    <span class="text-xs font-mono text-slate-400">${escapeHtml(v.id)} · ${escapeHtml(v.unit)}</span>
                    ${statusBadge(v.status)}
                  </div>
                  <p class="text-sm font-semibold text-slate-900 mt-2">${escapeHtml(v.name)}</p>
                  <p class="text-xs text-slate-500 mt-0.5">ทะเบียน ${escapeHtml(v.plate)} · ${escapeHtml(v.type)} (${v.seats} ที่นั่ง)</p>
                </div>
                <div class="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                  <span>คนขับ: ${escapeHtml(v.driver)}</span>
                  <div class="flex items-center gap-2">
                    <span class="font-mono">${Number(v.mileage).toLocaleString()} กม.</span>
                    ${
                      v.status !== 'in_use'
                        ? `<button data-toggle-maint="${escapeHtml(v.id)}" class="px-2 py-0.5 rounded-md border border-slate-200 hover:bg-slate-50 text-[11px] text-slate-600">${v.status === 'maintenance' ? 'เปิดใช้งาน' : 'ซ่อมบำรุง'}</button>`
                        : ''
                    }
                  </div>
                </div>
              </div>
            `
              )
              .join('')}
          </div>
        </div>

        <div class="bg-white border border-slate-200 rounded-2xl shadow-card overflow-hidden">
          <div class="px-5 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <h2 class="text-sm font-semibold text-slate-900">ทะเบียนคำขอใช้รถราชการและบันทึกการเดินทาง</h2>
            <div class="flex flex-wrap items-center gap-2">
              <input id="mun-car-search" type="search" value="${escapeHtml(searchQuery)}" placeholder="ค้นหาผู้ขอ, กอง, ทะเบียน, ภารกิจ..." class="px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500" />
              <select id="mun-car-filter" class="px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500">
                <option value="all" ${filterStatus === 'all' ? 'selected' : ''}>ทุกสถานะ</option>
                <option value="pending" ${filterStatus === 'pending' ? 'selected' : ''}>รออนุมัติ</option>
                <option value="approved" ${filterStatus === 'approved' ? 'selected' : ''}>อนุมัติแล้ว</option>
                <option value="in_trip" ${filterStatus === 'in_trip' ? 'selected' : ''}>กำลังเดินทาง</option>
                <option value="completed" ${filterStatus === 'completed' ? 'selected' : ''}>เสร็จสิ้นภารกิจ</option>
              </select>
            </div>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full text-left border-collapse">
              <thead>
                <tr class="border-b border-slate-100 bg-slate-50/60 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th class="py-3 px-4">รหัส</th>
                  <th class="py-3 px-4">รถ / คนขับ</th>
                  <th class="py-3 px-4">ผู้ขอ / กอง-สำนัก</th>
                  <th class="py-3 px-4">ภารกิจและจุดหมาย</th>
                  <th class="py-3 px-4">วัน-เวลา / ไมล์</th>
                  <th class="py-3 px-4">สถานะ</th>
                  <th class="py-3 px-4 text-right">จัดการ</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100 text-sm">
                ${
                  filteredBookings.length === 0
                    ? `<tr><td colspan="7" class="py-8 text-center text-xs text-slate-400">ไม่พบรายการคำขอใช้รถที่ตรงกับเงื่อนไข</td></tr>`
                    : filteredBookings
                        .map((b) => {
                          const car = data.vehicles.find((v) => v.id === b.vehicleId);
                          const mileageText =
                            b.startMileage != null
                              ? `${b.startMileage.toLocaleString()}${b.endMileage != null ? ` → ${b.endMileage.toLocaleString()} กม.` : ' กม. (ออก)'}`
                              : '-';
                          return `
                    <tr class="hover:bg-slate-50/70">
                      <td class="py-3 px-4 font-mono text-xs text-slate-600">${escapeHtml(b.id)}</td>
                      <td class="py-3 px-4">
                        <div class="font-medium text-slate-900">${escapeHtml(car ? car.name : b.vehicleId)}</div>
                        <div class="text-xs text-slate-400">${escapeHtml(car ? car.plate : '')} · ${escapeHtml(b.driver || '-')}</div>
                      </td>
                      <td class="py-3 px-4">
                        <div class="text-slate-900">${escapeHtml(b.requester)}</div>
                        <div class="text-xs text-slate-400">${escapeHtml(b.department)} (${b.passengers || 1} คน)</div>
                      </td>
                      <td class="py-3 px-4">
                        <div class="text-slate-800">${escapeHtml(b.destination)}</div>
                        <div class="text-xs text-slate-400">${escapeHtml(b.missionType || '')}</div>
                      </td>
                      <td class="py-3 px-4 text-xs text-slate-600">
                        <div>${escapeHtml(b.date)} (${escapeHtml(b.timeRange)})</div>
                        <div class="text-slate-400 font-mono mt-0.5">${escapeHtml(mileageText)}</div>
                      </td>
                      <td class="py-3 px-4">${statusBadge(b.status)}</td>
                      <td class="py-3 px-4 text-right space-x-1 whitespace-nowrap">
                        ${
                          b.status === 'pending'
                            ? `<button data-mun-action="approve" data-id="${escapeHtml(b.id)}" class="px-2.5 py-1 text-xs font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-lg">อนุมัติ</button>
                               <button data-mun-action="reject" data-id="${escapeHtml(b.id)}" class="px-2.5 py-1 text-xs font-medium text-rose-600 bg-rose-50 hover:bg-rose-100 rounded-lg">ไม่อนุมัติ</button>`
                            : ''
                        }
                        ${
                          b.status === 'approved'
                            ? `<button data-mun-action="start_trip" data-id="${escapeHtml(b.id)}" class="px-2.5 py-1 text-xs font-medium text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-lg">ออกเดินทาง</button>`
                            : ''
                        }
                        ${
                          b.status === 'in_trip'
                            ? `<button data-mun-action="end_trip" data-id="${escapeHtml(b.id)}" class="px-2.5 py-1 text-xs font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-lg">คืนรถ/จบภารกิจ</button>`
                            : ''
                        }
                        ${
                          b.status === 'pending' || b.status === 'approved'
                            ? `<button data-mun-action="cancel" data-id="${escapeHtml(b.id)}" class="px-2.5 py-1 text-xs font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg">ยกเลิก</button>`
                            : ''
                        }
                      </td>
                    </tr>
                  `;
                        })
                        .join('')
                }
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  function bindEvents(rerender) {
    document.getElementById('btn-new-mun-booking')?.addEventListener('click', () => {
      openBookingModal(rerender);
    });

    document.getElementById('mun-car-filter')?.addEventListener('change', (e) => {
      filterStatus = e.target.value;
      rerender();
    });

    document.getElementById('mun-car-search')?.addEventListener('input', (e) => {
      searchQuery = e.target.value;
      rerender();
    });

    document.querySelectorAll('[data-toggle-maint]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-toggle-maint');
        const data = loadData();
        const car = data.vehicles.find((v) => v.id === id);
        if (!car || car.status === 'in_use') return;
        car.status = car.status === 'maintenance' ? 'available' : 'maintenance';
        saveData(data);
        ui.toast(`อัปเดตสถานะรถ ${car.plate} เรียบร้อย`, 'info');
        rerender();
      });
    });

    document.querySelectorAll('[data-mun-action]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-id');
        const action = btn.getAttribute('data-mun-action');
        if (action === 'start_trip') return openMileageModal(id, 'start', rerender);
        if (action === 'end_trip') return openMileageModal(id, 'end', rerender);

        const data = loadData();
        const target = data.bookings.find((b) => b.id === id);
        if (!target) return;
        const map = { approve: 'approved', reject: 'rejected', cancel: 'cancelled' };
        target.status = map[action] || target.status;
        saveData(data);
        ui.toast('อัปเดตสถานะคำขอใช้รถแล้ว', 'info');
        rerender();
      });
    });
  }

  BO.pages = BO.pages || {};
  BO.pages.vehicles = function () {
    const rerender = () => {
      const main = document.querySelector('main');
      if (main) {
        main.innerHTML = `<div class="max-w-7xl mx-auto">${renderModule()}</div>`;
        bindEvents(rerender);
      }
    };
    setTimeout(() => bindEvents(rerender), 0);
    return renderModule();
  };
})(window.BackOffice);
