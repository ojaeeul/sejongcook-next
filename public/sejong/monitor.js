// Main Configuration

function getFetchUrl(endpoint, isPost = false) {
    const isLocal = window.location.protocol === 'file:';
    const baseUrl = isLocal ? 'https://sejongcook.co.kr/api/sejong' : '/api/sejong';
    const url = `${baseUrl}/${endpoint}`;
    return isPost ? url : url + (url.includes('?') ? '&' : '?') + `t=${Date.now()}`;
}

const API_BASE = '/api/sejong';
let currentInput = "";
let stream = null;
let currentMode = 'home';

// Cached data for instant sub-1s authentication
let cachedMembers = [];
let cachedDescriptors = []; // Pre-indexed Float32Array descriptors (<0.2ms matching)
let cachedTimetable = {};

function rebuildDescriptorIndex() {
    const out = [];
    let legacyCount = 0;
    for (const m of cachedMembers) {
        if (m && Array.isArray(m.faceDescriptor)) {
            if (m.faceDescriptor.length === 1024) {
                const phoneStr = String(m.phone || '').replace(/-/g, '');
                out.push({
                    member: m,
                    desc: m.faceDescriptor,
                    phone4: phoneStr.length >= 4 ? phoneStr.slice(-4) : phoneStr,
                });
            } else if (m.faceDescriptor.length === 128) {
                legacyCount++;
            }
        }
    }
    cachedDescriptors = out;
    window.__legacyFaceCount = legacyCount;
}

async function preloadData() {
    try {
        const [mRes, tRes] = await Promise.all([
            fetch(getFetchUrl('members') + '&t=' + Date.now()),
            fetch(getFetchUrl('timetable') + '&t=' + Date.now())
        ]);
        if (mRes.ok) {
            const raw = await mRes.json();
            const INACTIVE = new Set(['delete', 'deleted', 'trash', 'hold', 'completed', '수료', '환불', '퇴원', '휴학', '삭제', '휴지통']);
            cachedMembers = Array.isArray(raw)
                ? raw.filter(m => !INACTIVE.has(String(m.status || '').trim().toLowerCase()))
                : [];
            rebuildDescriptorIndex();
        }
        if (tRes.ok) {
            const tData = await tRes.json();
            if (tData && Object.keys(tData).length > 0) {
                cachedTimetable = { ...timetableData, ...tData };
            } else {
                cachedTimetable = timetableData;
            }
        }
    } catch (e) {
        console.error("Preload data failed", e);
    }
}
setInterval(preloadData, 10000); // refresh every 10s
preloadData(); // Immediate load on boot

const video = document.getElementById('video');
const canvas = document.getElementById('canvas');
const shutter = document.getElementById('shutterEffect');
const statusMsg = document.getElementById('statusMsg');
const inputDisplay = document.getElementById('inputDisplay');

// DOM Sections
const homeScreen = document.getElementById('homeScreen');
const workspace = document.getElementById('workspace');

// Keypad UI elements
const inputWrapper = document.getElementById('inputWrapper');
const keypadGrid = document.getElementById('keypadGrid');
const faceOnlyPanel = document.getElementById('faceOnlyPanel');

// Titles
const mainTitle = document.getElementById('mainTitle');
const mainSub = document.getElementById('mainSub');
const mainSubmitBtn = document.getElementById('mainSubmitBtn');
const faceSubmitBtn = document.getElementById('faceSubmitBtn');
const mirrorSection = document.getElementById('mirrorSection');

// ---------------------------------------------------------
// Navigation Logic
// ---------------------------------------------------------

function switchMode(mode) {
    currentMode = mode;
    clearNum();
    if (statusMsg) statusMsg.textContent = "";

    // 화면 전환 시 무조건 루프 정지 (안전 장치)
    if (typeof stopAutoDetectionLoop === 'function') stopAutoDetectionLoop();
    if (typeof stopAutoRegistrationLoop === 'function') stopAutoRegistrationLoop();

    if (mode === 'home') {
        if (homeScreen) homeScreen.style.display = 'flex';
        if (workspace) workspace.style.display = 'none';
        stopCamera();
    } else {
        if (homeScreen) homeScreen.style.display = 'none';
        if (workspace) {
            workspace.style.display = 'flex';
            workspace.className = 'mode-' + mode;
        }

        if (mode === 'number') {
            setupUI("번호 출석", "휴대폰 뒷번호 4자리를 입력하세요", true, false, false);
            if (mirrorSection) mirrorSection.style.opacity = '0.2';
            stopCamera();
        }
        else if (mode === 'face_only') {
            setupUI("얼굴 출석", "버튼을 누를 필요 없이 카메라를 정면으로 바라봐 주세요", false, true, true);
            if (mirrorSection) mirrorSection.style.opacity = '1';
            startCamera().then(() => {
                startAutoDetectionLoop();
            });
            loadFaceModels(); // 안전을 위해 버튼 클릭 시에도 호출
        }
        else if (mode === 'register') {
            setupUI("신규 얼굴 등록", "번호 4자리 입력 후 스캔 시작을 누르세요", true, false, true);
            if (mirrorSection) mirrorSection.style.opacity = '1';
            if (faceSubmitBtn) faceSubmitBtn.style.display = 'block';
            if (mainSubmitBtn) mainSubmitBtn.style.display = 'none';
            startCamera();
            loadFaceModels(); // 안전을 위해 버튼 클릭 시에도 호출
        }
        else if (mode === 'register_camera') {
            setupUI("얼굴 정밀 스캔", "카메라를 응시하세요. 100+ 다중 초점이 분석합니다.", false, true, true);
            if (mirrorSection) mirrorSection.style.opacity = '1';
            startCamera().then(() => {
                startAutoRegistrationLoop();
            });
        }
    }
}

let humanEngine = null;
let modelsLoaded = false;
let modelsLoading = false;
const FALLBACK_HUMAN_VERSION = '3.4.1';

async function loadExternalScriptOnce(src) {
    return new Promise((resolve, reject) => {
        const existing = document.querySelector(`script[src="${src}"]`);
        if (existing && typeof Human !== 'undefined' && Human.Human) {
            resolve();
            return;
        }
        const s = document.createElement('script');
        s.src = src;
        s.async = true;
        s.onload = () => resolve();
        s.onerror = () => reject(new Error(`Script load failed: ${src}`));
        document.head.appendChild(s);
    });
}

async function resolveManagedHumanConfig() {
    const fallback = {
        version: FALLBACK_HUMAN_VERSION,
        scriptUrl: `https://cdn.jsdelivr.net/npm/@vladmandic/human@${FALLBACK_HUMAN_VERSION}/dist/human.js`,
        modelBasePath: `https://cdn.jsdelivr.net/npm/@vladmandic/human@${FALLBACK_HUMAN_VERSION}/models/`,
    };
    try {
        const res = await fetch(getFetchUrl('human-version'), { cache: 'no-store' });
        if (!res.ok) return fallback;
        const data = await res.json();
        if (data && data.version && data.scriptUrl && data.modelBasePath) {
            return data;
        }
    } catch (e) {
        console.warn('Human version lookup failed, using fallback:', e);
    }
    return fallback;
}

async function loadFaceModels() {
    if (modelsLoaded || modelsLoading) return;
    modelsLoading = true;
    
    try {
        const managed = await resolveManagedHumanConfig();
        const wm = document.getElementById('versionWatermark');
        if (wm) {
            wm.textContent = `차세대 AI Human v${managed.version} (4개월 자동업)`;
        }

        showStatus(`차세대 AI Human v${managed.version} 불러오는 중...`, "#0284c7");
        if (shutter) shutter.style.opacity = '1';

        if (typeof Human === 'undefined' || !Human.Human) {
            await loadExternalScriptOnce(managed.scriptUrl);
        }
        if (typeof Human === 'undefined' || !Human.Human) {
            throw new Error('Human AI 라이브러리 로드 실패');
        }

        humanEngine = new Human.Human({
            modelBasePath: managed.modelBasePath,
            backend: 'webgl',
            cacheSensitivity: 0.7,
            filter: { enabled: true, equalization: false },
            face: {
                enabled: true,
                detector: { rotation: true, maxDetected: 1, minConfidence: 0.45 },
                mesh: { enabled: true },
                iris: { enabled: false },
                description: { enabled: true },
                emotion: { enabled: false },
                antispoof: { enabled: true },
                liveness: { enabled: true },
            },
            body: { enabled: false },
            hand: { enabled: false },
            gesture: { enabled: false },
            object: { enabled: false },
            segmentation: { enabled: false },
        });

        await humanEngine.load();
        await humanEngine.warmup();
        
        modelsLoaded = true;
        showStatus(`차세대 AI Human v${managed.version} 준비 완료!`, "#059669");
        setTimeout(() => showStatus("", ""), 1500);
    } catch (e) {
        showStatus("AI 엔진 로드 실패. 관리자에게 문의하세요.", "red");
        console.error("Human AI load error:", e);
    } finally {
        modelsLoading = false;
        if (shutter) shutter.style.opacity = '0';
    }
}

function setupUI(title, sub, showKeypad, showFacePanel, showMirror) {
    if (mainTitle) mainTitle.textContent = title;
    if (mainSub) mainSub.textContent = sub;

    if (inputWrapper) inputWrapper.style.display = showKeypad ? 'block' : 'none';
    if (keypadGrid) keypadGrid.style.display = showKeypad ? 'grid' : 'none';
    if (faceOnlyPanel) faceOnlyPanel.style.display = showFacePanel ? 'block' : 'none';

    if (mainSubmitBtn) mainSubmitBtn.style.display = (currentMode === 'number') ? 'block' : 'none';
    if (faceSubmitBtn) faceSubmitBtn.style.display = (currentMode === 'register') ? 'block' : 'none';
}

// ---------------------------------------------------------
// Attendance Logic
// ---------------------------------------------------------

async function submitAttendance() {
    if (currentInput.length !== 4) {
        showStatus("번호 4자리를 입력해주세요.", "red");
        return;
    }
    if (mainSubmitBtn) { mainSubmitBtn.disabled = true; mainSubmitBtn.textContent = "처리중..."; mainSubmitBtn.style.opacity = "0.7"; }
    showStatus("출석 처리 중입니다...", "#3b82f6");
    await processAttendance(currentInput);
    if (mainSubmitBtn) { mainSubmitBtn.disabled = false; mainSubmitBtn.textContent = "출석"; mainSubmitBtn.style.opacity = "1"; }
}

let autoDetectInterval = null;
let trackingRafId = null;
let isAuthenticating = false;
let isDetectingFrame = false;
let attendanceProgress = 0;
let lastAuthTime = 0;

// Smooth 60 FPS face-tracking state (exponential lerp follows moving face instantaneously)
let trackedBox = null;      // { x, y, width, height } smoothed display box
let targetBox = null;       // latest raw detection box
let targetMesh = null;      // latest 468-point 3D facial mesh from @vladmandic/human
let lastFaceSeenAt = 0;
let trackingLabel = '';
let trackingColor = '#10b981';
let trackingProgress = 0;

function extractHumanBox(face) {
    if (!face || !face.box) return null;
    return { x: face.box[0], y: face.box[1], width: face.box[2], height: face.box[3] };
}

function ensureOverlayDimensions() {
    const overlayCanvas = document.getElementById('overlayCanvas');
    if (!overlayCanvas || !video) return null;
    const vw = video.videoWidth || 640;
    const vh = video.videoHeight || 480;
    if (overlayCanvas.width !== vw || overlayCanvas.height !== vh) {
        overlayCanvas.width = vw;
        overlayCanvas.height = vh;
    }
    return overlayCanvas;
}

function drawMirroredText(ctx, text, cx, cy, color, font) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(-1, 1); // Un-mirror because overlayCanvas uses CSS transform: scaleX(-1)
    ctx.font = font || "bold 20px 'Noto Sans KR', sans-serif";
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const metrics = ctx.measureText(text);
    const padX = 12;
    const h = 30;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.beginPath();
    ctx.roundRect(-metrics.width / 2 - padX, -h / 2, metrics.width + padX * 2, h, 15);
    ctx.fill();
    ctx.fillStyle = color || '#ffffff';
    ctx.fillText(text, 0, 1);
    ctx.restore();
}

function drawSmoothTrackerFrame() {
    const overlayCanvas = ensureOverlayDimensions();
    if (!overlayCanvas) return;
    const ctx = overlayCanvas.getContext('2d');
    const W = overlayCanvas.width;
    const H = overlayCanvas.height;
    ctx.clearRect(0, 0, W, H);

    const now = performance.now();
    const faceFresh = targetBox && (now - lastFaceSeenAt < 450);

    if (faceFresh) {
        // Exponential smoothing (alpha = 0.42) gives snappy zero-lag following with zero jitter
        if (!trackedBox) {
            trackedBox = { ...targetBox };
        } else {
            const alpha = 0.42;
            trackedBox.x += (targetBox.x - trackedBox.x) * alpha;
            trackedBox.y += (targetBox.y - trackedBox.y) * alpha;
            trackedBox.width += (targetBox.width - trackedBox.width) * alpha;
            trackedBox.height += (targetBox.height - trackedBox.height) * alpha;
        }

        const b = trackedBox;
        const color = trackingColor || '#10b981';
        const corner = Math.max(18, Math.min(b.width, b.height) * 0.24);

        // Soft glowing bounding frame
        ctx.save();
        ctx.strokeStyle = color;
        ctx.globalAlpha = 0.35;
        ctx.lineWidth = 2;
        ctx.strokeRect(b.x, b.y, b.width, b.height);
        ctx.globalAlpha = 1;

        // Crisp biometric corner brackets following the moving face
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.shadowColor = color;
        ctx.shadowBlur = 12;
        ctx.beginPath();
        // Top-left
        ctx.moveTo(b.x, b.y + corner); ctx.lineTo(b.x, b.y); ctx.lineTo(b.x + corner, b.y);
        // Top-right
        ctx.moveTo(b.x + b.width - corner, b.y); ctx.lineTo(b.x + b.width, b.y); ctx.lineTo(b.x + b.width, b.y + corner);
        // Bottom-left
        ctx.moveTo(b.x, b.y + b.height - corner); ctx.lineTo(b.x, b.y + b.height); ctx.lineTo(b.x + corner, b.y + b.height);
        // Bottom-right
        ctx.moveTo(b.x + b.width - corner, b.y + b.height); ctx.lineTo(b.x + b.width, b.y + b.height); ctx.lineTo(b.x + b.width, b.y + b.height - corner);
        ctx.stroke();
        ctx.restore();

        // 468-point 3D FaceMesh tracking constellation
        if (targetMesh && targetMesh.length > 0) {
            ctx.fillStyle = color;
            ctx.globalAlpha = 0.85;
            for (let i = 0; i < targetMesh.length; i += 4) {
                const pt = targetMesh[i];
                if (!pt) continue;
                ctx.beginPath();
                ctx.arc(pt[0], pt[1], 1.7, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.globalAlpha = 1;
        }

        // Progress bar right below the moving face box
        if (trackingProgress > 0) {
            const pRatio = Math.max(0, Math.min(1, trackingProgress / 100));
            const barY = Math.min(H - 16, b.y + b.height + 12);
            ctx.fillStyle = 'rgba(15, 23, 42, 0.6)';
            ctx.fillRect(b.x, barY, b.width, 8);
            ctx.fillStyle = color;
            ctx.fillRect(b.x, barY, b.width * pRatio, 8);
        }

        if (trackingLabel) {
            const labelY = Math.max(24, b.y - 20);
            drawMirroredText(ctx, trackingLabel, b.x + b.width / 2, labelY, '#ffffff', "bold 18px 'Noto Sans KR', sans-serif");
        }
    } else {
        trackedBox = null;
        // Clean idle guide frame
        const gw = W * 0.56;
        const gh = H * 0.68;
        const gx = (W - gw) / 2;
        const gy = (H - gh) / 2;
        ctx.save();
        ctx.strokeStyle = 'rgba(59, 130, 246, 0.55)';
        ctx.lineWidth = 3;
        ctx.setLineDash([12, 10]);
        ctx.strokeRect(gx, gy, gw, gh);
        ctx.restore();
        drawMirroredText(ctx, '얼굴을 화면 중앙에 맞춰주세요', W / 2, H * 0.88, '#ffffff', "bold 20px 'Noto Sans KR', sans-serif");
    }
}

function startTrackingRenderer() {
    if (trackingRafId) cancelAnimationFrame(trackingRafId);
    const loop = () => {
        if (currentMode !== 'face_only' && currentMode !== 'register_camera') {
            trackingRafId = null;
            return;
        }
        drawSmoothTrackerFrame();
        trackingRafId = requestAnimationFrame(loop);
    };
    trackingRafId = requestAnimationFrame(loop);
}

function stopTrackingRenderer() {
    if (trackingRafId) {
        cancelAnimationFrame(trackingRafId);
        trackingRafId = null;
    }
    trackedBox = null;
    targetBox = null;
    targetMesh = null;
    trackingProgress = 0;
    trackingLabel = '';
    const overlayCanvas = document.getElementById('overlayCanvas');
    if (overlayCanvas) {
        const ctx = overlayCanvas.getContext('2d');
        ctx.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height);
    }
}

function startAutoDetectionLoop() {
    if (autoDetectInterval) clearInterval(autoDetectInterval);
    isAuthenticating = false;
    isDetectingFrame = false;
    trackingProgress = 0;
    trackingColor = '#10b981';
    trackingLabel = 'AI 468점 얼굴 추적 중...';
    startTrackingRenderer();

    let stableCount = 0;
    autoDetectInterval = setInterval(async () => {
        if (!modelsLoaded || !humanEngine || currentMode !== 'face_only' || !video || video.paused || video.videoWidth === 0) return;
        if (isDetectingFrame) return;

        isDetectingFrame = true;
        try {
            const result = await humanEngine.detect(video);
            const face = result && result.face && result.face.length > 0 ? result.face[0] : null;

            if (!face || !face.box) {
                targetBox = null;
                targetMesh = null;
                stableCount = 0;
                trackingProgress = 0;
                return;
            }

            targetBox = extractHumanBox(face);
            targetMesh = face.mesh || null;
            lastFaceSeenAt = performance.now();

            const cooldownOk = (Date.now() - lastAuthTime) > 2500;
            if (!isAuthenticating && cooldownOk && targetBox.width > 70 && targetBox.height > 70 && face.embedding) {
                stableCount++;
                trackingProgress = Math.min(100, stableCount * 50);
                trackingColor = '#0ea5e9';
                trackingLabel = '초고속 인식 중...';
                if (stableCount >= 2) {
                    stableCount = 0;
                    isAuthenticating = true;
                    processAutoAttendance(face).finally(() => {
                        isAuthenticating = false;
                    });
                }
            } else if (!cooldownOk) {
                trackingColor = '#10b981';
                trackingProgress = 100;
            }
        } catch(e) {
            console.error("Human auto detect error:", e);
        } finally {
            isDetectingFrame = false;
        }
    }, 30);
}

function stopAutoDetectionLoop() {
    if (autoDetectInterval) {
        clearInterval(autoDetectInterval);
        autoDetectInterval = null;
    }
    stopTrackingRenderer();
}

function drawMultiFocusUI(detections) {
    const overlayCanvas = document.getElementById('overlayCanvas');
    if (!overlayCanvas || !video) return;

    if (overlayCanvas.width !== video.clientWidth) {
        overlayCanvas.width = video.clientWidth;
        overlayCanvas.height = video.clientHeight;
    }

    const ctx = overlayCanvas.getContext('2d');
    ctx.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height);

    const dims = faceapi.matchDimensions(overlayCanvas, video, true);

    let boxesToScan = [];

    if (!detections || detections.length === 0) {
        // 화면 전체 다중 초점
        boxesToScan.push({
            x: 0,
            y: 0,
            width: overlayCanvas.width,
            height: overlayCanvas.height,
            isGlobalSearch: true
        });
    } else {
        const resizedDetections = faceapi.resizeResults(detections, dims);
        resizedDetections.forEach(det => {
            boxesToScan.push({
                x: det.detection.box.x,
                y: det.detection.box.y,
                width: det.detection.box.width,
                height: det.detection.box.height,
                landmarks: det.landmarks,
                isGlobalSearch: false
            });
        });
    }

    ctx.lineWidth = 2;

    boxesToScan.forEach(boxObj => {
        const box = boxObj;
        
        if (!boxObj.isGlobalSearch) {
            ctx.strokeStyle = '#10b981';
            ctx.fillStyle = '#10b981';
            const landmarks = boxObj.landmarks;
            const pointsToTrack = [
                landmarks.getLeftEye()[0], landmarks.getLeftEye()[3],
                landmarks.getRightEye()[0], landmarks.getRightEye()[3],
                landmarks.getNose()[0], landmarks.getNose()[3],
                landmarks.getMouth()[0], landmarks.getMouth()[6],
                {x: box.x, y: box.y}, {x: box.x + box.width, y: box.y},
                {x: box.x, y: box.y + box.height}, {x: box.x + box.width, y: box.y + box.height}
            ];

            const drawCrosshair = (x, y, size) => {
                ctx.beginPath();
                ctx.moveTo(x - size, y); ctx.lineTo(x + size, y);
                ctx.moveTo(x, y - size); ctx.lineTo(x, y + size);
                ctx.stroke();
                ctx.beginPath();
                ctx.arc(x, y, 2, 0, 2*Math.PI);
                ctx.fill();
            };

            pointsToTrack.forEach(p => { if(p) drawCrosshair(p.x, p.y, 8); });
        }

        const numPoints = boxObj.isGlobalSearch ? 200 : 100;
        const cols = boxObj.isGlobalSearch ? 20 : 10;
        const cellW = box.width / cols;
        const cellH = box.height / (numPoints / cols);
        for (let i = 0; i < numPoints; i++) {
            const col = i % cols;
            const row = Math.floor(i / cols);
            const jitterX = Math.sin(i * 1.5 + Date.now() * 0.005) * (cellW * 0.5);
            const jitterY = Math.cos(i * 2.1 + Date.now() * 0.005) * (cellH * 0.5);
            
            const px = box.x + col * cellW + cellW * 0.5 + jitterX;
            const py = box.y + row * cellH + cellH * 0.5 + jitterY;
            
            ctx.beginPath();
            ctx.moveTo(px - 3, py); ctx.lineTo(px + 3, py);
            ctx.moveTo(px, py - 3); ctx.lineTo(px, py + 3);
            ctx.strokeStyle = boxObj.isGlobalSearch ? 'rgba(59, 130, 246, 0.4)' : 'rgba(16, 185, 129, 0.4)';
            ctx.lineWidth = 1;
            ctx.stroke();
        }

        if (!boxObj.isGlobalSearch) {
            ctx.beginPath();
            ctx.rect(box.x, box.y, box.width, box.height);
            ctx.strokeStyle = 'rgba(16, 185, 129, 0.4)';
            ctx.stroke();
        } else {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
            ctx.font = 'bold 24px Inter';
            ctx.textAlign = 'center';
            ctx.fillText('얼굴을 화면 중앙에 맞춰주세요', overlayCanvas.width / 2, overlayCanvas.height * 0.85);
            
            ctx.strokeStyle = 'rgba(59, 130, 246, 0.5)';
            ctx.lineWidth = 3;
            ctx.setLineDash([15, 15]);
            ctx.strokeRect(overlayCanvas.width * 0.15, overlayCanvas.height * 0.15, overlayCanvas.width * 0.7, overlayCanvas.height * 0.7);
            ctx.setLineDash([]);
        }
    });
}

function drawFaceScannerUI(detection, currentProgress) {
    const overlayCanvas = document.getElementById('overlayCanvas');
    if (!overlayCanvas || !video) return;

    const dims = { width: video.videoWidth || 640, height: video.videoHeight || 480 };
    if (overlayCanvas.width !== dims.width || overlayCanvas.height !== dims.height) {
        overlayCanvas.width = dims.width;
        overlayCanvas.height = dims.height;
    }

    const ctx = overlayCanvas.getContext('2d');
    ctx.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height);

    if (!detection) {
        // 전역 스캔 이펙트
        const numPoints = 240;
        const cols = 20;
        const cellW = overlayCanvas.width / cols;
        const cellH = overlayCanvas.height / (numPoints / cols);
        for (let i = 0; i < numPoints; i++) {
            const col = i % cols;
            const row = Math.floor(i / cols);
            const jitterX = Math.sin(i * 1.5 + Date.now() * 0.005) * (cellW * 0.5);
            const jitterY = Math.cos(i * 2.1 + Date.now() * 0.005) * (cellH * 0.5);
            
            const px = col * cellW + cellW * 0.5 + jitterX;
            const py = row * cellH + cellH * 0.5 + jitterY;
            
            ctx.beginPath();
            ctx.moveTo(px - 4, py); ctx.lineTo(px + 4, py);
            ctx.moveTo(px, py - 4); ctx.lineTo(px, py + 4);
            ctx.strokeStyle = 'rgba(59, 130, 246, 0.4)'; // Blue
            ctx.lineWidth = 1;
            ctx.stroke();
        }

        ctx.strokeStyle = 'rgba(59, 130, 246, 0.5)'; // Blue
        ctx.lineWidth = 3;
        ctx.setLineDash([15, 15]);
        ctx.strokeRect(overlayCanvas.width * 0.15, overlayCanvas.height * 0.15, overlayCanvas.width * 0.7, overlayCanvas.height * 0.7);
        ctx.setLineDash([]);
        
        ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
        ctx.font = 'bold 24px Inter';
        ctx.textAlign = 'center';
        ctx.fillText('얼굴을 화면 중앙에 맞춰주세요', overlayCanvas.width / 2, overlayCanvas.height * 0.85);
        
        return;
    }

    const resized = faceapi.resizeResults(detection, dims);

    const box = resized.detection.box;
    const landmarks = resized.landmarks;

    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 2;
    ctx.fillStyle = '#4ade80';

    const pointsToTrack = [
        landmarks.getLeftEye()[0],
        landmarks.getLeftEye()[3],
        landmarks.getRightEye()[0],
        landmarks.getRightEye()[3],
        landmarks.getNose()[0],
        landmarks.getNose()[3],
        landmarks.getMouth()[0],
        landmarks.getMouth()[6],
        {x: box.x, y: box.y},
        {x: box.x + box.width, y: box.y},
        {x: box.x, y: box.y + box.height},
        {x: box.x + box.width, y: box.y + box.height}
    ];

    const drawCrosshair = (x, y, size) => {
        ctx.beginPath();
        ctx.moveTo(x - size, y); ctx.lineTo(x + size, y);
        ctx.moveTo(x, y - size); ctx.lineTo(x, y + size);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(x, y, 2, 0, 2*Math.PI);
        ctx.fill();
    };

    pointsToTrack.forEach(p => {
        if(p) drawCrosshair(p.x, p.y, 8);
    });

    // 100+ dynamic crosshairs scanning the face box
    const numPoints = 120;
    const cols = 12;
    const cellW = box.width / cols;
    const cellH = box.height / (numPoints / cols);
    for (let i = 0; i < numPoints; i++) {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const jitterX = Math.sin(i * 1.5 + Date.now() * 0.005) * (cellW * 0.5);
        const jitterY = Math.cos(i * 2.1 + Date.now() * 0.005) * (cellH * 0.5);
        
        const px = box.x + col * cellW + cellW * 0.5 + jitterX;
        const py = box.y + row * cellH + cellH * 0.5 + jitterY;
        
        ctx.beginPath();
        ctx.moveTo(px - 4, py); ctx.lineTo(px + 4, py);
        ctx.moveTo(px, py - 4); ctx.lineTo(px, py + 4);
        ctx.strokeStyle = 'rgba(74, 222, 128, 0.6)'; // Bright green
        ctx.lineWidth = 1;
        ctx.stroke();
    }

    // Add extra scanning lines across the bounding box
    ctx.strokeStyle = "rgba(74, 222, 128, 0.8)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.rect(box.x, box.y, box.width, box.height);
    ctx.stroke();
    
    // Scanning laser
    const time = Date.now();
    const scanY = box.y + ((time / 10) % box.height);
    ctx.strokeStyle = "#22c55e";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(box.x, scanY);
    ctx.lineTo(box.x + box.width, scanY);
    ctx.stroke();

    // Progress bar at the bottom of the box
    ctx.fillStyle = "rgba(0,0,0,0.5)";
    ctx.fillRect(box.x, box.y + box.height + 15, box.width, 15);
    ctx.fillStyle = "#4ade80";
    ctx.fillRect(box.x, box.y + box.height + 15, box.width * (Math.min(currentProgress, 100) / 100), 15);
    
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 16px 'Inter', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("AI 고속 스캔: " + Math.min(Math.round(currentProgress), 100) + "%", box.x + box.width/2, box.y + box.height + 50);
}

async function processAutoAttendance(existingFace) {
    try {
        let face = existingFace || null;
        if ((!face || !face.embedding) && humanEngine) {
            const res = await humanEngine.detect(video);
            face = res && res.face && res.face.length > 0 ? res.face[0] : null;
        }

        if (!face || !face.embedding) {
            trackingLabel = '정면을 바라봐 주세요';
            trackingColor = '#f59e0b';
            return;
        }

        if (typeof face.real === 'number' && face.real < 0.42) {
            lastAuthTime = Date.now() - 1200;
            trackingColor = '#ef4444';
            trackingLabel = '실제 얼굴을 비춰주세요';
            showStatus("사진이나 화면이 아닌 실제 얼굴로 출석해주세요.", "red");
            return;
        }

        if (cachedDescriptors.length === 0 && cachedMembers.length > 0) {
            rebuildDescriptorIndex();
        }
        if (cachedDescriptors.length === 0) {
            lastAuthTime = Date.now() - 1000;
            trackingColor = '#f59e0b';
            trackingLabel = '신규 얼굴 등록 필요';
            showStatus("차세대 AI v3 엔진입니다. '신규 얼굴 등록'에서 1회 등록해주세요.", "orange");
            return;
        }

        let bestEntry = null;
        let secondBestEntry = null;
        let bestSim = 0.55;
        let secondSim = 0;

        for (const entry of cachedDescriptors) {
            const sim = humanEngine.match.similarity(face.embedding, entry.desc);
            if (sim > bestSim) {
                secondSim = bestSim;
                secondBestEntry = bestEntry;
                bestSim = sim;
                bestEntry = entry;
            } else if (sim > secondSim) {
                secondSim = sim;
                secondBestEntry = entry;
            }
        }

        if (bestEntry && secondBestEntry && (bestSim - secondSim < 0.05)) {
            showStatus("유사도 혼선이 발생했습니다. 정면을 다시 바라봐 주세요.", "orange");
            trackingLabel = '다시 확인 중...';
            trackingColor = '#f59e0b';
            lastAuthTime = Date.now() - 1200;
            return;
        }

        if (bestEntry) {
            lastAuthTime = Date.now();
            trackingColor = '#10b981';
            trackingLabel = `${bestEntry.member.name}님 인증 (${Math.round(bestSim * 100)}%)`;
            trackingProgress = 100;
            if (shutter) {
                shutter.style.opacity = '0.7';
                setTimeout(() => { shutter.style.opacity = '0'; }, 60);
            }
            const captureData = capturePrettyFrame();
            await processAttendance(bestEntry.phone4, captureData);
        } else {
            lastAuthTime = Date.now() - 1200;
            trackingColor = '#ef4444';
            trackingLabel = '미등록 얼굴';
            showStatus("등록되지 않은 얼굴이거나 안면 인식률이 낮습니다.", "red");
            if (localStorage.getItem('kiosk_voice_enabled') !== 'false' && localStorage.getItem('kiosk_fail_voice_enabled') !== 'false') {
                const failMode = localStorage.getItem('kiosk_tts_fail_mode') || 'tts';
                if (failMode === 'mech' && window.playMechSound) {
                    const mechType = localStorage.getItem('kiosk_mech_fail_type') || '1';
                    window.playMechSound(mechType);
                } else if (window.speakTTS) {
                    const failMsg = localStorage.getItem('kiosk_tts_fail_template') || '미등록 얼굴입니다.';
                    speakTTS(failMsg, 'browser');
                }
            }
        }
    } catch(e) {
        showStatus("안면 스캔 시스템 오류", "red");
        console.error(e);
        lastAuthTime = Date.now() - 1000;
    }
}

function capturePrettyFrame() {
    const context = canvas.getContext('2d');
    const vW = video.videoWidth || 1280;
    const vH = video.videoHeight || 720;
    const cW = canvas.width || 640;
    const cH = canvas.height || 480;
    const vRatio = vW / vH;
    const cRatio = cW / cH;
    let sW, sH, sX = 0, sY = 0;
    
    // 비율 왜곡 방지 (찌그러짐 방지 - 가운데 크롭)
    if (vRatio > cRatio) {
        sH = vH;
        sW = vH * cRatio;
        sX = (vW - sW) / 2;
    } else {
        sW = vW;
        sH = vW / cRatio;
        sY = (vH - sH) / 2;
    }
    
    // 뷰티 필터 (뽀샤시 효과: 밝기+15%, 대비+5%, 채도+15%)
    context.filter = 'brightness(1.15) contrast(1.05) saturate(1.15)';
    
    // 좌우 반전 (거울 모드로 찍히도록)
    context.save();
    context.scale(-1, 1);
    context.translate(-cW, 0);
    
    context.drawImage(video, sX, sY, sW, sH, 0, 0, cW, cH);
    context.restore();
    
    return canvas.toDataURL('image/jpeg', 0.85); // 고화질
}

async function capturePhoto() {
    if (currentInput.length !== 4) {
        showStatus("먼저 뒷번호 4자리를 입력해주세요.", "red");
        return;
    }

    if (!modelsLoaded) {
        showStatus("AI 엔진 대기중... 10초 뒤 다시 시도해주세요.", "orange");
        return;
    }

    if (faceSubmitBtn) {
        faceSubmitBtn.disabled = true;
        faceSubmitBtn.innerHTML = "AI 분석 대기중...<br>잠시 대기!";
        faceSubmitBtn.style.background = "#94a3b8";
    }

    showStatus("사진 촬영 및 얼굴 특징을 추출 중입니다...", "#3b82f6");
    if (shutter) shutter.style.opacity = '1';
    setTimeout(() => { if (shutter) shutter.style.opacity = '0'; }, 150);

    // Yield for UI paint
    await new Promise(r => setTimeout(r, 10));

    try {
        const photoDataUrl = capturePrettyFrame();

        const [res, detectRes] = await Promise.all([
            fetch(getFetchUrl('members') + '&t=' + Date.now()),
            humanEngine ? humanEngine.detect(video) : Promise.resolve(null)
        ]);
        const detection = detectRes && detectRes.face && detectRes.face.length > 0 ? detectRes.face[0] : null;

        const rawMembers = await res.json();
        const INACTIVE = new Set(['delete', 'deleted', 'trash', 'hold', 'completed', '수료', '환불', '퇴원', '휴학', '삭제', '휴지통']);
        const members = Array.isArray(rawMembers)
            ? rawMembers.filter(m => !INACTIVE.has(String(m.status || '').trim().toLowerCase()))
            : [];
        const member = members.find(m => m.phone && m.phone.replace(/-/g, '').endsWith(currentInput));

        if (!member) {
            showStatus("뒷번호 4자리와 일치하는 수강생 대장 회원이 없습니다.", "red");
            return;
        }

        if (!detection || !detection.embedding) {
            showStatus("얼굴이 명확히 인식되지 않았습니다. 밝은 곳에서 시도해주세요.", "red");
            return;
        }

        showStatus("신규 얼굴 데이터를 서버에 등록 중입니다...", "#059669");

        member.photo = photoDataUrl;
        member.faceDescriptor = Array.from(detection.embedding); // Store for euclidean comparison

        await fetch(getFetchUrl('members', true), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(member)
        });

        showStatus("얼굴 등록 완료! 홈 화면으로 돌아갑니다. 다시 로그인 해주세요.", "#059669");
        setTimeout(() => switchMode('home'), 2500);
    } catch (e) {
        console.error('Registration Error:', e);
        showStatus(`저장 오류! (${e.message || '통신 실패'})`, "red");
    } finally {
        if (faceSubmitBtn) {
            faceSubmitBtn.disabled = false;
            faceSubmitBtn.innerHTML = "확인";
            faceSubmitBtn.style.background = "#059669";
        }
    }
}

function determineAttendanceStatus(member) {
    // Legacy fallback, logic moved to processAttendance for multi-course STT
    if (!member || !member.timeSlot) return 'invalid_time';
    const now = new Date();
    const currentMins = now.getHours() * 60 + now.getMinutes();
    const slots = member.timeSlot.split(',').map(s => {
        const parts = s.trim().split(':');
        if (parts.length < 2) return -1;
        return parseInt(parts[0]) * 60 + parseInt(parts[1]);
    }).filter(m => m !== -1);
    if (slots.length === 0) return 'invalid_time'; 
    for (const slotMins of slots) {
        if (currentMins > slotMins) return 'late';
        return 'present';
    }
    return 'invalid_time';
}

function formatMins(mins) {
    if (mins === 0) return '';
    let h = Math.floor(mins / 60);
    let m = mins % 60;
    if (m === 0) return `${h}시`;
    return `${h}시 ${m}분`;
}

function promptMultipleCoursesVoice(courses, memberName) {
    return new Promise((resolve) => {
        const overlay = document.getElementById('voicePromptOverlay');
        const indicator = document.getElementById('voiceRecognitionIndicator');
        const btnContainer = document.getElementById('voicePromptBtnContainer');
        
        if (!overlay || !btnContainer) {
            resolve(courses); // Default to all courses if UI fails
            return;
        }

        courses.sort((a, b) => a.mins - b.mins);
        const courseNames = courses.map(c => {
            let name = c.name.replace(/\([^)]*\)/g, '').trim();
            let short = name.replace(/(기능사|산업기사)$/, '').trim();
            return short || name;
        });

        const titleEl = overlay.querySelector('h1');
        const subEl = document.getElementById('voicePromptSub');
        
        const questionText = `${memberName || '회원'}님, 오늘 여러 개의 수업이 있습니다. 출석할 과정을 터치해주세요.`;

        if (titleEl) titleEl.innerText = "출석할 과정을 터치해주세요";
        if (subEl) {
            subEl.innerHTML = `${memberName || '회원'}님, 오늘 예정된 수업이 2개 이상입니다.<br>
            <span style="font-size:0.95rem; color:#fbbf24; display:block; margin-top:10px; line-height:1.3; font-weight:bold;">
                <span class="material-icons" style="vertical-align: middle; margin-right:3px; font-size:1.1rem;">touch_app</span>
                화면을 위아래로 스크롤하여 과정을 확인 후 직접 터치하세요.
            </span>`;
        }
        
        // Hide mic indicator completely
        if (indicator) {
            indicator.style.display = 'none';
        }
        
        let resolved = false;

        const finish = (result) => {
            if (resolved) return;
            resolved = true;
            overlay.style.display = 'none';
            resolve(result);
        };

        if (btnContainer) {
            btnContainer.innerHTML = '';
            
            // "모두 참석" 버튼 추가
            const btnBoth = document.createElement('button');
            btnBoth.style = `width:100%; font-size:1.1rem; padding:12px 10px; border:none; border-radius:10px; color:white; font-weight:bold; cursor:pointer; transition:transform 0.2s; background: linear-gradient(135deg, #ec4899, #be185d); box-shadow: 0 4px 10px rgba(236, 72, 153, 0.4); margin-bottom: 5px;`;
            btnBoth.innerText = `모든 수업 동시 출석`;
            btnBoth.onclick = () => {
                if (window.speakTTS) window.speakTTS('모든 수업 출석합니다.', 'browser');
                finish(courses);
            };
            btnContainer.appendChild(btnBoth);

            courses.forEach((c, idx) => {
                const btn = document.createElement('button');
                btn.style = `width:100%; font-size:1.0rem; padding:12px 10px; border:none; border-radius:10px; color:white; font-weight:bold; cursor:pointer; transition:transform 0.2s; margin-bottom: 5px; text-align:center; word-break: keep-all;`;
                if (idx === 0) {
                    btn.style.background = `linear-gradient(135deg, #3b82f6, #2563eb)`;
                    btn.style.boxShadow = `0 4px 10px rgba(59, 130, 246, 0.4)`;
                } else if (idx === 1) {
                    btn.style.background = `linear-gradient(135deg, #10b981, #059669)`;
                    btn.style.boxShadow = `0 4px 10px rgba(16, 185, 129, 0.4)`;
                } else if (idx === 2) {
                    btn.style.background = `linear-gradient(135deg, #f59e0b, #d97706)`;
                    btn.style.boxShadow = `0 4px 10px rgba(245, 158, 11, 0.4)`;
                } else {
                    btn.style.background = `#334155`;
                }
                
                let cleanName = c.name; // 전체 이름 보여주기
                let timeStr = "";
                if (c.mins > 0) {
                    let h = Math.floor(c.mins / 60);
                    let m = c.mins % 60;
                    timeStr = m === 0 ? ` [${h}시]` : ` [${h}시 ${m}분]`;
                }
                
                btn.innerText = `${cleanName}${timeStr} 출석`;
                btn.onclick = () => {
                    if (window.speakTTS) window.speakTTS(`${cleanName} 출석합니다.`, 'browser');
                    finish([c]);
                };
                btnContainer.appendChild(btn);
            });
        }

        overlay.style.display = 'flex';

        if (window.speakTTS) {
            window.speakTTS(questionText, 'browser');
        }
        
        // 12초 동안 터치 안 하면, 자동으로 "모든 과정" 처리
        setTimeout(() => {
            if (!resolved) {
                if (window.speakTTS) window.speakTTS('시간이 초과되어 자동으로 모든 수업이 출석 처리됩니다.', 'browser');
                finish(courses);
            }
        }, 12000);
    });
}

let timetableData = {
    '한식기능사': [1, 3],
    '양식기능사': [2, 4],
    '일식기능사': [2, 4],
    '중식기능사': [2, 4],
    '제과기능사': [1, 3],
    '제빵기능사': [2, 4],
    '제과제빵기능사': [1, 2, 3, 4],
    '복어기능사': [5],
    '산업기사': [5],
    '가정요리': [2, 4],
    '브런치': [5]
};

async function checkTimetableAllowed(member) {
    if (!member || !member.course) return { allowed: false, allowedDaysStr: '' }; 
    if (Object.keys(cachedTimetable).length === 0) {
        cachedTimetable = timetableData;
    }
    const today = new Date();
    const dayOfWeek = today.getDay(); 
    const courses = member.course.split(',').map(c => c.trim().replace(/\([^)]*\)/g, '').trim());
    let hasClassToday = false;
    let foundTimetableEntry = false;
    let allowedDaysSet = new Set();
    
    for (const cName of courses) {
        if (cachedTimetable[cName]) {
            foundTimetableEntry = true;
            cachedTimetable[cName].forEach(d => allowedDaysSet.add(d));
            if (cachedTimetable[cName].includes(dayOfWeek)) {
                hasClassToday = true;
            }
        } else if (cachedTimetable[cName.replace(/\s/g, '')]) {
             foundTimetableEntry = true;
             cachedTimetable[cName.replace(/\s/g, '')].forEach(d => allowedDaysSet.add(d));
             if (cachedTimetable[cName.replace(/\s/g, '')].includes(dayOfWeek)) {
                hasClassToday = true;
             }
        }
    }
    if (foundTimetableEntry && !hasClassToday) {
        const dayNames = ['일', '월', '화', '수', '목', '금', '토'];
        const allowedStr = Array.from(allowedDaysSet).sort().map(d => dayNames[d]).join(', ');
        return { allowed: false, allowedDaysStr: allowedStr };
    }
    if (!foundTimetableEntry) return { allowed: false, allowedDaysStr: '' };
    return { allowed: true };
}

async function processAttendance(inputNumOrObj, overridePhoto = null) {
    try {
        let member = null;
        if (typeof inputNumOrObj === 'object' && inputNumOrObj !== null) {
            member = inputNumOrObj;
        } else {
            let members = cachedMembers;
            if (!members || members.length === 0) {
                const res = await fetch(getFetchUrl('members') + '&t=' + Date.now());
                const rawMembers = await res.json();
                members = Array.isArray(rawMembers) ? rawMembers.filter(m => !['delete', 'trash', 'hold', 'completed'].includes(m.status)) : [];
            }
            member = members.find(m => m.phone && m.phone.replace(/-/g, '').endsWith(inputNumOrObj));
        }

        if (!member) {
            showStatus("등록되지 않은 번호입니다.", "red");
            return;
        }

        const timetableCheck = await checkTimetableAllowed(member);
        if (timetableCheck && typeof timetableCheck === 'object' && !timetableCheck.allowed) {
            let msg = localStorage.getItem('kiosk_invalid_day_msg') || "{name}님, 오늘은 수강 요일이 아닙니다.";
            msg = msg.replace(/{name}/g, member.name || '');
            msg = msg.replace(/{days}/g, timetableCheck.allowedDaysStr || '지정된');
            
            showStatus(msg, "red");
            if (localStorage.getItem('kiosk_voice_enabled') !== 'false' && localStorage.getItem('kiosk_invalid_day_voice_enabled') !== 'false' && window.speakTTS) {
                speakTTS(msg, 'browser');
            }
            return; 
        }

        const todayStrForCheck = new Date().toISOString().split('T')[0];
        let checkedInCourses = [];
        try {
            const attRes = await fetch(getFetchUrl(`attendance?date=${todayStrForCheck}`));
            if (attRes.ok) {
                const attData = await attRes.json();
                const todaysRecords = attData.filter(row => row.memberId === member.id && row.status !== 'unchecked');
                todaysRecords.forEach(r => {
                    if (r.course) {
                        r.course.split(',').forEach(c => checkedInCourses.push(c.trim()));
                    }
                });
            }
        } catch(e) { console.error("Attendance check failed", e); }

        const allCourses = member.course ? member.course.split(',').map(c => c.trim()) : [];
        const allTimeSlots = member.timeSlot ? member.timeSlot.split(',').map(c => c.trim()) : [];

        let parsedCourses = allCourses.map((c, idx) => {
            let mins = 0;
            const tStr = allTimeSlots[idx] || '';
            const tParts = tStr.split(':');
            if (tParts.length >= 2) {
                mins = parseInt(tParts[0]) * 60 + parseInt(tParts[1]);
            } else {
                const match = c.match(/\((\d{1,2}):(\d{2})\)/);
                if (match) {
                    mins = parseInt(match[1]) * 60 + parseInt(match[2]);
                }
            }
            return { name: c, mins: mins };
        });

        const dayOfWeek = new Date().getDay();
        let availableCourses = parsedCourses.filter(c => {
            if (checkedInCourses.includes(c.name)) return false;
            
            const cleanName = c.name.replace(/\([^)]*\)/g, '').trim();
            const cleanNameNoSpace = cleanName.replace(/\s/g, '');
            if (cachedTimetable[cleanName]) {
                return cachedTimetable[cleanName].includes(dayOfWeek);
            } else if (cachedTimetable[cleanNameNoSpace]) {
                return cachedTimetable[cleanNameNoSpace].includes(dayOfWeek);
            }
            
            // "기능사" 등 접미사 제거 후 매칭 시도
            const shortName = cleanName.replace(/(기능사|산업기사)$/, '').trim();
            if (cachedTimetable[shortName]) return cachedTimetable[shortName].includes(dayOfWeek);
            
            // 부분 일치 매칭 (예: "한식" 설정이 "한식기능사"에 적용되도록)
            for (const key of Object.keys(cachedTimetable)) {
                if (cleanName.includes(key) || key.includes(cleanName)) {
                    return cachedTimetable[key].includes(dayOfWeek);
                }
            }
            
            // 시간표가 아예 비어있으면 전체 허용, 시간표가 하나라도 설정되어 있다면 해당 없는 과목은 해당 요일 아님(false) 처리
            return Object.keys(cachedTimetable).length === 0;
        });

        if (allCourses.length > 0 && availableCourses.length === 0) {
            const msg = `${member.name}님, 이미 오늘 예정된 모든 수업에 출석하셨습니다.`;
            showStatus(msg, "orange");
            if (localStorage.getItem('kiosk_voice_enabled') !== 'false' && window.speakTTS) {
                speakTTS(msg, 'browser');
            }
            setTimeout(() => switchMode('home'), 2500);
            return;
        }

        const currentMins = new Date().getHours() * 60 + new Date().getMinutes();
        
        // 시간 제한 규칙 제거: 당일 수업은 시간에 구애받지 않고 출석 가능 (단, 지났으면 지각 체크)
        let validCourses = availableCourses;

        if (validCourses.length === 0) {
            // 이 시간에 가능한 수업이 없는 경우
            let msg = localStorage.getItem('kiosk_invalid_time_msg') || "{name}님, {time} 수업 시간 1시간 이내에만 출석이 가능합니다.";
            msg = msg.replace(/{name}/g, member.name || '');
            msg = msg.replace(/{time}/g, member.timeSlot || '예약된 시간');
            
            showStatus(msg, "red");
            if (localStorage.getItem('kiosk_voice_enabled') !== 'false' && localStorage.getItem('kiosk_invalid_time_voice_enabled') !== 'false' && window.speakTTS) {
                speakTTS(msg, 'browser');
            }
            return; 
        }

        let targetCourses = validCourses;
        if (validCourses.length > 1) {
            targetCourses = await promptMultipleCoursesVoice(validCourses, member.name);
            if (!targetCourses || targetCourses.length === 0) {
                showStatus("출석 처리가 취소되었습니다.", "orange");
                setTimeout(() => switchMode('home'), 2500);
                return;
            }
        }

        const today = todayStrForCheck;
        
        // 각각의 과정마다 개별적으로 출석(또는 지각) 기록을 생성
        let postSuccess = true;
        for (const tc of targetCourses) {
            let finalStatus = 'present';
            if (currentMins > tc.mins) finalStatus = 'late';
            
            const postRes = await fetch(getFetchUrl('attendance', true), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ memberId: member.id, date: today, status: finalStatus, course: tc.name })
            });
            
            if (!postRes.ok) postSuccess = false;
        }

        if (postSuccess) {
            showStatus(`${member.name}님, 등원 완료!`, "#3b82f6");
            showFaceOverlay(overridePhoto || member.photo, member.name);
            
            if (window.playLoginSound) window.playLoginSound();
            localStorage.setItem('sejong_attendance_sync', Date.now().toString());

            if (localStorage.getItem('kiosk_voice_enabled') !== 'false' && localStorage.getItem('kiosk_success_voice_enabled') !== 'false') {
                const mode = localStorage.getItem('kiosk_tts_mode') || 'browser';
                let ttsMsg = '';
                if (mode === 'browser') {
                    const template = localStorage.getItem('kiosk_tts_template') || '{name}님 등원 완료되었습니다.';
                    ttsMsg = template.replace(/{name}/g, member.name);
                } else if (mode === 'api') {
                    const template = localStorage.getItem('kiosk_tts_api_template') || '{name}님 등원 완료되었습니다.';
                    ttsMsg = template.replace(/{name}/g, member.name);
                } else if (mode === 'mp3') {
                    ttsMsg = '__MP3_SUCCESS__';
                }
                if (window.speakTTS) speakTTS(ttsMsg, mode);
            }
            
            // 거대한 성공 팝업 오버레이 추가
            const successOverlay = document.createElement('div');
            successOverlay.style.position = 'fixed';
            successOverlay.style.top = '0';
            successOverlay.style.left = '0';
            successOverlay.style.width = '100vw';
            successOverlay.style.height = '100vh';
            successOverlay.style.background = 'rgba(5, 150, 105, 0.95)'; // 진한 녹색 반투명
            successOverlay.style.zIndex = '99999';
            successOverlay.style.display = 'flex';
            successOverlay.style.flexDirection = 'column';
            successOverlay.style.alignItems = 'center';
            successOverlay.style.justifyContent = 'center';
            successOverlay.style.color = 'white';
            successOverlay.style.backdropFilter = 'blur(10px)';
            successOverlay.innerHTML = `
                <span class="material-icons" style="font-size: 150px; margin-bottom: 20px; animation: pop 0.5s ease-out;">check_circle</span>
                <h1 style="font-size: 5rem; font-weight: 900; margin: 0; text-shadow: 2px 2px 10px rgba(0,0,0,0.3);">출석 완료!</h1>
                <p style="font-size: 2.5rem; margin-top: 20px; font-weight: bold;">${member.name}님, 환영합니다.</p>
            `;
            document.body.appendChild(successOverlay);

            setTimeout(() => {
                if (successOverlay.parentNode) successOverlay.parentNode.removeChild(successOverlay);
                switchMode('home');
            }, 3000); // 3초 대기 후 홈으로
        }
    } catch (e) {
        console.error(e);
        showStatus("통신 장애!", "red");
    }
}

function addNum(num) {
    if (currentInput.length < 4) {
        currentInput += num;
        updateDisplay();
        if (currentInput.length === 4 && currentMode === 'number') {
            submitAttendance();
        }
    }
}
function clearNum() { currentInput = ""; updateDisplay(); }
function updateDisplay() { if (inputDisplay) inputDisplay.textContent = currentInput; }

let cameraHealthCheckInterval = null;
let lastVideoTime = 0;

async function startCamera() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        showStatus("보안 연결(HTTPS) 필요: 카메라를 활성화할 수 없습니다.", "red");
        console.error("navigator.mediaDevices is undefined. Are you using HTTP instead of HTTPS?");
        return;
    }
    if (stream && stream.active) return;
    
    try {
        const cameraId = localStorage.getItem('kiosk_camera_id');
        const constraints = { video: { width: 1280, height: 720, focusMode: { ideal: "continuous" } } };
        
        if (cameraId) {
            constraints.video.deviceId = { exact: cameraId };
        }
        
        stream = await navigator.mediaDevices.getUserMedia(constraints);
        if (video) {
            video.srcObject = stream;
            video.play().catch(e => console.warn("Video play failed:", e));
        }

        // 카메라 헬스체크 시작 (검은 화면 멈춤 복구용)
        if (cameraHealthCheckInterval) clearInterval(cameraHealthCheckInterval);
        lastVideoTime = -1;
        cameraHealthCheckInterval = setInterval(async () => {
            if (video && stream && currentMode !== 'home' && currentMode !== 'number') {
                if (video.currentTime === lastVideoTime && video.currentTime > 0) {
                    // 비디오가 멈췄거나 오류 상태
                    console.warn("Camera frozen detected! Restarting...");
                    stopCamera();
                    try {
                        stream = await navigator.mediaDevices.getUserMedia(constraints);
                        if (video) {
                            video.srcObject = stream;
                            video.play().catch(e => console.warn("Video play failed:", e));
                        }
                    } catch(e) { console.error("Camera recovery failed", e); }
                }
                lastVideoTime = video.currentTime;
            }
        }, 3000); // 3초마다 체크
    } catch (e) {
        console.error("Camera Error:", e);
        // Fallback if specific camera fails
        try {
            stream = await navigator.mediaDevices.getUserMedia({ video: { width: 1280, height: 720, focusMode: { ideal: "continuous" } } });
            if (video) {
                video.srcObject = stream;
                video.play().catch(e => console.warn("Video play failed:", e));
            }
        } catch(e2) {
            showStatus("카메라 에러", "red");
        }
    }
}

function stopCamera() {
    if (cameraHealthCheckInterval) {
        clearInterval(cameraHealthCheckInterval);
        cameraHealthCheckInterval = null;
    }
    if (stream) stream.getTracks().forEach(t => t.stop());
    if (video) video.srcObject = null;
}

function showFaceOverlay(url, name) {
    if (!url) return;
    const overlay = document.createElement('div');
    overlay.style = "position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); width: 320px; height: 320px; border-radius: 50%; border: 10px solid #4ade80; box-shadow: 0 0 100px rgba(74, 222, 128, 0.6); background: url(" + url + ") center/cover; z-index: 100; animation: popIn 0.5s;";
    const label = document.createElement('div');
    label.style = "position: absolute; bottom: -60px; left: 50%; transform: translateX(-50%); color: white; font-size: 2rem; font-weight: 900; white-space: nowrap; text-shadow: 0 4px 10px rgba(0,0,0,0.8);";
    label.textContent = name + "님 반가워요!";
    overlay.appendChild(label);
    const frame = document.querySelector('.camera-frame');
    if (frame) frame.appendChild(overlay);
    setTimeout(() => { if (overlay) overlay.remove(); }, 2500);
}

function showStatus(msg, color) { 
    if (statusMsg) { 
        statusMsg.textContent = msg; 
        statusMsg.style.color = color; 
    } 
    const scanStatusText = document.querySelector('#scanStatus span:nth-child(2)');
    if (scanStatusText) {
        scanStatusText.textContent = msg;
        scanStatusText.style.color = color;
    }

    // (거대하고 거슬리는 빨간색 팝업 박스 삭제됨)
}

function updateKioskTime() {
    const now = new Date();
    const timeStr = now.toTimeString().split(' ')[0];
    const dateStr = now.getFullYear() + '. ' + String(now.getMonth() + 1).padStart(2, '0') + '. ' + String(now.getDate()).padStart(2, '0');
    if (document.getElementById('homeTime')) document.getElementById('homeTime').textContent = timeStr;
    if (document.getElementById('homeDate')) document.getElementById('homeDate').textContent = dateStr;
}

// Launch
setInterval(updateKioskTime, 1000);
updateKioskTime();
document.addEventListener('DOMContentLoaded', () => { switchMode('home'); });



window.speakTTS = function(text, forceMode = null) {
    const mode = forceMode || localStorage.getItem('kiosk_tts_mode') || 'browser';
    
    if (mode === 'mp3' && text === '__MP3_SUCCESS__') {
        const mp3Index = localStorage.getItem('kiosk_tts_mp3') || '1';
        const audio = new Audio(`/audio/voice_${mp3Index}.mp3`);
        audio.play().catch(e => console.error("MP3 Play Error:", e));
        return;
    }

    if (mode === 'api' && text !== '__MP3_SUCCESS__') {
        // TODO: Call cloud API backend when implemented
        console.log("Cloud TTS API Mode - text to synthesize:", text);
    }

    // Fallback or explicit browser mode
    if (!window.speechSynthesis) return;
    
    // Stop any currently playing audio
    window.speechSynthesis.cancel();
    
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'ko-KR';
    
    const style = localStorage.getItem('kiosk_tts_style') || '1';
    let pitch = 1.0, rate = 1.0;
    switch(style) {
        case '1': pitch = 1.25; rate = 1.0; break;
        case '2': pitch = 1.2; rate = 1.1; break;
        case '3': pitch = 0.9; rate = 0.9; break;
        case '4': pitch = 1.3; rate = 1.3; break;
        case '5': pitch = 0.7; rate = 0.8; break;
        case '6': pitch = 1.8; rate = 1.1; break;
        case '7': pitch = 2.0; rate = 1.5; break;
        case '8': pitch = 0.5; rate = 0.85; break;
        case '9': pitch = 0.1; rate = 0.9; break;
        case '10': pitch = 1.1; rate = 0.95; break;
        case '11': pitch = 1.5; rate = 1.6; break;
        case '12': pitch = 1.6; rate = 0.7; break;
        case '13': pitch = 0.4; rate = 0.7; break;
        case '14': pitch = 0.8; rate = 1.2; break;
        case '15': pitch = 1.4; rate = 1.2; break;
        case '16': pitch = 1.0; rate = 1.15; break;
        case '17': pitch = 0.6; rate = 0.6; break;
        case '18': pitch = 1.1; rate = 0.8; break;
        case '19': pitch = 0.2; rate = 1.4; break;
        case '20': pitch = 1.7; rate = 1.2; break;
    }
    utterance.pitch = pitch;
    utterance.rate = rate;
    
    const voices = window.speechSynthesis.getVoices();
    const koVoice = voices.find(v => v.lang.includes('ko'));
    if (koVoice) utterance.voice = koVoice;
    
    window.speechSynthesis.speak(utterance);
};

window.playLoginSound = function() {
    const type = localStorage.getItem('kiosk_sound_type') || 'dingdong';
    if (type === 'none') return;
    
    if (type === 'custom') {
        const customData = localStorage.getItem('kiosk_custom_sound');
        if (customData) {
            const audio = new Audio(customData);
            audio.play().catch(e => console.log("Custom audio play blocked", e));
        }
        return;
    }
    
    try {
        const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        
        function playNote(freq, startTime, duration, vol=0.3, wave='sine') {
            const oscillator = audioCtx.createOscillator();
            const gainNode = audioCtx.createGain();
            oscillator.connect(gainNode);
            gainNode.connect(audioCtx.destination);
            
            oscillator.type = wave;
            oscillator.frequency.value = freq;
            
            gainNode.gain.setValueAtTime(0, startTime);
            gainNode.gain.linearRampToValueAtTime(vol, startTime + 0.05);
            gainNode.gain.exponentialRampToValueAtTime(0.01, startTime + duration);
            
            oscillator.start(startTime);
            oscillator.stop(startTime + duration);
        }

        const now = audioCtx.currentTime;
        if (type === 'dingdong') {
            playNote(659.25, now, 0.4); playNote(523.25, now + 0.3, 0.6); 
        } else if (type === 'chime') {
            playNote(523.25, now, 0.2); playNote(659.25, now + 0.1, 0.2); playNote(783.99, now + 0.2, 0.2); playNote(1046.50, now + 0.3, 0.5);
        } else if (type === 'beep') {
            playNote(1046.50, now, 0.15);
        } else if (type === 'mario') {
            playNote(987.77, now, 0.1, 0.2, 'square'); playNote(1318.51, now + 0.1, 0.4, 0.2, 'square');
        } else if (type === 'arcade1') {
            for(let i=0; i<5; i++) playNote(400 + i*100, now + i*0.05, 0.1, 0.2, 'square');
        } else if (type === 'arcade2') {
            playNote(300, now, 0.1, 0.2, 'sawtooth'); playNote(600, now+0.1, 0.2, 0.2, 'sawtooth');
        } else if (type === 'magic') {
            [523, 659, 783, 1046, 1318].forEach((f, i) => playNote(f, now + i*0.05, 0.3, 0.1, 'sine'));
        } else if (type === 'level_up') {
            playNote(523, now, 0.15); playNote(659, now+0.15, 0.15); playNote(783, now+0.3, 0.15); playNote(1046, now+0.45, 0.4);
        } else if (type === 'bell1') {
            playNote(880, now, 0.8, 0.4, 'sine');
        } else if (type === 'bell2') {
            playNote(880, now, 0.2, 0.3, 'sine'); playNote(880, now+0.25, 0.6, 0.3, 'sine');
        } else if (type === 'sci_fi') {
            playNote(2000, now, 0.05, 0.1, 'square'); playNote(2200, now+0.1, 0.05, 0.1, 'square'); playNote(2400, now+0.2, 0.1, 0.1, 'square');
        } else if (type === 'future_click') {
            playNote(3000, now, 0.02, 0.1, 'triangle');
        } else if (type === 'bubble') {
            const osc = audioCtx.createOscillator(); const gn = audioCtx.createGain();
            osc.connect(gn); gn.connect(audioCtx.destination);
            osc.frequency.setValueAtTime(200, now); osc.frequency.exponentialRampToValueAtTime(800, now+0.1);
            gn.gain.setValueAtTime(0.3, now); gn.gain.exponentialRampToValueAtTime(0.01, now+0.1);
            osc.start(now); osc.stop(now+0.1);
        } else if (type === 'laser') {
            const osc = audioCtx.createOscillator(); const gn = audioCtx.createGain();
            osc.connect(gn); gn.connect(audioCtx.destination); osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(1200, now); osc.frequency.exponentialRampToValueAtTime(100, now+0.2);
            gn.gain.setValueAtTime(0.2, now); gn.gain.exponentialRampToValueAtTime(0.01, now+0.2);
            osc.start(now); osc.stop(now+0.2);
        } else if (type === 'fanfare') {
            playNote(523, now, 0.1, 0.2, 'square'); playNote(523, now+0.15, 0.1, 0.2, 'square'); playNote(523, now+0.3, 0.1, 0.2, 'square'); playNote(880, now+0.45, 0.6, 0.2, 'square');
        } else if (type === 'drum_kick') {
            const osc = audioCtx.createOscillator(); const gn = audioCtx.createGain();
            osc.connect(gn); gn.connect(audioCtx.destination);
            osc.frequency.setValueAtTime(150, now); osc.frequency.exponentialRampToValueAtTime(0.01, now+0.2);
            gn.gain.setValueAtTime(0.5, now); gn.gain.exponentialRampToValueAtTime(0.01, now+0.2);
            osc.start(now); osc.stop(now+0.2);
        } else if (type === 'robot') {
            [400,300,500,200].forEach((f,i) => playNote(f, now+i*0.1, 0.1, 0.2, 'sawtooth'));
        } else if (type === 'bird') {
            const osc = audioCtx.createOscillator(); const gn = audioCtx.createGain();
            osc.connect(gn); gn.connect(audioCtx.destination);
            osc.frequency.setValueAtTime(2000, now); osc.frequency.linearRampToValueAtTime(3000, now+0.05); osc.frequency.linearRampToValueAtTime(2000, now+0.1);
            gn.gain.setValueAtTime(0, now); gn.gain.linearRampToValueAtTime(0.2, now+0.05); gn.gain.linearRampToValueAtTime(0, now+0.1);
            osc.start(now); osc.stop(now+0.1);
        } else if (type === 'coin2') {
            playNote(1200, now, 0.05, 0.2, 'square'); playNote(1600, now+0.05, 0.3, 0.2, 'square');
        } else if (type === 'trill') {
            for(let i=0; i<8; i++) playNote(i%2===0?800:1000, now+i*0.05, 0.05, 0.2);
        } else if (type === 'soft_pop') {
            playNote(400, now, 0.05, 0.1);
        } else if (type === 'warm_pad') {
            playNote(300, now, 1.0, 0.15, 'triangle'); playNote(380, now, 1.0, 0.15, 'triangle'); playNote(450, now, 1.0, 0.15, 'triangle');
        } else if (type === 'xylophone') {
            playNote(800, now, 0.1, 0.4, 'triangle');
        } else if (type === 'success2') {
            playNote(440, now, 0.15); playNote(554, now+0.15, 0.15); playNote(659, now+0.3, 0.4);
        }
    } catch(e) {
        console.log("Audio not supported or blocked");
    }
};

window.playMechSound = function(type) {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    const ctx = new AudioContext();
    const now = ctx.currentTime;
    
    const playOsc = (oscType, freq, time, dur, vol, volEnd=0) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = oscType;
        
        if (Array.isArray(freq)) {
            osc.frequency.setValueAtTime(freq[0], time);
            osc.frequency.exponentialRampToValueAtTime(freq[1], time + dur);
        } else {
            osc.frequency.setValueAtTime(freq, time);
        }
        
        gain.gain.setValueAtTime(vol, time);
        gain.gain.linearRampToValueAtTime(volEnd, time + dur);
        
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(time);
        osc.stop(time + dur);
    };

    switch(String(type)) {
        case '1': playOsc('sine', 800, now, 0.1, 1); break;
        case '2': playOsc('sawtooth', 150, now, 0.5, 0.5); break;
        case '3': 
            playOsc('square', 600, now, 0.1, 0.5);
            playOsc('square', 600, now+0.15, 0.1, 0.5);
            break;
        case '4': playOsc('sine', [800, 200], now, 0.4, 1); break;
        case '5': 
            playOsc('sine', 659.25, now, 0.15, 0.5);
            playOsc('sine', 622.25, now+0.15, 0.15, 0.5);
            playOsc('sine', 587.33, now+0.3, 0.15, 0.5);
            playOsc('sine', 554.37, now+0.45, 0.4, 0.5);
            break;
        case '6': playOsc('triangle', [100, 40], now, 0.2, 1); break;
        case '7': playOsc('sawtooth', [2000, 100], now, 0.3, 0.5); break;
        case '8': 
            playOsc('square', 800, now, 0.08, 0.5);
            playOsc('square', 800, now+0.12, 0.08, 0.5);
            playOsc('square', 800, now+0.24, 0.15, 0.5);
            break;
        case '9': 
            playOsc('square', 300, now, 0.15, 0.3);
            playOsc('square', 250, now+0.15, 0.15, 0.3);
            playOsc('square', 200, now+0.3, 0.4, 0.3);
            break;
        case '10': 
            playOsc('square', [4000, 100], now, 0.2, 0.2);
            playOsc('sawtooth', [3000, 50], now+0.05, 0.2, 0.2);
            break;
        case '11': playOsc('sine', 80, now, 0.6, 1); break;
        case '12': 
            playOsc('square', 1000, now, 0.05, 0.3);
            playOsc('sawtooth', 200, now+0.05, 0.05, 0.3);
            playOsc('square', 1500, now+0.1, 0.05, 0.3);
            playOsc('sine', 100, now+0.15, 0.05, 0.3);
            break;
        case '13': 
            playOsc('sine', 1200, now, 0.5, 0.5);
            playOsc('sine', 2400, now, 0.3, 0.2);
            break;
        case '14': 
            playOsc('sine', [400, 800], now, 0.3, 0.5, 0.5);
            playOsc('sine', [800, 400], now+0.3, 0.3, 0.5, 0);
            break;
        case '15': 
            playOsc('sawtooth', 150, now, 0.1, 0.5);
            playOsc('sawtooth', 100, now+0.1, 0.2, 0.5);
            break;
    }
};

window.speakTTS = function(text, mode = 'browser') {
    if (!text || !window.speechSynthesis) return;
    
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'ko-KR';
    
    const style = localStorage.getItem('kiosk_tts_style') || '1';
    let pitch = 1.0, rate = 1.0;
    switch(style) {
        case '1': pitch = 1.25; rate = 1.0; break;
        case '2': pitch = 1.2; rate = 1.1; break;
        case '3': pitch = 0.9; rate = 0.9; break;
        case '4': pitch = 1.3; rate = 1.3; break;
        case '5': pitch = 0.7; rate = 0.8; break;
        case '6': pitch = 1.8; rate = 1.1; break;
        case '7': pitch = 2.0; rate = 1.5; break;
        case '8': pitch = 0.5; rate = 0.85; break;
        case '9': pitch = 0.1; rate = 0.9; break;
        case '10': pitch = 1.1; rate = 0.95; break;
        case '11': pitch = 1.5; rate = 1.6; break;
        case '12': pitch = 1.6; rate = 0.7; break;
        case '13': pitch = 0.4; rate = 0.7; break;
        case '14': pitch = 0.8; rate = 1.2; break;
        case '15': pitch = 1.4; rate = 1.2; break;
        case '16': pitch = 1.0; rate = 1.15; break;
        case '17': pitch = 0.6; rate = 0.6; break;
        case '18': pitch = 1.1; rate = 0.8; break;
        case '19': pitch = 0.2; rate = 1.4; break;
        case '20': pitch = 1.7; rate = 1.2; break;
    }
    utterance.pitch = pitch;
    utterance.rate = rate;
    
    const voices = window.speechSynthesis.getVoices();
    const koVoice = voices.find(v => v.lang.includes('ko'));
    if (koVoice) utterance.voice = koVoice;
    
    window.speechSynthesis.speak(utterance);
};


// ---------------------------------------------------------
// Auto Registration Logic
// ---------------------------------------------------------

let registerProgress = 0;
let isRegistering = false;

let registeringPhone = "";

async function startFaceScan() {
    if (currentInput.length !== 4) {
        showStatus("먼저 뒷번호 4자리를 입력해주세요.", "red");
        return;
    }
    if (!modelsLoaded) {
        showStatus("AI 엔진 대기중... 잠시 후 다시 시도해주세요.", "orange");
        return;
    }
    
    // Check if already registered
    let members = cachedMembers;
    if (!members || members.length === 0) {
        try {
            const res = await fetch(getFetchUrl('members') + '&t=' + Date.now());
            const rawMembers = await res.json();
            members = Array.isArray(rawMembers) ? rawMembers.filter(m => !['delete', 'trash', 'hold', 'completed'].includes(m.status)) : [];
        } catch(e) {}
    }
    
    const member = members.find(m => m.phone && m.phone.replace(/-/g, '').endsWith(currentInput));

    if (!member) {
        showStatus("등록되지 않은 번호입니다.", "red");
        return;
    }

    if (member.faceDescriptor && member.faceDescriptor.length > 0 && member.photo) {
        showStatus(`${member.name}님은 이미 얼굴이 등록되어 있습니다.`, "orange");
        if (window.speakTTS && localStorage.getItem('kiosk_voice_enabled') !== 'false') {
            window.speakTTS(`${member.name}님은 이미 얼굴이 등록되어 있습니다.`, 'browser');
        }
        setTimeout(() => switchMode('home'), 2500);
        return;
    }

    registeringPhone = currentInput;
    switchMode('register_camera');
}

function stopAutoRegistrationLoop() {
    if (autoRegistrationInterval) {
        clearInterval(autoRegistrationInterval);
        autoRegistrationInterval = null;
    }
    registerProgress = 0;
    isRegistering = false;
    stopTrackingRenderer();
    clearCanvas();
    const overlayCanvas = document.getElementById('overlayCanvas');
    if (overlayCanvas) {
        const ctx = overlayCanvas.getContext('2d');
        ctx.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height);
    }
}

function drawHyperFocusUI(detection) {
    // 이제 통일된 drawFaceScannerUI를 사용합니다.
    drawFaceScannerUI(detection, registerProgress);
}

async function autoRegisterFace(prefetchedDetection) {
    isRegistering = true;
    trackingColor = '#3b82f6';
    trackingLabel = '등록 저장 중...';
    trackingProgress = 100;
    showStatus("초고속 얼굴 특징 추출 완료! 등록 중입니다...", "#3b82f6");
    
    // Shutter effect
    if (shutter) shutter.style.opacity = '0.8';
    setTimeout(() => { if (shutter) shutter.style.opacity = '0'; }, 80);

    try {
        const photoDataUrl = capturePrettyFrame();
        let detection = prefetchedDetection || null;

        if ((!detection || !detection.embedding) && humanEngine) {
            const res = await humanEngine.detect(video);
            detection = res && res.face && res.face.length > 0 ? res.face[0] : null;
        }

        // Use cached members instantly; fetch only if missing
        let member = cachedMembers.find(m => m.phone && m.phone.replace(/-/g, '').endsWith(registeringPhone));
        if (!member) {
            const res = await fetch(getFetchUrl('members') + '&t=' + Date.now());
            const rawMembers = await res.json();
            const INACTIVE = new Set(['delete', 'deleted', 'trash', 'hold', 'completed', '수료', '환불', '퇴원', '휴학', '삭제', '휴지통']);
            const list = Array.isArray(rawMembers)
                ? rawMembers.filter(m => !INACTIVE.has(String(m.status || '').trim().toLowerCase()))
                : [];
            cachedMembers = list;
            member = list.find(m => m.phone && m.phone.replace(/-/g, '').endsWith(registeringPhone));
        }

        if (!member) {
            showStatus("뒷번호 4자리와 일치하는 수강생 대장 회원이 없습니다.", "red");
            setTimeout(() => switchMode('home'), 2500);
            return;
        }

        if (!detection) {
            showStatus("얼굴이 명확히 인식되지 않았습니다. 정면을 다시 바라봐 주세요.", "red");
            isRegistering = false;
            registerProgress = 0;
            startAutoRegistrationLoop();
            return;
        }

        showStatus("신규 얼굴 데이터를 서버에 저장 중입니다...", "#059669");

        member.photo = photoDataUrl;
        member.faceDescriptor = Array.from(detection.embedding);

        await fetch(getFetchUrl('members', true), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(member)
        });

        // Update local descriptor index immediately so face attendance works right away!
        rebuildDescriptorIndex();

        // 등록 성공 오버레이
        const regSuccessOverlay = document.createElement('div');
        regSuccessOverlay.style.position = 'fixed';
        regSuccessOverlay.style.top = '0';
        regSuccessOverlay.style.left = '0';
        regSuccessOverlay.style.width = '100vw';
        regSuccessOverlay.style.height = '100vh';
        regSuccessOverlay.style.background = 'rgba(59, 130, 246, 0.95)';
        regSuccessOverlay.style.zIndex = '99999';
        regSuccessOverlay.style.display = 'flex';
        regSuccessOverlay.style.flexDirection = 'column';
        regSuccessOverlay.style.alignItems = 'center';
        regSuccessOverlay.style.justifyContent = 'center';
        regSuccessOverlay.style.color = 'white';
        regSuccessOverlay.style.backdropFilter = 'blur(10px)';
        regSuccessOverlay.innerHTML = `
            <span class="material-icons" style="font-size: 150px; margin-bottom: 20px; animation: pop 0.5s ease-out;">face</span>
            <h1 style="font-size: 5rem; font-weight: 900; margin: 0; text-shadow: 2px 2px 10px rgba(0,0,0,0.3);">얼굴 등록 완료!</h1>
            <p style="font-size: 2.5rem; margin-top: 20px; font-weight: bold;">${member.name}님의 얼굴이 성공적으로 학습되었습니다.</p>
            <p style="font-size: 1.5rem; margin-top: 10px;">이제 '얼굴 출석' 메뉴를 이용할 수 있습니다.</p>
        `;
        document.body.appendChild(regSuccessOverlay);

        setTimeout(() => {
            if (regSuccessOverlay.parentNode) regSuccessOverlay.parentNode.removeChild(regSuccessOverlay);
            switchMode('home');
        }, 2500);
    } catch (e) {
        console.error('Registration Error:', e);
        showStatus(`저장 오류! (${e.message || '통신 실패'})`, "red");
        setTimeout(() => switchMode('home'), 2500);
    }
}

let autoRegistrationInterval = null;
let isRegProcessing = false;

function startAutoRegistrationLoop() {
    if (autoRegistrationInterval) clearInterval(autoRegistrationInterval);
    isRegProcessing = false;
    registerProgress = 0;
    trackingProgress = 0;
    trackingColor = '#10b981';
    trackingLabel = '얼굴 추적 스캔 중...';
    startTrackingRenderer();

    let lastTick = performance.now();

    autoRegistrationInterval = setInterval(async () => {
        if (currentMode !== 'register_camera' || isRegistering || !video || video.paused || video.videoWidth === 0) return;
        if (isRegProcessing) return;

        isRegProcessing = true;
        const now = performance.now();
        const dt = Math.min(250, Math.max(20, now - lastTick));
        lastTick = now;

        try {
            if (!modelsLoaded || !humanEngine) {
                trackingLabel = '차세대 AI 엔진 준비 중...';
                return;
            }

            const result = await humanEngine.detect(video);
            const face = result && result.face && result.face.length > 0 ? result.face[0] : null;

            if (face && face.box) {
                targetBox = extractHumanBox(face);
                targetMesh = face.mesh || null;
                lastFaceSeenAt = performance.now();

                // Time-based progress finishes cleanly in ~0.9 seconds with 1024-d embedding ready!
                registerProgress = Math.min(100, registerProgress + (dt / 9));
                trackingProgress = registerProgress;
                trackingColor = registerProgress >= 85 ? '#0284c7' : '#10b981';
                trackingLabel = `얼굴 등록 스캔 ${Math.round(registerProgress)}%`;

                if (registerProgress >= 100 && face.embedding) {
                    stopAutoRegistrationLoop();
                    await autoRegisterFace(face);
                    return;
                }
            } else {
                targetBox = null;
                targetMesh = null;
                registerProgress = Math.max(0, registerProgress - (dt / 22));
                trackingProgress = registerProgress;
                trackingLabel = '정면을 바라봐 주세요';
            }
        } catch (e) {
            console.error("Auto registration loop error:", e);
        } finally {
            isRegProcessing = false;
        }
    }, 35);
}

// Ensure clearCanvas is available
function clearCanvas() {
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
}

// 부팅 시 AI 엔진 즉시 로드 (1초 대기 제거)
window.addEventListener('DOMContentLoaded', () => {
    loadFaceModels();
});
