'use client';

import InfoPageShell, { InfoPageContainer } from "@/components/InfoPageShell";
import ActionButtons from "@/components/ActionButtons";
import Editor from "@/components/Editor";
import { useSearchParams, useRouter } from "next/navigation";
import { useState, useEffect, Suspense } from "react";
import SuccessModal from "@/components/SuccessModal";

const INITIAL_CONTENT = `
        <div class="font-sans">
            <!-- Original Content (Restored) -->
            <div style="margin-top: 20px; margin-bottom: 20px;">
                <div class="text-lg font-bold border-l-4 border-orange-500 pl-2 mb-2">관련학과 소개</div>
            </div>

            <div style="text-align: left; margin-bottom: 20px;">
                <img src="/img_up/shop_pds/sejongcook/farm/sub0405--dae-hak1584001839.png" alt="대학진학 관련학과" style="max-width: 100%; border-radius: 8px;" />
            </div>

            <p class="mb-4 text-gray-700">
                조리 및 제과제빵 관련 학과로의 진학을 희망하는 학생들을 위한 입시 정보입니다.
            </p>

            <table class="tg" style="width: 100%; border-collapse: collapse; margin-bottom: 40px;">
                <colgroup>
                    <col style="width: 20%">
                    <col style="width: 80%">
                </colgroup>
                <thead>
                    <tr>
                        <th class="tg-header" style="background:#f0f0f0; padding:10px; border:1px solid #ddd; font-weight:bold; text-align:center;">구분</th>
                        <th class="tg-header" style="background:#f0f0f0; padding:10px; border:1px solid #ddd; font-weight:bold; text-align:center;">내용</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td class="tg-label" style="padding:10px; border:1px solid #ddd; text-align:center; font-weight:bold;">지원자격</td>
                        <td class="tg-content" style="padding:10px; border:1px solid #ddd;">
                            고등학교 졸업자 또는 예정자 (검정고시 합격자 포함)
                        </td>
                    </tr>
                    <tr>
                        <td class="tg-label" style="padding:10px; border:1px solid #ddd; text-align:center; font-weight:bold;">전형방법</td>
                        <td class="tg-content" style="padding:10px; border:1px solid #ddd;">
                            <ul style="list-style-type: disc; padding-left: 20px;">
                                <li><strong>일반(학생부)전형:</strong> 학생부 교과 성적 + 출결(출석률) + 면접</li>
                                <li><strong>특별전형:</strong> 자격증 소지자, 각종 대회 입상자 (출결·기본 성적 반영)</li>
                                <li><strong>독자전형:</strong> 학교장 추천, 취업 희망자 등</li>
                            </ul>
                        </td>
                    </tr>
                    <tr>
                        <td class="tg-label" style="padding:10px; border:1px solid #ddd; text-align:center; font-weight:bold;">주요대학</td>
                        <td class="tg-content" style="padding:15px; border:1px solid #ddd;">
                            <div class="university-list">
                                <p style="margin-bottom: 12px; border-bottom: 1px dotted #ccc; padding-bottom: 5px;">
                                    <strong style="color:#e65100; font-size:1.1em;">[서울권 4년제]</strong><br>
                                    <span style="display:block; margin-top:5px; line-height:1.6;">
                                    경희대, 세종대, 숙명여대, 경기대, 상명대, 한성대 등
                                    </span>
                                </p>
                                <p style="margin-bottom: 5px;">
                                    <strong style="color:#e65100; font-size:1.1em;">[수도권/전문대]</strong><br>
                                    <span style="display:block; margin-top:5px; line-height:1.6;">
                                    우송대, 을지대, 수원대, 한국관광대, 청강문화산업대, 한양여대, 배화여대 등
                                    </span>
                                </p>
                            </div>
                        </td>
                    </tr>
                    <tr>
                        <td class="tg-label" style="padding:10px; border:1px solid #ddd; text-align:center; font-weight:bold;">졸업 후 진로</td>
                        <td class="tg-content" style="padding:10px; border:1px solid #ddd;">
                            호텔 조리사, 제과제빵사, 푸드스타일리스트, 외식업체 매니저 등
                        </td>
                    </tr>
                </tbody>
            </table>

            <!-- New Detailed Guide -->
            <div style="margin-top: 40px; margin-bottom: 20px;">
                <div class="text-lg font-bold border-l-4 border-blue-500 pl-2 mb-2">대학 진학 심층 가이드 (등급컷 & 전략)</div>
            </div>

            <p class="mb-4 text-gray-700">
                주요 대학의 합격 등급 컷과 구체적인 합격 전략을 확인하세요.
            </p>

            <!-- University Table -->
            <div class="space-y-8 mb-8">
                <!-- 4-Year Universities (Seoul/Gyeonggi) -->
                <div class="bg-white rounded-lg border border-gray-200 overflow-hidden shadow-sm">
                    <div class="bg-gray-100 px-4 py-3 border-b border-gray-200 font-bold text-lg flex justify-between items-center">
                        <span>🎓 서울/수도권 4년제 대학교</span>
                        <span class="text-xs font-normal text-gray-500 bg-white px-2 py-1 rounded border">최상위권 목표</span>
                    </div>
                    <div class="p-4">
                        <table class="w-full text-sm">
                            <thead class="bg-gray-50 text-gray-700">
                                <tr>
                                    <th class="p-2 text-left w-1/4">대학명</th>
                                    <th class="p-2 text-left w-1/4">학과</th>
                                    <th class="p-2 text-left w-1/2">합격 등급 (2024~2025 기준)</th>
                                </tr>
                            </thead>
                            <tbody class="divide-y divide-gray-100">
                                <tr>
                                    <td class="p-2 font-bold">경희대학교<br><span class="text-xs font-normal text-gray-500">(서울/국제)</span></td>
                                    <td class="p-2">조리&푸드디자인학과<br>외식경영학과</td>
                                    <td class="p-2">
                                        <div class="font-bold text-blue-600">학생부교과: 1.8 ~ 2.0등급</div>
                                        <div class="text-xs text-gray-600 mt-1">
                                            * 네오르네상스(종합): 2.5 ~ 3.0등급 (활동 중요)<br>
                                            * 수능 최저학력기준 충족 필요
                                        </div>
                                    </td>
                                </tr>
                                <tr>
                                    <td class="p-2 font-bold">세종대학교<br><span class="text-xs font-normal text-gray-500">(서울)</span></td>
                                    <td class="p-2">호텔외식경영학부</td>
                                    <td class="p-2">
                                        <div class="font-bold text-blue-600">학생부교과: 2.1 ~ 2.3등급</div>
                                        <div class="text-xs text-gray-600 mt-1">
                                            * 창의인재(종합-면접형): 3.0등급 내외<br>
                                            * 면접 비중이 높음
                                        </div>
                                    </td>
                                </tr>
                                <tr>
                                    <td class="p-2 font-bold">경기대학교<br><span class="text-xs font-normal text-gray-500">(수원/서울)</span></td>
                                    <td class="p-2">외식조리전공</td>
                                    <td class="p-2">
                                        <div class="text-gray-800">교과: 2.8 ~ 3.2등급</div>
                                        <div class="text-xs text-gray-600 mt-1">
                                            * 종합전형: 3.5등급 전후까지 합격 사례<br>
                                            * 실기 위주보다는 학업 역량 중시
                                        </div>
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </div>

                <!-- Specialized Universities -->
                <div class="bg-white rounded-lg border border-gray-200 overflow-hidden shadow-sm">
                    <div class="bg-gray-100 px-4 py-3 border-b border-gray-200 font-bold text-lg flex justify-between items-center">
                        <span>🔪 조리 특성화/전문대학교</span>
                        <span class="text-xs font-normal text-gray-500 bg-white px-2 py-1 rounded border">실무 중심</span>
                    </div>
                    <div class="p-4">
                        <table class="w-full text-sm">
                            <thead class="bg-gray-50 text-gray-700">
                                <tr>
                                    <th class="p-2 text-left w-1/4">대학명</th>
                                    <th class="p-2 text-left w-1/4">학과</th>
                                    <th class="p-2 text-left w-1/2">합격 등급 / 특징</th>
                                </tr>
                            </thead>
                            <tbody class="divide-y divide-gray-100">
                                <tr>
                                    <td class="p-2 font-bold">우송대학교<br><span class="text-xs font-normal text-gray-500">(대전)</span></td>
                                    <td class="p-2">외식조리학부<br>(글로벌조리 등)</td>
                                    <td class="p-2">
                                        <div class="font-bold text-green-600">교과: 3.6 ~ 4.0등급</div>
                                        <div class="text-xs text-gray-600 mt-1">
                                            * 종합(면접형): 4.0 ~ 5.0등급까지 다양<br>
                                            * 영어 수업 가능한 글로벌 전형 별도 운영
                                        </div>
                                    </td>
                                </tr>
                                <tr>
                                    <td class="p-2 font-bold" style="background-color: #fff8e1;">배화여자대학교<br><span class="text-xs font-normal text-gray-500">(서울 종로)</span></td>
                                    <td class="p-2" style="background-color: #fff8e1;">조리학과 K-푸드전공<br>외식조리디저트전공</td>
                                    <td class="p-2" style="background-color: #fff8e1;">
                                        <div class="font-bold text-orange-600">평균 4.2 ~ 4.8등급</div>
                                        <div class="text-xs text-gray-800 mt-1">
                                            * <strong>K-푸드(구 전통조리)</strong>: 평균 4.8 / 최저 6.5<br>
                                            * <strong>외식디저트</strong>: 평균 4.2 / 최저 5.1<br>
                                            * 서울권 유일 전통조리 특화, 취업률 우수
                                        </div>
                                    </td>
                                </tr>
                                <tr>
                                    <td class="p-2 font-bold">한국관광대<br><span class="text-xs font-normal text-gray-500">(이천)</span></td>
                                    <td class="p-2">호텔조리과</td>
                                    <td class="p-2">
                                        <div class="text-gray-800">평균 4.5등급 (최저 7등급대)</div>
                                        <div class="text-xs text-gray-600 mt-1">
                                            * 면접 비중이 매우 높음 (성적 낮아도 도전 가능)<br>
                                            * 유학 및 해외 취업 프로그램 우수
                                        </div>
                                    </td>
                                </tr>
                                <tr>
                                    <td class="p-2 font-bold">대림대학교<br><span class="text-xs font-normal text-gray-500">(안양)</span></td>
                                    <td class="p-2">호텔조리과</td>
                                    <td class="p-2">
                                        <div class="text-gray-800">일반고: 4.5 ~ 5.0등급</div>
                                        <div class="text-xs text-gray-600 mt-1">
                                            * 특성화고 전형은 등급 컷이 더 높음<br>
                                            * 수도권 접근성 좋아 경쟁률 상승세
                                        </div>
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </div>

                <!-- Regional Universities (Gimpo/Incheon/Seoul Outskirts) -->
                <div class="bg-white rounded-lg border border-gray-200 overflow-hidden shadow-sm">
                    <div class="bg-gray-100 px-4 py-3 border-b border-gray-200 font-bold text-lg flex justify-between items-center">
                        <span>🚌 김포/인천/서울근교 전문대</span>
                        <span class="text-xs font-normal text-gray-500 bg-white px-2 py-1 rounded border">통학 가능 추천</span>
                    </div>
                    <div class="p-4">
                        <table class="w-full text-sm">
                            <thead class="bg-gray-50 text-gray-700">
                                <tr>
                                    <th class="p-2 text-left w-1/4">대학명</th>
                                    <th class="p-2 text-left w-1/4">학과</th>
                                    <th class="p-2 text-left w-1/2">합격 등급 / 특징 (2025 기준)</th>
                                </tr>
                            </thead>
                            <tbody class="divide-y divide-gray-100">
                                <tr>
                                    <td class="p-2 font-bold">김포대학교<br><span class="text-xs font-normal text-gray-500">(김포)</span></td>
                                    <td class="p-2">호텔제과제빵과<br>호텔조리과</td>
                                    <td class="p-2">
                                        <div class="font-bold text-gray-700">평균 3.8 ~ 5.3등급</div>
                                        <div class="text-xs text-gray-600 mt-1">
                                            * <strong>제과제빵</strong>: 수시1차 평균 3.8 / 2차 5.3<br>
                                            * 김포 거주 학생 통학 최적, 실습 위주 교육
                                        </div>
                                    </td>
                                </tr>
                                <tr>
                                    <td class="p-2 font-bold">부천대학교<br><span class="text-xs font-normal text-gray-500">(부천)</span></td>
                                    <td class="p-2">호텔외식조리학과</td>
                                    <td class="p-2">
                                        <div class="font-bold text-gray-700">평균 4.0 ~ 5.8등급</div>
                                        <div class="text-xs text-gray-600 mt-1">
                                            * <strong>수시 1차</strong>: 일반고 평균 4.0 / 최저 6.0<br>
                                            * 김포/인천 지역 학생 선호도 높음
                                        </div>
                                    </td>
                                </tr>
                                <tr>
                                    <td class="p-2 font-bold">경인여자대학교<br><span class="text-xs font-normal text-gray-500">(인천 계양)</span></td>
                                    <td class="p-2">호텔조리베이커리과</td>
                                    <td class="p-2">
                                        <div class="font-bold text-gray-700">평균 5.2등급 (수시1차)</div>
                                        <div class="text-xs text-gray-600 mt-1">
                                            * 계양구 위치 주차/교통 편리<br>
                                            * 최우수 1개 학기 성적만 반영 (전략 지원 가능)
                                        </div>
                                    </td>
                                </tr>
                                <tr>
                                    <td class="p-2 font-bold">유한대학교<br><span class="text-xs font-normal text-gray-500">(부천/서울경계)</span></td>
                                    <td class="p-2">호텔조리전공</td>
                                    <td class="p-2">
                                        <div class="font-bold text-gray-700">평균 5.0 ~ 6.2등급</div>
                                        <div class="text-xs text-gray-600 mt-1">
                                            * <strong>수시 2차</strong>: 평균 5.0 / 최저 4.1<br>
                                            * 1호선 역곡/온수역 인접으로 서울 통학 용이
                                        </div>
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            <!-- Detailed Strategy (Academics, Attendance & Certifications) -->
            <div class="bg-orange-50 p-6 rounded-lg border border-orange-100 mb-8">
                <h3 class="font-bold text-xl mb-3 text-center text-orange-800">🚀 합격을 위한 필수 준비 전략</h3>
                <p class="text-sm text-center text-gray-700 mb-6">
                    조리·제과제빵 관련 대학 진학은 실기·자격증뿐만 아니라 <strong>학교 출석률(출결)과 내신 성적</strong>이 합격을 결정하는 핵심 기본기입니다.
                </p>

                <!-- Key Analysis Banner: Attendance & Grades -->
                <div class="bg-white p-5 rounded-lg shadow-sm border-l-4 border-orange-500 mb-6">
                    <h4 class="font-bold text-base text-orange-800 mb-2">📊 입시 분석: 왜 '학교 출석률'과 '내신 성적'이 중요할까요?</h4>
                    <div class="grid md:grid-cols-2 gap-4 text-sm text-gray-700">
                        <div class="bg-orange-50/60 p-3 rounded">
                            <strong class="block text-gray-900 mb-1">1) 출석률(출결) = 성실성·현장 적응력의 가장 확실한 척도</strong>
                            조리·외식 현장은 위생, 시간 엄수, 팀워크가 생명입니다. 대학 수시(교과·종합·면접·특기자)에서 <strong>미인정 결석·지각·조퇴가 누적되면 자격증이나 실기·면접 점수가 좋아도 감점 또는 불합격 요인</strong>이 되므로, 고교 3년간 미인정 출결 0회(개근)를 목표로 관리해야 합니다.
                        </div>
                        <div class="bg-orange-50/60 p-3 rounded">
                            <strong class="block text-gray-900 mb-1">2) 내신 성적 = 지원 대학 폭과 합격 안정권 결정</strong>
                            상위권 4년제(1~3등급대)는 물론 전문대 수시(3~5등급대)에서도 <strong>일정 수준 이상의 내신 성적</strong>이 뒷받침되어야 안정 지원이 가능합니다. 전 과목이 어렵다면 대학별 반영 학기(최우수 1~2개 학기 등)를 겨냥해 꾸준히 성적을 유지·상승시키는 전략이 필요합니다.
                        </div>
                    </div>
                </div>
                
                <div class="grid md:grid-cols-3 gap-6">
                    <!-- Strategy 1: Attendance & Grades -->
                    <div class="bg-white p-5 rounded shadow-sm border border-orange-100">
                        <div class="text-center mb-3">
                            <span class="text-3xl">📅</span>
                            <h4 class="font-bold text-lg mt-2">출결(출석률) & 성적 관리</h4>
                        </div>
                        <ul class="text-sm text-gray-700 space-y-2">
                            <li><strong>출석률 100% 지향:</strong> 무단(미인정) 결석·지각·조퇴는 학생부 종합·면접 전형에서 가장 먼저 감점되는 요소입니다.</li>
                            <li><strong>내신 등급 방어:</strong> 교과 성적이 기본 합격선을 만들고, 1학년보다 2·3학년 성적이 상승하는 추이가 특히 유리합니다.</li>
                            <li><strong>반영 교과 전략:</strong> 희망 대학의 반영 과목/학기(예: 최우수 1~2개 학기)를 파악해 선택과 집중을 하세요.</li>
                        </ul>
                    </div>

                    <!-- Strategy 2: Student Record -->
                    <div class="bg-white p-5 rounded shadow-sm border border-orange-100">
                        <div class="text-center mb-3">
                            <span class="text-3xl">📝</span>
                            <h4 class="font-bold text-lg mt-2">생활기록부 (생기부) 관리</h4>
                        </div>
                        <ul class="text-sm text-gray-700 space-y-2">
                            <li><strong>진로 활동:</strong> '요리' 하나에만 국한되지 말고, '식품 영양', '경영', '푸드 테크' 등 확장된 관심을 보여주세요.</li>
                            <li><strong>세특(세부능력 및 특기사항):</strong> 일반 교과목 수행평가에서도 조리 관련 주제를 녹여내세요. (예: 화학 시간에 식재료의 변화 원리 탐구)</li>
                            <li><strong>자율/동아리:</strong> 단순히 '요리했다'가 아니라, '어떤 문제를 해결하기 위해 어떤 요리를 기획했는지' 과정이 중요합니다.</li>
                        </ul>
                    </div>

                    <!-- Strategy 3: Certifications & Practical -->
                    <div class="bg-white p-5 rounded shadow-sm border border-orange-100">
                        <div class="text-center mb-3">
                            <span class="text-3xl">🔪</span>
                            <h4 class="font-bold text-lg mt-2">자격증 & 실무 능력</h4>
                        </div>
                        <ul class="text-sm text-gray-700 space-y-2">
                            <li><strong>다자격증 취득:</strong> 한식, 양식, 중식, 제과, 제빵 등 다양한 자격증은 성실함과 전공 적합성을 증명하는 가장 확실한 지표입니다.</li>
                            <li><strong>대회 수상:</strong> 교내외 요리 대회 수상 경력은 실기 능력을 객관적으로 입증할 수 있는 강력한 무기입니다.</li>
                            <li><strong>포트폴리오:</strong> 자신이 만든 요리 사진, 레시피 개발 과정 등을 기록한 포트폴리오는 면접 시 큰 가산점이 됩니다.</li>
                        </ul>
                    </div>
                </div>
            </div>

            <!-- Deep Interview Master Class -->
            <div class="bg-indigo-900 rounded-xl overflow-hidden shadow-2xl mb-12 text-white">
                <div class="p-8 text-center border-b border-indigo-800 bg-gradient-to-r from-purple-900 to-indigo-900">
                    <span class="inline-block px-3 py-1 bg-yellow-400 text-indigo-900 rounded-full text-xs font-bold mb-3">합격의 열쇠</span>
                    <h3 class="text-3xl font-bold mb-2">💎 심층 면접 마스터 클래스</h3>
                    <p class="text-indigo-200">단순한 암기가 아닌, '나'만의 스토리를 완성하는 심층 전략 가이드</p>
                </div>

                <div class="p-8 space-y-10 bg-indigo-50">
                    
                    <!-- 1. Key Competencies -->
                    <div class="grid md:grid-cols-3 gap-6">
                        <div class="bg-white p-6 rounded-lg shadow-sm border-l-4 border-indigo-600 text-gray-800">
                            <div class="text-3xl mb-3">🔥</div>
                            <h4 class="font-bold text-lg mb-2">진정성 (Sincerity)</h4>
                            <p class="text-sm text-gray-600">화려한 스펙보다 중요한 것은 요리를 향한 꾸준한 관심과 태도입니다. 솔직한 나의 이야기를 들려주세요.</p>
                        </div>
                        <div class="bg-white p-6 rounded-lg shadow-sm border-l-4 border-purple-600 text-gray-800">
                            <div class="text-3xl mb-3">💡</div>
                            <h4 class="font-bold text-lg mb-2">전문성 (Knowledge)</h4>
                            <p class="text-sm text-gray-600">푸드테크, 비건 등 최신 트렌드에 대한 본인의 견해를 정리하여 준비된 인재임을 증명하세요.</p>
                        </div>
                        <div class="bg-white p-6 rounded-lg shadow-sm border-l-4 border-pink-600 text-gray-800">
                            <div class="text-3xl mb-3">🌱</div>
                            <h4 class="font-bold text-lg mb-2">잠재력 (Potential)</h4>
                            <p class="text-sm text-gray-600">현재의 실력보다 중요한 것은 입학 후 어떻게 성장할 것인가에 대한 구체적인 비전입니다.</p>
                        </div>
                    </div>

                    <!-- 2. Basic Q&A -->
                    <div>
                        <h4 class="flex items-center text-xl font-bold text-indigo-900 mb-4">
                            <span class="w-8 h-8 bg-indigo-600 text-white rounded-full flex items-center justify-center mr-3 text-sm">1</span>
                            필수 기본 질문 공략
                        </h4>
                        <div class="space-y-4">
                            <div class="bg-white p-5 rounded border border-gray-200">
                                <p class="font-bold text-lg mb-2 text-gray-800">Q. 자기소개를 해보세요.</p>
                                <div class="bg-gray-50 p-3 rounded text-sm text-gray-600 border-l-2 border-indigo-400">
                                    <strong>💡 답변 포인트:</strong> "저는 OO한 요리사입니다"로 시작하여 자신의 강점(성실함, 도전정신 등)을 경험과 연결하세요. <br>
                                    예) 좋아하는 식재료에 비유하거나, 요리를 시작하게 된 결정적인 계기를 짧은 스토리로 전달.
                                </div>
                            </div>
                            <div class="bg-white p-5 rounded border border-gray-200">
                                <p class="font-bold text-lg mb-2 text-gray-800">Q. 우리 대학(학과)에 지원한 이유는?</p>
                                <div class="bg-gray-50 p-3 rounded text-sm text-gray-600 border-l-2 border-indigo-400">
                                    <strong>💡 답변 포인트:</strong> 학교 홈페이지를 정독하세요. 해당 학교만의 커리큘럼, 동아리, 교수진, 인재상을 언급하며 "이 학교여야만 하는 이유"를 구체적으로 어필해야 합니다.
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- 3. Trend Q&A -->
                    <div>
                        <h4 class="flex items-center text-xl font-bold text-indigo-900 mb-4">
                            <span class="w-8 h-8 bg-purple-600 text-white rounded-full flex items-center justify-center mr-3 text-sm">2</span>
                            시사 & 트렌드 심층 질문 (변별력 UP)
                        </h4>
                        <div class="grid md:grid-cols-2 gap-4">
                            <div class="bg-white p-5 rounded border border-gray-200 hover:shadow-md transition-shadow">
                                <span class="text-xs font-bold text-green-600 bg-green-100 px-2 py-1 rounded mb-2 inline-block">필수 키워드</span>
                                <p class="font-bold text-gray-800 mb-2">Q. 푸드테크(FoodTech) 위기에 대해 어떻게 생각하나요?</p>
                                <p class="text-xs text-gray-500 mb-3">#로봇조리 #대체식품 #개인맞춤형</p>
                                <p class="text-sm text-gray-700">
                                    "단순한 기술 도입을 넘어, 로봇이 효율성을 높여줄 때 인간 셰프는 '창의성'과 '감성'에 더 집중할 수 있다는 긍정적인 상호보완 관계를 강조합니다."
                                </p>
                            </div>
                            <div class="bg-white p-5 rounded border border-gray-200 hover:shadow-md transition-shadow">
                                <span class="text-xs font-bold text-green-600 bg-green-100 px-2 py-1 rounded mb-2 inline-block">필수 키워드</span>
                                <p class="font-bold text-gray-800 mb-2">Q. 비건(Vegan) & 지속가능한 미식</p>
                                <p class="text-xs text-gray-500 mb-3">#가치소비 #환경보호 #식물성단백질</p>
                                <p class="text-sm text-gray-700">
                                    "비건은 일시적 유행이 아닌 필수 흐름입니다. 채소 본연의 맛을 살리는 조리법을 연구하여, 비건이 아니더라도 맛있게 즐길 수 있는 메뉴를 개발하고 싶습니다."
                                </p>
                            </div>
                            <div class="bg-white p-5 rounded border border-gray-200 hover:shadow-md transition-shadow">
                                <span class="text-xs font-bold text-green-600 bg-green-100 px-2 py-1 rounded mb-2 inline-block">필수 키워드</span>
                                <p class="font-bold text-gray-800 mb-2">Q. HMR (가정간편식) 시장의 성장</p>
                                <p class="text-xs text-gray-500 mb-3">#RMR #밀키트 #편의성vs퀄리티</p>
                                <p class="text-sm text-gray-700">
                                    "HMR은 셰프의 요리를 대중화하는 기회입니다. 영양 불균형 문제를 해결할 수 있는 '프리미엄 건강 간편식'을 개발해보고 싶다는 포부를 밝히세요."
                                </p>
                            </div>
                            <div class="bg-white p-5 rounded border border-gray-200 hover:shadow-md transition-shadow">
                                <span class="text-xs font-bold text-green-600 bg-green-100 px-2 py-1 rounded mb-2 inline-block">필수 키워드</span>
                                <p class="font-bold text-gray-800 mb-2">Q. 저속노화 식단 (건강 트렌드)</p>
                                <p class="text-xs text-gray-500 mb-3">#혈당관리 #저당 #건강한탄수화물</p>
                                <p class="text-sm text-gray-700">
                                    "건강은 외식업의 핵심 가치입니다. 자극적인 맛보다는 기본 식재료의 조화를 통해 맛과 건강을 모두 잡는 레시피를 연구하겠습니다."
                                </p>
                            </div>
                        </div>
                    </div>

                    <!-- 4. Final Tips -->
                    <div class="bg-yellow-50 border border-yellow-200 rounded-lg p-6">
                        <h4 class="font-bold text-lg text-yellow-800 mb-3">🚀 면접관의 마음을 사로잡는 마지막 팁!</h4>
                        <ul class="list-disc list-inside text-sm text-gray-700 space-y-2">
                            <li><strong>두괄식 답변:</strong> 결론부터 말하고 이유를 설명하세요. (면접관은 하루 종일 수많은 학생을 만납니다.)</li>
                            <li><strong>아이컨택 & 미소:</strong> 답변 내용을 까먹더라도, 자신감 있는 미소와 눈맞춤은 잃지 마세요. 태도 점수가 큽니다.</li>
                            <li><strong>마지막 한마디:</strong> 꼭 준비하세요. "떨어지더라도 이 학교를 목표로 재도전하겠다"는 패기나, 면접 기회에 대한 감사를 진심으로 전하세요.</li>
                        </ul>
                    </div>

                </div>
            </div>

            <!-- Career & Educator Path After University -->
            <div style="margin-top: 40px; margin-bottom: 20px;">
                <div class="text-lg font-bold border-l-4 border-emerald-600 pl-2 mb-2">대학 진학 후 조리 교육자(교사·교수·강사) 진로 가이드</div>
            </div>

            <p class="mb-6 text-gray-700">
                조리·외식 분야 대학 진학 후 특성화고 교사, 대학 교수, 전문 훈련기관 강사 등 교육자로 진출하기 위한 단계별 준비 경로입니다.
            </p>

            <div class="space-y-6 mb-10">
                <!-- 1. Middle/High School Teacher -->
                <div class="bg-white rounded-lg border border-gray-200 overflow-hidden shadow-sm">
                    <div class="bg-emerald-50 px-5 py-3 border-b border-emerald-100 font-bold text-lg text-emerald-900 flex flex-wrap justify-between items-center gap-2">
                        <span>1. 중·고등학교 조리 교사 (특성화고·조리고 등)</span>
                        <span class="text-xs font-semibold text-emerald-700 bg-white px-2.5 py-1 rounded border border-emerald-200">중등교원자격증 · 임용/사립 채용</span>
                    </div>
                    <div class="p-5 text-sm text-gray-700 space-y-3 leading-relaxed">
                        <p>
                            <strong>중등교원자격증(정교사 2급 또는 실기교사)</strong>을 취득하여 국·공립 임용고시 또는 사립학교 채용에 지원해야 합니다.
                        </p>
                        <ul class="list-disc pl-5 space-y-2">
                            <li>
                                <strong>학부 진학 (교직이수 가능 학과):</strong> 4년제 대학교의 호텔조리학과, 외식조리학과, 식품조리학과 중 교육부로부터 교직과정이 승인된 학과(예: 경희대, 세종대, 경기대, 우송대, 국민대, 청운대 등)에 진학하여 교직이수 선발을 거쳐야 합니다.
                                <span class="text-gray-600">(2·3년제 전문대의 경우 일부 학과에서 ‘실기교사’ 자격 취득 가능)</span>
                            </li>
                            <li>
                                <strong>교육대학원 진학:</strong> 학부에서 교직이수를 못 했으나 조리·식품 관련 전공 학사 학위가 있는 경우, 조리교육전공이 개설된 교육대학원(예: 남부대, 동국대 사찰음식조리교육 등)에 진학해 석사 학위와 교원자격증을 취득할 수 있습니다.
                                <span class="text-amber-700 font-medium">(단, 입학 전 모집요강에서 교원자격증 무시험검정 발급 가능 여부를 반드시 확인해야 합니다.)</span>
                            </li>
                        </ul>
                    </div>
                </div>

                <!-- 2. University Professor / Lecturer -->
                <div class="bg-white rounded-lg border border-gray-200 overflow-hidden shadow-sm">
                    <div class="bg-blue-50 px-5 py-3 border-b border-blue-100 font-bold text-lg text-blue-900 flex flex-wrap justify-between items-center gap-2">
                        <span>2. 대학교 조리학과 교수 및 강사 (2·3년제 전문대 / 4년제 대학)</span>
                        <span class="text-xs font-semibold text-blue-700 bg-white px-2.5 py-1 rounded border border-blue-200">석·박사 학위 + 현장 경력</span>
                    </div>
                    <div class="p-5 text-sm text-gray-700 space-y-3 leading-relaxed">
                        <p>
                            대학 강단에 서기 위해서는 <strong>최종 학위(석·박사)</strong>와 <strong>산업체 현장 실무 경력</strong> 두 가지가 핵심입니다.
                        </p>
                        <ul class="list-disc pl-5 space-y-2">
                            <li>
                                <strong>학부 진학:</strong> 조리학, 외식경영학, 식품영양학, 식품공학 등 관련 학과 졸업
                            </li>
                            <li>
                                <strong>대학원 진학 (일반대학원·특수대학원):</strong>
                                <ul class="list-circle pl-5 mt-1.5 space-y-1.5 text-gray-600">
                                    <li><strong>전공:</strong> 조리학, 외식경영학, 식품조리과학, 호텔외식경영학 등이 개설된 대학원(경희대, 세종대, 경기대, 우송대, 영산대 등)에 진학합니다.</li>
                                    <li><strong>학위 수준:</strong> 전문대학은 <strong>석사 이상 + 현장 경력(보통 3~5년 이상)</strong>이 주요 요건이며, 4년제 대학 전임교수는 <strong>박사 학위 + KCI/SCOPUS급 연구 실적(논문)</strong>이 필수적으로 요구됩니다.</li>
                                </ul>
                            </li>
                        </ul>
                    </div>
                </div>

                <!-- 3. Vocational School / Culinary Academy / Gov Training Instructor -->
                <div class="bg-white rounded-lg border border-gray-200 overflow-hidden shadow-sm">
                    <div class="bg-orange-50 px-5 py-3 border-b border-orange-100 font-bold text-lg text-orange-900 flex flex-wrap justify-between items-center gap-2">
                        <span>3. 직업전문학교·요리학원·국비지원 훈련기관 강사</span>
                        <span class="text-xs font-semibold text-orange-700 bg-white px-2.5 py-1 rounded border border-orange-200">실무 경력 · 국가자격증 중심</span>
                    </div>
                    <div class="p-5 text-sm text-gray-700 space-y-3 leading-relaxed">
                        <p>
                            성인 및 직업훈련생을 가르치는 실무 중심 교육자 경로는 학위보다 <strong>현장 경력과 국가자격증 비중</strong>이 훨씬 높습니다.
                        </p>
                        <ul class="list-disc pl-5 space-y-2">
                            <li>
                                <strong>직업능력개발훈련교사 3급(국비지원 훈련기관) 경력 기준:</strong> 교직훈련과정 이수와 함께 아래 경력이 필요합니다.
                                <ul class="list-circle pl-5 mt-1.5 space-y-1 text-gray-600">
                                    <li><strong>기사 자격증 소지자:</strong> 해당 직종 실무·교육훈련 경력 <strong>1년 이상</strong></li>
                                    <li><strong>관련 학사 학위 / 산업기사·기능사 자격증 소지자:</strong> 해당 직종 실무·교육훈련 경력 <strong>2년 이상</strong></li>
                                    <li><strong>비전공자·무자격자(학위·자격증 미소지):</strong> 해당 직종 실무·교육훈련 경력 <strong>5년 이상</strong></li>
                                </ul>
                            </li>
                            <li>
                                <strong>일반 요리·제과제빵학원 강사(학원법 기준):</strong> 전문대학 졸업 이상 학력(비전공자 포함)이면 별도 경력 없이 등록 가능하며, 기능사 자격증으로 등록할 경우 취득 후 <strong>3년 이상</strong> 실무 경력이 필요합니다.
                            </li>
                            <li>
                                <strong>필수·우대 자격:</strong> 국비지원(내일배움카드 등) 과정을 가르치려면 고용노동부 발급 <strong>직업능력개발훈련교사(조리 직종)</strong> 자격증을 취득해야 하며, <strong>조리기능장</strong> 자격을 보유하면 강의 경력과 우대 조건에서 큰 강점을 가집니다.
                            </li>
                        </ul>
                    </div>
                </div>
            </div>

            <div class="mt-8 p-4 bg-gray-100 rounded text-sm text-gray-600 text-center">
                ※ 위 합격 정보는 세종요리제과기술학원 입시연구소에서 수집 분석한 자료입니다.<br>
                매년 달라지는 입시 요강을 반드시 대학 홈페이지에서 재확인하시기 바랍니다.
            </div>
        </div>
`;

function Content() {
    const searchParams = useSearchParams();
    const router = useRouter();
    const isEdit = searchParams.get('mode') === 'edit';

    const [content, setContent] = useState(INITIAL_CONTENT);

    useEffect(() => {
        fetch('/api/admin/data/course-content?course=info_university&_t=' + Date.now(), { cache: 'no-store' })
            .then((res) => (res.ok ? res.json() : null))
            .then((saved) => {
                if (saved && typeof saved.main === 'string') setContent(saved.main);
            })
            .catch((e) => console.error('Failed to load university content:', e));
    }, []);

    const handleSave = async () => {
        try {
            const res = await fetch('/api/admin/data/course-content', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ course: 'info_university', tab: 'main', content }),
            });
            if (!res.ok) throw new Error('저장에 실패했습니다.');
            setShowSuccessModal(true);
        } catch (err) {
            alert('저장에 실패했습니다: ' + (err instanceof Error ? err.message : '알 수 없는 오류'));
        }
    };

    const handleConfirmSuccess = () => {
        setShowSuccessModal(false);
        router.push('/info/university');
    };

    const [showSuccessModal, setShowSuccessModal] = useState(false);

    return (
        <InfoPageShell
            title={<>대학진학 {isEdit && <span className="text-sm text-red-500 font-normal ml-2">- 수정 모드</span>}</>}
            isEdit={isEdit}
            footerAction={
                <ActionButtons
                    listLink="/info/schedule"
                    editLink="/info/university?mode=edit"
                    onDelete={() => alert("삭제 권한이 없습니다.")}
                />
            }
            extraFooter={
                <SuccessModal
                    isOpen={showSuccessModal}
                    onClose={handleConfirmSuccess}
                />
            }
        >
            {isEdit ? (
                <div className="editor-wrapper min-h-[400px]">
                    <Editor content={content} onChange={setContent} />
                    <div className="flex justify-end gap-2 mt-4">
                        <button onClick={handleSave} className="bg-blue-600 text-white px-6 py-2 rounded font-bold hover:bg-blue-700">저장하기</button>
                        <button onClick={() => router.push('/info/university')} className="bg-gray-500 text-white px-6 py-2 rounded font-bold hover:bg-gray-600">취소</button>
                    </div>
                </div>
            ) : (
                <div dangerouslySetInnerHTML={{ __html: content }} />
            )}
        </InfoPageShell>
    );
}

export default function Page() {
    return (
        <InfoPageContainer>
            <Suspense fallback={<div>Loading...</div>}>
                <Content />
            </Suspense>
        </InfoPageContainer>
    );
}
