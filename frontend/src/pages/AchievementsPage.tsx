import { useAchievements } from '../api/hooks';
import { Spinner } from '../components/ui';

export function AchievementsPage() {
  const { data, isLoading, error } = useAchievements();
  if (isLoading) return <Spinner />;
  if (error || !data) return <p className="py-16 text-center text-danger">Não foi possível carregar as conquistas.</p>;

  const list = data.achievements;
  const unlocked = list.filter((a) => a.unlocked).length;

  return (
    <>
      <h1 className="font-display text-2xl font-semibold">Conquistas</h1>
      <p className="mb-6 text-sm text-muted">{unlocked} de {list.length} desbloqueadas.</p>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((a) => (
          <li key={a.code} className={`rounded-2xl border p-5 ${a.unlocked ? 'border-gold/40 bg-panel' : 'border-line bg-panel/60'}`}>
            <div className="flex items-start gap-3">
              <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-2xl ${a.unlocked ? 'bg-gold/15' : 'bg-panel2 grayscale'}`} aria-hidden>{a.icon}</div>
              <div>
                <h2 className="font-display font-semibold leading-tight">{a.title}</h2>
                <p className="mt-1 text-sm text-muted">{a.description}</p>
              </div>
            </div>
            <div className="mt-4">
              <div className="h-1.5 overflow-hidden rounded-full bg-panel2" role="progressbar" aria-valuenow={a.value} aria-valuemin={0} aria-valuemax={a.target} aria-label={a.title}>
                <div className="h-full rounded-full bg-gold" style={{ width: `${(a.value / a.target) * 100}%` }} />
              </div>
              <div className="mt-1.5 flex justify-between font-mono text-xs text-dim">
                <span>{a.value}/{a.target} {a.unit}</span>
                {a.unlockedAt && <span className="text-gold">Desbloqueada em {new Date(a.unlockedAt).toLocaleDateString('pt-BR')}</span>}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
