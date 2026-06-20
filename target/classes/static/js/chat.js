/**
 * 
 */

(function () {
    'use strict';

    const config = window.chatAppConfig || {};

    // chatAppConfig는 body 맨 아래에 선언되므로, 사용 시점에 동적으로 읽는 getter 사용
    function getMyNickname() {
        return (window.chatAppConfig && window.chatAppConfig.myNickname)
            ? window.chatAppConfig.myNickname
            : (config.myNickname || "익명");
    }
    function getMyUsername() {
        return (window.chatAppConfig && window.chatAppConfig.myUsername)
            ? window.chatAppConfig.myUsername
            : (config.myUsername || "");
    }
    function getMyUserId() {
        return (window.chatAppConfig && window.chatAppConfig.currentUserId)
            ? window.chatAppConfig.currentUserId
            : (config.currentUserId || 0);
    }

    var myNickname = config.myNickname || "익명";
    var myUsername = config.myUsername || "";
    var currentUserId = config.currentUserId || 0;

    var currentSubscription = null;
    var currentRoomId = null;
    var stompClient = null;
    var reconnectTimer = null;
    var messageQueue = [];
    var pendingFile = null;
    var lastRenderedDate = null;
    var notificationSubscription = null;
    var connecting = false;

    // DOM 로드 전 실행될 수 있으므로 함수로 지연 접근
    function getMessageArea() {
        return document.getElementById("messageArea");
    }

    function handleFileSelect(event) {
        const file = event.target.files[0];
        if (!file) return;

        if (!currentRoomId) {
            alert("채팅방을 선택하세요.");
            event.target.value = "";
            return;
        }

        pendingFile = file;

        document.getElementById('selectedFileInfo').innerText =
            `선택된 파일: ${file.name} (${(file.size / 1024).toFixed(1)} KB)`;

        document.getElementById('uploadModal').style.display = 'block';
        document.getElementById('uploadOverlay').style.display = 'block';

        document.getElementById('startUploadBtn').onclick = () => executeUpload();
        event.target.value = "";
    }

    function closeUploadModal() {
        document.getElementById('uploadModal').style.display = 'none';
        document.getElementById('uploadOverlay').style.display = 'none';
        document.getElementById('uploadStatusArea').style.display = 'none';
        document.getElementById('uploadActionBtns').style.display = 'flex';
        pendingFile = null;
    }

    async function executeUpload() {
        if (!pendingFile || !currentRoomId) return;

        const statusArea = document.getElementById('uploadStatusArea');
        const statusText = document.getElementById('popStatusText');
        const bar = document.getElementById('popProgressBar');
        const btnArea = document.getElementById('uploadActionBtns');

        statusArea.style.display = 'block';
        btnArea.style.display = 'none';

        let fileToUpload = pendingFile;
        if (pendingFile.type.startsWith("image")) {
            statusText.innerText = "이미지 압축 중...";
            fileToUpload = await compressImage(pendingFile);
        }

        const formData = new FormData();
        formData.append("roomId", currentRoomId);
        formData.append("file", fileToUpload);

        const xhr = new XMLHttpRequest();

        xhr.upload.onprogress = (e) => {
            if (e.lengthComputable) {
                const percent = Math.round((e.loaded / e.total) * 100);
                bar.style.width = percent + "%";
                statusText.innerText = `업로드 중... (${percent}%)`;
            }
        };

        xhr.onreadystatechange = function () {
            if (xhr.readyState === 4) {
                if (xhr.status === 200) {
                    statusText.innerText = "업로드 완료";
                    setTimeout(() => {
                        closeUploadModal();
                    }, 800);
                } else {
                    statusText.innerText = "업로드 실패";
                }
            }
        };

        xhr.open("POST", "/chat/upload");
        xhr.send(formData);
    }

    function forceShowMessage(message) {
        const existing = Array.from(document.querySelectorAll('.message-item'))
            .find(el => el.innerHTML.includes(message.filePath));

        if (!existing) {
            showGreeting(message);
        }
    }

    function connect() {
        if (connecting) return;
        if (stompClient && stompClient.connected) return;

        connecting = true;
        console.log("WebSocket 연결 시도");

        const socket = new SockJS('/ws', null, {
            transports: ['websocket', 'xhr-streaming', 'xhr-polling']
        });

        stompClient = Stomp.over(socket);
        stompClient.debug = null;
        stompClient.heartbeat.outgoing = 10000;
        stompClient.heartbeat.incoming = 10000;

        stompClient.connect({}, function () {
            connecting = false;
            console.log("WebSocket 연결 성공");

            if (reconnectTimer) {
                clearTimeout(reconnectTimer);
                reconnectTimer = null;
            }

            if (notificationSubscription) {
                notificationSubscription.unsubscribe();
                notificationSubscription = null;
            }

            if (currentRoomId) {
                subscribeRoom(currentRoomId);
            }

            notificationSubscription = stompClient.subscribe('/user/queue/notifications', function (msg) {
                const data = msg.body.split("|");
                const roomId = data[0];
                const text = data[1];
                showInviteToast(text, roomId);
            });

            flushQueue();
        }, function () {
            connecting = false;
            console.warn("WebSocket 연결 끊김");

            if (!reconnectTimer) {
                reconnectTimer = setTimeout(function () {
                    reconnectTimer = null;
                    connect();
                }, 3000);
            }
        });
    }

    function subscribeRoom(roomId) {
        if (!stompClient || !stompClient.connected) return;

        if (currentSubscription) {
            currentSubscription.unsubscribe();
            currentSubscription = null;
        }

        currentSubscription = stompClient.subscribe(
            '/topic/room/' + roomId,
            function (chat) {
                showGreeting(JSON.parse(chat.body));
            }
        );
    }

    function renderMessageContent(message) {
        if (message.type === "IMAGE" && message.filePath) {
            return `<img src="${message.filePath}" class="message-image" onclick="openImage('${message.filePath}')">`;
        }

        if (message.type === "FILE" && message.filePath) {
            const fileLabel = message.fileName || message.content || "파일";
            return `<a href="${message.filePath}" target="_blank" class="message-file-link">📎 ${fileLabel}</a>`;
        }

        return `${message.content || ""}`;
    }

    function formatTime(dateTime) {
        if (!dateTime) return "";

        const d = new Date(dateTime);
        const h = d.getHours().toString().padStart(2, "0");
        const m = d.getMinutes().toString().padStart(2, "0");

        return h + ":" + m;
    }

    function showGreeting(message) {
        if (!message) return;

        const tempMessages = document.querySelectorAll('.temp-upload-msg');
        if (tempMessages.length > 0) {
            tempMessages.forEach(el => el.remove());
        }

        const msgDate = new Date(message.createdAt).toLocaleDateString();
        if (lastRenderedDate !== msgDate) {
            renderDateLine(msgDate);
            lastRenderedDate = msgDate;
        }

        const sender = message.sender || "익명";
        const senderId = message.senderId || message.userId || null;

        console.log("[isMe 판단] sender:", sender, "| senderId:", senderId,
                    "| myNickname:", getMyNickname(), "| myUsername:", getMyUsername(),
                    "| currentUserId:", getMyUserId());

        const isMe = (sender === getMyNickname())
                  || (sender === getMyUsername())
                  || (senderId !== null && Number(senderId) === Number(getMyUserId()));

        const msgDiv = document.createElement('div');
        msgDiv.className = isMe ? 'message-item me' : 'message-item others';

        const time = formatTime(message.createdAt);

        if (isMe) {
            msgDiv.innerHTML = `
                <div class="msg-header">
                    <span class="sender-name">${sender}</span>
                    <span class="msg-time">${time}</span>
                </div>
                ${renderMessageContent(message)}
            `;
        } else {
            msgDiv.innerHTML = `
                <div class="msg-header">
                    <span class="sender-name">${sender}</span>
                    <span class="msg-time">${time}</span>
                </div>
                ${renderMessageContent(message)}
            `;
        }

        getMessageArea().appendChild(msgDiv);

        setTimeout(() => {
            getMessageArea().scrollTop = getMessageArea().scrollHeight;
        }, 100);
    }

    function selectRoomByData(element) {
        const roomId = element.getAttribute('data-id');
        const roomName = element.getAttribute('data-name');

        if (!stompClient || !stompClient.connected) {
            connect();
            alert("서버와 연결 중입니다.");
            return;
        }

        if (currentSubscription) {
            currentSubscription.unsubscribe();
            currentSubscription = null;
        }

        currentRoomId = roomId;
        lastRenderedDate = null;

        document.getElementById('room-title').innerText = roomName;

        document.querySelectorAll('.room-link')
            .forEach(el => el.classList.remove('active'));

        element.classList.add('active');

        getMessageArea().innerHTML = '';

        subscribeRoom(roomId);
        loadFullHistory(roomId);

        if (window.innerWidth <= 768) {
            closeSidebar();
        }
    }

    document.addEventListener("visibilitychange", function () {
        if (document.visibilityState === "visible") {
            console.log("앱 복귀 → websocket 확인");
            if (!stompClient || !stompClient.connected) {
                connect();
            }
        }
    });

    function flushQueue() {
        if (messageQueue.length === 0) return;
        if (!stompClient || !stompClient.connected || !currentRoomId) return;

        console.log("Queue 메시지 전송", messageQueue.length);

        messageQueue.forEach(msg => {
            stompClient.send(
                "/app/chat.sendMessage/" + currentRoomId,
                {},
                JSON.stringify(msg)
            );
        });

        messageQueue = [];
    }

    function sendMessage() {
        const input = document.getElementById('message');
        const content = input.value.trim();
        if (!content) return;

        if (!currentRoomId) {
            alert("채팅방을 선택하세요");
            return;
        }

        const message = { content: content };

        if (!stompClient || !stompClient.connected) {
            console.log("WebSocket 끊김 → queue 저장");
            messageQueue.push(message);
            connect();
            input.value = "";
            return;
        }

        stompClient.send(
            "/app/chat.sendMessage/" + currentRoomId,
            {},
            JSON.stringify(message)
        );

        input.value = "";
    }

    async function sendFile() {
        const fileInput = document.getElementById("fileInput");
        const file = fileInput.files[0];
        if (!file) return;

        if (!currentRoomId) {
            alert("파일을 보낼 채팅방을 선택하세요.");
            fileInput.value = "";
            return;
        }

        const formData = new FormData();
        formData.append("roomId", currentRoomId);
        formData.append("file", file);

        try {
            const res = await fetch("/chat/upload", {
                method: "POST",
                body: formData
            });

            if (!res.ok) throw new Error("파일 업로드 실패");
            fileInput.value = "";
        } catch (e) {
            console.error(e);
            alert("파일 업로드 오류");
        }
    }

    function sendInvitation() {
        const target = document.getElementById('targetUsername').value;

        if (!currentRoomId) {
            alert("초대할 방을 선택하세요.");
            return;
        }

        fetch(`/rooms/${currentRoomId}/invite/user?targetUsername=${target}`, {
            method: 'POST'
        })
            .then(res => res.text())
            .then(() => {
                alert("초대 신호 전송: " + target);
                document.getElementById('targetUsername').value = '';
            })
            .catch(err => {
                console.error("초대 오류:", err);
            });
    }

    function selectRoomById(roomId) {
        const element = document.querySelector('[data-id="' + roomId + '"]');
        if (!element) {
            location.href = "/?roomId=" + roomId;
            return;
        }
        selectRoomByData(element);
    }

    function showInviteToast(message, roomId) {
        const toast = document.createElement("div");
        toast.style.position = "fixed";
        toast.style.bottom = "20px";
        toast.style.right = "20px";
        toast.style.width = "260px";
        toast.style.background = "#2c3e50";
        toast.style.color = "white";
        toast.style.padding = "15px";
        toast.style.borderRadius = "10px";
        toast.style.zIndex = "9999";
        toast.innerHTML = `
            <div style="margin-bottom:10px;">🔔 ${message}</div>
            <div style="display:flex;gap:8px;justify-content:flex-end;">
                <button id="joinBtn">입장</button>
                <button id="closeBtn">닫기</button>
            </div>
        `;

        document.body.appendChild(toast);

        toast.querySelector("#joinBtn").onclick = function () {
            selectRoomById(roomId);
            toast.remove();
        };

        toast.querySelector("#closeBtn").onclick = function () {
            toast.remove();
        };
    }

    async function loadTodayHistory(roomId) {
        const today = new Date().toISOString().slice(0, 10);
        const res = await fetch(`/chat/history?roomId=${roomId}&date=${today}`);
        const data = await res.json();
        data.forEach(msg => showGreeting(msg));
    }

    async function loadFullHistory(roomId) {
        const res = await fetch(`/chat/history?roomId=${roomId}`);
        const data = await res.json();

        lastRenderedDate = null;
        data.forEach(msg => {
            showGreeting(msg);
        });
    }

    function renderDateLine(dateString) {
        const dateDiv = document.createElement('div');
        dateDiv.style = "text-align: center; margin: 20px 0; position: relative;";
        dateDiv.innerHTML = `
            <hr style="border: 0; border-top: 1px solid #ddd; position: absolute; width: 100%; top: 50%;">
            <span style="background: #f4f7f6; padding: 0 15px; position: relative; color: #888; font-size: 12px;">
                ${dateString}
            </span>
        `;
        getMessageArea().appendChild(dateDiv);
    }

    function openHistory(roomId) {
        window.open(
            "/chat-history.html?roomId=" + roomId
            + "&nickname=" + encodeURIComponent(getMyNickname())
            + "&username=" + encodeURIComponent(getMyUsername()),
            "_blank",
            "width=900,height=700"
        );
    }

    function toggleSidebar() {
        const sidebar = document.getElementById('sidebar');
        const overlay = document.getElementById('mobile-overlay');
        sidebar.classList.toggle('open');
        overlay.classList.toggle('show');
    }

    function closeSidebar() {
        document.getElementById('sidebar').classList.remove('open');
        document.getElementById('mobile-overlay').classList.remove('show');
    }

    function showModal() {
        document.getElementById('roomModal').style.display = 'block';
        document.getElementById('modalOverlay').style.display = 'block';
    }

    function hideModal() {
        document.getElementById('roomModal').style.display = 'none';
        document.getElementById('modalOverlay').style.display = 'none';
    }

    function dedupeRoomList() {
        const roomList = document.getElementById("room-list");
        if (!roomList) return;

        const items = Array.from(roomList.querySelectorAll(".room-link"));
        const seen = new Set();

        items.forEach(item => {
            const roomId = item.getAttribute("data-id");
            if (seen.has(roomId)) {
                item.remove();
            } else {
                seen.add(roomId);
            }
        });
    }

    function bindDragEvents() {
        const messageArea = getMessageArea();
        if (!messageArea) return;

        messageArea.addEventListener("dragenter", (e) => {
            e.preventDefault();
            messageArea.style.background = "#eef";
        });

        messageArea.addEventListener("dragover", (e) => {
            e.preventDefault();
        });

        messageArea.addEventListener("dragleave", () => {
            messageArea.style.background = "";
        });

        messageArea.addEventListener("drop", (e) => {
            e.preventDefault();
            messageArea.style.background = "";
            const files = e.dataTransfer.files;
            if (files.length > 0) {
                uploadFile(files[0]);
            }
        });
    }

    function openImage(src) {
        const modal = document.createElement("div");
        modal.style.position = "fixed";
        modal.style.top = "0";
        modal.style.left = "0";
        modal.style.width = "100%";
        modal.style.height = "100%";
        modal.style.background = "rgba(0,0,0,0.9)";
        modal.style.display = "flex";
        modal.style.flexDirection = "column";
        modal.style.justifyContent = "center";
        modal.style.alignItems = "center";
        modal.style.zIndex = "9999";
        modal.innerHTML = `
            <img src="${src}" style="max-width:90%;max-height:80%;border-radius:10px;">
            <div style="margin-top:15px;">
                <a href="${src}" download
                   style="background:#1abc9c;padding:10px 18px;color:white;border-radius:6px;text-decoration:none;font-size:14px;">
                   ⬇ 다운로드
                </a>
            </div>
        `;

        modal.onclick = (e) => {
            if (e.target === modal) {
                modal.remove();
            }
        };

        document.body.appendChild(modal);
    }

    async function compressImage(file) {
        const img = new Image();
        img.src = URL.createObjectURL(file);
        await new Promise(resolve => img.onload = resolve);

        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d");
        const maxWidth = 1600;

        let width = img.width;
        let height = img.height;

        if (width > maxWidth) {
            height = height * (maxWidth / width);
            width = maxWidth;
        }

        canvas.width = width;
        canvas.height = height;
        ctx.drawImage(img, 0, 0, width, height);

        return new Promise(resolve => {
            canvas.toBlob(blob => {
                resolve(new File([blob], file.name, { type: "image/jpeg" }));
            }, "image/jpeg", 0.8);
        });
    }

    async function uploadFile(file) {
        if (!currentRoomId) {
            alert("채팅방을 선택하세요");
            return;
        }

        const msgDiv = document.createElement("div");
        msgDiv.className = "message-item me temp-upload-msg";
        msgDiv.innerHTML = `
            <span class="sender-name">${getMyNickname()}</span>
            <div class="status-text">📤 업로드 중...</div>
            <div class="upload-progress"><div class="upload-bar" style="width: 10%"></div></div>
        `;

        getMessageArea().appendChild(msgDiv);
        getMessageArea().scrollTop = getMessageArea().scrollHeight;

        const bar = msgDiv.querySelector(".upload-bar");
        const statusText = msgDiv.querySelector(".status-text");

        let uploadFileObj = file;
        if (file.type.startsWith("image")) {
            uploadFileObj = await compressImage(file);
        }

        const formData = new FormData();
        formData.append("roomId", currentRoomId);
        formData.append("file", uploadFileObj);

        const xhr = new XMLHttpRequest();

        xhr.upload.onprogress = (e) => {
            if (e.lengthComputable) {
                const percent = Math.round((e.loaded / e.total) * 100);
                bar.style.width = percent + "%";
                if (percent >= 100) statusText.innerText = "⏳ 서버 처리 중...";
            }
        };

        xhr.onreadystatechange = function () {
            if (xhr.readyState === 4) {
                if (xhr.status === 200) {
                    statusText.innerText = "✅ 동기화 중...";
                    const prog = msgDiv.querySelector(".upload-progress");
                    if (prog) prog.remove();

                    setTimeout(() => {
                        if (document.body.contains(msgDiv)) msgDiv.remove();
                    }, 5000);
                } else {
                    statusText.innerText = "❌ 전송 실패";
                    statusText.style.color = "red";
                    setTimeout(() => msgDiv.remove(), 3000);
                }
            }
        };

        xhr.open("POST", "/chat/upload");
        xhr.send(formData);
    }

    document.addEventListener("paste", function (event) {
        const items = event.clipboardData.items;
        for (let i = 0; i < items.length; i++) {
            const item = items[i];
            if (item.type.indexOf("image") !== -1) {
                const file = item.getAsFile();
                if (file) {
                    uploadFile(file);
                }
            }
        }
    });

	function openCamera() {
	    const cameraInput = document.getElementById("cameraInput");
	    if (cameraInput) {
	        cameraInput.click();
	    }
	}

	function openGallery() {
	    const fileInput = document.getElementById("fileInput");
	    if (fileInput) {
	        fileInput.removeAttribute("capture");
	        fileInput.click();
	    }
	}

    async function pasteImage() {
        if (!navigator.clipboard || !navigator.clipboard.read) {
            alert("이 브라우저는 붙여넣기를 지원하지 않습니다.");
            return;
        }

        try {
            const items = await navigator.clipboard.read();
            for (const item of items) {
                for (const type of item.types) {
                    if (type.startsWith("image/")) {
                        const blob = await item.getType(type);
                        const file = new File([blob], "pasted-image.png", { type: type });
                        uploadFile(file);
                        return;
                    }
                }
            }
            alert("클립보드에 이미지가 없습니다.");
        } catch (e) {
            console.error(e);
            alert("붙여넣기 권한 필요");
        }
    }

    function confirmLogout() {
        if (confirm("로그아웃 하시겠습니까?")) {
            location.href = "/logout";
        }
    }

    function manualReconnect(event) {
        const btn = event ? event.currentTarget : null;
        if (btn) btn.classList.add('spinning');

        console.log("수동 재연결 및 동기화 시작...");

        if (currentSubscription) {
            currentSubscription.unsubscribe();
            currentSubscription = null;
        }

        if (notificationSubscription) {
            notificationSubscription.unsubscribe();
            notificationSubscription = null;
        }

        if (stompClient) {
            try {
                stompClient.disconnect();
            } catch (e) {
                console.log(e);
            }
        }

        stompClient = null;
        connecting = false;

        connect();

        if (currentRoomId) {
            getMessageArea().innerHTML = '';
            loadFullHistory(currentRoomId);

            setTimeout(() => {
                if (stompClient && stompClient.connected) {
                    subscribeRoom(currentRoomId);
                }
            }, 500);
        }

        setTimeout(() => {
            if (btn) btn.classList.remove('spinning');
        }, 1000);
    }

    function bindStaticEvents() {
        const messageInput = document.getElementById('message');
        if (messageInput) {
            messageInput.addEventListener('keypress', function (e) {
                if (e.key === 'Enter') {
                    sendMessage();
                }
            });
        }

        window.addEventListener('load', function () {
            window.history.pushState(null, null, window.location.href);
        });

        window.addEventListener('popstate', function () {
            if (confirm("채팅창을 나가시겠습니까? 확인을 누르면 로그인 화면으로 이동합니다.")) {
                location.href = "/logout";
            } else {
                window.history.pushState(null, null, window.location.href);
            }
        });

        const fileInput = document.getElementById("fileInput");
        if (fileInput) {
            fileInput.addEventListener("change", handleFileSelect);
        }
    }
	
	function initEmojiPicker() {
	    // 라이브러리 로드 여부 확인 (3.x CDN 빌드: window.EmojiButton)
	    const EmojiButtonClass = (typeof EmojiButton !== 'undefined') ? EmojiButton : null;

	    if (!EmojiButtonClass) {
	        console.error("EmojiButton 라이브러리가 로드되지 않았습니다. script 태그의 경로를 확인하세요.");
	        return;
	    }

	    const trigger = document.querySelector('#emoji-trigger');
	    const input = document.querySelector('#message');

	    if (!trigger || !input) {
	        console.warn("이모지 트리거 버튼(#emoji-trigger) 또는 입력창(#message)을 찾을 수 없습니다.");
	        return;
	    }

	    // 버전 3.x 생성자 방식
	    const picker = new EmojiButtonClass({
	        position: 'top-start',
	        autoHide: true,
	        showSearch: false,
	        theme: 'light'
	    });

	    trigger.addEventListener('click', () => {
	        picker.togglePicker(trigger);
	    });

	    // 3.x: 콜백 인자가 emoji 문자열 직접 전달됨
	    picker.on('emoji', emoji => {
	        input.value += emoji;
	        input.focus();
	    });

	    console.log("EmojiButton 초기화 성공");
	}
	//---------------------
	
    window.addEventListener("DOMContentLoaded", function () {
        // chatAppConfig가 body 하단에 선언되므로 DOMContentLoaded 시점에 변수 갱신
        myNickname = getMyNickname();
        myUsername = getMyUsername();
        currentUserId = getMyUserId();
        console.log("페이지 로드 → WebSocket 연결 시작", "nickname:", myNickname, "username:", myUsername);
        bindStaticEvents();
        bindDragEvents();
        connect();
        dedupeRoomList();

        const params = new URLSearchParams(window.location.search);
        const roomId = params.get("roomId");

        if (roomId) {
            const waitRoomJoin = setInterval(function () {
                if (stompClient && stompClient.connected) {
                    clearInterval(waitRoomJoin);
                    console.log("WebSocket 연결 확인 → 방 진입");
                    selectRoomById(roomId);
                }
            }, 200);
        }
		initEmojiPicker();
    });

    window.handleFileSelect = handleFileSelect;
    window.closeUploadModal = closeUploadModal;
    window.executeUpload = executeUpload;
    window.sendMessage = sendMessage;
    window.sendFile = sendFile;
    window.sendInvitation = sendInvitation;
    window.selectRoomByData = selectRoomByData;
    window.selectRoomById = selectRoomById;
    window.openHistory = openHistory;
    window.toggleSidebar = toggleSidebar;
    window.closeSidebar = closeSidebar;
    window.showModal = showModal;
    window.hideModal = hideModal;
	window.openCamera = openCamera;
    window.openImage = openImage;
    window.openGallery = openGallery;
    window.pasteImage = pasteImage;
    window.confirmLogout = confirmLogout;
    window.manualReconnect = manualReconnect;
})();