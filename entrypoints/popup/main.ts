import "../../src/index.css";
import React from "react";
import { createRoot } from "react-dom/client";
import App from "../../src/App";

// Wait for the DOM to be loaded
document.addEventListener("DOMContentLoaded", () => {
  const container = document.getElementById("root");
  if (container) {
    const root = createRoot(container);
    root.render(
      <React.StrictMode>
        <App />
      </React.StrictMode>
    );
  } else {
    console.error("Root element not found");
  }
});
