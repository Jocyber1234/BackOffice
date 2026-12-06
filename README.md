# BackOffice — Modern Minimal Management Console

ระบบจัดการหลังบ้าน (BackOffice) ดีไซน์ **Modern Minimal** พัฒนาด้วย **HTML + Tailwind CSS (via CDN) + Vanilla JavaScript** โดยไม่ต้องติดตั้ง Build Tools หรือ Dependencies ใดๆ สามารถเปิดใช้งานได้ทันทีทั้งผ่าน Local Web Server หรือเปิดไฟล์ `index.html` โดยตรง

---

## โครงสร้างไฟล์ (Project Structure)

```text
BackOffice/
├── index.html               # โครงสร้างหลักของหน้าเว็บ, Tailwind CDN Config และ Fonts
├── README.md                # คู่มือการใช้งานและภาพรวมโปรเจกต์
├── ARCHITECTURE.md          # สถาปัตยกรรมระบบและแนวทางการพัฒนาต่อ (Backend/API)
└── assets/
    ├── css/
    │   └── styles.css       # Custom animations, scrollbar, tabular numbers
    └── js/
        ├── icons.js         # ชุดไอคอน Inline SVG
        ├── store.js         # Centralized State, localStorage, RBAC และ Audit Log
        ├── components.js    # UI Components กลาง (KPI Card, Badge, SVG Chart, Modal, Drawer, Toast)
        ├── pages.js         # View & Event Handlers ของทุกหน้า
        └── app.js           # App Router, Sidebar/Topbar และ Quick Search (Ctrl + K)
```

---

## ฟีเจอร์หลักที่มีในระบบ

1. **ภาพรวมระบบ (Overview)**
   - แสดง KPI Cards 4 ด้าน (ยอดขายรวม, จำนวนคำสั่งซื้อ, ผู้ใช้งานที่เปิดอยู่, สินค้าต้องเติมสต็อก)
   - กราฟแนวโน้มรายได้แบบ Custom SVG (สลับดู `7 วัน`, `30 วัน`, `6 เดือน` พร้อม Tooltip)
   - สรุปสัดส่วนสถานะออเดอร์, แจ้งเตือนสต็อกต่ำ และกิจกรรมล่าสุด
2. **จัดการคำสั่งซื้อ (Orders)**
   - ค้นหาและกรองตามสถานะ (`รอดำเนินการ`, `กำลังจัดส่ง`, `สำเร็จ`, `ยกเลิก`)
   - สร้างคำสั่งซื้อใหม่ พร้อมเพิ่มแถวสินค้าและคำนวณ VAT อัตโนมัติ
   - Slide-over Drawer สำหรับดูรายละเอียดและอัปเดตสถานะคำสั่งซื้อ
   - Export รายการเป็นไฟล์ **CSV** (รองรับภาษาไทย UTF-8 BOM)
3. **สินค้าและคลังสต็อก (Products & Inventory)**
   - สลับมุมมองได้ทั้งแบบ **Table** และ **Grid**
   - กรองตามหมวดหมู่และสถานะสต็อก (`พร้อมขาย`, `ใกล้หมด`, `หมดสต็อก`)
   - เพิ่ม / แก้ไข / ลบสินค้า (CRUD) พร้อมรหัส SKU
4. **จองห้องประชุม (Meeting Room Booking & SSO)**
   - **Mock SSO + SSO Adapter Layer**: ยืนยันตัวตนหรือลงทะเบียนพนักงานใหม่ผ่าน Mock IdP ก่อนใช้งาน และพร้อมสลับเป็น `OAuth2 / OIDC` หรือ `SAML 2.0` จริงได้จาก `Settings`
   - **จัดการห้องประชุม (Rooms CRUD)**: สร้าง แก้ไข สลับสถานะ (`พร้อมใช้งาน`, `ปิดปรับปรุง`, `งดให้บริการ`) พร้อมกำหนดสถานที่/ชั้น ความจุ และผู้รับผิดชอบอนุมัติ
   - **ตรวจสอบห้องว่างแบบ Online & Conflict Detection**: ดูตารางรายวัน (Timeline 08:00–19:00), ตาราง 7 วันต่อเนื่อง (Matrix), ปฏิทินรายเดือน และค้นหาห้องว่างอัตโนมัติพร้อมตรวจจับการจองชนกันแบบเรียลไทม์
   - **จองต่อเนื่องหลายวัน & Option เสริม**: จองช่วงวันที่ต่อเนื่องในครั้งเดียว (เช่น 5–9 ธ.ค.) เช็กคิวว่างทุกวัน พร้อมเลือกอุปกรณ์/อาหาร/เครื่องดื่ม และระบุความต้องการเพิ่มเติม
   - **Workflow อนุมัติ ยกเลิก และ Audit Timeline**: อนุมัติ/ไม่อนุมัติโดยผู้รับผิดชอบห้องหรือ Admin ยกเลิกพร้อมเหตุผลได้ทั้งผู้จองและผู้ดูแล พร้อมบันทึก Timeline ครบทุกขั้นตอน
5. **ผู้ใช้งานและสิทธิ์ (Users & RBAC)**
   - แบ่งสิทธิ์ 3 ระดับ: `Admin`, `Manager`, `Staff`
   - ปุ่ม **"สลับมุมมอง"** เพื่อทดสอบการจำกัดสิทธิ์ของแต่ละบทบาทได้ทันที
   - หน้า Login / Switch Role สำหรับทดสอบการเข้าสู่ระบบ
6. **ประวัติการใช้งาน (Audit Logs)**
   - บันทึกทุก Action (`create`, `update`, `delete`, `security`, `alert`) พร้อมผู้ดำเนินการและเวลา
7. **ตั้งค่าระบบและสำรองข้อมูล (Settings & Backup)**
   - ตั้งค่าชื่อองค์กร สกุลเงิน อัตรา VAT (%) เกณฑ์แจ้งเตือนสต็อกต่ำ และตั้งค่า SSO Adapter (`Mock` / `OIDC` / `SAML`)
   - **Export / Import JSON** และ **รีเซ็ตข้อมูลตัวอย่าง**
8. **Quick Search (`Ctrl + K` หรือ `Cmd + K`)**
   - ค้นหาคำสั่งซื้อ ห้องประชุม การจองห้องประชุม สินค้า และผู้ใช้งานจากหน้าใดก็ได้

---

## วิธีรันใช้งาน

- **วิธีที่ 1:** เปิดไฟล์ `index.html` ในเบราว์เซอร์ได้โดยตรง
- **วิธีที่ 2 (แนะนำระหว่างพัฒนา):** ใช้ Local Server เช่น:
  ```powershell
  python -m http.server 8080
  ```
  จากนั้นเปิด `http://localhost:8080`
- **วิธีที่ 3 (Docker / Docker Compose):**
  ```powershell
  docker compose up -d --build
  ```
  จากนั้นเปิด `http://localhost:8080`
- **วิธีที่ 4 (Build จาก GitHub โดยตรงเข้า Docker):**
  ```powershell
  docker build -t backoffice-web https://github.com/Jocyber1234/BackOffice.git#main
  docker run -d -p 8080:80 --name backoffice-web backoffice-web
  ```
