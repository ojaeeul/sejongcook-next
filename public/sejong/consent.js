(() => {
    const CONSENT_VERSION = '2027-01-v1';

    let allMembers = [];
    let consentMap = new Map(); // memberId -> consent summary
    let currentFilter = 'all';
    let selectedMember = null;
    let selectedConsent = null;
    let isViewingSavedSign = false;

    function createSignaturePad(canvasId, placeholderId) {
        const canvas = document.getElementById(canvasId);
        const placeholder = document.getElementById(placeholderId);
        if (!canvas) return null;
        const ctx = canvas.getContext('2d');
        let drawing = false;
        let hasDrawn = false;

        function resetStrokeStyle() {
            ctx.lineWidth = 2.6;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.strokeStyle = '#0f172a';
        }
        resetStrokeStyle();

        function getPos(e) {
            const rect = canvas.getBoundingClientRect();
            const scaleX = canvas.width / rect.width;
            const scaleY = canvas.height / rect.height;
            const point = e.touches && e.touches[0] ? e.touches[0] : e;
            return {
                x: (point.clientX - rect.left) * scaleX,
                y: (point.clientY - rect.top) * scaleY,
            };
        }

        function start(e) {
            if (isViewingSavedSign && canvasId === 'studentSignCanvas') return;
            e.preventDefault();
            drawing = true;
            hasDrawn = true;
            if (placeholder) placeholder.style.display = 'none';
            const p = getPos(e);
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
        }

        function move(e) {
            if (!drawing) return;
            e.preventDefault();
            const p = getPos(e);
            ctx.lineTo(p.x, p.y);
            ctx.stroke();
        }

        function end() {
            drawing = false;
        }

        canvas.addEventListener('mousedown', start);
        canvas.addEventListener('mousemove', move);
        window.addEventListener('mouseup', end);

        canvas.addEventListener('touchstart', start, { passive: false });
        canvas.addEventListener('touchmove', move, { passive: false });
        canvas.addEventListener('touchend', end);

        return {
            clear() {
                ctx.clearRect(0, 0, canvas.width, canvas.height);
                resetStrokeStyle();
                hasDrawn = false;
                if (placeholder) placeholder.style.display = 'flex';
            },
            isEmpty() {
                return !hasDrawn;
            },
            toDataUrl() {
                // Use compact white-backed JPEG so storage stays lightweight
                const tmp = document.createElement('canvas');
                tmp.width = 480;
                tmp.height = Math.round((canvas.height / canvas.width) * 480);
                const tctx = tmp.getContext('2d');
                tctx.fillStyle = '#ffffff';
                tctx.fillRect(0, 0, tmp.width, tmp.height);
                tctx.drawImage(canvas, 0, 0, tmp.width, tmp.height);
                return tmp.toDataURL('image/png');
            },
        };
    }

    const studentPad = createSignaturePad('studentSignCanvas', 'studentSignPlaceholder');
    const guardianPad = createSignaturePad('guardianSignCanvas', 'guardianSignPlaceholder');

    function parseBirthDate(raw) {
        const str = String(raw || '').trim();
        if (!str) return '';
        const ymd = str.match(/^(\d{4})[-./](\d{1,2})[-./](\d{1,2})$/);
        if (ymd) {
            return `${ymd[1]}-${String(ymd[2]).padStart(2, '0')}-${String(ymd[3]).padStart(2, '0')}`;
        }
        const digits = str.replace(/[^0-9]/g, '');
        if (digits.length >= 6) {
            const yy = Number(digits.slice(0, 2));
            const mm = digits.slice(2, 4);
            const dd = digits.slice(4, 6);
            const genderDigit = digits.length >= 7 ? digits[6] : '';
            let century = 1900;
            if (genderDigit === '3' || genderDigit === '4' || genderDigit === '7' || genderDigit === '8') {
                century = 2000;
            } else if (genderDigit === '1' || genderDigit === '2' || genderDigit === '5' || genderDigit === '6') {
                century = 1900;
            } else {
                const curYY = new Date().getFullYear() % 100;
                century = yy <= curYY ? 2000 : 1900;
            }
            const mmNum = Number(mm);
            const ddNum = Number(dd);
            if (mmNum >= 1 && mmNum <= 12 && ddNum >= 1 && ddNum <= 31) {
                return `${century + yy}-${mm}-${dd}`;
            }
        }
        return '';
    }

    function isUnder14(birthDateStr) {
        const parsed = parseBirthDate(birthDateStr);
        if (!parsed) return false;
        const [y, m, d] = parsed.split('-').map(Number);
        const now = new Date();
        let age = now.getFullYear() - y;
        const beforeBirthday = (now.getMonth() + 1 < m) || (now.getMonth() + 1 === m && now.getDate() < d);
        if (beforeBirthday) age -= 1;
        return age >= 0 && age < 14;
    }

    function formatKoreaDate(iso) {
        const d = iso ? new Date(iso) : new Date();
        if (Number.isNaN(d.getTime())) return '-';
        return d.toLocaleString('ko-KR', {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
        });
    }

    function updateAllCheckboxState() {
        const items = Array.from(document.querySelectorAll('.consent-item'));
        const chkAll = document.getElementById('chkAll');
        if (chkAll) {
            chkAll.checked = items.length > 0 && items.every(el => el.checked);
        }
    }

    function isElementaryMember(m) {
        if (!m) return false;
        const lv = String(m.school_level || '').trim();
        const school = String(m.school || '').trim();
        return lv.includes('초등') || school.includes('초등학교') || school.endsWith('초');
    }

    function getCurrentIsMinor() {
        const birthVal = document.getElementById('fieldBirthDate')?.value || '';
        const manualChk = document.getElementById('chkIsMinorManual');
        if (manualChk && manualChk.checked) return true;
        return isUnder14(birthVal) || isElementaryMember(selectedMember);
    }

    function updateMinorVisibility() {
        const birthVal = document.getElementById('fieldBirthDate')?.value || '';
        const autoMinor = isUnder14(birthVal) || isElementaryMember(selectedMember);
        const manualChk = document.getElementById('chkIsMinorManual');
        if (autoMinor && manualChk) {
            manualChk.checked = true;
        }
        const box = document.getElementById('minorGuardianBox');
        if (box) {
            box.style.display = (autoMinor || (manualChk && manualChk.checked)) ? 'block' : 'none';
        }
    }

    function updateKPIs() {
        const total = allMembers.length;
        let signed = 0;
        let face = 0;
        let mkt = 0;
        allMembers.forEach(m => {
            const c = consentMap.get(String(m.id));
            if (c) {
                signed += 1;
                if (c.consents?.biometricFace) face += 1;
                if (c.consents?.marketingOptional) mkt += 1;
            }
        });
        document.getElementById('kpiTotal').textContent = String(total);
        document.getElementById('kpiSigned').textContent = String(signed);
        document.getElementById('kpiUnsigned').textContent = String(Math.max(0, total - signed));
        document.getElementById('kpiFace').textContent = String(face);
        document.getElementById('kpiMarketing').textContent = String(mkt);
    }

    function escapeHtml(s) {
        return String(s || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function renderMemberList() {
        const container = document.getElementById('memberListContainer');
        const q = (document.getElementById('memberSearchInput')?.value || '').trim().toLowerCase();

        const filtered = allMembers.filter(m => {
            const c = consentMap.get(String(m.id));
            if (currentFilter === 'unsigned' && c) return false;
            if (currentFilter === 'signed' && !c) return false;
            if (currentFilter === 'face' && !c?.consents?.biometricFace) return false;
            if (currentFilter === 'marketing' && !c?.consents?.marketingOptional) return false;

            if (q) {
                const hay = `${m.name || ''} ${m.phone || ''} ${m.phone_guardian || ''} ${m.course || ''}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });

        if (filtered.length === 0) {
            container.innerHTML = '<div class="empty-state" style="padding: 30px 10px; font-size: 0.85rem;">조건에 맞는 수강생이 없습니다.</div>';
            return;
        }

        container.innerHTML = filtered.map(m => {
            const idStr = String(m.id);
            const c = consentMap.get(idStr);
            const isDisposed = Boolean(c?.disposed || String(m.notes || '').includes('[자동파기완료:'));
            const selectedClass = selectedMember && String(selectedMember.id) === idStr ? ' selected' : '';
            const isPendingItem = Boolean(m.isPending || String(m.id || '').startsWith('pending:'));
            const statusBadge = isDisposed
                ? '<span class="badge" style="background:#e2e8f0;color:#475569;">파기 완료</span>'
                : (isPendingItem
                    ? '<span class="badge" style="background:#dbeafe;color:#1d4ed8;">등록 대기(임시)</span>'
                    : (c
                        ? '<span class="badge badge-signed">서명 완료</span>'
                        : '<span class="badge badge-unsigned">미서명</span>'));
            const extraBadges = [];
            if (!isDisposed && c?.consents?.biometricFace) extraBadges.push('<span class="badge badge-face">얼굴동의</span>');
            if (!isDisposed && c?.consents?.marketingOptional) extraBadges.push('<span class="badge badge-mkt">마케팅</span>');
            if (!isDisposed && c?.consents?.qnetOptional) extraBadges.push('<span class="badge" style="background:#ffedd5;color:#9a3412;">Q-Net</span>');
            if (!isDisposed && c?.marketingExpiredAt) extraBadges.push('<span class="badge" style="background:#f1f5f9;color:#64748b;">마케팅만료</span>');
            if (!isDisposed && isUnder14(m.resident_num)) extraBadges.push('<span class="badge badge-minor">만14세↓</span>');

            return `
                <div class="member-item${selectedClass}" data-id="${escapeHtml(idStr)}">
                    <div class="member-item-top">
                        <span class="member-item-name">${escapeHtml(isDisposed && c?.memberName ? c.memberName : (m.name || '이름없음'))}</span>
                        ${statusBadge}
                    </div>
                    <div class="member-item-meta">${isDisposed ? '보유기간 경과로 개인정보·서명 영구 파기됨' : `${escapeHtml(m.phone || m.phone_guardian || '연락처 없음')} · ${escapeHtml(m.course || '과정 없음')}`}</div>
                    <div class="member-item-badges">
                        <span style="font-size:0.7rem;color:#94a3b8;">${isDisposed ? `파기 ${escapeHtml(String(c?.disposedAt || '').slice(0, 10) || '-')}` : `등록 ${escapeHtml(m.registeredDate || '-')}`}</span>
                        ${extraBadges.join('')}
                    </div>
                </div>
            `;
        }).join('');

        container.querySelectorAll('.member-item').forEach(el => {
            el.addEventListener('click', () => {
                const id = el.getAttribute('data-id');
                const m = allMembers.find(item => String(item.id) === id);
                if (m) selectMember(m, false);
            });
        });
    }

    function setSignatureViewMode(showSaved, studentImgUrl, guardianImgUrl) {
        isViewingSavedSign = showSaved;
        const sCanvas = document.getElementById('studentSignCanvas');
        const sImg = document.getElementById('studentSavedSignImg');
        const sPh = document.getElementById('studentSignPlaceholder');
        const btnRedraw = document.getElementById('btnRedrawSign');
        const btnClear = document.getElementById('btnClearSign');

        if (showSaved && studentImgUrl) {
            sCanvas.style.display = 'none';
            sPh.style.display = 'none';
            sImg.src = studentImgUrl;
            sImg.style.display = 'block';
            btnRedraw.style.display = 'inline-flex';
            btnClear.style.display = 'none';
        } else {
            sCanvas.style.display = 'block';
            sImg.style.display = 'none';
            sImg.src = '';
            btnRedraw.style.display = 'none';
            btnClear.style.display = 'inline-flex';
            if (studentPad) studentPad.clear();
        }

        const gCanvas = document.getElementById('guardianSignCanvas');
        const gImg = document.getElementById('guardianSavedSignImg');
        const gPh = document.getElementById('guardianSignPlaceholder');
        if (showSaved && guardianImgUrl) {
            gCanvas.style.display = 'none';
            gPh.style.display = 'none';
            gImg.src = guardianImgUrl;
            gImg.style.display = 'block';
        } else {
            gCanvas.style.display = 'block';
            gImg.style.display = 'none';
            gImg.src = '';
            if (guardianPad) guardianPad.clear();
        }
    }

    async function selectMember(member, fromAutoRegister) {
        selectedMember = member;
        selectedConsent = null;

        document.getElementById('emptySelectionView').style.display = 'none';
        document.getElementById('consentFormWrap').style.display = 'block';
        const autoBanner = document.getElementById('autoLoadedBanner');
        if (autoBanner) {
            autoBanner.innerHTML = '<span class="material-icons" style="font-size: 20px;">check_circle</span><span>방금 등록된 수강생 정보를 자동으로 불러왔습니다. 동의 항목을 확인하고 전자서명을 받아 저장해 주세요.</span>';
            autoBanner.style.display = fromAutoRegister ? 'flex' : 'none';
        }

        renderMemberList();

        // Fill base info from members table
        const birth = parseBirthDate(member.resident_num);
        const fullAddr = [member.address, member.address_detail].filter(Boolean).join(' ').trim();
        const hasFace = Boolean(
            (Array.isArray(member.faceDescriptor) && member.faceDescriptor.length > 0) ||
            (typeof member.faceDescriptor === 'string' && member.faceDescriptor.length > 20)
        );

        document.getElementById('docMemberIdText').textContent = String(member.id);
        document.getElementById('docVersionText').textContent = CONSENT_VERSION;
        document.getElementById('fieldName').value = member.name || '';
        document.getElementById('fieldBirthDate').value = birth;
        document.getElementById('fieldPhone').value = member.phone || '';
        document.getElementById('fieldGuardianPhone').value = member.phone_guardian || '';
        document.getElementById('fieldAddress').value = fullAddr;
        document.getElementById('fieldCourse').value = member.course || '';
        document.getElementById('fieldRegisteredDate').value = member.registeredDate || '';

        const faceBadge = document.getElementById('fieldFaceBadge');
        faceBadge.textContent = hasFace ? '등록됨' : '미등록';
        faceBadge.className = hasFace ? 'badge badge-face' : 'badge badge-unsigned';

        document.getElementById('signNameDisplay').textContent = member.name || '-';
        document.getElementById('signDateDisplay').textContent = formatKoreaDate();

        // Reset checkboxes & guardian inputs
        document.getElementById('chkAll').checked = false;
        document.getElementById('chkPrivacy').checked = false;
        document.getElementById('chkPolicy').checked = false;
        document.getElementById('chkFace').checked = false;
        document.getElementById('chkMarketing').checked = false;
        document.getElementById('chkPortrait').checked = false;
        document.getElementById('chkQnet').checked = false;
        const minorManualChk = document.getElementById('chkIsMinorManual');
        if (minorManualChk) minorManualChk.checked = false;
        document.getElementById('chkMinorGuardian').checked = false;
        document.getElementById('fieldGuardianName').value = '';
        document.getElementById('fieldGuardianRelation').value = '';

        setSignatureViewMode(false, '', '');
        updateMinorVisibility();

        // Fetch full consent record (including signature image) if signed & archive unlocked
        if (!isArchiveUnlocked) {
            applyUnsignedStatus();
            return;
        }
        try {
            const res = await fetch(`/api/sejong/consents?memberId=${encodeURIComponent(String(member.id))}&t=${Date.now()}`, {
                cache: 'no-store',
            });
            if (res.status === 401) {
                isArchiveUnlocked = false;
                updateLockButton();
                applyUnsignedStatus();
                return;
            }
            if (res.ok) {
                const json = await res.json();
                if (json && json.consent) {
                    selectedConsent = json.consent;
                    applySavedConsent(json.consent);
                } else {
                    applyUnsignedStatus();
                }
            }
        } catch (e) {
            console.error('Failed to load member consent:', e);
            applyUnsignedStatus();
        }
    }

    function applyUnsignedStatus() {
        const strip = document.getElementById('signedStatusStrip');
        strip.style.background = '';
        strip.style.border = '';
        strip.style.color = '';
        strip.className = 'status-strip unsigned';
        document.getElementById('signedStatusText').textContent = '미서명 상태 (작성 및 전자서명 대기)';
        document.getElementById('signedTimestampText').textContent = '';
        document.getElementById('btnDeleteConsent').style.display = 'none';
    }

    function applySavedConsent(c) {
        if (c.memberName) document.getElementById('fieldName').value = c.memberName;
        if (c.birthDate) document.getElementById('fieldBirthDate').value = c.birthDate;
        if (c.phone) document.getElementById('fieldPhone').value = c.phone;
        if (c.guardianPhone) document.getElementById('fieldGuardianPhone').value = c.guardianPhone;
        if (c.address) document.getElementById('fieldAddress').value = c.address;
        if (c.course) document.getElementById('fieldCourse').value = c.course;
        if (c.registeredDate) document.getElementById('fieldRegisteredDate').value = c.registeredDate;

        document.getElementById('chkPrivacy').checked = Boolean(c.consents?.privacyRequired);
        document.getElementById('chkPolicy').checked = Boolean(c.consents?.academyPolicyRequired);
        document.getElementById('chkFace').checked = Boolean(c.consents?.biometricFace);
        document.getElementById('chkMarketing').checked = Boolean(c.consents?.marketingOptional);
        document.getElementById('chkPortrait').checked = Boolean(c.consents?.portraitOptional);
        document.getElementById('chkQnet').checked = Boolean(c.consents?.qnetOptional);
        document.getElementById('chkMinorGuardian').checked = Boolean(c.consents?.minorGuardianConsent);
        const minorManualLoaded = document.getElementById('chkIsMinorManual');
        if (minorManualLoaded) minorManualLoaded.checked = Boolean(c.isMinor);
        document.getElementById('fieldGuardianName').value = c.guardianName || '';
        document.getElementById('fieldGuardianRelation').value = c.guardianRelation || '';
        document.getElementById('docVersionText').textContent = c.consentVersion || CONSENT_VERSION;

        updateAllCheckboxState();
        updateMinorVisibility();

        const strip = document.getElementById('signedStatusStrip');
        if (c.disposed) {
            strip.className = 'status-strip';
            strip.style.background = '#f1f5f9';
            strip.style.border = '1px solid #cbd5e1';
            strip.style.color = '#334155';
            document.getElementById('signedStatusText').textContent = '🗑️ 보유기간 경과로 자동 파기 완료 (개인정보·서명 영구 삭제됨)';
            document.getElementById('signedTimestampText').textContent = `파기일시: ${formatKoreaDate(c.disposedAt)}`;
            document.getElementById('signDateDisplay').textContent = formatKoreaDate(c.signedAt);
            document.getElementById('signNameDisplay').textContent = `${c.memberName || '-'} (파기 완료)`;
            document.getElementById('btnDeleteConsent').style.display = 'inline-flex';
            setSignatureViewMode(false, '', '');
            return;
        }
        strip.style.background = '';
        strip.style.border = '';
        strip.style.color = '';
        strip.className = 'status-strip signed';
        document.getElementById('signedStatusText').textContent = '✅ 서명 완료 · 안전 보관됨';
        document.getElementById('signedTimestampText').textContent = `서명일시: ${formatKoreaDate(c.signedAt)}`;
        document.getElementById('signDateDisplay').textContent = formatKoreaDate(c.signedAt);
        document.getElementById('signNameDisplay').textContent = c.memberName || '-';
        document.getElementById('btnDeleteConsent').style.display = 'inline-flex';

        setSignatureViewMode(true, c.signatureDataUrl, c.guardianSignatureDataUrl);
    }

    window.clearStudentSign = () => {
        if (studentPad) studentPad.clear();
    };
    window.clearGuardianSign = () => {
        if (guardianPad) guardianPad.clear();
    };
    window.enableResign = () => {
        setSignatureViewMode(false, '', '');
    };

    window.saveCurrentConsent = async () => {
        if (!selectedMember) {
            alert('먼저 수강생을 선택해 주세요.');
            return;
        }

        const privacyRequired = document.getElementById('chkPrivacy').checked;
        const academyPolicyRequired = document.getElementById('chkPolicy').checked;
        if (!privacyRequired || !academyPolicyRequired) {
            alert('필수 동의 항목(1번 개인정보 수집·이용, 2번 운영규정·수강료 반환·안전·CCTV)에 모두 동의해 주세요.');
            return;
        }

        const memberName = document.getElementById('fieldName').value.trim();
        const birthDate = document.getElementById('fieldBirthDate').value.trim();
        if (!memberName) {
            alert('수강생 성명을 확인해 주세요.');
            return;
        }

        const isMinor = getCurrentIsMinor();
        let signatureDataUrl = '';
        if (isViewingSavedSign && selectedConsent?.signatureDataUrl) {
            signatureDataUrl = selectedConsent.signatureDataUrl;
        } else {
            if (!studentPad || studentPad.isEmpty()) {
                alert('수강생 본인 전자서명을 입력해 주세요.');
                return;
            }
            signatureDataUrl = studentPad.toDataUrl();
        }

        let guardianName = '';
        let guardianRelation = '';
        let guardianSignatureDataUrl = '';
        let minorGuardianConsent = false;

        if (isMinor) {
            guardianName = document.getElementById('fieldGuardianName').value.trim();
            guardianRelation = document.getElementById('fieldGuardianRelation').value.trim();
            minorGuardianConsent = document.getElementById('chkMinorGuardian').checked;
            if (!guardianName || !minorGuardianConsent) {
                alert('만 14세 미만 수강생은 법정대리인 성명과 동의 체크가 필요합니다.');
                return;
            }
            if (isViewingSavedSign && selectedConsent?.guardianSignatureDataUrl) {
                guardianSignatureDataUrl = selectedConsent.guardianSignatureDataUrl;
            } else {
                if (!guardianPad || guardianPad.isEmpty()) {
                    alert('만 14세 미만 수강생은 법정대리인 전자서명이 필요합니다.');
                    return;
                }
                guardianSignatureDataUrl = guardianPad.toDataUrl();
            }
        }

        const btn = document.getElementById('btnSaveConsent');
        btn.disabled = true;
        btn.textContent = '저장 중...';

        try {
            const payload = {
                memberId: String(selectedMember.id),
                isPending: Boolean(selectedMember.isPending || String(selectedMember.id).startsWith('pending:')),
                memberName,
                birthDate,
                phone: document.getElementById('fieldPhone').value.trim(),
                guardianPhone: document.getElementById('fieldGuardianPhone').value.trim(),
                address: document.getElementById('fieldAddress').value.trim(),
                course: document.getElementById('fieldCourse').value.trim(),
                registeredDate: document.getElementById('fieldRegisteredDate').value.trim(),
                hasFaceData: Boolean(selectedMember.faceDescriptor && String(selectedMember.faceDescriptor).length > 20),
                isMinor,
                consents: {
                    privacyRequired,
                    academyPolicyRequired,
                    biometricFace: document.getElementById('chkFace').checked,
                    marketingOptional: document.getElementById('chkMarketing').checked,
                    portraitOptional: document.getElementById('chkPortrait').checked,
                    qnetOptional: document.getElementById('chkQnet').checked,
                    minorGuardianConsent,
                },
                guardianName,
                guardianRelation,
                signatureDataUrl,
                guardianSignatureDataUrl,
            };

            const res = await fetch('/api/sejong/consents', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });
            const json = await res.json();
            if (!res.ok || !json.success) {
                throw new Error(json.error || '저장 실패');
            }

            selectedConsent = json.consent;
            consentMap.set(String(selectedMember.id), json.consent);
            lastSavedRecord = json.consent;
            lastSavedMember = selectedMember;
            updateKPIs();
            renderMemberList();
            renderRecentUnsignedList();

            if (isSignMode) {
                // Hide personal form right away so next student cannot view prior student's data
                document.querySelector('.consent-doc-panel').style.display = 'none';
                document.getElementById('padLookupCard')?.classList.remove('visible');
                const doneTitle = document.getElementById('padDoneTitle');
                if (doneTitle) doneTitle.textContent = `${memberName}님 동의서 서명이 완료되었습니다!`;
                document.getElementById('padDoneCard')?.classList.add('visible');
                const backBtn = document.getElementById('btnPadBackToSearch');
                if (backBtn) backBtn.style.display = 'none';
                window.scrollTo({ top: 0, behavior: 'smooth' });
            } else {
                applySavedConsent(json.consent);
                alert(`${memberName} 수강생 동의서가 저장 및 보관되었습니다.`);
            }
        } catch (e) {
            alert(`동의서 저장 오류: ${e.message || e}`);
        } finally {
            btn.disabled = false;
            btn.innerHTML = '<span class="material-icons" style="font-size: 19px;">save</span> 동의서 저장 및 보관';
        }
    };

    window.deleteCurrentConsent = async () => {
        if (!selectedMember) return;
        if (!confirm(`${selectedMember.name} 수강생의 보관된 동의서를 삭제(철회)하시겠습니까?`)) return;

        try {
            const res = await fetch(`/api/sejong/consents?memberId=${encodeURIComponent(String(selectedMember.id))}`, {
                method: 'DELETE',
            });
            if (res.status === 401) {
                isArchiveUnlocked = false;
                updateLockButton();
                window.openConsentUnlockModal();
                return;
            }
            const json = await res.json();
            if (!res.ok || !json.success) throw new Error(json.error || '삭제 실패');

            selectedConsent = null;
            consentMap.delete(String(selectedMember.id));
            updateKPIs();
            renderMemberList();
            renderRecentUnsignedList();
            await selectMember(selectedMember, false);
            alert('동의서가 삭제되었습니다.');
        } catch (e) {
            alert(`삭제 오류: ${e.message || e}`);
        }
    };

    let isArchiveUnlocked = false;
    let isSignMode = true; // Default: private single-student tablet mode
    let lastSavedRecord = null;
    let lastSavedMember = null;

    function maskPhone(phone) {
        const str = String(phone || '').trim();
        const digits = str.replace(/[^0-9]/g, '');
        if (digits.length === 11) {
            return `${digits.slice(0, 3)}-****-${digits.slice(7)}`;
        }
        if (digits.length === 10) {
            return `${digits.slice(0, 3)}-***-${digits.slice(6)}`;
        }
        if (digits.length >= 4) {
            return `***-${digits.slice(-4)}`;
        }
        return '연락처 미입력';
    }

    function applyViewMode(mode) {
        isSignMode = mode === 'sign';
        const docPanel = document.querySelector('.consent-doc-panel');
        const lookupCard = document.getElementById('padLookupCard');
        const doneCard = document.getElementById('padDoneCard');
        const backBtn = document.getElementById('btnPadBackToSearch');

        if (isSignMode) {
            document.body.classList.add('sign-mode');
            if (selectedMember) {
                if (lookupCard) lookupCard.classList.remove('visible');
                if (doneCard) doneCard.classList.remove('visible');
                if (docPanel) docPanel.style.display = 'block';
                if (backBtn) backBtn.style.display = 'inline-flex';
            } else {
                if (lookupCard) lookupCard.classList.add('visible');
                if (doneCard) doneCard.classList.remove('visible');
                if (docPanel) docPanel.style.display = 'none';
                if (backBtn) backBtn.style.display = 'none';
            }
        } else {
            document.body.classList.remove('sign-mode');
            if (lookupCard) lookupCard.classList.remove('visible');
            if (doneCard) doneCard.classList.remove('visible');
            if (docPanel) docPanel.style.display = 'block';
            if (backBtn) backBtn.style.display = 'none';
        }
    }

    function isInactiveForUnsignedList(m) {
        const s = String(m?.status || '').trim().toLowerCase();
        if (!s) return false;
        return ['수료', '종강', '퇴원', '환불', '휴지통', '삭제', 'completed', 'trash', 'delete', 'deleted', 'refund', 'withdrawn'].some(
            tok => s === tok || s.includes(tok)
        );
    }

    function renderRecentUnsignedList() {
        const box = document.getElementById('padRecentUnsignedBox');
        const listEl = document.getElementById('padRecentUnsignedList');
        const countEl = document.getElementById('padRecentUnsignedCount');
        if (!box || !listEl || !countEl) return;

        const now = new Date();
        now.setHours(23, 59, 59, 999);
        const thirtyDaysAgoMs = now.getTime() - 30 * 24 * 60 * 60 * 1000;

        const recentUnsigned = allMembers.filter(m => {
            if (!m || !m.id || !m.name) return false;
            if (m.isPending || String(m.id || '').startsWith('pending:')) return false;
            if (isInactiveForUnsignedList(m)) return false;
            if (String(m.notes || '').includes('[자동파기완료:')) return false;
            const c = consentMap.get(String(m.id));
            if (c && (c.hasSignature || c.consents?.privacyRequired || c.disposed)) return false;

            const dateStr = String(m.registeredDate || '').trim().replace(/[./]/g, '-');
            if (!dateStr) return false;
            const dMs = new Date(`${dateStr}T00:00:00`).getTime();
            if (!Number.isFinite(dMs)) return false;
            return dMs >= thirtyDaysAgoMs && dMs <= now.getTime() + 24 * 60 * 60 * 1000;
        });

        countEl.textContent = `${recentUnsigned.length}명`;
        if (recentUnsigned.length === 0) {
            box.style.display = 'none';
            listEl.innerHTML = '';
            return;
        }

        box.style.display = 'block';
        listEl.innerHTML = recentUnsigned.map(m => {
            const idStr = String(m.id);
            return `
                <button type="button" class="pad-unsigned-item" data-unsigned-id="${escapeHtml(idStr)}">
                    <span class="pad-unsigned-name">${escapeHtml(m.name)}</span>
                    <span class="pad-unsigned-date">${escapeHtml(m.registeredDate || '-')}</span>
                </button>
            `;
        }).join('');

        listEl.querySelectorAll('.pad-unsigned-item').forEach(btn => {
            btn.addEventListener('click', async () => {
                const id = btn.getAttribute('data-unsigned-id');
                const found = allMembers.find(x => String(x.id) === id);
                if (found) {
                    await selectMember(found, true);
                    applyViewMode('sign');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                }
            });
        });
    }

    async function refreshConsentSummariesOnly() {
        try {
            const res = await fetch(`/api/sejong/consents?summary=true&t=${Date.now()}`, {
                cache: 'no-store',
                credentials: 'same-origin',
            });
            if (!res.ok) return;
            const consentJson = await res.json();
            const list = Array.isArray(consentJson?.consents) ? consentJson.consents : [];
            consentMap = new Map();
            list.forEach(c => {
                if (c?.memberId) consentMap.set(String(c.memberId), c);
            });
            updateKPIs();
            renderMemberList();
            renderRecentUnsignedList();
        } catch (e) {
            console.warn('refreshConsentSummariesOnly failed:', e);
        }
    }

    window.startPendingConsent = () => {
        const rawQ = (document.getElementById('padSearchInput')?.value || '').trim();
        const isDigits = /^[0-9-]+$/.test(rawQ);
        const tempId = `pending:${Date.now()}`;
        const todayStr = new Date().toISOString().slice(0, 10);

        const pendingMember = {
            id: tempId,
            name: isDigits ? '' : rawQ,
            phone: isDigits ? rawQ : '',
            phone_guardian: '',
            address: '',
            address_detail: '',
            course: '',
            registeredDate: todayStr,
            resident_num: '',
            isPending: true,
        };

        selectedMember = pendingMember;
        selectedConsent = null;

        document.getElementById('emptySelectionView').style.display = 'none';
        document.getElementById('consentFormWrap').style.display = 'block';
        const banner = document.getElementById('autoLoadedBanner');
        if (banner) {
            banner.innerHTML = '<span class="material-icons" style="font-size: 20px;">info</span><span><strong>등록 전 간편 서명:</strong> 이름(필수)과 전화번호 뒷 4자리(선택)만 적고 서명하시면, 나중에 수강생 등록 시 <strong>자동으로 연결</strong>됩니다.</span>';
            banner.style.display = 'flex';
        }

        document.getElementById('docMemberIdText').textContent = '등록 전 임시 서명';
        document.getElementById('docVersionText').textContent = CONSENT_VERSION;
        document.getElementById('fieldName').value = pendingMember.name;
        document.getElementById('fieldBirthDate').value = '';
        document.getElementById('fieldPhone').value = pendingMember.phone;
        document.getElementById('fieldGuardianPhone').value = '';
        document.getElementById('fieldAddress').value = '';
        document.getElementById('fieldCourse').value = '';
        document.getElementById('fieldRegisteredDate').value = todayStr;

        const faceBadge = document.getElementById('fieldFaceBadge');
        faceBadge.textContent = '미등록';
        faceBadge.className = 'badge badge-unsigned';

        document.getElementById('signNameDisplay').textContent = pendingMember.name || '-';
        document.getElementById('signDateDisplay').textContent = formatKoreaDate();

        document.getElementById('chkAll').checked = false;
        document.getElementById('chkPrivacy').checked = false;
        document.getElementById('chkPolicy').checked = false;
        document.getElementById('chkFace').checked = false;
        document.getElementById('chkMarketing').checked = false;
        document.getElementById('chkPortrait').checked = false;
        document.getElementById('chkQnet').checked = false;
        const minorManualChk = document.getElementById('chkIsMinorManual');
        if (minorManualChk) minorManualChk.checked = false;
        document.getElementById('chkMinorGuardian').checked = false;
        document.getElementById('fieldGuardianName').value = '';
        document.getElementById('fieldGuardianRelation').value = '';

        setSignatureViewMode(false, '', '');
        updateMinorVisibility();
        applyUnsignedStatus();
        applyViewMode('sign');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        setTimeout(() => document.getElementById('fieldName')?.focus(), 80);
    };

    window.switchToSignMode = () => {
        selectedMember = null;
        selectedConsent = null;
        applyViewMode('sign');
        renderRecentUnsignedList();
        refreshConsentSummariesOnly();
        const searchEl = document.getElementById('padSearchInput');
        const resEl = document.getElementById('padResultList');
        const statusEl = document.getElementById('padSearchStatus');
        if (searchEl) searchEl.value = '';
        if (resEl) resEl.innerHTML = '';
        if (statusEl) statusEl.textContent = '';
    };

    window.resetPadToSearch = () => {
        selectedMember = null;
        selectedConsent = null;
        lastSavedRecord = null;
        lastSavedMember = null;
        document.getElementById('emptySelectionView').style.display = 'block';
        document.getElementById('consentFormWrap').style.display = 'none';
        const searchEl = document.getElementById('padSearchInput');
        const resEl = document.getElementById('padResultList');
        const statusEl = document.getElementById('padSearchStatus');
        if (searchEl) searchEl.value = '';
        if (resEl) resEl.innerHTML = '';
        if (statusEl) statusEl.textContent = '';
        applyViewMode('sign');
        renderRecentUnsignedList();
        refreshConsentSummariesOnly();
        setTimeout(() => searchEl?.focus(), 60);
    };

    window.reopenJustSavedForPrint = () => {
        if (!lastSavedMember || !lastSavedRecord) return;
        selectedMember = lastSavedMember;
        selectedConsent = lastSavedRecord;
        document.getElementById('padDoneCard')?.classList.remove('visible');
        document.querySelector('.consent-doc-panel').style.display = 'block';
        document.getElementById('emptySelectionView').style.display = 'none';
        document.getElementById('consentFormWrap').style.display = 'block';
        document.getElementById('autoLoadedBanner').style.display = 'none';
        const backBtn = document.getElementById('btnPadBackToSearch');
        if (backBtn) backBtn.style.display = 'inline-flex';
        applySavedConsent(lastSavedRecord);
        setTimeout(() => window.print(), 200);
    };

    window.runPadSearch = async () => {
        const rawQ = (document.getElementById('padSearchInput')?.value || '').trim();
        const statusEl = document.getElementById('padSearchStatus');
        const listEl = document.getElementById('padResultList');
        if (!listEl || !statusEl) return;

        if (!rawQ) {
            statusEl.textContent = '성명 또는 휴대폰 뒷번호 4자리를 입력해 주세요.';
            listEl.innerHTML = '';
            return;
        }
        const digitsQ = rawQ.replace(/[^0-9]/g, '');
        const isLast4 = digitsQ.length === 4 && /^[0-9]+$/.test(rawQ);
        const lowerQ = rawQ.toLowerCase();

        const matches = allMembers.filter(m => {
            // Never show automatically disposed or unlinked pending consents in tablet sign search
            if (m.isPending || String(m.id || '').startsWith('pending:')) return false;
            if (String(m.notes || '').includes('[자동파기완료:')) return false;
            const c = consentMap.get(String(m.id));
            if (c?.disposed) return false;
            const name = String(m.name || '').toLowerCase();
            const phoneDigits = String(m.phone || '').replace(/[^0-9]/g, '');
            const gDigits = String(m.phone_guardian || '').replace(/[^0-9]/g, '');
            if (isLast4) {
                return phoneDigits.endsWith(digitsQ) || gDigits.endsWith(digitsQ);
            }
            if (name === lowerQ) return true;
            if (lowerQ.length >= 2 && name.includes(lowerQ)) return true;
            if (digitsQ.length >= 4 && (phoneDigits.includes(digitsQ) || gDigits.includes(digitsQ))) return true;
            return false;
        });

        if (matches.length === 0) {
            statusEl.textContent = '일치하는 수강생을 찾지 못했습니다. 다시 확인하거나 신규 등록을 진행해 주세요.';
            listEl.innerHTML = '';
            return;
        }

        if (matches.length === 1) {
            statusEl.textContent = '';
            listEl.innerHTML = '';
            await selectMember(matches[0], false);
            applyViewMode('sign');
            return;
        }

        statusEl.textContent = `${matches.length}명이 검색되었습니다. 본인의 카드를 터치해 주세요.`;
        listEl.innerHTML = matches.slice(0, 8).map(m => {
            const masked = maskPhone(m.phone || m.phone_guardian);
            return `
                <div class="pad-result-card" data-pad-id="${escapeHtml(String(m.id))}">
                    <div>
                        <div class="pad-result-name">${escapeHtml(m.name || '')}</div>
                        <div class="pad-result-sub">${escapeHtml(masked)} · ${escapeHtml(m.course || '과정 없음')}</div>
                    </div>
                    <span class="badge badge-face" style="font-size:0.78rem;padding:6px 10px;">선택 →</span>
                </div>
            `;
        }).join('');

        listEl.querySelectorAll('.pad-result-card').forEach(card => {
            card.addEventListener('click', async () => {
                const id = card.getAttribute('data-pad-id');
                const found = matches.find(x => String(x.id) === id);
                if (found) {
                    statusEl.textContent = '';
                    listEl.innerHTML = '';
                    await selectMember(found, false);
                    applyViewMode('sign');
                }
            });
        });
    };

    function updateLockButton() {
        const btn = document.getElementById('btnConsentLockToggle');
        if (!btn) return;
        if (isArchiveUnlocked) {
            btn.textContent = '🔓 보관함 열림 (잠그기)';
            btn.style.background = '#059669';
        } else {
            btn.textContent = '🔒 보관함 잠금 해제';
            btn.style.background = '#1e293b';
        }
    }

    window.openConsentArchive = async () => {
        isArchiveUnlocked = true;
        applyViewMode('admin');
        await loadAllData(true);
    };

    window.openConsentUnlockModal = window.openConsentArchive;

    window.closeConsentUnlockModal = () => {
        const modal = document.getElementById('consentUnlockModal');
        if (modal) modal.style.display = 'none';
    };

    window.toggleConsentLockPw = () => {
        const input = document.getElementById('consentLockPassword');
        const icon = document.getElementById('iconToggleLockPw');
        if (!input || !icon) return;
        const hidden = input.style.webkitTextSecurity !== 'none';
        input.style.webkitTextSecurity = hidden ? 'none' : 'disc';
        icon.textContent = hidden ? 'visibility_off' : 'visibility';
        input.focus();
    };

    window.submitConsentUnlock = async () => {
        const input = document.getElementById('consentLockPassword');
        const err = document.getElementById('consentLockError');
        const rawPw = input?.value || '';
        const password = (typeof rawPw.normalize === 'function' ? rawPw.normalize('NFC') : rawPw).replace(/\s+/g, '');
        if (!password) {
            if (err) {
                err.textContent = '비밀번호를 입력해 주세요.';
                err.style.display = 'block';
            }
            return;
        }
        try {
            const res = await fetch('/api/sejong/calendar-lock', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'same-origin',
                body: JSON.stringify({ action: 'unlock', password }),
            });
            const json = await res.json();
            if (!res.ok || !json.unlocked) {
                if (err) {
                    err.textContent = json.error || '비밀번호가 일치하지 않습니다. (보기 버튼으로 입력한 한글을 확인해 주세요.)';
                    err.style.display = 'block';
                }
                return;
            }
            window.closeConsentUnlockModal();
            isArchiveUnlocked = true;
            updateLockButton();
            applyViewMode('admin');
            await loadAllData(true);
        } catch {
            if (err) {
                err.textContent = '통신 오류가 발생했습니다.';
                err.style.display = 'block';
            }
        }
    };

    async function loadAllData(stayInAdmin = false) {
        try {
            const [mRes, cRes] = await Promise.all([
                fetch(`/api/sejong/members?t=${Date.now()}`, { cache: 'no-store', credentials: 'same-origin' }),
                fetch(`/api/sejong/consents?summary=true&t=${Date.now()}`, { cache: 'no-store', credentials: 'same-origin' }),
            ]);
            const members = await mRes.json();

            const realMembers = (Array.isArray(members) ? members : [])
                .filter(m => m && m.name && !['trash', 'delete', 'deleted'].includes(String(m.status || '').toLowerCase()))
                .sort((a, b) => String(b.registeredDate || '').localeCompare(String(a.registeredDate || '')) || String(b.id).localeCompare(String(a.id)));

            consentMap = new Map();
            let consentList = [];
            if (cRes.status === 401) {
                isArchiveUnlocked = false;
            } else if (cRes.ok) {
                isArchiveUnlocked = true;
                const consentJson = await cRes.json();
                consentList = Array.isArray(consentJson?.consents) ? consentJson.consents : [];
                consentList.forEach(c => {
                    if (c?.memberId) consentMap.set(String(c.memberId), c);
                });
            }

            const pendingList = consentList
                .filter(c => c && (c.isPending || String(c.memberId || '').startsWith('pending:')))
                .map(c => ({
                    id: String(c.memberId),
                    name: c.memberName || '이름없음',
                    phone: c.phone || '',
                    phone_guardian: c.guardianPhone || '',
                    address: c.address || '',
                    course: c.course || '등록 대기(임시 서명)',
                    registeredDate: String(c.signedAt || '').slice(0, 10),
                    status: 'pending_consent',
                    isPending: true,
                }));
            allMembers = [...pendingList, ...realMembers];
            updateLockButton();

            updateKPIs();
            renderMemberList();
            renderRecentUnsignedList();

            const params = new URLSearchParams(window.location.search);
            const targetId = params.get('memberId');
            const isAuto = params.get('auto') === '1';
            const modeParam = params.get('mode');

            if (modeParam === 'admin') {
                applyViewMode('admin');
            } else if (stayInAdmin) {
                applyViewMode('admin');
            } else {
                // Default to privacy tablet sign mode (never expose other students' info)
                applyViewMode('sign');
            }

            if (targetId) {
                const found = allMembers.find(m => String(m.id) === String(targetId));
                if (found) {
                    await selectMember(found, isAuto);
                    applyViewMode(stayInAdmin ? 'admin' : 'sign');
                }
            }
        } catch (e) {
            console.error('loadAllData error:', e);
            document.getElementById('memberListContainer').innerHTML =
                '<div class="empty-state" style="color:#b91c1c;">데이터를 불러오지 못했습니다. 새로고침해 주세요.</div>';
        }
    }

    let kioskCountdownTimer = null;

    function stopKioskCountdown() {
        if (kioskCountdownTimer) {
            clearInterval(kioskCountdownTimer);
            kioskCountdownTimer = null;
        }
    }

    function applyKioskVisibilityUI(visible, expiresAt) {
        const chk = document.getElementById('chkKioskConsentVisible');
        const label = document.getElementById('kioskConsentVisibleLabel');
        stopKioskCountdown();

        if (!chk) return;
        if (!visible) {
            chk.checked = false;
            if (label) label.textContent = '키오스크 아이콘 숨김';
            return;
        }

        chk.checked = true;
        const renderTick = () => {
            if (!expiresAt) {
                if (label) label.textContent = '키오스크 아이콘 표시중';
                return;
            }
            const remainSec = Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000));
            if (remainSec <= 0) {
                stopKioskCountdown();
                chk.checked = false;
                if (label) label.textContent = '키오스크 아이콘 숨김';
                return;
            }
            const mm = Math.floor(remainSec / 60);
            const ss = String(remainSec % 60).padStart(2, '0');
            if (label) label.textContent = `키오스크 표시중 (${mm}:${ss})`;
        };

        renderTick();
        if (expiresAt) {
            kioskCountdownTimer = setInterval(renderTick, 1000);
        }
    }

    async function loadKioskVisibility() {
        try {
            const res = await fetch(`/api/sejong/consent-visibility?t=${Date.now()}`, { cache: 'no-store' });
            if (!res.ok) return;
            const data = await res.json();
            applyKioskVisibilityUI(Boolean(data?.visible), typeof data?.expiresAt === 'number' ? data.expiresAt : null);
        } catch (e) {
            console.warn('loadKioskVisibility failed:', e);
        }
    }

    async function saveKioskVisibility(visible) {
        const chk = document.getElementById('chkKioskConsentVisible');
        try {
            const res = await fetch('/api/sejong/consent-visibility', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'same-origin',
                body: JSON.stringify({ visible }),
            });
            const json = await res.json();
            if (!res.ok || !json.success) {
                if (chk) chk.checked = !visible;
                alert(json.error || '설정 저장 실패');
                return;
            }
            applyKioskVisibilityUI(Boolean(json.visible), typeof json.expiresAt === 'number' ? json.expiresAt : null);
        } catch {
            if (chk) chk.checked = !visible;
            alert('통신 오류가 발생했습니다.');
        }
    }

    window.reloadConsentData = () => loadAllData(!isSignMode);

    document.addEventListener('DOMContentLoaded', () => {
        document.getElementById('memberSearchInput')?.addEventListener('input', renderMemberList);

        document.querySelectorAll('#filterChips .filter-chip').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('#filterChips .filter-chip').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                currentFilter = btn.getAttribute('data-filter') || 'all';
                renderMemberList();
            });
        });

        const chkAll = document.getElementById('chkAll');
        chkAll?.addEventListener('change', () => {
            const checked = chkAll.checked;
            document.querySelectorAll('.consent-item').forEach(el => {
                el.checked = checked;
            });
        });

        document.querySelectorAll('.consent-item').forEach(el => {
            el.addEventListener('change', updateAllCheckboxState);
        });

        document.getElementById('fieldBirthDate')?.addEventListener('input', updateMinorVisibility);
        document.getElementById('chkIsMinorManual')?.addEventListener('change', () => {
            const box = document.getElementById('minorGuardianBox');
            const chk = document.getElementById('chkIsMinorManual');
            if (box && chk) {
                box.style.display = chk.checked ? 'block' : 'none';
            }
        });
        document.getElementById('fieldName')?.addEventListener('input', (e) => {
            document.getElementById('signNameDisplay').textContent = e.target.value.trim() || '-';
        });
        document.getElementById('consentLockPassword')?.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !e.isComposing) window.submitConsentUnlock();
        });
        document.getElementById('padSearchInput')?.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') window.runPadSearch();
        });

        const params = new URLSearchParams(window.location.search);
        if (params.get('from') === 'kiosk') {
            const backKioskBtn = document.getElementById('btnBackToKiosk');
            if (backKioskBtn) backKioskBtn.style.display = 'inline-flex';
        }
        document.getElementById('chkKioskConsentVisible')?.addEventListener('change', (e) => {
            saveKioskVisibility(Boolean(e.target.checked));
        });

        loadKioskVisibility();
        loadAllData(false);
    });
})();
