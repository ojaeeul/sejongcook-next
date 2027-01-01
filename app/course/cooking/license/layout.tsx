import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: '요리기능사 · 취미요리학원 · 김포원데이 (한식·양식·중식·일식·복어기능사)',
  description: '김포 세종요리제과기술학원 조리기능사 및 취미요리·김포원데이 과정. 한식·양식·중식·일식·복어기능사 자격증부터 취미요리학원 생활요리·브런치·원데이클래스까지 1:1 실기 지도.',
  keywords: [
    '취미요리', '취미요리학원', '김포취미요리', '김포취미요리학원',
    '김포원데이', '김포원데이클래스', '원데이쿠킹클래스',
    '조리기능사', '복어', '복어기능사', '복어조리기능사', '김포복어기능사', '김포복어학원',
    '한식기능사', '양식기능사', '중식기능사', '일식기능사', '김포요리학원',
  ],
  alternates: {
    canonical: 'https://www.sejongcook.co.kr/course/cooking/license',
  },
  openGraph: {
    title: '요리기능사 · 취미요리학원 · 김포원데이 | 세종요리제과기술학원',
    description: '김포 세종요리제과기술학원 5대 조리기능사(한식·양식·중식·일식·복어기능사), 취미요리학원, 김포원데이 클래스 과정 안내.',
    url: 'https://www.sejongcook.co.kr/course/cooking/license',
  },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
