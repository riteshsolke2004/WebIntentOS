import express from "express";
import fs from "fs";
import path from "path";
import os from "os";
import cors from "cors";

const app = express();

app.use(cors());

const REPO_ROOT = path.resolve(process.cwd(), "..");
const ALLOWED_ARTIFACT_ROOTS = [
  path.resolve(REPO_ROOT, "artifacts"),
  path.resolve(REPO_ROOT, "videos"),
  path.resolve(REPO_ROOT, "har"),
  path.resolve(REPO_ROOT, "downloads"),
  path.resolve(REPO_ROOT, "temp"),
  path.resolve(REPO_ROOT, "log"),
  path.resolve(os.homedir(), ".skyvern"),
  "/data/artifacts",
  "/data/videos",
  "/data/har",
  "/data/downloads",
];

function resolveSafeArtifactPath(rawPath) {
  if (typeof rawPath !== "string" || !rawPath.trim()) {
    return null;
  }
  let candidate = rawPath.trim();
  if (candidate.startsWith("file://")) {
    candidate = decodeURIComponent(candidate.slice(7));
    if (/^\/[A-Za-z]:\//.test(candidate)) {
      candidate = candidate.slice(1);
    }
  }
  const resolved = path.resolve(candidate);
  const allowed = ALLOWED_ARTIFACT_ROOTS.some((root) => {
    const normalizedRoot = path.resolve(root);
    return (
      resolved === normalizedRoot ||
      resolved.startsWith(`${normalizedRoot}${path.sep}`)
    );
  });
  return allowed ? resolved : null;
}

// Request logging middleware — logs method, path, status, and duration
app.use((req, res, next) => {
  const start = Date.now();
  res.on("finish", () => {
    const duration = Date.now() - start;
    const timestamp = new Date().toISOString();
    const artifactPath = req.query.path || "";
    console.log(
      "[%s] %s %s %d %dms %s",
      timestamp,
      req.method,
      req.path,
      res.statusCode,
      duration,
      artifactPath,
    );
  });
  next();
});

app.get("/artifact/recording", (req, res) => {
  const range = req.headers.range;
  const safePath = resolveSafeArtifactPath(req.query.path);
  if (!safePath || !range) {
    return res
      .status(safePath ? 400 : 403)
      .send(safePath ? "Missing range header" : "Forbidden artifact path");
  }
  const videoSize = fs.statSync(safePath).size;
  const chunkSize = 1 * 1e6;
  const start = Number(range.replace(/\D/g, ""));
  const end = Math.min(start + chunkSize, videoSize - 1);
  const contentLength = end - start + 1;
  const headers = {
    "Content-Range": `bytes ${start}-${end}/${videoSize}`,
    "Accept-Ranges": "bytes",
    "Content-Length": contentLength,
    "Content-Type": "video/mp4",
  };
  res.writeHead(206, headers);
  const stream = fs.createReadStream(safePath, {
    start,
    end,
  });
  stream.pipe(res);
});

app.get("/artifact/image", (req, res) => {
  const safePath = resolveSafeArtifactPath(req.query.path);
  if (!safePath) {
    return res.status(403).send("Forbidden artifact path");
  }
  res.sendFile(safePath);
});

app.get("/artifact/json", (req, res) => {
  const safePath = resolveSafeArtifactPath(req.query.path);
  if (!safePath) {
    return res.status(403).send("Forbidden artifact path");
  }
  const contents = fs.readFileSync(safePath);
  try {
    const data = JSON.parse(contents);
    res.json(data);
  } catch (err) {
    res.status(500).send(err);
  }
});

app.get("/artifact/text", (req, res) => {
  const safePath = resolveSafeArtifactPath(req.query.path);
  if (!safePath) {
    return res.status(403).send("Forbidden artifact path");
  }
  const contents = fs.readFileSync(safePath);
  res.send(contents);
});

// Error handling middleware — catches unhandled errors in routes
app.use((err, req, res, _next) => {
  const timestamp = new Date().toISOString();
  console.error(
    "[%s] ERROR %s %s:",
    timestamp,
    req.method,
    req.path,
    err.message,
  );
  res.status(500).send("Internal server error");
});

app.listen(9090, () => {
  console.log(
    `[${new Date().toISOString()}] Artifact server running at http://localhost:9090`,
  );
});
