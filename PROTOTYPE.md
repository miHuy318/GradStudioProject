# PROTOTYPE.md: GradStudio PA#2 (CSC13008)

## 1. Team

| Full name | Student ID |
|---|---|
| Bùi Ngọc Minh Huy | 24120321 |

## 2. How to open it

- Open `index.html` straight from the folder (double-click, or File > Open in a browser). No server and no build step.
- No network connection needed: plain HTML and one stylesheet (`style.css`), no CDN, no web fonts, no JavaScript, no images.
- Flow: `index.html` -> `admin.html` -> `bookings.html`.

## 3. Screens

| File | GradStudio screen | What the user does there | Where its links go |
|---|---|---|---|
| `index.html` | Screen 1: services and chat (customer Linh) | Reads the three services, sees the chat with her question about 24/10 at 09:00 and the studio's reply. Sending is disabled. | Nav "Dịch vụ" -> `index.html`; nav "Lịch chụp của tôi" -> `bookings.html`; "Thảo" in the studio reply -> `admin.html` (next role: studio manager); logo -> `index.html` |
| `admin.html` | Screen 2: advice and clash handling (admin Thảo), state after Linh agrees | Reads the conversation list and the chat (Linh chose 14:00, conversation `Đã chốt lịch`), reads the 09:00 clash note and the resource timetable, then presses **Tạo booking** | **Tạo booking** (form submit) -> `bookings.html`; "Nguyễn Thùy Linh" in the conversation list -> `bookings.html` (next role: customer); nav "Hội thoại" -> `admin.html`; logo -> `index.html` |
| `bookings.html` | Screen 3: review the appointment and pay the deposit (customer Linh) | Checks the date, the timeline (09:00 struck out, make-up 13:00-14:00, shoot 14:00-16:00) and booking GS-1024 (`Chờ cọc 30%`). Paying is disabled. | Nav "Dịch vụ" -> `index.html`; nav "Lịch chụp của tôi" -> `bookings.html`; logo -> `index.html` |

Every page shows its state when opened directly. One story on all pages: Linh, Thảo, Mai, Tuấn, Phòng B, 24/10/2026, GS-1024, Gói Tốt nghiệp Premium, 1.800.000đ, deposit 540.000đ, remaining 1.260.000đ. No photos or other images are used, so there is no image source to name; people are shown as initials in circles.

## 4. Our design choices

Where our pages differ from the brief's screens, and why:

- **Own look:** clean and modern, one blue accent, system fonts. The brief says layout, colours and content are the team's choice.
- **Page 1:** services stacked on the left, chat on the right and stretched to the same height, so the chat has room for more than two messages. On a phone the chat comes last. The chosen service (Tốt nghiệp) is highlighted with a text badge, "Đang hỏi trong chat".
- **Page 2:** two boxes. Box 1 holds the conversation list and the chat; box 2 holds the Booking mới form and the resource timetable. Below 1280 px they stack; from 1280 px each box puts its two sections side by side. The chat and the whole form are in normal page flow, with no inner scrollbar.
- **Clash note inside the Booking form** (not beside the calendar), because that is where the admin decides. The note also states the chosen time (14:00), which replaces the separate "Gợi ý giờ trống" box so that the brief's suggested-times feature is kept without a third area.
- **Resource timetable turned around:** hours are the fixed columns and staff and rooms are rows, so more rooms only add rows. Every cell has text ("Bận", "Trống", "Makeup · Linh"), so a clash is never shown by colour alone. The table scrolls sideways inside its own wrapper on narrow screens.
- **Booking is tied to the open conversation,** so the form has no customer field.
- **Page 3:** instead of a week strip, a row of five dates with the selected date (24) in the middle, enlarged and highlighted, and the dates around it smaller and fainter. Previous/next day buttons are greyed out. The booking card also shows the booking statuses as steps: `Chờ cọc 30%` (current), `Đã đặt lịch`, `Hoàn thành`.
- **Accounts:** the site has accounts, so each page shows an account box in the nav (round initial, bold name, muted role): Linh, Khách hàng on pages 1 and 3; Thảo, Quản lý studio on page 2. Chat labels on pages 1 and 2 still say "Bạn" and will be aligned in a later milestone.
- **Fix these list:** no demo controls, no photos of real people, status names exactly as the brief, the process text says the slot is held only after the deposit succeeds, and every page follows the one story.

## 5. Not wired yet

Controls that lead outside the three screens, or need a later milestone. None is a link; all are greyed-out text or disabled buttons.

- Nav on `admin.html`: Booking, Lịch studio, Tài nguyên, Nhân sự (greyed-out text).
- Footer on every page: Liên hệ, Chính sách bảo mật, Điều khoản sử dụng (greyed-out text).
- Send message (**Gửi**) on `index.html` and `admin.html`: disabled, with the note in the input "Chưa gửi được trong bản mẫu này".
- **Thanh toán cọc 30%** on `bookings.html`: disabled, with a visible note.
- **Ngày trước / Ngày sau** on `bookings.html`: disabled, with a visible note.
- **Tạo booking** only opens `bookings.html`; it does not store anything. The form fields (package, date, time, extras) change nothing yet.
- The account boxes are plain text: no profile menu, sign-in or log out.
- Left out because they lead nowhere: the map and "Xem đường đi", "Ảnh đã chọn", and the status filter tabs.

## 6. CSS

- **Plain CSS**, one file: `style.css`. No framework, no `!important`, no `overflow-x: hidden`.
- **Spacing scale** (custom properties): `--space-1` 4px, `--space-2` 8px, `--space-3` 16px, `--space-4` 24px, `--space-5` 32px, `--space-6` 48px. Colours are custom properties on `:root`, so the theme changes in one place. Body text is 1rem (16px); buttons, nav links and inputs are at least 44px tall.
- **Breakpoints (mobile first):** base styles are for 360px; `min-width: 768px` (two columns on pages 1 and 3, two-column form, wider header); `min-width: 1280px` (page 2: each box puts its sections side by side).
- **Timetable:** the table has a minimum width of 36rem inside a scrolling wrapper, so it scrolls sideways inside its box at 360 and 768px and the page itself does not.