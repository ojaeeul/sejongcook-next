'use client';

import Link from 'next/link';
import { useState, useEffect } from 'react';
// ... (keep existing imports)

// ...


// import { Inquiry, InquiryStorage } from '@/utils/inquiryStorage'; // Deprecated

interface Inquiry {
    id: string;
    name: string;
    phone: string;
    courses: string[];
    visitDate?: string;
    visitTime?: string;
    date: string;
    isRead: boolean;
    marketingAgree?: boolean;
    content?: string;
}

export default function AdminInquiryPage() {
    const [inquiries, setInquiries] = useState<Inquiry[]>([]);
    const [pageSize, setPageSize] = useState<number>(20);
    const [currentPage, setCurrentPage] = useState<number>(1);
    const [updatingId, setUpdatingId] = useState<string | null>(null);

    const fetchData = async () => {
        try {
            const url = '/api/admin/data/inquiries?_t=' + Date.now();
            const res = await fetch(url, { cache: 'no-store' });
            const json = await res.json();

            // Validate and sanitize fields
            const safeData = (Array.isArray(json) ? json : []).map((item: Record<string, unknown>) => ({
                id: String(item.id || ''),
                name: String(item.name || 'Unknown'),
                phone: String(item.phone || ''),
                date: String(item.date || new Date().toISOString()),
                // Ensure courses is an array even if missing or a single string
                courses: Array.isArray(item.courses)
                    ? (item.courses as string[])
                    : (typeof item.courses === 'string' && item.courses ? [item.courses] : []),
                visitDate: String(item.visitDate || ''),
                visitTime: String(item.visitTime || ''),
                isRead: !!item.isRead,
                marketingAgree: !!item.marketingAgree,
                content: String(item.content || '')
            }));

            setInquiries(safeData);
        } catch (error) {
            console.error('Failed to fetch inquiries', error);
        }
    };

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        fetchData();
    }, []);

    const handleToggleComplete = async (item: Inquiry) => {
        const nextIsRead = !item.isRead;
        setUpdatingId(item.id);
        setInquiries((prev) =>
            prev.map((row) => (String(row.id) === String(item.id) ? { ...row, isRead: nextIsRead } : row))
        );

        try {
            const res = await fetch('/api/admin/data/inquiries?_t=' + Date.now(), {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id: item.id, isRead: nextIsRead }),
            });
            if (!res.ok) throw new Error('Update failed');
        } catch {
            // Revert optimistic update on failure
            setInquiries((prev) =>
                prev.map((row) => (String(row.id) === String(item.id) ? { ...row, isRead: item.isRead } : row))
            );
            alert('상담 완료 상태 저장에 실패했습니다.');
        } finally {
            setUpdatingId(null);
        }
    };

    const handlePageSizeChange = (size: number) => {
        setPageSize(size);
        setCurrentPage(1);
    };

    const totalPages = Math.max(1, Math.ceil(inquiries.length / pageSize));
    const safePage = Math.min(currentPage, totalPages);
    const paginatedInquiries = inquiries.slice((safePage - 1) * pageSize, safePage * pageSize);
    const completedCount = inquiries.filter((item) => item.isRead).length;

    const handleDelete = async (id: string) => {
        if (confirm('정말 삭제하시겠습니까?')) {
            try {
                const newData = inquiries.filter((item) => String(item.id) !== String(id));
                const url = '/api/admin/data/inquiries?id=' + id + '&_t=' + Date.now();
                await fetch(url, {
                    method: 'DELETE',
                });
                setInquiries(newData);
                const nextTotalPages = Math.max(1, Math.ceil(newData.length / pageSize));
                if (currentPage > nextTotalPages) {
                    setCurrentPage(nextTotalPages);
                }
            } catch {
                alert('삭제 실패');
            }
        }
    };

    const handleDownloadConsent = (item: Inquiry) => {
        const generatePDF = () => {
            const element = document.createElement('div');
            element.style.padding = '40px';
            element.style.fontFamily = '"Malgun Gothic", "Apple SD Gothic Neo", sans-serif';
            element.style.lineHeight = '1.6';
            element.style.color = '#333';
            element.innerHTML = `
                <h2 style="text-align:center; margin-bottom: 30px; font-size: 24px;">[개인정보 수집 및 이용, 마케팅 활용 동의서]</h2>
                <div style="margin-bottom: 30px; border: 1px solid #ddd; padding: 20px; border-radius: 5px;">
                    <p style="margin: 5px 0;"><strong>동의자 성명:</strong> ${item.name}</p>
                    <p style="margin: 5px 0;"><strong>연락처:</strong> ${item.phone}</p>
                    <p style="margin: 5px 0;"><strong>동의 일시:</strong> ${new Date(item.date).toLocaleString()}</p>
                </div>
                
                <h3 style="font-size: 18px; margin-top: 20px;">[1. 개인정보의 수집 및 이용 목적]</h3>
                <ul style="margin-top: 5px; padding-left: 20px;">
                    <li>수강 상담 및 문의 내용 확인, 방문 상담 예약 일정 조율·확인, 희망 과정(조리·제과제빵·바리스타·취미·진학 등) 커리큘럼·시간표·수강료 안내 및 등록 처리</li>
                    <li>상담 이력 관리, 고객 불만·민원 처리, 분쟁 조정 및 기타 고객 지원 서비스 제공</li>
                    <li>신규 개강 과정, 원데이 클래스, 국비·진학 설명회, 이벤트 및 할인 혜택 등 학원 안내 정보 제공(전화, SMS/문자, 카카오톡 등)</li>
                </ul>

                <h3 style="font-size: 18px; margin-top: 20px;">[2. 수집하는 개인정보 항목 및 수집 방법]</h3>
                <ul style="margin-top: 5px; padding-left: 20px;">
                    <li><strong>필수항목:</strong> 성명, 연락처(휴대폰 번호), 관심(희망) 과정, 개인정보 및 마케팅 동의 여부</li>
                    <li><strong>선택항목:</strong> 방문예약 일시(방문일·예약시간), 기타 상담 문의 내용</li>
                    <li><strong>수집 방법:</strong> 홈페이지 온라인 상담/수강신청 입력 폼을 통한 이용자 직접 입력(신청 일시 자동 기록 포함)</li>
                </ul>

                <h3 style="font-size: 18px; margin-top: 20px;">[3. 개인정보의 보유 및 이용기간]</h3>
                <ul style="margin-top: 5px; padding-left: 20px;">
                    <li>원칙적으로 개인정보 수집 및 이용 목적이 달성되거나 정보주체가 삭제를 요청한 경우 지체 없이 파기합니다.</li>
                    <li>단, 원활한 재상담 지원 및 관계 법령의 규정에 의하여 보존할 필요가 있는 경우 아래와 같이 일정 기간 안전하게 보관한 후 파기합니다.
                        <ul style="margin-top: 5px;">
                            <li>수강 상담 및 문의 기록: 상담 완료 후 1년 (수강 등록 시 학원 운영 및 학사 관리 규정에 따름)</li>
                            <li>소비자의 불만 또는 분쟁 처리에 관한 기록: 3년 (「전자상거래 등에서의 소비자보호에 관한 법률」 제6조)</li>
                            <li>계약 또는 청약철회·수강료 결제 등에 관한 기록: 5년 (「전자상거래 등에서의 소비자보호에 관한 법률」 제6조)</li>
                            <li>학원 안내 및 마케팅 활용 목적: 동의일로부터 2년 (기간 만료 시 즉시 파기 또는 「정보통신망 이용촉진 및 정보보호 등에 관한 법률」에 따른 수신동의 재확인, 수신 거부 시 즉시 중단)</li>
                        </ul>
                    </li>
                </ul>

                <h3 style="font-size: 18px; margin-top: 20px;">[4. 개인정보의 파기 절차 및 방법 (제3자 제공 제한)]</h3>
                <ul style="margin-top: 5px; padding-left: 20px;">
                    <li>수집된 개인정보는 법령에 따른 경우를 제외하고 원칙적으로 제3자에게 제공·공유하지 않습니다.</li>
                    <li><strong>파기 절차:</strong> 보유 기간 경과 또는 처리 목적 달성 시 관리자 확인 후 지체 없이 파기하며, 법령상 보존 대상 정보는 목적 외 용도로 이용하지 않습니다.</li>
                    <li><strong>파기 방법:</strong> 전자적 파일 형태로 저장된 개인정보는 기록을 복구·재생할 수 없는 기술적 방법을 사용하여 영구 삭제하며, 종이 문서인 경우 분쇄기로 세단하거나 소각하여 파기합니다.</li>
                </ul>

                <h3 style="font-size: 18px; margin-top: 20px;">[5. 동의 거부권 안내 및 개인정보 보호 문의처]</h3>
                <ul style="margin-top: 5px; padding-left: 20px;">
                    <li>귀하는 개인정보 수집·이용에 대한 동의를 거부할 권리가 있으나, 필수 동의 항목 거부 시 원활한 온라인 상담 접수, 방문 예약 및 수강 안내 서비스 이용이 제한됩니다. (마케팅·광고 수신 동의는 선택 사항이며 미동의해도 상담·수강에 불이익이 없습니다.)</li>
                    <li><strong>열람·정정·삭제 요청 및 문의처:</strong> 세종요리제과기술학원 (대표 오재을 / TEL. 031-986-1933 / 이메일: sejongcooking@naver.com)</li>
                </ul>

                <div style="margin-top: 40px; padding: 20px; background-color: #f9f9f9; border-left: 4px solid #4f46e5;">
                    <p style="margin: 5px 0;"><strong>▶ 본인은 세종요리제과기술학원의 위와 같은 개인정보 수집 및 이용에 동의합니다. (필수 동의 완료)</strong></p>
                    <p style="margin: 5px 0;"><strong>▶ 본인은 마케팅 활용 동의 및 광고(안내) 수신에 동의합니다. (선택 동의)</strong></p>
                </div>
            `;

            const opt = {
                margin:       15,
                filename:     `${item.name}_개인정보_마케팅_동의서.pdf`,
                image:        { type: 'jpeg', quality: 0.98 },
                html2canvas:  { scale: 2, useCORS: true },
                jsPDF:        { unit: 'mm', format: 'a4', orientation: 'portrait' }
            };

            (window as any).html2pdf().set(opt).from(element).save();
        };

        if (!(window as any).html2pdf) {
            const script = document.createElement('script');
            script.src = "https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js";
            script.onload = () => generatePDF();
            document.head.appendChild(script);
        } else {
            generatePDF();
        }
    };

    return (
        <div className="min-h-screen bg-gray-100 p-8">
            <div className="max-w-6xl mx-auto">
                <div className="flex justify-between items-center mb-6">
                    <h1 className="text-3xl font-bold text-gray-800">📋 상담/수강신청 관리 (Admin)</h1>
                    <Link href="/" className="bg-gray-600 text-white px-4 py-2 rounded hover:bg-gray-700">홈으로 이동</Link>
                </div>

                <div className="bg-white rounded-lg shadow-md overflow-hidden">
                    <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 bg-gray-50 border-b border-gray-200">
                        <div className="text-sm text-gray-600">
                            총 <strong className="text-gray-900">{inquiries.length}</strong>건
                            <span className="mx-2 text-gray-300">|</span>
                            상담 완료 <strong className="text-emerald-600">{completedCount}</strong>건
                        </div>
                        <div className="flex items-center gap-3 text-sm text-gray-700">
                            <span className="text-xs font-medium text-gray-500">페이지당 보기:</span>
                            {[20, 30, 40].map((size) => (
                                <label
                                    key={size}
                                    className={`inline-flex items-center gap-1.5 cursor-pointer select-none px-2.5 py-1 rounded border text-xs font-medium transition-colors ${
                                        pageSize === size
                                            ? 'bg-indigo-50 border-indigo-500 text-indigo-700'
                                            : 'bg-white border-gray-300 text-gray-600 hover:border-gray-400'
                                    }`}
                                >
                                    <input
                                        type="checkbox"
                                        checked={pageSize === size}
                                        onChange={() => handlePageSizeChange(size)}
                                        className="w-3.5 h-3.5 accent-indigo-600 cursor-pointer"
                                    />
                                    <span>{size}개</span>
                                </label>
                            ))}
                        </div>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-sm text-left text-gray-500">
                            <thead className="text-xs text-gray-700 uppercase bg-gray-50 border-b border-gray-200">
                                <tr>
                                    <th scope="col" className="text-center whitespace-nowrap" style={{ padding: '6px 4px' }}>완료</th>
                                    <th scope="col" className="whitespace-nowrap" style={{ padding: '6px 4px' }}>신청일시</th>
                                    <th scope="col" className="whitespace-nowrap" style={{ padding: '6px 4px' }}>이름</th>
                                    <th scope="col" className="whitespace-nowrap" style={{ padding: '6px 4px' }}>연락처</th>
                                    <th scope="col" className="whitespace-nowrap" style={{ padding: '6px 4px' }}>관심과정</th>
                                    <th scope="col" className="whitespace-nowrap" style={{ padding: '6px 4px' }}>방문예약</th>
                                    <th scope="col" className="whitespace-nowrap" style={{ padding: '6px 4px' }}>상담내용</th>
                                    <th scope="col" className="text-center whitespace-nowrap" style={{ padding: '6px 4px' }}>마케팅</th>
                                    <th scope="col" className="text-center whitespace-nowrap" style={{ padding: '6px 4px' }}>관리</th>
                                </tr>
                            </thead>
                            <tbody>
                                {paginatedInquiries.length > 0 ? (
                                    paginatedInquiries.map((item) => (
                                        <tr
                                            key={item.id}
                                            className={`border-b hover:bg-gray-50 ${
                                                item.isRead ? 'bg-emerald-50/30' : 'bg-white'
                                            }`}
                                        >
                                            <td className="text-center whitespace-nowrap" style={{ padding: '3px 4px' }}>
                                                <button
                                                    type="button"
                                                    onClick={() => handleToggleComplete(item)}
                                                    disabled={updatingId === item.id}
                                                    title={item.isRead ? '상담 완료됨 (클릭 시 해제)' : '클릭하여 상담 완료 처리'}
                                                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 text-xs font-semibold rounded border transition-colors cursor-pointer ${
                                                        item.isRead
                                                            ? 'bg-emerald-50 border-emerald-500 text-emerald-700 hover:bg-emerald-100'
                                                            : 'bg-white border-gray-300 text-gray-500 hover:border-emerald-400 hover:text-emerald-600'
                                                    }`}
                                                >
                                                    <span
                                                        className={`inline-flex items-center justify-center w-3.5 h-3.5 border rounded-[2px] text-[10px] leading-none ${
                                                            item.isRead
                                                                ? 'bg-emerald-500 border-emerald-500 text-white'
                                                                : 'bg-white border-gray-400 text-transparent'
                                                        }`}
                                                    >
                                                        ✓
                                                    </span>
                                                    <span>완료</span>
                                                </button>
                                            </td>
                                            <td className="whitespace-nowrap" style={{ padding: '3px 4px' }}>
                                                {new Date(item.date).toLocaleString()}
                                            </td>
                                            <td className="font-bold text-gray-900 whitespace-nowrap" style={{ padding: '3px 4px' }}>
                                                {item.name}
                                            </td>
                                            <td className="whitespace-nowrap" style={{ padding: '3px 4px' }}>
                                                {item.phone}
                                            </td>
                                            <td style={{ padding: '3px 4px' }}>
                                                <div className="flex flex-wrap gap-1">
                                                    {item.courses.map((course) => (
                                                        <span key={course} className="bg-orange-100 text-orange-800 text-xs font-medium px-2 py-0.5 rounded whitespace-nowrap">
                                                            {course}
                                                        </span>
                                                    ))}
                                                </div>
                                            </td>
                                            <td className="whitespace-nowrap" style={{ padding: '3px 4px' }}>
                                                {item.visitDate || item.visitTime ? (
                                                    <span className="bg-blue-50 text-blue-700 text-xs font-medium px-2 py-0.5 rounded border border-blue-200">
                                                        {[item.visitDate, item.visitTime].filter(Boolean).join(' ')}
                                                    </span>
                                                ) : (
                                                    <span className="text-gray-400">미지정</span>
                                                )}
                                            </td>
                                            <td className="whitespace-pre-wrap break-words min-w-[240px] text-gray-800" style={{ padding: '3px 4px' }}>
                                                {(() => {
                                                    const raw = item.content?.trim() || '';
                                                    const isInsta = raw.startsWith('[인스타]');
                                                    const bodyText = isInsta ? raw.replace(/^\[인스타\]\s*/, '') : raw;
                                                    if (!isInsta && !bodyText) {
                                                        return <span className="text-gray-400">-</span>;
                                                    }
                                                    return (
                                                        <div className="flex flex-wrap items-center gap-1.5">
                                                            {isInsta && (
                                                                <span className="bg-pink-100 text-pink-700 border border-pink-300 text-[11px] font-bold px-1.5 py-0.5 rounded whitespace-nowrap">
                                                                    인스타
                                                                </span>
                                                            )}
                                                            {bodyText && <span>{bodyText}</span>}
                                                        </div>
                                                    );
                                                })()}
                                            </td>
                                            <td className="text-center whitespace-nowrap" style={{ padding: '3px 4px' }}>
                                                {item.marketingAgree ? (
                                                    <button 
                                                        onClick={() => handleDownloadConsent(item)}
                                                        className="bg-blue-100 text-blue-800 text-xs font-medium px-2 py-0.5 rounded border border-blue-400 hover:bg-blue-200 transition-colors"
                                                        title="클릭하여 동의서 다운로드"
                                                    >
                                                        동의 (다운로드)
                                                    </button>
                                                ) : (
                                                    <span className="bg-gray-100 text-gray-800 text-xs font-medium px-2 py-0.5 rounded border border-gray-500">
                                                        미동의
                                                    </span>
                                                )}
                                            </td>
                                            <td className="text-center whitespace-nowrap" style={{ padding: '3px 4px' }}>
                                                <button
                                                    onClick={() => handleDelete(item.id)}
                                                    className="font-medium text-red-600 hover:underline"
                                                >
                                                    삭제
                                                </button>
                                            </td>
                                        </tr>
                                    ))
                                ) : (
                                    <tr>
                                        <td colSpan={9} className="text-center text-gray-500" style={{ padding: '40px 24px' }}>
                                            아직 접수된 상담 내역이 없습니다.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>

                    {inquiries.length > 0 && (
                        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 bg-gray-50 border-t border-gray-200 text-sm text-gray-600">
                            <div>
                                {safePage} / {totalPages} 페이지 (총 {inquiries.length}건 중 {(safePage - 1) * pageSize + 1}–{Math.min(safePage * pageSize, inquiries.length)}건 표시)
                            </div>
                            <div className="flex items-center gap-1.5">
                                <button
                                    type="button"
                                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                                    disabled={safePage <= 1}
                                    className="px-3 py-1.5 rounded border border-gray-300 bg-white text-gray-700 text-xs font-medium hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                                >
                                    이전
                                </button>
                                {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((pageNum) => (
                                    <button
                                        key={pageNum}
                                        type="button"
                                        onClick={() => setCurrentPage(pageNum)}
                                        className={`px-3 py-1.5 rounded border text-xs font-semibold cursor-pointer transition-colors ${
                                            safePage === pageNum
                                                ? 'bg-indigo-600 border-indigo-600 text-white'
                                                : 'bg-white border-gray-300 text-gray-700 hover:bg-gray-100'
                                        }`}
                                    >
                                        {pageNum}
                                    </button>
                                ))}
                                <button
                                    type="button"
                                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                                    disabled={safePage >= totalPages}
                                    className="px-3 py-1.5 rounded border border-gray-300 bg-white text-gray-700 text-xs font-medium hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                                >
                                    다음
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
