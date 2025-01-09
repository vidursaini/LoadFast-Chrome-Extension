import { BaseDetector, DetectionResult } from "./baseDetector";

export class ShadowRootDetector extends BaseDetector {
  detect(element: HTMLElement): DetectionResult | null {
    if (!this.shouldHandle(element)) {
      return null;
    }

    const shadowRoot = this.findShadowRoot(element);
    if (!shadowRoot) {
      return null;
    }

    const editableElement = this.findEditableInShadow(shadowRoot);
    if (!editableElement) {
      return null;
    }

    return {
      element: editableElement,
      isEditable: true,
      type: "shadow-root",
      features: {
        mode: shadowRoot.mode,
        delegatesFocus: element.shadowRoot?.delegatesFocus || false,
        host: element,
        multiline: this.isMultiline(editableElement),
      },
    };
  }

  shouldHandle(element: HTMLElement): boolean {
    return element.shadowRoot !== null || this.findShadowRoot(element) !== null;
  }

  private findShadowRoot(element: HTMLElement): ShadowRoot | null {
    // Check if element itself has a shadow root
    if (element.shadowRoot) {
      return element.shadowRoot;
    }

    // Check ancestors for shadow roots
    let current: HTMLElement | null = element;
    while (current) {
      if (current.shadowRoot) {
        return current.shadowRoot;
      }
      current = current.parentElement;
    }

    return null;
  }

  private findEditableInShadow(root: ShadowRoot): HTMLElement | null {
    // Look for editable elements in shadow DOM
    const editables = root.querySelectorAll(
      'input[type="text"], input[type="search"], input[type="email"], input[type="url"], textarea, [contenteditable="true"]'
    );

    if (editables.length > 0) {
      return editables[0] as HTMLElement;
    }

    // Recursively search nested shadow roots
    const elements = root.querySelectorAll("*");
    for (const element of elements) {
      if (element instanceof HTMLElement && element.shadowRoot) {
        const nestedEditable = this.findEditableInShadow(element.shadowRoot);
        if (nestedEditable) {
          return nestedEditable;
        }
      }
    }

    return null;
  }

  private isMultiline(element: HTMLElement): boolean {
    return (
      element instanceof HTMLTextAreaElement ||
      element.isContentEditable ||
      element.getAttribute("contenteditable") === "true"
    );
  }

  protected setupObserver(): void {
    super.setupObserver();

    // Additional observer for shadow root changes
    const shadowObserver = new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        if (mutation.type === "childList") {
          mutation.addedNodes.forEach((node) => {
            if (node instanceof HTMLElement) {
              // Check if the new node has a shadow root
              if (node.shadowRoot) {
                this.elements.add(node);
              }

              // Check for shadow roots in descendants
              node.querySelectorAll("*").forEach((descendant) => {
                if (
                  descendant instanceof HTMLElement &&
                  descendant.shadowRoot
                ) {
                  this.elements.add(descendant);
                }
              });
            }
          });
        }
      });
    });

    shadowObserver.observe(document.body, {
      childList: true,
      subtree: true,
    });
  }
}
