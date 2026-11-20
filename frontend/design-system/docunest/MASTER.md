# Design System Master File — DocuNest

> **LOGIC:** Khi xây dựng một trang cụ thể (vd: Dashboard, Document Viewer, Settings), hãy kiểm tra `design-system/docunest/pages/[page-name].md` trước tiên.
> Nếu file đó tồn tại, quy tắc của file đó sẽ ghi đè (override) Master file này.
> Nếu không có, bắt buộc tuân theo 100% các quy tắc chuẩn dưới đây.

---

**Project:** DocuNest — Smart Document Management System (DMS)  
**Platform:** Next.js (App Router) + Pure CSS (CSS Custom Properties & Modules)  
**Style Direction:** Micro-interactions & SaaS Productivity Focus  
**Target Fonts:** Plus Jakarta Sans (Primary UI) & JetBrains Mono (Code/Metadata)

---

## 1. Hệ thống Bảng màu (Color Palette System)

DocuNest sử dụng triết lý màu sắc tối ưu hóa khả năng tập trung công việc dài hạn (Teal Primary), kết hợp cùng điểm nhấn chuyển đổi hành động dứt khoát (Vibrant Tangerine CTA), và mã màu phân định định dạng tệp tin trực quan.

### 1.1 Brand & Action Colors

| Role | Token CSS | Hex Light | Mục đích sử dụng |
|------|-----------|-----------|------------------|
| **Primary Core** | `--color-primary` | `#0D9488` (Teal 600) | Nhận diện thương hiệu, liên kết, tab đang chọn, icon folder |
| **Primary Hover** | `--color-primary-hover` | `#0F766E` (Teal 700) | Hover button, tương tác chuột |
| **Primary Subtle** | `--color-primary-subtle` | `#F0FDFA` (Teal 50) | Background hàng được chọn (selected row), active nav |
| **Secondary** | `--color-secondary` | `#14B8A6` (Teal 500) | Icon phụ trợ, hover state bổ trợ |
| **CTA / Action** | `--color-cta` | `#F97316` (Orange 500) | Nút **"Tải lên tài liệu"**, nút **"Lưu thay đổi"**, hành động quan trọng |
| **CTA Hover** | `--color-cta-hover` | `#EA580C` (Orange 600) | Trạng thái hover của nút CTA |

### 1.2 Surface & Neutral Colors

| Token CSS | Light Mode | Dark Mode (`[data-theme="dark"]`) | Áp dụng |
|-----------|------------|-----------------------------------|---------|
| `--bg-canvas` | `#F8FAFC` | `#090D16` | Nền toàn bộ ứng dụng |
| `--bg-surface` | `#FFFFFF` | `#111827` | Thẻ file, modal, bảng dữ liệu |
| `--bg-surface-hover` | `#F1F5F9` | `#1F2937` | Hover hàng trong bảng hoặc file card |
| `--bg-sidebar` | `#F8FAFC` | `#0B111E` | Sidebar menu cây thư mục |
| `--bg-header` | `rgba(255,255,255,0.85)` | `rgba(17,24,39,0.85)` | Header cố định hiệu ứng kính mờ (glassmorphism) |
| `--border-default` | `#E2E8F0` | `#374151` | Viền card, viền input, ngăn cách danh sách |
| `--text-primary` | `#0F172A` | `#F8FAFC` | Tiêu đề tệp, nội dung chính |
| `--text-secondary` | `#475569` | `#CBD5E1` | Mô tả phụ, tác giả, quyền sở hữu |
| `--text-muted` | `#64748B` | `#94A3B8` | Kích thước file, ngày sửa đổi, metadata |

### 1.3 Mã màu định dạng tệp (File Format Color Coding)
*Được thiết kế riêng cho DocuNest giúp nhận diện tài liệu trong nháy mắt:*

- 🔴 **PDF:** `#EF4444` (`--file-pdf`, nền `--file-pdf-bg`: `#FEF2F2`)
- 🔵 **Word (DOCX, DOC):** `#2563EB` (`--file-doc`, nền `--file-doc-bg`: `#EFF6FF`)
- 🟢 **Excel (XLSX, CSV):** `#10B981` (`--file-xls`, nền `--file-xls-bg`: `#ECFDF5`)
- 🟠 **PowerPoint (PPTX):** `#EA580C` (`--file-ppt`, nền `--file-ppt-bg`: `#FFF7ED`)
- 🟣 **Hình ảnh (PNG, JPG, SVG):** `#8B5CF6` (`--file-img`, nền `--file-img-bg`: `#F5F3FF`)
- 🩵 **Code & Markdown (JSON, JS, MD):** `#0D9488` (`--file-code`, nền `--file-code-bg`: `#F0FDFA`)
- ⚪ **Tệp nén (ZIP, RAR):** `#64748B` (`--file-zip`, nền `--file-zip-bg`: `#F8FAFC`)

---

## 2. Hệ thống Typography

Ứng dụng cấu hình font chuẩn của Next.js thông qua package `next/font/google` để tự động tối ưu hóa font tải về, tự lưu trữ và không gây hiện tượng Layout Shift (CLS = 0).

- **Heading & UI Font:** `Plus Jakarta Sans` (weights: 400, 500, 600, 700)
- **Monospace & Metadata Font:** `JetBrains Mono` (weights: 400, 500, 600)

### Thang đo kiểu chữ (Type Scale)

| Cấp bậc | Cỡ chữ / Line-height | Weight | Token CSS | Sử dụng thực tế |
|---------|----------------------|--------|-----------|-----------------|
| **Hero Title** | 36px (2.25rem) / 1.25 | Bold 700 | `--font-size-3xl` | Trang landing, tiêu đề chào mừng |
| **Page H1** | 28px (1.75rem) / 1.25 | Bold 700 | `--font-size-2xl` | Tiêu đề thư mục gốc, trang báo cáo |
| **Section H2** | 24px (1.5rem) / 1.3 | SemiBold 600 | `--font-size-xl` | Tiêu đề khối widget, tiêu đề thư mục |
| **Modal Title H3** | 20px (1.25rem) / 1.35 | SemiBold 600 | `--font-size-lg` | Tiêu đề popup chia sẻ, dialog |
| **Subheading** | 18px (1.125rem) / 1.4 | Medium 500 | `--font-size-md` | Tiêu đề bảng thông tin chi tiết |
| **Body Regular** | 16px (1rem) / 1.5 | Regular 400 | `--font-size-base` | Mô tả văn bản, form input |
| **Table / UI Text** | 14px (0.875rem) / 1.5 | Medium 500 | `--font-size-sm` | Tên tệp trong danh sách, menu điều hướng |
| **Metadata / Caption** | 12px (0.75rem) / 1.4 | Regular 400 | `--font-size-xs` | Dung lượng tệp, ngày cập nhật, tag |
| **Code / Extension** | 11px (0.6875rem) / 1.2 | Bold 700 | `--font-size-2xs` | Badge nhãn đuôi file (.PDF, .DOCX) |

---

## 3. Quy tắc Bố cục & Khung ứng dụng (Layout Rules)

DocuNest áp dụng mô hình bố cục 3 cột hiện đại dành cho ứng dụng quản trị tệp tin:

```
+-----------------------------------------------------------------------------------------+
| [DocuNest Logo]            [ Omnisearch: Cmd+K / Ctrl+K ]            [Profile & Alerts] |  <- Header (64px)
+-------------------+-------------------------------------------------+-------------------+
|  + TẢI LÊN (CTA)  | Breadcrumbs: Trang chủ > Dự án 2026 > Tài liệu  | [ Inspector Pane] |
|                   +-------------------------------------------------+                   |
|  - Thư mục của tôi| [Toolbar: View Grid / List | Bộ lọc | Sắp xếp]  | Chi tiết tệp tin  |
|  - Được chia sẻ   |                                                 | - Xem trước       |
|  - Gần đây        | [ File Explorer Content:                        | - Lịch sử phiên bản|
|  - Thùng rác      |   - File Cards (Grid auto-fill minmax 210px)    | - Người có quyền  |
|                   |   - Hoặc Data Table (Sticky th, row 48px) ]     | - Hoạt động log   |
|  [Storage Bar]    |                                                 |                   |
+-------------------+-------------------------------------------------+-------------------+
   Sidebar (260px)                     Main Workspace Area              Inspector (340px)
```

### Các thông số kích thước cốt lõi (Layout Metrics)
- **Header Height:** `64px` (`--layout-header-height`), vị trí `sticky`, `backdrop-filter: blur(8px)`.
- **Sidebar Width:** `260px` mở rộng, `72px` khi thu gọn (`--layout-sidebar-collapsed-width`).
- **Inspector Width:** `340px` (có nút đóng/mở nhanh bằng phím `I`).
- **Breadcrumb Bar:** `44px` nằm ngay bên dưới Header để định vị thư mục con.
- **Table Row Height:** `48px` cố định, chữ căn giữa theo chiều dọc.
- **Grid Card:** `minmax(210px, 1fr)` responsive với khoảng cách `16px`.

### Quy tắc Grid & Spacing
- Hệ thống lưới dựa trên bội số **4px / 8px** chuẩn mực:
  - `4px` (`--space-1`): Khoảng cách giữa icon và chữ nhỏ, padding badge
  - `8px` (`--space-2`): Khoảng cách các thành phần trong nút bấm, icon menu
  - `16px` (`--space-4`): Padding mặc định của card, khoảng cách giữa các phần tử form
  - `24px` (`--space-6`): Padding bao quanh main view workspace
  - `32px` (`--space-8`): Khoảng cách vùng thả tệp (Drag-and-Drop Dropzone)

---

## 4. Tương tác vi mô & Tiêu chuẩn Accessibility (Micro-interactions & UX)

- ⚡ **Tốc độ phản hồi chuột:**
  - Nút bấm & Thẻ tệp hover: `150ms cubic-bezier(0.4, 0, 0.2, 1)`.
  - Hiệu ứng nhấc nhẹ thẻ khi hover: `transform: translateY(-2px)`.
  - Phím Tab điều hướng: Focus ring rõ ràng với `box-shadow: 0 0 0 3px rgba(13, 148, 136, 0.25)`.
- ❌ **Anti-patterns bị cấm hoàn toàn:**
  - **KHÔNG dùng Emoji làm icon giao diện:** Luôn luôn dùng SVG chuẩn (ví dụ `lucide-react`: `Folder`, `FileText`, `UploadCloud`, `Share2`, `Trash2`).
  - **KHÔNG quên `cursor: pointer`** trên tất cả phần tử bấm được.
  - **KHÔNG thay đổi kích thước gây giật layout (layout-shifting):** Dùng `box-shadow` hoặc `translateY` thay vì phóng to `scale(1.2)`.
  - **Tương thích `prefers-reduced-motion`:** Tự động tắt animation cho người dùng nhạy cảm chuyển động.

---

## 5. Hướng dẫn Tích hợp trong Next.js

### Bước 1: Import font vào `app/layout.tsx`
```tsx
import { fontSans, fontMono } from '@/design-system/fonts';
import '@/design-system/globals.css';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" className={`${fontSans.variable} ${fontMono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
```

### Bước 2: Sử dụng các class CSS chuẩn
```tsx
// Nút Tải lên tài liệu (CTA)
<button className="btn btn-cta">
  <UploadCloud size={18} />
  <span>Tải lên tệp mới</span>
</button>

// Huy hiệu định dạng PDF
<span className="file-badge badge-pdf">PDF</span>
```
