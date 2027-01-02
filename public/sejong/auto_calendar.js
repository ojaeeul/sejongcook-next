/**
 * 세종요리 출결관리 영구 자동 연도·월 · 대한민국 공휴일 엔진 (2025–2150+)
 *
 * - 매달/매해(12월→1월 포함) 실제 한국 시간(Asia/Seoul) 달력이 바뀌면
 *   별도 수동 조작 없이 자동으로 해당 연도·월을 기본 선택하고
 *   해당 연도의 법정공휴일·대체공휴일(설날·부처님오신날·추석 음력 포함)을 자동 계산합니다.
 * - 같은 달 안에서 원장님이 직접 다른 달을 조회하고 새로고침하면 선택한 달을 유지합니다.
 */
(function (global) {
    'use strict';

    var SPECIAL_HOLIDAYS = {
        '2025-01-27': '임시공휴일',
        '2025-06-03': '대통령 선거일',
        '2026-06-03': '지방선거일',
        '2028-04-12': '국회의원 선거일',
        '2030-04-03': '대통령 선거일',
        '2030-06-12': '지방선거일',
        '2032-04-14': '국회의원 선거일',
        '2034-06-14': '지방선거일',
        '2035-04-04': '대통령 선거일'
    };

    var lunarFormatter = null;
    try {
        lunarFormatter = new Intl.DateTimeFormat('en-US-u-ca-dangi', {
            timeZone: 'Asia/Seoul',
            year: 'numeric',
            month: 'numeric',
            day: 'numeric'
        });
    } catch (e) {
        lunarFormatter = null;
    }

    var yearCache = {};

    function pad2(n) {
        return String(n).padStart(2, '0');
    }

    function formatDateLocal(dt) {
        return dt.getFullYear() + '-' + pad2(dt.getMonth() + 1) + '-' + pad2(dt.getDate());
    }

    function addDays(dateStr, delta) {
        var parts = dateStr.split('-').map(Number);
        var dt = new Date(parts[0], parts[1] - 1, parts[2]);
        dt.setDate(dt.getDate() + delta);
        return formatDateLocal(dt);
    }

    function dayOfWeek(dateStr) {
        var parts = dateStr.split('-').map(Number);
        return new Date(parts[0], parts[1] - 1, parts[2]).getDay();
    }

    function getSejongNowKST() {
        var kstStr = new Date().toLocaleString('en-US', { timeZone: 'Asia/Seoul' });
        var d = new Date(kstStr);
        var year = d.getFullYear();
        var month = d.getMonth() + 1;
        var day = d.getDate();
        var hour = d.getHours();
        return {
            date: d,
            year: year,
            month: month,
            day: day,
            hour: hour,
            ym: year + '-' + pad2(month),
            ymd: year + '-' + pad2(month) + '-' + pad2(day)
        };
    }

    function getKoreanHolidaysForYear(year) {
        year = parseInt(year, 10);
        if (!year || year < 1950 || year > 2150) return {};
        if (yearCache[year]) return yearCache[year];

        var map = {};
        function addName(ds, name) {
            map[ds] = map[ds] ? map[ds] + '; ' + name : name;
        }

        var singleSubList = [];
        var multiSubList = [];

        // 1. Fixed solar statutory holidays
        addName(year + '-01-01', '신정연휴');
        addName(year + '-03-01', '삼일절');
        singleSubList.push({ date: year + '-03-01', label: '삼일절 대체 휴일' });

        if (year >= 2026) {
            addName(year + '-05-01', '노동절');
            singleSubList.push({ date: year + '-05-01', label: '노동절 대체 휴일' });
        }

        addName(year + '-05-05', '어린이날');
        singleSubList.push({ date: year + '-05-05', label: '어린이날 대체 휴일' });

        addName(year + '-06-06', '현충일');

        if (year >= 2026) {
            addName(year + '-07-17', '제헌절');
            singleSubList.push({ date: year + '-07-17', label: '제헌절 대체 휴일' });
        }

        addName(year + '-08-15', '광복절');
        singleSubList.push({ date: year + '-08-15', label: '광복절 대체 휴일' });

        addName(year + '-10-03', '개천절');
        singleSubList.push({ date: year + '-10-03', label: '개천절 대체 휴일' });

        addName(year + '-10-09', '한글날');
        singleSubList.push({ date: year + '-10-09', label: '한글날 대체 휴일' });

        addName(year + '-12-25', '기독탄신일');
        singleSubList.push({ date: year + '-12-25', label: '기독탄신일 대체 휴일' });

        // 2. Lunar statutory holidays via Korean Dangi calendar
        if (lunarFormatter) {
            for (var month = 0; month < 12; month++) {
                var daysInMonth = new Date(year, month + 1, 0).getDate();
                for (var day = 1; day <= daysInMonth; day++) {
                    var ds = year + '-' + pad2(month + 1) + '-' + pad2(day);
                    var parts = lunarFormatter.formatToParts(new Date(ds + 'T12:00:00+09:00'));
                    var lm = '';
                    var ld = 0;
                    for (var i = 0; i < parts.length; i++) {
                        if (parts[i].type === 'month') lm = parts[i].value;
                        if (parts[i].type === 'day') ld = parseInt(parts[i].value, 10);
                    }
                    if (lm === '1' && ld === 1) {
                        var s1 = addDays(ds, -1);
                        var s2 = ds;
                        var s3 = addDays(ds, 1);
                        addName(s1, '설날 전날');
                        addName(s2, '설날');
                        addName(s3, '설날 다음날');
                        multiSubList.push({ dates: [s1, s2, s3], label: '설날 대체 휴일' });
                    } else if (lm === '4' && ld === 8) {
                        addName(ds, '부처님오신날');
                        singleSubList.push({ date: ds, label: '부처님오신날 대체 휴일' });
                    } else if (lm === '8' && ld === 15) {
                        var c1 = addDays(ds, -1);
                        var c2 = ds;
                        var c3 = addDays(ds, 1);
                        addName(c1, '추석 전날');
                        addName(c2, '추석');
                        addName(c3, '추석 다음날');
                        multiSubList.push({ dates: [c1, c2, c3], label: '추석 대체 휴일' });
                    }
                }
            }
        }

        // 3. Known election & temporary holidays
        Object.keys(SPECIAL_HOLIDAYS).forEach(function (k) {
            if (k.indexOf(year + '-') === 0) addName(k, SPECIAL_HOLIDAYS[k]);
        });

        // 4. Statutory substitute holidays (1 substitute day per overlapping holiday date)
        function isOccupied(ds) {
            return Object.prototype.hasOwnProperty.call(map, ds);
        }
        function hasOverlap(ds) {
            return (map[ds] || '').indexOf('; ') !== -1;
        }
        function nextFreeWeekday(startDs) {
            var cur = addDays(startDs, 1);
            while (dayOfWeek(cur) === 0 || dayOfWeek(cur) === 6 || isOccupied(cur)) {
                cur = addDays(cur, 1);
            }
            return cur;
        }

        var usedOverlap = {};
        var pendingSubs = [];

        multiSubList.forEach(function (m) {
            var overlapDate = null;
            var hasSun = false;
            m.dates.forEach(function (ds) {
                if (hasOverlap(ds) && !overlapDate) overlapDate = ds;
                if (dayOfWeek(ds) === 0) hasSun = true;
            });
            if (overlapDate || hasSun) {
                if (overlapDate) usedOverlap[overlapDate] = true;
                pendingSubs.push({ anchor: m.dates[m.dates.length - 1], label: m.label });
            }
        });

        singleSubList.forEach(function (s) {
            if (usedOverlap[s.date]) return;
            var dow = dayOfWeek(s.date);
            if (dow === 0 || dow === 6 || hasOverlap(s.date)) {
                if (hasOverlap(s.date)) usedOverlap[s.date] = true;
                pendingSubs.push({ anchor: s.date, label: s.label });
            }
        });

        pendingSubs.sort(function (a, b) {
            return a.anchor.localeCompare(b.anchor);
        });
        pendingSubs.forEach(function (sub) {
            addName(nextFreeWeekday(sub.anchor), sub.label);
        });

        yearCache[year] = map;
        return map;
    }

    function buildKoreanHolidaysMap(fromYear, toYear) {
        var now = getSejongNowKST();
        var start = fromYear || Math.min(2025, now.year - 1);
        var end = toYear || Math.max(2035, now.year + 5);
        var merged = {};
        for (var y = start; y <= end; y++) {
            Object.assign(merged, getKoreanHolidaysForYear(y));
        }
        return merged;
    }

    function ensureKoreanHolidaysYear(targetMap, year) {
        if (!targetMap) return {};
        year = parseInt(year, 10);
        if (!year) return targetMap;
        var years = [year - 1, year, year + 1];
        years.forEach(function (y) {
            Object.assign(targetMap, getKoreanHolidaysForYear(y));
        });
        return targetMap;
    }

    async function hydrateKoreanHolidaysFromServer(targetMap, fromYear, toYear) {
        try {
            var now = getSejongNowKST();
            var f = fromYear || Math.min(2025, now.year - 1);
            var t = toYear || Math.max(2035, now.year + 5);
            var res = await fetch('/api/sejong/korean-holidays?from=' + f + '&to=' + t);
            if (!res.ok) return false;
            var data = await res.json();
            if (data && data.holidays && targetMap) {
                Object.assign(targetMap, data.holidays);
                return true;
            }
        } catch (e) {
            // Local Intl calculation already provides full coverage
        }
        return false;
    }

    /**
     * Resolves default { year, month } with automatic real-world month/year rollover.
     * - URL params (?year=YYYY&month=M) always win.
     * - When the real KST calendar month changes (e.g. 2026-12 -> 2027-01),
     *   stale localStorage values are automatically replaced with the real current year/month.
     * - Within the same real KST calendar month, manual navigation persists across reloads.
     */
    function resolveSejongDefaultYearMonth(yearKey, monthKey, seenYmKey, urlParams) {
        var now = getSejongNowKST();
        var params = urlParams || new URLSearchParams(global.location.search);
        var urlYear = parseInt(params.get('year'), 10);
        var urlMonth = parseInt(params.get('month'), 10);

        if (urlYear && urlMonth) {
            localStorage.setItem(yearKey, String(urlYear));
            localStorage.setItem(monthKey, String(urlMonth));
            localStorage.setItem(seenYmKey, now.ym);
            return { year: urlYear, month: urlMonth, rolledOver: false, currentYm: now.ym };
        }

        var lastSeenYm = localStorage.getItem(seenYmKey);
        if (lastSeenYm !== now.ym) {
            // New month or new year detected -> auto-select current KST year & month permanently
            localStorage.setItem(yearKey, String(now.year));
            localStorage.setItem(monthKey, String(now.month));
            localStorage.setItem(seenYmKey, now.ym);
            return { year: now.year, month: now.month, rolledOver: true, currentYm: now.ym };
        }

        var savedYear = parseInt(localStorage.getItem(yearKey), 10);
        var savedMonth = parseInt(localStorage.getItem(monthKey), 10);
        return {
            year: savedYear || now.year,
            month: (savedMonth >= 1 && savedMonth <= 12) ? savedMonth : now.month,
            rolledOver: false,
            currentYm: now.ym
        };
    }

    // Auto-rollover guard for index.html / shared entry pages:
    // Whenever a new real-world month starts (including Dec -> Jan), prepare sheet state automatically.
    function syncSejongRolloverState() {
        var now = getSejongNowKST();
        if (localStorage.getItem('sejong_sheet_seen_ym') !== now.ym) {
            localStorage.setItem('sejong_currentYear', String(now.year));
            localStorage.setItem('sejong_currentMonth', String(now.month));
            localStorage.setItem('sejong_sheet_seen_ym', now.ym);
        }
        if (localStorage.getItem('sejong_tuition_seen_ym') !== now.ym) {
            localStorage.setItem('sejong_tuition_currentYear', String(now.year));
            localStorage.setItem('sejong_tuition_currentMonth', String(now.month));
            localStorage.setItem('sejong_tuition_seen_ym', now.ym);
        }
        if (localStorage.getItem('sejong_daily_seen_ymd') !== now.ymd) {
            localStorage.setItem('sejong_daily_date', now.ymd);
            localStorage.setItem('sejong_daily_seen_ymd', now.ymd);
        }
    }

    global.getSejongNowKST = getSejongNowKST;
    global.getKoreanHolidaysForYear = getKoreanHolidaysForYear;
    global.buildKoreanHolidaysMap = buildKoreanHolidaysMap;
    global.ensureKoreanHolidaysYear = ensureKoreanHolidaysYear;
    global.hydrateKoreanHolidaysFromServer = hydrateKoreanHolidaysFromServer;
    global.resolveSejongDefaultYearMonth = resolveSejongDefaultYearMonth;
    global.syncSejongRolloverState = syncSejongRolloverState;

    // Run rollover check immediately on load for all /sejong/ pages that include this script
    try {
        syncSejongRolloverState();
    } catch (e) {
        // Ignore storage errors (e.g. private browsing)
    }
})(window);
