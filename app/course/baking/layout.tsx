import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: '김포제과학원 · 김포제빵학원 | 제과학원 · 제빵학원 · 제과제빵 자격증반',
  description: '김포 사우동 대표 김포제과학원·김포제빵학원 세종요리제과기술학원. 제과학원·제빵학원 국가자격증(제과기능사·제빵기능사), 케익디자인, 디저트 및 김포원데이 베이킹 클래스 안내.',
  keywords: [
    '김포제과학원', '김포제빵학원', '제과학원', '제빵학원',
    '김포제과제빵학원', '제과기능사', '제빵기능사', '제과제빵기능사',
    '김포원데이', '김포베이킹원데이', '베이킹원데이', '디저트', '세종요리제과기술학원',
  ],
  alternates: {
    canonical: 'https://www.sejongcook.co.kr/course/baking',
  },
  openGraph: {
    title: '김포제과학원 · 김포제빵학원 | 제과제빵 자격증 및 베이킹 원데이',
    description: '김포제과학원·김포제빵학원 세종요리제과기술학원의 제과기능사·제빵기능사 자격증반과 김포원데이 베이킹 클래스 안내.',
    url: 'https://www.sejongcook.co.kr/course/baking',
  },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
