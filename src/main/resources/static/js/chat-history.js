const params = new URLSearchParams(window.location.search);

const currentRoom = params.get("roomId");
const currentUser = params.get("nickname");
const currentUsername = params.get("username") || "";

let historyDates = new Set();
let datePickerInstance = null;

function formatTime(dateTime) {
    if (!dateTime) return "";

    const d = new Date(dateTime);
    const h = d.getHours().toString().padStart(2, "0");
    const m = d.getMinutes().toString().padStart(2, "0");

    return `${h}:${m}`;
}

function escapeHtml(str) {
    if (str == null) return "";
    return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function createEmptyMessage(text) {
    return `<div class="empty-message">${escapeHtml(text)}</div>`;
}

function renderHistoryContent(msg) {
    if (msg.type === "IMAGE" && msg.filePath) {
        const safePath = escapeHtml(msg.filePath);
        return `<img src="${safePath}" class="history-image" alt="첨부 이미지" onclick="window.open('${safePath}', '_blank')">`;
    }

    if (msg.type === "FILE" && msg.filePath) {
        const safePath = escapeHtml(msg.filePath);
        const fileLabel = escapeHtml(msg.fileName || msg.content || "파일");
        return `<a href="${safePath}" target="_blank" class="history-file-link" rel="noopener noreferrer">📎 ${fileLabel}</a>`;
    }

    return escapeHtml(msg.content || "");
}

async function fetchHistoryDates() {
    if (!currentRoom) {
        historyDates = new Set();
        return;
    }

    try {
        const res = await fetch(`/chat/history/dates?roomId=${encodeURIComponent(currentRoom)}`);
        const data = await res.json();
        historyDates = Array.isArray(data) ? new Set(data) : new Set();
    } catch (e) {
        console.error("채팅 이력 날짜 조회 실패:", e);
        historyDates = new Set();
    }
}

function initDatePicker() {
    datePickerInstance = flatpickr("#calendarWrap", {
        wrap: true,
        dateFormat: "Y-m-d",
        defaultDate: "today",
        locale: "ko",
        disableMobile: true,
        onChange: function (_selectedDates, dateStr) {
            if (dateStr) {
                loadHistory();
            }
        },
        onDayCreate: function (_dObj, _dStr, _fp, dayElem) {
            const yyyy = dayElem.dateObj.getFullYear();
            const mm = String(dayElem.dateObj.getMonth() + 1).padStart(2, "0");
            const dd = String(dayElem.dateObj.getDate()).padStart(2, "0");
            const key = `${yyyy}-${mm}-${dd}`;

            if (historyDates.has(key)) {
                dayElem.classList.add("has-history");
                dayElem.title = "채팅 이력 있음";
            }
        }
    });
}

async function loadHistory() {
    const chatDateEl = document.getElementById("chatDate");
    const chatContent = document.getElementById("chatContent");
    const chatBox = document.getElementById("chatBox");
    const date = chatDateEl.value;

    if (!currentRoom) {
        chatContent.innerHTML = createEmptyMessage("roomId가 없습니다.");
        return;
    }

    if (!date) {
        chatContent.innerHTML = createEmptyMessage("날짜를 선택하세요.");
        return;
    }

    try {
        const res = await fetch(`/chat/history?roomId=${encodeURIComponent(currentRoom)}&date=${encodeURIComponent(date)}`);
        const data = await res.json();

        chatContent.innerHTML = "";

        if (!Array.isArray(data) || data.length === 0) {
            chatContent.innerHTML = createEmptyMessage("해당 날짜의 채팅 이력이 없습니다.");
            return;
        }

        data.forEach((msg) => {
            const senderName = msg.sender || "";
            const isMe = senderName === currentUser || senderName === currentUsername;

            console.log("[isMe 판단] sender:", senderName, "| currentUser:", currentUser, "| currentUsername:", currentUsername, "| isMe:", isMe);

            const div = document.createElement("div");
            div.className = `message ${isMe ? "me" : "other"}`;
            div.innerHTML = `
                <div class="meta">${escapeHtml(senderName)} ${formatTime(msg.createdAt)}</div>
                <div class="content">${renderHistoryContent(msg)}</div>
            `;
            chatContent.appendChild(div);
        });

        chatBox.scrollTop = chatBox.scrollHeight;
    } catch (e) {
        console.error("채팅 이력 조회 실패:", e);
        chatContent.innerHTML = createEmptyMessage("채팅 기록을 불러오는 중 오류가 발생했습니다.");
    }
}

function closeHistoryPage() {
    if (window.opener) {
        window.close();
        return;
    }
    if (history.length > 1) {
        history.back();
        return;
    }
    window.location.href = "/";
}

function bindEvents() {
    const closeButton = document.getElementById("closeButton");
    if (closeButton) {
        closeButton.addEventListener("click", closeHistoryPage);
    }
}

async function initializeChatHistoryPage() {
    bindEvents();
    await fetchHistoryDates();
    initDatePicker();
    await loadHistory();
}

document.addEventListener("DOMContentLoaded", initializeChatHistoryPage);