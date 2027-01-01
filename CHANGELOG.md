# Changelog

All notable changes to beads-desk are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.27.0] - 2027-01-01

### Added

- When `bd` refuses a claim because of open blockers, **Claim** now asks whether to claim the issue anyway.

### Changed

- Schema migration errors now explain when to update other `bd` installations or consult the upgrade guide before migrating.

### Fixed

- Consent in `.beads/.env` no longer triggers a workspace database migration through beads-desk.
- beads-desk no longer applies schema migrations from a Dolt remote by automatically fast-forwarding the local database.
- When `bd` refuses to claim or close an issue, the message now shows the reason even if `bd` prints a warning first.

## [0.26.0] - 2026-12-27

### Added

- Local `.html` and `.htm` links in issues now render on an isolated page, expand inline, or open on their own in a new tab. See [HTML page](https://github.com/seungyeop-lee/beads-desk/blob/v0.26.0/USAGE.md#html-page).

## [0.25.0] - 2026-12-24

### Changed

- Korean screens now break lines between words instead of in the middle of a word.

### Fixed

- Secondary text, unselected tabs, and notice messages now have enough contrast to read, and focus outlines are easier to see.
- Syntax colors and folded-code markers in code blocks now have enough contrast in the light theme.
- Built-in text in the rich-text editor, such as code block search and the link address field, now follows the screen language.
- Long labels in issue details and **Previous gate feedback** now wrap inside their chips.
- Long names, titles, error messages, and inline code now wrap within their area instead of overflowing.

## [0.24.0] - 2026-12-11

### Added

- When `bd` refuses to open a workspace because its DB schema is older than the installed `bd`, errors now include a guide in the screen language for running `bd migrate schema`.

### Fixed

- When `bd` refuses to close an issue, the confirmation now names the reason, such as open children or blockers, another assignee, or a pinned issue.
- A pinned issue that `bd` refused to close now asks whether to close it anyway instead of only showing the error.
- Errors from `bd` now show the failure reason written to standard output and leave out permission warnings and duplicated failure summaries.
- beads-desk starts the Dolt server only for workspaces where `bd` manages it, and shows the failure as is when `bd` does not start it.
- Environment variables that point `bd` at another DB or consent to a schema migration are now removed regardless of letter case. On Windows, consent set in the shell no longer authorizes a schema migration. In beads-desk 0.24.0 through 0.26.0, `bd` still honored consent in the workspace's `.beads/.env`, so even a list request could migrate the workspace DB.

## [0.23.1] - 2026-12-10

### Fixed

- New installs open workspace pages again instead of failing with an internal server error.
- Long values in Markdown table cells, such as inline code, now wrap within the cell instead of overflowing into neighboring cells.

## [0.23.0] - 2026-11-28

### Changed

- Mermaid flowcharts in issue descriptions and comments now use rounded right-angle connectors, blue nodes, and blue edge labels by default.

## [0.22.0] - 2026-11-21

### Added

- Dependency graphs now show gates with no prerequisites inside the only task they block and related non-work issues inside the center card.

### Fixed

- Graph cards and epic plan lists now show the issue's stored `bd` status instead of **Other**.
- The **No epic only** filter stays readable as you toggle it. See [Epic membership in the issue list](https://github.com/seungyeop-lee/beads-desk/blob/v0.22.0/USAGE.md#epic-membership-in-the-issue-list).

## [0.21.0] - 2026-11-18

### Added

- The workspace menu at the top right can now open another workspace in a new tab. See [Adding a workspace](https://github.com/seungyeop-lee/beads-desk/blob/v0.21.0/USAGE.md#adding-a-workspace).

### Fixed

- Japanese screens now prefer a Japanese sans-serif font, so kana and kanji render with consistent weight.

## [0.20.0] - 2026-11-15

### Changed

- Dependency graphs now pan just enough to keep a selected issue in view when the side detail panel covers it.

### Fixed

- Closed issue cards in dependency graphs now use a distinct background color and a struck-through title to stand out from open cards.

## [0.19.0] - 2026-11-12

### Changed

- Searching **Issues** now lists ID and title matches before body or comment matches within each group.
- Issue pickers for linking, parent, or replacement issues now show the issue whose ID exactly matches the search first.

### Fixed

- Issue picker suggestions now change selection only when the mouse moves, so keyboard selection stays put when the list opens under the cursor.

## [0.18.1] - 2026-11-10

### Changed

- The rich-text editor now uses the upper toolbar for formatting and inserting links instead of a floating selection toolbar. See [Hover and keyboard explanations](https://github.com/seungyeop-lee/beads-desk/blob/v0.18.1/USAGE.md#hover-and-keyboard-explanations).

### Fixed

- Help and control explanations now use consistent, accessible tooltips across the app. See [Hover and keyboard explanations](https://github.com/seungyeop-lee/beads-desk/blob/v0.18.1/USAGE.md#hover-and-keyboard-explanations).
- Epic membership tooltips now appear only when needed and no longer reopen after closing issue details. See [Epic membership in the issue list](https://github.com/seungyeop-lee/beads-desk/blob/v0.18.1/USAGE.md#epic-membership-in-the-issue-list).
- Chart tooltips now wrap long content without breaking dates or series values. See [Hover and keyboard explanations](https://github.com/seungyeop-lee/beads-desk/blob/v0.18.1/USAGE.md#hover-and-keyboard-explanations).
- Link icons now use balanced proportions consistent with other toolbar icons.

## [0.18.0] - 2026-11-10

### Added

- **Issues** now shows epic membership links and offers a **No epic only** filter. See [Epic membership in the issue list](https://github.com/seungyeop-lee/beads-desk/blob/v0.18.0/USAGE.md#epic-membership-in-the-issue-list).

### Changed

- Linked issues are now organized by creation time within each relation in the detail dialog and side panel. See [Linked issues](https://github.com/seungyeop-lee/beads-desk/blob/v0.18.0/USAGE.md#linked-issues).

### Fixed

- Issue titles now have consistent spacing above epic links, blockers, deferrals, and search matches.
- Read-only Markdown no longer runs editing-state updates when you move the cursor or select text.

## [0.17.0] - 2026-11-08

### Added

- View `.json` and `.jsonl` files with syntax highlighting and formatted or raw views on the text page and in issue previews. See [Text page](https://github.com/seungyeop-lee/beads-desk/blob/v0.17.0/USAGE.md#text-page).

## [0.16.1] - 2026-11-05

### Fixed

- Clicking a file in the diff page's **File tree** scrolls only the diff, no longer scrolling the whole page along with it.

## [0.16.0] - 2026-11-04

### Added

- The diff page's **File tree** now shows file change statuses and visually distinguishes folders from files. See [Diff page](https://github.com/seungyeop-lee/beads-desk/blob/v0.16.0/USAGE.md#diff-page).

## [0.15.0] - 2026-11-04

### Added

- A text page renders `.md` and `.markdown` files and shows `.txt` and `.log` files as they are. See [Text page](https://github.com/seungyeop-lee/beads-desk/blob/v0.15.0/USAGE.md#text-page).

### Changed

- Links to `.md`, `.markdown`, `.txt`, and `.log` files open the text page instead of the raw text. See [Text page](https://github.com/seungyeop-lee/beads-desk/blob/v0.15.0/USAGE.md#text-page).
- Links to `.markdown` files in issue text get a chevron button that expands the file below the paragraph. See [Expanding files in an issue](https://github.com/seungyeop-lee/beads-desk/blob/v0.15.0/USAGE.md#expanding-files-in-an-issue).

## [0.14.0] - 2026-11-03

### Added

- A diff page shows `.diff` and `.patch` files in the allowed directories, opened from a link or directly at `/w/<workspace name>/diff?path=<absolute path of the file>`. The left side lists the changed files as a tree like the **Files changed** tree of a GitHub pull request, with single-child folders merged into one row and folders first, each sorted by name. Clicking a folder collapses or expands it, and clicking a file scrolls the diff on the right to that file. For a file made with `git format-patch`, the commit subject appears above the tree and expands to the rest of the message and the signature. Long lines wrap by default and each wrapped line is marked with ↪. Buttons at the top right show or hide the **File tree**, turn **Wrap lines** on or off, and **Download** the original file. The file tree starts hidden in narrow windows, and the line wrapping choice is kept in the browser. Files larger than 5 MB are not drawn but can still be downloaded.

### Changed

- Links in issue text to `.diff`, `.patch`, `.md`, `.log`, and `.txt` files are shown as ordinary links with a chevron button after the file name instead of chips. Clicking the link opens the file in a new tab, and clicking the chevron button, or pressing Enter or Space on it, expands or collapses the contents below the paragraph. The ↗ icon after the chip is removed.
- Links to `.diff` and `.patch` files open the diff page instead of the raw text, from issue text, the **Open file** link shown for files larger than 1 MB, the link tool's preview, and folder pages.
- The diff and folder pages show a header with only the app name, **Diff viewer** or **Folder viewer**, and the workspace name, without the screen tabs. Their browser tab title starts with the file or folder name, such as `<file name> · <workspace name> · beads-desk`.

### Fixed

- Keyboard focus moved with Tab is outlined inside issue text too: on links, expanded file contents and diff scroll areas, code block buttons, and code blocks in read-only text. The language and copy buttons of a code block become visible when they receive keyboard focus instead of only on hover.
- Pressing Escape while editing a code block no longer closes the dialog around the editor.
- While editing issue text, pressing Tab or Shift+Tab within 2 seconds after Escape moves focus out of the editor instead of indenting, the same as in code blocks, so you can leave the editor with the keyboard.
- In narrow windows, the folder page table keeps room for the name column and scrolls the size and modified time columns sideways instead of squeezing the names.

## [0.13.0] - 2026-11-03

### Added

- Links in issue text to a local folder in the allowed directories open a folder page in the app instead of showing "The file was not found.", whether or not the path ends with `/`. The page lists the folder's items with their names, sizes, and modified times, folders first and each group newest first, and leaves out items whose names start with `.`. It shows the total number of items and the first 200 items, and **Show more** loads the next 200. Clicking a file opens it in a new tab, and clicking a subfolder opens it on the same page. The path bar starts at the linked folder and has no links to the folders above it. Symlinks that point outside the allowed directories, or to a missing target, are listed without a link and marked **Cannot open**. The list does not update by itself; reload the page to see later changes.

## [0.12.0] - 2026-11-01

### Added

- **Browser notifications** in **Settings**: **Play a sound** plays a short chime with each **Needs human** notification, so you notice it even where the system notification makes no sound. It is on by default and can be changed only while **Notify me about new Needs human items** is on. When the chime plays, the system notification is shown silently so the two sounds do not overlap. Browsers block sound in a tab you have not clicked since opening or reloading it, so if the tab showing the notification cannot play sound, another beads-desk tab you have clicked plays the chime.
- When a workspace has **Needs human** items, its browser tab title starts with their count, such as `(2) <workspace name> · beads-desk`, so you can see it from other tabs even when long titles are cut off.

### Fixed

- Each **Needs human** browser notification is shown as a new notification instead of replacing the previous one. Before, Chrome on macOS showed no banner from the second notification on.

## [0.11.0] - 2026-11-01

### Added

- The web UI is available in Japanese. Choose 日本語 in the language picker. When no language has been chosen, the UI uses the browser's first preferred language if it is Korean, English, or Japanese, and English otherwise.
- **Issues** screen: a **Bottlenecks** view tab lists the same issues as the **Now** screen's **Bottlenecks** section in the same order, narrowed by the type, label, date, and search filters. The tab shows the sort order above the table and adds an **Unblocks** column with how many issues become ready when each issue is closed. It comes last, after a divider that separates it from the work-state tabs, and has no color dot. **See all** in the **Now** screen's **Bottlenecks** section opens this tab.

### Changed

- **Now** screen layout: the counts are shown as one row of equal-width summary chips, followed by **Flow**, then two-column rows of **In progress** and **Ready** beside **Blocked**, and **Due dates** beside **Bottlenecks**, then **Epic progress**. Groups are separated by dividers. **Up next** is renamed **Ready**.
- **Now** screen lists show their first 5 entries. **See all** opens the matching view tab on the **Issues** screen when there is one, and otherwise expands the list in place. In wide windows, each list cell grows with its content from one to five rows and scrolls within the cell beyond that, and the shorter column stretches to the height of the longer one. Empty lists show their message in a card, and **Due dates** says when no issues are overdue, due today, or due in the next 3 days.
- **Now** screen: the **Bottlenecks** section no longer shows the sort order line, since the **Bottlenecks** tab shows it.

## [0.10.0] - 2026-10-30

### Added

- **Now** screen: a **Due dates** section lists open issues with a due date in three groups, **Overdue**, **Due today**, and the next 3 days, each ordered by the earliest due time. Overdue follows the same rule as `bd list --overdue`.
- Issue details show a **Due** field where you can set a due date and an optional time, or clear it. Leaving the time empty sets the due time to midnight.
- **Now** screen: a **Bottlenecks** section lists issues that block other issues, sorted by blocked count, then the earliest due time among the blocked issues listed in **Due dates**, then how many issues become ready when the issue is closed, then priority. Each entry shows its current state, how many issues are ready when it is closed, and a link to its blocks chain graph. Blocked issues whose defer date has not come yet are not counted as ready when closed. The first 5 entries are shown, and **See all** expands the rest.
- **Activity** screen and an issue's activity tab: due date changes are listed with the field name **Due** and the new date.
- **Activity** screen: in a workspace where bd's events journal is on, issue deletions are listed as **Deleted** records. A deleted issue keeps only its deletion record.

### Fixed

- Molecule root issues created by `bd mol pour` are treated like epics: they no longer appear as ready or in-progress work on the **Now** screen and board, and are left out of throughput, cycle time, and stale issue counts.

## [0.9.0] - 2026-10-28

### Changed

- Local file links and images in issue bodies can now open files under `~/.beads-starter` in the home directory of the user running the server, including all subdirectories, without setting `BEADS_DESK_LOCAL_FILE_ROOTS`.
- Updated Pele to 1.12.0, Next.js to 16.4.3, Remotion packages to 4.0.539, and pnpm to 12.8.2.

### Fixed

- `pnpm playground` now creates its isolated home directory before starting the server, so issue queries work in a new playground directory.

## [0.8.2] - 2026-10-23

### Fixed

- Expanded `.diff` and `.patch` previews no longer leave an empty strip at the right edge when the diff is short enough not to scroll vertically, and short diffs no longer scroll horizontally. Added and removed lines use dedicated green and red shades, so they stand out clearly from unchanged lines in both themes.

## [0.8.1] - 2026-10-23

### Fixed

- **Needs human** screen: in the wide two-column layout, the request list is capped at 360 px so the detail panel has more room. Long issue IDs wrap within the list.
- Expanded `.diff` and `.patch` previews keep file badges and added/removed line counts within the visible width, even with long paths or while scrolling horizontally. File boundaries, line numbers, and change highlights are easier to distinguish in both themes.
- Development builds no longer show Vue feature-flag warnings in the browser console.

## [0.8.0] - 2026-10-23

### Added

- Links in an issue body to local `.diff`, `.patch`, `.md`, `.log`, and `.txt` files are shown as chips. Clicking a chip, or pressing Enter or Space on it, expands the file contents right below the paragraph or list item that holds the link, without leaving the issue; doing it again collapses them. Click the ↗ icon after the chip, or Cmd/Ctrl-click or middle-click the chip, to open the file in a new tab. A chip stays one chip even when part of the link text has other formatting, such as bold. Files larger than 1 MB are not loaded; a link to open the file is shown instead.
- Expanded `.diff` and `.patch` files are shown as a diff view: each file gets a header with its path, a badge such as `new file` or `renamed`, and its added and removed line counts, and each line shows its old and new line numbers, with added and removed lines shaded and the changed words within a changed line highlighted. A file that cannot be read as a file diff is shown as text with added and removed lines colored.
- Expanded `.md` files are shown as Markdown source with headings, emphasis, links, list markers, and code highlighted, and code blocks in the file are highlighted in their own language with the same colors as code blocks in issue bodies.
- **Activity** screen: in a workspace where bd's events journal is on, edits to an issue's description, status, priority, type, assignee, title, labels, or defer date are listed as **Updated** records with the fields that changed. Where the journal is off, the screen shows the command that turns it on (`bd config set events-journal true`). Only changes made after the journal is on are recorded.
- Epic progress bars also show the child issues whose status is in progress, as a separate segment after the closed ones.

### Changed

- Links to local files and to external addresses such as `https://` open in a new tab, so the issue you were viewing stays open. Links to app screens open in the current tab.
- **Issues** screen: the number next to the screen title is removed, since each view tab already shows its count.
- Screen readers announce the count next to a screen title as the title's description, and each epic card on the **Epics** screen as an article named by the epic title. Hovering the closed/total count on an epic card shows **Closed child issues**.

### Fixed

- An issue's activity tab shows a reopened record as **Reopened the issue.** in the UI language.
- The accessible name of the workspace selector, the comment submit shortcut hint, and errors shown when registering a workspace follow the UI language.
- Closing an issue detail with Escape on the graph screen removes the section from the address along with the issue.
- **Decisions** screen: decisions created at the same time are listed in ID order.

### Security

- Images in the Markdown editor whose address uses a scheme the editor does not allow for links, such as `javascript:`, are no longer loaded.

## [0.7.0] - 2026-10-21

### Added

- Windows support. Install beads-desk with npm and run `bd-desk start`, `restart`, and `stop` on Windows. The server finds `bd` installed with npm (`npm install -g @beads/bd`) and runs its `bd.exe` directly. If the server cannot run `bd`, `bd-desk start` tells you to set `BD_BIN` to the full path of `bd.exe`. Starting beads-desk from a path that differs from the workspace path only in letter case opens the same workspace.
- Absolute-path file links and images in an issue body also open when the path starts with a Windows drive letter, such as `C:\Users\me\report.md` or `C:/tmp/a.png`. This includes reference-style links and images, and you can enter a drive path as a link address in the Markdown editor's link tool. A backslash before punctuation, as in `C:\work\.beads\a.md`, is kept when you open, copy, edit, or save the link.
- On Windows, local file links outside the workspace open from `%TEMP%`, not from `C:\tmp` or `C:\var\tmp`, and `~\` in `BEADS_DESK_LOCAL_FILE_ROOTS` means your home directory. A file whose path was replaced by a symbolic link or another file after the server checked it does not open.

## [0.6.1] - 2026-10-21

### Changed

- The top tabs are grouped in the order **Now**, **Needs human**, **Activity** | **Issues**, **Epics**, **Board** | **Decisions**, **Hygiene**, with a divider between groups.
- **Epics** screen: the **Search ID or title** field moves to the right end of the screen title row, and the space below the title row is the same as on the other list screens.

### Fixed

- The top header stays at the top of the window even when you scroll to the end of a long screen.
- **Needs human** screen: when the request you were viewing is closed and the next request is shown, the page scrolls to the top in a wide window, or to the top of the new request's panel in a narrow window, so you can tell that the request changed.
- **Epics** screen: the status chip, the progress bar or closed date, and the progress count of each card have fixed widths, and the count is split into a closed/total column and a percent column, so the columns line up across open and closed epics and across counts with different numbers of digits, also at medium widths where the actions wrap to a second line. Cards are shorter and closer together.
- **Epics** screen: in an expanded epic's child list, the **View order** link of a child epic row no longer touches the right border of the table.

## [0.6.0] - 2026-10-20

### Added

- **Epics** screen: a **Search ID or title** field. While you search, only matching epics are shown, and a collapsed group or an epic card whose child epic matches is expanded. Clearing the search restores the groups and cards you had expanded before.

### Changed

- **Epics** screen: epics are split into **Open epics** and **Closed epics** groups, and **Closed epics** is collapsed at first. A closed epic card shows the date it was closed and its closed/total child issues instead of a progress bar.
- **Epics** screen: among open epics with the same priority, the most recently created one comes first, and closed epics are listed with the most recently closed first.

### Fixed

- **Needs human** browser notifications are no longer shown for a workspace you are looking at in any focused beads-desk tab. Before, only the tab that held the connection to the server was checked, so you could be notified about the workspace on your screen.

## [0.5.0] - 2026-10-20

### Added

- **Activity** screen, next to **Needs human** in the top tabs: issues created, closed, and commented on across the workspace, newest first. Each row shows the time, the kind of record, the issue ID and title, the author, and the close reason or the start of the comment, and clicking a row opens the issue detail on top of the screen. It shows 50 records at first and 50 more each time you click **Show more**, and you can narrow it with **Dates**. Records added since your last visit are separated by a **Seen on your last visit** divider. Gate records are left out.
- **Browser notifications** in **Settings**: turn on **Notify me about new Needs human items** to get a system notification when a workspace open in a beads-desk tab gets a new **Needs human** item, even while you work in another window. Clicking the notification opens that workspace's **Needs human** screen in a new tab. No notification is shown while you are looking at that workspace in a focused tab.

### Changed

- **Issues** screen: search also finds issues by words in the design, acceptance criteria, notes, and comments, not only in the ID, title, and description. Below each matching row, the fields that matched are listed with an excerpt in which every match of the search text is bold.
- In the **Issues** and **Epics** tables, clicking the **Awaiting human** link of an issue blocked by a human gate opens the issue detail scrolled to the gate's **Response** field.

### Fixed

- When a dialog opens, the page behind it dims once, evenly over 0.3 seconds, instead of in two steps or all at once.
- **Hygiene** screen: in the wide two-column layout, each column stacks its own cards, so a long **Missing sections** list no longer pushes the **Orphaned issues** card below the first screen.
- **Issues** screen: in a narrow window of a browser whose scrollbars take up space, the horizontal scrollbar of the view tabs no longer appears between the selected tab's underline and the line below the tabs.

## [0.4.0] - 2026-10-20

### Added

- Click a Mermaid diagram in an issue description, a comment, or the Markdown editor preview, or press Enter or Space on it, to enlarge it in a dialog that nearly fills the screen.
- The browser tab title of a workspace screen is `<workspace name> · beads-desk`, so you can tell tabs of different workspaces apart.

### Changed

- Every screen URL starts with `/w/<workspace name>`, and each tab shows the workspace in its own URL, so you can keep several workspaces open side by side in separate tabs. The workspace selector moves only the current tab to another workspace. A URL without a workspace name opens the same screen in the only added workspace, or asks you to choose one when several are added.
- `bd-desk start` prints the URL of the current directory's workspace, such as `http://127.0.0.1:3000/w/my-project`, whether it starts the server or adds the workspace to a running one. `bd-desk restart` keeps the added workspaces and their URLs, and prints the current directory's workspace URL if that workspace was added.
- **Blocks graph** opened from an issue detail opens on top of the detail. Closing the graph returns to the detail and side panel you were reading without loading or opening them again.
- Escape closes one step at a time: when a side panel is open in an issue detail, Escape closes only the side panel, and in a graph it closes the side panel, then the detail, then the graph. This also works when you press Escape repeatedly without clicking the page.
- **Epics** screen: epics whose parent is an epic are no longer listed as their own cards. In an expanded epic's child list, a child epic row shows a progress bar with closed/total · % of its direct child issues instead of its child count next to the title, and a **View order** link instead of the dependency counts.

### Fixed

- `webm` and `mp4` files opened from local file links play in the browser, and you can seek with the playback bar.
- The favicon is easier to see on light browser tabs: the beads are larger and have a darker outline.

## [0.3.1] - 2026-10-20

### Fixed

- Open `feature` issues can be claimed with **Claim** in the issue detail even when they have child issues, because `bd` treats a feature as work at the same level as a task. In an epic's **View order**, features with no blocks dependency are listed under **No blocks dependency**.
- `milestone` issues are treated like epics and decisions, as issues that are not worked on directly. They are no longer shown as ready or in progress, listed under **Up next** on the **Now** screen, placed on the **Board**, or listed under **Stale issues** on the **Hygiene** screen. They are left out of the **Flow** counts and durations on the **Now** screen and cannot be claimed. In an epic's **View order**, milestones and decisions are no longer listed under **No blocks dependency**.
- Decisions and other epics can be picked as a parent or child issue: in **Linked issues** in the issue detail, in the parent search of the **New issue** dialog, and in **Add an existing issue as a child** on the **Epics** screen.

## [0.3.0] - 2026-10-19

### Added

- **Issues** screen: the filter bar has a **Labels** menu. Pick one or more labels to show only issues that have any of them, or pick **No labels** to show issues without labels. The selected labels stay in the page address.

### Changed

- **Issues** and **Epics** tables: the **Assignee** column is replaced by a **Labels** column. It shows the first label as a chip and counts the rest as +N, and hovering over the cell lists every label. The `human` label is left out because the **Needs human** chip next to the title already shows it.
- Mermaid diagram previews in the Markdown editor are drawn in the current theme's colors and follow a light or dark theme switch without redrawing.
- Live updates start faster when you navigate to another page, because the server no longer re-reads the workspace's change baseline each time.

### Fixed

- Code blocks in the dark theme: syntax highlighting, the current line, selected text, the caret, matching-word and search highlights, the autocomplete list, folded code, snippet fields, and the go-to-line dialog are now readable. The go-to-line dialog's close button is drawn without a border, like the search panel's close button.
- **Needs human** screen: after you respond to or dismiss a question or human gate, including from an issue detail dialog opened on this screen, the confirmation notice appears even when the issue detail finished loading before the list.
- `bd-desk start` finds the workspace in a repository whose `.beads` directory contains only a `redirect` file, such as a repository linked to a repo hub, as long as the redirect target has a config or database file.

## [0.2.2] - 2026-10-18

### Fixed

- When an issue is blocked by a gate that is not a human gate, the blocked line on the **Now** screen, in the **Issues** and **Epics** tables, and on **Board** cards shows the gate's title instead of only its ID.

## [0.2.1] - 2026-10-18

### Fixed

- **New issue** dialog: the title field gets focus when the dialog opens, so you can start typing the title right away.

## [0.2.0] - 2026-10-18

### Added

- Click an issue ID on any screen to copy the full ID to the clipboard, not only in the issue table. This works on the Now, Needs human, Epics, Hygiene, Board, and Decisions screens, in graph cards, and in the issue detail and its dialogs. Where the whole row or card is a link or can be dragged, clicking the ID only copies it, and clicking anywhere else opens, selects, or drags the card as before.

### Changed

- **Epics** screen: an expanded epic lists its child issues in ascending ID order instead of grouping them by status. Child issues still appear right below their parent.

## [0.1.0] - 2026-10-18

The first public release of beads-desk, a local web UI for the Beads (`bd`) issue tracker.

### Added

- **Now** screen: shows what is in progress, what is up next, what is blocked, how far each open epic has come, and how many issues were created and closed over the last 7 days.
- **Needs human** screen: collects the questions (issues labeled `human`) and human gates that agents handed to a person. Respond to or dismiss them on this screen.
- **Decisions** screen: lists `decision` issues, split into active and closed decisions, with the decisions each one supersedes or is superseded by.
- **Linked issues** in the issue detail, grouped by relation (Blocked by, Blocks, Parent, Child, Related). Click one to read it in a side panel next to the current issue.
- **Graph** views: Blocks graph shows the blocks chain around an issue, and View order arranges an epic's issues into stages by their blocks dependencies.
- **Board** screen: a kanban board with Blocked, Ready, In progress, and Closed columns. Drag a card to Ready, In progress, or Closed to change its status.
- **Live updates**: changes made with `bd` in the terminal appear on every open tab within a few seconds without reloading.
- Issues, Epics, and Hygiene screens.
- English and Korean UI that follows the browser language and can be changed in Settings.
- `bd-desk` CLI with `start`, `stop`, and `restart` commands and the `--port`, `--open`, and `--version` options. Running `start` in another beads workspace adds it to the running server.
- The server listens only on `127.0.0.1` and rejects requests whose `Host` header is not `localhost`, `127.0.0.1`, or `[::1]`, to block DNS rebinding.
