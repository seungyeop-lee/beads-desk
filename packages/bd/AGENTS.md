# packages/bd 검증

## 구성

- `src/issue.ts`: 이슈 model type과 bd JSON 파서, bd가 정한 개념의 판정. public `./issue` entry입니다.
- `src/issueQueries.ts`, `src/gateQueries.ts`, `src/hygieneQueries.ts`, `src/eventsJournal.ts`, `src/bdVersion.ts`, `src/changeFingerprint.ts`: 조회 대상별 읽기. 읽기를 더할 때는 대상에 맞는 파일에 넣습니다.
- `src/issueList.ts`: 목록을 읽는 bd 명령의 인자 조립과 이슈 목록 해석. `src/bdJson.ts`: bd JSON 출력에서 값을 꺼내는 공통 규칙. 둘 다 public entry로 내보내지 않습니다.
- `src/mutations.ts`: 쓰기 명령. `src/runBd.ts`: bd 실행 큐와 오류 해석. `src/schemaMigration.ts`: bd가 이전 schema의 DB라서 거절한 종류의 판정. `src/bdBin.ts`: 실행 파일 찾기.

이 패키지의 unit test는 저장해 둔 bd 출력으로 해석을 확인하므로, 설치된 bd의 출력 형식이 바뀌어도 통과합니다. bd를 업데이트했거나 이 패키지의 출력 해석을 고쳤다면 저장소 루트에서 `pnpm run test:bd`를 실행합니다. 이 명령은 임시 디렉터리에 bd workspace를 만들고 설치된 bd로 adapter를 실행합니다(`src/realBd`, 약 45초). bd와 Dolt CLI(`dolt`)가 설치되어 있어야 하며, `pnpm run check`와 hook에서는 실행되지 않습니다. Dolt CLI는 DB를 이전 schema로 되돌리고 임시 포트에 `dolt sql-server`를 띄워 migration 거절을 재현하고, 앱이 실행한 명령이 DB를 migration하지 않았는지 읽는 데 씁니다.

`test:bd`는 빈 HOME에서 `BD_`와 `BEADS_` 환경 변수를 지우고 실행합니다(`vitest.real-bd.config.ts`, `src/realBd/isolatedHome.testkit.ts`). 사용자의 bd 설정이 전달되면 테스트가 사용자의 shared server에 연결할 수 있으므로 이 격리를 유지합니다.

`next dev`가 실행 중일 때 이 패키지를 고치면, 서버를 다시 시작하기 전까지 API가 고치기 전의 코드로 bd를 실행합니다. 고친 뒤 화면이나 API로 확인하려면 `next dev`를 다시 시작합니다.

## bd 업데이트 시 버전 표기 점검

README의 요구 사항에서 **업데이트 전에 macOS에서 테스트한 최신 bd 버전**을 찾습니다. 그 번호를 `<기존 버전>`에 넣고 저장소 루트에서 아래 명령을 실행합니다. 최소 지원 버전이나 Windows CI의 설치 버전이 다르면 그 번호로도 첫 명령을 실행합니다. `--hidden`을 써야 `.github`까지 검색합니다. 두 번째 명령으로는 더 오래된 버전이 남은 주석과 테스트도 찾습니다.

```sh
rg -n --hidden -g '!.git' -F '<기존 버전>' .
rg -n --hidden -g '!.git' 'bd( version)? [0-9]+\.[0-9]+\.[0-9]+' .
```

같은 줄에 나온 버전도 의미에 따라 따로 판단합니다. README 3종(`README.md`, `README.ko.md`, `README.ja.md`)과 소개 사이트 3종(`packages/site/src/content/{en,ko,ja}.ts`)의 요구 사항은 함께 고칩니다.

- **테스트한 버전**은 macOS에서 `bd version`으로 새 버전을 확인하고 `pnpm run test:bd`, `pnpm run check`, `pnpm run test:e2e`를 모두 통과한 뒤에 고칩니다. 운영체제 항목과 `bd` CLI 항목에 실제로 테스트한 버전을 적고, 그보다 새로운 버전에 관한 안내도 맞춥니다.
- **최소 지원 버전**은 지원 범위를 바꾸기로 했을 때만 `bd` CLI 항목에서 고칩니다.
- **Windows CI의 설치 버전**은 새 bd release에 `beads_<버전>_windows_amd64.zip`과 `checksums.txt`가 모두 있을 때 고칩니다. `.github/workflows/check.yml`의 `windows-smoke`에서 npm 설치에 쓰는 `$version`과 여섯 문서의 Windows CI 설명을 맞춥니다. 설치 스크립트는 최신 release를 설치합니다.
- **코드 주석**은 새 버전에서 해당 동작을 확인한 경우에만 버전과 설명을 고칩니다. `packages/bd/src`의 `issue.ts`, `issueQueries.ts`, `closeRefusal.ts`, `eventsJournal.ts`, `changeFingerprint.ts` 외에 `packages/app/bin/workspaceRoot.js`, `packages/app/e2e/support/userHome.ts`도 확인합니다. 버전별 동작 차이를 설명할 때는 이전 버전도 남깁니다.
- **테스트 데이터**에서 fixture의 출처를 밝히는 주석과 임의로 넣은 버전 문자열은 그대로 둡니다.

수정한 뒤 같은 명령으로 다시 검색해 이전 버전이 남은 곳마다 위 기준에 따라 유지한 표기인지 확인합니다. bd와 무관한 패키지 버전은 건드리지 않습니다.
