import type { BdError, BdErrorKind, PendingSchemaMigration } from "@beads-desk/bd";
import type { Locale } from "@/shared/contract/locale";
import { requestLocale } from "./requestLocale";

/** 화면에 보낼 서버 오류 문구 사전의 모양입니다. 언어마다 사전 하나가 이 type을 따릅니다. */
type ServerMessages = {
  localFileForbidden: string;
  localFileNotFound: string;
  localFolderForbidden: string;
  localFolderNotFound: string;
  invalidRequest: string;
  invalidIssueStatus: string;
  invalidStaleDays: string;
  emptyTextSearch: string;
  invalidActivityFeedQuery: string;
  nonJsonBody: string;
  crossSiteForbidden: string;
  unknownWorkspace: (root: string) => string;
  beadsWorkspaceNotFound: (path: string) => string;
  schemaMigration: SchemaMigrationSentences;
  bdErrors: Record<BdErrorKind, string>;
};

type SchemaVersions = Pick<PendingSchemaMigration, "databaseVersion" | "bdVersion">;

/** bd가 이전 schema의 DB라서 요청을 거부했을 때의 안내를 이루는 문장입니다. 거절 종류마다 schemaMigrationNotice가 골라 잇습니다. */
type SchemaMigrationSentences = {
  outdated: (versions: SchemaVersions) => string;
  updateOtherBdsFirst: string;
  /**
   * migration은 되돌릴 수 없으므로, 이전 bd로도 DB를 열어야 하면 지금 schema를 유지하는 선택도 함께 알립니다.
   * JSON 거절에서는 이 선택이 화면에 붙이지 않는 필드에만 있습니다. bd가 원문에서 함께 권하는 BD_IGNORE_SCHEMA_SKEW로는 이 상황이 풀리지 않으므로 적지 않습니다.
   */
  migrate: (versions: SchemaVersions) => string;
  /** bd migrate schema를 실행해도 된다고 bd가 알려 주지 않은 DB에 쓰므로 그 명령을 적지 않습니다. */
  readDocs: (docsUrl: string) => string;
  separator: string;
};

const ko: ServerMessages = {
  localFileForbidden: "허용 범위 밖의 파일입니다.",
  localFileNotFound: "파일을 찾을 수 없습니다.",
  localFolderForbidden: "허용 범위 밖의 폴더입니다.",
  localFolderNotFound: "폴더를 찾을 수 없습니다.",
  invalidRequest: "요청 형식이 올바르지 않습니다.",
  invalidIssueStatus: "조회할 이슈 상태가 올바르지 않습니다.",
  invalidStaleDays: "오래 방치된 이슈의 기준 일수가 올바르지 않습니다.",
  emptyTextSearch: "검색어가 비어 있습니다.",
  invalidActivityFeedQuery: "활동 기록의 조회 범위나 개수가 올바르지 않습니다.",
  nonJsonBody: "JSON 본문만 받습니다.",
  crossSiteForbidden: "다른 사이트에서 보낸 요청은 받지 않습니다.",
  unknownWorkspace: (root) =>
    `등록되지 않은 workspace입니다: ${root}. 그 디렉터리에서 bd-desk start를 실행해 등록해 주세요.`,
  beadsWorkspaceNotFound: (path) => `beads workspace를 찾지 못했습니다: ${path}`,
  schemaMigration: {
    outdated: ({ databaseVersion, bdVersion }) =>
      `이 workspace의 DB schema(v${databaseVersion})가 설치된 bd의 schema(v${bdVersion})보다 이전이라서 bd가 요청을 거부했습니다.`,
    updateOtherBdsFirst:
      "같은 서버를 쓰는 이전 버전의 bd는 migration한 DB를 열지 못하므로, 이 서버를 쓰는 bd를 모두 먼저 업데이트해 주세요.",
    migrate: ({ databaseVersion }) =>
      `migration은 되돌릴 수 없으니 DB를 백업한 뒤, 터미널에서 workspace 디렉터리로 이동해 bd migrate schema를 실행해 주세요. 이전 bd로도 이 DB를 열어야 한다면 migration하지 말고 schema v${databaseVersion}에 맞는 bd를 계속 써 주세요.`,
    readDocs: (docsUrl) =>
      `migration은 되돌릴 수 없고 이 DB에는 다른 절차가 필요할 수 있으니, migration하기 전에 bd 문서를 확인해 주세요: ${docsUrl}`,
    separator: " ",
  },
  bdErrors: {
    emptyTitle: "제목이 비어 있습니다.",
    noChanges: "바꿀 내용이 없습니다.",
    invalidDeferDate: "보류 날짜는 YYYY-MM-DD 형식이어야 합니다.",
    invalidDueAt: "마감 시각은 UTC 시각(YYYY-MM-DDTHH:mm:ss.sssZ) 형식이어야 합니다.",
    emptyIssueId: "이슈 id가 비어 있습니다.",
    emptyTargetId: "대상 이슈 id가 비어 있습니다.",
    emptyGateId: "게이트 id가 비어 있습니다.",
    emptyComment: "댓글이 비어 있습니다.",
    emptyResponse: "응답이 비어 있습니다.",
    emptyLabel: "라벨이 비어 있습니다.",
    notAwaitingHumanDecision: "사람 판단을 기다리는 이슈가 아닙니다.",
    invalidStaleDays: "기준 일수는 1 이상의 정수여야 합니다.",
    unparsableOutput: "bd 출력을 JSON으로 해석하지 못했습니다.",
    missingCreatedIssueId: "bd create 출력에 이슈 id가 없습니다.",
    missingShownIssue: "bd show 출력에 이슈가 없습니다.",
  },
};

const en: ServerMessages = {
  localFileForbidden: "This file is outside the allowed roots.",
  localFileNotFound: "The file was not found.",
  localFolderForbidden: "This folder is outside the allowed roots.",
  localFolderNotFound: "The folder was not found.",
  invalidRequest: "The request is malformed.",
  invalidIssueStatus: "The requested issue status is not valid.",
  invalidStaleDays: "The stale threshold in days is not valid.",
  emptyTextSearch: "The search text is empty.",
  invalidActivityFeedQuery: "The activity range or count is not valid.",
  nonJsonBody: "Only JSON request bodies are accepted.",
  crossSiteForbidden: "Cross-site requests are not accepted.",
  unknownWorkspace: (root) =>
    `This workspace is not registered: ${root}. Run bd-desk start in that directory to register it.`,
  beadsWorkspaceNotFound: (path) => `No beads workspace found: ${path}`,
  schemaMigration: {
    outdated: ({ databaseVersion, bdVersion }) =>
      `This workspace's DB is at schema v${databaseVersion}, older than the installed bd's schema v${bdVersion}, so bd refused the request.`,
    updateOtherBdsFirst:
      "Older bd releases on the same server cannot open a migrated DB, so update every bd that uses this server first.",
    migrate: ({ databaseVersion }) =>
      `Migration cannot be undone, so back up the DB, then go to the workspace directory in a terminal and run bd migrate schema. If an older bd still has to open this DB, do not migrate; keep using a bd release that matches schema v${databaseVersion}.`,
    readDocs: (docsUrl) =>
      `Migration cannot be undone and this DB may need a different procedure, so read the bd documentation before you migrate: ${docsUrl}`,
    separator: " ",
  },
  bdErrors: {
    emptyTitle: "The title is empty.",
    noChanges: "There is nothing to change.",
    invalidDeferDate: "The defer date must be in YYYY-MM-DD format.",
    invalidDueAt: "The due time must be a UTC time in YYYY-MM-DDTHH:mm:ss.sssZ format.",
    emptyIssueId: "The issue ID is empty.",
    emptyTargetId: "The target issue ID is empty.",
    emptyGateId: "The gate ID is empty.",
    emptyComment: "The comment is empty.",
    emptyResponse: "The response is empty.",
    emptyLabel: "The label is empty.",
    notAwaitingHumanDecision: "This issue is not waiting for a human decision.",
    invalidStaleDays: "The threshold in days must be an integer of 1 or more.",
    unparsableOutput: "Could not parse the bd output as JSON.",
    missingCreatedIssueId: "The bd create output has no issue ID.",
    missingShownIssue: "The bd show output has no issue.",
  },
};

const ja: ServerMessages = {
  localFileForbidden: "許可された範囲外のファイルです。",
  localFileNotFound: "ファイルが見つかりません。",
  localFolderForbidden: "許可された範囲外のフォルダです。",
  localFolderNotFound: "フォルダが見つかりません。",
  invalidRequest: "リクエストの形式が正しくありません。",
  invalidIssueStatus: "照会するイシューの状態が正しくありません。",
  invalidStaleDays: "長く放置されたイシューの基準日数が正しくありません。",
  emptyTextSearch: "検索語が空です。",
  invalidActivityFeedQuery: "アクティビティの照会範囲か件数が正しくありません。",
  nonJsonBody: "JSON の本文だけを受け付けます。",
  crossSiteForbidden: "別のサイトから送られたリクエストは受け付けません。",
  unknownWorkspace: (root) =>
    `登録されていない workspace です: ${root}。そのディレクトリで bd-desk start を実行して登録してください。`,
  beadsWorkspaceNotFound: (path) => `beads workspace が見つかりませんでした: ${path}`,
  schemaMigration: {
    outdated: ({ databaseVersion, bdVersion }) =>
      `この workspace の DB schema (v${databaseVersion}) がインストールされている bd の schema (v${bdVersion}) より古いため、bd がリクエストを拒否しました。`,
    updateOtherBdsFirst:
      "同じサーバーを使う以前のバージョンの bd は migration 後の DB を開けないため、先にこのサーバーを使うすべての bd をアップデートしてください。",
    migrate: ({ databaseVersion }) =>
      `migration は元に戻せないため、DB をバックアップしてから、ターミナルで workspace ディレクトリに移動して bd migrate schema を実行してください。以前の bd でもこの DB を開く必要がある場合は、migration せずに schema v${databaseVersion} に合う bd を使い続けてください。`,
    readDocs: (docsUrl) =>
      `migration は元に戻せず、この DB には別の手順が必要な場合があるため、migration する前に bd のドキュメントを確認してください: ${docsUrl}`,
    separator: "",
  },
  bdErrors: {
    emptyTitle: "タイトルが空です。",
    noChanges: "変更する内容がありません。",
    invalidDeferDate: "保留日は YYYY-MM-DD 形式でなければなりません。",
    invalidDueAt: "締め切り時刻は UTC 時刻 (YYYY-MM-DDTHH:mm:ss.sssZ) 形式でなければなりません。",
    emptyIssueId: "イシュー ID が空です。",
    emptyTargetId: "対象のイシュー ID が空です。",
    emptyGateId: "ゲート ID が空です。",
    emptyComment: "コメントが空です。",
    emptyResponse: "応答が空です。",
    emptyLabel: "ラベルが空です。",
    notAwaitingHumanDecision: "人の判断を待っているイシューではありません。",
    invalidStaleDays: "基準日数は1以上の整数でなければなりません。",
    unparsableOutput: "bd の出力を JSON として解釈できませんでした。",
    missingCreatedIssueId: "bd create の出力にイシュー ID がありません。",
    missingShownIssue: "bd show の出力にイシューがありません。",
  },
};

const MESSAGES: Record<Locale, ServerMessages> = { ko, en, ja };

/** 화면에 보낼 오류 문구를 요청한 브라우저의 언어로 돌려줍니다. bd가 낸 오류 문구는 번역하지 않습니다. */
export async function serverMessages(): Promise<ServerMessages> {
  return MESSAGES[await requestLocale()];
}

/**
 * bd 실행 결과의 오류를 화면에 보낼 문구로 바꿉니다. bd가 남긴 실패 이유는 앞뒤 공백만 덜고, adapter가 판단한 오류는 요청 언어의 문구로 바꿉니다.
 * bd가 이전 schema의 DB라서 거절했으면 거절 종류에 맞는 요청 언어의 안내 뒤에 bd가 남긴 실패 이유를 붙입니다.
 */
export async function bdErrorMessage(error: BdError): Promise<string> {
  if (!("message" in error)) return (await serverMessages()).bdErrors[error.kind];
  const message = error.message.trim();
  if (!error.schemaMigration) return message;
  const { schemaMigration } = await serverMessages();
  return `${schemaMigrationNotice(schemaMigration, error.schemaMigration)} (bd: ${message})`;
}

function schemaMigrationNotice(
  sentences: SchemaMigrationSentences,
  migration: PendingSchemaMigration,
): string {
  const notice = [sentences.outdated(migration)];
  if (migration.kind === "other") {
    notice.push(sentences.readDocs(migration.docsUrl));
  } else {
    if (migration.kind === "sharedServer") notice.push(sentences.updateOtherBdsFirst);
    notice.push(sentences.migrate(migration));
  }
  return notice.join(sentences.separator);
}
