
function getFetchUrl(endpoint, isPost = false) {
    const url = `/api/sejong/${endpoint}`;
    return isPost ? url : url + (url.includes('?') ? '&' : '?') + `t=${Date.now()}`;
}

const API_BASE = '/api/sejong';

let allMembers = [];
let members = [];
let showingTrash = false;
let uniqueCourses = [];
let uniqueYears = [];

document.addEventListener('DOMContentLoaded', () => {
    fetchMembers();

    // Event listeners for filters
    const nameInput = document.getElementById('phoneSearchInput');
    const categoryFilter = document.getElementById('categoryFilter');
    const courseFilter = document.getElementById('courseFilter');
    const yearFilter = document.getElementById('yearFilter');
    const monthFilter = document.getElementById('monthFilter');
    const dayFilter = document.getElementById('dayFilter');

    [nameInput, categoryFilter, courseFilter, yearFilter, monthFilter, dayFilter].forEach(el => {
        if (el) el.addEventListener('input', () => renderPhonebook());
    });
});

async function fetchMembers() {
    try {
        const [resMembers, resArchive] = await Promise.all([
            fetch(getFetchUrl('members')),
            fetch(getFetchUrl('phonebook-archive')).catch(() => null),
        ]);
        const liveMembers = await resMembers.json();
        let archivedMembers = [];
        if (resArchive && resArchive.ok) {
            const parsed = await resArchive.json();
            if (Array.isArray(parsed)) archivedMembers = parsed;
        }

        // Merge live members + permanently deleted archived contacts (live wins on same id)
        const mergedMap = new Map();
        archivedMembers.forEach(a => {
            if (a && a.id && a.name) mergedMap.set(String(a.id), { ...a, __archived: true });
        });
        (Array.isArray(liveMembers) ? liveMembers : []).forEach(m => {
            if (m && m.id && m.name) mergedMap.set(String(m.id), { ...m, __archived: false });
        });
        allMembers = Array.from(mergedMap.values());

        // Phonebook ALWAYS preserves phone numbers even if completed / closed / trash / deleted
        if (showingTrash) {
            members = allMembers.filter(m => {
                const st = String(m.status || '').trim().toLowerCase();
                return st === 'trash' || st === 'delete' || st === 'deleted' || st === '삭제' || st === '휴지통' || m.__archived;
            });
        } else {
            members = allMembers.slice();
        }

        // Extract unique courses and years (strip trailing 수료/종료/변경 tag for filter list)
        const courseSet = new Set();
        const yearSet = new Set();

        members.forEach(m => {
            if (m.course) {
                m.course.split(',').forEach(c => {
                    const clean = c.trim().replace(/\s+(수료|종료|변경)$/, '').trim();
                    if (clean) courseSet.add(clean);
                });
            }
            if (m.registeredDate) {
                const year = m.registeredDate.substring(0, 4);
                if (year && year.length === 4) yearSet.add(year);
            }
        });

        uniqueCourses = Array.from(courseSet).sort();
        uniqueYears = Array.from(yearSet).sort((a, b) => b - a); // Descending

        populateFilters();
        renderPhonebook();
    } catch (err) {
        console.error('Fetch error:', err);
        const container = document.getElementById('phonebookPageLeft') || document.getElementById('phonebookContainer');
        if (container) container.innerHTML = '<div style="color:red; text-align:center;">데이터를 불러오지 못했습니다.</div>';
    }
}

async function savePhonebookRecord(memberObj) {
    const endpoint = memberObj && memberObj.__archived ? 'phonebook-archive' : 'members';
    const payload = { ...memberObj };
    delete payload.__archived;
    const res = await fetch(getFetchUrl(endpoint, true), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    });
    if (!res.ok) throw new Error('Save failed: ' + res.status);
    return res;
}

function getMemberStatusBadgeHtml(m) {
    const st = String(m.status || '').trim().toLowerCase();
    if (st === 'completed' || st === '수료') return '<span class="pb-status-pill st-completed">수료</span>';
    if (st === '종강') return '<span class="pb-status-pill st-closed">종강</span>';
    if (st === 'hold' || st === '휴학') return '<span class="pb-status-pill st-hold">휴학</span>';
    if (m.__archived || st === '삭제' || st === 'delete' || st === 'deleted') return '<span class="pb-status-pill st-trash">삭제</span>';
    if (st === 'trash' || st === '휴지통') return '<span class="pb-status-pill st-trash">휴지통</span>';
    return '';
}

function parseCourseItemStatus(rawCourse) {
    const trimmed = String(rawCourse || '').trim();
    const match = trimmed.match(/^(.*?)\s+(수료|종료|변경)$/);
    if (match) return { base: match[1].trim(), status: match[2] };
    return { base: trimmed, status: '수강중' };
}

window.updatePhonebookCourseStatus = async function(memberId, courseIndex, newStatus) {
    const m = allMembers.find(item => String(item.id) === String(memberId));
    if (!m) return;

    const list = String(m.course || '')
        .split(',')
        .map(s => s.trim())
        .filter(Boolean);
    if (courseIndex < 0 || courseIndex >= list.length) return;

    const parsed = parseCourseItemStatus(list[courseIndex]);
    let updatedItem = parsed.base;

    if (newStatus === '수료' || newStatus === '종료') {
        const confirmed = confirm(
            `'${m.name}' 수강생의 '${parsed.base}' 과정을 '${newStatus}' 상태로 표시하시겠습니까?\n\n※ 이 표시(${newStatus})는 전화번호부에서만 구분 표시되며, 수료생 보관함이나 휴지통으로 이동되지 않습니다.`
        );
        if (!confirmed) {
            renderPage(); // revert dropdown selection
            return;
        }
        updatedItem = `${parsed.base} ${newStatus}`;
    } else if (newStatus === '변경') {
        const renamed = prompt(
            `'${parsed.base}' 과정을 어떤 과정으로 변경하시겠습니까?\n(그대로 확인 시 '${parsed.base} 변경'으로 표시됩니다)`,
            parsed.base
        );
        if (renamed === null) {
            renderPage(); // revert dropdown selection
            return;
        }
        const trimmedNew = renamed.trim();
        updatedItem = trimmedNew && trimmedNew !== parsed.base ? `${trimmedNew} 변경` : `${parsed.base} 변경`;
    } else {
        if (parsed.status !== '수강중') {
            const confirmed = confirm(
                `'${m.name}' 수강생의 '${parsed.base}' 과정을 '수강중'으로 되돌리시겠습니까?`
            );
            if (!confirmed) {
                renderPage(); // revert dropdown selection
                return;
            }
        }
        updatedItem = parsed.base;
    }

    list[courseIndex] = updatedItem;
    m.course = list.join(', ');

    try {
        await savePhonebookRecord(m);
        renderPage();
    } catch (e) {
        console.error(e);
        alert('과정 상태 저장에 실패했습니다.');
        renderPage();
    }
};

function populateFilters() {
    const cf = document.getElementById('courseFilter');
    const yf = document.getElementById('yearFilter');

    if (cf) {
        const existingValues = new Set();
        Array.from(cf.options).forEach(opt => existingValues.add(opt.value));
        
        uniqueCourses.forEach(c => {
            if (!existingValues.has(c) && c !== '') {
                const opt = document.createElement('option');
                opt.value = c;
                opt.textContent = c;
                cf.appendChild(opt);
            }
        });
    }

    if (yf) {
        uniqueYears.forEach(y => {
            const opt = document.createElement('option');
            opt.value = y;
            opt.textContent = y + '년';
            yf.appendChild(opt);
        });
    }
}

function getChosung(name) {
    if (!name) return '?';
    const chosungs = ['ㄱ', 'ㄲ', 'ㄴ', 'ㄷ', 'ㄸ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅃ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅉ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];
    const charCode = name.charCodeAt(0) - 44032;
    if (charCode < 0 || charCode > 11171) return name.charAt(0).toUpperCase();
    return chosungs[Math.floor(charCode / 588)];
}

let currentChosung = 'ㄱ';
let currentPage = 0;
const ITEMS_PER_PAGE = 24;
const ALL_CHOSUNGS = ['ㄱ', 'ㄴ', 'ㄷ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅅ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ', '기타'];
let currentGrouped = {};

function renderPhonebook() {
    const nameTerm = document.getElementById('phoneSearchInput')?.value.toLowerCase() || '';
    const categoryTerm = document.getElementById('categoryFilter')?.value || '';
    const courseTerm = document.getElementById('courseFilter')?.value || '';
    const yearTerm = document.getElementById('yearFilter')?.value || '';
    const monthTerm = document.getElementById('monthFilter')?.value || '';
    const dayTerm = document.getElementById('dayFilter')?.value || '';

    const filtered = members.filter(m => {
        const nameMatch = m.name.toLowerCase().includes(nameTerm) || (m.phone && m.phone.replace(/-/g, '').includes(nameTerm));
        let courseMatch = true;
        
        if (categoryTerm) {
            const cookingCourses = ['한식기능사', '양식기능사', '가정요리', '브런치', '일식기능사', '복어기능사', '취미요리', '쿠킹클래스', '산업기사'];
            const bakingCourses = ['제과제빵기능사', '제빵기능사', '제과기능사', '케익디자이너', '베이킹 원데이', '제과제빵'];
            
            let categoryMatched = false;
            if (m.course) {
                if (categoryTerm === '조리과정') {
                    categoryMatched = cookingCourses.some(c => m.course.includes(c));
                } else if (categoryTerm === '제과제빵') {
                    categoryMatched = bakingCourses.some(c => m.course.includes(c));
                } else {
                    categoryMatched = m.course.includes(categoryTerm);
                }
            }
            if (!categoryMatched) courseMatch = false;
        }

        if (courseTerm && (!m.course || !m.course.includes(courseTerm))) courseMatch = false;
        
        const yearMatch = !yearTerm || (m.registeredDate && m.registeredDate.startsWith(yearTerm));
        
        let monthMatch = true;
        let dayMatch = true;
        if (m.registeredDate && m.registeredDate.length >= 10) {
            const parts = m.registeredDate.split('-');
            if (parts.length >= 3) {
                if (monthTerm && parts[1] !== monthTerm) monthMatch = false;
                if (dayTerm && parts[2] !== dayTerm) dayMatch = false;
            } else {
                if (monthTerm || dayTerm) monthMatch = false;
            }
        } else {
            if (monthTerm || dayTerm) monthMatch = false;
        }

        return nameMatch && courseMatch && yearMatch && monthMatch && dayMatch;
    });

    // Reset grouping
    currentGrouped = {};
    ALL_CHOSUNGS.forEach(cs => currentGrouped[cs] = []);

    filtered.sort((a, b) => a.name.localeCompare(b.name, 'ko')).forEach(m => {
        let cs = getChosung(m.name);
        if (!ALL_CHOSUNGS.includes(cs)) cs = '기타';
        currentGrouped[cs].push(m);
    });

    // Find the first chosung that has members if searching
    if (nameTerm || courseTerm || yearTerm || monthTerm || dayTerm) {
        const firstWithData = ALL_CHOSUNGS.find(cs => currentGrouped[cs].length > 0);
        if (firstWithData) {
            currentChosung = firstWithData;
            currentPage = 0;
        }
    } else {
        // If empty group selected naturally, that's fine, but if we just loaded, stay on ㄱ
        if (!currentGrouped[currentChosung] && currentGrouped['ㄱ']) {
            currentChosung = 'ㄱ';
            currentPage = 0;
        }
    }

    renderTabs();
    renderPage();
}

function renderTabs() {
    const tabsContainer = document.getElementById('indexTabs');
    if (!tabsContainer) return;
    
    tabsContainer.innerHTML = '';
    
    // Colorful tab palette based on the user's reference image
    const tabColors = [
        { bg: '#f97316', text: '#ffffff' }, // Orange
        { bg: '#facc15', text: '#334155' }, // Yellow
        { bg: '#22c55e', text: '#ffffff' }, // Green
        { bg: '#a855f7', text: '#ffffff' }, // Purple
        { bg: '#ec4899', text: '#ffffff' }  // Pink
    ];
    
    ALL_CHOSUNGS.forEach((cs, index) => {
        const count = currentGrouped[cs]?.length || 0;
        const colorObj = tabColors[index % tabColors.length];

        const tab = document.createElement('div');
        tab.className = `index-tab ${cs === currentChosung ? 'active' : ''}`;
        tab.style.setProperty('--tab-bg', colorObj.bg);
        tab.style.setProperty('--tab-text', colorObj.text);

        tab.innerHTML = `${cs} <span style="font-size:0.65rem; opacity:0.8; display:block;">${count > 0 ? count : ''}</span>`;
        tab.onclick = () => {
            currentChosung = cs;
            currentPage = 0;
            renderTabs();
            renderPage();
        };
        tabsContainer.appendChild(tab);
    });
}

function renderPage() {
    const leftPage = document.getElementById('phonebookPageLeft');
    const rightPage = document.getElementById('phonebookPageRight');
    if (!leftPage || !rightPage) return;
    
    const items = currentGrouped[currentChosung] || [];
    const totalPages = Math.ceil(items.length / ITEMS_PER_PAGE) || 1;
    if (currentPage >= totalPages) currentPage = totalPages - 1;
    if (currentPage < 0) currentPage = 0;
    
    const startIdx = currentPage * ITEMS_PER_PAGE;
    const pageItems = items.slice(startIdx, startIdx + ITEMS_PER_PAGE);

    // Split items for left and right pages
    const leftItems = pageItems.slice(0, 12);
    const rightItems = pageItems.slice(12, 24);

    function buildPageHTML(pageItems, isLeft) {
        let html = `
            <div class="page-header" style="position: static; margin-bottom: 15px; border-bottom: 3px solid #3b82f6;">
                <h2 class="page-title">${isLeft ? currentChosung : ''}</h2>
            </div>
            <div class="phone-card-list" style="flex:1;">
        `;

        if (pageItems.length === 0 && isLeft && items.length === 0) {
            html += `<div style="text-align:center; padding:50px; color:#94a3b8; font-size:1rem; margin-top:50px;">해당 초성에 수강생이 없습니다.</div>`;
        }

        pageItems.forEach(m => {
            const coursesStr = m.course || '';
            const courseList = coursesStr ? coursesStr.split(',').map(s => s.trim()).filter(Boolean) : [];
            const courseBadges = courseList.length > 0 ? courseList.map((rawC, cIdx) => {
                const { status: cStatus } = parseCourseItemStatus(rawC);
                const statusClass = cStatus === '수료' ? 'status-completed'
                    : (cStatus === '종료' ? 'status-closed'
                    : (cStatus === '변경' ? 'status-changed' : ''));
                const safeText = rawC.replace(/[<>&]/g, '');
                return `
                    <div class="course-badge ${statusClass}" onclick="event.stopPropagation();">
                        <span style="flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;" title="${safeText}">${safeText}</span>
                        <select class="course-status-select" title="과정 상태 변경" onclick="event.stopPropagation();" onchange="updatePhonebookCourseStatus('${m.id}', ${cIdx}, this.value)">
                            <option value="수강중" ${cStatus === '수강중' ? 'selected' : ''}>수강중</option>
                            <option value="변경" ${cStatus === '변경' ? 'selected' : ''}>변경</option>
                            <option value="수료" ${cStatus === '수료' ? 'selected' : ''}>수료</option>
                            <option value="종료" ${cStatus === '종료' ? 'selected' : ''}>종료</option>
                        </select>
                    </div>
                `;
            }).join('') : '<span style="color:#cbd5e1; font-size:0.65rem;">-</span>';
            const statusPillHtml = getMemberStatusBadgeHtml(m);

            const getPhoneButtons = (phone, courseName) => {
                if (!phone) return '';
                return `
                    <div class="card-actions" style="gap: 2px; margin-left: 2px;">
                        <button class="action-icon-btn call" onclick="window.location.href='tel:${phone}'" title="전화 걸기" style="width: 14px; height: 14px;">
                            <i class="material-icons" style="font-size: 9px;">call</i>
                        </button>
                        <button class="action-icon-btn sms" onclick="window.location.href='sms:${phone}'" title="문자 보내기" style="width: 14px; height: 14px;">
                            <i class="material-icons" style="font-size: 9px;">chat_bubble</i>
                        </button>
                    </div>
                `;
            };

            const regDateText = m.registeredDate ? m.registeredDate.replace(/-/g, '.') : '';

            html += `
                <div class="phone-card" style="display: flex; align-items: stretch; justify-content: flex-start; padding: 4px 0; min-height: 44px; height: auto; border-bottom: 1px dashed #e2e8f0;">
                    
                    <!-- Left Column: Name, Status Pill & Reg Date -->
                    <div style="width: 86px; display: flex; flex-direction: column; justify-content: center; border-right: 1px solid #e2e8f0; padding: 2px 6px; flex-shrink: 0; box-sizing: border-box;">
                        <div style="display: flex; align-items: center; gap: 3px; flex-wrap: wrap;">
                            <span class="member-name" style="font-size: 0.78rem; line-height: 1.15; min-width: 0;">${m.name}</span>
                            ${statusPillHtml}
                        </div>
                        <span class="member-reg-date" style="margin-top: 2px; font-size: 0.6rem; line-height: 1;">${regDateText}</span>
                    </div>
                    
                    <!-- Middle Column: Contact Info (wide enough so call/sms buttons never overlap courses) -->
                    <div style="width: 174px; flex-shrink: 0; display: flex; flex-direction: column; align-items: flex-start; justify-content: center; gap: 3px; border-right: 1px solid #e2e8f0; padding: 2px 6px; box-sizing: border-box;">
                        <div class="contact-box" style="display: flex; align-items: center; height: auto; width: 100%; gap: 3px;">
                            <span style="font-size: 0.66rem; font-weight: 700; color: #1e40af; width: 20px; flex-shrink: 0; line-height: 1;">(본)</span>
                            <span class="phone-number" style="flex: 1; min-width: 0; font-size: 0.72rem; line-height: 1.1; cursor: pointer; text-decoration: underline; text-decoration-color: #cbd5e1; text-underline-offset: 2px; white-space: nowrap;" onclick="editPhonebookNumber('${m.id}', 'phone')" title="클릭하여 전화번호 수정">${m.phone || '-'}</span>
                            ${getPhoneButtons(m.phone, coursesStr)}
                        </div>
                        <div class="contact-box" style="display: flex; align-items: center; height: auto; width: 100%; gap: 3px;">
                            <span style="font-size: 0.66rem; font-weight: 700; color: #475569; width: 20px; flex-shrink: 0; line-height: 1;">(부)</span>
                            <span class="phone-number" style="flex: 1; min-width: 0; font-size: 0.72rem; line-height: 1.1; cursor: pointer; text-decoration: underline; text-decoration-color: #cbd5e1; text-underline-offset: 2px; white-space: nowrap;" onclick="editPhonebookNumber('${m.id}', 'phone_guardian')" title="클릭하여 부모님 전화번호 수정">${m.phone_guardian || '-'}</span>
                            ${getPhoneButtons(m.phone_guardian, coursesStr)}
                        </div>
                    </div>

                    <!-- Right Column: 2-column grid showing ALL Courses cleanly -->
                    <div class="course-badge-list" style="flex: 1; min-width: 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); align-content: center; padding: 3px 5px; gap: 3px; margin-left: 0; cursor: pointer; border-right: 1px solid #e2e8f0; box-sizing: border-box;" onclick="showCourseOverlay(this, '${m.name}', '${coursesStr.replace(/'/g, '')}')" title="클릭하여 크게 보기">
                        ${courseBadges}
                    </div>

                    <!-- Action Column: Edit & Delete -->
                    <div style="width: 48px; display: flex; align-items: center; justify-content: center; gap: 5px; padding: 0 3px; flex-shrink: 0; box-sizing: border-box;">
                        ${m.__archived ? `
                            <span onclick="openEditMemberModal('${m.id}')" style="cursor: pointer; color: #3b82f6;" title="연락처 수정"><i class="material-icons" style="font-size: 1.05rem;">edit</i></span>
                        ` : showingTrash ? `
                            <span onclick="restorePhonebookMember('${m.id}')" style="cursor: pointer; color: #10b981;" title="복구"><i class="material-icons" style="font-size: 1.05rem;">restore</i></span>
                            <span onclick="deletePermanentPhonebook('${m.id}')" style="cursor: pointer; color: #ef4444;" title="완전 삭제 (전화번호부엔 보존)"><i class="material-icons" style="font-size: 1.05rem;">delete_forever</i></span>
                        ` : `
                            <span onclick="openEditMemberModal('${m.id}')" style="cursor: pointer; color: #3b82f6;" title="정보 수정"><i class="material-icons" style="font-size: 1.05rem;">edit</i></span>
                            <span onclick="moveToTrashPhonebook('${m.id}')" style="cursor: pointer; color: #ef4444;" title="휴지통 이동 (전화번호 유지)"><i class="material-icons" style="font-size: 1.05rem;">delete</i></span>
                        `}
                    </div>
                </div>
            `;
        });

        // Add empty lines to maintain 12 items height
        for (let i = pageItems.length; i < 12; i++) {
            html += `<div class="phone-card" style="height: 40px;"></div>`;
        }

        html += `</div>`; // end phone-card-list

        

        return html;
    }

    leftPage.innerHTML = buildPageHTML(leftItems, true);
    rightPage.innerHTML = buildPageHTML(rightItems, false);
    if (typeof updateCornerButtons === 'function') updateCornerButtons();
}

function getNonEmptyChosungs() {
    return ALL_CHOSUNGS.filter(cs => (currentGrouped[cs]?.length || 0) > 0);
}

function hasAdjacentPage(delta) {
    const items = currentGrouped[currentChosung] || [];
    const totalPages = Math.ceil(items.length / ITEMS_PER_PAGE) || 1;
    if (delta > 0) {
        if (currentPage < totalPages - 1) return true;
        const activeTabs = getNonEmptyChosungs();
        const curIdx = activeTabs.indexOf(currentChosung);
        if (curIdx !== -1 && curIdx < activeTabs.length - 1) return true;
        // If current tab is empty, check if any later consonant in ALL_CHOSUNGS has items
        if (curIdx === -1) {
            const rawIdx = ALL_CHOSUNGS.indexOf(currentChosung);
            return ALL_CHOSUNGS.slice(rawIdx + 1).some(cs => (currentGrouped[cs]?.length || 0) > 0);
        }
        return false;
    } else {
        if (currentPage > 0) return true;
        const activeTabs = getNonEmptyChosungs();
        const curIdx = activeTabs.indexOf(currentChosung);
        if (curIdx > 0) return true;
        if (curIdx === -1) {
            const rawIdx = ALL_CHOSUNGS.indexOf(currentChosung);
            return ALL_CHOSUNGS.slice(0, rawIdx).some(cs => (currentGrouped[cs]?.length || 0) > 0);
        }
        return false;
    }
}

function updateCornerButtons() {
    const canPrev = hasAdjacentPage(-1);
    const canNext = hasAdjacentPage(1);
    ['cornerPrevTop', 'cornerPrevBottom'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.classList.toggle('disabled', !canPrev);
    });
    ['cornerNextTop', 'cornerNextBottom'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.classList.toggle('disabled', !canNext);
    });
}

function playPageTurnAnimation(delta) {
    const leftPage = document.getElementById('phonebookPageLeft');
    const rightPage = document.getElementById('phonebookPageRight');
    const cls = delta > 0 ? 'turn-next' : 'turn-prev';
    [leftPage, rightPage].forEach(el => {
        if (!el) return;
        el.classList.remove('turn-next', 'turn-prev');
        void el.offsetWidth; // trigger reflow
        el.classList.add(cls);
    });
}

window.turnBookPage = function(delta) {
    const items = currentGrouped[currentChosung] || [];
    const totalPages = Math.ceil(items.length / ITEMS_PER_PAGE) || 1;
    let moved = false;

    if (delta > 0) {
        if (currentPage < totalPages - 1) {
            currentPage += 1;
            moved = true;
        } else {
            const rawIdx = ALL_CHOSUNGS.indexOf(currentChosung);
            const nextCs = ALL_CHOSUNGS.slice(rawIdx + 1).find(cs => (currentGrouped[cs]?.length || 0) > 0);
            if (nextCs) {
                currentChosung = nextCs;
                currentPage = 0;
                moved = true;
            }
        }
    } else if (delta < 0) {
        if (currentPage > 0) {
            currentPage -= 1;
            moved = true;
        } else {
            const rawIdx = ALL_CHOSUNGS.indexOf(currentChosung);
            const prevList = ALL_CHOSUNGS.slice(0, rawIdx).filter(cs => (currentGrouped[cs]?.length || 0) > 0);
            const prevCs = prevList[prevList.length - 1];
            if (prevCs) {
                currentChosung = prevCs;
                const prevItems = currentGrouped[prevCs] || [];
                currentPage = Math.max(0, Math.ceil(prevItems.length / ITEMS_PER_PAGE) - 1);
                moved = true;
            }
        }
    }

    if (!moved) return;
    renderTabs();
    renderPage();
    playPageTurnAnimation(delta);
};

window.changePage = function(delta) {
    window.turnBookPage(delta);
};


function showCourseOverlay(element, studentName, coursesStr) {
    if (!coursesStr) return;
    
    // Create overlay
    const overlay = document.createElement('div');
    overlay.style.position = 'fixed';
    overlay.style.top = '0';
    overlay.style.left = '0';
    overlay.style.width = '100vw';
    overlay.style.height = '100vh';
    overlay.style.backgroundColor = 'rgba(0, 0, 0, 0.4)';
    overlay.style.display = 'flex';
    overlay.style.alignItems = 'center';
    overlay.style.justifyContent = 'center';
    overlay.style.zIndex = '9999';
    overlay.style.backdropFilter = 'blur(2px)';
    
    // Create modal
    const modal = document.createElement('div');
    modal.style.background = '#fff';
    modal.style.padding = '30px';
    modal.style.borderRadius = '12px';
    modal.style.boxShadow = '0 10px 25px rgba(0,0,0,0.2)';
    modal.style.maxWidth = '80%';
    modal.style.minWidth = '300px';
    modal.style.textAlign = 'center';
    modal.style.transform = 'scale(0.9)';
    modal.style.transition = 'transform 0.2s ease-out';
    
    // Title
    const title = document.createElement('h3');
    title.style.margin = '0 0 20px 0';
    title.style.color = '#1e293b';
    title.style.fontSize = '1.2rem';
    title.textContent = studentName + ' 수강 과정';
    modal.appendChild(title);
    
    // Badges container
    const badgeContainer = document.createElement('div');
    badgeContainer.style.display = 'flex';
    badgeContainer.style.flexWrap = 'wrap';
    badgeContainer.style.justifyContent = 'center';
    badgeContainer.style.gap = '10px';
    
    const courses = coursesStr.split(',');
    courses.forEach(c => {
        const badge = document.createElement('div');
        badge.style.fontSize = '1.1rem';
        badge.style.color = '#3b82f6';
        badge.style.background = '#eff6ff';
        badge.style.border = '1px solid #bfdbfe';
        badge.style.padding = '10px 16px';
        badge.style.borderRadius = '20px';
        badge.style.fontWeight = '600';
        badge.style.display = 'flex';
        badge.style.alignItems = 'center';
        badge.style.gap = '6px';
        
        const icon = document.createElement('i');
        icon.className = 'material-icons';
        icon.style.fontSize = '1.2rem';
        icon.textContent = 'menu_book';
        
        badge.appendChild(icon);
        badge.appendChild(document.createTextNode(c.trim()));
        badgeContainer.appendChild(badge);
    });
    
    modal.appendChild(badgeContainer);
    
    // Close instruction
    const hint = document.createElement('div');
    hint.style.marginTop = '20px';
    hint.style.fontSize = '0.85rem';
    hint.style.color = '#94a3b8';
    hint.textContent = '화면을 터치하면 닫힙니다.';
    modal.appendChild(hint);
    
    overlay.appendChild(modal);
    document.body.appendChild(overlay);
    
    // Animate pop
    requestAnimationFrame(() => {
        modal.style.transform = 'scale(1)';
    });
    
    // Close on click
    overlay.addEventListener('click', () => {
        modal.style.transform = 'scale(0.9)';
        overlay.style.opacity = '0';
        overlay.style.transition = 'opacity 0.2s ease';
        setTimeout(() => {
            if (document.body.contains(overlay)) {
                document.body.removeChild(overlay);
            }
        }, 200);
    });
}

function updatePaginationUI() {
    const controls = document.querySelector('.pagination-controls');
    const prevBtn = document.getElementById('phonebook-prev-btn');
    const nextBtn = document.getElementById('phonebook-next-btn');
    const indicator = document.getElementById('phonebook-page-indicator');

    if (totalPages > 1) {
        if (controls) controls.style.display = 'flex';
        if (prevBtn) prevBtn.disabled = currentPage === 0;
        if (nextBtn) nextBtn.disabled = currentPage === totalPages - 1;
        if (indicator) indicator.innerHTML = `<span>${currentPage + 1}</span><span>/</span><span>${totalPages}</span>`;
    } else {
        if (controls) controls.style.display = 'none';
    }
}

window.moveToTrashPhonebook = async function(memberId) {
    if(!confirm('이 수강생을 휴지통으로 이동하시겠습니까?\n(※ 전화번호부에는 이름·연락처·과정 기록이 그대로 보존됩니다.)')) return;
    try {
        const m = members.find(m => String(m.id) === String(memberId));
        if (m) {
            m.status = 'trash';
            await fetch(getFetchUrl('members', true), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(m)
            });
            // Update UI by re-fetching
            fetchMembers();
        }
    } catch(e) { console.error(e); }
};

let currentEditMemberId = null;

window.addNewPhoneMember = function() {
    currentEditMemberId = null;
    document.getElementById('modalTitle').textContent = '새 수강생 추가';
    document.getElementById('modalSubmitBtn').textContent = '추가하기';
    document.getElementById('addMemberName').value = '';
    document.getElementById('addMemberPhone').value = '';
    document.getElementById('addMemberGuardian').value = '';
    document.getElementById('addMemberCourse').value = '';
    
    populateCourseDropdown();
    const modal = document.getElementById('addMemberModal');
    if(modal) {
        modal.style.display = 'flex';
    }
};

window.openEditMemberModal = function(id) {
    currentEditMemberId = id;
    const m = members.find(m => String(m.id) === String(id));
    if (!m) return;

    document.getElementById('modalTitle').textContent = '수강생 정보 수정';
    document.getElementById('modalSubmitBtn').textContent = '저장하기';
    
    document.getElementById('addMemberName').value = m.name || '';
    document.getElementById('addMemberPhone').value = m.phone || '';
    document.getElementById('addMemberGuardian').value = m.phone_guardian || '';
    document.getElementById('addMemberCourse').value = m.course || '';

    populateCourseDropdown();
    const modal = document.getElementById('addMemberModal');
    if(modal) {
        modal.style.display = 'flex';
    }
};

window.populateCourseDropdown = function() {
    const courseDropdown = document.getElementById('dropdownCourse');
    if (courseDropdown) {
        courseDropdown.innerHTML = ''; // clear
        if (typeof uniqueCourses !== 'undefined' && uniqueCourses.length > 0) {
            uniqueCourses.forEach(c => {
                if (!c) return;
                const div = document.createElement('div');
                div.className = 'dropdown-item';
                div.textContent = c;
                div.onmousedown = function(e) {
                    e.preventDefault(); // keep input focused
                    toggleCourseSelection(c);
                };
                courseDropdown.appendChild(div);
            });
        } else {
            const div = document.createElement('div');
            div.className = 'dropdown-item';
            div.style.color = '#94a3b8';
            div.textContent = '등록된 과정이 없습니다';
            courseDropdown.appendChild(div);
        }
    }
};

window.toggleCourseSelection = function(courseStr) {
    const input = document.getElementById('addMemberCourse');
    if (!input) return;
    let courses = input.value.split(',').map(s => s.trim()).filter(s => s);
    
    if (courses.includes(courseStr)) {
        courses = courses.filter(c => c !== courseStr);
    } else {
        if (courses.length >= 3) {
            alert('최대 3개까지만 선택할 수 있습니다.');
            return;
        }
        courses.push(courseStr);
    }
    input.value = courses.join(', ');
};

window.showCourseDropdown = function() {
    const el = document.getElementById('dropdownCourse');
    if(el) el.classList.add('show');
};

window.closeAddMemberModal = function() {
    const modal = document.getElementById('addMemberModal');
    if(modal) {
        modal.style.display = 'none';
    }
};

window.submitAddMember = async function() {
    const name = document.getElementById('addMemberName').value.trim();
    if (!name) {
        alert("이름을 입력해주세요.");
        return;
    }
    
    const phone = document.getElementById('addMemberPhone').value.trim();
    const guardian = document.getElementById('addMemberGuardian').value.trim();
    const course = document.getElementById('addMemberCourse').value.trim();

    if (currentEditMemberId) {
        const m = members.find(m => String(m.id) === String(currentEditMemberId));
        if (m) {
            m.name = name;
            m.phone = phone;
            m.phone_guardian = guardian;
            m.course = course;
            
            try {
                await savePhonebookRecord(m);
                renderPhonebook();
                closeAddMemberModal();
            } catch(e) {
                console.error(e);
                alert('수정 실패');
            }
        }
    } else {
        const newMember = {
            name: name,
            phone: phone,
            phone_guardian: guardian,
            course: course,
            registeredDate: new Date().toISOString().split('T')[0],
            status: 'registered'
        };

        try {
            await fetch(getFetchUrl('members', true), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(newMember)
            });
            fetchMembers();
            closeAddMemberModal();
        } catch(e) {
            console.error(e);
            alert('추가 실패');
        }
    }
};

window.editPhonebookNumber = async function(memberId, field) {
    const m = members.find(m => String(m.id) === String(memberId));
    if (!m) return;
    
    const label = field === 'phone' ? '본인 전화번호' : '부모님 전화번호';
    const currentVal = m[field] || '';
    const newVal = prompt(`${m.name}의 ${label}를 수정하세요:`, currentVal);
    
    if (newVal !== null && newVal !== currentVal) {
        m[field] = newVal.trim();
        try {
            await savePhonebookRecord(m);
            renderPhonebook();
        } catch(e) {
            console.error(e);
            alert('수정 실패');
        }
    }
};

window.formatPhoneNumber = function(input) {
    let value = input.value.replace(/[^0-9]/g, '');
    let formatted = '';
    
    if (value.startsWith('02')) {
        if (value.length <= 2) {
            formatted = value;
        } else if (value.length <= 5) {
            formatted = value.slice(0, 2) + '-' + value.slice(2);
        } else if (value.length <= 9) {
            formatted = value.slice(0, 2) + '-' + value.slice(2, 5) + '-' + value.slice(5);
        } else {
            formatted = value.slice(0, 2) + '-' + value.slice(2, 6) + '-' + value.slice(6, 10);
        }
    } else {
        if (value.length <= 3) {
            formatted = value;
        } else if (value.length <= 6) {
            formatted = value.slice(0, 3) + '-' + value.slice(3);
        } else if (value.length <= 10) {
            formatted = value.slice(0, 3) + '-' + value.slice(3, 6) + '-' + value.slice(6);
        } else {
            formatted = value.slice(0, 3) + '-' + value.slice(3, 7) + '-' + value.slice(7, 11);
        }
    }
    
    // Allow ending with hyphen if user types it manually (for UX smoothness)
    if (input.value.endsWith('-') && value.length === 3 && !value.startsWith('02')) {
        formatted += '-';
    } else if (input.value.endsWith('-') && value.length === 2 && value.startsWith('02')) {
        formatted += '-';
    }

    input.value = formatted;
};

window.showPhoneDropdown = function(id) {
    const el = document.getElementById(id);
    if(el) el.classList.add('show');
};

window.hidePhoneDropdown = function(id) {
    const el = document.getElementById(id);
    if(el) el.classList.remove('show');
};

window.selectPrefix = function(inputId, prefix) {
    const input = document.getElementById(inputId);
    if(input) {
        input.value = prefix;
        // Focus the input first to trigger any cursor positioning
        input.focus();
        // Fire input event to format
        formatPhoneNumber(input);
    }
};

window.resetPhonebookFilters = function() {
    ['phoneSearchInput', 'categoryFilter', 'courseFilter', 'yearFilter', 'monthFilter', 'dayFilter'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = '';
    });
    if (showingTrash) {
        showingTrash = false;
        const btn = document.getElementById('trashViewBtn');
        if (btn) {
            btn.innerHTML = `<span class="material-icons" style="font-size: 1rem;">delete_outline</span><span>휴지통</span>`;
            btn.style.background = '#ef4444';
        }
    }
    currentChosung = 'ㄱ';
    currentPage = 0;
    fetchMembers();
};

window.toggleTrashViewPhonebook = function() {
    showingTrash = !showingTrash;
    const btn = document.getElementById('trashViewBtn');
    if (showingTrash) {
        if(btn) btn.innerHTML = `<span class="material-icons" style="font-size: 1rem;">arrow_back</span><span>전체보기</span>`;
        if(btn) btn.style.background = '#64748b'; // slate
        document.querySelector('.page-title').textContent = '전화번호부 휴지통';
    } else {
        if(btn) btn.innerHTML = `<span class="material-icons" style="font-size: 1rem;">delete_outline</span><span>휴지통</span>`;
        if(btn) btn.style.background = '#ef4444'; // red
        document.querySelector('.page-title').textContent = '전화번호부';
    }
    
    fetchMembers();
};

window.restorePhonebookMember = async function(id) {
    if(!confirm("이 수강생을 다시 복구하시겠습니까?")) return;
    const m = allMembers.find(m => String(m.id) === String(id));
    if(m) {
        m.status = 'registered';
        try {
            await fetch(getFetchUrl('members', true), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(m)
            });
            fetchMembers();
        } catch(e) {
            console.error(e);
        }
    }
};

window.deletePermanentPhonebook = async function(id) {
    if(!confirm("수강생 대장에서 완전히 삭제하시겠습니까?\n(※ 전화번호부 보관함에 이름·연락처·과정은 영구 보존됩니다.)")) return;
    try {
        await fetch(getFetchUrl(`members?id=${id}`, true), { method: 'DELETE' });
        fetchMembers();
    } catch(e) {
        console.error(e);
        alert('삭제 실패');
    }
};
