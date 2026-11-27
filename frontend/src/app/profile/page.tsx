"use client";

import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { WorkspaceShell } from '@/components/aihub/WorkspaceShell';
import { beginTwoFactor, confirmTwoFactor, disableTwoFactor, getUser } from '@/lib/aihub-api';
import type { CurrentUser } from '@/lib/aihub-api';

export default function ProfilePage() {
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [setup, setSetup] = useState<{ secret: string; otpauth_uri: string } | null>(null);
  const [codes, setCodes] = useState<string[]>([]);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { getUser().then(setUser).catch((e: unknown) => setError(e instanceof Error ? e.message : 'Грешка.')); }, []);

  async function setupMfa() {
    setBusy(true);setError('');setCodes([]);
    try { setSetup(await beginTwoFactor()); }
    catch (e) { setError(e instanceof Error ? e.message : 'Грешка.'); }
    finally { setBusy(false); }
  }
  async function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();setBusy(true);setError('');
    try { const result = await confirmTwoFactor(code); setCodes(result.recovery_codes); setSetup(null);setCode('');setUser(await getUser());setNotice(result.message); }
    catch (e) {setError(e instanceof Error ? e.message : 'Невалиден код.');}
    finally {setBusy(false);}
  }
  async function disable(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();setBusy(true);setError('');
    try {await disableTwoFactor(password, code);setUser(await getUser());setPassword('');setCode('');setNotice('2FA е изключена.');}
    catch (e) {setError(e instanceof Error ? e.message : 'Грешка.');}
    finally {setBusy(false);}
  }

  return <WorkspaceShell>
    <div className="ah-pagehead"><div><span className="ah-eyebrow">MY ACCOUNT</span><h1>Моят профил</h1><p>Лични данни и сигурност на акаунта.</p></div></div>
    {error && <p role="alert" className="ah-alert ah-alert-error">{error}</p>}
    {notice && <p role="status" className="ah-alert ah-alert-success">{notice}</p>}
    <section className="ah-panel ah-profile"><div className="ah-avatar ah-avatar-lg">{user?.name[0] ?? '·'}</div><div><h2>{user?.name ?? 'Зареждане...'}</h2><p>{user?.email ?? '—'}</p><span className="ah-chip-solid">{user?.role ?? '—'}</span></div></section>
    <section className="ah-panel ah-security">
      <div className="ah-sectionheading"><h2>Двуфакторна защита (Google Authenticator)</h2></div>
      <p className="ah-muted">Статус: <strong>{user?.two_factor_enabled ? 'Активна' : 'Неактивна'}</strong></p>
      {user?.role === 'owner' && !user.two_factor_enabled && <p className="ah-alert">За достъп до админ панела първо активирай двуфакторната защита.</p>}
      {!user?.two_factor_enabled && !setup && !codes.length && <button className="ah-primary" disabled={busy} onClick={() => void setupMfa()}>Активирай 2FA</button>}
      {setup && <div className="ah-mfa-flow"><p>1. Отвори Google Authenticator → „+“ → „Въведи ключ за настройка“.</p>
        <p>2. Име: <strong>Team AI Hub</strong>. Ключ (не го споделяй):</p>
        <code className="ah-secret">{setup.secret}</code><p>Тип ключ: „Въз основа на време“.</p>
        <form className="ah-mfa-form" onSubmit={(event) => void confirm(event)}><label>3. Въведи 6-цифрения код <input type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" value={code} onChange={e => setCode(e.target.value)} required /></label><button className="ah-primary" disabled={busy}>Потвърди и активирай</button></form></div>}
      {codes.length > 0 && <div className="ah-mfa-flow" role="status"><h3>Запази резервните кодове на сигурно място</h3><p>Това е единственият път, когато ги показваме. Всеки може да бъде използван само веднъж.</p><div className="ah-recovery">{codes.map(c => <code key={c}>{c}</code>)}</div><button className="ah-secondary" onClick={() => setCodes([])}>Запазих кодовете</button></div>}
      {user?.two_factor_enabled && <form className="ah-mfa-form" onSubmit={(event) => void disable(event)}><h3>Изключване на 2FA</h3><label>Текуща парола<input type="password" autoComplete="current-password" value={password} required onChange={e => setPassword(e.target.value)}/></label><label>Код от приложението или резервен код<input value={code} required onChange={e => setCode(e.target.value)} /></label><button className="ah-danger-button" disabled={busy}>Изключи 2FA</button></form>}
    </section>
  </WorkspaceShell>;
}
