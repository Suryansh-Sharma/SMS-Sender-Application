import https from "https";
import http from "http";
const REQUEST_TIMEOUT_MS = 30_000;
const MAX_RETRIES = 3;

export function httpGet(urlString) {
  return new Promise((resolve, reject) => {
    const lib = urlString.startsWith("https") ? https : http;
    const req = lib.get(urlString, (res) => {
      let body = "";
      res.on("data", (chunk) => (body += chunk));
      res.on("end", () => {
        if (res.statusCode < 200 || res.statusCode >= 300) {
          const err = new Error(`HTTP ${res.statusCode}`);
          err.statusCode = res.statusCode;
          err.body = body;
          return reject(err);
        }
        resolve(body);
      });
    });
    req.setTimeout(REQUEST_TIMEOUT_MS, () =>
      req.destroy(new Error("Request timed out")),
    );
    req.on("error", reject);
  });
}

export function httpPost(urlString, params) {
  return new Promise((resolve, reject) => {
    const lib = urlString.startsWith("https") ? https : http;
    const body = new URLSearchParams(params).toString();
    const parsed = new URL(urlString);
    const options = {
      hostname: parsed.hostname,
      port: parsed.port || (parsed.protocol === "https:" ? 443 : 80),
      path: parsed.pathname,
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        "Content-Length": Buffer.byteLength(body),
      },
    };
    const req = lib.request(options, (res) => {
      let data = "";
      res.on("data", (chunk) => (data += chunk));
      res.on("end", () => {
        if (res.statusCode < 200 || res.statusCode >= 300) {
          const err = new Error(`HTTP ${res.statusCode}`);
          err.statusCode = res.statusCode;
          err.body = data;
          return reject(err);
        }
        resolve(data);
      });
    });
    req.setTimeout(REQUEST_TIMEOUT_MS, () =>
      req.destroy(new Error("Request timed out")),
    );
    req.on("error", reject);
    req.write(body);
    req.end();
  });
}

export async function withRetry(fn) {
  let lastErr;
  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (err.statusCode >= 400 && err.statusCode < 500) throw err;
      if (attempt < MAX_RETRIES - 1) {
        await new Promise((res) => setTimeout(res, (attempt + 1) * 2000));
      }
    }
  }
  throw lastErr;
}
