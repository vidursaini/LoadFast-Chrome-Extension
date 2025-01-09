export interface ShadowDOMOptions {
  mode?: "open" | "closed";
  delegatesFocus?: boolean;
  styles?: string;
  template?: string;
  slotted?: Record<string, HTMLElement>;
}

export class ShadowDOMHandler {
  private shadowRoots: Map<HTMLElement, ShadowRoot> = new Map();
  private styleSheets: Map<ShadowRoot, CSSStyleSheet[]> = new Map();

  attach(host: HTMLElement, options: ShadowDOMOptions = {}): ShadowRoot | null {
    try {
      // Create shadow root
      const shadowRoot = host.attachShadow({
        mode: options.mode || "open",
        delegatesFocus: options.delegatesFocus,
      });

      // Add styles
      if (options.styles) {
        const sheet = new CSSStyleSheet();
        sheet.replaceSync(options.styles);
        shadowRoot.adoptedStyleSheets = [sheet];
        this.styleSheets.set(shadowRoot, [sheet]);
      }

      // Add template content
      if (options.template) {
        const template = document.createElement("template");
        template.innerHTML = options.template;
        shadowRoot.appendChild(template.content.cloneNode(true));
      }

      // Add slotted elements
      if (options.slotted) {
        Object.entries(options.slotted).forEach(([slot, element]) => {
          element.slot = slot;
          host.appendChild(element);
        });
      }

      // Store shadow root
      this.shadowRoots.set(host, shadowRoot);

      return shadowRoot;
    } catch (error) {
      console.error("Failed to attach shadow root:", error);
      return null;
    }
  }

  detach(host: HTMLElement): void {
    const shadowRoot = this.shadowRoots.get(host);
    if (shadowRoot) {
      // Remove style sheets
      const sheets = this.styleSheets.get(shadowRoot);
      if (sheets) {
        sheets.forEach((sheet) => {
          try {
            shadowRoot.adoptedStyleSheets =
              shadowRoot.adoptedStyleSheets.filter((s) => s !== sheet);
          } catch (error) {
            console.error("Failed to remove style sheet:", error);
          }
        });
        this.styleSheets.delete(shadowRoot);
      }

      // Remove slotted elements
      Array.from(host.children).forEach((child) => {
        if (child instanceof HTMLElement && child.slot) {
          child.remove();
        }
      });

      this.shadowRoots.delete(host);
    }
  }

  getShadowRoot(host: HTMLElement): ShadowRoot | null {
    return this.shadowRoots.get(host) || null;
  }

  addStyles(host: HTMLElement, styles: string): void {
    const shadowRoot = this.shadowRoots.get(host);
    if (shadowRoot) {
      try {
        const sheet = new CSSStyleSheet();
        sheet.replaceSync(styles);

        const existingSheets = this.styleSheets.get(shadowRoot) || [];
        const newSheets = [...existingSheets, sheet];

        shadowRoot.adoptedStyleSheets = newSheets;
        this.styleSheets.set(shadowRoot, newSheets);
      } catch (error) {
        console.error("Failed to add styles:", error);
      }
    }
  }

  addSlottedElement(
    host: HTMLElement,
    element: HTMLElement,
    slot: string
  ): void {
    const shadowRoot = this.shadowRoots.get(host);
    if (shadowRoot) {
      element.slot = slot;
      host.appendChild(element);
    }
  }

  removeSlottedElement(host: HTMLElement, element: HTMLElement): void {
    if (element.slot && element.parentElement === host) {
      element.remove();
    }
  }

  cleanup(): void {
    this.shadowRoots.forEach((_, host) => this.detach(host));
    this.shadowRoots.clear();
    this.styleSheets.clear();
  }
}
