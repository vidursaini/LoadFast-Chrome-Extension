export interface InjectionOptions {
  position?: "before" | "after" | "prepend" | "append";
  cssClass?: string;
  styles?: Partial<CSSStyleDeclaration>;
  attributes?: Record<string, string>;
  events?: Record<string, EventListener>;
  cleanup?: () => void;
}

export class DOMInjector {
  private injectedElements: Set<HTMLElement> = new Set();
  private cleanupFunctions: Map<HTMLElement, () => void> = new Map();

  inject(
    target: HTMLElement,
    element: HTMLElement,
    options: InjectionOptions = {}
  ): HTMLElement {
    // Apply styles
    if (options.styles) {
      Object.assign(element.style, options.styles);
    }

    // Add classes
    if (options.cssClass) {
      element.className = options.cssClass;
    }

    // Set attributes
    if (options.attributes) {
      Object.entries(options.attributes).forEach(([key, value]) => {
        element.setAttribute(key, value);
      });
    }

    // Add event listeners
    if (options.events) {
      Object.entries(options.events).forEach(([event, listener]) => {
        element.addEventListener(event, listener);
      });
    }

    // Insert element
    switch (options.position) {
      case "before":
        target.parentNode?.insertBefore(element, target);
        break;
      case "after":
        target.parentNode?.insertBefore(element, target.nextSibling);
        break;
      case "prepend":
        target.insertBefore(element, target.firstChild);
        break;
      case "append":
      default:
        target.appendChild(element);
    }

    // Store cleanup function
    if (options.cleanup) {
      this.cleanupFunctions.set(element, options.cleanup);
    }

    // Track injected element
    this.injectedElements.add(element);

    return element;
  }

  remove(element: HTMLElement): void {
    if (this.injectedElements.has(element)) {
      // Run cleanup function if exists
      const cleanup = this.cleanupFunctions.get(element);
      if (cleanup) {
        cleanup();
        this.cleanupFunctions.delete(element);
      }

      // Remove element
      element.remove();
      this.injectedElements.delete(element);
    }
  }

  removeAll(): void {
    this.injectedElements.forEach((element) => this.remove(element));
  }

  getInjectedElements(): Set<HTMLElement> {
    return new Set(this.injectedElements);
  }

  createElement<K extends keyof HTMLElementTagNameMap>(
    tag: K,
    options: InjectionOptions = {}
  ): HTMLElementTagNameMap[K] {
    const element = document.createElement(tag);

    if (options.styles) {
      Object.assign(element.style, options.styles);
    }

    if (options.cssClass) {
      element.className = options.cssClass;
    }

    if (options.attributes) {
      Object.entries(options.attributes).forEach(([key, value]) => {
        element.setAttribute(key, value);
      });
    }

    if (options.events) {
      Object.entries(options.events).forEach(([event, listener]) => {
        element.addEventListener(event, listener);
      });
    }

    return element;
  }

  createFromHTML(html: string): HTMLElement {
    const template = document.createElement("template");
    template.innerHTML = html.trim();
    return template.content.firstElementChild as HTMLElement;
  }

  cleanup(): void {
    this.removeAll();
    this.cleanupFunctions.clear();
  }
}
