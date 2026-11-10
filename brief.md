# brief.md: what was given to the assistant

Prompts are pasted in the order they were sent. Part 1 is the opening brief. Later prompts are appended as they are actually sent.

---

## Prompt 1: opening brief (2026-11-10)

I am building the PA#2 responsive prototype for CSC13008, the GradStudio photo studio booking site. Read `CLAUDE.md` first; it is the rule file for this repository. The attached rubric and the GradStudio final project brief are the source of truth.

### Goal

Three linked static pages, in the order of the main flow:

1. `index.html`: Screen 1, services and chat (customer Linh).
2. `admin.html`: Screen 2, advice and clash handling (admin Thảo).
3. `bookings.html`: Screen 3, review the appointment and pay the deposit (customer Linh).

The layout, colours and style are our own (clean, modern, simple, one accent colour). Do not copy the authors' screens. Page content is Vietnamese; documentation is English.

### Constraints you must respect

- Plain HTML and one `style.css`. No framework, no JavaScript, no new dependency, no web fonts, no CDN, no React.
- Mobile first. Breakpoints: `min-width: 768px` and `min-width: 1280px`. Usable at 360, 768 and 1280 px, no horizontal scroll, nothing cut off.
- One spacing scale in custom properties (4/8/16/24/32/48 px) and colour tokens on `:root`, so the theme changes in one place.
- No fixed widths, no `!important`, no `overflow-x: hidden`.
- Body text at least 16 px. Text and buttons pass 4.5:1 contrast. Buttons and standalone links at least 44 px tall at 360 px. Long names wrap.
- Semantic HTML: `header`, `nav`, `main`, `footer`; one `h1` per page, no skipped heading level; every input has a visible `label`; every image has `alt`; actions are `button`, navigation is `a href`.
- Links are relative files (`admin.html`), never `/admin.html`, never a folder, never `#`.
- Actions with no next page (send message, pay deposit) are disabled buttons with a short visible note.
- Items that lead nowhere yet are plain text marked "chưa có", not links.
- No photos of real people. Use initials, inline SVG or CSS shapes.
- Realistic Vietnamese placeholder data, no lorem ipsum, with at least one long name or title.

### Fix these (from the GradStudio brief; none may appear)

- No photos of real people.
- No demo controls: Màn 1 / Màn 2 / Màn 3, Đặt lại demo, Mô phỏng phản hồi của Linh, Mô phỏng thanh toán. Move along the flow with real links labelled for a real user, for example "Studio staff: open this conversation".
- Actions with no next page are disabled buttons with a note, not links to `#`.
- One state per page, shown when the page is opened directly. Page 1: Linh's question in the chat. Page 2: the moment after Linh agrees: 14:00 chosen, conversation `Đã chốt lịch`, `Tạo booking` enabled, and a note that 09:00 clashed because Mai is busy 08:00-12:00. Page 3: GS-1024 waiting for the deposit.
- The chat and the whole Booking mới form must be readable by scrolling the page at every width. No inner scrollbar.
- The resource calendar must show every booking label in full at every width. A clash must not be shown by colour or hatching alone.
- The chat on page 1 must not float over the page or hide content at 360 px.
- Do not say the studio holds the slot at the agree step. The slot is held only after the deposit succeeds.
- Status names exactly. Conversations: Chưa trả lời, Đang tư vấn, Đã chốt lịch, Hoàn thành. Bookings: Chờ cọc 30% (page 3 may show Đã thống nhất lịch · Chờ cọc 30%), Đã đặt lịch, Hoàn thành.
- Things that lead nowhere (Booking, Lịch studio, Tài nguyên, Nhân sự, Xem đường đi, Ảnh đã chọn, footer links) are shown plainly as not available yet.
- One story on all pages: Linh, Mai, Tuấn, Thảo, Phòng B, 24/10/2026, booking GS-1024, Gói Tốt nghiệp Premium (2 giờ, 30 ảnh chỉnh), Tốt nghiệp cá nhân, 1.800.000đ, deposit 540.000đ, remaining 1.260.000đ.

### How done is checked

- DevTools device toolbar at 360, 768, 1280 px with JavaScript off.
- Console: `document.documentElement.scrollWidth > document.documentElement.clientWidth` must print `false`; the sticking-out-elements one-liner must print `[]`; `clientWidth` must equal the width set.
- W3C checker (validator.w3.org/nu), 0 errors on every page.
- DevTools Accessibility pane for landmarks, headings, labels and alt.
- Every link opens an existing file.

### How we work

- One slice per response, only the changed files sent back.
- Ask questions before writing code when something is unclear.
- Keep HTML plain and minimal: no hero banners, long intros or decorative sections.

---

## Prompt 2: feedback on index.html (2026-11-10)

1. All the interactive or fake data should be fake data or "grayed out" instead of "chua co"
2. I like the idea of the service being highlighted when chosen for the chat.
3. The upper navigation is font underline but already has an underline by the website (bug?)
4. Weird snap movement when moving from 1280px to below. The chat is enlarge when go below 1280px

---

## Prompt 3: more feedback on index.html (2026-11-10)

In the chat similar stuff. "Chua gui duos..." removed that too, replace with grayed out chat box. Also the send button should be the in the same line as the text box, on the right. And "Thao" should be on top of navigation bar. Additionally why name is display here ? Since this isn't a log-in, the name is not supposed to be here, also with the subject title.

* I may make mistake or violate the rubric, if I did violate please tell me.

---

## Prompt 4: chat height on index.html (2026-11-10)

Ok last fix the chat should expand to the bottom too and not just fill the conversation. Putting it like that make the chat only for 2 text messages.

---

## Prompt 5: review of admin.html (2026-11-10)

1. Conversation + Chat Box should be grouped into 1 single Box. Same with booking and the timetable
2. In the Conversation box : the status has weirdly different kind of width. Why is that ?
3. Shouldn't the Booking connected to the Conversation so we don't need to specify customer.
4. The "Phan Cong" field in Booking is weirdly size (it larger than others thing)
5. The "Goi Y Gio Trong" is out of place for desktop ( it sticking out forcing to lengthen the website)
6. For the table, since there could be many rooms but fixed number of times. Can you make The times fixed in one place ?
7. When create Booking shouldn't the warning should be in the Booking section ?
8. At this point I think "Goi Y Gio Trong" is kinda bit useless.

That my review. Check if any of it violate anything or any questions if needed. Also try to reserve token/time try to avoid re-checking the file ( NOT the rubric) for correction if you don't have the tools to run it. Just ask me.

---

## Prompt 6: second review of admin.html (2026-11-10)

1. Same Box should stack horizontally instead vertically. Which mean the Conversation and Box chat should be side by side. Same with Booking and timetable. (timetable on the right). Keep the mobile UI though.
2. On point 8, if that violate the rubric then I think your doing is fine.
3. Fields in Booking still has weirdly sizes. Some of them large, some of them small.

---

## Prompt 7: review of bookings.html (2026-11-10)

1. The timetable is in week for some reason ? You are properly micmic the project in the assignment brief. Here is I think a much better way : Make the selected date in the middle and highlighted/ enlarged. Any outside dated is smaller and slightly hidden (not to the point of invisible). Add some kind of navigation for the date since the customer might make more orders than once.
2. Additionally hide all comments. Isn't we going to make a PROTOTYPE.md ? Additionally, can we add some kind of status ?

* Okay I going back about the website has no account. Indeed it does has account. We will make this change later for others screen.

---

## Prompt 8: account box in the nav (2026-11-10)

Make the account box has these section : The round avatar on the left ( which just left as default) The bold top of the box Is the name and bottom of the box is the role (muted).

---

## Prompt 9: account box and Thảo link on index.html (2026-11-10)

Now go back to index.html and removed the "Thao (quad ly studio)" and replace them with account similar to the bookings.html. Thao hyperlink temporary move to the chat box in index.html. Replace "GradStudio " with her name in the chat box. Clicking her name will reference to the "admin.html" is this fine ?

---

## Prompt 10: account box and link back to Linh on admin.html (2026-11-10)

No need to do that. Now go to admin.html do the same with what I said : remove "Linh(khanh hang)..." then replace with the ADMIN account. And the reference back to Linh is either GradStudio logo or just click on Linh name on the conversation. Is this fine ?