import { Link } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { LogoMark } from '../components/Logo';

export function AboutPage() {
  return (
    <>
      <div className="mb-6 flex items-center gap-4">
        <LogoMark size={56} />
        <div>
          <h1 className="font-display text-2xl font-semibold">Sobre o Habit Sphere</h1>
          <p className="text-sm text-muted">Versão {__APP_VERSION__}</p>
        </div>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-line bg-panel p-5">
          <h2 className="mb-2 font-display text-base font-semibold"><Icon name="mountain" size={18} className="mr-1.5 inline align-text-bottom text-gold" />O que é</h2>
          <p className="text-sm leading-relaxed text-muted">Um organizador pessoal de hábitos, hobbies, tarefas, saúde e metas do ano, com XP, conquistas e recompensas. Feito para ajudar você a buscar o seu auge, um dia de cada vez.</p>
          <ul className="mt-3 space-y-1.5 text-sm">
            <li><Link className="underline" to="/ajuda">Central de ajuda</Link></li>
            <li>Ícones: <a className="underline" href="https://lucide.dev" target="_blank" rel="noreferrer">Lucide</a> (licença ISC).</li>
          </ul>
          <p className="mt-3 text-sm leading-relaxed text-muted">Inspirado no livro Hábitos Atômicos, de James Clear. O Habit Sphere é um projeto independente, sem vínculo com o autor nem com a editora.</p>
        </section>
        <section className="rounded-2xl border border-line bg-panel p-5">
          <h2 className="mb-2 font-display text-base font-semibold"><Icon name="shield" size={18} className="mr-1.5 inline align-text-bottom text-gold" />Privacidade</h2>
          <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-muted">
            <li>Seus dados ficam no servidor onde o app está instalado; quem o administra tem acesso técnico a eles.</li>
            <li>Algumas informações são de saúde (doses de remédios, sono, tempo de tela). Use uma senha forte.</li>
            <li>Senhas são guardadas com hash, nunca em texto.</li>
            <li>A foto do perfil, se você colocar uma, é reduzida no seu navegador e fica guardada na sua conta. Você pode removê-la quando quiser.</li>
            <li>Você pode baixar uma cópia de tudo e excluir a conta a qualquer momento, em Configurações &gt; Dados e segurança.</li>
            <li>O app não usa rastreadores nem anúncios. Tema, avisos e posições do Universo ficam só no seu navegador.</li>
            <li>O Habit Sphere ajuda a lembrar e registrar, mas não substitui orientação médica.</li>
          </ul>
        </section>
      </div>
    </>
  );
}
