import { defineConfig } from "wxt";

// See https://wxt.dev/api/config.html
//
// Final offline release. LoadFast no longer talks to any website or server,
// so there are no site-specific host permissions and no externally_connectable
// entry. "<all_urls>" stays because text expansion runs on every site.
export default defineConfig({
  manifest: {
    version: "3.0.0",
    name: "LoadFast: Lightning-Fast Text Expansion",
    description:
      "The best text expander for Chrome. Expand text with lightning speed. Insert snippets and templates with ease.",
    permissions: ["storage", "clipboardWrite", "clipboardRead", "activeTab"],
    host_permissions: ["<all_urls>"],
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
  },
});
