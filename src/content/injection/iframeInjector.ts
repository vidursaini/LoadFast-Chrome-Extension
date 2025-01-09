export interface IframeOptions {
  src?: string;
  srcdoc?: string;
  sandbox?: string[];
  styles?: Partial<CSSStyleDeclaration>;
  attributes?: Record<string, string>;
  content?: string | HTMLElement;
  onLoad?: (iframe: HTMLIFrameElement) => void;
}

export class IframeInjector {
  private iframes: Map<string, HTMLIFrameElement> = new Map();
  private loadHandlers: Map<HTMLIFrameElement, (event: Event) => void> =
    new Map();

  inject(
    target: HTMLElement,
    id: string,
    options: IframeOptions = {}
  ): HTMLIFrameElement | null {
    try {
      // Create iframe
      const iframe = document.createElement("iframe");
      iframe.id = id;

      // Set source
      if (options.src) {
        iframe.src = options.src;
      } else if (options.srcdoc) {
        iframe.srcdoc = options.srcdoc;
      }

      // Set sandbox attributes
      if (options.sandbox) {
        iframe.sandbox.add(...options.sandbox);
      }

      // Set styles
      if (options.styles) {
        Object.assign(iframe.style, options.styles);
      }

      // Set additional attributes
      if (options.attributes) {
        Object.entries(options.attributes).forEach(([key, value]) => {
          iframe.setAttribute(key, value);
        });
      }

      // Add load handler
      if (options.onLoad || options.content) {
        const handler = (event: Event) => {
          const contentWindow = iframe.contentWindow;
          const contentDocument = iframe.contentDocument;

          if (contentWindow && contentDocument) {
            // Add content if specified
            if (options.content) {
              if (typeof options.content === "string") {
                contentDocument.body.innerHTML = options.content;
              } else {
                contentDocument.body.appendChild(
                  options.content.cloneNode(true)
                );
              }
            }

            // Call onLoad handler if specified
            options.onLoad?.(iframe);
          }
        };

        iframe.addEventListener("load", handler);
        this.loadHandlers.set(iframe, handler);
      }

      // Insert iframe
      target.appendChild(iframe);
      this.iframes.set(id, iframe);

      return iframe;
    } catch (error) {
      console.error("Failed to inject iframe:", error);
      return null;
    }
  }

  remove(id: string): void {
    const iframe = this.iframes.get(id);
    if (iframe) {
      // Remove load handler
      const handler = this.loadHandlers.get(iframe);
      if (handler) {
        iframe.removeEventListener("load", handler);
        this.loadHandlers.delete(iframe);
      }

      // Remove iframe
      iframe.remove();
      this.iframes.delete(id);
    }
  }

  getIframe(id: string): HTMLIFrameElement | null {
    return this.iframes.get(id) || null;
  }

  updateContent(id: string, content: string | HTMLElement): void {
    const iframe = this.iframes.get(id);
    if (iframe && iframe.contentDocument) {
      if (typeof content === "string") {
        iframe.contentDocument.body.innerHTML = content;
      } else {
        iframe.contentDocument.body.innerHTML = "";
        iframe.contentDocument.body.appendChild(content.cloneNode(true));
      }
    }
  }

  setStyles(id: string, styles: Partial<CSSStyleDeclaration>): void {
    const iframe = this.iframes.get(id);
    if (iframe) {
      Object.assign(iframe.style, styles);
    }
  }

  setAttribute(id: string, name: string, value: string): void {
    const iframe = this.iframes.get(id);
    if (iframe) {
      iframe.setAttribute(name, value);
    }
  }

  cleanup(): void {
    this.iframes.forEach((iframe, id) => this.remove(id));
    this.iframes.clear();
    this.loadHandlers.clear();
  }
}
