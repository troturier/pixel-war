import { useI18n } from '../i18n'

export function Swatch({ hex, label }: { hex: string; label?: string }) {
  return (
    <span className="swatch-wrap">
      <span className="swatch" style={{ background: hex }} aria-hidden="true" />
      {label ?? hex}
    </span>
  )
}

export function UserButton({ user, hash, onUser }: { user: number; hash: string; onUser: (user: number) => void }) {
  const { t } = useI18n()
  return (
    <button type="button" className="link" onClick={() => onUser(user)} title={t.common.hashTitle(hash)}>
      #{user} <span className="muted mono">{hash}</span>
    </button>
  )
}
