import { isRecord } from "./bdJson";

/**
 * bd가 이전 schema의 DB라서 요청을 거부한 종류와, 그 DB와 설치된 bd가 쓰는 schema 버전입니다.
 * - `plain`: `bd migrate schema`를 실행하면 풀립니다.
 * - `sharedServer`: 여러 bd가 함께 쓰는 Dolt 서버의 DB입니다. 이전 bd는 migration한 DB를 열지 못하므로, 그 bd를 모두 업데이트한 뒤에 `bd migrate schema`를 실행해야 합니다.
 * - `other`: bd가 `bd migrate schema`를 선택지로 주지 않았거나, 선택지를 알려 주지 않아 이 명령을 실행해도 되는지 알 수 없는 DB입니다. Dolt remote와 동기화하는 DB에서는 이 명령으로 기록이 갈라질 수 있고 proxied server의 DB에서는 이 명령이 거절되므로, docsUrl의 bd 문서에서 DB에 맞는 절차를 확인해야 합니다.
 */
export type PendingSchemaMigration = SchemaVersions &
  ({ kind: "plain" | "sharedServer" } | { kind: "other"; docsUrl: string });

type SchemaVersions = { databaseVersion: number; bdVersion: number };

// 아래 패턴은 bd가 JSON 필드 없이 문장으로만 알린 거절을 찾습니다. 첫째 숫자가 DB, 둘째가 bd의 schema 버전입니다.
// gateway 서버의 DB와, proxied server에 있고 Dolt remote와 동기화하는 DB는 bd가 문장에서 다른 절차를 안내하므로 맞추지 않습니다.
// DB가 bd보다 새로울 때는 bd를 업데이트해야 하고, 이때 bd는 "binary knows up to"라고 써서 아래 문구와 겹치지 않습니다.

/** 읽기 전용으로 열 때의 거절입니다. Dolt 서버의 DB와 Dolt remote를 등록한 embedded mode의 DB는 읽기에 --json을 붙여도 이 문장으로 거절됩니다. */
const READ_ONLY_OPEN_REFUSAL =
  /database is at v(\d+), binary expects v(\d+); bd does not migrate a database without explicit consent — run `bd migrate schema` in that workspace/;

/**
 * bd가 이 DB에 `bd migrate schema`를 권할 때만 쓰는 거절입니다. shared server와 proxied server의 DB, migration하면 기록이 갈라질 수 있는
 * remote를 둔 DB는 bd가 그보다 먼저 다른 문장으로 거절하므로, 이 문장이면 DB의 종류를 더 확인하지 않습니다.
 */
const CONSENT_REFUSALS = [
  // --json 명령의 error 필드. 거절 종류를 알리는 필드가 JSON에 없을 때만 맞춥니다.
  /database schema is at v(\d+); this bd requires v(\d+) \(\d+ pending migration\(s\)\), and bd no longer migrates a database without explicit consent/,
  // `bd export`처럼 --json 없는 명령이 쓰기 가능하게 열 때
  /This database is at schema v(\d+); this bd release uses schema v(\d+)\./,
];

/** bd가 거절 JSON의 docs에 담는 업그레이드 문서입니다. 읽기 거절 문장에는 문서 주소가 없어서 직접 적고, DB의 종류를 모르므로 종류별 절을 가리키는 # 뒤는 뺍니다. */
const UPGRADE_DOCS_URL =
  "https://github.com/gastownhall/beads/blob/main/docs/getting-started/upgrading.md";

/**
 * bd의 실패가 이전 schema의 DB라서 나온 거절이면 그 종류와 두 schema 버전을 돌려주고, 다른 실패이면 null을 돌려줍니다.
 * report는 bd가 실패를 JSON으로 알렸을 때 그 JSON입니다. 거절 필드가 있으면 그 필드로만 판정하므로 bd가 거절 문장을 바꿔도 판정은 같습니다.
 * 거절 필드가 있어도 schema 버전이 없거나, 권할 명령과 문서 주소가 모두 없으면 null을 돌려줍니다.
 * 읽기 전용으로 열 때의 거절 문장에도 null을 돌려줍니다. 이 거절은 readOnlyOpenRefusal로 확인합니다.
 */
export function pendingSchemaMigration(
  message: string,
  report: Record<string, unknown> | null,
): PendingSchemaMigration | null {
  if (report && reportsMigrationRefusal(report)) return reportedRefusal(report);

  for (const pattern of CONSENT_REFUSALS) {
    const versions = matchedVersions(pattern, message);
    if (versions) return { kind: "plain", ...versions };
  }
  return null;
}

/**
 * bd가 이전 schema의 DB를 읽기 전용으로 열다가 거절했으면 `other` 거절을, 다른 실패이면 null을 돌려줍니다.
 * 이 문장은 remote를 둔 DB에도 `bd migrate schema`를 권하므로, 문장만으로는 이 명령을 실행해도 되는 DB로 판정하지 않습니다.
 */
export function readOnlyOpenRefusal(message: string): PendingSchemaMigration | null {
  const versions = matchedVersions(READ_ONLY_OPEN_REFUSAL, message);
  return versions && { kind: "other", ...versions, docsUrl: UPGRADE_DOCS_URL };
}

/** bd의 실패 JSON에 이전 schema의 DB라서 거절했다고 알리는 필드가 있는지 확인합니다. */
export function reportsMigrationRefusal(report: Record<string, unknown>): boolean {
  return isRecord(report.migrate_consent) || isRecord(report.remote_migrate_gate);
}

function reportedRefusal(report: Record<string, unknown>): PendingSchemaMigration | null {
  const { migrate_consent: consent, remote_migrate_gate: gate } = report;
  if (isRecord(consent)) {
    return refusalKind(
      consent,
      versionsOf(consent.current_version, consent.required_version),
      "plain",
    );
  }
  if (isRecord(gate)) {
    return refusalKind(
      gate,
      versionsOf(gate.current_version, gate.latest_version),
      gate.decision === "shared-no-remote" ? "sharedServer" : "other",
    );
  }
  return null;
}

/** kind는 거절 필드가 가리키는 종류입니다. bd가 `bd migrate schema`를 선택지로 주지 않았으면 kind와 관계없이 `other`로 봅니다. */
function refusalKind(
  refusal: Record<string, unknown>,
  versions: SchemaVersions | null,
  kind: PendingSchemaMigration["kind"],
): PendingSchemaMigration | null {
  if (!versions) return null;
  if (kind !== "other" && offersMigrateCommand(refusal.options)) return { kind, ...versions };
  return typeof refusal.docs === "string"
    ? { kind: "other", ...versions, docsUrl: refusal.docs }
    : null;
}

// decision이 같아도 DB 구성에 따라 bd가 받아 주는 명령이 다릅니다. proxied server의 DB에는 `bd migrate schema --force`만 선택지로 주고,
// --force 없는 명령은 거절하므로 명령 전체가 같은지 비교합니다.
function offersMigrateCommand(options: unknown): boolean {
  return (
    Array.isArray(options) &&
    options.some(
      (option) =>
        isRecord(option) &&
        Array.isArray(option.commands) &&
        option.commands.includes("bd migrate schema"),
    )
  );
}

function versionsOf(databaseVersion: unknown, bdVersion: unknown): SchemaVersions | null {
  return typeof databaseVersion === "number" && typeof bdVersion === "number"
    ? { databaseVersion, bdVersion }
    : null;
}

function matchedVersions(pattern: RegExp, message: string): SchemaVersions | null {
  const match = pattern.exec(message);
  return match && { databaseVersion: Number(match[1]), bdVersion: Number(match[2]) };
}
