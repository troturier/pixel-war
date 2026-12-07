import { createContext, useContext, useState, type ReactNode } from 'react'
import { fmt, setFormatLocale } from './format'

export type Lang = 'fr' | 'en'

export const LOCALES: Record<Lang, string> = { fr: 'fr-FR', en: 'en-GB' }

const fr = {
  nav: { label: 'Vues', timelapse: 'Timelapse', stats: 'Statistiques', about: 'À propos' },
  header: {
    timeZone: 'Fuseau',
    local: (zone: string) => `Local (${zone})`,
    language: 'Langue',
  },
  app: {
    apiError: (e: string) => `Impossible de joindre l'API : ${e}`,
    loading: 'Chargement des données…',
  },
  common: {
    close: 'Fermer',
    loading: 'Chargement…',
    see: 'Voir',
    link: 'Lien',
    date: 'Date',
    pixel: 'Pixel',
    color: 'Couleur',
    rank: 'Rang',
    users: 'Utilisateurs',
    placements: 'Placements',
    hashTitle: (hash: string) => `Identifiant anonymisé : ${hash}…`,
  },
  user: {
    title: (id: number) => `Utilisateur #${id}`,
    firstPixel: 'Premier pixel',
    lastPixel: 'Dernier pixel',
    presence: 'Présence',
    colorsUsed: 'Couleurs utilisées',
    colorsAria: 'Répartition des couleurs utilisées',
    recent: 'Derniers placements',
    recentAria: "Derniers placements de l'utilisateur",
    truncated: (shown: number, total: number) => `${fmt.int(shown)} plus récents sur ${fmt.int(total)}.`,
  },
  timelapse: {
    canvas: 'Canvas r/place',
    error: (e: string) => `Erreur : ${e}`,
    loadingCanvas: 'Chargement du canvas…',
    buffering: 'Mise en mémoire tampon…',
    hint: 'Molette : zoom · glisser : déplacer · clic : historique du pixel',
    fit: 'Ajuster',
    playback: 'Lecture',
    start: 'Début',
    end: 'Fin',
    back10: '−10 min (Maj+←)',
    back1: '−1 min (←)',
    forward1: '+1 min (→)',
    forward10: '+10 min (Maj+→)',
    playPause: 'Lecture / pause (Espace)',
    play: '▶ Lecture',
    pause: '⏸ Pause',
    speed: 'Vitesse',
    jumpTo: 'Aller au',
    go: 'Aller',
    position: 'Position dans le temps',
  },
  pixel: {
    title: (x: number, y: number) => `Pixel ${x}, ${y}`,
    closePanel: 'Fermer le panneau du pixel',
    currentColor: 'Couleur à cet instant :',
    loadingHistory: "Chargement de l'historique…",
    changes: (changes: number, users: number) => (
      <>
        <strong>{fmt.int(changes)}</strong> modifications par <strong>{fmt.int(users)}</strong> utilisateurs.
      </>
    ),
    before: (date: string) => `Avant le ${date}`,
    refresh: 'Actualiser',
    none: 'Aucune modification avant cet instant.',
    goTo: 'Aller à ce moment',
    moderation: 'modération',
    truncated: (n: number) => `Seules les ${n} modifications les plus proches sont affichées.`,
  },
  stats: {
    figuresTitle: "L'événement en chiffres",
    placementsDetail: (n: number) => `dont ${n} rectangles de modération`,
    duration: 'Durée',
    perUser: 'Placements par utilisateur',
    perUserValue: (mean: string) => `${mean} en moyenne`,
    perUserDetail: (median: string, max: string) => `médiane ${median} · maximum ${max}`,
    singlePixel: 'Un seul pixel posé',
    singlePixelDetail: (n: string) => `${n} utilisateurs`,
    peak: "Pic d'activité (1 min)",
    peakValue: (n: string) => `${n} placements`,
    peakDetail: (date: string, users: string) => `${date}, ${users} utilisateurs`,
    untouched: 'Pixels jamais modifiés',
    untouchedDetail: (total: string, pct: string) => `sur ${total} (${pct})`,
    hottest: 'Pixel le plus disputé',
    hottestDetail: (n: string) => `${n} modifications · `,
    see: 'voir',
    topColor: 'Couleur la plus posée',
    topColorDetail: (pct: string) => `${pct} des placements`,
    activityTitle: 'Activité dans le temps',
    colorsTitle: 'Couleurs',
    usersTitle: 'Utilisateurs',
    heatmapTitle: 'Zones les plus disputées',
  },
  charts: {
    placements: 'Placements par tranche de 5 min',
    activeUsers: 'Utilisateurs actifs par tranche de 5 min',
    newUsers: 'Nouveaux utilisateurs par tranche de 5 min',
    activeUsersName: 'Utilisateurs actifs',
    newUsersName: 'Nouveaux utilisateurs',
    expansionsNote: 'Les pointillés marquent les deux agrandissements du canvas.',
    colorTotals: 'Placements par couleur',
    colorTooltip: (placements: string, users: string) => `${placements} placements · ${users} utilisateurs`,
    colorShare: 'Part de chaque couleur, heure par heure',
    userHistogram: 'Utilisateurs selon leur nombre de placements',
    bucket: (b: string) => `${b} placement(s)`,
    activeSpan: "Durée entre le premier et le dernier pixel d'un utilisateur",
    spanBucket: (h: number) => `Entre ${h} h et ${h + 1} h`,
  },
  heatmap: {
    caption: 'Nombre de modifications par pixel (teintes réparties par centiles)',
    aria: 'Carte de chaleur des modifications par pixel',
    less: 'Moins disputé',
    more: 'Plus disputé',
    quantiles: (q: number[]) =>
      `Médiane : ${fmt.int(q[2])} modifications par pixel. Un quart des pixels en compte moins de ${fmt.int(q[1])}, ` +
      `10 % plus de ${fmt.int(q[4])}, 1 % plus de ${fmt.int(q[5])} (maximum ${fmt.int(q[6])}).`,
  },
  boards: {
    title: 'Classements',
    board: 'Classement',
    users: 'Utilisateurs',
    pixels: 'Pixels disputés',
    colors: 'Couleurs',
    rows: 'Lignes',
    period: 'Période',
    wholeEvent: "Tout l'événement",
    from: 'Du',
    to: 'au',
    apply: 'Appliquer',
    computing: 'Calcul du classement…',
    user: 'Utilisateur',
    distinctPixels: 'Pixels distincts',
    favoriteColor: 'Couleur favorite',
    first: 'Premier',
    last: 'Dernier',
    eventTotal: 'Total événement',
    changes: 'Modifications',
    dominantColor: 'Couleur dominante',
    share: 'Part',
  },
}

export type Messages = typeof fr

const en: Messages = {
  nav: { label: 'Views', timelapse: 'Timelapse', stats: 'Statistics', about: 'About' },
  header: {
    timeZone: 'Time zone',
    local: (zone) => `Local (${zone})`,
    language: 'Language',
  },
  app: {
    apiError: (e) => `Cannot reach the API: ${e}`,
    loading: 'Loading data…',
  },
  common: {
    close: 'Close',
    loading: 'Loading…',
    see: 'View',
    link: 'Link',
    date: 'Date',
    pixel: 'Pixel',
    color: 'Color',
    rank: 'Rank',
    users: 'Users',
    placements: 'Placements',
    hashTitle: (hash) => `Anonymized identifier: ${hash}…`,
  },
  user: {
    title: (id) => `User #${id}`,
    firstPixel: 'First pixel',
    lastPixel: 'Last pixel',
    presence: 'Active span',
    colorsUsed: 'Colors used',
    colorsAria: 'Share of each color used',
    recent: 'Latest placements',
    recentAria: "User's latest placements",
    truncated: (shown, total) => `${fmt.int(shown)} most recent out of ${fmt.int(total)}.`,
  },
  timelapse: {
    canvas: 'r/place canvas',
    error: (e) => `Error: ${e}`,
    loadingCanvas: 'Loading the canvas…',
    buffering: 'Buffering…',
    hint: 'Wheel: zoom · drag: pan · click: pixel history',
    fit: 'Fit',
    playback: 'Playback',
    start: 'Start',
    end: 'End',
    back10: '−10 min (Shift+←)',
    back1: '−1 min (←)',
    forward1: '+1 min (→)',
    forward10: '+10 min (Shift+→)',
    playPause: 'Play / pause (Space)',
    play: '▶ Play',
    pause: '⏸ Pause',
    speed: 'Speed',
    jumpTo: 'Go to',
    go: 'Go',
    position: 'Position in time',
  },
  pixel: {
    title: (x, y) => `Pixel ${x}, ${y}`,
    closePanel: 'Close the pixel panel',
    currentColor: 'Color at this moment:',
    loadingHistory: 'Loading history…',
    changes: (changes, users) => (
      <>
        <strong>{fmt.int(changes)}</strong> changes by <strong>{fmt.int(users)}</strong> users.
      </>
    ),
    before: (date) => `Before ${date}`,
    refresh: 'Refresh',
    none: 'No change before this moment.',
    goTo: 'Go to this moment',
    moderation: 'moderation',
    truncated: (n) => `Only the ${n} closest changes are shown.`,
  },
  stats: {
    figuresTitle: 'The event in numbers',
    placementsDetail: (n) => `including ${n} moderation rectangles`,
    duration: 'Duration',
    perUser: 'Placements per user',
    perUserValue: (mean) => `${mean} on average`,
    perUserDetail: (median, max) => `median ${median} · maximum ${max}`,
    singlePixel: 'Placed a single pixel',
    singlePixelDetail: (n) => `${n} users`,
    peak: 'Peak activity (1 min)',
    peakValue: (n) => `${n} placements`,
    peakDetail: (date, users) => `${date}, ${users} users`,
    untouched: 'Pixels never changed',
    untouchedDetail: (total, pct) => `out of ${total} (${pct})`,
    hottest: 'Most contested pixel',
    hottestDetail: (n) => `${n} changes · `,
    see: 'view',
    topColor: 'Most placed color',
    topColorDetail: (pct) => `${pct} of placements`,
    activityTitle: 'Activity over time',
    colorsTitle: 'Colors',
    usersTitle: 'Users',
    heatmapTitle: 'Most contested areas',
  },
  charts: {
    placements: 'Placements per 5 minutes',
    activeUsers: 'Active users per 5 minutes',
    newUsers: 'New users per 5 minutes',
    activeUsersName: 'Active users',
    newUsersName: 'New users',
    expansionsNote: 'Dashed lines mark the two canvas expansions.',
    colorTotals: 'Placements per color',
    colorTooltip: (placements, users) => `${placements} placements · ${users} users`,
    colorShare: 'Share of each color, hour by hour',
    userHistogram: 'Users by number of placements',
    bucket: (b) => `${b} placement(s)`,
    activeSpan: "Time between a user's first and last pixel",
    spanBucket: (h) => `Between ${h} h and ${h + 1} h`,
  },
  heatmap: {
    caption: 'Changes per pixel (shades spread by percentile)',
    aria: 'Heatmap of changes per pixel',
    less: 'Less contested',
    more: 'More contested',
    quantiles: (q) =>
      `Median: ${fmt.int(q[2])} changes per pixel. A quarter of the pixels have fewer than ${fmt.int(q[1])}, ` +
      `10% more than ${fmt.int(q[4])}, 1% more than ${fmt.int(q[5])} (maximum ${fmt.int(q[6])}).`,
  },
  boards: {
    title: 'Leaderboards',
    board: 'Leaderboard',
    users: 'Users',
    pixels: 'Contested pixels',
    colors: 'Colors',
    rows: 'Rows',
    period: 'Period',
    wholeEvent: 'Whole event',
    from: 'From',
    to: 'to',
    apply: 'Apply',
    computing: 'Computing the leaderboard…',
    user: 'User',
    distinctPixels: 'Distinct pixels',
    favoriteColor: 'Favorite color',
    first: 'First',
    last: 'Last',
    eventTotal: 'Event total',
    changes: 'Changes',
    dominantColor: 'Dominant color',
    share: 'Share',
  },
}

const MESSAGES: Record<Lang, Messages> = { fr, en }

interface I18n {
  lang: Lang
  t: Messages
  setLang: (lang: Lang) => void
}

const I18nContext = createContext<I18n | null>(null)

function initialLang(): Lang {
  try {
    const saved = localStorage.getItem('lang')
    if (saved === 'fr' || saved === 'en') return saved
  } catch {
    // Storage unavailable: fall back to the browser language.
  }
  return navigator.language.toLowerCase().startsWith('fr') ? 'fr' : 'en'
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initialLang)
  // Formatters read the locale at render time, so it must be set before the children render.
  setFormatLocale(LOCALES[lang])
  document.documentElement.lang = lang

  const setLang = (value: Lang) => {
    setLangState(value)
    try {
      localStorage.setItem('lang', value)
    } catch {
      // Preference not persisted: harmless.
    }
  }

  return <I18nContext.Provider value={{ lang, t: MESSAGES[lang], setLang }}>{children}</I18nContext.Provider>
}

export function useI18n(): I18n {
  const value = useContext(I18nContext)
  if (!value) throw new Error('useI18n must be used inside I18nProvider')
  return value
}
