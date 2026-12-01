"use client";

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { WorkspaceShell } from '@/components/aihub/WorkspaceShell';
import { deleteMyReview, getReviews, getTool, getUser, saveReview } from '@/lib/aihub-api';
import type { AiTool, ReviewsResponse, CurrentUser } from '@/lib/aihub-api';

export default function ToolDetailsPage() {
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  const [tool, setTool] = useState<AiTool | null>(null);
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [reviews, setReviews] = useState<ReviewsResponse | null>(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const refresh = useCallback(async () => {
    if (!Number.isSafeInteger(id) || id < 1) throw new Error('Невалиден инструмент.');
    const [toolResponse, current] = await Promise.all([getTool(id), getUser()]);
    setUser(current);
    setTool(toolResponse.data);
    // Pending or rejected submissions remain viewable to their authors, but cannot receive reviews.
    if (toolResponse.data.status !== 'approved') {
      setReviews(null);
      return;
    }
    const reviewResponse = await getReviews(id);
    setReviews(reviewResponse);
    setRating(reviewResponse.mine?.rating ?? 5);
    setComment(reviewResponse.mine?.comment ?? '');
  }, [id]);

  useEffect(() => {
    let active = true;
    async function initialLoad() {
      try { await refresh(); } catch (e) {
        if (active) setError(e instanceof Error ? e.message : 'Грешка при зареждане.');
      } finally { if (active) setLoading(false); }
    }
    void initialLoad();
    return () => { active = false; };
  }, [refresh]);

  async function submitReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setError(''); setNotice('');
    try {
      await saveReview(id, rating, comment);
      await refresh();
      setNotice('Оценката и коментарът са записани.');
    } catch (e) { setError(e instanceof Error ? e.message : 'Неуспешен запис.'); }
    finally { setBusy(false); }
  }

  async function removeReview() {
    if (!window.confirm('Изтриване на твоя отзив?')) return;
    setBusy(true); setError(''); setNotice('');
    try {
      await deleteMyReview(id);
      await refresh();
      setNotice('Отзивът е изтрит.');
    } catch (e) { setError(e instanceof Error ? e.message : 'Неуспешно изтриване.'); }
    finally { setBusy(false); }
  }

  return <WorkspaceShell>
    <div className="ah-pagehead"><div><span className="ah-eyebrow">AI LIBRARY / TOOL</span>
      <h1>{tool?.name ?? 'AI инструмент'}</h1><p>Описание, полезни връзки и мнения на колегите.</p></div>
      <Link href="/tools" className="ah-primary">← Към каталога</Link></div>
    {loading && <p role="status">Зареждане...</p>}
    {error && <p className="ah-alert ah-alert-error" role="alert">{error}</p>}
    {notice && <p className="ah-alert ah-alert-success" role="status">{notice}</p>}
    {tool && <>
      <section className="ah-panel ah-detail-panel" aria-label="Информация за инструмента">
        <p>{tool.summary}</p>
        {tool.description && <p className="ah-muted ah-review-text">{tool.description}</p>}
        {tool.status === 'rejected' && user?.id === tool.created_by && <div className="ah-alert ah-alert-error" role="alert">
          <strong>Отказано предложение</strong>
          <p>Причина: {tool.rejection_reason || 'Няма посочена причина.'}</p>
          <Link href={`/tools/${tool.id}/edit`}>Редактирай и изпрати отново за одобрение</Link>
        </div>}
        {tool.usage_instructions && <section className="ah-detail-section"><h2>Как се използва</h2><p className="ah-review-text">{tool.usage_instructions}</p></section>}
        {tool.practical_examples && <section className="ah-detail-section"><h2>Практически примери</h2><p className="ah-review-text">{tool.practical_examples}</p></section>}
        {tool.screenshots?.length > 0 && <section className="ah-detail-section"><h2>Снимки от инструмента</h2>
          <div className="ah-screenshot-grid">{tool.screenshots.map(item => <figure key={item.id}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={item.url} alt={`Примерен екран: ${item.name}`} loading="lazy" />
            <figcaption>{item.name}</figcaption>
          </figure>)}</div>
        </section>}
        {user && ((user.role === 'owner' && user.two_factor_enabled) || (user.id === tool.created_by && ['pending','rejected'].includes(tool.status))) &&
          <p><Link href={`/tools/${tool.id}/edit`}>Редактирай инструмента</Link></p>}
        <div className="ah-chips">{tool.categories.map(c => <span key={c.id}>{c.name}</span>)}{tool.tags?.map(t => <span key={`tag-${t.id}`}>#{t.name}</span>)}</div>
        <p className="ah-muted">Подходящ за: {tool.audience_roles.map(r => r.label).join(', ')}</p>
        <p>Ниво на трудност: <strong>{tool.difficulty === 'beginner' ? 'Начинаещ' : tool.difficulty === 'intermediate' ? 'Средно' : 'Напреднал'}</strong></p>
        <div className="ah-card-actions">
          <a href={tool.website_url} target="_blank" rel="noopener noreferrer">Официален уебсайт ↗</a>
          {tool.documentation_url && <a href={tool.documentation_url} target="_blank" rel="noopener noreferrer">Документация ↗</a>}
        </div>
      </section>
      {tool.status === 'approved' && reviews && <section className="ah-reviews-layout" aria-label="Коментари и оценки">
        <div className="ah-panel ah-review-form">
          <h2>Оцени инструмента</h2>
          <p className="ah-muted">Можеш да оставиш една оценка, която да редактираш по всяко време.</p>
          <div className="ah-rating-summary" aria-label="Средна оценка">
            <strong>{reviews.summary.average === null ? '—' : `${reviews.summary.average.toFixed(1)} / 5`}</strong>
            <span>★ · {reviews.summary.count} {reviews.summary.count === 1 ? 'оценка' : 'оценки'}</span>
          </div>
          <form onSubmit={event => void submitReview(event)}>
            <label htmlFor="review-rating">Твоята оценка</label>
            <select id="review-rating" value={rating} onChange={event => setRating(Number(event.target.value))}>
              {[5, 4, 3, 2, 1].map(n => <option value={n} key={n}>{'★'.repeat(n)} ({n} от 5)</option>)}
            </select>
            <label htmlFor="review-comment">Коментар (по желание)</label>
            <textarea id="review-comment" maxLength={2000} rows={5} value={comment}
              onChange={event => setComment(event.target.value)} placeholder="С какво ти помогна този AI инструмент?" />
            <div className="ah-review-buttons">
              <button type="submit" className="ah-primary" disabled={busy}>{busy ? 'Записване...' : reviews.mine ? 'Обнови оценката' : 'Публикувай оценка'}</button>
              {reviews.mine && <button type="button" className="ah-secondary-button" disabled={busy} onClick={() => void removeReview()}>Изтрий моя отзив</button>}
            </div>
          </form>
        </div>
        <div className="ah-panel ah-review-list">
          <h2>Мнения на екипа</h2>
          {reviews.data.length === 0 && <p className="ah-muted">Все още няма оценки. Бъди първият!</p>}
          {reviews.data.map(review => <article className="ah-review-entry" key={review.id}>
            <div className="ah-review-entry-heading"><strong>{review.author}</strong><span aria-label={`${review.rating} от 5 звезди`}>{'★'.repeat(review.rating)}{'☆'.repeat(5 - review.rating)}</span></div>
            {review.comment && <p className="ah-review-text">{review.comment}</p>}
            {review.created_at && <small className="ah-muted">{new Date(review.created_at).toLocaleDateString('bg-BG')}</small>}
          </article>)}
          {reviews.meta.last_page > 1 && <p className="ah-muted">Показани са последните 10 оценки от общо {reviews.meta.total}.</p>}
        </div>
      </section>}
    </>}
  </WorkspaceShell>;
}
