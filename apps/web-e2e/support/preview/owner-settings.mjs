// Settings of a site whose owner changed everything the administration lets them change (D61, D62): sections in
// another order, one of them hidden, each text replaced. Served beside the site left as it is, on the next port.

/** CV of the settings: a blank page, enough to be opened. */
export const CV = {
  src: '/media/0b5c3f9e-1a2b-4c3d-8e9f-000000000004.pdf',
  file: Buffer.from(
    [
      '%PDF-1.4',
      '1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj',
      '2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj',
      '3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]>>endobj',
      'trailer<</Size 4/Root 1 0 R>>',
      '%%EOF',
      '',
    ].join('\n'),
  ),
};

/** Texts of the sections, in the order the owner chose; a section without a text keeps the one of the site. */
const SECTIONS = {
  fr: {
    journey: {
      title: 'Parcours et formations',
      menu: 'Expérience',
      intro: 'Des ateliers, puis des projets.',
    },
    projects: {
      title: 'Réalisations',
      menu: 'Réalisations',
      intro: 'Chaque projet se lit avec son contexte, ses choix et ses limites.',
      link: 'Voir toutes les réalisations',
    },
    skills: {},
    faq: { title: 'Vos questions', menu: 'Questions', link: 'Lire toutes les réponses' },
    about: { title: 'Qui je suis', menu: 'Profil' },
    contact: { title: 'Écrivez-moi', menu: 'Écrire', intro: 'Réponse sous deux jours.' },
  },
  en: {
    journey: {
      title: 'Path and training',
      menu: 'Experience',
      intro: 'Workshops, then projects.',
    },
    projects: {
      title: 'Work',
      menu: 'Work',
      intro: 'Each project comes with its context, its choices and its limits.',
      link: 'See all the work',
    },
    skills: {},
    faq: { title: 'Your questions', menu: 'Questions', link: 'Read every answer' },
    about: { title: 'Who I am', menu: 'Profile' },
    contact: { title: 'Write to me', menu: 'Write', intro: 'An answer within two days.' },
  },
};

const COPY = {
  fr: {
    'hero.titleFirst': 'Conception d’interfaces,',
    'hero.titleSecond': 'du papier à l’écran.',
    'hero.hello': 'Bonjour, voici un profil d’exemple.',
    'hero.subtitle': 'Un texte d’accueil choisi dans l’administration.',
    'hero.projects': 'Parcourir les projets',
    'hero.contact': 'Prendre contact',
    'timeline.today': 'En ce moment',
    'contact.send': 'Envoyer ce message',
    'contact.sentTitle': 'C’est parti, votre message arrive dans ma boîte de réception',
    'contact.subjectJob': 'Un poste à pourvoir',
    'contact.subjectProject': 'Une application à créer',
    'contact.subjectOther': 'Une autre raison',
    'articles.title': 'Tout ce que j’ai écrit',
    'notFound.title': 'Cette page n’existe plus',
    'notFound.text': 'L’adresse a changé ou la page a été retirée.',
    'maintenance.title': 'Le site est en travaux',
    'seo.home.title': 'Accueil choisi par l’administration',
    'seo.home.description': 'Description choisie de l’accueil.',
    'seo.articles.title': 'Articles choisis par l’administration',
    'seo.articles.description': 'Description choisie des articles.',
    'seo.faq.title': 'Questions choisies par l’administration',
    'seo.faq.description': 'Description choisie des questions.',
    'seo.notice.title': 'Mentions choisies par l’administration',
    'seo.notice.description': 'Description choisie des mentions.',
    'seo.privacy.title': 'Vie privée choisie par l’administration',
    'seo.privacy.description': 'Description choisie de la vie privée.',
  },
  en: {
    'hero.titleFirst': 'Interface design,',
    'hero.titleSecond': 'from paper to screen.',
    'hero.hello': 'Hello, this is a sample profile.',
    'hero.subtitle': 'A welcome text chosen in the administration.',
    'hero.projects': 'Browse the projects',
    'hero.contact': 'Get in touch',
    'timeline.today': 'Right now',
    'contact.send': 'Send this message',
    'contact.sentTitle': 'On its way',
    'contact.subjectJob': 'A position to fill',
    'contact.subjectProject': 'An application to build',
    'contact.subjectOther': 'Another reason',
    'articles.title': 'Everything I wrote',
    'notFound.title': 'This page is gone',
    'notFound.text': 'The address changed or the page was removed.',
    'maintenance.title': 'Works in progress',
    'seo.home.title': 'Home chosen by the administration',
    'seo.home.description': 'Chosen description of the home page.',
    'seo.articles.title': 'Articles chosen by the administration',
    'seo.articles.description': 'Chosen description of the articles.',
    'seo.faq.title': 'Questions chosen by the administration',
    'seo.faq.description': 'Chosen description of the questions.',
    'seo.notice.title': 'Notice chosen by the administration',
    'seo.notice.description': 'Chosen description of the notice.',
    'seo.privacy.title': 'Privacy chosen by the administration',
    'seo.privacy.description': 'Chosen description of the privacy policy.',
  },
};

const AVAILABILITY = { fr: 'Disponible dès maintenant', en: 'Available right now' };

/**
 * Settings of the snapshot of one language.
 *
 * @param {'fr' | 'en'} locale - Language of the snapshot.
 * @param {{ src: string, width: number, height: number }} picture - Stored picture of the social cards.
 * @returns {object} `ContentSnapshot.site`.
 */
export function ownerSettings(locale, { src, width, height }) {
  return {
    sections: Object.entries(SECTIONS[locale]).map(([key, texts]) => ({
      key,
      visible: key !== 'skills',
      title: null,
      menu: null,
      intro: null,
      link: null,
      ...texts,
    })),
    copy: COPY[locale],
    heroTechs: ['figma', 'svelte', 'typescript', 'postgresql', 'docker', 'git', 'react', 'vue'],
    socialImage: { src, small: null, width, height },
    cv: { url: CV.src, bytes: CV.file.length },
    availability: AVAILABILITY[locale],
  };
}
