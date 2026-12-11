/** bd가 이전 schema의 DB를 열지 않을 때, 그 DB와 설치된 bd가 쓰는 schema 버전입니다. */
export type PendingSchemaMigration = { databaseVersion: number; bdVersion: number };

// bd 1.4.0이 migration 동의 없이는 이전 schema의 DB를 열지 않으며 남기는 원문입니다. 첫째 숫자가 DB, 둘째가 bd의 schema 버전입니다.
// DB를 여는 방식에 따라 문구가 다릅니다.
// gateway나 Dolt remote와 동기화하는 DB를 거절할 때는 bd가 다른 절차를 안내하므로 맞추지 않습니다.
// DB가 bd보다 새로울 때는 bd를 업데이트해야 하고, 이때 bd는 "binary knows up to"라고 써서 아래 문구와 겹치지 않습니다.
const MIGRATION_REFUSALS = [
  // server mode의 읽기 전용 열기
  /database is at v(\d+), binary expects v(\d+); bd does not migrate a database without explicit consent — run `bd migrate schema` in that workspace/,
  // --json 명령이 쓰기 가능하게 열 때. stderr의 JSON error 필드에 담깁니다.
  /database schema is at v(\d+); this bd requires v(\d+) \(\d+ pending migration\(s\)\), and bd no longer migrates a database without explicit consent/,
  // --json 없는 명령이 쓰기 가능하게 열 때
  /This database is at schema v(\d+); this bd release uses schema v(\d+)\./,
];

/**
 * bd가 남긴 실패 이유가, DB가 이전 schema라서 `bd migrate schema`를 실행해야 열 수 있다는 거절이면 두 schema 버전을 돌려줍니다.
 * 다른 실패이거나 `bd migrate schema` 대신 다른 절차가 필요한 거절이면 null을 돌려줍니다.
 */
export function pendingSchemaMigration(message: string): PendingSchemaMigration | null {
  for (const pattern of MIGRATION_REFUSALS) {
    const match = pattern.exec(message);
    if (match) return { databaseVersion: Number(match[1]), bdVersion: Number(match[2]) };
  }
  return null;
}
