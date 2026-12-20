import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: '요리기능사 자격증반 (한식·양식·중식·일식·복어기능사) | 세종요리제과기술학원',
  description: '김포 세종요리제과기술학원 조리기능사 자격증반. 한식, 양식, 중식, 일식, 복어조리기능사(복어기능사) 필기·실기 완벽 대비.',
  keywords: ['조리기능사', '복어', '복어기능사', '복어조리기능사', '김포복어기능사', '김포복어학원', '한식기능사', '양식기능사', '중식기능사', '일식기능사', '김포요리학원'],
  alternates: {
    canonical: 'https://www.sejongcook.co.kr/course/cooking/license',
  },
  openGraph: {
    title: '요리기능사 자격증반 (한식·양식·중식·일식·복어기능사) | 세종요리제과기술학원',
    description: '김포 세종요리제과기술학원 5대 조리기능사(한식, 양식, 중식, 일식, 복어·복어기능사) 자격증 과정 안내.',
    url: 'https://www.sejongcook.co.kr/course/cooking/license',
  },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
