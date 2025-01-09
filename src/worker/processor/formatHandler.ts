export interface FormatOptions {
  preserveStyles?: boolean;
  preserveClasses?: boolean;
  allowedTags?: string[];
  allowedAttributes?: string[];
  allowedStyles?: string[];
  lineBreakTags?: string[];
  blockTags?: string[];
}

export class FormatHandler {
  private options: Required<FormatOptions>;

  constructor(options: FormatOptions = {}) {
    this.options = {
      preserveStyles: true,
      preserveClasses: false,
      allowedTags: [
        "p",
        "div",
        "span",
        "br",
        "b",
        "i",
        "strong",
        "em",
        "u",
        "a",
      ],
      allowedAttributes: ["href", "title", "target", "rel"],
      allowedStyles: ["font-weight", "font-style", "text-decoration"],
      lineBreakTags: ["br", "p", "div", "h1", "h2", "h3", "h4", "h5", "h6"],
      blockTags: [
        "p",
        "div",
        "h1",
        "h2",
        "h3",
        "h4",
        "h5",
        "h6",
        "ul",
        "ol",
        "li",
      ],
      ...options,
    };
  }

  format(html: string): string {
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, "text/html");
    const formatted = this.processNode(doc.body);
    return formatted.trim();
  }

  private processNode(node: Node): string {
    if (node.nodeType === Node.TEXT_NODE) {
      return node.textContent || "";
    }

    if (node.nodeType === Node.ELEMENT_NODE) {
      const element = node as HTMLElement;
      const tagName = element.tagName.toLowerCase();

      // Skip if not allowed
      if (!this.options.allowedTags.includes(tagName)) {
        return this.processChildren(element);
      }

      // Process attributes
      this.processAttributes(element);

      // Process styles
      if (this.options.preserveStyles) {
        this.processStyles(element);
      }

      // Build formatted content
      let content = this.processChildren(element);

      // Handle block-level elements
      if (this.options.blockTags.includes(tagName)) {
        content = `\n${content}\n`;
      }

      // Handle line breaks
      if (this.options.lineBreakTags.includes(tagName)) {
        content += "\n";
      }

      // Rebuild element
      const attributes = this.getAttributeString(element);
      return attributes
        ? `<${tagName}${attributes}>${content}</${tagName}>`
        : `<${tagName}>${content}</${tagName}>`;
    }

    return "";
  }

  private processChildren(element: HTMLElement): string {
    return Array.from(element.childNodes)
      .map((child) => this.processNode(child))
      .join("");
  }

  private processAttributes(element: HTMLElement): void {
    const attributes = Array.from(element.attributes);

    for (const attr of attributes) {
      if (!this.options.allowedAttributes.includes(attr.name)) {
        if (!(this.options.preserveClasses && attr.name === "class")) {
          element.removeAttribute(attr.name);
        }
      }
    }
  }

  private processStyles(element: HTMLElement): void {
    const style = element.style;
    const computedStyle = window.getComputedStyle(element);
    const allowedStyles = new Set(this.options.allowedStyles);

    // Remove disallowed styles
    for (let i = style.length - 1; i >= 0; i--) {
      const property = style[i];
      if (!allowedStyles.has(property)) {
        style.removeProperty(property);
      }
    }

    // Add computed styles for allowed properties
    allowedStyles.forEach((property) => {
      if (!style.getPropertyValue(property)) {
        const computed = computedStyle.getPropertyValue(property);
        if (computed) {
          style.setProperty(property, computed);
        }
      }
    });
  }

  private getAttributeString(element: HTMLElement): string {
    const attributes: string[] = [];

    Array.from(element.attributes).forEach((attr) => {
      if (
        this.options.allowedAttributes.includes(attr.name) ||
        (this.options.preserveClasses && attr.name === "class") ||
        (this.options.preserveStyles && attr.name === "style")
      ) {
        attributes.push(`${attr.name}="${attr.value}"`);
      }
    });

    return attributes.length ? ` ${attributes.join(" ")}` : "";
  }

  setOption<K extends keyof FormatOptions>(
    option: K,
    value: FormatOptions[K]
  ): void {
    this.options[option] = value as any;
  }

  getOption<K extends keyof FormatOptions>(option: K): FormatOptions[K] {
    return this.options[option];
  }

  reset(): void {
    this.options = {
      preserveStyles: true,
      preserveClasses: false,
      allowedTags: [
        "p",
        "div",
        "span",
        "br",
        "b",
        "i",
        "strong",
        "em",
        "u",
        "a",
      ],
      allowedAttributes: ["href", "title", "target", "rel"],
      allowedStyles: ["font-weight", "font-style", "text-decoration"],
      lineBreakTags: ["br", "p", "div", "h1", "h2", "h3", "h4", "h5", "h6"],
      blockTags: [
        "p",
        "div",
        "h1",
        "h2",
        "h3",
        "h4",
        "h5",
        "h6",
        "ul",
        "ol",
        "li",
      ],
    };
  }
}
