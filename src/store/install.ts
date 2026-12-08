import { create } from 'zustand';

/* Instalar o site como app (PWA).
   Android e computador (Chrome/Edge): o navegador avisa com "beforeinstallprompt" que dá pra instalar;
   guardamos o aviso e o botão "Instalar app" dispara a pergunta dele.
   iPhone/iPad: o Safari não tem esse aviso — o botão só explica o caminho (Compartilhar > Tela de Início). */

interface InstallPrompt extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const standalone = () => window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
const ios = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

interface InstallState {
  /** 'prompt' = o navegador deixa instalar agora; 'ios' = só pelo menu do Safari; null = já instalado ou sem suporte */
  how: 'prompt' | 'ios' | null;
  /** devolve true se a pessoa aceitou instalar */
  install: () => Promise<boolean>;
}

let saved: InstallPrompt | null = null;

export const useInstall = create<InstallState>((set) => ({
  how: !standalone() && ios() ? 'ios' : null,
  async install() {
    if (!saved) return false;
    const ev = saved;
    saved = null; // o aviso só vale uma vez
    set({ how: null });
    await ev.prompt();
    return (await ev.userChoice).outcome === 'accepted';
  },
}));

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault(); // sem a faixa automática do navegador: quem chama é o botão
  saved = e as InstallPrompt;
  useInstall.setState({ how: 'prompt' });
});
window.addEventListener('appinstalled', () => {
  saved = null;
  useInstall.setState({ how: null });
});
