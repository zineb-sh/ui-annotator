// content.js
const REPORTS_KEY = "ui_reports";

chrome.runtime.onMessage.addListener((message) => {
  if (message.action === "start-region-capture") {
    startRegionSelection();
  }
});

function startRegionSelection() {
  let startX, startY;

  const overlay = document.createElement("div");
  Object.assign(overlay.style, {
    position: "fixed",
    left: "0",
    top: "0",
    width: "100%",
    height: "100%",
    background: "rgba(0,0,0,0.2)",
    cursor: "crosshair",
    zIndex: "2147483646",
  });
  document.body.appendChild(overlay);

  const selectionBox = document.createElement("div");
  Object.assign(selectionBox.style, {
    position: "fixed",
    border: "2px dashed red",
    background: "rgba(255,0,0,0.1)",
  });
  overlay.appendChild(selectionBox);

  overlay.addEventListener("mousedown", (e) => {
    startX = e.clientX;
    startY = e.clientY;

    selectionBox.style.left = startX + "px";
    selectionBox.style.top = startY + "px";
    selectionBox.style.width = "0px";
    selectionBox.style.height = "0px";

    function onMouseMove(ev) {
      const width = ev.clientX - startX;
      const height = ev.clientY - startY;
      selectionBox.style.width = Math.abs(width) + "px";
      selectionBox.style.height = Math.abs(height) + "px";
      selectionBox.style.left = (width < 0 ? ev.clientX : startX) + "px";
      selectionBox.style.top = (height < 0 ? ev.clientY : startY) + "px";
    }

    function onMouseUp() {
      document.removeEventListener("mousemove", onMouseMove);
      document.removeEventListener("mouseup", onMouseUp);

      const rect = selectionBox.getBoundingClientRect();
      overlay.remove();

      if (rect.width < 5 || rect.height < 5) {
        alert("範囲が小さすぎます。もう一度ドラッグして選択してください。");
        return;
      }

      // Wait for the overlay removal to actually paint before capturing,
      // otherwise the dark overlay ends up in the screenshot.
      requestAnimationFrame(() =>
        requestAnimationFrame(() => captureRegion(rect))
      );
    }

    document.addEventListener("mousemove", onMouseMove);
    document.addEventListener("mouseup", onMouseUp);
  });
}

function captureRegion(rect) {
  chrome.runtime.sendMessage({ action: "capture-visible-tab" }, (response) => {
    const img = new Image();
    img.src = response.screenshot;

    img.onload = () => {
      // captureVisibleTab returns the image at the device pixel ratio,
      // but rect is in CSS pixels — scale the source coords accordingly.
      const dpr = window.devicePixelRatio || 1;

      const canvas = document.createElement("canvas");
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;

      const ctx = canvas.getContext("2d");
      ctx.drawImage(
        img,
        rect.left * dpr,
        rect.top * dpr,
        rect.width * dpr,
        rect.height * dpr,
        0,
        0,
        rect.width * dpr,
        rect.height * dpr
      );

      const screenshotData = canvas.toDataURL("image/png");
      showPanel(rect, screenshotData);
    };
  });
}

function showPanel(rect, screenshotData) {
  const panel = document.createElement("div");
  Object.assign(panel.style, {
    position: "fixed",
    left: Math.max(10, Math.min(rect.left, window.innerWidth - 360)) + "px",
    top: Math.max(10, Math.min(rect.bottom + 10, window.innerHeight - 340)) + "px",
    width: "340px",
    background: "white",
    border: "2px solid #333",
    borderRadius: "10px",
    padding: "12px",
    boxShadow: "0 4px 20px rgba(0,0,0,0.3)",
    zIndex: "2147483647",
    fontFamily: "sans-serif",
    boxSizing: "border-box",
  });

  const preview = document.createElement("img");
  preview.src = screenshotData;
  Object.assign(preview.style, {
    width: "100%",
    borderRadius: "6px",
    display: "block",
  });
  panel.appendChild(preview);

  const textarea = document.createElement("textarea");
  textarea.placeholder = "バグの内容を入力してください...";
  Object.assign(textarea.style, {
    width: "100%",
    height: "100px",
    marginTop: "10px",
    padding: "10px",
    fontSize: "14px",
    borderRadius: "6px",
    border: "1px solid #ccc",
    resize: "vertical",
    boxSizing: "border-box",
  });
  panel.appendChild(textarea);

  const status = document.createElement("div");
  Object.assign(status.style, {
    fontSize: "13px",
    marginTop: "8px",
    minHeight: "18px",
    color: "#333",
  });
  panel.appendChild(status);

  const saveButton = document.createElement("button");
  saveButton.innerText = "保存（画像をダウンロード）";
  Object.assign(saveButton.style, {
    marginTop: "8px",
    width: "100%",
    padding: "12px",
    border: "none",
    borderRadius: "6px",
    background: "#111",
    color: "white",
    cursor: "pointer",
  });
  panel.appendChild(saveButton);

  const cancel = document.createElement("button");
  cancel.innerText = "キャンセル";
  Object.assign(cancel.style, {
    marginTop: "6px",
    width: "100%",
    padding: "10px",
    border: "1px solid #ccc",
    borderRadius: "6px",
    background: "white",
    color: "#333",
    cursor: "pointer",
  });
  cancel.addEventListener("click", () => panel.remove());
  panel.appendChild(cancel);

  document.body.appendChild(panel);
  textarea.focus();

  saveButton.addEventListener("click", async () => {
    saveButton.disabled = true;

    const timestamp = new Date().toLocaleString("ja-JP");
    const imageFileName = `report-${Date.now()}.png`;

    // 1) Download the cropped PNG.
    const link = document.createElement("a");
    link.href = screenshotData;
    link.download = imageFileName;
    link.click();

    // 2) Record the report so the popup can export everything to Excel.
    const stored = await chrome.storage.local.get(REPORTS_KEY);
    const reports = stored[REPORTS_KEY] || [];
    reports.push({
      timestamp,
      url: window.location.href,
      annotation: textarea.value || "（注釈なし）",
      imageFileName,
    });
    await chrome.storage.local.set({ [REPORTS_KEY]: reports });

    status.style.color = "green";
    status.innerText = `保存しました ✓（合計 ${reports.length} 件）`;
    setTimeout(() => panel.remove(), 1800);
  });
}