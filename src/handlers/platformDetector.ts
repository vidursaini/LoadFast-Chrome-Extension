export function detectPlatform(element: HTMLElement): EditorType {
  const url = window.location.href;

  // Twitter/X detection with enhanced selectors
  if (url.includes("twitter.com") || url.includes("x.com")) {
    const isDraftEditor =
      element.closest('[data-testid="tweetTextarea_0"]') ||
      element.matches('[data-text="true"]') ||
      element.classList.contains("public-DraftEditor-content") ||
      element.closest('[data-testid="tweetTextInput"]');
    if (isDraftEditor) return EditorType.Twitter;
  }

  // Reddit detection with enhanced selectors
  if (url.includes("reddit.com")) {
    const isLexicalEditor =
      element.closest(".RichTextEditor-root") ||
      element.classList.contains("notranslate") ||
      element.closest('[contenteditable="true"][role="textbox"]');
    if (isLexicalEditor) return EditorType.Reddit;
  }

  return EditorType.Default;
}
