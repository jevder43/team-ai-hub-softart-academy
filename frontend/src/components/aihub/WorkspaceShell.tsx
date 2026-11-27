"use client";

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { getUser, logout } from '@/lib/aihub-api';
import type { CurrentUser } from '@/lib/aihub-api';
import './aihub.css';

export function WorkspaceShell({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const path = usePathname();
  const router = useRouter();
  async function signOut() {
    try { await logout(); router.replace('/login'); router.refresh(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Неуспешен изход.'); }
  }

  useEffect(() => {
    let alive = true;
    getUser()
      .then((u) => { if (alive) setUser(u); })
      .catch((e: unknown) => {
        if (alive) setError(e instanceof Error ? e.message : 'Грешка при зареждане на профила.');
      })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, []);

  if (loading) return <div className="ah-center" role="status">Зареждане на профила...</div>;
  if (!user) return (
    <main className="ah-center" role="alert">
      <h1>Нужен е вход</h1>
      <p>{error || 'Не успяхме да заредим потребителя.'}</p>
      <Link className="ah-primary" href="/login">Към вход</Link>
    </main>
  );

  const links = [
    { href: '/dashboard', label: 'Табло', symbol: '▦' },
    { href: '/tools', label: 'AI инструменти', symbol: '✦' },
    { href: '/tools/new', label: 'Добави инструмент', symbol: '+' },
    { href: '/profile', label: 'Моят профил', symbol: '◯' },
    ...(user.role === 'owner' ? [{ href: '/admin', label: 'Админ панел', symbol: '⚙' }] : []),
  ];

  return (
    <div className="ah-app">
      <aside className="ah-sidebar" aria-label="Главна навигация">
        <Link href="/dashboard" className="ah-brand"><span className="ah-brand-icon">✦</span><span>Team<span className="ah-brand-accent">AI</span> Hub</span></Link>
        <p className="ah-side-label">РАБОТНО ПРОСТРАНСТВО</p>
        <nav className="ah-nav">
          {links.map(({ href, label, symbol }) => {
            const active = href.split('?')[0] === path;
            return <Link key={href} aria-current={active ? 'page' : undefined} className={active ? 'ah-nav-item ah-active' : 'ah-nav-item'} href={href}><span aria-hidden="true">{symbol}</span>{label}</Link>;
          })}
        </nav>
        <div className="ah-sidebar-user">
          <div className="ah-avatar" aria-hidden="true">{user.name.charAt(0).toUpperCase()}</div>
          <div><strong>{user.name}</strong><small>{user.role}{user.two_factor_enabled ? ' · 2FA ✓' : ''}</small></div><button className="ah-logout" onClick={() => void signOut()} title="Изход">Изход</button>
        </div>
      </aside>
      <div className="ah-main">
        <header className="ah-topbar"><span>Вътрешна библиотека за AI инструменти</span><span className="ah-status"><span /> Свързан</span><button className="ah-mobile-logout" onClick={() => void signOut()}>Изход</button></header>
        <main className="ah-content">{children}</main>
      </div>
    </div>
  );
}
