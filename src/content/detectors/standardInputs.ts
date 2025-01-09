import { BaseDetector, DetectionResult } from "./baseDetector";

export class StandardInputsDetector extends BaseDetector {
  detect(element: HTMLElement): DetectionResult | null {
    if (!this.shouldHandle(element)) {
      return null;
    }

    const type = this.getInputType(element);
    return {
      element,
      isEditable: true,
      type,
      features: {
        multiline: type === "textarea",
        maxLength:
          element instanceof HTMLInputElement ||
          element instanceof HTMLTextAreaElement
            ? element.maxLength
            : undefined,
        placeholder:
          element instanceof HTMLInputElement ||
          element instanceof HTMLTextAreaElement
            ? element.placeholder
            : undefined,
      },
    };
  }

  shouldHandle(element: HTMLElement): boolean {
    return (
      (element instanceof HTMLInputElement &&
        (element.type === "text" ||
          element.type === "search" ||
          element.type === "url" ||
          element.type === "email")) ||
      element instanceof HTMLTextAreaElement
    );
  }

  private getInputType(element: HTMLElement): string {
    if (element instanceof HTMLInputElement) {
      return element.type;
    }
    if (element instanceof HTMLTextAreaElement) {
      return "textarea";
    }
    return "unknown";
  }
}
