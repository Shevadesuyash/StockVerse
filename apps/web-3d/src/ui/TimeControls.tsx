import { DEMO_DAYS, DEMO_SEED } from '../demo/seed';
import { getDayDate } from '../demo/simulator';
import { useStockVerseStore } from '../state/store';

export function TimeControls() {
  const day = useStockVerseStore((state) => state.simulation.day);
  const playing = useStockVerseStore((state) => state.playing);
  const speed = useStockVerseStore((state) => state.speed);
  const seek = useStockVerseStore((state) => state.seek);
  const togglePlaying = useStockVerseStore((state) => state.togglePlaying);
  const setSpeed = useStockVerseStore((state) => state.setSpeed);
  return (
    <section className="time-controls glass-panel" aria-label="Simulation timeline">
      <div className="time-heading">
        <div><span className="eyebrow">DEMAND SIMULATION</span><strong>DAY {String(day + 1).padStart(2, '0')} <span className="date-separator">/</span> 60</strong></div>
        <div className="date-display">{getDayDate(DEMO_SEED, day)}</div>
      </div>
      <div className="timeline-row">
        <button className="play-button" type="button" aria-label={playing ? 'Pause simulation' : 'Play simulation'} onClick={togglePlaying}>{playing ? 'Ⅱ' : '▶'}</button>
        <input aria-label="Simulation day" type="range" min={0} max={DEMO_DAYS - 1} value={day} onChange={(event) => seek(Number(event.target.value))} />
        <label className="speed-select"><span>SPEED</span><select aria-label="Playback speed" value={speed} onChange={(event) => setSpeed(Number(event.target.value))}><option value={0.5}>0.5×</option><option value={1}>1×</option><option value={2}>2×</option><option value={4}>4×</option></select></label>
      </div>
      <div className="timeline-labels"><span>JAN 01</span><span>60 DAY DEMO HISTORY</span><span>MAR 01</span></div>
    </section>
  );
}
