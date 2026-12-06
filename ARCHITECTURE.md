# แนวทางการพัฒนาต่อและสถาปัตยกรรมระบบ (Development Roadmap)

เอกสารนี้สรุปแนวทางสำหรับนำโครงสร้าง Frontend ปัจจุบันไปพัฒนาต่อยอดสู่ระบบ Production ที่มี Backend, Database และ Authentication จริง

---

## 1. สถาปัตยกรรมปัจจุบัน (Current Client Architecture)

ระบบถูกออกแบบให้แยก Layer ชัดเจนเพื่อให้เปลี่ยนจาก `localStorage` เป็น REST/GraphQL API ได้ง่าย:

- **`store.js`**: ทำหน้าที่เป็น Single Source of Truth เก็บ State ทั้งหมด (`orders`, `products`, `users`, `meetingRooms`, `meetingBookings`, `logs`, `settings`) พร้อม `BO.sso` (Mock SSO + SSO Adapter Layer) และกระจายอัปเดตผ่าน `store.subscribe(...)`
- **`components.js`**: แยก Reusable UI Components (`ui.badge`, `ui.kpiCard`, `ui.openModal`, `ui.openDrawer`, `ui.confirm`, `ui.toast`) เพื่อลดโค้ดซ้ำซ้อน
- **`pages.js`**: รับผิดชอบเฉพาะการ Render และผูก Event ของแต่ละโมดูล โดยเรียกใช้คำสั่งจาก `store` เท่านั้น

---

## 2. แนวทางการพัฒนาต่อเป็นระยะ (Phased Roadmap)

### ระยะที่ 1: เชื่อมต่อ REST API & Database (แทนที่ `localStorage`)
สร้างไฟล์ `assets/js/api.js` สำหรับจัดการ `fetch()` พร้อมแนบ Authorization Header และเปลี่ยนเมธอดใน `store.js` ให้เรียก API แทน:

| โมดูล | Endpoint ตัวอย่าง | หน้าที่ |
| :--- | :--- | :--- |
| Auth | `POST /api/auth/login`, `POST /api/auth/refresh` | ออก JWT Access/Refresh Token |
| Orders | `GET/POST /api/orders`, `PATCH /api/orders/:id/status` | ดึง/สร้าง/เปลี่ยนสถานะออเดอร์ |
| Products | `GET/POST/PUT/DELETE /api/products` | จัดการสินค้าและตัดสต็อกฝั่ง Server (Atomic Transaction) |
| Users | `GET/POST/PUT/DELETE /api/users` | จัดการทีมงานและกำหนด Role |
| SSO Auth | `GET /api/auth/sso/login`, `POST /api/auth/sso/callback` | สลับ `BO.sso` จาก `mock` เป็น `oidc` หรือ `saml` แล้ว Normalize Claims เข้า `completeCallback()` |
| Meeting Rooms | `GET/POST/PUT/DELETE /api/meeting-rooms` | จัดการห้องประชุม สถานที่ ความจุ ผู้อนุมัติ และสถานะห้อง |
| Room Bookings | `GET/POST /api/bookings`, `POST /api/bookings/:id/approve\|reject\|cancel` | ตรวจสอบคิวชนฝั่ง Server (Locking/Exclusion Constraint) และบันทึก Timeline |
| Logs | `GET /api/audit-logs` | ดึงประวัติจาก Server (Append-only) |
| Settings | `GET/PUT /api/settings` | ตั้งค่าองค์กรและอัตราภาษี |

### ระยะที่ 2: เสริมความปลอดภัยฝั่ง Server (Security Hardening)
1. **Authentication & RBAC ฝั่ง Backend**: ห้ามเชื่อการเช็กสิทธิ์ฝั่ง Frontend เพียงอย่างเดียว ทุก Endpoint ต้องตรวจ JWT + Role Middleware
2. **Stock Concurrency**: การสร้างออเดอร์ต้องตัดสต็อกใน Database Transaction (`SELECT ... FOR UPDATE` หรือ Optimistic Locking) เพื่อป้องกันยอดติดลบเมื่อสั่งพร้อมกัน
3. **XSS Protection**: ฝั่ง Frontend ใช้ `BO.utils.escapeHtml()` ครอบทุกข้อความที่รับจากผู้ใช้แล้ว แต่ฝั่ง Backend ควรทำ Input Validation (เช่น Zod / Joi) ร่วมด้วย

### ระยะที่ 3: ฟีเจอร์เสริมสำหรับ Production
- **Pagination & Server-side Filtering**: เมื่อข้อมูลเกิน 500–1,000 รายการ ให้ย้ายการค้นหา/แบ่งหน้าไปทำที่ API (`?page=1&limit=20&q=...`)
- **อัปโหลดรูปภาพสินค้า**: เพิ่มฟิลด์ `imageUrl` เชื่อมต่อกับ Object Storage (เช่น S3 / Cloudflare R2 / Supabase Storage)
- **พิมพ์ใบเสร็จ / ใบส่งของ (Print View)**: เพิ่ม Print CSS (`@media print`) ในหน้า Order Detail Drawer
- **Notification Real-time**: เชื่อม WebSocket หรือ Server-Sent Events (SSE) แจ้งเตือนเมื่อมีออเดอร์ใหม่เข้ามา
