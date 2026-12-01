"use client";

import Link from 'next/link';
import { Suspense, useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useSearchParams } from 'next/navigation';
import { WorkspaceShell } from '@/components/aihub/WorkspaceShell';
import { api, deleteTool, getOptions, getUser } from '@/lib/aihub-api';
import type { AiTool, CatalogOptions, CurrentUser, Page } from '@/lib/aihub-api';

function ToolListContent() {
  const searchParams = useSearchParams();
  const manage = searchParams.get('manage') === '1';
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [role, setRole] = useState('');
  const [tag, setTag] = useState('');
  const [status, setStatus] = useState('');
  const [pageNumber, setPageNumber] = useState(1);
  const [page, setPage] = useState<Page<AiTool> | null>(null);
  const [options, setOptions] = useState<CatalogOptions | null>(null);
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (nextPage = pageNumber, query = search, categoryValue = category, roleValue = role) => {
    setLoading(true);
    setError('');
    const params = new URLSearchParams({ page: String(nextPage), per_page: '9' });
    if (query.trim()) params.set('search', query.trim());
    if (categoryValue) params.set('category_id', categoryValue);
    if (roleValue) params.set('role_id', roleValue);
    if (tag) params.set('tag_id', tag);
    if (status) params.set('status', status);
    try { setPage(await api<Page<AiTool>>(`/api/ai-tools?${params}`)); }
    catch (e) { setError(e instanceof Error ? e.message : 'Грешка при зареждане.'); }
    finally { setLoading(false); }
  }, [pageNumber, search, category, role, status, tag]);

  useEffect(() => {
    Promise.all([getOptions(), getUser()]).then(([opts, current]) => { setOptions(opts); setUser(current); }).catch((e: unknown) => setError(e instanceof Error ? e.message : 'Грешка.'));
    void load(1, '', '', '');
    // Initial load only. Filters are submitted intentionally.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function filter(event: FormEvent<HTMLFormElement>) { event.preventDefault(); setPageNumber(1); void load(1); }
  async function remove(tool: AiTool) {
    if (!window.confirm(`Сигурен ли си, че искаш да изтриеш „${tool.name}“?`)) return;
    try { await deleteTool(tool.id); setNotice('Инструментът е изтрит успешно.'); await load(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Неуспешно изтриване.'); }
  }

  return <WorkspaceShell>
    <div className="ah-pagehead"><div><span className="ah-eyebrow">AI LIBRARY</span><h1>{manage ? 'Управление на инструменти' : 'Каталог с AI инструменти'}</h1><p>Открий правилния инструмент за твоята роля и задача.</p></div><Link className="ah-primary" href="/tools/new">+ Добави инструмент</Link></div>
    <form className="ah-filters ah-panel" onSubmit={filter} aria-label="Филтриране на инструменти">
      <label><span className="ah-sr-only">Търсене</span><input placeholder="Търси инструмент..." value={search} onChange={(e) => setSearch(e.target.value)} /></label>
      <label><span className="ah-sr-only">Категория</span><select value={category} onChange={(e) => setCategory(e.target.value)}><option value="">Всички категории</option>{options?.categories.map((c) => <option value={c.id} key={c.id}>{c.name}</option>)}</select></label>
      <label><span className="ah-sr-only">Подходяща роля</span><select value={role} onChange={(e) => setRole(e.target.value)}><option value="">Всички роли</option>{options?.audience_roles.map((r) => <option value={r.id} key={r.id}>{r.label}</option>)}</select></label>
      <label><span className="ah-sr-only">Таг</span><select value={tag} onChange={(e) => setTag(e.target.value)}><option value="">Всички тагове</option>{options?.tags?.map(t => <option value={t.id} key={t.id}>{t.name}</option>)}</select></label>
      <label><span className="ah-sr-only">Статус</span><select value={status} onChange={(e) => setStatus(e.target.value)}><option value="">Всички статуси</option><option value="approved">Одобрени</option><option value="pending">Чакащи</option><option value="rejected">Отказани</option></select></label>
      <button type="submit" className="ah-primary">Филтрирай</button>
    </form>
    {notice && <p className="ah-alert ah-alert-success" role="status">{notice}</p>}
    {error && <p className="ah-alert ah-alert-error" role="alert">{error}</p>}
    <div className="ah-sectionheading"><h2>Инструменти</h2><span className="ah-muted">{page?.meta.total ?? '—'} резултата</span></div>
    {loading ? <p role="status">Зареждане...</p> : <div className="ah-card-grid">
      {page?.data.map((tool) => {
        const canEdit = (user?.role === 'owner' && user?.two_factor_enabled) || (user?.id === tool.created_by && ['pending','rejected'].includes(tool.status));
        return <article className="ah-panel ah-toolcard" key={tool.id}>
          <div className="ah-toolcard-top"><div className="ah-tool-icon">✦</div><span className="ah-chip-solid">{tool.difficulty === 'beginner' ? 'Начинаещ' : tool.difficulty === 'intermediate' ? 'Средно' : 'Напреднал'}</span></div>
          <h3>{tool.name}</h3><span className={`ah-review ah-review-${tool.status}`}>{tool.status === 'approved' ? 'Одобрен' : tool.status === 'pending' ? 'Чака одобрение' : 'Отказан'}</span><p>{tool.summary}</p>
          <div className="ah-chips">{tool.categories.map((c) => <span key={c.id}>{c.name}</span>)}{tool.tags?.map(t => <span key={`tag-${t.id}`}>#{t.name}</span>)}</div>
          {tool.status === 'rejected' && user?.id === tool.created_by && <p className="ah-alert ah-alert-error">Причина за отказ: {tool.rejection_reason || 'Не е посочена причина.'} <Link href={`/tools/${tool.id}/edit`}>Коригирай и изпрати отново</Link></p>}
          <p className="ah-muted ah-roleline">За: {tool.audience_roles.map((r) => r.label).join(', ')}</p>
          <div className="ah-card-actions"><Link href={`/tools/${tool.id}`}>{tool.status === 'approved' ? 'Оценки и коментари' : 'Детайли'}</Link><a href={tool.website_url} target="_blank" rel="noopener noreferrer">Сайт ↗</a>{canEdit && <><Link href={`/tools/${tool.id}/edit`}>Редактирай</Link><button type="button" onClick={() => void remove(tool)} className="ah-danger-link">Изтрий</button></>}</div>
        </article>;
      })}
    </div>}
    {!loading && page?.data.length === 0 && <div className="ah-panel ah-empty">Няма намерени инструменти. Промени филтрите или добави нов.</div>}
    {page && page.meta.last_page > 1 && <nav className="ah-pagination" aria-label="Страници">
      <button disabled={page.meta.current_page <= 1} onClick={() => { setPageNumber(page.meta.current_page - 1); void load(page.meta.current_page - 1); }}>← Назад</button>
      <span>{page.meta.current_page} / {page.meta.last_page}</span>
      <button disabled={page.meta.current_page >= page.meta.last_page} onClick={() => { setPageNumber(page.meta.current_page + 1); void load(page.meta.current_page + 1); }}>Напред →</button>
    </nav>}
  </WorkspaceShell>;
}

export default function ToolsPage() {
  return <Suspense fallback={<div role="status">Зареждане...</div>}><ToolListContent /></Suspense>;
}
