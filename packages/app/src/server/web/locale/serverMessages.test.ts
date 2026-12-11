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

// bd 1.4.0이 schema v66 DB를 열지 않으며 남긴 거절을 `@beads-desk/bd`가 전하는 모양 그대로 적었습니다.
// 원문에서 schema 버전을 꺼내고 JSON 거절에서 error 필드만 남기는 해석은 `@beads-desk/bd`가 확인합니다.
const SCHEMA_REFUSALS: [string, string][] = [
  [
    "server mode",
    "Error: failed to open database: schema version mismatch: database is at v66, binary expects v74; bd does not migrate a database without explicit consent — run `bd migrate schema` in that workspace to migrate, keep using a bd release that matches schema v66, or set BD_IGNORE_SCHEMA_SKEW=1 to open it anyway (queries that need what the pending migrations add still fail)\n",
  ],
  [
    "--json 명령의 JSON",
    "database schema is at v66; this bd requires v74 (8 pending migration(s)), and bd no longer migrates a database without explicit consent",
  ],
  [
    "--json 없는 명령의 여러 줄 텍스트",
    `This database is at schema v66; this bd release uses schema v74.
bd no longer upgrades a database automatically (see the release notes).

  To upgrade this database (one-way; older bd releases cannot read it):
      bd migrate schema

  To keep the current schema, keep using the bd release that created it.

  Scripted/CI consent: BD_ALLOW_MIGRATE=1 bd <command>
`,
  ],
];

const MIGRATION_GUIDANCE: [Locale, string][] = [
  [
    "ko",
    "이 workspace의 DB schema(v66)가 설치된 bd의 schema(v74)보다 이전이라서 bd가 DB를 열지 않습니다. migration은 되돌릴 수 없으니 먼저 DB를 백업한 뒤, 터미널에서 workspace 디렉터리로 이동해 bd migrate schema를 실행해 주세요. 이전 bd로도 이 DB를 열어야 한다면 migration하지 말고 schema v66에 맞는 bd를 계속 써 주세요.",
  ],
  [
    "en",
    "This workspace's DB is at schema v66, so the installed bd (schema v74) will not open it. Migration cannot be undone, so back up the DB first, then go to the workspace directory in a terminal and run bd migrate schema. If an older bd still has to open this DB, do not migrate; keep using a bd release that matches schema v66.",
  ],
  [
    "ja",
    "この workspace の DB は schema v66 のため、インストールされている bd (schema v74) は開きません。migration は元に戻せないため、先に DB をバックアップしてから、ターミナルで workspace ディレクトリに移動して bd migrate schema を実行してください。以前の bd でもこの DB を開く必要がある場合は、migration せずに schema v66 に合う bd を使い続けてください。",
  ],
];

test.each(
  MIGRATION_GUIDANCE.flatMap(([locale, guidance]) =>
    SCHEMA_REFUSALS.map(([format, message]) => ({ locale, guidance, format, message })),
  ),
)(
  "$locale 요청에서는 bd가 $format 형식으로 schema migration을 요구하면 그 언어의 안내 뒤에 bd 원문을 붙인다",
  async ({ locale, guidance, message }) => {
    vi.mocked(requestLocale).mockResolvedValue(locale);

    const error: BdError = {
      message,
      exitCode: 1,
      schemaMigration: { databaseVersion: 66, bdVersion: 74 },
    };

    await expect(bdErrorMessage(error)).resolves.toBe(`${guidance} (bd: ${message.trim()})`);
  },
);
