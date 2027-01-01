import type { BdError } from "@beads-desk/bd";
import { expect, test, vi } from "vitest";
import type { Locale } from "@/shared/contract/locale";
import { requestLocale } from "./requestLocale";
import { bdErrorMessage } from "./serverMessages";

// Next 요청 밖에서는 쿠키와 헤더를 읽을 수 없으므로 테스트마다 언어를 정합니다.
vi.mock("./requestLocale", () => ({ requestLocale: vi.fn<typeof requestLocale>() }));

test.each<[Locale, BdError, string]>([
  ["ko", { kind: "emptyTitle", exitCode: null }, "제목이 비어 있습니다."],
  ["en", { kind: "emptyTitle", exitCode: null }, "The title is empty."],
  ["ko", { kind: "invalidDeferDate", exitCode: null }, "보류 날짜는 YYYY-MM-DD 형식이어야 합니다."],
  [
    "en",
    { kind: "invalidDeferDate", exitCode: null },
    "The defer date must be in YYYY-MM-DD format.",
  ],
  ["ko", { kind: "unparsableOutput", exitCode: 0 }, "bd 출력을 JSON으로 해석하지 못했습니다."],
  ["en", { kind: "unparsableOutput", exitCode: 0 }, "Could not parse the bd output as JSON."],
  ["ja", { kind: "emptyTitle", exitCode: null }, "タイトルが空です。"],
])("%s 요청에서는 adapter 오류 %j를 그 언어의 문구로 바꾼다", async (locale, error, message) => {
  vi.mocked(requestLocale).mockResolvedValue(locale);

  await expect(bdErrorMessage(error)).resolves.toBe(message);
});

test.each<Locale>(["ko", "en", "ja"])(
  "%s 요청에서도 bd가 남긴 실패 이유는 번역하지 않고 앞뒤 공백만 던다",
  async (locale) => {
    vi.mocked(requestLocale).mockResolvedValue(locale);

    await expect(bdErrorMessage({ message: "no issue found\n", exitCode: 1 })).resolves.toBe(
      "no issue found",
    );
  },
);

const DOCS_URL = "https://example.com/upgrading.md#remote-backed";

// `@beads-desk/bd`가 거절 종류마다 전하는 오류입니다. 종류의 판정과 JSON에서 error 문장만 남기는 해석은 `@beads-desk/bd`가 확인합니다.
const PLAIN_REFUSAL: BdError = {
  message:
    "database schema is at v66; this bd requires v74 (8 pending migration(s)), and bd no longer migrates a database without explicit consent",
  exitCode: 1,
  schemaMigration: { kind: "plain", databaseVersion: 66, bdVersion: 74 },
};
const SHARED_SERVER_REFUSAL: BdError = {
  message:
    "refusing to auto-apply 1 pending schema migration to a shared server database (v74 -> v75): migrating would lock out every co-resident bd client still on the old schema (#5920)",
  exitCode: 1,
  schemaMigration: { kind: "sharedServer", databaseVersion: 74, bdVersion: 75 },
};
const OTHER_REFUSAL: BdError = {
  message: "the remote is already migrated",
  exitCode: 1,
  schemaMigration: { kind: "other", databaseVersion: 74, bdVersion: 75, docsUrl: DOCS_URL },
};

test.each<[Locale, string, BdError, string]>([
  [
    "ko",
    "일반 DB",
    PLAIN_REFUSAL,
    "이 workspace의 DB schema(v66)가 설치된 bd의 schema(v74)보다 이전이라서 bd가 요청을 거부했습니다. migration은 되돌릴 수 없으니 DB를 백업한 뒤, 터미널에서 workspace 디렉터리로 이동해 bd migrate schema를 실행해 주세요. 이전 bd로도 이 DB를 열어야 한다면 migration하지 말고 schema v66에 맞는 bd를 계속 써 주세요. (bd: database schema is at v66; this bd requires v74 (8 pending migration(s)), and bd no longer migrates a database without explicit consent)",
  ],
  [
    "ko",
    "shared server",
    SHARED_SERVER_REFUSAL,
    "이 workspace의 DB schema(v74)가 설치된 bd의 schema(v75)보다 이전이라서 bd가 요청을 거부했습니다. 같은 서버를 쓰는 이전 버전의 bd는 migration한 DB를 열지 못하므로, 이 서버를 쓰는 bd를 모두 먼저 업데이트해 주세요. migration은 되돌릴 수 없으니 DB를 백업한 뒤, 터미널에서 workspace 디렉터리로 이동해 bd migrate schema를 실행해 주세요. 이전 bd로도 이 DB를 열어야 한다면 migration하지 말고 schema v74에 맞는 bd를 계속 써 주세요. (bd: refusing to auto-apply 1 pending schema migration to a shared server database (v74 -> v75): migrating would lock out every co-resident bd client still on the old schema (#5920))",
  ],
  [
    "ko",
    "그 밖의",
    OTHER_REFUSAL,
    "이 workspace의 DB schema(v74)가 설치된 bd의 schema(v75)보다 이전이라서 bd가 요청을 거부했습니다. migration은 되돌릴 수 없고 이 DB에는 다른 절차가 필요할 수 있으니, migration하기 전에 bd 문서를 확인해 주세요: https://example.com/upgrading.md#remote-backed (bd: the remote is already migrated)",
  ],
  [
    "en",
    "일반 DB",
    PLAIN_REFUSAL,
    "This workspace's DB is at schema v66, older than the installed bd's schema v74, so bd refused the request. Migration cannot be undone, so back up the DB, then go to the workspace directory in a terminal and run bd migrate schema. If an older bd still has to open this DB, do not migrate; keep using a bd release that matches schema v66. (bd: database schema is at v66; this bd requires v74 (8 pending migration(s)), and bd no longer migrates a database without explicit consent)",
  ],
  [
    "en",
    "shared server",
    SHARED_SERVER_REFUSAL,
    "This workspace's DB is at schema v74, older than the installed bd's schema v75, so bd refused the request. Older bd releases on the same server cannot open a migrated DB, so update every bd that uses this server first. Migration cannot be undone, so back up the DB, then go to the workspace directory in a terminal and run bd migrate schema. If an older bd still has to open this DB, do not migrate; keep using a bd release that matches schema v74. (bd: refusing to auto-apply 1 pending schema migration to a shared server database (v74 -> v75): migrating would lock out every co-resident bd client still on the old schema (#5920))",
  ],
  [
    "en",
    "그 밖의",
    OTHER_REFUSAL,
    "This workspace's DB is at schema v74, older than the installed bd's schema v75, so bd refused the request. Migration cannot be undone and this DB may need a different procedure, so read the bd documentation before you migrate: https://example.com/upgrading.md#remote-backed (bd: the remote is already migrated)",
  ],
  [
    "ja",
    "일반 DB",
    PLAIN_REFUSAL,
    "この workspace の DB schema (v66) がインストールされている bd の schema (v74) より古いため、bd がリクエストを拒否しました。migration は元に戻せないため、DB をバックアップしてから、ターミナルで workspace ディレクトリに移動して bd migrate schema を実行してください。以前の bd でもこの DB を開く必要がある場合は、migration せずに schema v66 に合う bd を使い続けてください。 (bd: database schema is at v66; this bd requires v74 (8 pending migration(s)), and bd no longer migrates a database without explicit consent)",
  ],
  [
    "ja",
    "shared server",
    SHARED_SERVER_REFUSAL,
    "この workspace の DB schema (v74) がインストールされている bd の schema (v75) より古いため、bd がリクエストを拒否しました。同じサーバーを使う以前のバージョンの bd は migration 後の DB を開けないため、先にこのサーバーを使うすべての bd をアップデートしてください。migration は元に戻せないため、DB をバックアップしてから、ターミナルで workspace ディレクトリに移動して bd migrate schema を実行してください。以前の bd でもこの DB を開く必要がある場合は、migration せずに schema v74 に合う bd を使い続けてください。 (bd: refusing to auto-apply 1 pending schema migration to a shared server database (v74 -> v75): migrating would lock out every co-resident bd client still on the old schema (#5920))",
  ],
  [
    "ja",
    "그 밖의",
    OTHER_REFUSAL,
    "この workspace の DB schema (v74) がインストールされている bd の schema (v75) より古いため、bd がリクエストを拒否しました。migration は元に戻せず、この DB には別の手順が必要な場合があるため、migration する前に bd のドキュメントを確認してください: https://example.com/upgrading.md#remote-backed (bd: the remote is already migrated)",
  ],
])(
  "%s 요청에서는 %s migration 거절에 맞는 그 언어의 안내 뒤에 bd의 error 문장을 붙인다",
  async (locale, _kind, error, message) => {
    vi.mocked(requestLocale).mockResolvedValue(locale);

    await expect(bdErrorMessage(error)).resolves.toBe(message);
  },
);

test("bd가 여러 줄 문장으로 migration을 거절했으면 안내 뒤에 원문 전체를 앞뒤 공백만 덜어 붙인다", async () => {
  vi.mocked(requestLocale).mockResolvedValue("ko");

  const message = await bdErrorMessage({
    message: `This database is at schema v66; this bd release uses schema v74.

  To upgrade this database (one-way; older bd releases cannot read it):
      bd migrate schema
`,
    exitCode: 1,
    schemaMigration: { kind: "plain", databaseVersion: 66, bdVersion: 74 },
  });

  expect(message).toMatch(
    /써 주세요\. \(bd: This database is at schema v66; this bd release uses schema v74\.\n\n {2}To upgrade this database \(one-way; older bd releases cannot read it\):\n {6}bd migrate schema\)$/,
  );
});
