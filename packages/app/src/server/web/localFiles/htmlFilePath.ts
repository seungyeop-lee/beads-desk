import path, { type PlatformPath, win32 } from "node:path";

export function htmlFileSegments(file: string, os: PlatformPath = path): string[] {
  return os.resolve(file).split(os.sep).filter(Boolean);
}

/** Next가 한 번 디코딩한 각 URL 조각은 파일 이름 하나여야 합니다. Windows에서는 첫 조각이 드라이브입니다. */
export function htmlFilePath(segments: string[], os: PlatformPath = path): string | null {
  if (
    !segments.length ||
    segments.some(
      (part) =>
        !part ||
        part === "." ||
        part === ".." ||
        part.includes("\0") ||
        part.includes("/") ||
        (os === win32 && part.includes("\\")),
    )
  )
    return null;
  if (os === win32 && !/^[a-z]:$/i.test(segments[0]!)) return null;
  return (os === win32 ? "" : "/") + segments.join(os.sep);
}
