'use client';

import { useState, useEffect } from "react";

export default function Footer() {
    const [data, setData] = useState({
        academyName: "세종요리제과기술학원",
        ceo: "오재을",
        address: "경기도 김포시 김포대로 841, 6층 (사우동,제우스프라자)",
        tel: "031-986-1933",
        fax: "031-986-1966",
        email: "sejongcooking@naver.com",
        bizNum: "604-96-28050",
        copyright: "Copyright © 2024 Sejong Culinary & Baking Academy. All rights reserved."
    });

    useEffect(() => {
        const url = '/api/admin/data/footer?_t=' + Date.now();

        fetch(url, { cache: 'no-store' })
            .then(res => {
                if (!res.ok) throw new Error('Footer data fetch failed');
                return res.json();
            })
            .then(json => {
                if (json && Array.isArray(json) && json.length > 0) {
                    setData(json[0]);
                } else if (json && !Array.isArray(json)) {
                    setData(json);
                }
            })
            .catch(err => {
                console.warn('Footer data fetch error:', err);
                // Keep default data
            });
    }, []);

    return (
        <footer className="site-footer">
            <div className="modern-container" style={{ padding: '30px 0' }}>
                <div className="footer-content-simple" style={{ color: '#333', textAlign: 'center' }}>
                    <p style={{ marginBottom: '10px', lineHeight: 1.8, fontSize: '14px', color: '#333' }}>
                        <span style={{ fontWeight: 'bold' }}>{data.academyName}</span> &nbsp; 대표자 : {data.ceo} &nbsp;
                        주소 : {data.address}
                        <br />
                        TEL. {data.tel} &nbsp; FAX. {data.fax} &nbsp; 이메일 : {data.email} &nbsp; 사업자 등록번호 : {data.bizNum} &nbsp;
                        <a
                            href="https://www.instagram.com/sejongcook_/"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-pink-600 hover:underline font-medium"
                            title="세종요리제과기술학원 공식 인스타그램"
                        >
                            인스타그램 (@sejongcook_)
                        </a>
                    </p>
                    <p style={{ fontSize: '12px', color: '#888', marginTop: '10px', marginBottom: '10px', lineHeight: '1.6' }}>
                        <strong>세종요리제과기술학원</strong>은 경기 김포 사우동을 대표하는 <strong>김포요리학원</strong> · <strong>김포제과학원</strong> · <strong>김포제빵학원</strong> · <strong>취미요리학원</strong>으로서 실무 중심의 맞춤형 교육을 제공합니다.
                        전문 <strong>제과학원</strong>·<strong>제빵학원</strong> 과정(제과기능사·제빵기능사)과 한식·양식·일식·중식·복어 조리기능사(복어기능사) 자격증 취득은 물론, <strong>취미요리</strong>(가정·생활요리)와 <strong>김포원데이</strong> 원데이클래스(쿠킹·베이킹)까지 최고의 강사진이 여러분의 진학과 취업·창업을 돕습니다.
                    </p>
                    <p className="footer-copyright" id="footer-copyright" style={{ fontSize: '13px', color: '#666', marginTop: '5px' }}>
                        {data.copyright}
                        <a href="/login" className="hidden text-gray-300 hover:text-gray-500 transition-colors ml-2 align-middle" style={{ display: 'none' }} aria-hidden="true" title="관리자 로그인">
                            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
                                <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
                            </svg>
                        </a>
                    </p>
                </div>
            </div>
        </footer>
    );
}
