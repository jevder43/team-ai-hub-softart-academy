"use client";

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { WorkspaceShell } from '@/components/aihub/WorkspaceShell';
import {
  api, createAdminUser, decideTool, getActivity, getAdminUsers, getOptions, getUser,
} from '@/lib/aihub-api';
import type {
  AdminUser, AiTool, AuditEntry, AuditFilters, CatalogOptions, CurrentUser, NewUserPayload, Page, UserRole,
} from '@/lib/aihub-api';

const statusLabels = { pending: 'Чака одобрение', approved: 'Одобрен', rejected: 'Отказан' };
const auditLabels: Record<string, string> = {
  'auth.login': 'Успешен вход', 'auth.login_2fa': 'Вход с 2FA', 'auth.logout': 'Изход',
  'auth.login_failed': 'Неуспешен вход', 'auth.2fa_failed': 'Неуспешен 2FA код',
  'access.admin_denied': 'Отказан администраторски достъп', 'access.2fa_required': 'Изискана 2FA',
  'security.2fa_enabled': 'Активирана 2FA', 'security.2fa_disabled': 'Изключена 2FA',
  'tool.created': 'Нов инструмент', 'tool.updated': 'Редактиран инструмент',
  'tool.resubmitted': 'Повторно изпратен инструмент', 'tool.deleted': 'Изтрит инструмент',
  'tool.approved': 'Одобрен инструмент', 'tool.rejected': 'Отказано предложение',
  'category.created': 'Нова категория', 'review.saved': 'Запазена оценка',
  'review.deleted': 'Изтрита оценка', 'user.created': 'Създаден потребител',
  'screenshot.uploaded': 'Добавени снимки', 'screenshot.deleted': 'Изтрита снимка',
};
const roles: { value: UserRole; label: string }[] = [
  { value: 'owner', label: 'Owner' }, { value: 'backend', label: 'Backend Developer' },
  { value: 'frontend', label: 'Frontend Developer' }, { value: 'pm', label: 'Product Manager' },
  { value: 'qa', label: 'QA Engineer' }, { value: 'designer', label: 'Designer' },
];
const emptyUser: NewUserPayload = { name: '', email: '', role: 'frontend', password: '', password_confirmation: '' };

export default function AdminPage() {
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [options, setOptions] = useState<CatalogOptions | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [newUser, setNewUser] = useState<NewUserPayload>(emptyUser);
  const [tools, setTools] = useState<Page<AiTool> | null>(null);
  const [activity, setActivity] = useState<Page<AuditEntry> | null>(null);
  const [status, setStatus] = useState('pending');
  const [category, setCategory] = useState('');
  const [role, setRole] = useState('');
  const [tag, setTag] = useState('');
  const [toolPage, setToolPage] = useState(1);
  const [auditFilters, setAuditFilters] = useState<AuditFilters>({ action: '', user_id: '', from: '', to: '', page: 1 });
  const [error, setError] = useState('');
  const [userError, setUserError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState<number | null>(null);
  const [creating, setCreating] = useState(false);
  const [rejectTarget, setRejectTarget] = useState<AiTool | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const loadTools = useCallback(async () => {
    const params = new URLSearchParams({ per_page: '20', page: String(toolPage) });
    if (status) params.set('status', status);
    if (category) params.set('category_id', category);
    if (role) params.set('role_id', role);
    if (tag) params.set('tag_id', tag);
    try { setTools(await api<Page<AiTool>>(`/api/admin/tools?${params}`)); setError(''); }
    catch (e: unknown) { setError(e instanceof Error ? e.message : 'Грешка при зареждане на предложенията.'); }
  }, [status, category, role, tag, toolPage]);

  const loadActivity = useCallback(async () => {
    try { setActivity(await getActivity(auditFilters)); }
    catch (e: unknown) { setError(e instanceof Error ? e.message : 'Грешка при зареждане на одит лога.'); }
  }, [auditFilters]);

  useEffect(() => {
    Promise.all([getUser(), getOptions()]).then(([current, opts]) => {
      setUser(current); setOptions(opts);
    }).catch((e: unknown) => setError(e instanceof Error ? e.message : 'Грешка при проверка на достъпа.'));
  }, []);
  useEffect(() => {
    if (user?.role === 'owner' && user.two_factor_enabled) {
      void loadTools();
      void loadActivity();
    }
  }, [user, loadTools, loadActivity]);
  useEffect(() => {
    if (user?.role === 'owner' && user.two_factor_enabled) {
      getAdminUsers().then(data => setUsers(data.data)).catch((e: unknown) => setUserError(e instanceof Error ? e.message : 'Грешка при зареждане на потребителите.'));
    }
  }, [user]);

  async function decision(tool: AiTool, next: 'approved' | 'rejected', reason = '') {
    if (next === 'approved' && !window.confirm(`Одобряваш ли „${tool.name}“?`)) return;
    if (next === 'rejected' && reason.trim().length < 3) return;
    setBusy(tool.id); setError('');
    try {
      await decideTool(tool.id, next, reason.trim());
      setNotice(`Предложението е ${next === 'approved' ? 'одобрено' : 'отказано'}.`);
      setRejectTarget(null); setRejectReason('');
      await Promise.all([loadTools(), loadActivity()]);
    } catch (e: unknown) { setError(e instanceof Error ? e.message : 'Грешка при обработка.'); }
    finally { setBusy(null); }
  }

  async function createUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setUserError(''); setNotice('');
    if (newUser.password !== newUser.password_confirmation) { setUserError('Паролите не съвпадат.'); return; }
    setCreating(true);
    try {
      const created = await createAdminUser(newUser);
      setUsers(previous => [...previous, created.data].sort((a,b) => a.name.localeCompare(b.name)));
      setNotice('Потребителят е създаден. Предай временната парола лично по защитен канал.');
      setNewUser(emptyUser);
      await loadActivity();
    } catch (e: unknown) { setUserError(e instanceof Error ? e.message : 'Неуспешно създаване на потребител.'); }
    finally { setCreating(false); }
  }

  return <WorkspaceShell>
    <div className="ah-pagehead"><div><span className="ah-eyebrow">OWNER ACCESS</span><h1>Административен панел</h1><p>Модериране на инструменти, управление на служители и одит.</p></div></div>
    {user && user.role !== 'owner' && <p className="ah-alert ah-alert-error">Нямаш администраторски права.</p>}
    {user?.role === 'owner' && !user.two_factor_enabled && <div className="ah-panel ah-empty"><h2>Необходима е 2FA</h2><p>Активирай Google Authenticator за административните действия.</p><Link className="ah-primary" href="/profile">Настрой 2FA</Link></div>}
    {user?.role === 'owner' && user.two_factor_enabled && <>
      <section className="ah-panel ah-admin-filters" aria-label="Филтри на предложенията">
        <label>Статус<select value={status} onChange={event => { setStatus(event.target.value); setToolPage(1); }}><option value="">Всички</option><option value="pending">Чакащи</option><option value="approved">Одобрени</option><option value="rejected">Отказани</option></select></label>
        <label>Категория<select value={category} onChange={event => { setCategory(event.target.value); setToolPage(1); }}><option value="">Всички</option>{options?.categories.map(c => <option value={c.id} key={c.id}>{c.name}</option>)}</select></label>
        <label>Роля<select value={role} onChange={event => { setRole(event.target.value); setToolPage(1); }}><option value="">Всички</option>{options?.audience_roles.map(r => <option value={r.id} key={r.id}>{r.label}</option>)}</select></label>
        <label>Таг<select value={tag} onChange={event => { setTag(event.target.value); setToolPage(1); }}><option value="">Всички</option>{options?.tags?.map(t => <option value={t.id} key={t.id}>{t.name}</option>)}</select></label>
      </section>
      {notice && <p className="ah-alert ah-alert-success" role="status">{notice}</p>}
      {error && <p className="ah-alert ah-alert-error" role="alert">{error}</p>}
      <div className="ah-sectionheading"><h2>Предложения</h2><span className="ah-muted">{tools?.meta.total ?? '—'} намерени</span></div>
      <div className="ah-admin-list">
        {tools?.data.map(tool => <article className="ah-panel ah-admin-item" key={tool.id}>
          <div><h3>{tool.name} <span className={`ah-review ah-review-${tool.status}`}>{statusLabels[tool.status]}</span></h3>
            <p>{tool.summary}</p><small>Автор: {tool.creator?.name ?? '—'} · {tool.categories.map(c => c.name).join(', ')}</small>
            {tool.rejection_reason && <p>Причина за отказ: {tool.rejection_reason}</p>}
            {tool.tags?.length > 0 && <p className="ah-muted">Тагове: {tool.tags.map(t => `#${t.name}`).join(', ')}</p>}
          </div>
          <div className="ah-admin-actions"><a href={tool.website_url} rel="noopener noreferrer" target="_blank">Сайт ↗</a><Link href={`/tools/${tool.id}/edit`}>Редакция</Link>
            {tool.status === 'pending' && <><button disabled={busy !== null} onClick={() => void decision(tool,'approved')} className="ah-primary">Одобри</button>
              <button disabled={busy !== null} onClick={() => {setRejectTarget(tool); setRejectReason('');}} className="ah-danger-button">Откажи</button></>}
          </div>
        </article>)}
        {tools && tools.data.length === 0 && <p className="ah-panel ah-empty">Няма предложения по избраните филтри.</p>}
      </div>
      {tools && tools.meta.last_page > 1 && <div className="ah-pagination"><button type="button" disabled={toolPage <= 1} onClick={() => setToolPage(p => p - 1)}>Назад</button><span>{toolPage} / {tools.meta.last_page}</span><button type="button" disabled={toolPage >= tools.meta.last_page} onClick={() => setToolPage(p => p + 1)}>Напред</button></div>}

      <div className="ah-sectionheading"><h2>Потребители и роли</h2><span className="ah-muted">{users.length} служители</span></div>
      <section className="ah-panel ah-admin-users">
        <div className="ah-user-list">{users.map(member => <div key={member.id}><strong>{member.name}</strong><span>{member.email}</span><small>{roles.find(r => r.value === member.role)?.label ?? member.role}</small></div>)}</div>
        <form className="ah-admin-new-user" onSubmit={event => void createUser(event)}>
          <h3>Създай потребител</h3><p className="ah-muted">Паролата е временна. Не се записва в одит лога и не се изпраща по имейл.</p>
          <label>Име<input required maxLength={255} value={newUser.name} onChange={event => setNewUser(p => ({...p,name:event.target.value}))}/></label>
          <label>Имейл<input required type="email" autoComplete="off" value={newUser.email} onChange={event => setNewUser(p => ({...p,email:event.target.value}))}/></label>
          <label>Роля<select value={newUser.role} onChange={event => setNewUser(p => ({...p,role:event.target.value as UserRole}))}>{roles.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}</select></label>
          <label>Временна парола (поне 12 символа, главни/малки букви, цифра и символ)<input required type="password" autoComplete="new-password" minLength={12} value={newUser.password} onChange={event => setNewUser(p => ({...p,password:event.target.value}))}/></label>
          <label>Потвърди паролата<input required type="password" autoComplete="new-password" minLength={12} value={newUser.password_confirmation} onChange={event => setNewUser(p => ({...p,password_confirmation:event.target.value}))}/></label>
          {userError && <p className="ah-alert ah-alert-error" role="alert">{userError}</p>}
          <button type="submit" disabled={creating} className="ah-primary">{creating ? 'Създаване...' : 'Добави служител'}</button>
        </form>
      </section>

      <div className="ah-sectionheading"><h2>Одит лог</h2><span className="ah-muted">Филтрирани събития</span></div>
      <section className="ah-panel ah-audit-filters" aria-label="Филтри за одит лог">
        <label>Действие<select value={auditFilters.action ?? ''} onChange={event => setAuditFilters(p => ({...p,action:event.target.value,page:1}))}>
          <option value="">Всички събития</option>{Object.entries(auditLabels).map(([code,label]) => <option value={code} key={code}>{label}</option>)}
        </select></label>
        <label>Потребител<select value={auditFilters.user_id ?? ''} onChange={event => setAuditFilters(p => ({...p,user_id:event.target.value,page:1}))}>
          <option value="">Всички потребители</option>{users.map(member => <option value={member.id} key={member.id}>{member.name}</option>)}
        </select></label>
        <label>От дата<input type="date" value={auditFilters.from ?? ''} onChange={event => setAuditFilters(p => ({...p,from:event.target.value,page:1}))}/></label>
        <label>До дата<input type="date" value={auditFilters.to ?? ''} onChange={event => setAuditFilters(p => ({...p,to:event.target.value,page:1}))}/></label>
        <label>ID на инструмент<input type="number" min="1" placeholder="Всички" value={auditFilters.ai_tool_id ?? ''} onChange={event => setAuditFilters(p => ({...p,ai_tool_id:event.target.value,page:1}))}/></label>
      </section>
      <div className="ah-panel ah-audit">{activity?.data.map(item => <div key={item.id}><strong>{item.user?.name ?? 'Система/неуспешен вход'}</strong><span title={item.action}>{auditLabels[item.action] ?? item.action}</span><small>{item.created_at ? new Date(item.created_at).toLocaleString('bg-BG') : '—'}</small></div>)}
        {activity?.data.length === 0 && <p>Няма събития по избраните филтри.</p>}
      </div>
      {activity && activity.meta.last_page > 1 && <div className="ah-pagination"><button type="button" disabled={activity.meta.current_page <= 1} onClick={() => setAuditFilters(p => ({...p,page:(p.page ?? 1)-1}))}>Назад</button><span>{activity.meta.current_page} / {activity.meta.last_page}</span><button type="button" disabled={activity.meta.current_page >= activity.meta.last_page} onClick={() => setAuditFilters(p => ({...p,page:(p.page ?? 1)+1}))}>Напред</button></div>}

      {rejectTarget && <div className="ah-modal-backdrop" role="presentation">
        <section className="ah-modal ah-panel" role="dialog" aria-modal="true" aria-labelledby="ah-reject-title">
          <h2 id="ah-reject-title">Откажи „{rejectTarget.name}“</h2><p>Причината ще бъде видима за автора. Той ще може да коригира предложението и да го изпрати отново.</p>
          <form onSubmit={event => { event.preventDefault(); void decision(rejectTarget, 'rejected', rejectReason); }}>
            <label htmlFor="ah-rejection-reason">Причина за отказ</label>
            <textarea id="ah-rejection-reason" required minLength={3} maxLength={1000} rows={4} value={rejectReason} onChange={event => setRejectReason(event.target.value)} autoFocus />
            <div className="ah-review-buttons"><button type="button" className="ah-secondary-button" onClick={() => setRejectTarget(null)} disabled={busy !== null}>Отмени</button>
              <button type="submit" className="ah-danger-button" disabled={busy !== null || rejectReason.trim().length < 3}>{busy ? 'Записване...' : 'Потвърди отказа'}</button></div>
          </form>
        </section>
      </div>}
    </>}
  </WorkspaceShell>;
}
