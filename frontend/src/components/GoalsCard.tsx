import { FormEvent, useEffect, useState } from 'react';
import { useSaveSettings, useSettings } from '../api/hooks';
import { formatDuration } from '../lib/format';
import { toMin } from '../lib/routine';
import { btnPrimary, inputCls } from './ui';
import { Icon } from './Icon';

export function GoalsCard() {
  const { data } = useSettings();
  const save = useSaveSettings();
  const [wake, setWake] = useState('07:00');
  const [bed, setBed] = useState('23:00');
  const [water, setWater] = useState('2000');
  const [screen, setScreen] = useState('180');

  useEffect(() => {
    if (data) (setWake(data.wakeTime), setBed(data.bedTime), setWater(String(data.waterGoalMl)), setScreen(String(data.screenGoalMin)));
  }, [data]);

  if (!data) return null;
  const minutes = (toMin(wake) - toMin(bed) + 1440) % 1440;
  const dirty = wake !== data.wakeTime || bed !== data.bedTime || Number(water) !== data.waterGoalMl || Number(screen) !== data.screenGoalMin;

  function submit(e: FormEvent) {
    e.preventDefault();
    save.mutate({ wakeTime: wake, bedTime: bed, waterGoalMl: Number(water), screenGoalMin: Number(screen) });
  }

  return (
    <section className="rounded-2xl border border-line bg-panel p-5" aria-label="Metas da rotina">
      <h2 className="mb-1 font-display text-base font-semibold"><Icon name="target" size={18} className="mr-1.5 inline align-text-bottom text-gold" />Metas da rotina</h2>
      <p className="mb-3 text-xs text-muted">Os horários de dormir e acordar definem o início e o fim do seu dia na linha do tempo.</p>
      <form onSubmit={submit} className="space-y-3">
        <div className="grid grid-cols-2 gap-2">
          <label className="text-xs text-muted">
            Acordar às
            <input type="time" required className={`${inputCls} mt-1`} value={wake} onChange={(e) => setWake(e.target.value)} />
          </label>
          <label className="text-xs text-muted">
            Dormir às
            <input type="time" required className={`${inputCls} mt-1`} value={bed} onChange={(e) => setBed(e.target.value)} />
          </label>
        </div>
        <p className={`text-xs ${minutes < 240 || minutes > 720 ? 'text-danger' : 'text-muted'}`} aria-live="polite">
          {minutes < 240 || minutes > 720 ? 'A meta de sono deve ficar entre 4 e 12 horas.' : `Meta de sono: ${formatDuration(minutes * 60)} por noite.`}
        </p>
        <label className="block text-xs text-muted">
          Meta de água por dia (ml)
          <input type="number" min={500} max={10000} step={100} required className={`${inputCls} mt-1`} value={water} onChange={(e) => setWater(e.target.value)} />
        </label>
        <label className="block text-xs text-muted">
          Meta de tempo de tela por dia (minutos)
          <input type="number" min={30} max={720} step={5} required className={`${inputCls} mt-1`} value={screen} onChange={(e) => setScreen(e.target.value)} />
        </label>
        <button className={btnPrimary} disabled={!dirty || save.isPending || minutes < 240 || minutes > 720}>{save.isPending ? 'Salvando…' : 'Salvar metas'}</button>
      </form>
    </section>
  );
}
