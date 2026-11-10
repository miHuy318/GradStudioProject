# CLAUDE.md: GradStudio PA#2 (CSC13008)

Rules file for every assistant and every team member. Read it before changing anything.

## Project

Three static pages for the GradStudio main flow (services and chat -> advice and clash handling -> review and pay deposit). Must work at 360, 768 and 1280 px with JavaScript off.

| File | Screen | Who is viewing |
|---|---|---|
| `index.html` | Services and chat | Linh (customer) |
| `admin.html` | Advice and clash handling | Thảo (admin) |
| `bookings.html` | Review the appointment and pay the deposit | Linh (customer) |

## Stack

- Static HTML + one stylesheet: `style.css` (plain CSS, no framework, no build step).
- No JavaScript. No new dependency. No React.
- No images from the web, no photos of real people. Use initials in circles, inline SVG or CSS shapes.
- Fonts: system font stack only. No web fonts, no CDN.
- Page content is in **Vietnamese**. Documentation files (`PROTOTYPE.md`, `AI-LOG.md`, this file) are in **English**.

## CSS rules

- Mobile first. Base styles are for 360 px. Use only `@media (min-width: 768px)` and `@media (min-width: 1280px)`.
- Spacing scale via custom properties, nothing outside it:
  `--space-1: 4px; --space-2: 8px; --space-3: 16px; --space-4: 24px; --space-5: 32px; --space-6: 48px;`
- Colours via custom properties on `:root` so the theme can be changed in one place. Provisional values:
  `--color-text: #111827; --color-muted: #4b5563; --color-bg: #ffffff; --color-surface: #f3f4f6; --color-border: #d1d5db; --color-accent: #1d4ed8; --color-on-accent: #ffffff; --color-warning-bg: #fef3c7; --color-warning-text: #7c2d12;`
- Body text 16 px or larger. Body text and buttons must pass 4.5:1 contrast (check in the DevTools colour picker).
- Every button and standalone link is at least 44 px tall (`min-height: 44px`).
- Images, tables and long text must not widen the page: `max-width: 100%`, `overflow-wrap: anywhere` on long names.
- Layout changes at the breakpoints (one column at 360, more columns at 1280). Do not stretch the phone column across a laptop.
- Each page has one clearly most important thing (the primary action or element).

## HTML rules

- Landmarks on every page: `<header>`, `<nav>`, `<main>`, `<footer>`.
- One `<h1>` per page, no skipped heading levels.
- Every input has a visible `<label>` (with `for`/`id`). A placeholder is not a label.
- Every `<img>` has `alt` (decorative: `alt=""`).
- An action is a `<button>`. Going to another page is an `<a href>`.
- Links are **relative files** (`admin.html`), never `/admin.html`, never a folder, never `#`.
- Actions with no next page (send message, pay deposit) are `<button type="button" disabled>` plus a short visible note next to them.
- Things that lead nowhere yet (Booking, Lịch studio, Tài nguyên, Nhân sự, Xem đường đi, Ảnh đã chọn, footer links) are plain greyed-out text (class `is-disabled`), not marked "chưa có". Never a link, never `#`. Anything interactive that cannot work yet uses fake data or is greyed out.
- Chat and the whole Booking mới form are in normal page flow and readable by scrolling the page. No inner scrollbar, no fixed height, no floating chat box.
- The resource calendar is a `<table>` inside its own scrolling wrapper. Every booking label is fully readable. A clash is stated in words, not by colour or hatching alone.

## Content rules (one story on all pages)

- Customer Linh, admin Thảo, make-up artist Mai, photographer Tuấn, Phòng B.
- Linh wants a graduation shoot with make-up on Saturday 24/10/2026 at 09:00. Mai is busy 08:00-12:00, so make-up 13:00-14:00 with Mai, shoot 14:00-16:00 with Tuấn in Phòng B. Linh agrees in chat.
- Booking `GS-1024`, package Gói Tốt nghiệp Premium (2 giờ, 30 ảnh chỉnh), shoot type Tốt nghiệp cá nhân.
- Price 1.800.000đ, deposit 30% 540.000đ, remaining 70% 1.260.000đ.
- Services on page 1: Kỷ yếu lớp (từ 350.000đ/người), Tốt nghiệp (từ 1.800.000đ), Chân dung/CV (từ 690.000đ).
- Chat message on page 1: "Gói tốt nghiệp có makeup còn lịch 24/10 lúc 09:00 không?" and the studio reply that it will check.
- Status names, exactly:
  - Conversations: `Chưa trả lời`, `Đang tư vấn`, `Đã chốt lịch`, `Hoàn thành`.
  - Bookings: `Chờ cọc 30%` (page 3 may show `Đã thống nhất lịch · Chờ cọc 30%`), `Đã đặt lịch`, `Hoàn thành`.
- The slot is held only after the deposit succeeds. Never write that the studio holds the slot ("giữ lịch") at the agree step.
- Include at least one long Vietnamese name or title to prove the layout survives it (on pages 2 and 3).
- The site has accounts (decision of 2026-11-10): the signed-in name appears in the nav as plain text (done on page 3: `Linh`). Pages 1 and 2 still use `Bạn` labels and no name in the nav; they will be changed later. The link to the next role sits in the top nav.
- A disabled chat box keeps its visible `<label>` and carries its short note as a placeholder. The send button sits on the same line, on the right.
- No lorem ipsum. No demo controls (Màn 1/2/3, Đặt lại demo, Mô phỏng phản hồi của Linh, Mô phỏng thanh toán).

## Never

- `!important` in our CSS.
- Fixed widths (`width: 600px`). Use `max-width` and fluid units.
- `overflow-x: hidden` on `html`, `body` or a wrapper (it hides the problem). A scrolling wrapper on a table only is fine.
- `onclick` or any JavaScript for navigation.
- `<a href="#">`, missing files, root-absolute links.
- A `<div>` or `<span>` acting as a button or link.
- Colour-only meaning.
- Arbitrary spacing values outside the scale.
- A second CSS file from outside, a CDN, a framework, an icon font.
- Secrets or real personal data in prompts or files.

## Definition of done (run before every commit)

1. DevTools device toolbar at 360, 768, 1280 with JavaScript off (Ctrl+Shift+P -> Disable JavaScript).
2. Console: `document.documentElement.scrollWidth > document.documentElement.clientWidth` prints `false`.
3. Console: `[...document.querySelectorAll('body *')].filter(e => e.getBoundingClientRect().right > document.documentElement.clientWidth)` prints `[]` (inside a table wrapper is fine).
4. Console: `document.documentElement.clientWidth` equals the width you set (viewport meta present).
5. W3C checker (validator.w3.org/nu, file upload): 0 errors. Save the result in `checks/`.
6. DevTools -> Elements -> Accessibility: landmarks, one h1, labels, alt look right.
7. Every link opens a real file.

## Workflow

- Commit order: rules file first, then one commit per page, then one for the responsive pass. Message says what changed.
- Add an `AI-LOG.md` entry as you go, including what the assistant got wrong and which check caught it.
- Send only changed files, not the whole project.