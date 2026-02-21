import { defineConfig } from "wxt";

// See https://wxt.dev/api/config.html
export default defineConfig({
  manifest: {
    version: "2.2.10",
    name: "LoadFast: Lightning-Fast Text Expansion",
    description:
      "The best text expander for Chrome. Expand text with lightning speed. Insert snippets and templates with ease.",
    permissions: [
      "storage",
      "clipboardWrite",
      "clipboardRead",
      "activeTab",
      "alarms",
    ],
    host_permissions: [
      "<all_urls>",
      "https://loadfast.store/*",
      "https://*.loadfast.store/*",
      "https://*.vercel.app/*",
    ],
    commands: {
      _execute_action: {
        suggested_key: {
          default: "Alt+Shift+L",
          mac: "Command+Shift+L",
          windows: "Ctrl+Shift+L",
        },
        description: "Open the extension popup",
      },
    },
    externally_connectable: {
      matches: [
        "http://localhost:3000/*",
        "https://loadfast.store/*",
        "https://*.loadfast.store/*",
        "https://*.vercel.app/*",
      ],
    },
  },
});
