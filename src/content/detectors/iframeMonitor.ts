import { BaseDetector, DetectionResult } from "./baseDetector";

export class IframeMonitor extends BaseDetector {
  private frameObservers: Map<HTMLIFrameElement, MutationObserver> = new Map();

  detect(element: HTMLElement): DetectionResult | null {
    if (!this.shouldHandle(element)) {
      return null;
    }

    const frame = element as HTMLIFrameElement;
    const editableElement = this.findEditableInFrame(frame);
    if (!editableElement) {
      return null;
    }

    return {
      element: editableElement,
      isEditable: true,
      type: "iframe",
      features: {
        frame,
        crossOrigin: this.isCrossOrigin(frame),
        multiline: this.isMultiline(editableElement),
        hasPermission: this.hasFramePermission(frame),
      },
    };
  }

  shouldHandle(element: HTMLElement): boolean {
    return element instanceof HTMLIFrameElement;
  }

  private findEditableInFrame(frame: HTMLIFrameElement): HTMLElement | null {
    try {
      if (!this.hasFramePermission(frame)) {
        return null;
      }

      const doc = frame.contentDocument;
      if (!doc) {
        return null;
      }

      // Look for editable elements in the frame
      const editables = doc.querySelectorAll(
        'input[type="text"], input[type="search"], input[type="email"], input[type="url"], textarea, [contenteditable="true"]'
      );

      if (editables.length > 0) {
        return editables[0] as HTMLElement;
      }

      // Check for nested frames
      const nestedFrames = doc.querySelectorAll("iframe");
      for (const nestedFrame of nestedFrames) {
        const nestedEditable = this.findEditableInFrame(nestedFrame);
        if (nestedEditable) {
          return nestedEditable;
        }
      }

      return null;
    } catch (error) {
      console.error("Error accessing iframe content:", error);
      return null;
    }
  }

  private isCrossOrigin(frame: HTMLIFrameElement): boolean {
    try {
      // Accessing contentDocument will throw if cross-origin
      return !frame.contentDocument;
    } catch {
      return true;
    }
  }

  private hasFramePermission(frame: HTMLIFrameElement): boolean {
    try {
      return !!frame.contentDocument;
    } catch {
      return false;
    }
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

    // Additional observer for iframe content
    const frameObserver = new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        if (mutation.type === "childList") {
          mutation.addedNodes.forEach((node) => {
            if (node instanceof HTMLIFrameElement) {
              this.observeFrame(node);
            }
          });

          mutation.removedNodes.forEach((node) => {
            if (node instanceof HTMLIFrameElement) {
              this.unobserveFrame(node);
            }
          });
        }
      });
    });

    frameObserver.observe(document.body, {
      childList: true,
      subtree: true,
    });

    // Observe existing frames
    document.querySelectorAll("iframe").forEach((frame) => {
      this.observeFrame(frame);
    });
  }

  private observeFrame(frame: HTMLIFrameElement): void {
    try {
      if (!this.hasFramePermission(frame)) {
        return;
      }

      const doc = frame.contentDocument;
      if (!doc) {
        return;
      }

      const observer = new MutationObserver((mutations) => {
        mutations.forEach((mutation) => {
          if (mutation.type === "childList") {
            mutation.addedNodes.forEach((node) => {
              if (node instanceof HTMLElement && this.shouldHandle(node)) {
                this.elements.add(node);
              }
            });
          }
        });
      });

      observer.observe(doc.body, {
        childList: true,
        subtree: true,
      });

      this.frameObservers.set(frame, observer);
    } catch (error) {
      console.error("Error observing iframe:", error);
    }
  }

  private unobserveFrame(frame: HTMLIFrameElement): void {
    const observer = this.frameObservers.get(frame);
    if (observer) {
      observer.disconnect();
      this.frameObservers.delete(frame);
    }
  }

  cleanup(): void {
    super.cleanup();
    this.frameObservers.forEach((observer) => observer.disconnect());
    this.frameObservers.clear();
  }
}
