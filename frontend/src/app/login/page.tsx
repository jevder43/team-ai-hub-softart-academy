"use client";

import { useState } from 'react';
import type { FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { login, verifyLogin } from '@/lib/aihub-api';
import './login.css';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('ivan@admin.local');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [challenge, setChallenge] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(''); setBusy(true);
    try {
      if (challenge) {
        await verifyLogin(code);
      } else {
        const result = await login(email, password);
        if (result.requires_two_factor) {
          setChallenge(true); return;
        }
      }
      router.replace('/dashboard');
      router.refresh();
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause.message : 'Неуспешен вход.');
    } finally { setBusy(false); }
  }

  return <div className="login-wrap"><div className="login-intro">
    <div className="login-logo"><span>✦</span> Team<span>AI</span> Hub</div>
    <p className="login-kicker">SOFTART AI ACADEMY · ПРАКТИЧЕСКИ ПРОЕКТ</p>
    <h1>Най-добрите AI инструменти на целия екип. На едно място.</h1>
    <p className="login-desc">Откривай, споделяй и препоръчвай AI решения с защитен достъп и модериран каталог.</p>
    <div className="login-chips"><span>6 роли</span><span>Одобрение на предложения</span><span>Двуфакторна защита</span></div>
  </div><main className="login-card"><span className="login-avatar">✦</span><p className="login-kicker">ВЪТРЕШНО РАБОТНО ПРОСТРАНСТВО</p>
    <h2>{challenge ? 'Потвърди самоличността си' : 'Добре дошъл отново'}</h2>
    <p>{challenge ? 'Въведи 6-цифрен код от Google Authenticator или резервен код.' : 'Влез със служебния си акаунт.'}</p>
    {error && <p className="login-error" role="alert">{error}</p>}
    <form onSubmit={submit}>
      {challenge ? <label>2FA код<input autoComplete="one-time-code" required value={code} onChange={(e) => setCode(e.target.value)} placeholder="123456 или резервен код" /></label> : <>
        <label>Имейл<input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label>Парола<input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></label>
      </>}
      <button type="submit" disabled={busy}>{busy ? 'Проверка...' : challenge ? 'Потвърди кода →' : 'Влез в платформата →'}</button>
      {challenge && <button type="button" className="login-back" onClick={() => {setChallenge(false); setCode(''); setPassword('');}}>Друг акаунт</button>}
    </form>
    <small>Демо акаунтите са предназначени само за локалната учебна среда.</small>
  </main></div>;
}
