export class TextBuffer {
  private buffer: string = "";

  append(text: string): void {
    this.buffer += text;
    if (this.buffer.length > 100) {
      this.buffer = this.buffer.slice(-100);
    }
  }

  getText(): string {
    return this.buffer;
  }

  reset(): void {
    this.buffer = "";
  }
}
