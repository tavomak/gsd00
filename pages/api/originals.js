import { getProjects } from '@/utils/lib/api';
import { GET_ORIGINAL_PROJECTS } from '@/utils/queries/hygraph';
import i18nConfig from '@/i18n.json';

// Feeds the ORIGINALS megamenu, which lives on every page.
export default async function handler(req, res) {
  const { locale = i18nConfig.defaultLocale } = req.query;
  if (req.method !== 'GET') return res.status(405).end();
  if (!i18nConfig.locales.includes(locale)) return res.status(400).end();

  const response = await getProjects(GET_ORIGINAL_PROJECTS, [locale], {
    first: 2,
  });
  if (response.error) return res.status(502).json({ projects: [] });

  res.setHeader(
    'Cache-Control',
    'public, max-age=100, s-maxage=100, stale-while-revalidate=86400'
  );
  return res.status(200).json({ projects: response.data.projects });
}
