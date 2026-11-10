# AI-LOG.md

One entry per task where an assistant did part of the work. Written as I go.

## [#1] 2026-11-10: rules file and opening brief
Tool: Claude (chat).
Asked for: a `CLAUDE.md` rules file and the opening `brief.md` for the GradStudio PA#2 prototype, from the rubric and the final project brief, with our decisions (plain CSS, static pages, Vietnamese content, own style).
Kept: the `style.css` file. 
Changed: TODO after reviewing the files.
Rejected: TODO after reviewing the files.

## [#2] 2026-11-10: Deciding the format 
Tool: Claude (chat)
Asked for: Draft some possible laylout for the 3 main screen. The layout is in`layouts.html`.
Kept : The created `layouts.html`.
Changed: This is a draft. After planning, the following layout was selected :
- Page 1 : Layout 1B fit perfectly
- Page 2 : For Desktop, chose 2B but with `Chat` and `Book` switch position. For Mobile, layout 2A but the `Chat` is moved to the bottom.
- Page 3 : For Desktop chose 3C but swap `Booking` from left to right. For Mobile, layout 3A fit perfectly.

## [#3] 2026-11-10: First screen : index.html
Tool: Claude (chat)
Asked for: From the [#1] css and [#2] layouts, make the first prototype of `index.html`.
Kept: Edit to `style.css` and `index.html`.
Changed:
- Move the "Thao" section to the navigation bar on top.
- Highlighted service in conversation.
- Minimized the chat space.
- Navigation bar being underlined twice (bug) (fixed)
Rejected: 
- Removed the client name since this is not a website has an account.

## [#4] 2026-11-10 : Second screen : admin.html
Tool: Claude (chat)
Asked for: From the updated css and [#2] layouts, create `admin.html`
Kept: Edit to `style.css` and `admin.html`
Changed
- Move "Gợi ý giờ trống" group inside of Booking box.
- Booking box should use information from Conversation
- Chat box and Conversation should be grouped.
- 2 Box stack horizontal instead of vertical in the same group.
- Fields in Booking size is inconsistence. (fixed)

## [#5] 2026-11-10 : Third screen : booking.html
Tool: Claude (chat)
Asked for: From the update css and [#2] layouts, create `booking.html`
Kept: Edit to `style.css` and `booking.html`
Changed
- Make the "Date Display" center and highlighted.
- Add additional navigation bar for the "Date Display" as the customer may order more than once.
- Add an account display which is forgot during planning

## [#6] 2026-11-10 : Adding account box in others screens.
Tool: Claude (chat)
Asked for: Go back to others screen and use account box.
Kept: Edit to `admin.html` and `index.html`
Changed
- Add an additional role below their name.

