/**
 * Centralized state store with localStorage persistence, seed data,
 * RBAC permission helpers, audit logging, and CSV/JSON export utilities.
 */
window.BackOffice = window.BackOffice || {};

(function (BO) {
  const STORAGE_KEY = 'backoffice_state_v1';

  const ROLE_PERMISSIONS = {
    Admin: {
      canCreate: true,
      canEdit: true,
      canDelete: true,
      canManageUsers: true,
      canManageSettings: true,
      canManageRooms: true,
      canApproveAnyBooking: true,
      canCancelAnyBooking: true,
    },
    Manager: {
      canCreate: true,
      canEdit: true,
      canDelete: false,
      canManageUsers: false,
      canManageSettings: false,
      canManageRooms: true,
      canApproveAnyBooking: false,
      canCancelAnyBooking: true,
    },
    Staff: {
      canCreate: true,
      canEdit: false,
      canDelete: false,
      canManageUsers: false,
      canManageSettings: false,
      canManageRooms: false,
      canApproveAnyBooking: false,
      canCancelAnyBooking: false,
    },
  };

  function toLocalDateStr(date = new Date()) {
    const d = date instanceof Date ? date : new Date(date);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function parseLocalDate(dateStr) {
    const [y, m, d] = String(dateStr || '').split('-').map(Number);
    if (!y || !m || !d) return null;
    return new Date(y, m - 1, d, 12, 0, 0, 0);
  }

  function addDays(dateStr, delta) {
    const base = parseLocalDate(dateStr) || new Date();
    base.setDate(base.getDate() + Number(delta || 0));
    return toLocalDateStr(base);
  }

  function enumerateDateRange(startDate, endDate, maxDays = 31) {
    const start = parseLocalDate(startDate);
    const end = parseLocalDate(endDate);
    if (!start || !end || start > end) return { dates: [], invalid: true, truncated: false };
    const dates = [];
    const cur = new Date(start.getTime());
    while (cur <= end) {
      if (dates.length >= maxDays) {
        return { dates, invalid: false, truncated: true };
      }
      dates.push(toLocalDateStr(cur));
      cur.setDate(cur.getDate() + 1);
    }
    return { dates, invalid: false, truncated: false };
  }

  function timeToMinutes(hhmm) {
    const [h, m] = String(hhmm || '').split(':').map(Number);
    if (Number.isNaN(h) || Number.isNaN(m)) return -1;
    return h * 60 + m;
  }

  function formatThaiDate(dateStr, includeYear = true) {
    const d = parseLocalDate(dateStr);
    if (!d) return '-';
    return d.toLocaleDateString('th-TH', {
      day: 'numeric',
      month: 'short',
      ...(includeYear ? { year: '2-digit' } : {}),
    });
  }

  function formatThaiDateFull(dateStr) {
    const d = parseLocalDate(dateStr);
    if (!d) return '-';
    return d.toLocaleDateString('th-TH', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: '2-digit',
    });
  }

  function formatDateRangeThai(startDate, endDate) {
    const { dates } = enumerateDateRange(startDate, endDate || startDate, 60);
    const totalDays = dates.length || 1;
    if (!endDate || startDate === endDate) {
      return `${formatThaiDate(startDate)} (1 วัน)`;
    }
    const s = parseLocalDate(startDate);
    const e = parseLocalDate(endDate);
    if (s && e && s.getMonth() === e.getMonth() && s.getFullYear() === e.getFullYear()) {
      return `${s.getDate()} - ${formatThaiDate(endDate)} (${totalDays} วัน)`;
    }
    return `${formatThaiDate(startDate)} - ${formatThaiDate(endDate)} (${totalDays} วัน)`;
  }

  const TODAY_STR = toLocalDateStr(new Date());

  BO.constants = {
    BOOKING_OPTIONS: [
      { id: 'projector', label: 'Projector / จอแสดงผล', hint: 'พร้อมสาย HDMI / USB-C' },
      { id: 'microphone', label: 'ไมโครโฟน / ระบบเสียง', hint: 'ไมค์ไร้สายและชุดลำโพง' },
      { id: 'catering', label: 'อาหาร / เครื่องดื่ม', hint: 'Coffee Break หรือชุดอาหารว่าง' },
      { id: 'videoConf', label: 'ชุด Video Conference', hint: 'กล้องประชุมทางไกล + ไมค์ห้อง' },
      { id: 'whiteboard', label: 'Whiteboard / Flipchart', hint: 'พร้อมปากกาและอุปกรณ์เขียน' },
      { id: 'itSupport', label: 'เจ้าหน้าที่ IT / โสตฯ', hint: 'เตรียมระบบก่อนเริ่ม 15 นาที' },
    ],
    SSO_PROVIDERS: [
      { id: 'mock-oidc', name: 'Atelier Corp IdP (Mock OIDC)', protocol: 'OIDC / OAuth 2.0' },
      { id: 'azure-entra', name: 'Microsoft Entra ID', protocol: 'OIDC / OAuth 2.0' },
      { id: 'google-workspace', name: 'Google Workspace SSO', protocol: 'OIDC / OAuth 2.0' },
      { id: 'okta-saml', name: 'Okta Enterprise SAML', protocol: 'SAML 2.0' },
    ],
    MEETING_TIME_SLOTS: (() => {
      const slots = [];
      for (let h = 8; h <= 20; h++) {
        slots.push(`${String(h).padStart(2, '0')}:00`);
        if (h < 20) slots.push(`${String(h).padStart(2, '0')}:30`);
      }
      return slots;
    })(),
  };

  const DEFAULT_SEED = {
    session: {
      authenticated: true,
      currentUserId: 'USR-001',
      sso: {
        verified: false,
        provider: 'mock-oidc',
        protocol: 'OIDC',
        subject: null,
        email: null,
        name: null,
        employeeId: null,
        department: null,
        verifiedAt: null,
        expiresAt: null,
        tokenId: null,
        claims: null,
      },
    },
    settings: {
      orgName: 'Atelier Commerce',
      tagline: 'Operations & Inventory Console',
      currency: 'THB',
      vatRate: 7,
      lowStockThreshold: 10,
      supportEmail: 'ops@atelier.co.th',
      sso: {
        adapterMode: 'mock',
        providerId: 'mock-oidc',
        providerName: 'Atelier Corp IdP (Mock OIDC)',
        issuerUrl: 'https://sso.atelier.co.th/realms/backoffice',
        clientId: 'backoffice-meeting-web',
        redirectUri: 'https://backoffice.atelier.co.th/auth/sso/callback',
        scopes: 'openid profile email department',
        samlEntryPoint: 'https://idp.atelier.co.th/saml2/idp/SSOService',
        samlEntityId: 'urn:atelier:backoffice:sp',
        requireSsoForMeetings: true,
      },
    },
    users: [
      {
        id: 'USR-001',
        name: 'ณัฐพล วงศ์สุวรรณ',
        email: 'nattapol@atelier.co.th',
        role: 'Admin',
        department: 'Executive Ops',
        employeeId: 'EMP-1001',
        status: 'active',
        lastActive: '2026-12-05T12:10:00',
      },
      {
        id: 'USR-002',
        name: 'พิมพ์ชนก รัตนากร',
        email: 'pimchanok@atelier.co.th',
        role: 'Manager',
        department: 'Order Fulfillment',
        employeeId: 'EMP-1002',
        status: 'active',
        lastActive: '2026-12-05T11:42:00',
      },
      {
        id: 'USR-003',
        name: 'ธนากร ศรีสมบัติ',
        email: 'thanakorn@atelier.co.th',
        role: 'Staff',
        department: 'Warehouse',
        employeeId: 'EMP-1003',
        status: 'active',
        lastActive: '2026-12-05T10:15:00',
      },
      {
        id: 'USR-004',
        name: 'อรุณี เมธากุล',
        email: 'arunee@atelier.co.th',
        role: 'Manager',
        department: 'Catalog & Pricing',
        employeeId: 'EMP-1004',
        status: 'active',
        lastActive: '2026-12-04T17:30:00',
      },
      {
        id: 'USR-005',
        name: 'ภาคิน เจริญสุข',
        email: 'pakin@atelier.co.th',
        role: 'Staff',
        department: 'Customer Care',
        employeeId: 'EMP-1005',
        status: 'suspended',
        lastActive: '2026-11-28T09:20:00',
      },
    ],
    meetingRooms: [
      {
        id: 'RM-01',
        code: 'HQ-12A',
        name: 'Atelier Boardroom',
        location: 'อาคาร HQ • ชั้น 12 โซน North',
        capacity: 16,
        approverId: 'USR-001',
        status: 'available',
        equipment: ['4K Dual Display', 'Video Conference', 'Smart Whiteboard'],
        description: 'ห้องประชุมผู้บริหารรองรับประชุมทางไกลและบอร์ดบริหาร',
        updatedAt: `${TODAY_STR}T08:00:00`,
      },
      {
        id: 'RM-02',
        code: 'HQ-10B',
        name: 'Glass Studio A',
        location: 'อาคาร HQ • ชั้น 10 โซน East',
        capacity: 8,
        approverId: 'USR-002',
        status: 'available',
        equipment: ['65" Wireless TV', 'Glass Whiteboard'],
        description: 'ห้องประชุมทีมขนาดกลาง เหมาะกับ Design Sprint และ Weekly Sync',
        updatedAt: `${TODAY_STR}T08:00:00`,
      },
      {
        id: 'RM-03',
        code: 'ANX-03T',
        name: 'Townhall Lounge',
        location: 'อาคาร Annex • ชั้น 3 โซนกลาง',
        capacity: 30,
        approverId: 'USR-004',
        status: 'available',
        equipment: ['Laser Projector', 'PA Sound System', 'Stage Mic'],
        description: 'ห้องสัมมนาและ Workshop ขนาดใหญ่ จัดรูปแบบโต๊ะได้ยืดหยุ่น',
        updatedAt: `${TODAY_STR}T08:00:00`,
      },
      {
        id: 'RM-04',
        code: 'HQ-10Q',
        name: 'Focus Pod 04',
        location: 'อาคาร HQ • ชั้น 10 โซน Quiet',
        capacity: 4,
        approverId: 'USR-002',
        status: 'maintenance',
        equipment: ['27" USB-C Monitor', 'Acoustic Booth'],
        description: 'ปิดปรับปรุงระบบระบายอากาศและติดตั้งกล้องประชุมใหม่',
        updatedAt: `${TODAY_STR}T08:00:00`,
      },
    ],
    meetingBookings: [
      {
        id: 'MTG-2026-001',
        roomId: 'RM-01',
        title: 'Q4 Executive Strategy & Budget Review',
        requesterId: 'USR-002',
        requesterName: 'พิมพ์ชนก รัตนากร',
        requesterEmail: 'pimchanok@atelier.co.th',
        requesterDept: 'Order Fulfillment',
        approverId: 'USR-001',
        approverName: 'ณัฐพล วงศ์สุวรรณ',
        startDate: TODAY_STR,
        endDate: TODAY_STR,
        startTime: '09:30',
        endTime: '11:30',
        attendees: 12,
        options: ['projector', 'catering'],
        additionalNotes: 'ขอชุด Coffee Break 12 ชุด และน้ำดื่มสำหรับผู้บริหาร',
        status: 'approved',
        decisionReason: 'อนุมัติเรียบร้อย ประสานแม่บ้านเตรียมเครื่องดื่มเวลา 09:15 น.',
        cancelReason: '',
        cancelledByRole: '',
        ssoVerifiedAt: `${TODAY_STR}T08:15:00`,
        createdAt: `${TODAY_STR}T08:15:00`,
        updatedAt: `${TODAY_STR}T08:40:00`,
        timeline: [
          {
            id: 'TL-001-1',
            step: 'submitted',
            status: 'pending',
            label: 'ส่งคำขอจองห้องประชุม',
            actorId: 'USR-002',
            actorName: 'พิมพ์ชนก รัตนากร',
            actorRole: 'ผู้ขอจอง',
            note: `จองวันที่ ${formatThaiDate(TODAY_STR)} เวลา 09:30 - 11:30 น. (ยืนยันตัวตนผ่าน SSO)`,
            timestamp: `${TODAY_STR}T08:15:00`,
          },
          {
            id: 'TL-001-2',
            step: 'awaiting_approval',
            status: 'pending',
            label: 'ส่งคำขอให้ผู้รับผิดชอบพิจารณา',
            actorId: 'USR-001',
            actorName: 'ณัฐพล วงศ์สุวรรณ',
            actorRole: 'ผู้รับผิดชอบอนุมัติ',
            note: 'รอพิจารณาโดย ณัฐพล วงศ์สุวรรณ (Atelier Boardroom)',
            timestamp: `${TODAY_STR}T08:15:00`,
          },
          {
            id: 'TL-001-3',
            step: 'approved',
            status: 'approved',
            label: 'อนุมัติคำขอจองห้องประชุม',
            actorId: 'USR-001',
            actorName: 'ณัฐพล วงศ์สุวรรณ',
            actorRole: 'ผู้รับผิดชอบอนุมัติ',
            note: 'อนุมัติเรียบร้อย ประสานแม่บ้านเตรียมเครื่องดื่มเวลา 09:15 น.',
            timestamp: `${TODAY_STR}T08:40:00`,
          },
        ],
      },
      {
        id: 'MTG-2026-002',
        roomId: 'RM-02',
        title: 'Design Sprint & UI Prototype Workshop',
        requesterId: 'USR-003',
        requesterName: 'ธนากร ศรีสมบัติ',
        requesterEmail: 'thanakorn@atelier.co.th',
        requesterDept: 'Warehouse',
        approverId: 'USR-002',
        approverName: 'พิมพ์ชนก รัตนากร',
        startDate: TODAY_STR,
        endDate: addDays(TODAY_STR, 2),
        startTime: '13:30',
        endTime: '16:30',
        attendees: 7,
        options: ['projector', 'whiteboard'],
        additionalNotes: 'ขอปลั๊กพ่วง 2 ชุดสำหรับทีม Product & Engineering',
        status: 'pending',
        decisionReason: '',
        cancelReason: '',
        cancelledByRole: '',
        ssoVerifiedAt: `${TODAY_STR}T09:05:00`,
        createdAt: `${TODAY_STR}T09:05:00`,
        updatedAt: `${TODAY_STR}T09:05:00`,
        timeline: [
          {
            id: 'TL-002-1',
            step: 'submitted',
            status: 'pending',
            label: 'ส่งคำขอจองห้องประชุม',
            actorId: 'USR-003',
            actorName: 'ธนากร ศรีสมบัติ',
            actorRole: 'ผู้ขอจอง',
            note: `จองต่อเนื่อง 3 วัน (${formatDateRangeThai(TODAY_STR, addDays(TODAY_STR, 2))}) เวลา 13:30 - 16:30 น.`,
            timestamp: `${TODAY_STR}T09:05:00`,
          },
          {
            id: 'TL-002-2',
            step: 'awaiting_approval',
            status: 'pending',
            label: 'ส่งคำขอเข้าสู่คิวรออนุมัติ',
            actorId: 'USR-002',
            actorName: 'พิมพ์ชนก รัตนากร',
            actorRole: 'ผู้รับผิดชอบอนุมัติ',
            note: 'รอการพิจารณาจาก พิมพ์ชนก รัตนากร (Glass Studio A)',
            timestamp: `${TODAY_STR}T09:05:00`,
          },
        ],
      },
      {
        id: 'MTG-2026-003',
        roomId: 'RM-03',
        title: 'Annual Townhall & Team Alignment',
        requesterId: 'USR-001',
        requesterName: 'ณัฐพล วงศ์สุวรรณ',
        requesterEmail: 'nattapol@atelier.co.th',
        requesterDept: 'Executive Ops',
        approverId: 'USR-004',
        approverName: 'อรุณี เมธากุล',
        startDate: addDays(TODAY_STR, 1),
        endDate: addDays(TODAY_STR, 2),
        startTime: '10:00',
        endTime: '12:00',
        attendees: 25,
        options: ['projector', 'microphone', 'catering', 'itSupport'],
        additionalNotes: 'ขอไมโครโฟนไร้สาย 3 ตัว พร้อมเจ้าหน้าที่โสตฯ ทดสอบระบบเสียงล่วงหน้า',
        status: 'approved',
        decisionReason: 'อนุมัติแล้ว ทีมโสตฯ และแม่บ้านรับทราบรายการอุปกรณ์ครบถ้วน',
        cancelReason: '',
        cancelledByRole: '',
        ssoVerifiedAt: `${addDays(TODAY_STR, -1)}T15:00:00`,
        createdAt: `${addDays(TODAY_STR, -1)}T15:00:00`,
        updatedAt: `${addDays(TODAY_STR, -1)}T16:10:00`,
        timeline: [
          {
            id: 'TL-003-1',
            step: 'submitted',
            status: 'pending',
            label: 'ส่งคำขอจองห้องประชุม',
            actorId: 'USR-001',
            actorName: 'ณัฐพล วงศ์สุวรรณ',
            actorRole: 'ผู้ขอจอง',
            note: `จองต่อเนื่อง 2 วัน (${formatDateRangeThai(addDays(TODAY_STR, 1), addDays(TODAY_STR, 2))}) เวลา 10:00 - 12:00 น.`,
            timestamp: `${addDays(TODAY_STR, -1)}T15:00:00`,
          },
          {
            id: 'TL-003-2',
            step: 'awaiting_approval',
            status: 'pending',
            label: 'ส่งคำขอเข้าสู่คิวรออนุมัติ',
            actorId: 'USR-004',
            actorName: 'อรุณี เมธากุล',
            actorRole: 'ผู้รับผิดชอบอนุมัติ',
            note: 'รอพิจารณาโดย อรุณี เมธากุล (Townhall Lounge)',
            timestamp: `${addDays(TODAY_STR, -1)}T15:00:00`,
          },
          {
            id: 'TL-003-3',
            step: 'approved',
            status: 'approved',
            label: 'อนุมัติคำขอจองห้องประชุม',
            actorId: 'USR-004',
            actorName: 'อรุณี เมธากุล',
            actorRole: 'ผู้รับผิดชอบอนุมัติ',
            note: 'อนุมัติแล้ว ทีมโสตฯ และแม่บ้านรับทราบรายการอุปกรณ์ครบถ้วน',
            timestamp: `${addDays(TODAY_STR, -1)}T16:10:00`,
          },
        ],
      },
      {
        id: 'MTG-2026-004',
        roomId: 'RM-02',
        title: 'Vendor Contract Renewal Sync',
        requesterId: 'USR-003',
        requesterName: 'ธนากร ศรีสมบัติ',
        requesterEmail: 'thanakorn@atelier.co.th',
        requesterDept: 'Warehouse',
        approverId: 'USR-002',
        approverName: 'พิมพ์ชนก รัตนากร',
        startDate: addDays(TODAY_STR, -1),
        endDate: addDays(TODAY_STR, -1),
        startTime: '10:00',
        endTime: '11:30',
        attendees: 6,
        options: ['videoConf'],
        additionalNotes: 'ประชุมทางไกลร่วมกับคู่ค้าภายนอก',
        status: 'rejected',
        decisionReason: 'ช่วงเวลาดังกล่าวติดซ่อมบำรุงระบบเครือข่ายชั้น 10 แนะนำจองห้อง Atelier Boardroom ชั้น 12 แทน',
        cancelReason: '',
        cancelledByRole: '',
        ssoVerifiedAt: `${addDays(TODAY_STR, -2)}T11:20:00`,
        createdAt: `${addDays(TODAY_STR, -2)}T11:20:00`,
        updatedAt: `${addDays(TODAY_STR, -2)}T14:00:00`,
        timeline: [
          {
            id: 'TL-004-1',
            step: 'submitted',
            status: 'pending',
            label: 'ส่งคำขอจองห้องประชุม',
            actorId: 'USR-003',
            actorName: 'ธนากร ศรีสมบัติ',
            actorRole: 'ผู้ขอจอง',
            note: `จองวันที่ ${formatThaiDate(addDays(TODAY_STR, -1))} เวลา 10:00 - 11:30 น.`,
            timestamp: `${addDays(TODAY_STR, -2)}T11:20:00`,
          },
          {
            id: 'TL-004-2',
            step: 'awaiting_approval',
            status: 'pending',
            label: 'ส่งคำขอเข้าสู่คิวรออนุมัติ',
            actorId: 'USR-002',
            actorName: 'พิมพ์ชนก รัตนากร',
            actorRole: 'ผู้รับผิดชอบอนุมัติ',
            note: 'รอพิจารณาโดย พิมพ์ชนก รัตนากร',
            timestamp: `${addDays(TODAY_STR, -2)}T11:20:00`,
          },
          {
            id: 'TL-004-3',
            step: 'rejected',
            status: 'rejected',
            label: 'ไม่อนุมัติคำขอจอง',
            actorId: 'USR-002',
            actorName: 'พิมพ์ชนก รัตนากร',
            actorRole: 'ผู้รับผิดชอบอนุมัติ',
            note: 'ช่วงเวลาดังกล่าวติดซ่อมบำรุงระบบเครือข่ายชั้น 10 แนะนำจองห้อง Atelier Boardroom ชั้น 12 แทน',
            timestamp: `${addDays(TODAY_STR, -2)}T14:00:00`,
          },
        ],
      },
      {
        id: 'MTG-2026-005',
        roomId: 'RM-01',
        title: 'Product Launch Readiness Review',
        requesterId: 'USR-004',
        requesterName: 'อรุณี เมธากุล',
        requesterEmail: 'arunee@atelier.co.th',
        requesterDept: 'Catalog & Pricing',
        approverId: 'USR-001',
        approverName: 'ณัฐพล วงศ์สุวรรณ',
        startDate: TODAY_STR,
        endDate: TODAY_STR,
        startTime: '14:00',
        endTime: '15:30',
        attendees: 10,
        options: ['projector'],
        additionalNotes: '',
        status: 'cancelled',
        decisionReason: 'อนุมัติล่วงหน้าเรียบร้อย',
        cancelReason: 'ผู้บริหารติดภารกิจด่วนนอกสถานที่ เลื่อนประชุมเป็นสัปดาห์หน้า',
        cancelledByRole: 'ผู้จอง',
        ssoVerifiedAt: `${addDays(TODAY_STR, -1)}T09:10:00`,
        createdAt: `${addDays(TODAY_STR, -1)}T09:10:00`,
        updatedAt: `${TODAY_STR}T10:05:00`,
        timeline: [
          {
            id: 'TL-005-1',
            step: 'submitted',
            status: 'pending',
            label: 'ส่งคำขอจองห้องประชุม',
            actorId: 'USR-004',
            actorName: 'อรุณี เมธากุล',
            actorRole: 'ผู้ขอจอง',
            note: `จองวันที่ ${formatThaiDate(TODAY_STR)} เวลา 14:00 - 15:30 น.`,
            timestamp: `${addDays(TODAY_STR, -1)}T09:10:00`,
          },
          {
            id: 'TL-005-2',
            step: 'approved',
            status: 'approved',
            label: 'อนุมัติคำขอจองห้องประชุม',
            actorId: 'USR-001',
            actorName: 'ณัฐพล วงศ์สุวรรณ',
            actorRole: 'ผู้รับผิดชอบอนุมัติ',
            note: 'อนุมัติล่วงหน้าเรียบร้อย',
            timestamp: `${addDays(TODAY_STR, -1)}T10:30:00`,
          },
          {
            id: 'TL-005-3',
            step: 'cancelled',
            status: 'cancelled',
            label: 'ยกเลิกการจอง (ผู้จอง)',
            actorId: 'USR-004',
            actorName: 'อรุณี เมธากุล',
            actorRole: 'ผู้จอง',
            note: 'ผู้บริหารติดภารกิจด่วนนอกสถานที่ เลื่อนประชุมเป็นสัปดาห์หน้า',
            timestamp: `${TODAY_STR}T10:05:00`,
          },
        ],
      },
      {
        id: 'MTG-2026-006',
        roomId: 'RM-01',
        title: 'Partner Onboarding & Training Week',
        requesterId: 'USR-003',
        requesterName: 'ธนากร ศรีสมบัติ',
        requesterEmail: 'thanakorn@atelier.co.th',
        requesterDept: 'Warehouse',
        approverId: 'USR-001',
        approverName: 'ณัฐพล วงศ์สุวรรณ',
        startDate: addDays(TODAY_STR, 3),
        endDate: addDays(TODAY_STR, 4),
        startTime: '09:00',
        endTime: '12:00',
        attendees: 14,
        options: ['projector', 'microphone', 'catering'],
        additionalNotes: 'จัดโต๊ะแบบ Classroom พร้อมชา/กาแฟช่วงเช้า',
        status: 'pending',
        decisionReason: '',
        cancelReason: '',
        cancelledByRole: '',
        ssoVerifiedAt: `${TODAY_STR}T11:30:00`,
        createdAt: `${TODAY_STR}T11:30:00`,
        updatedAt: `${TODAY_STR}T11:30:00`,
        timeline: [
          {
            id: 'TL-006-1',
            step: 'submitted',
            status: 'pending',
            label: 'ส่งคำขอจองห้องประชุม',
            actorId: 'USR-003',
            actorName: 'ธนากร ศรีสมบัติ',
            actorRole: 'ผู้ขอจอง',
            note: `จองต่อเนื่อง 2 วัน (${formatDateRangeThai(addDays(TODAY_STR, 3), addDays(TODAY_STR, 4))}) เวลา 09:00 - 12:00 น.`,
            timestamp: `${TODAY_STR}T11:30:00`,
          },
          {
            id: 'TL-006-2',
            step: 'awaiting_approval',
            status: 'pending',
            label: 'ส่งคำขอเข้าสู่คิวรออนุมัติ',
            actorId: 'USR-001',
            actorName: 'ณัฐพล วงศ์สุวรรณ',
            actorRole: 'ผู้รับผิดชอบอนุมัติ',
            note: 'รอการพิจารณาจาก ณัฐพล วงศ์สุวรรณ (Atelier Boardroom)',
            timestamp: `${TODAY_STR}T11:30:00`,
          },
        ],
      },
    ],
    products: [
      {
        id: 'PRD-101',
        sku: 'MIN-DSK-01',
        name: 'Minimalist Walnut Desk Lamp',
        category: 'Lighting',
        price: 2890,
        stock: 28,
        status: 'active',
        updatedAt: '2026-12-05T09:00:00',
      },
      {
        id: 'PRD-102',
        sku: 'CER-MUG-04',
        name: 'Matte Ceramic Pour-Over Set',
        category: 'Homeware',
        price: 1450,
        stock: 7,
        status: 'active',
        updatedAt: '2026-12-05T08:30:00',
      },
      {
        id: 'PRD-103',
        sku: 'TECH-STN-02',
        name: 'Anodized Aluminum Laptop Stand',
        category: 'Workspace',
        price: 1990,
        stock: 42,
        status: 'active',
        updatedAt: '2026-12-04T16:40:00',
      },
      {
        id: 'PRD-104',
        sku: 'LTH-TRY-07',
        name: 'Full-Grain Leather Valet Tray',
        category: 'Accessories',
        price: 1290,
        stock: 0,
        status: 'active',
        updatedAt: '2026-12-04T15:10:00',
      },
      {
        id: 'PRD-105',
        sku: 'AUD-SPK-09',
        name: 'Nordic Fabric Wireless Speaker',
        category: 'Electronics',
        price: 5490,
        stock: 5,
        status: 'active',
        updatedAt: '2026-12-03T18:20:00',
      },
      {
        id: 'PRD-106',
        sku: 'STN-NBK-12',
        name: 'Linen Hardcover Grid Notebook',
        category: 'Stationery',
        price: 590,
        stock: 64,
        status: 'active',
        updatedAt: '2026-12-03T11:05:00',
      },
    ],
    orders: [
      {
        id: 'ORD-2026-084',
        customerName: 'กิตติพงศ์ วัฒนากูล',
        customerEmail: 'kittipong@example.com',
        channel: 'Web Store',
        status: 'completed',
        paymentMethod: 'PromptPay',
        createdAt: '2026-12-05T11:20:00',
        note: 'จัดส่งช่วงบ่าย โทรแจ้งก่อนเข้าส่ง',
        items: [
          { productId: 'PRD-101', name: 'Minimalist Walnut Desk Lamp', qty: 1, price: 2890 },
          { productId: 'PRD-106', name: 'Linen Hardcover Grid Notebook', qty: 2, price: 590 },
        ],
      },
      {
        id: 'ORD-2026-083',
        customerName: 'ศิริพร ชัยชนะ',
        customerEmail: 'siriporn@example.com',
        channel: 'LINE OA',
        status: 'shipping',
        paymentMethod: 'Credit Card',
        createdAt: '2026-12-05T09:45:00',
        note: 'ห่อของขวัญแบบเรียบหรู',
        items: [
          { productId: 'PRD-105', name: 'Nordic Fabric Wireless Speaker', qty: 1, price: 5490 },
        ],
      },
      {
        id: 'ORD-2026-082',
        customerName: 'บดินทร์ เศรษฐกิจ',
        customerEmail: 'badin@example.com',
        channel: 'Web Store',
        status: 'pending',
        paymentMethod: 'Bank Transfer',
        createdAt: '2026-12-05T08:15:00',
        note: 'รอตรวจสอบสลิปโอนเงิน',
        items: [
          { productId: 'PRD-103', name: 'Anodized Aluminum Laptop Stand', qty: 2, price: 1990 },
          { productId: 'PRD-102', name: 'Matte Ceramic Pour-Over Set', qty: 1, price: 1450 },
        ],
      },
      {
        id: 'ORD-2026-081',
        customerName: 'มนัสวี ทองคำ',
        customerEmail: 'manatsawee@example.com',
        channel: 'Marketplace',
        status: 'completed',
        paymentMethod: 'Credit Card',
        createdAt: '2026-12-04T19:30:00',
        note: '',
        items: [
          { productId: 'PRD-102', name: 'Matte Ceramic Pour-Over Set', qty: 2, price: 1450 },
        ],
      },
      {
        id: 'ORD-2026-080',
        customerName: 'วรพล อินทรีย์',
        customerEmail: 'worapon@example.com',
        channel: 'Web Store',
        status: 'cancelled',
        paymentMethod: 'PromptPay',
        createdAt: '2026-12-04T14:10:00',
        note: 'ลูกค้าขอยกเลิกเพื่อเปลี่ยนที่อยู่จัดส่ง',
        items: [
          { productId: 'PRD-104', name: 'Full-Grain Leather Valet Tray', qty: 1, price: 1290 },
        ],
      },
      {
        id: 'ORD-2026-079',
        customerName: 'ชลธิชา ปัญญาวัฒน์',
        customerEmail: 'chonticha@example.com',
        channel: 'LINE OA',
        status: 'completed',
        paymentMethod: 'PromptPay',
        createdAt: '2026-12-03T16:50:00',
        note: '',
        items: [
          { productId: 'PRD-101', name: 'Minimalist Walnut Desk Lamp', qty: 2, price: 2890 },
          { productId: 'PRD-103', name: 'Anodized Aluminum Laptop Stand', qty: 1, price: 1990 },
        ],
      },
    ],
    revenueSeries: {
      '7d': [
        { label: '29 พ.ย.', revenue: 12400, orders: 5 },
        { label: '30 พ.ย.', revenue: 18900, orders: 8 },
        { label: '1 ธ.ค.', revenue: 15200, orders: 6 },
        { label: '2 ธ.ค.', revenue: 24600, orders: 10 },
        { label: '3 ธ.ค.', revenue: 21300, orders: 9 },
        { label: '4 ธ.ค.', revenue: 29400, orders: 12 },
        { label: '5 ธ.ค.', revenue: 34850, orders: 14 },
      ],
      '30d': [
        { label: 'สัปดาห์ 1', revenue: 84200, orders: 34 },
        { label: 'สัปดาห์ 2', revenue: 96500, orders: 41 },
        { label: 'สัปดาห์ 3', revenue: 112800, orders: 47 },
        { label: 'สัปดาห์ 4', revenue: 156650, orders: 64 },
      ],
      '6m': [
        { label: 'ก.ค.', revenue: 284000, orders: 112 },
        { label: 'ส.ค.', revenue: 312000, orders: 128 },
        { label: 'ก.ย.', revenue: 295000, orders: 119 },
        { label: 'ต.ค.', revenue: 368000, orders: 146 },
        { label: 'พ.ย.', revenue: 412000, orders: 168 },
        { label: 'ธ.ค.', revenue: 450150, orders: 186 },
      ],
    },
    logs: [
      {
        id: 'LOG-504',
        actor: 'ณัฐพล วงศ์สุวรรณ',
        action: 'update',
        target: 'ORD-2026-084',
        detail: 'เปลี่ยนสถานะคำสั่งซื้อเป็น สำเร็จ (Completed)',
        timestamp: '2026-12-05T11:55:00',
      },
      {
        id: 'LOG-503',
        actor: 'พิมพ์ชนก รัตนากร',
        action: 'update',
        target: 'ORD-2026-083',
        detail: 'อัปเดตสถานะจัดส่งพัสดุเป็น กำลังจัดส่ง',
        timestamp: '2026-12-05T10:20:00',
      },
      {
        id: 'LOG-502',
        actor: 'อรุณี เมธากุล',
        action: 'alert',
        target: 'PRD-104',
        detail: 'สต็อกสินค้า Full-Grain Leather Valet Tray เหลือ 0 ชิ้น',
        timestamp: '2026-12-04T15:12:00',
      },
      {
        id: 'LOG-501',
        actor: 'ณัฐพล วงศ์สุวรรณ',
        action: 'security',
        target: 'USR-005',
        detail: 'ระงับบัญชีผู้ใช้งาน ภาคิน เจริญสุข ชั่วคราว',
        timestamp: '2026-12-03T09:40:00',
      },
    ],
  };

  function cloneDeep(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function normalizeState(parsed) {
    const seed = cloneDeep(DEFAULT_SEED);
    if (!parsed || typeof parsed !== 'object') return seed;
    return {
      ...seed,
      ...parsed,
      settings: {
        ...seed.settings,
        ...(parsed.settings || {}),
        sso: { ...seed.settings.sso, ...(parsed.settings?.sso || {}) },
      },
      session: {
        ...seed.session,
        ...(parsed.session || {}),
        sso: { ...seed.session.sso, ...(parsed.session?.sso || {}) },
      },
      meetingRooms: Array.isArray(parsed.meetingRooms) ? parsed.meetingRooms : seed.meetingRooms,
      meetingBookings: Array.isArray(parsed.meetingBookings) ? parsed.meetingBookings : seed.meetingBookings,
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return cloneDeep(DEFAULT_SEED);
      return normalizeState(JSON.parse(raw));
    } catch {
      return cloneDeep(DEFAULT_SEED);
    }
  }

  let state = loadState();
  const listeners = new Set();

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      console.warn('Unable to persist state to localStorage:', err);
    }
    listeners.forEach((fn) => fn(state));
  }

  BO.store = {
    getState() {
      return state;
    },

    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },

    getCurrentUser() {
      return (
        state.users.find((u) => u.id === state.session.currentUserId) ||
        state.users[0]
      );
    },

    getPermissions() {
      const user = this.getCurrentUser();
      return ROLE_PERMISSIONS[user?.role] || ROLE_PERMISSIONS.Staff;
    },

    switchUser(userId) {
      const target = state.users.find((u) => u.id === userId);
      if (!target) return false;
      state.session.currentUserId = target.id;
      state.session.authenticated = true;
      if (state.session.sso?.verified) {
        state.session.sso = {
          ...state.session.sso,
          subject: `sso|${target.id}`,
          email: target.email,
          name: target.name,
          employeeId: target.employeeId || target.id,
          department: target.department,
        };
      }
      this.addLog('security', target.id, `สลับผู้ใช้งานเป็น ${target.name} (${target.role})`);
      saveState();
      return true;
    },

    signOut() {
      state.session.authenticated = false;
      state.session.sso = cloneDeep(DEFAULT_SEED.session.sso);
      saveState();
    },

    signIn(emailOrId) {
      const matched =
        state.users.find(
          (u) =>
            u.email.toLowerCase() === String(emailOrId).trim().toLowerCase() ||
            u.id === emailOrId
        ) || state.users[0];
      state.session.currentUserId = matched.id;
      state.session.authenticated = true;
      state.session.sso = cloneDeep(DEFAULT_SEED.session.sso);
      this.addLog('security', matched.id, `เข้าสู่ระบบด้วยสิทธิ์ ${matched.role}`);
      saveState();
      return matched;
    },

    addLog(action, target, detail) {
      const actor = this.getCurrentUser()?.name || 'System';
      const entry = {
        id: `LOG-${Date.now().toString().slice(-5)}`,
        actor,
        action,
        target,
        detail,
        timestamp: new Date().toISOString(),
      };
      state.logs.unshift(entry);
      if (state.logs.length > 100) state.logs.length = 100;
    },

    // --- Orders ---
    calcOrderTotals(items) {
      const subtotal = (items || []).reduce(
        (sum, item) => sum + Number(item.price || 0) * Number(item.qty || 0),
        0
      );
      const vatRate = Number(state.settings.vatRate || 0);
      const vat = Math.round((subtotal * vatRate) / 100);
      return { subtotal, vat, total: subtotal + vat };
    },

    createOrder(payload) {
      const nextNum = 85 + state.orders.length;
      const orderId = `ORD-2026-${String(nextNum).padStart(3, '0')}`;
      const newOrder = {
        id: orderId,
        customerName: payload.customerName.trim(),
        customerEmail: payload.customerEmail.trim(),
        channel: payload.channel || 'Web Store',
        status: payload.status || 'pending',
        paymentMethod: payload.paymentMethod || 'PromptPay',
        createdAt: new Date().toISOString(),
        note: (payload.note || '').trim(),
        items: payload.items,
      };
      state.orders.unshift(newOrder);
      this.addLog('create', orderId, `สร้างคำสั่งซื้อใหม่สำหรับ ${newOrder.customerName}`);
      saveState();
      return newOrder;
    },

    updateOrderStatus(orderId, status) {
      const order = state.orders.find((o) => o.id === orderId);
      if (!order) return null;
      order.status = status;
      this.addLog('update', orderId, `เปลี่ยนสถานะคำสั่งซื้อเป็น ${status}`);
      saveState();
      return order;
    },

    deleteOrder(orderId) {
      const idx = state.orders.findIndex((o) => o.id === orderId);
      if (idx === -1) return false;
      state.orders.splice(idx, 1);
      this.addLog('delete', orderId, `ลบคำสั่งซื้อ ${orderId}`);
      saveState();
      return true;
    },

    // --- Products ---
    upsertProduct(payload, existingId = null) {
      if (existingId) {
        const prod = state.products.find((p) => p.id === existingId);
        if (!prod) return null;
        Object.assign(prod, {
          sku: payload.sku.trim().toUpperCase(),
          name: payload.name.trim(),
          category: payload.category,
          price: Number(payload.price),
          stock: Number(payload.stock),
          status: payload.status || 'active',
          updatedAt: new Date().toISOString(),
        });
        this.addLog('update', prod.id, `แก้ไขข้อมูลสินค้า ${prod.name}`);
        saveState();
        return prod;
      }
      const newProd = {
        id: `PRD-${Math.floor(100 + Math.random() * 899)}`,
        sku: payload.sku.trim().toUpperCase(),
        name: payload.name.trim(),
        category: payload.category,
        price: Number(payload.price),
        stock: Number(payload.stock),
        status: payload.status || 'active',
        updatedAt: new Date().toISOString(),
      };
      state.products.unshift(newProd);
      this.addLog('create', newProd.id, `เพิ่มสินค้าใหม่ ${newProd.name}`);
      saveState();
      return newProd;
    },

    deleteProduct(productId) {
      const idx = state.products.findIndex((p) => p.id === productId);
      if (idx === -1) return false;
      const removed = state.products[idx];
      state.products.splice(idx, 1);
      this.addLog('delete', productId, `ลบสินค้า ${removed.name}`);
      saveState();
      return true;
    },

    // --- Users ---
    upsertUser(payload, existingId = null) {
      if (existingId) {
        const user = state.users.find((u) => u.id === existingId);
        if (!user) return null;
        Object.assign(user, {
          name: payload.name.trim(),
          email: payload.email.trim(),
          role: payload.role,
          department: payload.department.trim(),
          status: payload.status,
        });
        this.addLog('update', user.id, `อัปเดตข้อมูลผู้ใช้งาน ${user.name} (${user.role})`);
        saveState();
        return user;
      }
      const newUser = {
        id: `USR-${String(state.users.length + 1).padStart(3, '0')}`,
        name: payload.name.trim(),
        email: payload.email.trim(),
        role: payload.role,
        department: payload.department.trim() || 'Operations',
        status: payload.status || 'active',
        lastActive: new Date().toISOString(),
      };
      state.users.push(newUser);
      this.addLog('create', newUser.id, `เชิญผู้ใช้งานใหม่ ${newUser.name}`);
      saveState();
      return newUser;
    },

    toggleUserStatus(userId) {
      const user = state.users.find((u) => u.id === userId);
      if (!user) return null;
      user.status = user.status === 'active' ? 'suspended' : 'active';
      this.addLog('security', user.id, `เปลี่ยนสถานะบัญชี ${user.name} เป็น ${user.status}`);
      saveState();
      return user;
    },

    deleteUser(userId) {
      if (userId === state.session.currentUserId) return false;
      const idx = state.users.findIndex((u) => u.id === userId);
      if (idx === -1) return false;
      const removed = state.users[idx];
      state.users.splice(idx, 1);
      this.addLog('delete', userId, `ลบบัญชีผู้ใช้งาน ${removed.name}`);
      saveState();
      return true;
    },

    // --- Meeting Rooms & Booking Workflow ---
    getRooms() {
      return state.meetingRooms || [];
    },

    getRoomById(roomId) {
      return (state.meetingRooms || []).find((r) => r.id === roomId) || null;
    },

    getBookings() {
      return state.meetingBookings || [];
    },

    getBookingById(bookingId) {
      return (state.meetingBookings || []).find((b) => b.id === bookingId) || null;
    },

    getApprovers() {
      return state.users.filter((u) => u.status === 'active' && (u.role === 'Admin' || u.role === 'Manager'));
    },

    upsertRoom(payload, existingId = null) {
      const perms = this.getPermissions();
      if (!perms.canManageRooms) {
        throw new Error('สิทธิ์ปัจจุบันไม่สามารถจัดการห้องประชุมได้');
      }
      const equipment = Array.isArray(payload.equipment)
        ? payload.equipment
        : String(payload.equipment || '')
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean);

      if (existingId) {
        const room = this.getRoomById(existingId);
        if (!room) return null;
        Object.assign(room, {
          code: String(payload.code || room.code).trim().toUpperCase(),
          name: String(payload.name || '').trim(),
          location: String(payload.location || '').trim(),
          capacity: Math.max(1, Number(payload.capacity || 1)),
          approverId: payload.approverId || room.approverId,
          status: payload.status || 'available',
          equipment,
          description: String(payload.description || '').trim(),
          updatedAt: new Date().toISOString(),
        });
        this.addLog('update', room.id, `อัปเดตข้อมูลห้องประชุม ${room.name} (${room.code})`);
        saveState();
        return room;
      }

      const maxNum = (state.meetingRooms || []).reduce((max, r) => {
        const n = Number(String(r.id).split('-').pop()) || 0;
        return Math.max(max, n);
      }, 0);
      const newRoom = {
        id: `RM-${String(maxNum + 1).padStart(2, '0')}`,
        code: String(payload.code || `RM-${maxNum + 1}`).trim().toUpperCase(),
        name: String(payload.name || '').trim(),
        location: String(payload.location || '').trim(),
        capacity: Math.max(1, Number(payload.capacity || 1)),
        approverId: payload.approverId || 'USR-001',
        status: payload.status || 'available',
        equipment,
        description: String(payload.description || '').trim(),
        updatedAt: new Date().toISOString(),
      };
      state.meetingRooms.push(newRoom);
      this.addLog('create', newRoom.id, `เพิ่มห้องประชุมใหม่ ${newRoom.name} (${newRoom.location})`);
      saveState();
      return newRoom;
    },

    toggleRoomStatus(roomId, nextStatus) {
      const perms = this.getPermissions();
      if (!perms.canManageRooms) {
        throw new Error('สิทธิ์ปัจจุบันไม่สามารถเปลี่ยนสถานะห้องประชุมได้');
      }
      const room = this.getRoomById(roomId);
      if (!room) return null;
      room.status = nextStatus;
      room.updatedAt = new Date().toISOString();
      this.addLog('update', room.id, `เปลี่ยนสถานะห้อง ${room.name} เป็น ${nextStatus}`);
      saveState();
      return room;
    },

    deleteRoom(roomId) {
      const perms = this.getPermissions();
      if (!perms.canDelete) {
        throw new Error('เฉพาะ Admin เท่านั้นที่สามารถลบห้องประชุมได้');
      }
      const hasActive = (state.meetingBookings || []).some(
        (b) => b.roomId === roomId && (b.status === 'pending' || b.status === 'approved')
      );
      if (hasActive) {
        throw new Error('ไม่สามารถลบห้องที่มีรายการจองรออนุมัติหรืออนุมัติแล้วได้ กรุณายกเลิกคิวหรือปรับเป็นปิดปรับปรุงแทน');
      }
      const idx = state.meetingRooms.findIndex((r) => r.id === roomId);
      if (idx === -1) return false;
      const removed = state.meetingRooms[idx];
      state.meetingRooms.splice(idx, 1);
      this.addLog('delete', roomId, `ลบห้องประชุม ${removed.name}`);
      saveState();
      return true;
    },

    checkBookingAvailability({ roomId, startDate, endDate, startTime, endTime, attendees = 1, excludeBookingId = null, allowMaintenanceCheck = true }) {
      const room = this.getRoomById(roomId);
      if (!room) {
        return { ok: false, errorCode: 'ROOM_NOT_FOUND', message: 'ไม่พบห้องประชุมที่เลือก', room: null, totalDays: 0, dates: [], dailyStatus: [], conflicts: [] };
      }

      const range = enumerateDateRange(startDate, endDate || startDate, 31);
      if (range.invalid || range.dates.length === 0) {
        return { ok: false, errorCode: 'INVALID_DATES', message: 'วันที่สิ้นสุดต้องไม่น้อยกว่าวันที่เริ่มต้น', room, totalDays: 0, dates: [], dailyStatus: [], conflicts: [] };
      }
      if (range.truncated) {
        return { ok: false, errorCode: 'RANGE_TOO_LONG', message: 'สามารถจองต่อเนื่องได้สูงสุดครั้งละ 31 วัน', room, totalDays: range.dates.length, dates: range.dates, dailyStatus: [], conflicts: [] };
      }

      const reqStartMin = timeToMinutes(startTime);
      const reqEndMin = timeToMinutes(endTime);
      if (reqStartMin < 0 || reqEndMin < 0 || reqEndMin <= reqStartMin) {
        return { ok: false, errorCode: 'INVALID_TIME', message: 'เวลาสิ้นสุดต้องมากกว่าเวลาเริ่มต้น', room, totalDays: range.dates.length, dates: range.dates, dailyStatus: [], conflicts: [] };
      }

      const activeBookings = (state.meetingBookings || []).filter(
        (b) =>
          b.id !== excludeBookingId &&
          b.roomId === roomId &&
          (b.status === 'pending' || b.status === 'approved')
      );

      const conflictMap = new Map();
      const dailyStatus = range.dates.map((date) => {
        const dayConflicts = activeBookings.filter((b) => {
          const dateOverlaps = date >= b.startDate && date <= b.endDate;
          if (!dateOverlaps) return false;
          const bStartMin = timeToMinutes(b.startTime);
          const bEndMin = timeToMinutes(b.endTime);
          return reqStartMin < bEndMin && reqEndMin > bStartMin;
        });

        dayConflicts.forEach((c) => {
          if (!conflictMap.has(c.id)) {
            conflictMap.set(c.id, { ...c, overlappingDates: [date] });
          } else {
            conflictMap.get(c.id).overlappingDates.push(date);
          }
        });

        return {
          date,
          available: dayConflicts.length === 0,
          conflicts: dayConflicts,
        };
      });

      const conflicts = Array.from(conflictMap.values());
      const capacityExceeded = Number(attendees || 1) > Number(room.capacity || 0);

      if (allowMaintenanceCheck && room.status !== 'available') {
        const statusLabel = room.status === 'maintenance' ? 'ปิดปรับปรุงชั่วคราว' : 'งดให้บริการ';
        return {
          ok: false,
          errorCode: 'ROOM_UNAVAILABLE',
          message: `ห้อง ${room.name} อยู่ในสถานะ "${statusLabel}" ไม่สามารถจองได้`,
          room,
          totalDays: range.dates.length,
          dates: range.dates,
          dailyStatus,
          conflicts,
          capacityExceeded,
        };
      }

      if (conflicts.length > 0) {
        return {
          ok: false,
          errorCode: 'CONFLICT',
          message: `พบการจองชนกัน ${conflicts.length} รายการในช่วงวันและเวลาที่เลือก`,
          room,
          totalDays: range.dates.length,
          dates: range.dates,
          dailyStatus,
          conflicts,
          capacityExceeded,
        };
      }

      if (capacityExceeded) {
        return {
          ok: false,
          errorCode: 'CAPACITY_EXCEEDED',
          message: `จำนวนผู้เข้าร่วม (${attendees} คน) เกินความจุของห้อง (${room.capacity} ที่นั่ง)`,
          room,
          totalDays: range.dates.length,
          dates: range.dates,
          dailyStatus,
          conflicts,
          capacityExceeded: true,
        };
      }

      return {
        ok: true,
        errorCode: null,
        message:
          range.dates.length > 1
            ? `พร้อมจอง — ห้องว่างครบทั้ง ${range.dates.length} วันต่อเนื่อง`
            : 'พร้อมจอง — ห้องว่างในช่วงเวลาที่เลือก',
        room,
        totalDays: range.dates.length,
        dates: range.dates,
        dailyStatus,
        conflicts: [],
        capacityExceeded: false,
      };
    },

    findAvailableRooms({ startDate, endDate, startTime, endTime, attendees = 1 }) {
      return this.getRooms().map((room) => ({
        room,
        check: this.checkBookingAvailability({
          roomId: room.id,
          startDate,
          endDate,
          startTime,
          endTime,
          attendees,
        }),
      }));
    },

    canApproveBooking(booking, user = this.getCurrentUser()) {
      if (!booking || !user || user.status !== 'active') return false;
      const room = this.getRoomById(booking.roomId);
      return user.role === 'Admin' || (room && room.approverId === user.id) || booking.approverId === user.id;
    },

    canCancelBooking(booking, user = this.getCurrentUser()) {
      if (!booking || !user || user.status !== 'active') return false;
      const room = this.getRoomById(booking.roomId);
      return (
        booking.requesterId === user.id ||
        user.role === 'Admin' ||
        user.role === 'Manager' ||
        (room && room.approverId === user.id)
      );
    },

    createMeetingBooking(payload) {
      if (!BO.sso.isVerified()) {
        throw new Error('กรุณายืนยันตัวตนผ่านระบบ SSO ก่อนทำการจองห้องประชุม');
      }
      const user = this.getCurrentUser();
      const startDate = payload.startDate;
      const endDate = payload.endDate || payload.startDate;
      const attendees = Math.max(1, Number(payload.attendees || 1));

      const check = this.checkBookingAvailability({
        roomId: payload.roomId,
        startDate,
        endDate,
        startTime: payload.startTime,
        endTime: payload.endTime,
        attendees,
      });

      if (!check.ok) {
        throw new Error(check.message);
      }

      const room = check.room;
      const approver = state.users.find((u) => u.id === room.approverId) || state.users[0];
      const maxNum = (state.meetingBookings || []).reduce((max, b) => {
        const n = Number(String(b.id).split('-').pop()) || 0;
        return Math.max(max, n);
      }, 0);
      const bookingId = `MTG-2026-${String(maxNum + 1).padStart(3, '0')}`;
      const nowIso = new Date().toISOString();
      const options = Array.isArray(payload.options) ? payload.options : [];
      const additionalNotes = String(payload.additionalNotes || '').trim();
      const rangeLabel = formatDateRangeThai(startDate, endDate);

      const newBooking = {
        id: bookingId,
        roomId: room.id,
        title: String(payload.title || '').trim(),
        requesterId: user.id,
        requesterName: user.name,
        requesterEmail: user.email,
        requesterDept: user.department || 'Operations',
        approverId: approver.id,
        approverName: approver.name,
        startDate,
        endDate,
        startTime: payload.startTime,
        endTime: payload.endTime,
        attendees,
        options,
        additionalNotes,
        status: 'pending',
        decisionReason: '',
        cancelReason: '',
        cancelledByRole: '',
        ssoVerifiedAt: state.session.sso?.verifiedAt || nowIso,
        createdAt: nowIso,
        updatedAt: nowIso,
        timeline: [
          {
            id: `TL-${Date.now()}-1`,
            step: 'submitted',
            status: 'pending',
            label: 'ส่งคำขอจองห้องประชุม',
            actorId: user.id,
            actorName: user.name,
            actorRole: 'ผู้ขอจอง',
            note: `${rangeLabel} เวลา ${payload.startTime} - ${payload.endTime} น. (ยืนยันตัวตนผ่าน ${state.session.sso?.protocol || 'SSO'})`,
            timestamp: nowIso,
          },
          {
            id: `TL-${Date.now()}-2`,
            step: 'awaiting_approval',
            status: 'pending',
            label: 'ส่งคำขอเข้าสู่คิวรออนุมัติ',
            actorId: approver.id,
            actorName: approver.name,
            actorRole: 'ผู้รับผิดชอบอนุมัติ',
            note: `รอการพิจารณาโดย ${approver.name} (${room.name})`,
            timestamp: nowIso,
          },
        ],
      };

      state.meetingBookings.unshift(newBooking);
      this.addLog(
        'create',
        bookingId,
        `ส่งคำขอจองห้อง ${room.name} (${rangeLabel} ${payload.startTime}-${payload.endTime})`
      );
      saveState();
      return newBooking;
    },

    approveMeetingBooking(bookingId, note = '') {
      if (!BO.sso.isVerified()) {
        throw new Error('กรุณายืนยันตัวตนผ่านระบบ SSO ก่อนดำเนินการ');
      }
      const booking = this.getBookingById(bookingId);
      if (!booking) throw new Error('ไม่พบรายการจองที่ต้องการอนุมัติ');
      if (booking.status !== 'pending') {
        throw new Error('สามารถอนุมัติได้เฉพาะรายการที่อยู่ในสถานะรออนุมัติเท่านั้น');
      }
      const user = this.getCurrentUser();
      if (!this.canApproveBooking(booking, user)) {
        throw new Error(`คุณไม่มีสิทธิ์อนุมัติห้องนี้ (ผู้รับผิดชอบคือ ${booking.approverName} หรือ Admin)`);
      }

      const room = this.getRoomById(booking.roomId);
      if (!room || room.status !== 'available') {
        throw new Error('ห้องประชุมไม่ได้อยู่ในสถานะพร้อมใช้งาน');
      }

      // Ensure no other approved booking overlaps this slot
      const overlapApproved = (state.meetingBookings || []).some((b) => {
        if (b.id === booking.id || b.roomId !== booking.roomId || b.status !== 'approved') return false;
        const dateOverlaps = booking.startDate <= b.endDate && booking.endDate >= b.startDate;
        if (!dateOverlaps) return false;
        return (
          timeToMinutes(booking.startTime) < timeToMinutes(b.endTime) &&
          timeToMinutes(booking.endTime) > timeToMinutes(b.startTime)
        );
      });
      if (overlapApproved) {
        throw new Error('ไม่สามารถอนุมัติได้ เนื่องจากมีการจองอื่นที่อนุมัติแล้วในช่วงเวลาเดียวกัน');
      }

      const nowIso = new Date().toISOString();
      const actorRoleLabel =
        room.approverId === user.id ? 'ผู้รับผิดชอบอนุมัติ' : `${user.role} (ผู้อนุมัติ)`;
      const reasonText = String(note || '').trim() || 'อนุมัติการจองตามช่วงเวลาและอุปกรณ์ที่ขอ';

      booking.status = 'approved';
      booking.decisionReason = reasonText;
      booking.approvedById = user.id;
      booking.approvedByName = user.name;
      booking.approvedAt = nowIso;
      booking.updatedAt = nowIso;
      booking.timeline = booking.timeline || [];
      booking.timeline.push({
        id: `TL-${Date.now()}`,
        step: 'approved',
        status: 'approved',
        label: 'อนุมัติคำขอจองห้องประชุม',
        actorId: user.id,
        actorName: user.name,
        actorRole: actorRoleLabel,
        note: reasonText,
        timestamp: nowIso,
      });

      this.addLog('update', booking.id, `อนุมัติการจองห้อง ${room.name} (${booking.title})`);
      saveState();
      return booking;
    },

    rejectMeetingBooking(bookingId, reason) {
      if (!BO.sso.isVerified()) {
        throw new Error('กรุณายืนยันตัวตนผ่านระบบ SSO ก่อนดำเนินการ');
      }
      const booking = this.getBookingById(bookingId);
      if (!booking) throw new Error('ไม่พบรายการจองที่ต้องการปฏิเสธ');
      if (booking.status !== 'pending') {
        throw new Error('สามารถปฏิเสธได้เฉพาะรายการที่อยู่ในสถานะรออนุมัติเท่านั้น');
      }
      const user = this.getCurrentUser();
      if (!this.canApproveBooking(booking, user)) {
        throw new Error(`คุณไม่มีสิทธิ์พิจารณาห้องนี้ (ผู้รับผิดชอบคือ ${booking.approverName} หรือ Admin)`);
      }
      const cleanReason = String(reason || '').trim();
      if (!cleanReason) {
        throw new Error('กรุณาระบุเหตุผลที่ไม่อนุมัติคำขอจอง');
      }

      const room = this.getRoomById(booking.roomId);
      const nowIso = new Date().toISOString();
      const actorRoleLabel =
        room && room.approverId === user.id ? 'ผู้รับผิดชอบอนุมัติ' : `${user.role} (ผู้อนุมัติ)`;

      booking.status = 'rejected';
      booking.decisionReason = cleanReason;
      booking.rejectedById = user.id;
      booking.rejectedByName = user.name;
      booking.rejectedAt = nowIso;
      booking.updatedAt = nowIso;
      booking.timeline = booking.timeline || [];
      booking.timeline.push({
        id: `TL-${Date.now()}`,
        step: 'rejected',
        status: 'rejected',
        label: 'ไม่อนุมัติคำขอจอง',
        actorId: user.id,
        actorName: user.name,
        actorRole: actorRoleLabel,
        note: cleanReason,
        timestamp: nowIso,
      });

      this.addLog('alert', booking.id, `ไม่อนุมัติการจอง ${booking.id}: ${cleanReason}`);
      saveState();
      return booking;
    },

    cancelMeetingBooking(bookingId, reason) {
      if (!BO.sso.isVerified()) {
        throw new Error('กรุณายืนยันตัวตนผ่านระบบ SSO ก่อนดำเนินการ');
      }
      const booking = this.getBookingById(bookingId);
      if (!booking) throw new Error('ไม่พบรายการจองที่ต้องการยกเลิก');
      if (booking.status !== 'pending' && booking.status !== 'approved') {
        throw new Error('รายการนี้ถูกปิดหรือยกเลิกไปแล้ว');
      }
      const user = this.getCurrentUser();
      if (!this.canCancelBooking(booking, user)) {
        throw new Error('คุณไม่มีสิทธิ์ยกเลิกรายการจองนี้');
      }
      const cleanReason = String(reason || '').trim();
      if (!cleanReason) {
        throw new Error('กรุณาระบุเหตุผลการยกเลิกการจอง');
      }

      const nowIso = new Date().toISOString();
      const isRequester = booking.requesterId === user.id;
      const actorRoleLabel = isRequester ? 'ผู้จอง' : 'ผู้ดูแล / ผู้อนุมัติ';

      booking.status = 'cancelled';
      booking.cancelReason = cleanReason;
      booking.cancelledById = user.id;
      booking.cancelledByName = user.name;
      booking.cancelledByRole = actorRoleLabel;
      booking.cancelledAt = nowIso;
      booking.updatedAt = nowIso;
      booking.timeline = booking.timeline || [];
      booking.timeline.push({
        id: `TL-${Date.now()}`,
        step: 'cancelled',
        status: 'cancelled',
        label: `ยกเลิกการจอง (${actorRoleLabel})`,
        actorId: user.id,
        actorName: user.name,
        actorRole: actorRoleLabel,
        note: cleanReason,
        timestamp: nowIso,
      });

      this.addLog('update', booking.id, `ยกเลิกการจอง ${booking.id} โดย${actorRoleLabel}: ${cleanReason}`);
      saveState();
      return booking;
    },

    // --- Settings & Backup ---
    updateSettings(newSettings) {
      state.settings = {
        ...state.settings,
        ...newSettings,
        vatRate: Number(newSettings.vatRate),
        lowStockThreshold: Number(newSettings.lowStockThreshold),
      };
      this.addLog('update', 'SETTINGS', 'บันทึกการตั้งค่าระบบ');
      saveState();
    },

    updateSsoConfig(ssoPatch) {
      const perms = this.getPermissions();
      if (!perms.canManageSettings) {
        throw new Error('เฉพาะ Admin เท่านั้นที่แก้ไขการตั้งค่า SSO Adapter ได้');
      }
      state.settings.sso = {
        ...state.settings.sso,
        ...ssoPatch,
      };
      this.addLog('security', 'SSO_ADAPTER', `อัปเดตโหมด SSO Adapter เป็น ${state.settings.sso.adapterMode.toUpperCase()}`);
      saveState();
      return state.settings.sso;
    },

    resetDemoData() {
      state = cloneDeep(DEFAULT_SEED);
      saveState();
    },

    importBackup(jsonText) {
      const parsed = JSON.parse(jsonText);
      if (!parsed || !Array.isArray(parsed.orders) || !Array.isArray(parsed.products)) {
        throw new Error('โครงสร้างไฟล์สำรองข้อมูลไม่ถูกต้อง');
      }
      state = normalizeState(parsed);
      this.addLog('update', 'BACKUP', 'นำเข้าข้อมูลสำรองจากไฟล์ JSON');
      saveState();
    },
  };

  /**
   * Pluggable SSO Adapter Layer (Mock IdP + OAuth2/OIDC + SAML 2.0 ready)
   */
  const EXTRA_SSO_DIRECTORY = [
    {
      email: 'kanteera@atelier.co.th',
      name: 'กานต์ธีรา พัฒนากุล',
      department: 'Marketing & Brand',
      employeeId: 'EMP-2014',
      role: 'Staff',
    },
    {
      email: 'sirawat@atelier.co.th',
      name: 'สิรวิชญ์ กิจเจริญ',
      department: 'People & Workplace',
      employeeId: 'EMP-2021',
      role: 'Manager',
    },
  ];

  function createSsoTokenPayload(user, providerId) {
    const provider =
      BO.constants.SSO_PROVIDERS.find((p) => p.id === providerId) || BO.constants.SSO_PROVIDERS[0];
    const now = new Date();
    const exp = new Date(now.getTime() + 8 * 60 * 60 * 1000);
    const cfg = state.settings.sso || DEFAULT_SEED.settings.sso;
    const protocol = provider.protocol.includes('SAML') ? 'SAML 2.0' : 'OIDC';
    const tokenId = `sso_${Math.random().toString(36).slice(2, 10)}`;

    return {
      verified: true,
      provider: provider.id,
      providerName: provider.name,
      protocol,
      adapterMode: cfg.adapterMode || 'mock',
      subject: `sso|${user.id}`,
      email: user.email,
      name: user.name,
      employeeId: user.employeeId || user.id,
      department: user.department || 'Operations',
      verifiedAt: now.toISOString(),
      expiresAt: exp.toISOString(),
      tokenId,
      claims: {
        iss: cfg.issuerUrl,
        aud: cfg.clientId,
        sub: `sso|${user.id}`,
        email: user.email,
        name: user.name,
        department: user.department || 'Operations',
        employee_id: user.employeeId || user.id,
        roles: [user.role],
        amr: [protocol === 'SAML 2.0' ? 'saml' : 'oidc', 'mfa'],
        auth_time: Math.floor(now.getTime() / 1000),
        exp: Math.floor(exp.getTime() / 1000),
      },
    };
  }

  BO.sso = {
    getConfig() {
      return state.settings.sso || DEFAULT_SEED.settings.sso;
    },

    getSession() {
      return state.session.sso || DEFAULT_SEED.session.sso;
    },

    isVerified() {
      const sso = this.getSession();
      if (!state.session.authenticated || !sso?.verified) return false;
      if (sso.expiresAt && new Date(sso.expiresAt).getTime() <= Date.now()) return false;
      return true;
    },

    getDirectoryAccounts() {
      const existingByEmail = new Map(
        state.users.map((u) => [u.email.toLowerCase(), u])
      );
      const list = state.users
        .filter((u) => u.status === 'active')
        .map((u) => ({
          id: u.id,
          name: u.name,
          email: u.email,
          department: u.department,
          employeeId: u.employeeId || u.id,
          role: u.role,
          registeredInBackOffice: true,
        }));

      EXTRA_SSO_DIRECTORY.forEach((ext) => {
        if (!existingByEmail.has(ext.email.toLowerCase())) {
          list.push({
            id: null,
            ...ext,
            registeredInBackOffice: false,
          });
        }
      });
      return list;
    },

    buildProtocolPreview(protocolMode = null) {
      const cfg = this.getConfig();
      const mode = protocolMode || cfg.adapterMode || 'mock';
      const stateNonce = `st_${Math.random().toString(36).slice(2, 10)}`;
      if (mode === 'saml') {
        return {
          mode: 'saml',
          protocol: 'SAML 2.0 (SP-Initiated Redirect)',
          endpoint: cfg.samlEntryPoint,
          payload: `<samlp:AuthnRequest ID="_${stateNonce}" Version="2.0" Issuer="${cfg.samlEntityId}" AssertionConsumerServiceURL="${cfg.redirectUri}" />`,
        };
      }
      const params = new URLSearchParams({
        response_type: 'code',
        client_id: cfg.clientId,
        redirect_uri: cfg.redirectUri,
        scope: cfg.scopes,
        state: stateNonce,
        code_challenge_method: 'S256',
      });
      return {
        mode,
        protocol: mode === 'oidc' ? 'OAuth 2.0 / OIDC (PKCE)' : 'Mock OIDC Adapter (Local IdP Simulator)',
        endpoint: `${cfg.issuerUrl}/protocol/openid-connect/auth?${params.toString()}`,
        payload: null,
      };
    },

    /**
     * Unified SSO callback handler.
     * Real OIDC/SAML callbacks simply normalize IdP assertions/tokens into `claims` and call this.
     */
    completeCallback(claims) {
      const email = String(claims.email || '').trim().toLowerCase();
      if (!email) throw new Error('SSO Token ไม่มีข้อมูลอีเมล (email claim)');

      let user = state.users.find((u) => u.email.toLowerCase() === email);
      if (user && user.status === 'suspended') {
        throw new Error(`บัญชี ${user.name} ถูกระงับการใช้งานชั่วคราว ไม่สามารถเข้าสู่ระบบ SSO ได้`);
      }

      const nowIso = new Date().toISOString();
      if (!user) {
        user = {
          id: `USR-${String(state.users.length + 1).padStart(3, '0')}`,
          name: String(claims.name || email.split('@')[0]).trim(),
          email,
          role: claims.role || 'Staff',
          department: String(claims.department || 'Operations').trim(),
          employeeId: String(claims.employeeId || `EMP-${2000 + state.users.length}`).trim(),
          status: 'active',
          ssoVerified: true,
          ssoProvider: claims.providerId || 'mock-oidc',
          lastActive: nowIso,
        };
        state.users.push(user);
        BO.store.addLog('create', user.id, `ลงทะเบียนผู้ใช้งานใหม่อัตโนมัติผ่าน SSO (${user.email})`);
      } else {
        user.ssoVerified = true;
        user.ssoProvider = claims.providerId || 'mock-oidc';
        user.lastActive = nowIso;
      }

      state.session.currentUserId = user.id;
      state.session.authenticated = true;
      state.session.sso = createSsoTokenPayload(user, claims.providerId || this.getConfig().providerId);

      BO.store.addLog(
        'security',
        user.id,
        `ยืนยันตัวตนผ่าน SSO (${state.session.sso.providerName} • ${state.session.sso.protocol})`
      );
      saveState();
      return { user, sso: state.session.sso };
    },

    signInWithMockSso({ userIdOrEmail, providerId = null }) {
      const q = String(userIdOrEmail || '').trim().toLowerCase();
      const account = this.getDirectoryAccounts().find(
        (a) => (a.id && a.id.toLowerCase() === q) || a.email.toLowerCase() === q
      );
      if (!account) {
        const suspended = state.users.find(
          (u) => (u.id.toLowerCase() === q || u.email.toLowerCase() === q) && u.status === 'suspended'
        );
        if (suspended) {
          throw new Error(`บัญชี ${suspended.name} ถูกระงับการใช้งานชั่วคราว`);
        }
        throw new Error('ไม่พบบัญชีในระบบ SSO Directory กรุณาลงทะเบียนผู้ใช้ใหม่');
      }
      return this.completeCallback({
        ...account,
        providerId: providerId || this.getConfig().providerId,
      });
    },

    registerViaSso({ name, email, department, employeeId, role = 'Staff', providerId = 'mock-oidc' }) {
      const cleanEmail = String(email || '').trim().toLowerCase();
      const cleanName = String(name || '').trim();
      if (!cleanName || !cleanEmail || !cleanEmail.includes('@')) {
        throw new Error('กรุณากรอกชื่อ-นามสกุล และอีเมลองค์กรให้ครบถ้วน');
      }
      const existing = state.users.find((u) => u.email.toLowerCase() === cleanEmail);
      if (existing && existing.status === 'suspended') {
        throw new Error('อีเมลนี้ถูกระงับการใช้งานในระบบ กรุณาติดต่อผู้ดูแล');
      }
      return this.completeCallback({
        name: cleanName,
        email: cleanEmail,
        department: String(department || 'Operations').trim(),
        employeeId: String(employeeId || `EMP-${3000 + state.users.length}`).trim().toUpperCase(),
        role: existing ? existing.role : role === 'Manager' ? 'Manager' : 'Staff',
        providerId,
      });
    },

    signOutSso() {
      const user = BO.store.getCurrentUser();
      state.session.sso = cloneDeep(DEFAULT_SEED.session.sso);
      BO.store.addLog('security', user?.id || 'SSO', 'ออกจากเซสชัน SSO (ต้องยืนยันตัวตนใหม่ก่อนเข้าโมดูลห้องประชุม)');
      saveState();
    },
  };

  /**
   * Format helpers & shared status dictionaries
   */
  BO.utils = {
    toLocalDateStr,
    parseLocalDate,
    addDays,
    enumerateDateRange,
    timeToMinutes,
    formatThaiDate,
    formatThaiDateFull,
    formatDateRangeThai,
    getTodayStr() {
      return toLocalDateStr(new Date());
    },
    escapeHtml(str) {
      return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
    },

    formatCurrency(amount) {
      const currency = BO.store.getState().settings.currency || 'THB';
      return new Intl.NumberFormat('th-TH', {
        style: 'currency',
        currency,
        maximumFractionDigits: 0,
      }).format(Number(amount || 0));
    },

    formatNumber(num) {
      return new Intl.NumberFormat('th-TH').format(Number(num || 0));
    },

    formatDateTime(isoString) {
      if (!isoString) return '-';
      const d = new Date(isoString);
      return d.toLocaleString('th-TH', {
        day: '2-digit',
        month: 'short',
        year: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      });
    },

    getStockStatus(stock) {
      const threshold = Number(BO.store.getState().settings.lowStockThreshold || 10);
      if (stock <= 0) return 'out';
      if (stock <= threshold) return 'low';
      return 'in';
    },

    downloadFile(filename, content, mimeType) {
      const blob = new Blob([content], { type: mimeType });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    },
  };
})(window.BackOffice);
