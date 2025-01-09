export interface DetectionResult {
  element: HTMLElement;
  isEditable: boolean;
  type: string;
  features?: Record<string, any>;
}

export abstract class BaseDetector {
  protected observer: MutationObserver | null = null;
  protected elements: Set<HTMLElement> = new Set();

  abstract detect(element: HTMLElement): DetectionResult | null;
  abstract shouldHandle(element: HTMLElement): boolean;

  protected setupObserver(): void {
    this.observer = new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        if (mutation.type === "childList") {
          mutation.addedNodes.forEach((node) => {
            if (node instanceof HTMLElement && this.shouldHandle(node)) {
              this.elements.add(node);
            }
          });

          mutation.removedNodes.forEach((node) => {
            if (node instanceof HTMLElement) {
              this.elements.delete(node);
            }
          });
        }
      });
    });
  }

  startObserving(): void {
    if (!this.observer) {
      this.setupObserver();
    }

    this.observer?.observe(document.body, {
      childList: true,
      subtree: true,
    });
  }

  stopObserving(): void {
    this.observer?.disconnect();
    this.elements.clear();
  }

  getElements(): Set<HTMLElement> {
    return this.elements;
  }

  cleanup(): void {
    this.stopObserving();
  }
}
