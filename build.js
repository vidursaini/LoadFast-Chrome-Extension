const fs = require("fs");
const path = require("path");

// Create dist directory if it doesn't exist
if (!fs.existsSync("dist")) {
  fs.mkdirSync("dist");
}

// Copy manifest.json
fs.copyFileSync("public/manifest.json", "dist/manifest.json");

// Copy icons
const iconDir = path.join("public", "icons");
if (fs.existsSync(iconDir)) {
  if (!fs.existsSync(path.join("dist", "icons"))) {
    fs.mkdirSync(path.join("dist", "icons"));
  }
  fs.readdirSync(iconDir).forEach((file) => {
    fs.copyFileSync(path.join(iconDir, file), path.join("dist", "icons", file));
  });
}

// Create placeholder icons if they don't exist
if (!fs.existsSync(path.join("dist", "icons"))) {
  fs.mkdirSync(path.join("dist", "icons"));
  [16, 32, 48, 128].forEach((size) => {
    fs.writeFileSync(
      path.join("dist", "icons", `icon${size}.png`),
      Buffer.from([])
    );
  });
}
