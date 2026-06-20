const GEMINI_API_KEY = "AQ.Ab8RN6LWrYiGeMZ8zI4ui02vVU7xrsoi34Pnr4PQckYbl4gZUQ";


// 디버깅 및 의도치 않은 새로고침 방지용
window.addEventListener('beforeunload', (e) => {
  e.preventDefault();
  e.returnValue = '정말로 새로고침 하시겠습니까?';
});

// DOM Elements
const imageInput = document.getElementById('imageInput');
const uploadBtn = document.getElementById('uploadBtn');
const startCameraBtn = document.getElementById('startCameraBtn');
const cameraSection = document.getElementById('cameraSection');
const cameraFeed = document.getElementById('cameraFeed');
const captureBtn = document.getElementById('captureBtn');
const closeCameraBtn = document.getElementById('closeCameraBtn');
const uploadSection = document.getElementById('uploadSection');
const previewContainer = document.getElementById('previewContainer');
const imagePreview = document.getElementById('imagePreview');
const loadingOverlay = document.getElementById('loadingOverlay');
const loadingText = document.getElementById('loadingText');
const resultContainer = document.getElementById('resultContainer');
const resultCards = document.getElementById('resultCards');
const resetBtn = document.getElementById('resetBtn');
const viewDbBtn = document.getElementById('viewDbBtn');
const viewDbSection = document.getElementById('viewDbSection');
const dbCards = document.getElementById('dbCards');
const closeDbBtn = document.getElementById('closeDbBtn');
const searchInput = document.getElementById('searchInput');
const dbTotalCount = document.getElementById('dbTotalCount');
const migrateDbBtn = document.getElementById('migrateDbBtn');
const goHomeBtn = document.getElementById('goHomeBtn');
const sortByDateBtn = document.getElementById('sortByDateBtn');
const sortByNameBtn = document.getElementById('sortByNameBtn');
const sortByCompanyBtn = document.getElementById('sortByCompanyBtn');
const viewCardBtn = document.getElementById('viewCardBtn');
const viewListBtn = document.getElementById('viewListBtn');

let currentSortBy = 'date';
let currentViewMode = 'card';
let currentStream = null;

function updateViewButtons() {
    if(!viewCardBtn || !viewListBtn) return;
    viewCardBtn.classList.remove('active');
    viewListBtn.classList.remove('active');
    if(currentViewMode === 'card') viewCardBtn.classList.add('active');
    else viewListBtn.classList.add('active');
}

if(viewCardBtn) viewCardBtn.addEventListener('click', () => { currentViewMode = 'card'; updateViewButtons(); renderDatabase(searchInput ? searchInput.value : ''); });
if(viewListBtn) viewListBtn.addEventListener('click', () => { currentViewMode = 'list'; updateViewButtons(); renderDatabase(searchInput ? searchInput.value : ''); });

function updateSortButtons() {
    if(!sortByNameBtn) return;
    [sortByNameBtn, sortByCompanyBtn, sortByDateBtn].forEach(btn => {
        btn.style.backgroundColor = 'var(--secondary-color)';
        btn.style.color = 'var(--text-primary)';
    });
    
    let activeBtn;
    if(currentSortBy === 'name') activeBtn = sortByNameBtn;
    else if(currentSortBy === 'company') activeBtn = sortByCompanyBtn;
    else activeBtn = sortByDateBtn;
    
    if(activeBtn) {
        activeBtn.style.backgroundColor = 'var(--primary-color)';
        activeBtn.style.color = 'white';
    }
}

if(sortByNameBtn) sortByNameBtn.addEventListener('click', () => { currentSortBy = 'name'; renderDatabase(searchInput ? searchInput.value : ''); });
if(sortByCompanyBtn) sortByCompanyBtn.addEventListener('click', () => { currentSortBy = 'company'; renderDatabase(searchInput ? searchInput.value : ''); });
if(sortByDateBtn) sortByDateBtn.addEventListener('click', () => { currentSortBy = 'date'; renderDatabase(searchInput ? searchInput.value : ''); });

// Event Listeners
startCameraBtn.addEventListener('click', async () => {
  // 브라우저가 보안 정책(HTTPS 아님)으로 인해 getUserMedia를 아예 차단한 경우
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    alert('현재 연결(HTTP)에서는 보안 정책상 화면 내 카메라를 띄울 수 없습니다. 스마트폰의 기본 카메라 앱으로 대체 실행합니다.');
    imageInput.setAttribute('capture', 'environment');
    imageInput.click();
    return;
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } }
    });
    currentStream = stream;
    cameraFeed.srcObject = stream;
    uploadSection.classList.add('hidden');
    cameraSection.classList.remove('hidden');
  } catch (err) {
    console.error("Camera error:", err);
    alert('카메라 권한이 없거나 기기에서 지원하지 않아 기본 카메라 앱으로 대체합니다.');
    imageInput.setAttribute('capture', 'environment');
    imageInput.click();
  }
});

function stopCamera() {
  if (currentStream) {
    currentStream.getTracks().forEach(track => track.stop());
    currentStream = null;
  }
  cameraFeed.srcObject = null;
  cameraSection.classList.add('hidden');
  uploadSection.classList.remove('hidden');
}

closeCameraBtn.addEventListener('click', stopCamera);

captureBtn.addEventListener('click', () => {
  if (!currentStream) return;
  const canvas = document.createElement('canvas');
  canvas.width = cameraFeed.videoWidth;
  canvas.height = cameraFeed.videoHeight;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(cameraFeed, 0, 0, canvas.width, canvas.height);
  
  canvas.toBlob((blob) => {
    const file = new File([blob], 'capture.jpg', { type: 'image/jpeg', lastModified: Date.now() });
    stopCamera();
    
    // 즉시 로딩 UI 표시
    uploadSection.classList.add('hidden');
    previewContainer.classList.remove('hidden');
    loadingOverlay.classList.remove('hidden');
    resultContainer.classList.add('hidden');
    loadingText.textContent = '이미지 처리 중...';

    const url = URL.createObjectURL(file);
    imagePreview.onload = () => { URL.revokeObjectURL(url); };
    imagePreview.src = url;
    
    setTimeout(() => { processImage(file); }, 100);
  }, 'image/jpeg', 0.95);
});

uploadBtn.addEventListener('click', () => {
  imageInput.removeAttribute('capture');
  imageInput.click();
});

resetBtn.addEventListener('click', () => {
  resetUI();
});

viewDbBtn.addEventListener('click', () => {
  uploadSection.classList.add('hidden');
  viewDbSection.classList.remove('hidden');
  if (searchInput) searchInput.value = '';
  
  // 로컬 스토리지에 데이터가 남아있다면 마이그레이션 버튼 표시
  const localData = JSON.parse(localStorage.getItem('ocrDatabase')) || [];
  if (localData.length > 0) {
    migrateDbBtn.style.display = 'block';
  } else {
    migrateDbBtn.style.display = 'none';
  }

  renderDatabase();
});

if (migrateDbBtn) {
  migrateDbBtn.addEventListener('click', async () => {
    const localData = JSON.parse(localStorage.getItem('ocrDatabase')) || [];
    if (localData.length === 0) return;

    if (!confirm(`로컬에 저장된 ${localData.length}개의 데이터를 서버로 이동하시겠습니까?`)) return;

    try {
      migrateDbBtn.disabled = true;
      migrateDbBtn.textContent = '마이그레이션 진행 중...';

      const response = await fetch(`/api/cards`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(localData)
      });

      if (!response.ok) throw new Error('서버 전송 오류');

      alert('데이터 마이그레이션이 성공적으로 완료되었습니다! 이제 서버에서 관리됩니다.');
      // 전송 성공 시 로컬 스토리지 비우기
      localStorage.removeItem('ocrDatabase');
      migrateDbBtn.style.display = 'none';
      renderDatabase(); // 목록 갱신
    } catch (err) {
      console.error(err);
      alert('마이그레이션 중 오류가 발생했습니다.');
    } finally {
      migrateDbBtn.disabled = false;
      migrateDbBtn.textContent = '로컬 데이터를 서버로 마이그레이션';
    }
});
}

if (searchInput) {
  searchInput.addEventListener('input', (e) => {
    renderDatabase(e.target.value);
  });
}

closeDbBtn.addEventListener('click', goHome);
if (goHomeBtn) goHomeBtn.addEventListener('click', () => window.location.href='/');

imageInput.addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (file) {
    // 즉시 로딩 UI 표시 (메인 스레드 블로킹 방지)
    uploadSection.classList.add('hidden');
    previewContainer.classList.remove('hidden');
    loadingOverlay.classList.remove('hidden');
    resultContainer.classList.add('hidden');
    loadingText.textContent = '이미지 처리 중...';

    // FileReader 대신 URL.createObjectURL을 사용하여 즉시 프리뷰 표시
    const url = URL.createObjectURL(file);
    imagePreview.onload = () => {
      URL.revokeObjectURL(url);
    };
    imagePreview.src = url;
    
    // UI 렌더링이 될 수 있도록 잠시 지연 후 OCR 처리 시작
    setTimeout(() => {
      processImage(file);
    }, 100);
  }
  
  // 같은 파일 재선택 시에도 change 이벤트가 발생하도록 값 초기화
  e.target.value = '';
});

function resetUI() {
  imageInput.value = '';
  imagePreview.src = '';
  uploadSection.classList.remove('hidden');
  previewContainer.classList.add('hidden');
  resultContainer.classList.add('hidden');
  resultCards.innerHTML = '';
}

function goHome() {
  stopCamera();
  resetUI();
  viewDbSection.classList.add('hidden');
  uploadSection.classList.remove('hidden');
}

async function processImage(imageFile) {
  // Update UI
  uploadSection.classList.add('hidden');
  previewContainer.classList.remove('hidden');
  loadingOverlay.classList.remove('hidden');
  resultContainer.classList.add('hidden');
  
  try {
    loadingText.textContent = '이미지 최적화 중...';
    
    // 리사이징 및 고대비 흑백 전처리 필터를 적용 (AI 성능 극대화)
    const optimizedCanvas = await resizeImage(imageFile, 1200);
    // 캔버스를 Base64 인코딩 문자열로 변환 (Gemini API 전송용)
    const base64Image = optimizedCanvas.toDataURL('image/jpeg', 0.8).split(',')[1];

    loadingText.textContent = '클라우드 AI로 데이터 전송 및 추출 중...';
    
    const prompt = `다음 신분증 또는 명함 이미지에서 정확한 정보를 추출하여 JSON 형식으로 반환해줘.
한 장의 이미지에 여러 개의 명함/신분증(최대 10개)이 있을 수 있으니 반드시 배열 형태로 반환해야 해.
형식: { "cards": [ { "name": "...", "company": "..." }, ... ] }

필수 키 (각 객체 내):
- name (이름)
- company (회사명)
- department (부서명)
- position (직위)
- mobile (전화번호 핸드폰 번호)
- workPhones (직장전화번호가 존재시 전부(팩스 포함) 별도저장 - 문자열 배열 형식으로 반환)
- address (주소)
- email (이메일)
- idNumber (주민등록번호 - 신분증용)
- issueDate (발행일자 - 신분증용)
- licenseNumber (운전면허증 번호 - 신분증용)

찾을 수 없는 정보는 빈 문자열("") 또는 빈 배열([])로 둬. 마크다운 기호 없이 오직 순수한 JSON 객체 문자열만 반환해.`;

    const requestBody = {
      contents: [
        {
          parts: [
            { text: prompt },
            {
              inline_data: {
                mime_type: "image/jpeg",
                data: base64Image
              }
            }
          ]
        }
      ],
      generationConfig: {
        responseMimeType: "application/json"
      }
    };

    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${GEMINI_API_KEY}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(requestBody)
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(`API Error: ${errorData.error?.message || response.statusText}`);
    }

    const data = await response.json();
    const resultText = data.candidates[0].content.parts[0].text;
    console.log("Raw Gemini Response:", resultText);
    
    let parsedData = {};
    try {
      const cleanedText = resultText.replace(/```json\n?|\n?```/g, '').trim();
      parsedData = JSON.parse(cleanedText);
    } catch (e) {
      console.error("JSON Parse Error:", e);
      throw new Error("AI 응답 포맷 오류");
    }
    
    renderResults(parsedData);
    
  } catch (error) {
    console.error('OCR Error:', error);
    alert('AI 데이터 추출 중 오류가 발생했습니다: ' + error.message);
  } finally {
    loadingOverlay.classList.add('hidden');
  }
}

function resizeImage(file, maxWidth = 1200) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      
      let width = img.width;
      let height = img.height;
      
      if (width > maxWidth || height > maxWidth) {
        if (width > height) {
          height = Math.round(height * (maxWidth / width));
          width = maxWidth;
        } else {
          width = Math.round(width * (maxWidth / height));
          height = maxWidth;
        }
      }
      
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      
      const ctx = canvas.getContext('2d');
      // OCR 인식률을 극대화하기 위해 흑백(Grayscale) 변환 및 대비(Contrast) 증가 필터 적용
      ctx.filter = 'grayscale(100%) contrast(200%)';
      ctx.drawImage(img, 0, 0, width, height);
      
      // Blob 변환 과정을 생략하고 canvas 자체를 Tesseract로 넘겨서 
      // 메모리 복사와 인코딩/디코딩 오버헤드를 대폭 줄입니다.
      resolve(canvas);
    };
    img.onerror = reject;
    img.src = url;
  });
}

function renderResults(data) {
  resultCards.innerHTML = '';
  
  // 지원되는 데이터 형식이 배열인지 객체인지 확인
  let cardsToRender = [];
  if (data.cards && Array.isArray(data.cards)) {
    cardsToRender = data.cards;
  } else if (Array.isArray(data)) {
    cardsToRender = data;
  } else if (data && typeof data === 'object') {
    cardsToRender = [data]; // 단일 객체인 경우 배열로 래핑
  }

  if (cardsToRender.length === 0) {
    resultCards.innerHTML = '<div class="result-item"><span class="result-label">알림</span><span class="result-value">인식된 핵심 정보가 없습니다. 다시 촬영해주세요.</span></div>';
    resultContainer.classList.remove('hidden');
    return;
  }

  // 여러 카드를 렌더링
  cardsToRender.forEach((cardData, idx) => {
    if (cardData.name && typeof cardData.name === 'string') {
      cardData.name = cardData.name.replace(/\s+/g, '');
    }

    const cardBlock = document.createElement('div');
    cardBlock.className = 'result-card-block';
    cardBlock.style.marginBottom = '2rem';
    cardBlock.style.paddingBottom = '1rem';
    if (idx !== cardsToRender.length - 1) {
      cardBlock.style.borderBottom = '2px dashed var(--secondary-hover)';
    }

    const title = document.createElement('h3');
    title.textContent = `추출 결과 #${idx + 1}`;
    title.style.fontSize = '1.1rem';
    title.style.color = 'var(--primary-color)';
    title.style.marginBottom = '1rem';
    cardBlock.appendChild(title);

    const addCardField = (label, key, cardDataRef) => {
      let value = cardDataRef[key];
      // 빈 값이더라도 사용자가 새로 입력할 수 있도록 빈 문자열로 처리
      if (!value) value = '';
      if (Array.isArray(value) && value.length === 0) value = '';
      
      const field = document.createElement('div');
      field.className = 'result-item';
      const displayValue = Array.isArray(value) ? value.join(', ') : value;
      field.innerHTML = `
        <span class="result-label">${label}</span>
        <input type="text" class="result-input" data-key="${key}" value="${displayValue}" placeholder="${label} 입력" />
      `;
      
      const inputEl = field.querySelector('input');
      inputEl.addEventListener('input', (e) => {
        let val = e.target.value;
        if (key === 'workPhones') {
          // 콤마로 구분된 경우 배열로 변환
          cardDataRef[key] = val ? val.split(',').map(s => s.trim()) : [];
        } else if (key === 'name') {
          val = val.replace(/\s+/g, '');
          e.target.value = val;
          cardDataRef[key] = val;
        } else {
          cardDataRef[key] = val;
        }
      });
      
      cardBlock.appendChild(field);
    };

    addCardField('이름', 'name', cardData);
    addCardField('회사명', 'company', cardData);
    addCardField('부서명', 'department', cardData);
    addCardField('직위', 'position', cardData);
    addCardField('핸드폰번호', 'mobile', cardData);
    addCardField('직장전화번호(팩스포함)', 'workPhones', cardData);
    addCardField('주소', 'address', cardData);
    addCardField('이메일', 'email', cardData);
    addCardField('주민등록번호', 'idNumber', cardData);
    addCardField('운전면허번호', 'licenseNumber', cardData);
    addCardField('발행일자', 'issueDate', cardData);
    addCardField('메모', 'notes', cardData);

    resultCards.appendChild(cardBlock);
  });

  // 저장 버튼 추가
  const saveBtnContainer = document.createElement('div');
  saveBtnContainer.style.marginTop = '1.5rem';
  saveBtnContainer.innerHTML = `<button id="saveDbBtn" class="primary-btn"><span class="icon">💾</span> <span>${cardsToRender.length}개의 데이터베이스에 저장</span></button>`;
  resultCards.appendChild(saveBtnContainer);

  document.getElementById('saveDbBtn').addEventListener('click', () => {
    saveToDatabase(cardsToRender);
  });

  resultContainer.classList.remove('hidden');
}

async function saveToDatabase(cardsArray) {
  try {
    const saveBtn = document.getElementById('saveDbBtn');
    if (saveBtn) {
      saveBtn.disabled = true;
      saveBtn.innerHTML = `<span class="icon">⏳</span> <span>저장 중...</span>`;
    }

    const response = await fetch(`/api/cards`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(cardsArray)
    });

    if (!response.ok) {
      throw new Error('서버 응답 오류');
    }

    alert(`${cardsArray.length}개의 데이터가 성공적으로 서버(PostgreSQL)에 저장되었습니다!`);
    
    if (saveBtn) {
      saveBtn.style.opacity = '0.5';
      saveBtn.style.cursor = 'not-allowed';
      saveBtn.innerHTML = `<span class="icon">✅</span> <span>저장 완료됨</span>`;
    }
  } catch (err) {
    console.error('DB Save Error:', err);
    alert('서버 저장에 실패했습니다. (DB 연결 및 서버 실행 상태를 확인해주세요)');
    const saveBtn = document.getElementById('saveDbBtn');
    if (saveBtn) {
      saveBtn.disabled = false;
      saveBtn.innerHTML = `<span class="icon">💾</span> <span>다시 시도</span>`;
    }
  }
}

async function renderDatabase(searchTerm = '') {
  dbCards.innerHTML = '<p style="text-align:center; color:#6b7280; margin:2rem 0;">데이터를 불러오는 중...</p>';
  
  let existingData = [];
  try {
    const response = await fetch(`/api/cards`);
    if (!response.ok) throw new Error('데이터 불러오기 실패');
    existingData = await response.json();
  } catch (error) {
    console.error(error);
    dbCards.innerHTML = '<p style="text-align:center; color:red; margin:2rem 0;">서버에서 데이터를 불러오는데 실패했습니다.</p>';
    return;
  }
  
  dbCards.innerHTML = '';

  if (dbTotalCount) {
    dbTotalCount.textContent = `(총 ${existingData.length}건)`;
  }

  if (existingData.length === 0) {
    dbCards.innerHTML = '<p style="text-align:center; color:#6b7280; margin:2rem 0;">저장된 데이터가 없습니다.</p>';
    return;
  }

  // 검색어 필터링
  const term = searchTerm.toLowerCase().trim();
  let filteredData = existingData;
  if (term !== '') {
    filteredData = existingData.filter(data => {
      const searchableStr = `
        ${data.name || ''} 
        ${data.company || ''} 
        ${data.department || ''} 
        ${data.position || ''}
        ${data.notes || ''}
      `.toLowerCase();
      return searchableStr.includes(term);
    });
  }

  // 데이터 정렬 처리
  if (currentSortBy === 'name') {
    filteredData.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  } else if (currentSortBy === 'company') {
    filteredData.sort((a, b) => (a.company || '').localeCompare(b.company || ''));
  } else {
    // date (최신순)
    filteredData.sort((a, b) => new Date(b.savedAt) - new Date(a.savedAt));
  }

  updateSortButtons();

  if (filteredData.length === 0) {
    dbCards.innerHTML = '<p style="text-align:center; color:#6b7280; margin:2rem 0;">검색 결과가 없습니다.</p>';
    return;
  }

  if (currentViewMode === 'list') {
    dbCards.innerHTML = `
      <div class="table-responsive" style="border:1px solid var(--secondary-hover); border-radius:4px;">
        <table class="db-list-table">
          <thead>
            <tr>
              <th>이름</th>
              <th>직위</th>
              <th>회사/부서</th>
              <th>핸드폰</th>
            </tr>
          </thead>
          <tbody id="dbCardsTbody"></tbody>
        </table>
      </div>
    `;
    const tbody = document.getElementById('dbCardsTbody');
    
    filteredData.forEach((data) => {
      const realId = data.id;
      const p = data.mobile || data.phone || '';
      const email = data.email || '';
      const telLink = p ? `tel:${p.replace(/[^0-9+]/g, '')}` : '#';
      const mailLink = email ? `mailto:${email}` : '#';

      const dataTr = document.createElement('tr');
      dataTr.className = 'data-row';
      dataTr.innerHTML = `
        <td>${data.name || ''}</td>
        <td>${data.position || ''}</td>
        <td>${data.company || data.department || ''}</td>
        <td>${p}</td>
      `;

      const actionTr = document.createElement('tr');
      actionTr.className = 'action-row';
      actionTr.innerHTML = `
        <td colspan="4">
          <div class="list-tray-actions">
            ${p ? `<a href="${telLink}" class="tray-btn" style="text-decoration:none; color:inherit;">📞 전화</a>` : ''}
            ${email ? `<a href="${mailLink}" class="tray-btn" style="text-decoration:none; color:inherit;">📧 메일</a>` : ''}
            <button class="tray-btn save-contact-btn" data-id="${realId}">💾 연락처저장</button>
            <button class="tray-btn edit-db-btn" data-id="${realId}">✏️ 수정</button>
            <button class="tray-btn delete-db-btn" data-id="${realId}" style="color:red; border-color:#fecaca; background:#fee2e2;">🗑️ 삭제</button>
          </div>
        </td>
      `;

      dataTr.addEventListener('click', () => {
        const isOpen = actionTr.classList.contains('open');
        document.querySelectorAll('.action-row').forEach(tr => tr.classList.remove('open'));
        document.querySelectorAll('.data-row').forEach(tr => tr.classList.remove('active'));
        if (!isOpen) {
          actionTr.classList.add('open');
          dataTr.classList.add('active');
        }
      });

      tbody.appendChild(dataTr);
      tbody.appendChild(actionTr);
    });
  } else {
    filteredData.forEach((data) => {
      const realId = data.id;
      const card = document.createElement('div');
      card.className = 'db-item-card';

      const renderField = (label, value) => {
        if (!value || value === '' || (Array.isArray(value) && value.length === 0)) return '';
        const displayValue = Array.isArray(value) ? value.join(', ') : value;
        return `<div style="margin-bottom:0.25rem;"><span style="font-weight:600; color:#374151; font-size:0.875rem;">${label}:</span> <span style="color:#111827; font-size:0.875rem;">${displayValue}</span></div>`;
      };

      let contactHtml = '';
      if (data.mobile || data.phone) {
        const p = data.mobile || data.phone;
        contactHtml += `<div class="biz-contact-item"><span class="icon">📱</span> <a href="tel:${p.replace(/[^0-9+]/g, '')}">${p}</a></div>`;
      }
      if (data.workPhones && (!Array.isArray(data.workPhones) || data.workPhones.length > 0)) {
        const wp = Array.isArray(data.workPhones) ? data.workPhones[0] : data.workPhones;
        const wpDisplay = Array.isArray(data.workPhones) ? data.workPhones.join(', ') : data.workPhones;
        contactHtml += `<div class="biz-contact-item"><span class="icon">☎️</span> <a href="tel:${wp.replace(/[^0-9+]/g, '')}">${wpDisplay}</a></div>`;
      }
      if (data.email) contactHtml += `<div class="biz-contact-item"><span class="icon">📧</span> <a href="mailto:${data.email}">${data.email}</a></div>`;
      if (data.address) contactHtml += `<div class="biz-contact-item"><span class="icon">📍</span> <span>${data.address}</span></div>`;

      let footerHtml = '';
      if (data.idNumber || data.licenseNumber || data.issueDate) {
        footerHtml = `
          <div class="biz-card-footer">
            ${renderField('주민등록번호', data.idNumber)}
            ${renderField('운전면허번호', data.licenseNumber)}
            ${renderField('발행일자', data.issueDate)}
          </div>
        `;
      }

      let headerHtml = '';
      if (data.company || data.department) {
        headerHtml = `
          <div class="biz-card-header">
            ${data.company ? `<div class="biz-card-company">${data.company}</div>` : ''}
            ${data.department ? `<div class="biz-card-dept">${data.department}</div>` : ''}
          </div>
        `;
      }

      let notesHtml = '';
      if (data.notes) {
        notesHtml = `
          <div style="margin-top: 1rem; padding: 0.75rem; background: #fffbeb; border-left: 4px solid #fcd34d; font-size: 0.85rem; color: #92400e; border-radius: 4px;">
            <strong style="display:block; margin-bottom: 0.2rem;">📝 메모</strong>
            ${data.notes}
          </div>
        `;
      }

      card.innerHTML = `
        <div class="biz-card-inner">
          ${headerHtml}
          <div class="biz-card-body">
            <div class="biz-card-name-group">
              <span class="biz-card-name">${data.name || '이름 없음'}</span>
              ${data.position ? `<span class="biz-card-position">${data.position}</span>` : ''}
            </div>
            <div class="biz-card-contact">
              ${contactHtml}
            </div>
            ${notesHtml}
          </div>
          ${footerHtml}
        </div>
        <div class="db-item-actions">
          <span class="saved-time">저장일시: <br/>${new Date(data.savedAt).toLocaleString()}</span>
          <div class="action-buttons">
            <button class="save-contact-btn icon-action-btn" title="연락처 저장" data-id="${realId}">💾</button>
            <button class="edit-db-btn icon-action-btn" title="수정" data-id="${realId}">✏️</button>
            <button class="delete-db-btn icon-action-btn" title="삭제" data-id="${realId}">🗑️</button>
          </div>
        </div>
      `;
      dbCards.appendChild(card);
    });
  }

  document.querySelectorAll('.edit-db-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const dbId = e.target.getAttribute('data-id');
      const dataObj = existingData.find(d => d.id == dbId);
      if (!dataObj) return;

      const cardEl = e.target.closest('.db-item-card');
      const innerEl = cardEl.querySelector('.biz-card-inner');
      innerEl.innerHTML = ''; // 기존 내용 지우고 입력 폼으로 교체
      
      const addField = (label, key) => {
        let val = dataObj[key] || '';
        if (Array.isArray(val)) val = val.join(', ');
        
        const field = document.createElement('div');
        field.style.marginBottom = '0.5rem';
        field.style.display = 'flex';
        field.style.alignItems = 'center';
        field.innerHTML = `
          <span style="min-width: 80px; font-size:0.875rem; font-weight:600; color:#374151;">${label}</span>
          <input type="text" value="${val}" style="flex:1; padding: 0.4rem; border: 1px solid #ccc; border-radius: 4px; font-size:0.875rem;" />
        `;
        
        field.querySelector('input').addEventListener('input', (ev) => {
          let newVal = ev.target.value;
          if (key === 'workPhones') {
             dataObj[key] = newVal ? newVal.split(',').map(s => s.trim()) : [];
          } else if (key === 'name') {
             newVal = newVal.replace(/\s+/g, '');
             ev.target.value = newVal;
             dataObj[key] = newVal;
          } else {
             dataObj[key] = newVal;
          }
        });
        innerEl.appendChild(field);
      };
      
      addField('이름', 'name');
      addField('회사명', 'company');
      addField('부서명', 'department');
      addField('직위', 'position');
      addField('핸드폰', 'mobile');
      addField('직장전화', 'workPhones');
      addField('주소', 'address');
      addField('이메일', 'email');
      addField('주민번호', 'idNumber');
      addField('면허번호', 'licenseNumber');
      addField('발행일자', 'issueDate');
      addField('메모', 'notes');

      // 수정 버튼을 저장 버튼으로 변경
      btn.innerHTML = '✅';
      btn.title = '저장';
      const newBtn = btn.cloneNode(true);
      btn.replaceWith(newBtn);
      
      newBtn.addEventListener('click', async () => {
        try {
          newBtn.innerHTML = '⏳';
          newBtn.disabled = true;
          const res = await fetch(`/api/cards/${dbId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(dataObj)
          });
          if (!res.ok) throw new Error('수정 실패');
          alert('성공적으로 수정되었습니다.');
          renderDatabase(searchInput ? searchInput.value : '');
        } catch (err) {
          console.error(err);
          alert('수정에 실패했습니다.');
          newBtn.disabled = false;
          newBtn.innerHTML = '✅';
        }
      });
    });
  });

  document.querySelectorAll('.delete-db-btn').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      const dbId = e.target.getAttribute('data-id');
      if (confirm('이 데이터를 삭제하시겠습니까?')) {
        try {
          const response = await fetch(`/api/cards/${dbId}`, {
            method: 'DELETE'
          });
          if (!response.ok) throw new Error('삭제 실패');
          renderDatabase(searchInput ? searchInput.value : ''); // re-render
        } catch (error) {
          console.error(error);
          alert('데이터 삭제 중 오류가 발생했습니다.');
        }
      }
    });
  });

  document.querySelectorAll('.save-contact-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const dbId = e.target.getAttribute('data-id');
      const dataObj = existingData.find(d => d.id == dbId);
      if (!dataObj) return;

      const name = dataObj.name || '';
      const mobile = dataObj.mobile || '';
      const company = dataObj.company || '';
      const position = dataObj.position || '';
      const email = dataObj.email || '';
      const address = dataObj.address || '';
      
      let workPhones = '';
      if (dataObj.workPhones) {
          if (Array.isArray(dataObj.workPhones) && dataObj.workPhones.length > 0) {
              workPhones = dataObj.workPhones[0];
          } else if (typeof dataObj.workPhones === 'string') {
              workPhones = dataObj.workPhones;
          }
      }

      const vcard = `BEGIN:VCARD\r\nVERSION:3.0\r\nN;CHARSET=UTF-8:;${name};;;\r\nFN;CHARSET=UTF-8:${name}\r\nORG;CHARSET=UTF-8:${company}\r\nTITLE;CHARSET=UTF-8:${position}\r\nTEL;TYPE=CELL:${mobile}\r\nTEL;TYPE=WORK:${workPhones}\r\nEMAIL:${email}\r\nADR;TYPE=WORK;CHARSET=UTF-8:;;${address};;;;\r\nNOTE;CHARSET=UTF-8:${dataObj.notes || ''}\r\nEND:VCARD`;

      const blob = new Blob([vcard], { type: "text/vcard;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${name || 'contact'}.vcf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    });
  });
}
