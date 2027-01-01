import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: '오시는 길 · 위치 지도 (김포 사우역 3번 출구) | 김포요리학원·김포제과학원·김포제빵학원',
  description: '경기도 김포시 김포대로 841, 6층(사우동 제우스프라자, 김포골드라인 사우역 3번 출구 도보 1분) 세종요리제과기술학원 위치 지도, 네이버지도·카카오맵·구글지도 길찾기 및 전화(031-986-1933) 안내.',
  keywords: [
    '세종요리제과기술학원 오시는 길', '세종요리제과기술학원 위치', '세종요리제과기술학원 지도',
    '김포요리학원 위치', '김포제과학원 위치', '김포제빵학원 위치', '취미요리학원 위치',
    '김포 사우동 제우스프라자', '김포대로 841', '사우역 요리학원', '사우역 제과제빵학원',
  ],
  alternates: {
    canonical: 'https://www.sejongcook.co.kr/intro/location',
  },
  openGraph: {
    title: '오시는 길 · 위치 지도 | 세종요리제과기술학원 (김포 사우역 3번 출구)',
    description: '경기도 김포시 김포대로 841, 6층(사우동, 제우스프라자) 세종요리제과기술학원 지도·길찾기·운영시간 안내.',
    url: 'https://www.sejongcook.co.kr/intro/location',
  },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
