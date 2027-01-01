# beads-desk

🇺🇸 [English](https://github.com/seungyeop-lee/beads-desk/blob/main/README.md) | 🇰🇷 한국어 | 🇯🇵 [日本語](https://github.com/seungyeop-lee/beads-desk/blob/main/README.ja.md)

에이전트가 [Beads](https://github.com/gastownhall/beads)(`bd`)에 남긴 기록을 검토하는 로컬 웹 UI입니다. 에이전트가 세운 계획, 기록한 결정, 첨부한 그림과 스크린샷, 사람에게 남긴 질문을 브라우저에서 읽을 수 있습니다. 사용자와 에이전트가 터미널에서 `bd`를 쓰는 동안에도, 같은 이슈를 브라우저에서 보고 고칠 수 있습니다.

[![beads-desk demo starting at the top of the Now screen and moving down to its due dates and bottlenecks, then opening an issue due today: its blocks graph, a sequence diagram enlarged from the checkout issue it waits on, a screenshot attached to that issue, and a payment decision with the earlier decision it replaced](https://raw.githubusercontent.com/seungyeop-lee/beads-desk/cd15db41ea79bfcaa588d5436fe8a76362d2d108/docs/beads-desk-intro.gif)](https://seungyeop-lee.github.io/beads-desk/beads-desk-intro.mp4)

## 기능

### 작업 상태별로 모든 이슈 보기

- **이슈** 화면은 모든 이슈를 **진행 중**, **바로 작업 가능**, **막힘**, **보류**, **닫힘** 같은 작업 상태로 묶어 보여 줍니다. 탭으로 상태 하나나 **병목** 보기만 골라 볼 수 있습니다.
- 유형, 라벨, 생성일이나 닫은 날짜, **epic 미소속만**으로 목록을 좁힙니다. 에픽에 속한 이슈에는 그 에픽으로 가는 링크가 붙습니다.
- 검색은 ID, 제목, 본문, 댓글까지 찾고, 검색어가 본문이나 댓글의 어디에 나오는지 함께 보여 줍니다.
- 이슈의 상태와 우선순위는 목록에서 바로 바꿉니다.

![Issues screen grouping all issues by work state, with view tabs, filters, type tags, status and priority chips, and the epic each issue belongs to](https://raw.githubusercontent.com/seungyeop-lee/beads-desk/cd15db41ea79bfcaa588d5436fe8a76362d2d108/docs/screenshots/issues.png)

### 먼저 풀어야 할 일 찾기

- **지금** 화면은 마감일이 있는 열린 이슈를 **기한 초과**, **오늘 마감**, 3일 이내로 나눠 보여 줍니다. 마감일은 이슈 상세에서 정하거나 지웁니다.
- **병목**은 다른 이슈를 막고 있는 이슈를, 기다리는 이슈가 많은 순서로 보여 줍니다. 항목마다 기다리는 이슈 가운데 마감일이 있는 이슈와, 그 이슈를 닫으면 바로 작업할 수 있게 되는 이슈 수가 나옵니다.
- 전체 목록은 **이슈** 화면의 **병목** 보기에 있습니다.
- 같은 화면에서 진행 중·바로 작업 가능·막힌 이슈 수, 최근 7일 차트, 에픽 진행률도 볼 수 있습니다.

![Now screen with due dates grouped into overdue, due today, and the next 3 days, bottlenecks sorted by how many issues wait on them, and epic progress bars](https://raw.githubusercontent.com/seungyeop-lee/beads-desk/cd15db41ea79bfcaa588d5436fe8a76362d2d108/docs/screenshots/now.png)

### 계획을 단계별로 검토하기

- 에픽의 **순서 보기**는 이슈를 `blocks` 관계에 따라 단계로 나누고, 진행 중인 단계와 에픽 밖에서 막고 있는 이슈를 표시합니다.
- 선행 조건 없이 작업 하나만 막는 gate는 그 작업 카드 안에 표시됩니다. 줄을 누르면 gate 상세가 열립니다.
- **선행·후속 그래프**는 이슈 앞뒤의 작업을 이어 보여 줍니다. 관련 결정은 기준 카드 안에서 확인합니다.

![다섯 단계 에픽 그래프에서 마지막 작업이 보라색 테두리로 강조되고 카드 안에 열린 human gate가 표시된 모습](https://raw.githubusercontent.com/seungyeop-lee/beads-desk/cd15db41ea79bfcaa588d5436fe8a76362d2d108/docs/screenshots/graph.png)

### 에이전트가 첨부한 자료 읽기

- 설명과 댓글의 Markdown과 Mermaid 그림을 그려 보여 줍니다. 그림을 누르면 크게 볼 수 있습니다.
- [로컬 파일 링크](https://github.com/seungyeop-lee/beads-desk/blob/main/USAGE.ko.md#이슈-본문의-로컬-파일-링크)는 앱 안에서 열립니다. 이미지는 이슈 안에 보이고, `.webm`과 `.mp4` 녹화는 재생됩니다.
- `.md`, `.markdown`, `.txt`, `.log`, `.json`, `.jsonl` 링크는 [텍스트 화면](https://github.com/seungyeop-lee/beads-desk/blob/main/USAGE.ko.md#텍스트-화면)으로 열립니다. Markdown은 렌더링하고 텍스트와 로그는 원문으로, JSON과 JSONL은 구문 강조와 Pretty/원문 전환으로 보여 줍니다.
- `.html`, `.htm` 링크는 앱과 격리된 [HTML 화면](https://github.com/seungyeop-lee/beads-desk/blob/main/USAGE.ko.md#html-화면)에서 렌더링합니다. 본문에서 펼쳐 보거나 페이지만 새 탭에서 열 수도 있습니다.
- `.diff`와 `.patch` 링크는 바뀐 파일을 트리로 보여 주고 긴 줄을 줄바꿈하는 [diff 화면](https://github.com/seungyeop-lee/beads-desk/blob/main/USAGE.ko.md#diff-화면)으로 열립니다.
- 이 링크들 옆의 chevron 버튼은 [문단 아래에 파일 내용을 펼칩니다](https://github.com/seungyeop-lee/beads-desk/blob/main/USAGE.ko.md#이슈-화면에서-파일-내용-펼치기). JSON과 JSONL은 Pretty로 시작하고 강조한 원문으로 전환하거나 다시 돌아올 수 있습니다.

![Issue detail showing a Mermaid sequence diagram, a screenshot of a checkout page from a local file, and links to a Markdown note and a diff, each with a chevron button, expanded below the paragraph: the note with syntax highlighting and the diff with line numbers and the changed words highlighted](https://raw.githubusercontent.com/seungyeop-lee/beads-desk/cd15db41ea79bfcaa588d5436fe8a76362d2d108/docs/screenshots/attachments.png)

![Diff page for a git format-patch file, with the commit subject and a tree of changed files on the left and the diff on the right, its long lines wrapped and marked](https://raw.githubusercontent.com/seungyeop-lee/beads-desk/cd15db41ea79bfcaa588d5436fe8a76362d2d108/docs/screenshots/diff.png)

### 결정 기록 남기기

- `decision` 타입 이슈를 따로 모아 유효한 결정과 닫힌 결정으로 나눠 보여 줍니다.
- 결정마다 그 결정이 대체한 결정과 그 결정을 대체한 결정이 링크로 나옵니다.

![Decisions screen splitting active and closed decisions, with supersedes and superseded-by links](https://raw.githubusercontent.com/seungyeop-lee/beads-desk/cd15db41ea79bfcaa588d5436fe8a76362d2d108/docs/screenshots/decisions.png)

### 에이전트의 질문에 답하기

- **판단 기다림** 화면은 사람에게 넘긴 질문(`human` 라벨이 붙은 이슈)과 확인 요청(human gate)을, 각 확인 요청이 막고 있는 작업과 함께 모아 보여 줍니다.
- 이 화면에서 바로 응답하거나 응답 없이 닫을 수 있습니다. 확인 요청을 닫으면 그 뒤에 있던 작업이 풀립니다.
- [브라우저 알림](https://github.com/seungyeop-lee/beads-desk/blob/main/USAGE.ko.md#브라우저-알림)을 켜면 다른 창에서 일하는 중에도 새 항목을 알 수 있습니다.

![Needs human screen with a response typed for the selected gate and the task that gate blocks](https://raw.githubusercontent.com/seungyeop-lee/beads-desk/cd15db41ea79bfcaa588d5436fe8a76362d2d108/docs/screenshots/needs-human.png)

### 자리를 비운 동안 생긴 일 보기

- **활동** 화면은 workspace 전체에서 이슈를 만들고 닫고 댓글을 단 기록을 새것부터 보여 줍니다.
- 이슈를 고친 기록(설명, 상태, 제목, 라벨 등)과 지운 기록은 `bd config set events-journal true`로 bd의 events journal을 켜면, 켠 뒤에 생긴 변경부터 함께 보입니다.
- **여기부터 지난번에 본 기록** 구분선이 지난번에 어디까지 봤는지 표시합니다.

![Activity screen listing issues created, closed, and commented on today, with a Seen on your last visit divider above older records](https://raw.githubusercontent.com/seungyeop-lee/beads-desk/cd15db41ea79bfcaa588d5436fe8a76362d2d108/docs/screenshots/activity.png)

### 트래커 정리하기

- **정리** 화면은 오래 방치된 이슈, 커밋에 언급됐지만 아직 열린 이슈, `bd`가 권하는 섹션이 빠진 이슈, 중복 후보, 닫을 수 있는 에픽을 찾아 줍니다.
- 중복 후보는 같은 화면에서 중복으로 닫을 수 있습니다.

![Hygiene screen with stale issues, possible duplicates, missing sections, epics ready to close, and orphaned issues](https://raw.githubusercontent.com/seungyeop-lee/beads-desk/cd15db41ea79bfcaa588d5436fe8a76362d2d108/docs/screenshots/hygiene.png)

### 그 밖의 기능

| 화면 | 보여 주는 것                                            |
| ---- | ------------------------------------------------------- |
| 에픽 | 열린 에픽과 닫힌 에픽의 진행률, ID나 제목으로 찾는 검색 |
| 보드 | 끌어 놓아 상태를 바꾸는 카드                            |

- 옆 패널로 보던 이슈 옆에 연결된 이슈를 열어 읽을 수 있습니다.
- 모든 읽기와 변경은 `bd` CLI를 거치고, `bd`로 바꾼 내용은 몇 초 안에 열린 탭에 나타납니다.
- 탭마다 다른 workspace를 볼 수 있습니다.
- 화면은 영어, 한국어, 일본어와 라이트·다크 테마를 지원하며 **설정**에서 바꿉니다.

## 요구 사항

- macOS, Linux 또는 Windows. `bd` 1.5.1로 macOS에서 테스트했습니다. GitHub Actions의 `windows-latest` runner에서 실행하는 Windows CI는 beads-desk를 npm으로 설치하고 embedded mode workspace를 씁니다. 이 CI는 npm으로 설치한 `bd` 1.5.1과 설치 스크립트로 설치한 최신 `bd` release를 검사하도록 설정되어 있습니다.
- Node.js 22 이상
- `bd` CLI 1.4.0 이상. macOS에서 1.4.0과 1.5.1로 테스트했으며, 그 사이 버전은 테스트하지 않았습니다. 1.5.1보다 새로운 버전에서도 실행되지만, 아직 확인하지 않은 변경이 있을 수 있습니다. `bd`가 `PATH`에 없으면 서버를 시작할 때 `BD_BIN` 환경 변수에 실행 파일 경로를 넣습니다.
  - Windows에서는 npm으로 설치한 `bd`(`npm install -g @beads/bd`)를 서버가 자동으로 찾고, 다른 방법으로 설치한 `bd`를 찾지 못하면 [문제 해결](https://github.com/seungyeop-lee/beads-desk/blob/main/USAGE.ko.md#문제-해결)에 나온 대로 `BD_BIN`을 지정합니다.
- beads workspace: `bd init`을 실행한 디렉터리

## 시작하기

1. npm으로 설치합니다.

   ```sh
   npm install -g @seungyeop-lee/beads-desk
   ```

   pnpm으로도 설치할 수 있습니다. pnpm으로 전역 패키지를 설치한 적이 없다면 먼저 `pnpm setup`을 한 번 실행하고 새 셸을 엽니다.

   ```sh
   pnpm add -g @seungyeop-lee/beads-desk
   ```

2. beads workspace 디렉터리나 그 하위 디렉터리에서 서버를 시작합니다.

   ```sh
   bd-desk start --open
   ```

   서버는 background에서 실행되고 브라우저에 화면을 엽니다. `127.0.0.1`에서만 요청을 받으므로 이 컴퓨터에서만 화면을 열 수 있습니다.

- **중지:** `bd-desk stop`을 실행합니다.
- **업데이트:** 설치 명령을 다시 실행한 뒤 `bd-desk restart`를 실행합니다. 바뀐 내용은 [변경 내역](https://github.com/seungyeop-lee/beads-desk/blob/main/CHANGELOG.md)에 있습니다.
- **더 보기:** [사용 안내](https://github.com/seungyeop-lee/beads-desk/blob/main/USAGE.ko.md)에 명령, 옵션, 여러 workspace 함께 쓰기, 알림, 로컬 파일 링크, 삭제, 문제 해결이 있습니다.

## 기여

버그 제보와 기능 제안은 GitHub 이슈로 받고, pull request는 받지 않습니다. 자세한 내용은 [CONTRIBUTING.md](https://github.com/seungyeop-lee/beads-desk/blob/main/CONTRIBUTING.md)를 참고해 주세요.

## 감사의 말

beads-desk는 [mantoni/beads-ui](https://github.com/mantoni/beads-ui)에서 영감을 받았습니다.

## 라이선스

[MIT](https://github.com/seungyeop-lee/beads-desk/blob/main/LICENSE)
