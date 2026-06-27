const { app, BrowserWindow } = require("electron");
const path = require("path");
const { fork } = require("child_process");
const fs = require("fs");

let mainWindow;
let serverProcess;

// Логирование в файл для диагностики
const logFile = path.join(app.getPath("userData"), "melodyforge.log");
function log(...args) {
  const msg = `[${new Date().toISOString()}] [MelodyForge] ${args.join(" ")}\n`;
  console.log(msg.trim());
  try {
    fs.appendFileSync(logFile, msg);
  } catch (e) {
    // ignore
  }
}

function findServerScript(basePath) {
  const candidates = [
    path.join(basePath, ".next", "standalone", "server.js"),
    path.join(basePath, "server.js"),
  ];

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      log("Found server at:", candidate);
      return candidate;
    }
  }
  return null;
}

function startNextServer() {
  return new Promise((resolve, reject) => {
    const isPackaged = app.isPackaged;
    log("isPackaged:", isPackaged);

    // When asar:false, all files are extracted to resources/app/
    // __dirname = resources/app/electron/
    // projectRoot = resources/app/
    const projectRoot = path.join(__dirname, "..");
    log("Project root:", projectRoot);

    // List contents for debugging
    try {
      const contents = fs.readdirSync(projectRoot);
      log("Contents of project root:", contents);
    } catch (e) {
      log("Cannot read project root:", e.message);
    }

    const serverScript = findServerScript(projectRoot);

    if (!serverScript) {
      reject(new Error("server.js not found. Run 'npm run build' first."));
      return;
    }

    const serverDir = path.dirname(serverScript);
    log("Starting Next.js standalone server from:", serverScript);
    log("Server working directory:", serverDir);

    // List node_modules to verify
    const nmPath = path.join(serverDir, "node_modules");
    if (fs.existsSync(nmPath)) {
      try {
        const nmContents = fs.readdirSync(nmPath);
        log("node_modules packages:", nmContents.filter((f) => !f.startsWith(".")));
      } catch (e) {
        log("Cannot read node_modules:", e.message);
      }
    } else {
      log("WARNING: node_modules not found at", nmPath);
    }

    serverProcess = fork(serverScript, [], {
      cwd: serverDir,
      stdio: ["pipe", "pipe", "pipe", "ipc"],
      env: {
        ...process.env,
        NODE_ENV: "production",
        PORT: "3000",
        HOSTNAME: "127.0.0.1",
      },
    });

    let resolved = false;

    const checkOutput = (data) => {
      const output = data.toString();
      log("[Next.js]", output);
      if (
        !resolved &&
        (output.includes("http://localhost:3000") ||
          output.includes("Local:") ||
          output.includes("started server") ||
          output.includes("listening on"))
      ) {
        resolved = true;
        resolve();
      }
    };

    serverProcess.stdout.on("data", checkOutput);
    serverProcess.stderr.on("data", checkOutput);

    serverProcess.on("error", (err) => {
      log("Server process error:", err.message);
      if (!resolved) {
        resolved = true;
        reject(err);
      }
    });

    serverProcess.on("exit", (code, signal) => {
      log(`Next.js server exited with code ${code}, signal ${signal}`);
      if (!resolved) {
        resolved = true;
        reject(new Error(`Server exited with code ${code}`));
      }
    });

    // Timeout after 60 seconds (Next.js standalone can be slow)
    setTimeout(() => {
      if (!resolved) {
        resolved = true;
        reject(new Error("Server start timeout after 60s"));
      }
    }, 60000);
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
    icon: path.join(__dirname, "..", "public", "icon.png"),
    show: false,
  });

  mainWindow.loadURL("http://localhost:3000");

  if (!app.isPackaged) {
    mainWindow.webContents.openDevTools();
  }

  mainWindow.once("ready-to-show", () => {
    mainWindow.show();
  });

  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

app.whenReady().then(async () => {
  try {
    await startNextServer();
    log("Next.js server started successfully");
  } catch (err) {
    log("Failed to start Next.js server:", err.message);
    // Don't quit - show error in window
    createWindow();
    mainWindow.loadURL(
      `data:text/html;charset=utf-8,<html><body style="font-family:sans-serif;padding:40px;background:#1a1a2e;color:white"><h1>Ошибка запуска</h1><p>${encodeURIComponent(err.message)}</p><p>Проверьте консоль для деталей.</p></body></html>`
    );
    return;
  }
  createWindow();
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});

app.on("before-quit", () => {
  if (serverProcess) {
    serverProcess.kill();
    serverProcess = null;
  }
});