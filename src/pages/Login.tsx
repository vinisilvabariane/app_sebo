import { useState } from 'react';
import { useAccount } from '../store/account';

/* Cartão de leitor: sem ele a biblioteca não abre. */
export function LoginScreen() {
  const login = useAccount((s) => s.login);
  const [nick, setNick] = useState('');
  const [pin, setPin] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  return (
    <div className="min-h-dvh grid place-items-center px-4 py-10">
      <div className="w-full max-w-md">
        <p className="font-display text-6xl text-fg text-center">Sebo</p>
        <p className="eyebrow text-accent/80 text-center mt-2 mb-8">biblioteca do Drive</p>

        <form
          className="card px-6 sm:px-8 pt-3 pb-14 animate-slip"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setErr(await login(nick, pin));
            setBusy(false);
          }}
        >
          <header className="flex items-center justify-between h-[34px] mb-[13px]">
            <span className="font-bold tracking-[0.2em] uppercase text-sm">Cartão de leitor</span>
            <span className="text-sm text-ink-soft">Nº ____</span>
          </header>
          <p className="leading-6 text-[0.95rem]">Escolha um apelido e uma senha de 4 a 8 números. Se o apelido ainda não existe, o cartão é feito agora.</p>

          <label className="block mt-6">
            <span className="text-sm text-ink-soft">Apelido</span>
            <input className="field" value={nick} onChange={(e) => setNick(e.target.value)} autoComplete="username" maxLength={20} required autoFocus />
          </label>
          <label className="block mt-4">
            <span className="text-sm text-ink-soft">Senha (só números)</span>
            <input
              className="field tracking-[0.4em]"
              type="password"
              inputMode="numeric"
              pattern="\d{4,8}"
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 8))}
              autoComplete="current-password"
              required
            />
          </label>

          {err && (
            <p role="alert" className="mt-4 text-stamp font-bold leading-6">
              {err}
            </p>
          )}

          <button type="submit" disabled={busy} className="btn btn-main w-full mt-7 disabled:opacity-60">
            {busy ? 'Conferindo o cartão…' : 'Entrar na biblioteca'}
          </button>
        </form>
      </div>
    </div>
  );
}
