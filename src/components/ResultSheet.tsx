import { AnimatePresence, motion } from 'motion/react';
import { Crown } from 'lucide-react';
import type { Result } from '../api';
import { RankCrest } from './RankCrest';
import { Button } from './ui';
import { formatDuration } from '../format';

export function ResultSheet({ result, onClose }: { result: Result | null; onClose: () => void }) {
  return (
    <AnimatePresence>
      {result && (
        <motion.div
          className="fixed inset-0 z-40 bg-black/70 flex items-end sm:items-center justify-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Resultaat"
            className="w-full sm:max-w-sm rounded-t-3xl sm:rounded-3xl bg-panel p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]"
            initial={{ y: 60 }}
            animate={{ y: 0 }}
            exit={{ y: 60 }}
            transition={{ type: 'spring', damping: 26, stiffness: 300 }}
            onClick={(e) => e.stopPropagation()}
          >
            {result.promoted ? (
              <div className="text-center mb-5">
                <motion.div
                  className="inline-block"
                  initial={{ scale: 0.3, rotate: -12, opacity: 0 }}
                  animate={{ scale: 1, rotate: 0, opacity: 1 }}
                  transition={{ type: 'spring', damping: 9, stiffness: 160, delay: 0.15 }}
                >
                  <RankCrest rank={result.rankAfter} size={120} />
                </motion.div>
                <p className="text-muted mt-3">Promotie</p>
                <h2 className="font-display text-4xl font-extrabold" style={{ color: result.rankAfter.color }}>
                  {result.rankAfter.label}
                </h2>
              </div>
            ) : (
              <div className="mb-4">
                <p className="text-muted">{result.task.name}</p>
                <h2 className="font-display text-5xl font-extrabold text-tier num">+{result.score.total}</h2>
              </div>
            )}

            {result.durationSeconds != null && (
              <div className="flex items-baseline justify-between rounded-2xl bg-ink px-4 py-3 mb-3">
                <span className="text-muted">Tijd</span>
                <span className="num text-2xl font-bold">
                  {formatDuration(result.durationSeconds)}
                  {result.parSeconds && <span className="text-muted text-base font-normal"> / {formatDuration(result.parSeconds)}</span>}
                </span>
              </div>
            )}
            {result.newRecord && (
              <p className="flex items-center gap-2 text-goud font-semibold mb-3">
                <Crown size={18} />
                {result.previousBest != null
                  ? `Nieuw persoonlijk record, ${formatDuration(result.previousBest - result.durationSeconds!)} sneller`
                  : 'Eerste tijd neergezet'}
              </p>
            )}

            <dl className="grid gap-1.5 text-[15px]">
              <Row label="Basispunten" value={result.score.base} />
              {result.score.speedBonus > 0 && <Row label="Snelheidsbonus" value={result.score.speedBonus} />}
              {result.score.assignmentBonus > 0 && <Row label="Opdrachtbonus" value={result.score.assignmentBonus} />}
              <div className="flex justify-between pt-2 mt-1 border-t border-line font-semibold">
                <dt>Totaal</dt>
                <dd className="num">+{result.score.total}</dd>
              </div>
            </dl>

            {!result.promoted && result.rankAfter.nextLabel && (
              <p className="text-sm text-muted mt-4">
                Nog <span className="num text-text">{result.rankAfter.toNext}</span> punten tot {result.rankAfter.nextLabel}.
              </p>
            )}

            <Button className="w-full mt-5" onClick={onClose} autoFocus>
              Verder
            </Button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Row({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex justify-between">
      <dt className="text-muted">{label}</dt>
      <dd className="num">+{value}</dd>
    </div>
  );
}
