import type { Metadata } from "next";
import "./globals.css";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import ScrollNavigator from "@/components/ScrollNavigator";
import VisitorTracker from "@/components/VisitorTracker";
import ContentProtectionGuard from "@/components/ContentProtectionGuard";




export const metadata: Metadata = {
  metadataBase: new URL('https://www.sejongcook.co.kr'),
  alternates: {
    canonical: 'https://www.sejongcook.co.kr',
  },
  title: {
    default: "세종요리제과기술학원 | 김포요리학원·김포제과학원·김포제빵학원·취미요리학원·김포원데이",
    template: "%s | 세종요리제과기술학원"
  },
  description: "김포 사우동 위치 김포요리학원·김포제과학원·김포제빵학원·취미요리학원. 제과학원·제빵학원 자격증(제과기능사·제빵기능사), 김포원데이 원데이클래스, 취미요리·가정요리부터 한식·양식·중식·일식·복어기능사 및 취업·창업까지. 사우·장기·구래·고촌·풍무·검단 수강 가능.",
  keywords: [
    "세종요리제과기술학원", "김포", "사우동", "김포사우동",
    "김포요리학원", "김포제과학원", "김포제빵학원", "취미요리학원",
    "제과학원", "제빵학원", "제과제빵학원", "김포제과제빵학원", "김포제과제빵요리학원",
    "제과기능사", "제빵기능사", "제과제빵기능사", "제빵제과기능사",
    "한식조리기능사", "양식조리기능사", "일식조리기능사", "중식조리기능사", "복어조리기능사",
    "한식기능사", "양식기능사", "일식기능사", "중식기능사", "복어기능사", "조리기능사", "복어", "복어학원", "복어자격증", "복어실기",
    "취미요리", "가정요리", "생활요리", "김포취미요리", "김포취미요리학원", "과정요리", "디저트",
    "김포원데이", "원데이클래스", "김포원데이클래스", "원데이쿠킹클래스", "쿠킹원데이", "베이킹원데이", "김포요리원데이", "김포베이킹원데이",
    "취업", "창업", "취업창업", "요리취업", "요리창업", "제과제빵취업", "제과제빵창업", "브런치창업", "카페창업",
    "요리학원", "쿠킹클래스", "김포쿠킹클래스", "요리동아리",
    "세종요리학원", "세종요리", "세종요리기술학원", "세종요리제과학원",
    "김포바리스타학원", "김포복어학원", "김포복어기능사", "김포복어",
    "인천요리학원", "검단요리학원", "일산요리학원", "계양요리학원",
    "사우요리학원", "사우동요리학원", "사우동제과학원", "사우동제빵학원", "북변요리학원", "장기요리학원", "구래요리학원", "고촌요리학원",
    "풍무요리학원", "운양요리학원", "김포본동요리학원", "마산요리학원",
    "기능사", "바리스타자격증", "자격증"
  ],
  icons: {
    icon: '/favicon.ico',
    apple: '/favicon.ico',
  },
  verification: {
    other: {
      'naver-site-verification': '4bed7399117f3b18d3cb01bc418ca03e84be78a0',
      'msvalidate.01': '352629F2446D3B530888D793BB5A8D3C',
    },
  },
  other: {
    'geo.region': 'KR-41',
    'geo.placename': '경기도 김포시 사우동',
    'geo.position': '37.619536;126.720028',
    'ICBM': '37.619536, 126.720028',
    'place:location:latitude': '37.619536',
    'place:location:longitude': '126.720028',
  },
  openGraph: {
    title: '세종요리제과기술학원 | 김포요리학원·김포제과학원·김포제빵학원·취미요리학원·김포원데이',
    description: '김포 사우동 대표 제과학원·제빵학원·취미요리학원. 제과기능사·제빵기능사, 김포원데이 원데이클래스, 취미요리, 한식·양식·일식·중식·복어기능사 자격증 및 취업·창업 전문 교육기관.',
    url: 'https://www.sejongcook.co.kr',
    siteName: '세종요리제과기술학원',
    locale: 'ko_KR',
    type: 'website',
    images: [
      {
        url: '/chef_leemisun_final.png',
        width: 800,
        height: 600,
        alt: '세종요리제과기술학원 대표 이미지 - 김포요리학원 김포제과학원 김포제빵학원',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: '세종요리제과기술학원 | 김포제과학원 · 김포제빵학원 · 취미요리학원 · 김포원데이',
    description: '김포제과학원·김포제빵학원·제과학원·제빵학원·취미요리·취미요리학원·김포원데이 원데이클래스 및 한식·양식·일식·중식·복어기능사 전문 학원.',
    images: ['/chef_leemisun_final.png'],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
};

// ... existing imports ...
import { getSettings } from "@/lib/settings";

// ... existing metadata ...

import { AuthProvider } from "@/context/AuthContext";


export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const settings = await getSettings();

  return (
    <html lang="ko" suppressHydrationWarning>
      <head>
        <link rel="manifest" href="/manifest.json" />
        <meta name="theme-color" content="#ffffff" />
        
        {/* Pretendard Font - Kept as CDN for specific version control or moved to globals if preferred, suppressing warning for now */}

        <link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard.min.css" />

        {/* Legacy CSS Support - Suppressing eslint rule for static file imports */}
        {/* eslint-disable @next/next/no-css-tags */}
        <link rel="stylesheet" href="/css/head_basic.css" />
        <link rel="stylesheet" href="/css/head_logout.css" />
        <link rel="stylesheet" href="/css/modern_home.css" />
        <link rel="stylesheet" href="/img_up/_addon/css/reset_1.0.css" />
        <link rel="stylesheet" href="/img_up/shop_pds/sejongcook/src_css_fram/pc.skin.custom2.css" />
        <link rel="stylesheet" href="/css/quick_menu.css" />
        {/* eslint-enable @next/next/no-css-tags */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@graph": [
                {
                  "@type": ["EducationalOrganization", "LocalBusiness"],
                  "@id": "https://www.sejongcook.co.kr/#organization",
                  "name": "세종요리제과기술학원",
                  "alternateName": [
                    "세종요리제과기술학원", "김포", "사우동",
                    "김포요리학원", "김포제과학원", "김포제빵학원", "취미요리학원",
                    "제과학원", "제빵학원", "제과제빵학원", "김포제과제빵학원",
                    "제과기능사", "제빵기능사", "제과제빵기능사", "제빵제과기능사",
                    "한식조리기능사", "양식조리기능사", "일식조리기능사", "중식조리기능사", "복어조리기능사",
                    "한식기능사", "양식기능사", "일식기능사", "중식기능사", "복어기능사", "조리기능사", "복어", "복어학원", "김포복어학원", "김포복어기능사", "복어자격증",
                    "취미요리", "가정요리", "생활요리", "김포취미요리", "김포취미요리학원", "과정요리", "디저트",
                    "김포원데이", "원데이클래스", "김포원데이클래스", "원데이쿠킹클래스", "쿠킹원데이", "베이킹원데이",
                    "취업", "창업", "요리취업", "요리창업", "제과제빵취업", "제과제빵창업",
                    "요리학원", "쿠킹클래스", "김포쿠킹클래스",
                    "세종요리학원", "세종요리", "세종요리기술학원", "세종요리제과학원",
                    "사우요리학원", "사우동요리학원", "장기요리학원", "구래요리학원", "검단요리학원", "인천요리학원",
                    "풍무요리학원", "운양요리학원", "일산요리학원"
                  ],
                  "description": "김포 사우동 위치 세종요리제과기술학원(김포요리학원·김포제과학원·김포제빵학원·취미요리학원). 제과학원·제빵학원 과정(제과기능사·제빵기능사), 한식·양식·일식·중식·복어 조리기능사(복어기능사) 자격증, 취미요리(가정·생활요리), 김포원데이 원데이클래스(쿠킹·베이킹), 취업·창업 전문 교육기관.",
                  "url": "https://www.sejongcook.co.kr",
                  "telephone": "+82-31-986-1933",
                  "faxNumber": "+82-31-986-1966",
                  "email": "sejongcooking@naver.com",
                  "priceRange": "₩₩",
                  "currenciesAccepted": "KRW",
                  "logo": "https://www.sejongcook.co.kr/chef_final.png",
                  "image": [
                    "https://www.sejongcook.co.kr/chef_leemisun_final.png",
                    "https://www.sejongcook.co.kr/img_up/shop_pds/sejongcook/farm/logo1590397857.png"
                  ],
                  "hasMap": "https://www.google.com/maps/search/?api=1&query=37.619536,126.720028",
                  "address": {
                    "@type": "PostalAddress",
                    "streetAddress": "김포대로 841, 6층 (사우동, 제우스프라자)",
                    "addressLocality": "김포시",
                    "addressRegion": "경기도",
                    "postalCode": "10110",
                    "addressCountry": "KR"
                  },
                  "geo": {
                    "@type": "GeoCoordinates",
                    "latitude": 37.619536,
                    "longitude": 126.720028
                  },
                  "openingHoursSpecification": [
                    {
                      "@type": "OpeningHoursSpecification",
                      "dayOfWeek": ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
                      "opens": "09:00",
                      "closes": "22:00"
                    },
                    {
                      "@type": "OpeningHoursSpecification",
                      "dayOfWeek": ["Saturday", "Sunday"],
                      "opens": "09:00",
                      "closes": "18:00"
                    }
                  ],
                  "contactPoint": {
                    "@type": "ContactPoint",
                    "telephone": "+82-31-986-1933",
                    "contactType": "customer service",
                    "areaServed": ["김포시", "인천광역시 서구", "사우동", "장기동", "구래동", "북변동", "고촌읍", "운양동", "마산동", "검단동", "계양구"],
                    "availableLanguage": "Korean"
                  },
                  "hasOfferCatalog": {
                    "@type": "OfferCatalog",
                    "name": "세종요리제과기술학원 교육과정",
                    "itemListElement": [
                      { "@type": "Course", "name": "김포제과학원 · 제과학원 제과기능사 자격증반", "description": "제과기능사 필기·실기 및 디저트 베이킹 전문 과정" },
                      { "@type": "Course", "name": "김포제빵학원 · 제빵학원 제빵기능사 자격증반", "description": "제빵기능사 필기·실기 및 제과제빵 통합 과정" },
                      { "@type": "Course", "name": "5대 조리기능사 자격증반 (한식·양식·일식·중식·복어 조리기능사)", "description": "한식·양식·일식·중식·복어기능사 국가기술자격증 1:1 밀착 실기 지도" },
                      { "@type": "Course", "name": "취미요리 · 취미요리학원 (가정·생활요리)", "description": "집밥, 손님초대요리, 브런치 등 초보자 맞춤 취미요리 과정" },
                      { "@type": "Course", "name": "김포원데이 원데이클래스 (쿠킹·베이킹)", "description": "하루 만에 완성하는 김포 사우동 원데이 쿠킹·베이킹 체험 클래스" },
                      { "@type": "Course", "name": "요리 · 제과제빵 취업 · 창업 실무반", "description": "조리사·제과제빵 취업 연계 및 카페·브런치·외식 창업 실무 교육" }
                    ]
                  },
                  "sameAs": [
                    "https://blog.naver.com/oje2332",
                    "https://www.instagram.com/sejongcook_/",
                    "https://map.naver.com/p/search/%EA%B2%BD%EA%B8%B0%EB%8F%84%20%EA%B9%80%ED%8F%AC%EC%8B%9C%20%EA%B9%80%ED%8F%AC%EB%8C%80%EB%A1%9C%20841%20%EC%84%B8%EC%A2%85%EC%9A%94%EB%A6%AC%EC%A0%9C%EA%B3%BC%EA%B8%B0%EC%88%A0%ED%95%99%EC%9B%90"
                  ]
                },
                {
                  "@type": "WebSite",
                  "@id": "https://www.sejongcook.co.kr/#website",
                  "url": "https://www.sejongcook.co.kr",
                  "name": "세종요리제과기술학원",
                  "inLanguage": "ko-KR",
                  "publisher": { "@id": "https://www.sejongcook.co.kr/#organization" }
                }
              ]
            })
          }}
        />
      </head>
      <body className="antialiased" suppressHydrationWarning>
        <AuthProvider>
          <ContentProtectionGuard />
          <VisitorTracker />
          <Header initialShowAuthLinks={settings.showAuthLinks} />
          <div id="main-wrapper"><main style={{ minHeight: '600px' }}>
            {children}
          </main></div>
          <Footer />
          <ScrollNavigator />
        </AuthProvider>
      </body>
    </html>
  );
}

