import { create } from 'zustand';
import { api, setAuth } from '../lib/api';
import { storage } from '../lib/format';
import { forgetMine } from '../lib/userData';
import type { Account } from '../types';
import { useUi } from './ui';

/* Cartão de leitor (apelido + senha numérica). Sem ele o site não abre:
   o Apps Script recusa tudo sem o token. Fica guardado neste navegador. */
const KEY = 'lmb-conta-v1';

interface AccountState {
  me: Account | null;
  /** entra ou cria a conta; devolve a mensagem de erro, ou '' se deu certo */
  login: (nick: string, pin: string) => Promise<string>;
  logout: () => void;
}

const msg = (e: unknown) => {
  const m = e instanceof Error ? e.message : String(e);
  return /função inválida|doPost|Unexpected token|JSON/i.test(m) ? 'O servidor está desatualizado: publique a versão nova do Apps Script.' : m;
};

export const useAccount = create<AccountState>((set, get) => {
  const me = storage.get<Account | null>(KEY, null);
  setAuth(me?.token || '', () => get().logout());
  return {
    me,
    async login(nick, pin) {
      try {
        const r = await api.login(nick.trim(), pin);
        const me = { nick: r.nick, token: r.token };
        storage.set(KEY, me);
        setAuth(me.token);
        set({ me });
        useUi.getState().toast(r.novo ? 'Cartão feito. Bem-vindo, ' + r.nick + '!' : 'Bem-vindo de volta, ' + r.nick + '.');
        return '';
      } catch (e) {
        return msg(e);
      }
    },
    logout() {
      forgetMine();
      storage.remove(KEY);
      setAuth('');
      set({ me: null });
    },
  };
});
