'use client'

/** Small form building blocks for the studio editors. */
import { useId, useRef, useState } from 'react'
import { Icon } from '../Icon'

export function Section({ id, title, hint, children, icon }: { id: string; title: string; hint?: string; icon?: string; children: React.ReactNode }) {
  return (
    <section className="st-sec" id={`sec-${id}`}>
      <header>
        <h2>{icon && <Icon name={icon} size={18} />}{title}</h2>
        {hint && <p>{hint}</p>}
      </header>
      <div className="st-sec-body">{children}</div>
    </section>
  )
}

export function Field({ label, hint, field, half, children, count, max, error }: { label: string; hint?: React.ReactNode; field?: string; half?: boolean; children: React.ReactNode; count?: number; max?: number; error?: string | null }) {
  return (
    <div className={`pt-field ${half ? 'pt-field-half' : 'pt-field-full'}`} id={field ? `f-${field}` : undefined} data-field={field}>
      <span className="pt-label st-label-row">
        <span>{label}</span>
        {count !== undefined && <span className="st-count" data-over={max !== undefined && count > max ? 'true' : undefined}>{count.toLocaleString('ar-SA')}{max ? ` / ${max.toLocaleString('ar-SA')}` : ''}</span>}
      </span>
      {children}
      {error ? <span className="pt-error">{error}</span> : hint ? <span className="pt-help">{hint}</span> : null}
    </div>
  )
}

/** Textarea that grows with its content. */
export function AutoText({ value, onChange, minRows = 3, inputRef, ...rest }: { value: string; onChange: (v: string) => void; minRows?: number; inputRef?: React.MutableRefObject<HTMLTextAreaElement | null> } & Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, 'value' | 'onChange'>) {
  const ref = useRef<HTMLTextAreaElement>(null)
  const grow = (el: HTMLTextAreaElement | null) => {
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight + 2}px`
  }
  return (
    <textarea
      {...rest}
      ref={el => { ref.current = el; if (inputRef) inputRef.current = el; grow(el) }}
      className={`pt-input pt-textarea ${rest.className ?? ''}`}
      rows={minRows}
      value={value}
      onChange={e => { onChange(e.target.value); grow(e.target) }}
    />
  )
}

/** Ordered list of short strings. */
export function ListEditor({ items, onChange, placeholder, addLabel }: { items: string[]; onChange: (v: string[]) => void; placeholder?: string; addLabel: string }) {
  const id = useId()
  const set = (i: number, v: string) => onChange(items.map((x, j) => (j === i ? v : x)))
  const move = (i: number, d: number) => {
    const j = i + d
    if (j < 0 || j >= items.length) return
    const next = [...items]; [next[i], next[j]] = [next[j], next[i]]; onChange(next)
  }
  return (
    <div className="st-list">
      {items.map((it, i) => (
        <div key={i} className="st-list-row">
          <span className="st-list-n">{(i + 1).toLocaleString('ar-SA')}</span>
          <input id={`${id}-${i}`} className="pt-input" value={it} placeholder={placeholder} onChange={e => set(i, e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); onChange([...items.slice(0, i + 1), '', ...items.slice(i + 1)]); setTimeout(() => document.getElementById(`${id}-${i + 1}`)?.focus()) } }} />
          <button type="button" className="pt-btn pt-btn-ghost pt-btn-icon pt-btn-sm" onClick={() => move(i, -1)} aria-label="لأعلى" disabled={i === 0}><Icon name="chevronDown" size={15} style={{ transform: 'rotate(180deg)' }} /></button>
          <button type="button" className="pt-btn pt-btn-ghost pt-btn-icon pt-btn-sm" onClick={() => move(i, 1)} aria-label="لأسفل" disabled={i === items.length - 1}><Icon name="chevronDown" size={15} /></button>
          <button type="button" className="pt-btn pt-btn-ghost pt-btn-icon pt-btn-sm" onClick={() => onChange(items.filter((_, j) => j !== i))} aria-label="حذف"><Icon name="close" size={15} /></button>
        </div>
      ))}
      <button type="button" className="pt-btn pt-btn-sm st-add" onClick={() => { onChange([...items, '']); setTimeout(() => document.getElementById(`${id}-${items.length}`)?.focus()) }}><Icon name="plus" size={15} /> {addLabel}</button>
    </div>
  )
}

/** Free tags; the first one can be highlighted (e.g. the focus keyword). */
export function TagInput({ tags, onChange, placeholder, starFirst }: { tags: string[]; onChange: (t: string[]) => void; placeholder?: string; starFirst?: string }) {
  const [text, setText] = useState('')
  const add = (raw: string) => {
    const parts = raw.split(/[،,\n]/).map(s => s.trim()).filter(Boolean)
    if (!parts.length) return
    onChange([...tags, ...parts.filter(p => !tags.includes(p))])
    setText('')
  }
  return (
    <div className="pt-tags st-tags">
      {tags.map((t, i) => (
        <span key={t} className="pt-tag" data-star={starFirst && i === 0 ? 'true' : undefined} title={starFirst && i === 0 ? starFirst : undefined}>
          {starFirst && i === 0 && <Icon name="star" size={12} />}
          {t}
          {i > 0 && <button type="button" onClick={() => onChange([t, ...tags.filter(x => x !== t)])} aria-label={`اجعل «${t}» الأولى`} className="st-tag-up" title="اجعلها الكلمة الرئيسية"><Icon name="star" size={11} /></button>}
          <button type="button" onClick={() => onChange(tags.filter(x => x !== t))} aria-label={`إزالة ${t}`}><Icon name="close" size={12} /></button>
        </span>
      ))}
      <input value={text} onChange={e => setText(e.target.value)} placeholder={tags.length ? '' : placeholder}
        onKeyDown={e => {
          if (e.key === 'Enter' || e.key === ',' || e.key === '،') { e.preventDefault(); add(text) }
          if (e.key === 'Backspace' && !text && tags.length) onChange(tags.slice(0, -1))
        }}
        onBlur={() => add(text)}
        onPaste={e => { const t = e.clipboardData.getData('text'); if (/[،,\n]/.test(t)) { e.preventDefault(); add(t) } }}
      />
    </div>
  )
}

export function Chips<T extends string>({ options, value, onChange, colors }: { options: readonly T[]; value: T[]; onChange: (v: T[]) => void; colors?: Record<string, string> }) {
  return (
    <div className="st-chips">
      {options.map(o => {
        const on = value.includes(o)
        return (
          <button key={o} type="button" className="pt-filter-pill" aria-pressed={on}
            style={on && colors?.[o] ? { borderColor: colors[o], background: `color-mix(in srgb, ${colors[o]} 12%, transparent)`, color: `color-mix(in srgb, ${colors[o]} 55%, var(--pt-text))` } : undefined}
            onClick={() => onChange(on ? value.filter(v => v !== o) : [...value, o])}>
            {on && <Icon name="check" size={13} />}{o}
          </button>
        )
      })}
    </div>
  )
}
