export const navItems = [
  {
    label: 'nav_homepage_title',
    path: '/',
    children: false,
    visible: true,
  },
  {
    label: 'nav_projects_title',
    path: '/projects',
    children: false,
    visible: true,
  },
  {
    label: 'nav_video_title',
    path: '/projects',
    children: false,
    visible: true,
  },
  {
    label: 'nav_video_83s_title',
    site: '83s',
    path: '/',
    external: true,
    children: false,
    visible: true,
  },
  {
    label: 'nav_photography_title',
    site: 'gsd00',
    path: '/',
    external: true,
    children: false,
    visible: true,
  },
  {
    label: 'nav_gallery_title',
    path: '/gallery',
    children: false,
    visible: true,
  },
  {
    label: 'nav_creative_ventures_title',
    path: '/creative-ventures',
    megamenu: 'creativeVentures',
    children: false,
    visible: true,
  },
  {
    label: 'nav_originals_title',
    path: '/originals',
    megamenu: 'originals',
    children: false,
    visible: true,
  },
  {
    label: 'nav_about_title',
    path: '/about',
    children: false,
    visible: true,
  },
  {
    label: 'nav_contact_title',
    path: '/contact',
    children: false,
    visible: true,
  },
];

// Originals with their own landing design; Hygraph `originals` projects are listed after these.
export const originalsLandings = [
  {
    id: 'en-todas-las-canchas',
    site: '83s',
    path: '/en-todas-las-canchas',
    titleKey: 'originals_landing_canchas',
    image: '/documental/hero.jpg',
  },
];

// Creative Ventures only lists projects with their own landing design.
export const creativeVenturesLandings = [
  {
    id: 'la-mecha-de-dios',
    path: 'https://lamechadedios.com/',
    title: 'La Mecha de Dios',
    image: '/creative-ventures/la-mecha-de-dios-encendedores.jpg',
  },
  {
    id: 'cansed',
    path: '/cansed',
    title: 'CANSED',
    image: '/cansed/lemon-tree.jpg',
  },
  {
    id: 'cassetica',
    path: '/cassetica',
    title: 'CASSÉTICA',
    image: '/cassetica/front.jpg',
  },
];

export const megamenus = {
  originals: {
    landings: originalsLandings,
    projectsApi: '/api/originals',
    projectsShown: 2,
    path: '/originals',
    viewAllKey: 'originals_view_all',
  },
  creativeVentures: {
    landings: creativeVenturesLandings,
    projectsShown: 0,
    path: '/creative-ventures',
    viewAllKey: 'creative_ventures_view_all',
  },
};

export const environments = {
  production: 'production',
  development: 'development',
  local: 'local',
};

export const flagIconsMapping = {
  en: 'eng',
  es: 'spa',
};

export const languages = {
  en: 'en',
  es: 'es',
};

export const galleryImages = [
  { id: 1, src: '/assets/image_1.jpg', alt: 'Image 1', position: 'top' },
  { id: 2, src: '/assets/image_2.jpg', alt: 'Image 2', position: 'top' },
  { id: 3, src: '/assets/image_3.jpg', alt: 'Image 3', position: 'top' },
  { id: 4, src: '/assets/image_4.jpg', alt: 'Image 4', position: 'top' },
  { id: 5, src: '/assets/image_5.jpg', alt: 'Image 5', position: 'top' },
  { id: 6, src: '/assets/image_6.jpg', alt: 'Image 6', position: 'top' },
  { id: 7, src: '/assets/image_7.jpg', alt: 'Image 7', position: 'top' },
  { id: 8, src: '/assets/image_8.jpg', alt: 'Image 8', position: 'top' },
  { id: 9, src: '/assets/image_9.jpg', alt: 'Image 9', position: 'center' },
  { id: 10, src: '/assets/image_10.jpg', alt: 'Image 10', position: 'center' },
  { id: 11, src: '/assets/image_11.jpg', alt: 'Image 11', position: 'center' },
  { id: 12, src: '/assets/image_12.jpg', alt: 'Image 12', position: 'center' },
  { id: 13, src: '/assets/image_13.jpg', alt: 'Image 13', position: 'top' },
  { id: 14, src: '/assets/image_14.jpg', alt: 'Image 14', position: 'top' },
  { id: 15, src: '/assets/image_15.jpg', alt: 'Image 15', position: 'top' },
  { id: 16, src: '/assets/image_16.jpg', alt: 'Image 16', position: 'center' },
  { id: 17, src: '/assets/image_17.jpg', alt: 'Image 17', position: 'center' },
  { id: 18, src: '/assets/image_18.jpg', alt: 'Image 18', position: 'center' },
  { id: 19, src: '/assets/image_19.jpg', alt: 'Image 19', position: 'top' },
  { id: 20, src: '/assets/image_20.jpg', alt: 'Image 20', position: 'center' },
  { id: 21, src: '/assets/image_21.jpg', alt: 'Image 21', position: 'center' },
  { id: 22, src: '/assets/image_22.jpg', alt: 'Image 22', position: 'center' },
  { id: 23, src: '/assets/image_23.jpg', alt: 'Image 23', position: 'center' },
  { id: 24, src: '/assets/image_24.jpg', alt: 'Image 24', position: 'center' },
  { id: 25, src: '/assets/image_25.jpg', alt: 'Image 25', position: 'center' },
  { id: 26, src: '/assets/image_26.jpg', alt: 'Image 26', position: 'center' },
  { id: 27, src: '/assets/image_27.jpg', alt: 'Image 27', position: 'center' },
  { id: 28, src: '/assets/image_28.jpg', alt: 'Image 28', position: 'center' },
  { id: 29, src: '/assets/image_29.jpg', alt: 'Image 29', position: 'center' },
  { id: 30, src: '/assets/image_30.jpg', alt: 'Image 30', position: 'center' },
  { id: 31, src: '/assets/image_31.jpg', alt: 'Image 31', position: 'center' },
  { id: 32, src: '/assets/image_32.jpg', alt: 'Image 32', position: 'center' },
  { id: 33, src: '/assets/image_33.jpg', alt: 'Image 33', position: 'center' },
  { id: 34, src: '/assets/image_34.jpg', alt: 'Image 34', position: 'center' },
  { id: 35, src: '/assets/image_35.jpg', alt: 'Image 35', position: 'center' },
  { id: 36, src: '/assets/image_36.jpg', alt: 'Image 36', position: 'center' },
  { id: 37, src: '/assets/image_37.jpg', alt: 'Image 37', position: 'center' },
  { id: 38, src: '/assets/image_38.jpg', alt: 'Image 38', position: 'center' },
  { id: 39, src: '/assets/image_39.jpg', alt: 'Image 39', position: 'center' },
  { id: 40, src: '/assets/image_40.jpg', alt: 'Image 40', position: 'center' },
  { id: 41, src: '/assets/image_41.jpg', alt: 'Image 41', position: 'center' },
  { id: 42, src: '/assets/image_42.jpg', alt: 'Image 42', position: 'center' },
  { id: 43, src: '/assets/image_43.jpg', alt: 'Image 43', position: 'center' },
  { id: 44, src: '/assets/image_44.jpg', alt: 'Image 44', position: 'center' },
  { id: 45, src: '/assets/image_45.jpg', alt: 'Image 45', position: 'center' },
  { id: 46, src: '/assets/image_46.jpg', alt: 'Image 46', position: 'center' },
  { id: 47, src: '/assets/image_47.jpg', alt: 'Image 47', position: 'center' },
  { id: 48, src: '/assets/image_48.jpg', alt: 'Image 48', position: 'center' },
  { id: 49, src: '/assets/image_49.jpg', alt: 'Image 49', position: 'center' },
  { id: 50, src: '/assets/image_50.jpg', alt: 'Image 50', position: 'center' },
  { id: 51, src: '/assets/image_51.jpg', alt: 'Image 51', position: 'center' },
  { id: 52, src: '/assets/image_52.jpg', alt: 'Image 52', position: 'center' },
  { id: 53, src: '/assets/image_53.jpg', alt: 'Image 53', position: 'center' },
  { id: 54, src: '/assets/image_54.jpg', alt: 'Image 54', position: 'center' },
  { id: 55, src: '/assets/image_55.jpg', alt: 'Image 55', position: 'center' },
  { id: 56, src: '/assets/image_56.jpg', alt: 'Image 56', position: 'center' },
  { id: 57, src: '/assets/image_57.jpg', alt: 'Image 57', position: 'center' },
  { id: 58, src: '/assets/image_58.jpg', alt: 'Image 58', position: 'center' },
  { id: 59, src: '/assets/image_59.jpg', alt: 'Image 59', position: 'center' },
  { id: 60, src: '/assets/image_60.jpg', alt: 'Image 60', position: 'center' },
  { id: 61, src: '/assets/image_61.jpg', alt: 'Image 61', position: 'center' },
  { id: 62, src: '/assets/image_62.jpg', alt: 'Image 62', position: 'center' },
  { id: 63, src: '/assets/image_63.jpg', alt: 'Image 63', position: 'center' },
  { id: 64, src: '/assets/image_64.jpg', alt: 'Image 64', position: 'center' },
];

// Browser key holding the visitor's cookie choice ('granted' | 'denied').
export const CONSENT_KEY = 'gsd-consent';
