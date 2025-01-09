import { BaseDetector, DetectionResult } from "./baseDetector";

interface MutationRecord {
  target: HTMLElement;
  type: string;
  addedNodes: HTMLElement[];
  removedNodes: HTMLElement[];
  attributeName?: string;
  oldValue?: string;
}

export class MutationMonitor extends BaseDetector {
  private mutationHistory: MutationRecord[] = [];
  private maxHistorySize: number = 100;

  detect(element: HTMLElement): DetectionResult | null {
    if (!this.shouldHandle(element)) {
      return null;
    }

    const mutations = this.getRelevantMutations(element);
    if (mutations.length === 0) {
      return null;
    }

    return {
      element,
      isEditable: true,
      type: "mutation",
      features: {
        mutations,
        lastMutation: mutations[mutations.length - 1],
        mutationCount: mutations.length,
        hasAttributeChanges: mutations.some((m) => m.type === "attributes"),
        hasChildListChanges: mutations.some((m) => m.type === "childList"),
        hasCharacterDataChanges: mutations.some(
          (m) => m.type === "characterData"
        ),
      },
    };
  }

  shouldHandle(element: HTMLElement): boolean {
    return this.getRelevantMutations(element).length > 0;
  }

  protected setupObserver(): void {
    super.setupObserver();

    const mutationObserver = new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        if (mutation.target instanceof HTMLElement) {
          const record: MutationRecord = {
            target: mutation.target,
            type: mutation.type,
            addedNodes: Array.from(mutation.addedNodes).filter(
              (node) => node instanceof HTMLElement
            ) as HTMLElement[],
            removedNodes: Array.from(mutation.removedNodes).filter(
              (node) => node instanceof HTMLElement
            ) as HTMLElement[],
            attributeName: mutation.attributeName || undefined,
            oldValue: mutation.oldValue || undefined,
          };

          this.addMutationRecord(record);
        }
      });
    });

    mutationObserver.observe(document.body, {
      childList: true,
      attributes: true,
      characterData: true,
      subtree: true,
      attributeOldValue: true,
      characterDataOldValue: true,
    });
  }

  private addMutationRecord(record: MutationRecord): void {
    this.mutationHistory.push(record);
    if (this.mutationHistory.length > this.maxHistorySize) {
      this.mutationHistory.shift();
    }
  }

  private getRelevantMutations(element: HTMLElement): MutationRecord[] {
    return this.mutationHistory.filter((record) => {
      // Direct mutations on the element
      if (record.target === element) {
        return true;
      }

      // Mutations of descendants
      if (element.contains(record.target)) {
        return true;
      }

      // Element was added or removed
      return (
        record.addedNodes.includes(element) ||
        record.removedNodes.includes(element)
      );
    });
  }

  cleanup(): void {
    super.cleanup();
    this.mutationHistory = [];
  }
}
