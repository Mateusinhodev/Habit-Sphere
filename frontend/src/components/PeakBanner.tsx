import { peakYear } from '../lib/format';
import { Icon } from './Icon';

/** Frase fixa no topo do app. O ano muda sozinho: vale o ano corrente e, a partir de dezembro, o próximo. */
export function PeakBanner() {
  return (
    <div role="note" className="border-b border-gold/30 bg-gradient-to-r from-gold/10 via-gold/20 to-gold/10 px-4 py-2 text-center text-sm font-semibold text-ink">
      <Icon name="mountain" size={15} className="mr-2 inline-block align-[-2px] text-gold" />
      Busque o seu auge em <span className="font-display text-gold">{peakYear()}</span>.
    </div>
  );
}
