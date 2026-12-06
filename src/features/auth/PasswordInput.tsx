// パスワードの入力欄。「表示」で打った文字を確かめられる（スマホでの打ち間違いを減らす）
import { useId, useState } from 'react'
import styles from './Auth.module.css'

type Props = {
  label: string
  value: string
  onChange: (value: string) => void
  /** ログインは current-password、新しく決めるときは new-password（パスワード管理アプリが正しく動くように） */
  autoComplete: 'current-password' | 'new-password'
  disabled?: boolean
  hint?: string
}

export const PasswordInput = ({ label, value, onChange, autoComplete, disabled, hint }: Props) => {
  const id = useId()
  const hintId = `${id}-hint`
  const [visible, setVisible] = useState(false)
  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      <div className={styles.passwordRow}>
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          value={value}
          autoComplete={autoComplete}
          autoCapitalize="none"
          spellCheck={false}
          disabled={disabled}
          aria-describedby={hint ? hintId : undefined}
          onChange={(e) => onChange(e.target.value)}
        />
        <button
          type="button"
          className={`secondary ${styles.toggle}`}
          aria-pressed={visible}
          aria-controls={id}
          onClick={() => setVisible((v) => !v)}
        >
          {visible ? '隠す' : '表示'}
        </button>
      </div>
      {hint && (
        <p id={hintId} className={styles.hint}>
          {hint}
        </p>
      )}
    </div>
  )
}

/** 新しいパスワードを決める欄の下に出す説明 */
export const NEW_PASSWORD_HINT = '8文字以上。ほかのサービスと同じものは避けてください'
