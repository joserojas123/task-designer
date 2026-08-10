const { app, BrowserWindow } = require("electron");
const path = require("path");
const http = require("http");
const handler = require("serve-handler");

let win;

function createWindow(url) {
  win = new BrowserWindow({
    width: 1280,
    height: 800,
    title: "Task designer",
  });
  win.loadURL(url);
}

// Next's static export uses absolute asset paths ("/_next/...") that don't
// resolve under file://, so the packaged app serves them over loopback HTTP
// instead of loading the exported index.html directly.
function serveStatic(dir) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => handler(req, res, { public: dir }));
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      resolve(`http://127.0.0.1:${port}`);
    });
  });
}

app.whenReady().then(async () => {
  if (app.isPackaged) {
    const dir = path.join(process.resourcesPath, "web-out");
    const url = await serveStatic(dir);
    createWindow(url);
  } else {
    createWindow("http://localhost:3000");
  }
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
