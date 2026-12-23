import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useUi } from '../store/ui';
import { Icon } from './Icon';
import { btnGhost, btnPrimary, Modal } from './ui';

const STEPS = [
  { icon: 'star', title: 'Bem-vindo ao Habit Sphere', text: 'Aqui você acompanha hábitos, hobbies, tarefas, saúde e metas do ano. Tudo rende XP, e cada área da vida vira uma esfera que cresce com o seu esforço. Este passeio leva 1 minuto.' },
  { icon: 'home', title: 'Painel: o seu dia', text: 'Crie hábitos com horários e minutos por vez, e dê play quando for fazê-los: abre a tela de foco com o cronômetro. Logo abaixo ficam os hobbies, as tarefas de Trabalho, Pessoal e Casa e a seção Saúde e foco.' },
  { icon: 'clock', title: 'Rotina e saúde', text: 'Em Rotina você vê a linha do tempo do dia e registra sono e água. Em Saúde e foco (no Painel) ficam medicamentos, vitaminas e tempo de tela, com doses, estoque e metas.' },
  { icon: 'crown', title: 'Missões e Universo', text: 'Em Missões você define as grandes metas de 2027, principais e secundárias. No Universo, as esferas das suas áreas mostram onde você mais investe. Dá para arrastá-las.' },
  { icon: 'trophy', title: 'XP, conquistas e recompensas', text: 'Cada ação rende XP e sobe o seu nível. Há 93 conquistas para desbloquear. Com as moedas você "compra" recompensas reais que você mesmo cria na loja da aba Nível.' },
  { icon: 'bell', title: 'Avisos e ajuda', text: 'O sino lembra hábitos, remédios, água e tarefas, inclusive os atrasados. Em Configurações (menu do seu perfil) você escolhe o que avisar, o tema, o fuso e mais. Na Central de ajuda há a explicação de cada parte. Pressione ? a qualquer momento para ver os atalhos.' },
];

/** Passeio de boas-vindas. Abre sozinho no primeiro acesso e pode ser revisto pelo menu do perfil. */
export function Tour() {
  const close = useUi((s) => s.closeTour);
  const nav = useNavigate();
  const [i, setI] = useState(0);
  const step = STEPS[i];
  const last = i === STEPS.length - 1;
  return (
    <Modal title="Passeio pelo app" onClose={close}>
      <div className="mb-4 flex justify-center gap-1.5" aria-label={`Passo ${i + 1} de ${STEPS.length}`}>
        {STEPS.map((_, k) => <span key={k} className={`h-1.5 w-8 rounded-full ${k <= i ? 'bg-gold' : 'bg-panel3'}`} />)}
      </div>
      <div className="mb-5 text-center">
        <span className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-gold/15 text-gold"><Icon name={step.icon} size={28} /></span>
        <h3 className="font-display text-lg font-semibold">{step.title}</h3>
        <p className="mt-2 text-sm leading-relaxed text-muted">{step.text}</p>
      </div>
      <div className="flex items-center justify-between gap-2">
        <button className={btnGhost} onClick={close}>{last ? 'Fechar' : 'Pular'}</button>
        <div className="flex gap-2">
          {i > 0 && <button className={btnGhost} onClick={() => setI(i - 1)}>Voltar</button>}
          {last ? (
            <button className={btnPrimary} onClick={() => { close(); nav('/ajuda'); }}>Abrir a ajuda</button>
          ) : (
            <button className={btnPrimary} onClick={() => setI(i + 1)}>Próximo</button>
          )}
        </div>
      </div>
    </Modal>
  );
}
