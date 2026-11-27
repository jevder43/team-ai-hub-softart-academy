"use client";

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { WorkspaceShell } from '@/components/aihub/WorkspaceShell';
import { api, getUser, getDashboard } from '@/lib/aihub-api';
import type { AiTool, CurrentUser, Page, DashboardData } from '@/lib/aihub-api';

export default function DashboardPage() {
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [recent, setRecent] = useState<AiTool[]>([]);
  const [total, setTotal] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [metrics, setMetrics] = useState<DashboardData | null>(null);

  useEffect(() => {
    Promise.all([getUser(), api<Page<AiTool>>('/api/ai-tools?per_page=4&status=approved'), getDashboard()])
      .then(([u, page, data]) => { setUser(u); setRecent(page.data); setTotal(page.meta.total); setMetrics(data); })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Грешка при зареждане.'));
  }, []);

  return <WorkspaceShell>
    <div className="ah-pagehead"><div><span className="ah-eyebrow">TEAM AI HUB</span><h1>Здравей, {user?.name ?? 'колега'} 👋</h1><p>Всички AI инструменти на екипа, подредени на едно място.</p></div><Link href="/tools/new" className="ah-primary">+ Добави инструмент</Link></div>
    {user?.role === 'owner' && !user.two_factor_enabled && <p className="ah-alert">За достъп до админ панела активирай Google Authenticator от Моят профил.</p>}
    {error && <p className="ah-alert ah-alert-error" role="alert">{error}</p>}
    <section className="ah-stats" aria-label="Статистика">
      <div className="ah-panel ah-stat"><span>Одобрени инструменти</span><strong>{metrics?.approved_count ?? total ?? '—'}</strong><small>В общия каталог</small></div>
      <div className="ah-panel ah-stat"><span>Моята роля</span><strong className="ah-stat-role">{user?.role ?? '—'}</strong><small>Текущ достъп</small></div>
      <div className="ah-panel ah-stat"><span>Мои предложения</span><strong className="ah-stat-role">{metrics?.my_submissions ?? '—'}</strong><small>{metrics?.pending_count !== null && metrics?.pending_count !== undefined ? `${metrics.pending_count} чакат одобрение` : 'Вътрешен екипен портал'}</small></div>
    </section>
    <div className="ah-sectionheading"><h2>Последно добавени</h2><Link href="/tools">Виж всички →</Link></div>
    <div className="ah-card-grid">{recent.map((tool) => <article className="ah-panel ah-toolcard" key={tool.id}><div className="ah-tool-icon">✦</div><h3>{tool.name}</h3><p>{tool.summary}</p><div className="ah-chips">{tool.categories.map((c) => <span key={c.id}>{c.name}</span>)}</div><Link href={`/tools/${tool.id}`}>Преглед и оценки →</Link></article>)}</div>
    {!error && total === 0 && <p className="ah-muted">Все още няма добавени инструменти. Бъди първият!</p>}
  </WorkspaceShell>;
}
