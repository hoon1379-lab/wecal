import { spawn } from "node:child_process";
import net from "node:net";

const host = process.env.HOST ?? "0.0.0.0";
const preferredPort = Number(process.env.PORT ?? 43123);

function isPortAvailable(port) {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.unref();
    server.once("error", () => resolve(false));
    server.listen({ host, port }, () => {
      server.close(() => resolve(true));
    });
  });
}

async function isWecalRunning(port) {
  try {
    const response = await fetch(`http://127.0.0.1:${port}/api/v1/bootstrap`, {
      signal: AbortSignal.timeout(2500),
    });
    if (!response.ok) return false;
    const state = await response.json();
    return Array.isArray(state?.calendars) && Array.isArray(state?.events);
  } catch {
    return false;
  }
}

async function findPort() {
  if (await isPortAvailable(preferredPort)) return preferredPort;

  if (await isWecalRunning(preferredPort)) {
    console.log(
      `\n✓ WeCal 개발 서버가 이미 실행 중입니다: http://127.0.0.1:${preferredPort}\n`,
    );
    return null;
  }

  for (let port = preferredPort + 1; port <= preferredPort + 20; port += 1) {
    if (await isPortAvailable(port)) {
      console.warn(
        `\n⚠ ${preferredPort} 포트를 다른 프로그램이 사용 중입니다. ${port} 포트에서 시작합니다.\n`,
      );
      return port;
    }
  }

  throw new Error(
    `${preferredPort}–${preferredPort + 20} 범위에서 사용 가능한 포트를 찾지 못했습니다.`,
  );
}

const port = await findPort();
if (port !== null) {
  const nextBin = new URL("../node_modules/next/dist/bin/next", import.meta.url);
  const child = spawn(
    process.execPath,
    [nextBin.pathname, "dev", "--port", String(port), "--hostname", host],
    {
      stdio: "inherit",
      env: process.env,
    },
  );

  for (const signal of ["SIGINT", "SIGTERM"]) {
    process.on(signal, () => child.kill(signal));
  }

  child.on("error", (error) => {
    console.error("WeCal 개발 서버를 시작하지 못했습니다.", error);
    process.exitCode = 1;
  });

  child.on("exit", (code, signal) => {
    if (signal) process.kill(process.pid, signal);
    else process.exitCode = code ?? 1;
  });
}
