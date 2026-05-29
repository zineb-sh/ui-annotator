const REPORTS_KEY = "ui_reports";

async function getReports() {
    const stored = await chrome.storage.local.get(REPORTS_KEY);
    return stored[REPORTS_KEY] || [];
}

async function refreshCount() {
    const reports = await getReports();
    document.getElementById("count").innerText = `保存済みレポート: ${reports.length} 件`;
}

document.getElementById("capture-region").addEventListener("click", async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    chrome.tabs.sendMessage(tab.id, { action: "start-region-capture" });
    window.close();
});

document.getElementById("export-excel").addEventListener("click", async () => {
    const reports = await getReports();
    if (reports.length === 0) {
        alert("書き出すレポートがありません。");
        return;
    }

    const rows = reports.map((r) => ({
        "日時": r.timestamp,
        "ページURL": r.url,
        "バグの内容": r.annotation,
        "画像ファイル名": r.imageFileName,
    }));

    const worksheet = XLSX.utils.json_to_sheet(rows);
    worksheet["!cols"] = [{ wch: 20 }, { wch: 45 }, { wch: 50 }, { wch: 26 }];

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Bug Reports");

    XLSX.writeFile(workbook, `UIバグレポート-${Date.now()}.xlsx`);
});

document.getElementById("clear").addEventListener("click", async () => {
    const ok = confirm(
        "保存済みのレポート履歴を消去しますか？（ダウンロード済みの画像ファイルは削除されません）"
    );
    if (!ok) return;
    await chrome.storage.local.set({ [REPORTS_KEY]: [] });
    refreshCount();
});

refreshCount();