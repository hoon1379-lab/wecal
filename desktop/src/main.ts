const WECAL_URL = "https://wecal-juhoon-lim.vercel.app/app";

window.addEventListener("DOMContentLoaded", () => {
  const status = document.querySelector<HTMLElement>("#status");
  const openButton = document.querySelector<HTMLButtonElement>("#open-wecal");

  const updateStatus = () => {
    if (!status) return;
    status.textContent = navigator.onLine
      ? "연결할 준비가 됐습니다."
      : "인터넷 연결을 확인한 뒤 다시 시도해 주세요.";
  };

  updateStatus();
  window.addEventListener("online", updateStatus);
  window.addEventListener("offline", updateStatus);

  openButton?.addEventListener("click", () => {
    window.location.assign(WECAL_URL);
  });
});
