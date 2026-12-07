import { useI18n } from '../i18n'
import { AboutEn } from './AboutEn'
import { AboutFr } from './AboutFr'
import type { AboutProps } from './shared'

export function About(props: AboutProps) {
  const { lang } = useI18n()
  return lang === 'fr' ? <AboutFr {...props} /> : <AboutEn {...props} />
}
