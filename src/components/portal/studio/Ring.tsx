/** Circular 0–100 score, coloured good / fair / weak. */
export function ScoreRing({ score, size = 52 }: { score: number; size?: number }) {
  const r = (size - 8) / 2, c = 2 * Math.PI * r
  const color = score >= 80 ? 'var(--pt-ok)' : score >= 55 ? 'var(--pt-warn)' : 'var(--pt-danger)'
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="st-ring" role="img" aria-label={`الجاهزية ${score} من ١٠٠`}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--pt-track)" strokeWidth="5" />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth="5" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - score / 100)} transform={`rotate(-90 ${size / 2} ${size / 2})`} style={{ transition: 'stroke-dashoffset 0.5s ease' }} />
      <text x="50%" y="50%" dominantBaseline="central" textAnchor="middle" fontSize={size * 0.3} fontWeight="800" fill="var(--pt-text)">{score.toLocaleString('ar-SA')}</text>
    </svg>
  )
}
