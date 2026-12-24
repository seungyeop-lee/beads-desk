/**
 * 컴포넌트 테스트가 Milkdown(Crepe) 편집기에서 요소를 찾는 selector입니다.
 * Milkdown이 정한 class와 속성이라서, Milkdown을 올린 뒤 테스트가 요소를 찾지 못하면 이 파일만 고칩니다.
 */
export const milkdownDom = {
  codeBlock: ".milkdown-code-block",
  /** 편집 중 코드 블록 도구 줄의 언어 고르기 버튼입니다. 접근 가능한 이름이 고른 언어라서 selector로 찾습니다. */
  codeBlockLanguageButton: ".tools .language-button",
  /** 언어 목록의 검색 칸입니다. */
  languageSearch: ".language-picker .search-input",
  /** 검색한 언어가 없을 때 언어 목록에 나오는 안내입니다. */
  languageNoResult: ".language-list-item.no-result",
  /** 코드 블록 아래의 미리보기 영역입니다. 그릴 수 없는 코드 블록에는 없습니다. */
  previewPanel: ".preview-panel",
  preview: ".preview",
  /** 미리보기에 그린 Mermaid 그림입니다. */
  previewDiagram: ".preview svg",
  selectionToolbar: ".milkdown-toolbar",
  linkEditButton: ".link-edit-button",
  linkInput: ".link-edit input",
  linkConfirmButton: ".link-edit .confirm",
  /** 링크 미리보기 도구에 보이는 주소입니다. */
  linkPreviewAddress: ".link-preview .link-display",
  linkPreviewIcon: ".link-preview .link-icon",
};
