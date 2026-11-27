"use client";

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { WorkspaceShell } from '@/components/aihub/WorkspaceShell';
import { api, decideTool, getActivity, getOptions, getUser } from '@/lib/aihub-api';
import type { AiTool, AuditEntry, CatalogOptions, CurrentUser, Page } from '@/lib/aihub-api';

const statusLabels: Record<string, string> = {
  pending: 'Чака одобрение', approved: 'Одобрен', rejected: 'Отказан',
};
const auditLabels: Record<string, string> = {
  'auth.login': 'Вход в системата', 'auth.login_2fa': 'Вход с 2FA',
  'auth.logout': 'Изход от системата',
  'security.2fa_enabled': 'Активирана 2FA', 'security.2fa_disabled': 'Изключена 2FA',
  'tool.created': 'Добавен инструмент', 'tool.updated': 'Редактиран инструмент',
  'tool.deleted': 'Изтрит инструмент', 'tool.approved': 'Одобрен инструмент',
  'tool.rejected': 'Отказано предложение', 'category.created': 'Нова категория',
  'review.saved': 'Запазена оценка', 'review.deleted': 'Изтрита оценка',
};

export default function AdminPage() {
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [options, setOptions] = useState<CatalogOptions | null>(null);
  const [tools, setTools] = useState<Page<AiTool> | null>(null);
  const [activity, setActivity] = useState<AuditEntry[]>([]);
  const [status, setStatus] = useState('pending');
  const [category, setCategory] = useState('');
  const [role, setRole] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState<number | null>(null);
  const [rejectTarget, setRejectTarget] = useState<AiTool | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const load = useCallback(async () => {
    const params = new URLSearchParams({ per_page: '50' });
    if (status) params.set('status', status);
    if (category) params.set('category_id', category);
    if (role) params.set('role_id', role);
    try {
      const [list, logs] = await Promise.all([
        api<Page<AiTool>>(`/api/admin/tools?${params}`),
        getActivity(),
      ]);
      setTools(list);
      setActivity(logs.data);
      setError('');
    } catch (e) {setError(e instanceof Error ? e.message : 'Грешка при зареждане на администрацията.');}
  }, [status, category, role]);

  useEffect(() => {
    Promise.all([getUser(), getOptions()]).then(([u, o]) => {setUser(u);setOptions(o);}).catch((e) => setError(e instanceof Error ? e.message : 'Грешка.'));
  }, []);
  useEffect(() => { if (user?.role === 'owner' && user.two_factor_enabled) void load(); }, [user, load]);

  async function decision(tool: AiTool, newStatus: 'approved' | 'rejected', reason = '') {
    if (newStatus === 'approved' && !window.confirm(`Одобряваш ли „${tool.name}“?`)) return;
    if (newStatus === 'rejected' && !reason.trim()) return;
    setBusy(tool.id); setError('');
    try {
      await decideTool(tool.id, newStatus, reason.trim());
      setNotice(`Предложението е ${newStatus === 'approved' ? 'одобрено' : 'отказано'}.`);
      setRejectTarget(null); setRejectReason('');
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : 'Грешка при обработка.'); }
    finally { setBusy(null); }
  }

  return <WorkspaceShell>
    <div className="ah-pagehead"><div><span className="ah-eyebrow">OWNER ACCESS</span><h1>Административен панел</h1><p>Модериране на предложения, филтри и одит на действията.</p></div></div>
    {user && user.role !== 'owner' && <p className="ah-alert ah-alert-error">Нямаш администраторски права.</p>}
    {user?.role === 'owner' && !user.two_factor_enabled && <div className="ah-panel ah-empty"><h2>Необходима е 2FA</h2><p>Защитата на администраторските действия изисква Google Authenticator.</p><Link className="ah-primary" href="/profile">Настрой 2FA</Link></div>}
    {user?.role === 'owner' && user.two_factor_enabled && <>
      <section className="ah-filters ah-panel">
        <label>Статус<select value={status} onChange={e => setStatus(e.target.value)}><option value="">Всички</option><option value="pending">Чакащи</option><option value="approved">Одобрени</option><option value="rejected">Отказани</option></select></label>
        <label>Категория<select value={category} onChange={e => setCategory(e.target.value)}><option value="">Всички</option>{options?.categories.map(c => <option value={c.id} key={c.id}>{c.name}</option>)}</select></label>
        <label>Роля<select value={role} onChange={e => setRole(e.target.value)}><option value="">Всички</option>{options?.audience_roles.map(r => <option value={r.id} key={r.id}>{r.label}</option>)}</select></label>
      </section>
      {notice && <p className="ah-alert ah-alert-success" role="status">{notice}</p>}
      {error && <p className="ah-alert ah-alert-error" role="alert">{error}</p>}
      <div className="ah-sectionheading"><h2>Предложения</h2><span className="ah-muted">{tools?.meta.total ?? '—'} намерени</span></div>
      <div className="ah-admin-list">
        {tools?.data.map(tool => <article className="ah-panel ah-admin-item" key={tool.id}>
          <div><h3>{tool.name} <span className={`ah-review ah-review-${tool.status}`}>{statusLabels[tool.status] ?? tool.status}</span></h3><p>{tool.summary}</p><small>Добавен от: {tool.creator?.name ?? '—'} · {tool.categories.map(c => c.name).join(', ')}</small>{tool.rejection_reason && <p>Причина: {tool.rejection_reason}</p>}</div>
          <div className="ah-admin-actions"><a href={tool.website_url} rel="noopener noreferrer" target="_blank">Сайт ↗</a><Link href={`/tools/${tool.id}/edit`}>Редакция</Link>{tool.status === 'pending' && <><button disabled={busy !== null} onClick={() => void decision(tool,'approved')} className="ah-primary">Одобри</button><button disabled={busy !== null} onClick={() => {setRejectTarget(tool); setRejectReason(''); setError('');}} className="ah-danger-button">Откажи</button></>}</div>
        </article>)}
        {tools && tools.data.length === 0 && <p className="ah-panel ah-empty">Няма предложения по избраните филтри.</p>}
      </div>
      {tools && tools.meta.last_page > 1 && <p className="ah-muted">Показани са първите 50 записа. Използвай филтрите за по-точни резултати.</p>}
      <div className="ah-sectionheading"><h2>Одит лог</h2><span className="ah-muted">Последни действия</span></div>
      <div className="ah-panel ah-audit">{activity.map(item => <div key={item.id}><strong>{item.user?.name ?? 'Система'}</strong><span title={item.action}>{auditLabels[item.action] ?? item.action}</span><small>{item.created_at ? new Date(item.created_at).toLocaleString('bg-BG') : '—'}</small></div>)}{activity.length === 0 && <p>Все още няма регистрирани действия.</p>}</div>
      {rejectTarget && <div className="ah-modal-backdrop" role="presentation">
        <section className="ah-modal ah-panel" role="dialog" aria-modal="true" aria-labelledby="ah-reject-title">
          <h2 id="ah-reject-title">Откажи „{rejectTarget.name}“</h2>
          <p>Посочи причина. Тя ще бъде видима за автора на предложението.</p>
          <form onSubmit={event => {event.preventDefault(); void decision(rejectTarget, 'rejected', rejectReason);}}>
            <label htmlFor="ah-rejection-reason">Причина за отказ</label>
            <textarea id="ah-rejection-reason" required minLength={3} maxLength={1000} rows={4}
              value={rejectReason} onChange={event => setRejectReason(event.target.value)} autoFocus />
            <div className="ah-review-buttons">
              <button type="button" className="ah-secondary-button" onClick={() => setRejectTarget(null)} disabled={busy !== null}>Отмени</button>
              <button type="submit" className="ah-danger-button" disabled={busy !== null || rejectReason.trim().length < 3}>{busy ? 'Записване...' : 'Потвърди отказа'}</button>
            </div>
          </form>
        </section>
      </div>}
    </>}
  </WorkspaceShell>;
}
