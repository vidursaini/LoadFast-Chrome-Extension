import * as Sentry from "@sentry/browser";

class SentryService {
  private static instance: SentryService | null = null;
  private initialized = false;
  private rateLimitTimeout: number | null = null;
  private readonly MIN_ERROR_INTERVAL = 1000; // 1 second between error reports

  private constructor() {
    // Private constructor for singleton
  }

  static getInstance(): SentryService {
    if (!SentryService.instance) {
      SentryService.instance = new SentryService();
    }
    return SentryService.instance;
  }

  async initialize(): Promise<void> {
    if (this.initialized) return;

    try {
      Sentry.init({
        dsn: "https://c58107e2449b1f5212b4410f0b165678@o4508620661981184.ingest.us.sentry.io/4508620678758400",
        release: chrome.runtime.getManifest().version,
        environment: "production",
        enabled: !chrome.runtime.getManifest().debug,
        tracesSampleRate: 0.2, // Reduce to 20% of transactions
        sampleRate: 0.5, // Sample only 50% of errors
        maxBreadcrumbs: 50, // Limit breadcrumbs
        beforeSend(event, hint) {
          // Filter out non-error events in production
          if (!event.exception) {
            return null;
          }

          // Add additional context about the error
          if (hint && hint.originalException) {
            event.extra = {
              ...event.extra,
              originalError: hint.originalException.toString(),
            };
          }

          return event;
        },
        beforeBreadcrumb(breadcrumb) {
          // Filter out noisy breadcrumbs
          if (
            breadcrumb.category === "console" ||
            breadcrumb.category === "xhr" ||
            breadcrumb.category === "fetch"
          ) {
            return null;
          }
          return breadcrumb;
        },
        initialScope: {
          tags: {
            extension: chrome.runtime.id,
            manifest_version: chrome.runtime
              .getManifest()
              .manifest_version.toString(),
          },
        },
      });

      // Set context about the extension
      Sentry.setContext("extension", {
        id: chrome.runtime.id,
        version: chrome.runtime.getManifest().version,
        manifest_version: chrome.runtime.getManifest().manifest_version,
      });

      // Initialize session tracking properly
      try {
        Sentry.startSession();
      } catch (e) {
        console.warn("Failed to start Sentry session:", e);
      }

      this.initialized = true;
    } catch (error) {
      console.error("Failed to initialize Sentry:", error);
      // Fail silently in production, but don't mark as initialized
    }
  }

  captureError(error: Error, context?: Record<string, any>): void {
    if (!this.initialized) return;

    // Rate limit error reporting
    if (this.rateLimitTimeout !== null) {
      return;
    }

    try {
      this.rateLimitTimeout = window.setTimeout(() => {
        this.rateLimitTimeout = null;
      }, this.MIN_ERROR_INTERVAL);

      Sentry.withScope((scope) => {
        if (context) {
          scope.setExtras(context);
        }
        Sentry.captureException(error);
      });
    } catch (e) {
      console.error("Failed to capture error in Sentry:", e);
    }
  }

  captureMessage(message: string, level: Sentry.SeverityLevel = "info"): void {
    if (!this.initialized) return;

    try {
      Sentry.captureMessage(message, level);
    } catch (e) {
      console.error("Failed to capture message in Sentry:", e);
    }
  }

  setUser(user: { id: string; email?: string; username?: string }): void {
    if (!this.initialized) return;

    try {
      Sentry.setUser(user);
    } catch (e) {
      console.error("Failed to set Sentry user:", e);
    }
  }

  clearUser(): void {
    if (!this.initialized) return;

    try {
      Sentry.setUser(null);
    } catch (e) {
      console.error("Failed to clear Sentry user:", e);
    }
  }
}

// Export singleton instance
export const sentryService = SentryService.getInstance();

// Initialize Sentry as early as possible
document.addEventListener("DOMContentLoaded", () => {
  sentryService.initialize().catch(console.error);
});
