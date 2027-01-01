import { MetadataRoute } from 'next';

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = 'https://www.sejongcook.co.kr';

  const routes = [
    '',
    '/intro',
    '/intro/location',
    '/intro/teachers',
    '/course',
    '/course/cooking',
    '/course/cooking/license',
    '/course/baking',
    '/course/cake',
    '/course/dessert',
    '/course/hobby',
    '/course/job',
    '/info/guide',
    '/info/timetable',
    '/info/schedule',
    '/info/highschool',
    '/info/university',
    '/community/notice',
    '/community/review',
    '/community/qna',
    '/community/honor',
    '/job/openings',
    '/preview',
    '/inquiry',
  ];

  return routes.map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: new Date(),
    changeFrequency: route === '' ? 'daily' : 'weekly',
    priority: route === '' ? 1 : route.startsWith('/course') ? 0.9 : 0.8,
  }));
}
