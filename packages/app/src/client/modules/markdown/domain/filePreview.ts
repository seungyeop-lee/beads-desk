import { localFilePathOf } from "@/shared/contract/localFiles";

/**
 * HTML은 격리된 문서로, 나머지 형식은 앱이 파일 API에서 읽은 텍스트로 펼칩니다.
 */
export type FilePreviewFormat = "html" | "diff" | "markdown" | "json" | "jsonl" | "plain";

const FORMATS: ReadonlyMap<string, FilePreviewFormat> = new Map([
  ["html", "html"],
  ["htm", "html"],
  ["diff", "diff"],
  ["patch", "diff"],
  ["md", "markdown"],
  ["markdown", "markdown"],
  ["log", "plain"],
  ["txt", "plain"],
  ["json", "json"],
  ["jsonl", "jsonl"],
]);

/** 생산 판정과 같은 데이터를 열거합니다. 각 항목을 바꿔도 판정 데이터는 바뀌지 않습니다. */
export function filePreviewFormats(): IterableIterator<readonly [string, FilePreviewFormat]> {
  return FORMATS.entries();
}

/**
 * 본문에서 텍스트로 펼칠 파일의 크기 상한입니다. 파일 API는 텍스트 파일을 언제나 전체로 보내므로,
 * 이보다 큰 파일은 받아 오지 않아 브라우저가 느려지지 않게 합니다.
 */
export const FILE_PREVIEW_MAX_BYTES = 1024 * 1024;

/** 로컬 파일 API 주소(localFileUrl)가 여는 파일을 본문에서 펼쳐 볼 수 있으면 그 형식을, 아니면 null을 돌려줍니다. */
export function filePreviewFormat(address: string): FilePreviewFormat | null {
  const path = localFilePathOf(address);
  const extension = path?.match(/\.([^./\\]+)$/)?.[1]?.toLowerCase();
  return extension ? (FORMATS.get(extension) ?? null) : null;
}
