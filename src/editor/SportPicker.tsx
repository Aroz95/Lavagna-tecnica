import { useMemo } from 'react'
import { BoardSvg } from '../board/BoardSvg'
import { newBoard } from '../model/factory'
import type { SportId } from '../model/types'
import { SPORTS } from '../sports/sports'
import { t } from '../i18n'

/** Griglia di scelta dello sport con anteprima del campo. */
export function SportPicker({ value, onPick }: { value?: SportId; onPick: (id: SportId) => void }) {
  const previews = useMemo(() => SPORTS.map((s) => ({ s, b: newBoard(s.id) })), [])
  return (
    <div className="sport-grid">
      {previews.map(({ s, b }) => (
        <button key={s.id} type="button" className={`sport-card ${value === s.id ? 'on' : ''}`} onClick={() => onPick(s.id)}>
          <div className="sport-preview">
            <BoardSvg board={b} positions={{}} frameId={null} />
          </div>
          <span>{t(s.name)}</span>
        </button>
      ))}
    </div>
  )
}
