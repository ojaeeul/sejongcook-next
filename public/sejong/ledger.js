
function getFetchUrl(endpoint, isPost = false) {
    const url = `/api/sejong/${endpoint}`;
    return isPost ? url : url + (url.includes('?') ? '&' : '?') + `t=${Date.now()}`;
}

const API_BASE = '/api/sejong';

let COURSE_SCHEDULES = {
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

// [데이터] 한국 주요 공휴일 명칭 맵 (2025-2027) - 전역 스코프
const KOREAN_HOLIDAYS_MAP = {
            "2025-01-01": "신정연휴",
            "2025-01-27": "임시공휴일",
            "2025-01-28": "설날 전날",
            "2025-01-29": "설날",
            "2025-01-30": "설날 다음날",
            "2025-03-01": "삼일절",
            "2025-03-03": "삼일절 대체 휴일",
            "2025-05-05": "부처님오신날; 어린이날",
            "2025-05-06": "부처님오신날 대체 휴일; 어린이날 대체 휴일",
            "2025-06-03": "대통령 선거일",
            "2025-06-06": "현충일",
            "2025-08-15": "광복절",
            "2025-10-03": "개천절",
            "2025-10-05": "추석 전날",
            "2025-10-06": "추석",
            "2025-10-07": "추석 다음날",
            "2025-10-08": "추석 대체 휴일",
            "2025-10-09": "한글날",
            "2025-12-25": "기독탄신일",
            "2026-01-01": "신정연휴",
            "2026-02-16": "설날 전날",
            "2026-02-17": "설날",
            "2026-02-18": "설날 다음날",
            "2026-03-01": "삼일절",
            "2026-03-02": "삼일절 대체 휴일",
            "2026-05-05": "어린이날",
            "2026-05-24": "부처님오신날",
            "2026-05-25": "부처님오신날 대체 휴일",
            "2026-06-03": "지방선거일",
            "2026-06-06": "현충일",
            "2026-07-17": "제헌절",
            "2026-08-15": "광복절",
            "2026-08-17": "광복절 대체 휴일",
            "2026-09-24": "추석 전날",
            "2026-09-25": "추석",
            "2026-09-26": "추석 다음날",
            "2026-10-03": "개천절",
            "2026-10-05": "개천절 대체 휴일",
            "2026-10-09": "한글날",
            "2026-12-25": "기독탄신일",
            "2027-01-01": "신정연휴",
            "2027-02-06": "설날 전날",
            "2027-02-07": "설날",
            "2027-02-08": "설날 다음날",
            "2027-02-09": "설날 대체 휴일",
            "2027-03-01": "삼일절",
            "2027-05-05": "어린이날",
            "2027-05-13": "부처님오신날",
            "2027-06-06": "현충일",
            "2027-07-17": "제헌절",
            "2027-08-15": "광복절",
            "2027-08-16": "광복절 대체 휴일",
            "2027-09-14": "추석 전날",
            "2027-09-15": "추석",
            "2027-09-16": "추석 다음날",
            "2027-10-03": "개천절",
            "2027-10-04": "개천절 대체 휴일",
            "2027-10-09": "한글날",
            "2027-10-11": "한글날 대체 휴일",
            "2027-12-25": "기독탄신일",
            "2027-12-27": "기독탄신일 대체 휴일",
            "2028-01-01": "신정연휴",
            "2028-01-26": "설날 전날",
            "2028-01-27": "설날",
            "2028-01-28": "설날 다음날",
            "2028-03-01": "삼일절",
            "2028-04-12": "국회의원 선거일",
            "2028-05-02": "부처님오신날",
            "2028-05-05": "어린이날",
            "2028-06-06": "현충일",
            "2028-07-17": "제헌절",
            "2028-08-15": "광복절",
            "2028-10-02": "추석 전날",
            "2028-10-03": "개천절; 추석",
            "2028-10-04": "추석 다음날",
            "2028-10-05": "추석 대체 휴일",
            "2028-10-09": "한글날",
            "2028-12-25": "기독탄신일",
            "2029-01-01": "신정연휴",
            "2029-02-12": "설날 전날",
            "2029-02-13": "설날",
            "2029-02-14": "설날 다음날",
            "2029-03-01": "삼일절",
            "2029-05-05": "어린이날",
            "2029-05-07": "어린이날 대체 휴일",
            "2029-05-20": "부처님오신날",
            "2029-05-21": "부처님오신날 대체 휴일",
            "2029-06-06": "현충일",
            "2029-07-17": "제헌절",
            "2029-08-15": "광복절",
            "2029-09-21": "추석 전날",
            "2029-09-22": "추석",
            "2029-09-23": "추석 다음날",
            "2029-09-24": "추석 대체 휴일",
            "2029-10-03": "개천절",
            "2029-10-09": "한글날",
            "2029-12-25": "기독탄신일",
            "2030-01-01": "신정연휴",
            "2030-02-02": "설날 전날",
            "2030-02-03": "설날",
            "2030-02-04": "설날 다음날",
            "2030-02-05": "설날 대체 휴일",
            "2030-03-01": "삼일절",
            "2030-04-03": "대통령 선거일",
            "2030-05-05": "어린이날",
            "2030-05-06": "어린이날 대체 휴일",
            "2030-05-09": "부처님오신날",
            "2030-06-06": "현충일",
            "2030-06-12": "지방선거일",
            "2030-07-17": "제헌절",
            "2030-08-15": "광복절",
            "2030-09-11": "추석 전날",
            "2030-09-12": "추석",
            "2030-09-13": "추석 다음날",
            "2030-10-03": "개천절",
            "2030-10-09": "한글날",
            "2030-12-25": "기독탄신일",
            "2031-01-01": "신정연휴",
            "2031-01-22": "설날 전날",
            "2031-01-23": "설날",
            "2031-01-24": "설날 다음날",
            "2031-03-01": "삼일절",
            "2031-03-03": "삼일절 대체 휴일",
            "2031-05-05": "어린이날",
            "2031-05-28": "부처님오신날",
            "2031-06-06": "현충일",
            "2031-07-17": "제헌절",
            "2031-08-15": "광복절",
            "2031-09-30": "추석 전날",
            "2031-10-01": "추석",
            "2031-10-02": "추석 다음날",
            "2031-10-03": "개천절",
            "2031-10-09": "한글날",
            "2031-12-25": "기독탄신일",
            "2032-01-01": "신정연휴",
            "2032-02-10": "설날 전날",
            "2032-02-11": "설날",
            "2032-02-12": "설날 다음날",
            "2032-03-01": "삼일절",
            "2032-04-14": "국회의원 선거일",
            "2032-05-05": "어린이날",
            "2032-05-16": "부처님오신날",
            "2032-05-17": "부처님오신날 대체 휴일",
            "2032-06-06": "현충일",
            "2032-07-17": "제헌절",
            "2032-08-15": "광복절",
            "2032-08-16": "광복절 대체 휴일",
            "2032-09-18": "추석 전날",
            "2032-09-19": "추석",
            "2032-09-20": "추석 다음날",
            "2032-09-21": "추석 대체 휴일",
            "2032-10-03": "개천절",
            "2032-10-04": "개천절 대체 휴일",
            "2032-10-09": "한글날",
            "2032-10-11": "한글날 대체 휴일",
            "2032-12-25": "기독탄신일",
            "2032-12-27": "기독탄신일 대체 휴일",
            "2033-01-01": "신정연휴",
            "2033-01-30": "설날 전날",
            "2033-01-31": "설날",
            "2033-02-01": "설날 다음날",
            "2033-02-02": "설날 대체 휴일",
            "2033-03-01": "삼일절",
            "2033-05-05": "어린이날",
            "2033-05-06": "부처님오신날",
            "2033-06-06": "현충일",
            "2033-07-17": "제헌절",
            "2033-08-15": "광복절",
            "2033-09-07": "추석 전날",
            "2033-09-08": "추석",
            "2033-09-09": "추석 다음날",
            "2033-10-03": "개천절",
            "2033-10-09": "한글날",
            "2033-10-10": "한글날 대체 휴일",
            "2033-12-25": "기독탄신일",
            "2033-12-26": "기독탄신일 대체 휴일",
            "2034-01-01": "신정연휴",
            "2034-02-18": "설날 전날",
            "2034-02-19": "설날",
            "2034-02-20": "설날 다음날",
            "2034-02-21": "설날 대체 휴일",
            "2034-03-01": "삼일절",
            "2034-05-05": "어린이날",
            "2034-05-25": "부처님오신날",
            "2034-06-06": "현충일",
            "2034-06-14": "지방선거일",
            "2034-07-17": "제헌절",
            "2034-08-15": "광복절",
            "2034-09-26": "추석 전날",
            "2034-09-27": "추석",
            "2034-09-28": "추석 다음날",
            "2034-10-03": "개천절",
            "2034-10-09": "한글날",
            "2034-12-25": "기독탄신일",
            "2035-01-01": "신정연휴",
            "2035-02-07": "설날 전날",
            "2035-02-08": "설날",
            "2035-02-09": "설날 다음날",
            "2035-03-01": "삼일절",
            "2035-04-04": "대통령 선거일",
            "2035-05-05": "어린이날",
            "2035-05-07": "어린이날 대체 휴일",
            "2035-05-15": "부처님오신날",
            "2035-06-06": "현충일",
            "2035-07-17": "제헌절",
            "2035-08-15": "광복절",
            "2035-09-15": "추석 전날",
            "2035-09-16": "추석",
            "2035-09-17": "추석 다음날",
            "2035-09-18": "추석 대체 휴일",
            "2035-10-03": "개천절",
            "2035-10-09": "한글날",
            "2035-12-25": "기독탄신일"
        };

let membersData = [];
let paymentsData = [];
let attendanceData = [];
let holidaysData = [];
let courseFees = {};

let attendanceByMember = {}; // Optimized lookup
window.targetMemberId = null;

window.updateMemberField = async function(memberId, field, value) {
    try {
        const m = membersData.find(m => String(m.id) === String(memberId));
        if (!m) return;
        m[field] = value;
        await fetch(getFetchUrl('members', true), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(m)
        });
    } catch(e) { console.error(e); }
};

window.updateMemberCourse = async function(memberId, index, value) {
    try {
        const m = membersData.find(m => String(m.id) === String(memberId));
        if (!m) return;
        const courses = (m.course || '').split(',').map(c => c.trim()).filter(Boolean);
        courses[index] = value;
        const newCourse = courses.filter(Boolean).join(', ');
        m.course = newCourse;
        await fetch(getFetchUrl('members', true), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(m)
        });
        renderLedger(); 
    } catch(e) { console.error(e); }
};

window.deleteMemberCourse = async function(memberId, index, courseName) {
    if(!confirm(`정말 '${courseName}' 과정을 휴지통으로 이동하시겠습니까?`)) return;
    try {
        const m = membersData.find(m => String(m.id) === String(memberId));
        if (!m) return;
        const courses = (m.course || '').split(',').map(c => c.trim()).filter(Boolean);
        if (!courses[index].includes('[삭제]')) {
            courses[index] = courses[index] + '[삭제]';
        }
        m.course = courses.join(', ');
        await fetch(getFetchUrl('members', true), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(m)
        });
        renderLedger(); 
    } catch(e) { console.error(e); }
};

window.moveToTrash = async function(memberId) {
    if(!confirm('정말 휴지통으로 이동하시겠습니까? (이동 시 수강생 대장을 제외한 모든 화면에서 숨김 처리됩니다)')) return;
    try {
        const m = membersData.find(m => String(m.id) === String(memberId));
        if (m) {
            m.status = 'trash';
            await fetch(getFetchUrl('members', true), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(m)
            });
            membersData = membersData.filter(md => String(md.id) !== String(memberId));
            renderLedger();
        }
    } catch(e) { console.error(e); }
};

window.handleTrashAction = async function(memberId, action) {
    if (!action) return;
    
    if (action === 'delete') {
        if (!confirm('정말 이 수강생을 데이터베이스에서 영구 삭제하시겠습니까? 이 작업은 되돌릴 수 없습니다.')) return;
        try {
            const url = getFetchUrl('members').includes('?') 
                ? getFetchUrl('members') + '&id=' + memberId 
                : getFetchUrl('members') + '?id=' + memberId;
            await fetch(url, { method: 'DELETE' });
            membersData = membersData.filter(md => String(md.id) !== String(memberId));
            renderLedger();
        } catch(e) { console.error(e); }
    } else {
        const statusMap = {
            'restore': 'active',
            'completed': 'completed'
        };
        const newStatus = statusMap[action];
        if (newStatus) {
            try {
                const m = membersData.find(m => String(m.id) === String(memberId));
                if (m) {
                    m.status = newStatus;
                    await fetch(getFetchUrl('members', true), {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(m)
                    });
                    membersData = membersData.filter(md => String(md.id) !== String(memberId));
                    renderLedger();
                }
            } catch(e) { console.error(e); }
        }
    }
};

let currentYear = parseInt(localStorage.getItem('sejong_ledger_currentYear')) || new Date().getFullYear();

document.addEventListener('DOMContentLoaded', () => {
    const params = new URLSearchParams(window.location.search);
    const targetId = params.get('memberId');
    const targetYear = params.get('year') || localStorage.getItem('sejong_ledger_currentYear') || new Date().getFullYear();
    currentYear = parseInt(targetYear);

    if (typeof initializeYearSelect === 'function') {
        initializeYearSelect(targetYear);
    }

    loadData(targetId, targetYear);
});

async function loadData(targetId) {
    const container = document.getElementById('ledgerTablesContainer');
    if (container) container.innerHTML = '<div style="padding:20px; text-align:center;">데이터를 불러오고 있습니다...</div>';

    try {
        const cacheBuster = `?t=${Date.now()}`;
        if(typeof window.loadCycleSettings === 'function') await window.loadCycleSettings();
        const [mRes, pRes, aRes, sRes, hRes, tRes] = await Promise.all([
            fetch(getFetchUrl('members')),
            fetch(getFetchUrl('payments')),
            fetch(getFetchUrl('attendance')),
            fetch(getFetchUrl('settings')),
            fetch(getFetchUrl('holidays')),
            fetch(getFetchUrl('timetable'))
        ]);

        if (!mRes.ok || !pRes.ok || !aRes.ok || !sRes.ok || !hRes.ok || !tRes.ok) {
            throw new Error('Failed to fetch data');
        }

        const rawMembers = await mRes.json();
        // Keep completed (`수료`) students visible in their completion year and earlier years (legal 3-5 yr retention)
        window.allRawMembers = Array.isArray(rawMembers) ? rawMembers.slice() : [];
        membersData = window.allRawMembers.filter(m => {
            if (typeof window.shouldShowMemberInYear === 'function') {
                return window.shouldShowMemberInYear(m, currentYear);
            }
            return !['delete', 'trash', 'hold', 'completed'].includes(m.status);
        });

        paymentsData = await pRes.json();
        attendanceData = await aRes.json();
        holidaysData = await hRes.json();
        const rawSettings = await sRes.json();
        const timetableData = await tRes.json();

        if (timetableData && Object.keys(timetableData).length > 0) {
            COURSE_SCHEDULES = { ...COURSE_SCHEDULES, ...timetableData };
            window.COURSE_SCHEDULES = COURSE_SCHEDULES;
        }

        const settings = Array.isArray(rawSettings) ? rawSettings[0] : rawSettings;
        if (!Array.isArray(paymentsData)) paymentsData = [];
        if (!Array.isArray(attendanceData)) attendanceData = [];

        if (settings && settings.courseFees) {
            courseFees = settings.courseFees;
        }

        processAttendanceData();

        if (targetId) window.targetMemberId = targetId;

        renderLedger();

    } catch (e) {
        console.error("Failed to load data", e);
        if (container) container.innerHTML = '<div style="padding:20px; color:red; text-align:center;">데이터 로드 중 오류가 발생했습니다.<br>' + e.message + '</div>';
    }
}

function processAttendanceData() {
    attendanceByMember = {};
    if (!Array.isArray(attendanceData)) return;

    const deduped = new Map();
    attendanceData.forEach(a => {
        if (!a.memberId || !a.date) return;
        const key = `${a.memberId}_${a.date}_${a.course || ''}`;
        deduped.set(key, a);
    });

    const cleanData = Array.from(deduped.values());

    cleanData.forEach(a => {
        if (!attendanceByMember[a.memberId]) attendanceByMember[a.memberId] = [];
        a.dateObj = new Date(a.date);
        a.yearNum = a.dateObj.getFullYear();
        a.monthNum = a.dateObj.getMonth() + 1;
        attendanceByMember[a.memberId].push(a);
    });

    for (let id in attendanceByMember) {
        attendanceByMember[id].sort((a, b) => a.dateObj - b.dateObj);
    }
}


// sheet.html과 동일한 수동 보정 데이터
const GLOBAL_DATA_ADJUSTMENTS = {};

// [신규] 과거의 잘못된 시뮬레이션 캐시(찌꺼기)를 한 번 지워주기 위한 로직
if (!localStorage.getItem('cache_cleared_v2')) {
    localStorage.removeItem('sejong_ledger_sync');
    localStorage.setItem('cache_cleared_v2', 'true');
}

function getLedgerMonthStats(memberId, targetYear, targetMonth, courseFilter = null) {
    const syncKey = `${memberId}_${targetYear}_${targetMonth}_${courseFilter || 'all'}`;
    let syncData = {};
    try {
        const parsed = JSON.parse(localStorage.getItem('sejong_ledger_sync') || '{}');
        syncData = window.ledgerSyncData || parsed || {};
    } catch(e) {
        syncData = {};
    }
    
    // 1. Check real milestone
    if (syncData && syncData[syncKey]) {
        const rawSync = syncData[syncKey];
        const days = Array.isArray(rawSync) ? rawSync : (typeof rawSync === 'number' ? [rawSync] : []);
        if (days.length > 0) {
            return { eighthDays: days, eighthMonth: targetMonth, isSimulated: false, hasAnyAttendance: true };
        }
    }

    const m = membersData.find(m => String(m.id) === String(memberId));
        if (typeof window.calculateRedBoxesForMonth === 'function') {
            const memberObj = membersData.find(m => String(m.id) === String(memberId));
            if (memberObj) {
                const result = window.calculateRedBoxesForMonth(memberObj, targetYear, targetMonth, attendanceData || [], courseFilter, window.GLOBAL_DATA_ADJUSTMENTS || {});
                if (result && result.allMilestones && result.allMilestones.length > 0) {
                    const monthMilestones = result.allMilestones.filter(ms => ms.year === targetYear && ms.month === targetMonth);
                    if (monthMilestones.length > 0) {
                        return { milestones: monthMilestones, hasAnyAttendance: result.hasAnyAttendance };
                    }
                }
                // fallback to old redDays logic
                if (result && result.redDays && result.redDays.length > 0) {
                    return { eighthDays: result.redDays, eighthMonth: targetMonth, isSimulated: result.isSimulated, hasAnyAttendance: result.hasAnyAttendance };
                }
            }
        }
    return { eighthDays: [], eighthMonth: targetMonth, isSimulated: false, hasAnyAttendance: false, milestones: [] };
}

function getAllLedgerMonthStats(memberId, year, month) {
    const member = membersData.find(m => String(m.id) === String(memberId));
    if (!member || !member.course) return [];

    let courses = member.course.split(',').map(c => c.trim()).filter(c => c && !c.includes('[삭제]')).map(c => c.replace(/\s+(수료|종료|변경)$/, '').split('(')[0].replace(/\s+(수료|종료|변경)$/, '').trim());
    const hasJeggwa = courses.some(c => c.includes('제과') && !c.includes('제과제빵'));
    const hasJeppang = courses.some(c => c.includes('제빵') && !c.includes('제과제빵'));
    if (hasJeggwa && hasJeppang) {
        courses = courses.filter(c => !c.includes('제과') && !c.includes('제빵'));
        courses.push('제과제빵기능사');
    }
    courses = [...new Set(courses)];

    const results = [];

    courses.forEach(courseName => {
        const stats = getLedgerMonthStats(memberId, year, month, courseName);
        
        // 수강료 규칙 적용 로직 (학생, 대학생, 일반 구분 및 일식/중식기능사 고정 금액)
        let calcFee = courseFees[courseName];
        if (member.type === '대학생' || member.type === 'college') {
            calcFee = courseFees[courseName + '_대학생'];
        } else if (member.type === 'student' || member.type === '학생') {
            if (courseName === '일식기능사' || courseName === '중식기능사') {
                calcFee = 300000;
            } else {
                calcFee = courseFees[courseName + '_학생'];
            }
        }
        if (calcFee === undefined || isNaN(calcFee)) {
            calcFee = courseFees[courseName] || courseFees['all'] || 0;
        }

        // User Request: 출석 날짜가 없는 수강생은 수강료예정일 표시하지 마시고, 출석이 1개라도 있으면 표시하세요.
        if (stats.hasAnyAttendance) {
            if (stats.milestones && stats.milestones.length > 0) {
                stats.milestones.forEach(ms => {
                    results.push({
                        course: courseName,
                        eighthDay: ms.day,
                        eighthMonth: ms.month,
                        isSimulated: !ms.isReal,
                        fee: calcFee
                    });
                });
            } else if (stats.eighthDays && stats.eighthDays.length > 0) {
                stats.eighthDays.forEach(day => {
                    results.push({
                        course: courseName,
                        eighthDay: day,
                        eighthMonth: stats.eighthMonth,
                        isSimulated: stats.isSimulated,
                        fee: calcFee
                    });
                });
            }
        }
    });

    return results;
}

function initializeYearSelect() {
    const select = document.getElementById('yearSelect');
    if (!select) return;
    select.innerHTML = '';
    const startYear = 2024;
    const endYear = 3000;
    for (let y = startYear; y <= endYear; y++) {
        const opt = document.createElement('option');
        opt.value = y; opt.textContent = `${y}년`;
        if (y === currentYear) opt.selected = true;
        select.appendChild(opt);
    }
    select.onchange = (e) => {
        currentYear = parseInt(e.target.value);
        localStorage.setItem('sejong_ledger_currentYear', currentYear);
        renderLedger();
    };
}

const COURSE_LIST = [
    '한식기능사', '양식기능사', '일식기능사', '중식기능사', '제과기능사',
    '제빵기능사', '제과제빵기능사', '복어기능사', '산업기사', '가정요리', '브런치', '기타'
];

const COURSE_CATEGORIES = {
    '조리과정': ['한식기능사', '양식기능사', '일식기능사', '중식기능사', '산업기사', '복어기능사'],
    '제과제빵과정': ['제과기능사', '제빵기능사', '제과제빵기능사'],
    '일반과정': ['가정요리', '브런치', '기타']
};

let activeCategory = '전체';
let currentFilterDate = '';

function renderLedger() {
    if (Array.isArray(window.allRawMembers) && typeof window.shouldShowMemberInYear === 'function') {
        membersData = window.allRawMembers.filter(m => window.shouldShowMemberInYear(m, currentYear));
    }
    const container = document.getElementById('ledgerTablesContainer');
    if (!container) return;
    container.innerHTML = '';

    const mainNavContainer = document.createElement('div');
    mainNavContainer.style.cssText = `display: flex; flex-direction: column; gap: 10px; margin-bottom: 20px;`;

    // --- Top Row: Aggregate Tabs (Total & Categories) ---
    const topRow = document.createElement('div');
    topRow.style.cssText = `display: flex; gap: 8px; overflow-x: auto; padding: 5px 0;`;
    const topTabs = ['전체', ...Object.keys(COURSE_CATEGORIES)];

    topTabs.forEach(cat => {
        const btn = document.createElement('button');
        btn.textContent = cat;
        const isActive = activeCategory === cat;
        btn.style.cssText = `
            padding: 8px 20px; border-radius: 6px; border: none; cursor: pointer; font-weight: 800; font-size: 0.95rem;
            background: ${isActive ? '#2563eb' : '#fff'};
            color: ${isActive ? '#fff' : '#1e293b'};
            box-shadow: 0 2px 5px rgba(0,0,0,0.1);
            border: 1.5px solid ${isActive ? '#2563eb' : '#cbd5e1'};
            white-space: nowrap;
            transition: all 0.2s;
        `;
        btn.onclick = () => { activeCategory = cat; renderLedger(); };
        topRow.appendChild(btn);
    });

    // --- Bottom Row: Individual Course Tabs ---
    const bottomRow = document.createElement('div');
    bottomRow.style.cssText = `display: flex; gap: 6px; overflow-x: auto; padding: 5px 0; border-top: 1px solid #e2e8f0; padding-top: 12px;`;

    ['전체', ...COURSE_LIST].forEach(course => {
        const btn = document.createElement('button');
        btn.textContent = course;
        const isActive = activeCategory === course;
        btn.style.cssText = `
            padding: 6px 12px; border-radius: 4px; border: none; cursor: pointer; font-weight: 700; font-size: 0.8rem;
            background: ${isActive ? '#475569' : '#f8fafc'};
            color: ${isActive ? '#fff' : '#64748b'};
            border: 1px solid ${isActive ? '#475569' : '#e2e8f0'};
            white-space: nowrap;
            transition: all 0.2s;
        `;
        btn.onclick = () => { activeCategory = course; renderLedger(); };
        bottomRow.appendChild(btn);
    });

    mainNavContainer.appendChild(bottomRow);
    container.appendChild(mainNavContainer);

    const filterByPeriod = (members) => {
        if (!currentFilterDate) {
            return members; // Show all if no date is picked
        }
        let startM, startD, endM, endD;
        if (currentFilterDate.includes('~')) {
            const parts = currentFilterDate.split('~').map(s => s.trim());
            startM = parseInt(parts[0].split('-')[1], 10);
            startD = parseInt(parts[0].split('-')[2], 10);
            endM = parseInt(parts[1].split('-')[1], 10);
            endD = parseInt(parts[1].split('-')[2], 10);
        } else {
            startM = parseInt(currentFilterDate.split('-')[1], 10);
            startD = parseInt(currentFilterDate.split('-')[2], 10);
            endM = startM;
            endD = startD;
        }

        return members.filter(m => {
            for (let month = 1; month <= 12; month++) {
                const schedules = getAllLedgerMonthStats(m.id, currentYear, month);
                const hasMatch = schedules.some(s => {
                    const sMonth = s.eighthMonth || month;
                    let isMatch = false;

                    if (currentFilterDate.includes('~')) {
                        const sVal = sMonth * 100 + s.eighthDay;
                        const startVal = startM * 100 + startD;
                        const endVal = endM * 100 + endD;
                        if (sVal >= startVal && sVal <= endVal) isMatch = true;
                    } else {
                        if (sMonth === startM && s.eighthDay === startD) isMatch = true;
                    }

                    if (!isMatch) return false;

                    const isPaid = paymentsData.some(p =>
                        String(p.memberId) === String(m.id) &&
                        String(p.year) === String(currentYear) &&
                        String(p.month) === String(month) &&
                        p.status === 'paid' &&
                        (p.course.includes(s.course) || s.course.includes(p.course))
                    );

                    return !isPaid;
                });
                if (hasMatch) return true;
            }
            return false;
        });
    };

    // Case 1: Individual Course
    if (COURSE_LIST.includes(activeCategory)) {
        const courseName = activeCategory;
        let filteredMembers = membersData.filter(m => {
            if (courseName === '기타') {
                if (!m.course) return true; // Members with no course are '기타'
                const cList = m.course.split(',').map(c => c.trim()).filter(c => c && !c.includes('[삭제]'));
                if (cList.length === 0) return true;
                return !COURSE_LIST.filter(cl => cl !== '기타').some(cl => cList.some(c => c.includes(cl)));
            }
            if (!m.course) return false;
            const cList = m.course.split(',').map(c => c.trim()).filter(c => c && !c.includes('[삭제]'));
            return cList.some(c => {
                if (courseName === '제과기능사' || courseName === '제빵기능사') {
                    return c.includes(courseName) && !c.includes('제과제빵기능사');
                }
                return c.includes(courseName);
            });
        }).sort((a, b) => (a.name || '').localeCompare(b.name || ''));

        filteredMembers = filterByPeriod(filteredMembers);
        renderCourseSection(container, courseName, filteredMembers);

    }
    // Case 2: Total
    else if (activeCategory === '전체') {
        let allMembers = membersData.filter(m => m.course).sort((a, b) => (a.name || '').localeCompare(b.name || ''));
        allMembers = filterByPeriod(allMembers);
        renderUnifiedTable(container, "전체 수강생", allMembers);
    }
    // Case 3: Category
    else {
        const courses = COURSE_CATEGORIES[activeCategory];
        let categoryMembers = [];
        
        courses.forEach(courseName => {
            let filteredMembers = membersData.filter(m => {
                if (courseName === '기타') {
                    if (!m.course) return true;
                    const cList = m.course.split(',').map(c => c.trim()).filter(c => c && !c.includes('[삭제]'));
                    if (cList.length === 0) return true;
                    return !COURSE_LIST.filter(cl => cl !== '기타').some(cl => cList.some(c => c.includes(cl)));
                }
                return m.course && m.course.includes(courseName);
            }).sort((a, b) => (a.name || '').localeCompare(b.name || ''));

            filteredMembers = filterByPeriod(filteredMembers);
            if (filteredMembers.length > 0) {
                // To avoid duplicate students in the badge panel if they take multiple courses in the same category
                // we'll just push them and let renderMonthlyRedBoxPanel's inner loop handle it
                // Actually, renderMonthlyRedBoxPanel iterates courses by itself if courseScope='all'.
                // So if we just deduplicate members and call renderMonthlyRedBoxPanel with 'all', it will count all courses!
                filteredMembers.forEach(m => {
                    if (!categoryMembers.some(cm => cm.id === m.id)) {
                        categoryMembers.push(m);
                    }
                });
            }
        });

        courses.forEach(courseName => {
            let filteredMembers = membersData.filter(m => {
                if (courseName === '기타') {
                    if (!m.course) return true;
                    const cList = m.course.split(',').map(c => c.trim()).filter(c => c && !c.includes('[삭제]'));
                    if (cList.length === 0) return true;
                    return !COURSE_LIST.filter(cl => cl !== '기타').some(cl => cList.some(c => c.includes(cl)));
                }
                return m.course && m.course.includes(courseName);
            }).sort((a, b) => (a.name || '').localeCompare(b.name || ''));

            filteredMembers = filterByPeriod(filteredMembers);
            if (filteredMembers.length > 0) {
                renderCourseSection(container, courseName, filteredMembers);
            }
        });
    }

    // Always check for "Other" members (if any) if in "Total" view
    const otherMembers = membersData.filter(m => {
        if (!m.course) return true;
        const cList = m.course.split(',').map(c => c.trim()).filter(c => c && !c.includes('[삭제]'));
        if (cList.length === 0) return true;
        return !COURSE_LIST.filter(cl => cl !== '기타').some(cl => cList.some(c => c.includes(cl)));
    }).sort((a, b) => (a.name || '').localeCompare(b.name || ''));

    const filteredOthers = filterByPeriod(otherMembers);
    if (activeCategory === '전체' && filteredOthers.length > 0) {
        renderOtherMembersTable(container, filteredOthers);
    }
}

function renderCourseSection(container, courseName, members) {
    renderTable(container, courseName, members, `course-${courseName}`);
}

function renderUnifiedTable(container, title, members) {
    renderTable(container, title, members, 'unified-table');
}

function renderOtherMembersTable(container, members) {
    renderTable(container, "기타 수강생", members, 'other-members-table', true);
}

function renderTable(container, title, members, id) {
    const getDisplayCourses = (mCourseStr) => {
        let baseCourses = (mCourseStr || '').split(',').map(c => c.trim()).filter(c => c && !c.includes('[삭제]'));
        if (activeCategory === '전체') return baseCourses;
        
        if (activeCategory === '기타') {
            const standardList = COURSE_LIST.filter(cl => cl !== '기타');
            return baseCourses.filter(c => !standardList.some(cl => c.includes(cl)));
        }
        
        if (typeof COURSE_LIST !== 'undefined' && COURSE_LIST.includes(activeCategory)) {
            return baseCourses.filter(c => {
                if (activeCategory === '제과기능사' || activeCategory === '제빵기능사') {
                    return c.includes(activeCategory) && !c.includes('제과제빵기능사');
                }
                return c.includes(activeCategory);
            });
        }
        
        if (typeof COURSE_CATEGORIES !== 'undefined' && COURSE_CATEGORIES[activeCategory]) {
            const catCourses = COURSE_CATEGORIES[activeCategory];
            return baseCourses.filter(c => catCourses.some(cat => c.includes(cat)));
        }
        
        return baseCourses;
    };
    const section = document.createElement('div');
    section.id = id;
    section.style.cssText = `margin-bottom: 40px;`;

    const monthCounts = {1:0, 2:0, 3:0, 4:0, 5:0, 6:0, 7:0, 8:0, 9:0, 10:0, 11:0, 12:0};
    const blueCounts = {1:0, 2:0, 3:0, 4:0, 5:0, 6:0, 7:0, 8:0, 9:0, 10:0, 11:0, 12:0};
    
    members.forEach(m => {
        for (let month = 1; month <= 12; month++) {
            const schedules = getAllLedgerMonthStats(m.id, currentYear, month);
            let hasAnyPaid = false;
            
            schedules.forEach(s => {
                if (!s.isSimulated && s.eighthDay && !isNaN(parseInt(s.eighthDay)) && Number(s.eighthDay) > 0) {
                    const isPaid = (typeof paymentsData !== 'undefined' ? paymentsData : window.paymentsData || []).some(p =>
                        String(p.memberId) === String(m.id) &&
                        String(p.year) === String(currentYear) &&
                        String(p.month) === String(month) &&
                        p.status === 'paid' &&
                        (!p.course || p.course === 'null' || p.course === 'undefined' || p.course === '' || !s.course || p.course.includes(s.course) || s.course.includes(p.course))
                    );

                    if (isPaid) {
                        hasAnyPaid = true;
                    } else {
                        monthCounts[month]++;
                    }
                }
            });
            
            if (hasAnyPaid) {
                blueCounts[month]++;
            }
        }
    });

    let html = `
        <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 3px solid #0f172a; margin-bottom: 12px; padding: 10px 0;">
            <h2 style="margin: 0; font-size: 1.4rem; font-weight: 900;">${title} (${members.length}명)</h2>
            <div style="display: flex; align-items: center; gap: 10px;">
                <label style="font-size: 0.8rem; font-weight: 700;">결재 일정 필터:</label>
                <input type="text" id="dateFilter-${id}" value="${currentFilterDate}" placeholder="날짜 범위 (드래그)" style="padding: 3px 6px; border-radius: 4px; border: 1px solid #cbd5e1; font-weight: 700; font-size: 0.8rem; cursor: pointer; width: 180px;">
            </div>
        </div>
        <div style="overflow-x: auto; border: 1.5px solid #0f172a; border-radius: 4px; background: #fff;">
            <table style="width: 100%; border-collapse: collapse; table-layout: fixed; font-family: 'Noto Sans KR', sans-serif;">
                <colgroup>
                    <col style="width: 35px;"><!-- NO -->
                    <col style="width: 105px;"><!-- 회원정보/과정 -->
                    ${Array.from({ length: 24 }, () => `<col style="width: calc((100% - 140px - 60px) / 24);">`).join('')}<!-- 12월 x 예/실 -->
                    <col style="width: 60px;"><!-- 비고 -->
                </colgroup>
                <thead>
                    <tr style="background: #f8fafc; border-bottom: 1.5px solid #0f172a;">
                        <th rowspan="2" style="border-right: 1.5px solid #0f172a; font-size: 0.75rem;">NO</th>
                        <th rowspan="2" style="border-right: 1.5px solid #0f172a; font-size: 0.75rem; text-align: left; padding: 10px 5px;">회원정보/과정</th>
                        ${Array.from({ length: 12 }, (_, i) => {
                            const month = i + 1;
                            const rCount = monthCounts[month];
                            const bCount = blueCounts[month];
                            let contentHtml = '';
                            if (rCount > 0 || bCount > 0) {
                                contentHtml = `
                                    <div style="display:flex; justify-content:center; align-items:center; gap:2px;">
                                        ${rCount > 0 ? `<span style="background:#ef4444; color:white; border-radius:10px; padding:1px 4px; font-size:0.6rem; min-width:12px; text-align:center;">${rCount}</span>` : `<span style="visibility:hidden; padding:1px 4px; font-size:0.6rem; min-width:12px;">0</span>`}
                                        <span style="font-size:0.75rem; font-weight:800;">${month}월</span>
                                        ${bCount > 0 ? `<span style="background:#2563eb; color:white; border-radius:10px; padding:1px 4px; font-size:0.6rem; min-width:12px; text-align:center;">${bCount}</span>` : `<span style="visibility:hidden; padding:1px 4px; font-size:0.6rem; min-width:12px;">0</span>`}
                                    </div>
                                `;
                            } else {
                                contentHtml = `<span style="font-size:0.75rem; font-weight:800;">${month}월</span>`;
                            }
                            return `<th colspan="2" style="border-right: 1.5px solid #0f172a; border-bottom: 1px solid #cbd5e1; padding: 2px;">${contentHtml}</th>`;
                        }).join('')}
                        <th rowspan="2" style="font-size: 0.75rem;">비고</th>
                    </tr>
                    <tr style="background: #f8fafc; border-bottom: 1.5px solid #0f172a;">
                        ${Array.from({ length: 12 }, () => `<th style="font-size: 0.65rem; border-right: 1px dotted #cbd5e1;">예</th><th style="font-size: 0.65rem; border-right: 1.5px solid #0f172a;">실</th>`).join('')}
                    </tr>
                </thead>
                <tbody>
    `;

    members.forEach((m, idx) => {
        const isTarget = window.targetMemberId && String(m.id) === String(window.targetMemberId);
        const rowId = `row-${id}-${m.id}`;
        html += `<tr id="${rowId}" style="border-bottom: 1px solid #0f172a; ${isTarget ? 'background: #fffbeb;' : ''}">
            <td style="text-align: center; font-weight: 700; border-right: 1.5px solid #0f172a;">${idx + 1}</td>
            <td style="padding: 6px 4px; border-right: 1.5px solid #0f172a; width: 105px; max-width: 105px; overflow: hidden;">
                <div style="display: flex; align-items: center; gap: 2px;">
                    ${window.currentFilter === 'trash' ? 
                       `<select onchange="handleTrashAction('${m.id}', this.value); this.value='';" style="padding:1px; font-size:0.6rem; border:1px solid #cbd5e1; border-radius:2px; max-width:50px;">
                          <option value="" disabled selected>선택</option>
                          <option value="restore">복귀</option>
                          <option value="delete">영구삭제</option>
                          <option value="completed">수료생</option>
                       </select>` :
                       `<span onclick="moveToTrash('${m.id}')" style="cursor: pointer; color: #ef4444; font-size: 0.8rem; display: flex; align-items: center;" title="휴지통으로 이동"><span class="material-icons" style="font-size: 0.8rem;">delete</span></span>`
                    }
                    <span style="font-weight: 900; font-size: 0.85rem; color: ${(!m.age || isNaN(parseInt(m.age)) || parseInt(m.age) >= 20) ? '#15803d' : '#000'};">${m.name || ''}</span>
                </div>
                    <span style="font-size: 0.7rem; color: #64748b;">${m.phone || ''}</span>
                </div>
                <div style="margin-top: 4px; display: flex; flex-direction: column; gap: 2px;">
                    ${(() => {
                        const allCourses = (m.course || '').split(',').map(c => c.trim());
                        const courses = getDisplayCourses(m.course);
                        const htmlParts = [];
                        let activeCount = 0;
                        allCourses.forEach((c, originalIdx) => {
                            if (!courses.includes(c)) return;
                            if (!c || c.includes('[삭제]')) return;
                            activeCount++;
                            htmlParts.push(`
                                <div style="display: flex; align-items: center; gap: 2px;">
                                    <span onclick="deleteMemberCourse('${m.id}', ${originalIdx}, '${c}')" style="cursor: pointer; color: #ef4444; display: flex; align-items: center;" title="과정 삭제"><span class="material-icons" style="font-size: 0.75rem;">delete</span></span>
                                    <span onclick="openEditConfirmModal('${m.id}')" title="클릭하여 과정 수정" style="cursor: pointer; font-size: 0.6rem; color: #1d4ed8; background: #eff6ff; border: 1px solid transparent; border-radius: 2px; padding: 1px 3px; display: inline-block; max-width: 80px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" onmouseover="this.style.border='1px solid #bfdbfe'; this.style.background='#dbeafe'" onmouseout="this.style.border='1px solid transparent'; this.style.background='#eff6ff'">${c}</span>
                                </div>
                            `);
                        });
                        
                        // Add empty input at the end for adding new courses via modal
                        htmlParts.push(`
                            <div style="display: flex; align-items: center; gap: 2px;">
                                <span style="visibility: hidden; display: flex; align-items: center;"><span class="material-icons" style="font-size: 0.75rem;">delete</span></span>
                                <span onclick="openEditConfirmModal('${m.id}')" style="cursor: pointer; font-size: 0.6rem; color: #94a3b8; background: #f8fafc; border: 1px dashed #cbd5e1; border-radius: 2px; padding: 1px 3px; display: inline-block;">+ 과정 추가</span>
                            </div>
                        `);
                        return htmlParts.join('');
                    })()}
                </div>
            </td>`;

        const allMonthsSchedules = [];
        const courseLatestRealMonth = {};

        for (let month = 1; month <= 12; month++) {
            let schedules = getAllLedgerMonthStats(m.id, currentYear, month);
            allMonthsSchedules.push(schedules);
            
            schedules.forEach(s => {
                if (!s.isSimulated && s.eighthDay && !isNaN(parseInt(s.eighthDay)) && Number(s.eighthDay) > 0) {
                    if (!courseLatestRealMonth[s.course] || courseLatestRealMonth[s.course] < month) {
                        courseLatestRealMonth[s.course] = month;
                    }
                }
            });
        }

        const coursesFoundSimulated = new Set();
        
        allMonthsSchedules.forEach((schedules, idx) => {
            const month = idx + 1;

            if (currentFilterDate) {
                let startM, startD, endM, endD;
                if (currentFilterDate.includes('~')) {
                    const parts = currentFilterDate.split('~').map(s => s.trim());
                    startM = parseInt(parts[0].split('-')[1], 10);
                    startD = parseInt(parts[0].split('-')[2], 10);
                    endM = parseInt(parts[1].split('-')[1], 10);
                    endD = parseInt(parts[1].split('-')[2], 10);
                } else {
                    startM = parseInt(currentFilterDate.split('-')[1], 10);
                    startD = parseInt(currentFilterDate.split('-')[2], 10);
                    endM = startM;
                    endD = startD;
                }

                schedules = schedules.filter(s => {
                    const sMonth = s.eighthMonth || month;
                    let isMatch = false;

                    if (currentFilterDate.includes('~')) {
                        const sVal = sMonth * 100 + s.eighthDay;
                        const startVal = startM * 100 + startD;
                        const endVal = endM * 100 + endD;
                        if (sVal >= startVal && sVal <= endVal) isMatch = true;
                    } else {
                        if (sMonth === startM && s.eighthDay === startD) isMatch = true;
                    }

                    if (!isMatch) return false;

                    const isPaid = paymentsData.some(p =>
                        String(p.memberId) === String(m.id) &&
                        String(p.year) === String(currentYear) &&
                        String(p.month) === String(month) &&
                        p.status === 'paid' &&
                        (!p.course || p.course === 'null' || p.course === 'undefined' || p.course === '' || !s.course || p.course.includes(s.course) || s.course.includes(p.course))
                    );

                    return !isPaid;
                });
            }

            const paid = paymentsData.filter(p => String(p.memberId) === String(m.id) && String(p.year) === String(currentYear) && String(p.month) === String(month) && p.status === 'paid');

            let expectedHTML = schedules
                .filter(s => {
                    if (!s.eighthDay || isNaN(parseInt(s.eighthDay)) || Number(s.eighthDay) <= 0) return false;
                    
                    if (s.isSimulated) {
                        if (courseLatestRealMonth[s.course] && month <= courseLatestRealMonth[s.course]) {
                            return false;
                        }
                        if (coursesFoundSimulated.has(s.course)) return false;
                        coursesFoundSimulated.add(s.course);
                    }
                    return true;
                })
                .map(s => {
                    const dayText = `${s.eighthDay}일`;
                    const feeColor = s.isSimulated ? '#3b82f6' : '#d946ef';
                    const dateColor = s.isSimulated ? '#3b82f6' : '#ff0000';
                    return `
                    <div style="font-size: 0.65rem; font-weight: 800; display: flex; flex-direction: column; gap: 2px; align-items: center; margin-bottom: 4px;">
                        <div style="color: ${dateColor};">${dayText}</div>
                        <div style="font-size: 0.6rem; color: ${feeColor};">${s.fee / 10000}만</div>
                        <div style="font-size: 0.55rem; color: #64748b; font-weight: 600; line-height: 1;">${(s.course || '').replace('기능사', '')}</div>
                    </div>
                `}).join('');

            let uniquePaid = [...paid];
            // 문제은행(null)과 특정 과정이 동시에 있다면 중복 표기를 막기 위해 특정 과정을 남기거나 묶어줌
            // 여기서는 단순히 '실' 항목이 여러 개 생기는 걸 방지하기 위해 필터링
            if (uniquePaid.length > 1 && uniquePaid.some(up => !up.course || up.course === 'null' || up.course === 'undefined' || up.course === '')) {
                uniquePaid = uniquePaid.filter(up => up.course && up.course !== 'null' && up.course !== 'undefined' && up.course !== '');
                if (uniquePaid.length === 0) uniquePaid = [paid[0]]; // 다 필터링되면 첫번째 유지
            }

            let actualHTML = uniquePaid.map(p => `
                <div style="font-size: 0.65rem; font-weight: 900; display: flex; flex-direction: column; gap: 2px; align-items: center; margin-bottom: 4px;">
                    <div>${new Date(p.updatedAt).getDate()}일</div>
                    <div style="font-size: 0.6rem; color: #059669;">${p.amount / 10000}만</div>
                    ${p.course && p.course !== 'null' && p.course !== 'undefined' ? `<div style="font-size: 0.55rem; color: #64748b; font-weight: 600; line-height: 1;">${p.course.replace('기능사', '')}</div>` : ''}
                </div>
            `).join('');

            html += `<td style="text-align: center; border-right: 1px dotted #cbd5e1; padding: 4px;">${expectedHTML}</td>
                     <td style="text-align: center; border-right: 1.5px solid #0f172a; padding: 4px;">${actualHTML}</td>`;
        });
        html += `<td></td></tr>`;
    });

    html += `</tbody></table></div>`;
    section.innerHTML = html;
    container.appendChild(section);

    // Initialize Flatpickr for this table's date input
    if (typeof flatpickr !== 'undefined') {
        flatpickr(`#dateFilter-${id}`, {
            mode: "range",
            locale: "ko",
            dateFormat: "Y-m-d",
            maxRange: 7, // User requested 1~7 days
            onChange: function (selectedDates, dateStr) {
                if (selectedDates.length === 2) {
                    currentFilterDate = dateStr;
                    renderLedger();
                }
            },
            onClose: function (selectedDates, dateStr) {
                currentFilterDate = dateStr;
                renderLedger();
            }
        });
    }

    if (window.targetMemberId) {
        setTimeout(() => {
            const el = document.getElementById(`row-${id}-${window.targetMemberId}`);
            if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 800);
    }
}

window.toggleNavSub = function (el) { el.classList.toggle('active'); el.nextElementSibling?.classList.toggle('show'); };
window.loadExamView = function (key) { window.location.href = `index.html?viewExam=${key}`; };

// [신규 - 즉각 동기화] 다른 탭에서 예정일이 변경되면 즉시 반영
window.addEventListener('storage', (e) => {
    if (e.key === 'sejong_ledger_sync' || e.key === 'sejong_timetable_sync' || e.key === 'sejong_attendance_sync') {
        loadData(window.targetMemberId, currentYear);
    }
});

// ====== LEDGER MODAL ADDITIONS ======
let editModal = null;
let editForm = null;

function initEditModal() {
    editModal = document.getElementById('editStudentModal');
    editForm = document.getElementById('editStudentForm');
    if (editForm) {
        editForm.addEventListener('submit', handleEditSubmit);
    }
}

let targetMemberIdForEdit = null;
function openEditConfirmModal(memberId) {
    const modal = document.getElementById('editConfirmModal');
    targetMemberIdForEdit = memberId;
    if (modal) {
        const member = membersData.find(m => m.id === memberId);
        const titleEl = document.getElementById('editConfirmTitle');
        if (titleEl && member) {
            titleEl.textContent = `${member.name} 학생의 정보를 수정하시겠습니까?`;
        }
        modal.style.display = 'flex';
        modal.classList.remove('hidden');
    }
}
function closeEditConfirmModal() {
    const modal = document.getElementById('editConfirmModal');
    targetMemberIdForEdit = null;
    if (modal) {
        modal.style.display = 'none';
        modal.classList.add('hidden');
    }
}

document.addEventListener('DOMContentLoaded', () => {
    initEditModal();
    const yesBtn = document.getElementById('editConfirmYesBtn');
    if (yesBtn) {
        yesBtn.addEventListener('click', function () {
            if (targetMemberIdForEdit) {
                openEditModal(targetMemberIdForEdit);
                closeEditConfirmModal();
            }
        });
    }
});

function openEditModal(memberId) {
    const member = membersData.find(m => m.id === memberId);
    if (!member) return;

    if (editForm) {
        editForm.id.value = member.id;
        editForm.registeredDate.value = member.registeredDate || '';
        editForm.name.value = member.name || '';
        editForm.resident_num.value = member.resident_num || '';
        editForm.address.value = member.address || '';
        editForm.address_detail.value = member.address_detail || '';
        editForm.phone.value = member.phone || '';
        editForm.phone_guardian.value = member.phone_guardian || '';
        
        // Parse Start Date (20YY-MM-DD)
        if (member.start_date) {
            const parts = member.start_date.split('-');
            if (parts.length === 3) {
                editForm.start_yy.value = parts[0].length === 4 ? parts[0].slice(2) : parts[0];
                editForm.start_mm.value = parts[1];
                editForm.start_dd.value = parts[2];
            }
        } else {
            editForm.start_yy.value = '';
            editForm.start_mm.value = '';
            editForm.start_dd.value = '';
        }

        // Handle Multiple Courses
        const courseContainer = document.getElementById('edit_course_container');
        if (courseContainer) {
            courseContainer.innerHTML = ''; // Clear previous
            const courses = (member.course || '').split(',');
            let hasCourse = false;
            courses.forEach(c => {
                if (c.trim()) {
                    addCourseInput(c);
                    hasCourse = true;
                }
            });
            if (!hasCourse) addCourseInput('');
        }

        // Handle Remarks Type
        const type = member.type === 'student' ? 'student' : 'general';
        const remarkSelect = document.getElementById('edit_remark_type');
        if (remarkSelect) {
            remarkSelect.value = type;
            remarkSelect.dispatchEvent(new Event('change')); // Trigger toggle
        }

        // Split remarks or just load existing fields if they exist
        editForm.school.value = member.school || '';
        editForm.grade.value = member.grade || '';
        editForm.job.value = member.job || '';
        editForm.notes.value = member.notes || '';
    }

    if (editModal) {
        editModal.style.display = 'flex';
        editModal.classList.remove('hidden');
    }
}

function closeEditModal() {
    if (editModal) {
        editModal.style.display = 'none';
        editModal.classList.add('hidden');
    }
}

function addCourseInput(value = '') {
    const container = document.getElementById('edit_course_container');
    if (!container) return;

    let courseName = '';
    let courseTime = '';

    // Parse '과정명(시간)' format
    const match = value.match(/(.*?)(?:\((.*?)\))?$/);
    if (match) {
        courseName = match[1] ? match[1].trim() : '';
        courseTime = match[2] ? match[2].trim() : '';
    }

    const div = document.createElement('div');
    div.className = 'course-input-row';
    div.style.cssText = 'display: flex; gap: 5px; margin-bottom: 5px;';

    const courseSelect = document.createElement('select');
    courseSelect.className = 'course-edit-name full-width p-8 border-light rounded';
    courseSelect.style.flex = '2';

    const courses = ['', '한식기능사', '양식기능사', '일식기능사', '중식기능사', '제과기능사', '제빵기능사', '제과제빵기능사', '복어기능사', '산업기사', '가정요리', '브런치'];
    courses.forEach(c => {
        const option = document.createElement('option');
        option.value = c;
        option.textContent = c || '과정 선택';
        if (c === courseName) option.selected = true;
        courseSelect.appendChild(option);
    });

    if (courseName && !courses.includes(courseName)) {
        const option = document.createElement('option');
        option.value = courseName;
        option.textContent = courseName;
        option.selected = true;
        courseSelect.appendChild(option);
    }

    const timeSelect = document.createElement('select');
    timeSelect.className = 'course-edit-time full-width p-8 border-light rounded';
    timeSelect.style.flex = '1';

    const times = ['', '10:00', '12:00', '17:00', '19:00'];
    const timeLabels = { '10:00': '오전 10:00', '12:00': '오전 12:00', '17:00': '오후 05:00', '19:00': '오후 07:00' };
    times.forEach(t => {
        const option = document.createElement('option');
        option.value = t;
        option.textContent = t ? timeLabels[t] || t : '시간 선택';
        if (t === courseTime) option.selected = true;
        timeSelect.appendChild(option);
    });

    if (courseTime && !times.includes(courseTime)) {
        const option = document.createElement('option');
        option.value = courseTime;
        option.textContent = courseTime;
        option.selected = true;
        timeSelect.appendChild(option);
    }

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.textContent = '-';
    delBtn.style.cssText = 'padding: 0 15px; cursor: pointer; background: #ff4444; color: white; border: none; border-radius: 4px; font-weight: bold; font-size: 1.2rem;';
    delBtn.onclick = () => {
        div.remove();
    };

    div.appendChild(courseSelect);
    div.appendChild(timeSelect);
    div.appendChild(delBtn);

    container.appendChild(div);
}
function removeCourseInput(btn) { btn.parentElement.remove(); }

async function handleEditSubmit(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const data = Object.fromEntries(fd.entries());

    // Combine course items for 'course' field
    const courseRows = document.querySelectorAll('#edit_course_container .course-input-row');
    const courseValues = Array.from(courseRows)
        .map(row => {
            const name = row.querySelector('.course-edit-name')?.value.trim();
            const time = row.querySelector('.course-edit-time')?.value.trim();
            if (name && time) return `${name}(${time})`;
            if (name) return name;
            return '';
        })
        .filter(v => v !== '');

    // --- Automatic Merging Exception Logic ---
    const jevaIdx = courseValues.findIndex(v => v.startsWith('제과기능사('));
    const jepangIdx = courseValues.findIndex(v => v.startsWith('제빵기능사('));

    if (jevaIdx !== -1 && jepangIdx !== -1) {
        const jevaStr = courseValues[jevaIdx];
        const jepangStr = courseValues[jepangIdx];

        const jevaTime = jevaStr.match(/\(([^)]+)\)/)?.[1] || '';
        const jepangTime = jepangStr.match(/\(([^)]+)\)/)?.[1] || '';

        const mergedTime = jevaTime === jepangTime ? jevaTime : `${jevaTime},${jepangTime}`;
        const newEntry = `제과제빵기능사(${mergedTime})`;

        if (jevaIdx > jepangIdx) {
            courseValues.splice(jevaIdx, 1);
            courseValues.splice(jepangIdx, 1, newEntry);
        } else {
            courseValues.splice(jepangIdx, 1);
            courseValues.splice(jevaIdx, 1, newEntry);
        }
    }
    // ------------------------------------------

    data.course = courseValues.join(', ');

    // Extract timeSlot from course strings
    const extractedTimes = [];
    courseValues.forEach(c => {
        const match = c.match(/\(([^)]+)\)/);
        if (match && match[1]) {
            extractedTimes.push(match[1]);
        }
    });
    data.timeSlot = extractedTimes.join(',');

    if (data.course_item) delete data.course_item;

    // Combine Start Date
    const yy = data.start_yy || '';
    const mm = data.start_mm || '';
    const dd = data.start_dd || '';
    if (yy && mm && dd) {
        data.start_date = `20${yy}-${mm}-${dd}`;
    } else {
        data.start_date = '';
    }
    delete data.start_yy;
    delete data.start_mm;
    delete data.start_dd;

    // Handle Remarks Type and Cleanup
    const selectedType = document.getElementById('edit_remark_type').value;
    data.type = selectedType;

    if (selectedType === 'student') {
        data.job = '';
    } else {
        data.school = '';
        data.grade = '';
    }

    // ------------------------------------------
    // Data Preservation Logic: Merge new data into existing member object 
    // to ensure no fields (like memo, status, etc.) are lost.
    const existingMember = membersData.find(m => m.id === data.id);
    let finalData = data;

    if (existingMember) {
        // Merge: form data takes precedence
        finalData = { ...existingMember, ...data };
    }
    // ------------------------------------------

    try {
        const res = await fetch(getFetchUrl('members', true), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(finalData)
        });
        const result = await res.json();
        if (result.success !== false) {
            closeEditModal();
            const idx = membersData.findIndex(m => m.id === finalData.id);
            if(idx !== -1) membersData[idx] = finalData;
            renderLedger(); 
        } else {
            alert("수정 실패");
        }
    } catch (err) {
        console.error(err);
        alert("통신 오류");
    }
}

function toggleEditMemberType() {
    const type = document.getElementById('edit_remark_type').value;
    const studentFields = document.getElementById('edit_student_fields');
    const generalFields = document.getElementById('edit_general_fields');
    if (type === 'student') {
        studentFields.classList.remove('hidden');
        generalFields.classList.add('hidden');
        document.querySelector('#editStudentForm select[name="job"]').value = '';
    } else {
        studentFields.classList.add('hidden');
        generalFields.classList.remove('hidden');
        document.querySelector('#editStudentForm input[name="school"]').value = '';
        document.querySelector('#editStudentForm input[name="grade"]').value = '';
    }
}

function openDaumPostcode(targetId) {
    if (typeof daum !== 'undefined' && daum.Postcode) {
        new daum.Postcode({
            oncomplete: function(data) {
                document.getElementById(targetId).value = data.roadAddress || data.jibunAddress;
                const detail = document.querySelector('input[name="address_detail"]');
                if (detail) detail.focus();
            }
        }).open();
    } else {
        alert("카카오 우편번호 서비스를 불러올 수 없습니다. 다시 시도해주세요.");
    }
}
window.openEditConfirmModal = openEditConfirmModal;
window.closeEditConfirmModal = closeEditConfirmModal;
window.openEditModal = openEditModal;
window.closeEditModal = closeEditModal;
window.addCourseInput = addCourseInput;
window.removeCourseInput = removeCourseInput;
window.toggleEditMemberType = toggleEditMemberType;
window.openDaumPostcode = openDaumPostcode;
