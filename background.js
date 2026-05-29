// background.js
// Only job now: capture the visible tab and hand the screenshot back to the content script.

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.action === "capture-visible-tab") {
        chrome.tabs.captureVisibleTab(null, { format: "png" }, (dataUrl) => {
            sendResponse({ screenshot: dataUrl });
        });
        return true; // keep the channel open for the async response
    }
});