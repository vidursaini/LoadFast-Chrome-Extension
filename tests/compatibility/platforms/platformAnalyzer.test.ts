import { PlatformAnalyzer } from "../../../src/core/detection/platformAnalyzer";

describe("PlatformAnalyzer", () => {
  let analyzer: PlatformAnalyzer;

  beforeEach(() => {
    analyzer = new PlatformAnalyzer();
  });

  describe("browser detection", () => {
    it("should detect Chrome", () => {
      mockUserAgent(
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36"
      );
      const capabilities = analyzer.getCapabilities();
      expect(capabilities.browser.name).toBe("Chrome");
      expect(capabilities.browser.version).toBe("91.0");
      expect(capabilities.browser.engine).toBe("WebKit");
    });

    it("should detect Firefox", () => {
      mockUserAgent(
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:89.0) Gecko/20100101 Firefox/89.0"
      );
      const capabilities = analyzer.getCapabilities();
      expect(capabilities.browser.name).toBe("Firefox");
      expect(capabilities.browser.version).toBe("89.0");
      expect(capabilities.browser.engine).toBe("Gecko");
    });

    it("should detect Safari", () => {
      mockUserAgent(
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/14.1.1 Safari/605.1.15"
      );
      const capabilities = analyzer.getCapabilities();
      expect(capabilities.browser.name).toBe("Safari");
      expect(capabilities.browser.version).toBe("14.1");
      expect(capabilities.browser.engine).toBe("WebKit");
    });

    it("should detect Edge", () => {
      mockUserAgent(
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36 Edg/91.0.864.59"
      );
      const capabilities = analyzer.getCapabilities();
      expect(capabilities.browser.name).toBe("Edge");
      expect(capabilities.browser.version).toBe("91.0");
      expect(capabilities.browser.engine).toBe("WebKit");
    });
  });

  describe("OS detection", () => {
    it("should detect Windows", () => {
      mockUserAgent(
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36"
      );
      const capabilities = analyzer.getCapabilities();
      expect(capabilities.os.name).toBe("Windows");
      expect(capabilities.os.version).toBe("10.0");
      expect(capabilities.os.mobile).toBe(false);
    });

    it("should detect macOS", () => {
      mockUserAgent(
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/14.1.1 Safari/605.1.15"
      );
      const capabilities = analyzer.getCapabilities();
      expect(capabilities.os.name).toBe("macOS");
      expect(capabilities.os.version).toBe("10.15");
      expect(capabilities.os.mobile).toBe(false);
    });

    it("should detect iOS", () => {
      mockUserAgent(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 14_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/14.1.1 Mobile/15E148 Safari/604.1"
      );
      const capabilities = analyzer.getCapabilities();
      expect(capabilities.os.name).toBe("iOS");
      expect(capabilities.os.version).toBe("14.6");
      expect(capabilities.os.mobile).toBe(true);
      expect(capabilities.os.touch).toBe(true);
    });

    it("should detect Android", () => {
      mockUserAgent(
        "Mozilla/5.0 (Linux; Android 11; SM-G991B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.120 Mobile Safari/537.36"
      );
      const capabilities = analyzer.getCapabilities();
      expect(capabilities.os.name).toBe("Android");
      expect(capabilities.os.version).toBe("11.0");
      expect(capabilities.os.mobile).toBe(true);
      expect(capabilities.os.touch).toBe(true);
    });
  });

  describe("feature detection", () => {
    describe("clipboard features", () => {
      it("should detect clipboard API support", () => {
        mockClipboardAPI(true);
        const capabilities = analyzer.getCapabilities();
        expect(capabilities.features.clipboard.read).toBe(true);
        expect(capabilities.features.clipboard.write).toBe(true);
      });

      it("should detect clipboard API absence", () => {
        mockClipboardAPI(false);
        const capabilities = analyzer.getCapabilities();
        expect(capabilities.features.clipboard.read).toBe(false);
        expect(capabilities.features.clipboard.write).toBe(false);
      });

      it("should detect rich text clipboard support", () => {
        mockClipboardAPI(true, true);
        const capabilities = analyzer.getCapabilities();
        expect(capabilities.features.clipboard.richText).toBe(true);
      });
    });

    describe("keyboard features", () => {
      it("should detect keyboard events support", () => {
        const capabilities = analyzer.getCapabilities();
        expect(capabilities.features.keyboard.events).toBe(true);
      });

      it("should detect composition events support", () => {
        const capabilities = analyzer.getCapabilities();
        expect(capabilities.features.keyboard.composition).toBe(true);
      });

      it("should detect keyboard layout", () => {
        mockNavigatorLanguage("en-US");
        const capabilities = analyzer.getCapabilities();
        expect(capabilities.features.keyboard.layout).toBe("en-US");
      });
    });

    describe("DOM features", () => {
      it("should detect mutation observer support", () => {
        const capabilities = analyzer.getCapabilities();
        expect(capabilities.features.dom.mutation).toBe(true);
      });

      it("should detect selection API support", () => {
        const capabilities = analyzer.getCapabilities();
        expect(capabilities.features.dom.selection).toBe(true);
      });

      it("should detect contentEditable support", () => {
        const capabilities = analyzer.getCapabilities();
        expect(capabilities.features.dom.contentEditable).toBe(true);
      });
    });
  });
});

// Helper functions for mocking browser APIs
function mockUserAgent(userAgent: string) {
  const originalUserAgent = navigator.userAgent;
  Object.defineProperty(navigator, "userAgent", {
    value: userAgent,
    configurable: true,
  });
  return () => {
    Object.defineProperty(navigator, "userAgent", {
      value: originalUserAgent,
      configurable: true,
    });
  };
}

function mockClipboardAPI(supported: boolean, richText: boolean = false) {
  const originalClipboard = navigator.clipboard;
  Object.defineProperty(navigator, "clipboard", {
    value: supported
      ? {
          readText: jest.fn(),
          writeText: jest.fn(),
          read: jest.fn(),
          write: richText ? jest.fn() : undefined,
        }
      : undefined,
    configurable: true,
  });
  return () => {
    Object.defineProperty(navigator, "clipboard", {
      value: originalClipboard,
      configurable: true,
    });
  };
}

function mockNavigatorLanguage(language: string) {
  const originalLanguage = navigator.language;
  Object.defineProperty(navigator, "language", {
    value: language,
    configurable: true,
  });
  return () => {
    Object.defineProperty(navigator, "language", {
      value: originalLanguage,
      configurable: true,
    });
  };
}
