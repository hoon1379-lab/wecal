export const AUTO_LOGIN_PREF = "wecal_auto_login_pref";
export const AUTO_START_PREF = "wecal_auto_start";

export function readLocalFlag(key: string, fallback = true) {
  if (typeof window === "undefined") return fallback;
  const raw = window.localStorage.getItem(key);
  if (raw === null) return fallback;
  return raw === "1";
}

export function writeLocalFlag(key: string, value: boolean) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(key, value ? "1" : "0");
}

export function startupKind(): "windows" | "mac" | "linux" {
  if (typeof navigator === "undefined") return "linux";
  const ua = navigator.userAgent;
  if (/Windows/i.test(ua)) return "windows";
  if (/Mac OS X|Macintosh/i.test(ua)) return "mac";
  return "linux";
}

export function downloadStartupShortcut(origin = window.location.origin) {
  const kind = startupKind();
  const url = `${origin.replace(/\/$/, "")}/app`;
  if (kind === "windows") {
    downloadFile(
      "WeCal-시작.url",
      `[InternetShortcut]\r\nURL=${url}\r\n`,
      "application/internet-shortcut",
    );
    return kind;
  }
  if (kind === "mac") {
    downloadFile(
      "WeCal-시작.command",
      `#!/bin/sh\nopen "${url}"\n`,
      "application/x-sh",
    );
    return kind;
  }
  downloadFile(
    "WeCal-시작.desktop",
    `[Desktop Entry]\nType=Application\nName=WeCal\nExec=xdg-open ${url}\nX-GNOME-Autostart-enabled=true\n`,
    "application/x-desktop",
  );
  return kind;
}

function downloadFile(name: string, contents: string, type: string) {
  const blob = new Blob([contents], { type });
  const href = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = href;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(href);
}
