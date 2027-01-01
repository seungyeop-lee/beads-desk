# beads-desk

🇺🇸 English | 🇰🇷 [한국어](https://github.com/seungyeop-lee/beads-desk/blob/main/README.ko.md) | 🇯🇵 [日本語](https://github.com/seungyeop-lee/beads-desk/blob/main/README.ja.md)

A local web UI for [Beads](https://github.com/gastownhall/beads) (`bd`) for reviewing what your agents leave in the tracker: the plans they lay out, the decisions they record, the diagrams and screenshots they attach, and the questions they leave for you. Read and edit your issues in the browser while you and your agents keep using `bd` in the terminal.

[![beads-desk demo starting at the top of the Now screen and moving down to its due dates and bottlenecks, then opening an issue due today: its blocks graph, a sequence diagram enlarged from the checkout issue it waits on, a screenshot attached to that issue, and a payment decision with the earlier decision it replaced](https://raw.githubusercontent.com/seungyeop-lee/beads-desk/cd15db41ea79bfcaa588d5436fe8a76362d2d108/docs/beads-desk-intro.gif)](https://seungyeop-lee.github.io/beads-desk/beads-desk-intro.mp4)

## Features

### Browse every issue by work state

- **Issues** groups every issue by work state, such as **In progress**, **Ready**, **Blocked**, **Deferred**, and **Closed**. Use the tabs to show one state or the **Bottlenecks** view.
- Narrow the list by type, label, created or closed date, or **No epic only**. Issues that belong to an epic link to it.
- Search covers IDs, titles, bodies, and comments, and shows where the term appears in a body or comment.
- Change an issue's status and priority right in the list.

![Issues screen grouping all issues by work state, with view tabs, filters, type tags, status and priority chips, and the epic each issue belongs to](https://raw.githubusercontent.com/seungyeop-lee/beads-desk/cd15db41ea79bfcaa588d5436fe8a76362d2d108/docs/screenshots/issues.png)

### See what to unblock next

- **Now** lists open issues with a due date in three groups: **Overdue**, **Due today**, and the next 3 days. Set or clear an issue's due date in its details.
- **Bottlenecks** lists the issues that block other issues, sorted by how many issues wait on them. Each entry shows the waiting issues that have a due date and how many issues become ready once it is closed.
- The full list is in the **Bottlenecks** view of the **Issues** screen.
- The same screen also counts in-progress, ready, and blocked issues, charts the last 7 days, and shows epic progress.

![Now screen with due dates grouped into overdue, due today, and the next 3 days, bottlenecks sorted by how many issues wait on them, and epic progress bars](https://raw.githubusercontent.com/seungyeop-lee/beads-desk/cd15db41ea79bfcaa588d5436fe8a76362d2d108/docs/screenshots/now.png)

### Review the plan stage by stage

- **View order** on an epic splits its issues into stages by their `blocks` dependencies, marks the stage in progress, and shows blockers outside the epic.
- A gate with no prerequisites that blocks just one task appears inside that task's card. Select its row to open the gate.
- **Blocks graph** shows the chain of work before and after an issue, with related decisions inside the center card.

![Five-stage epic graph with an open human gate inside the purple-bordered final task card](https://raw.githubusercontent.com/seungyeop-lee/beads-desk/cd15db41ea79bfcaa588d5436fe8a76362d2d108/docs/screenshots/graph.png)

### Read what agents attach

- Markdown and Mermaid diagrams render in descriptions and comments. Click a diagram to enlarge it.
- [Local file links](https://github.com/seungyeop-lee/beads-desk/blob/main/USAGE.md#local-file-links-in-issues) open in the app: images show in the issue, and `.webm` and `.mp4` recordings play.
- `.md`, `.markdown`, `.txt`, `.log`, `.json`, and `.jsonl` links open on a [text page](https://github.com/seungyeop-lee/beads-desk/blob/main/USAGE.md#text-page): rendered Markdown, unchanged text and logs, or highlighted JSON and JSONL with Pretty/raw switching.
- `.html` and `.htm` links render on an isolated [HTML page](https://github.com/seungyeop-lee/beads-desk/blob/main/USAGE.md#html-page). Expand the report inline or open just the page in a new tab.
- `.diff` and `.patch` links open on a [diff page](https://github.com/seungyeop-lee/beads-desk/blob/main/USAGE.md#diff-page) that lists the changed files as a tree and wraps long lines.
- The chevron button next to these links [expands the file](https://github.com/seungyeop-lee/beads-desk/blob/main/USAGE.md#expanding-files-in-an-issue) below the paragraph; JSON and JSONL start in Pretty view and can switch to highlighted raw text and back.

![Issue detail showing a Mermaid sequence diagram, a screenshot of a checkout page from a local file, and links to a Markdown note and a diff, each with a chevron button, expanded below the paragraph: the note with syntax highlighting and the diff with line numbers and the changed words highlighted](https://raw.githubusercontent.com/seungyeop-lee/beads-desk/cd15db41ea79bfcaa588d5436fe8a76362d2d108/docs/screenshots/attachments.png)

![Diff page for a git format-patch file, with the commit subject and a tree of changed files on the left and the diff on the right, its long lines wrapped and marked](https://raw.githubusercontent.com/seungyeop-lee/beads-desk/cd15db41ea79bfcaa588d5436fe8a76362d2d108/docs/screenshots/diff.png)

### Keep decisions on record

- `decision` issues get their own screen, split into active and closed decisions.
- Each decision links to the decisions it supersedes and the one that superseded it.

![Decisions screen splitting active and closed decisions, with supersedes and superseded-by links](https://raw.githubusercontent.com/seungyeop-lee/beads-desk/cd15db41ea79bfcaa588d5436fe8a76362d2d108/docs/screenshots/decisions.png)

### Answer what your agents ask

- **Needs human** collects the questions (issues labeled `human`) and human gates left for you, with the work each gate holds.
- Respond or dismiss in place. Closing a gate unblocks the work behind it.
- Turn on [browser notifications](https://github.com/seungyeop-lee/beads-desk/blob/main/USAGE.md#browser-notifications) to hear about new items while you work elsewhere.

![Needs human screen with a response typed for the selected gate and the task that gate blocks](https://raw.githubusercontent.com/seungyeop-lee/beads-desk/cd15db41ea79bfcaa588d5436fe8a76362d2d108/docs/screenshots/needs-human.png)

### See what happened while you were away

- **Activity** lists the issues created, closed, and commented on across the workspace, newest first.
- Issue edits (description, status, title, labels, and more) and deletions also appear once you turn on bd's events journal with `bd config set events-journal true`, starting from changes made after that.
- A **Seen on your last visit** divider marks where you left off.

![Activity screen listing issues created, closed, and commented on today, with a Seen on your last visit divider above older records](https://raw.githubusercontent.com/seungyeop-lee/beads-desk/cd15db41ea79bfcaa588d5436fe8a76362d2d108/docs/screenshots/activity.png)

### Keep the tracker tidy

- **Hygiene** finds stale issues, open issues mentioned in commits, issues missing the sections `bd` recommends, possible duplicates, and epics ready to close.
- Close a duplicate from the same screen.

![Hygiene screen with stale issues, possible duplicates, missing sections, epics ready to close, and orphaned issues](https://raw.githubusercontent.com/seungyeop-lee/beads-desk/cd15db41ea79bfcaa588d5436fe8a76362d2d108/docs/screenshots/hygiene.png)

### Also in beads-desk

| Screen | What it shows                                                        |
| ------ | -------------------------------------------------------------------- |
| Epics  | Open and closed epics with their progress, searchable by ID or title |
| Board  | Cards you drag to change status                                      |

- A side panel opens a linked issue beside the one you are reading.
- Every read and change goes through the `bd` CLI, and changes made with `bd` show up in open tabs within seconds.
- Each tab can show a different workspace.
- English, Korean, and Japanese UI, light and dark themes, set in **Settings**.

## Requirements

- macOS, Linux, or Windows. Tested with `bd` 1.5.1 on macOS. The Windows CI on the GitHub Actions `windows-latest` runner installs beads-desk with npm and uses a workspace in embedded mode. It is set up to check `bd` 1.5.1 installed with npm and the latest `bd` release installed with the install script.
- Node.js 22 or later
- The `bd` CLI, version 1.4.0 or later. Tested on macOS with 1.4.0 and 1.5.1, but not with the versions in between. Versions newer than 1.5.1 also run, but may include changes that have not been checked yet. If `bd` is not on your `PATH`, set the `BD_BIN` environment variable to the path of the executable when you start the server.
  - On Windows, the server finds `bd` installed with npm (`npm install -g @beads/bd`) automatically; if it cannot find a `bd` installed another way, set `BD_BIN` as shown in [Troubleshooting](https://github.com/seungyeop-lee/beads-desk/blob/main/USAGE.md#troubleshooting).
- A beads workspace: a directory where you ran `bd init`

## Getting started

1. Install with npm:

   ```sh
   npm install -g @seungyeop-lee/beads-desk
   ```

   Or with pnpm. If you have never installed a global package with pnpm, run `pnpm setup` once and open a new shell first.

   ```sh
   pnpm add -g @seungyeop-lee/beads-desk
   ```

2. In a beads workspace directory or any of its subdirectories, start the server:

   ```sh
   bd-desk start --open
   ```

   The server runs in the background, opens the UI in your browser, and listens only on `127.0.0.1`, so only this computer can reach it.

- **Stop:** run `bd-desk stop`.
- **Update:** run the install command again, then `bd-desk restart`. The [changelog](https://github.com/seungyeop-lee/beads-desk/blob/main/CHANGELOG.md) lists what changed.
- **More:** the [usage guide](https://github.com/seungyeop-lee/beads-desk/blob/main/USAGE.md) covers commands, options, multiple workspaces, notifications, local file links, uninstalling, and troubleshooting.

## Contributing

Bug reports and feature ideas are welcome as GitHub issues; pull requests are not accepted. See [CONTRIBUTING.md](https://github.com/seungyeop-lee/beads-desk/blob/main/CONTRIBUTING.md).

## Acknowledgements

beads-desk was inspired by [mantoni/beads-ui](https://github.com/mantoni/beads-ui).

## License

[MIT](https://github.com/seungyeop-lee/beads-desk/blob/main/LICENSE)
