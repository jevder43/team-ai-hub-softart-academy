"use client";

/* eslint-disable @next/next/no-img-element */
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { ApiError, addCategory, deleteScreenshot, getOptions, saveTool, uploadScreenshots } from '@/lib/aihub-api';
import type { AiTool, CatalogOptions, ToolPayload, ToolScreenshot } from '@/lib/aihub-api';

const EMPTY: ToolPayload = {
  name: '', summary: '', description: null, usage_instructions: null, practical_examples: null,
  website_url: '', documentation_url: null, difficulty: 'beginner', category_ids: [],
  audience_role_ids: [], tags: [],
};

export function ToolForm({ initial }: { initial?: AiTool }) {
  const router = useRouter();
  const [data, setData] = useState<ToolPayload>(() => initial ? {
    name: initial.name,
    summary: initial.summary,
    description: initial.description,
    usage_instructions: initial.usage_instructions,
    practical_examples: initial.practical_examples,
    website_url: initial.website_url,
    documentation_url: initial.documentation_url,
    difficulty: initial.difficulty,
    category_ids: initial.categories.map(c => c.id),
    audience_role_ids: initial.audience_roles.map(r => r.id),
    tags: initial.tags?.map(t => t.name) ?? [],
  } : EMPTY);
  const [tagsText, setTagsText] = useState(initial?.tags?.map(t => t.name).join(', ') ?? '');
  const [screenshots, setScreenshots] = useState<ToolScreenshot[]>(initial?.screenshots ?? []);
  const [files, setFiles] = useState<File[]>([]);
  const [savedId, setSavedId] = useState<number | null>(initial?.id ?? null);
  const [options, setOptions] = useState<CatalogOptions | null>(null);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [saving, setSaving] = useState(false);
  const [newCategory, setNewCategory] = useState('');
  const [addingCategory, setAddingCategory] = useState(false);

  useEffect(() => {
    getOptions().then(setOptions).catch((e: unknown) => setError(e instanceof Error ? e.message : 'Грешка при зареждане.'));
  }, []);

  function toggle(key: 'category_ids' | 'audience_role_ids', id: number) {
    setData(previous => ({
      ...previous,
      [key]: previous[key].includes(id)
        ? previous[key].filter(x => x !== id)
        : [...previous[key], id],
    }));
  }

  async function createCategory() {
    if (!newCategory.trim() || !options) return;
    setAddingCategory(true); setError('');
    try {
      const category = await addCategory(newCategory.trim());
      setOptions(previous => previous ? {
        ...previous,
        categories: [...previous.categories, category].sort((a,b) => a.name.localeCompare(b.name)),
      } : previous);
      setData(previous => ({ ...previous, category_ids: [...previous.category_ids, category.id] }));
      setNewCategory('');
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Неуспешно добавяне на категория.');
    } finally { setAddingCategory(false); }
  }

  async function removeScreenshot(item: ToolScreenshot) {
    if (!savedId || !window.confirm(`Изтриване на снимката „${item.name}“?`)) return;
    try {
      await deleteScreenshot(savedId, item.id);
      setScreenshots(previous => previous.filter(s => s.id !== item.id));
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Неуспешно изтриване на снимката.');
    }
  }

  function selectFiles(list: FileList | null) {
    const selected = Array.from(list ?? []);
    if (screenshots.length + selected.length > 4) {
      setError('Максимум 4 снимки на инструмент.');
      return;
    }
    if (selected.some(file => !['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 2 * 1024 * 1024)) {
      setError('Допустими са PNG, JPG и WEBP файлове до 2 MB всеки.');
      return;
    }
    setError(''); setFiles(selected);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true); setError(''); setFieldErrors({});
    const normalized = [...new Set(tagsText.split(',').map(tag => tag.trim()).filter(Boolean))];
    if (normalized.length > 12) { setError('Можеш да зададеш най-много 12 тага.'); setSaving(false); return; }
    try {
      const result = await saveTool({ ...data, tags: normalized }, savedId ?? undefined);
      const toolId = result.data.id;
      setSavedId(toolId);
      if (files.length > 0) {
        try {
          await uploadScreenshots(toolId, files);
          setFiles([]);
        } catch (uploadError: unknown) {
          setError(`Инструментът е запазен, но снимките не са качени. ${uploadError instanceof Error ? uploadError.message : ''} Опитай отново от тази форма.`);
          return;
        }
      }
      router.push(`/tools/${toolId}`);
      router.refresh();
    } catch (e: unknown) {
      const issue = e instanceof ApiError ? e : new ApiError(0, 'Възникна неочаквана грешка.');
      setError(issue.message);
      setFieldErrors(issue.errors ?? {});
    } finally { setSaving(false); }
  }

  const text = (name: 'name' | 'summary' | 'website_url' | 'description' | 'documentation_url' | 'usage_instructions' | 'practical_examples', label: string, required = false) => (
    <label className="ah-field" key={name}>
      <span>{label}{required ? ' *' : ''}</span>
      {['description','usage_instructions','practical_examples'].includes(name)
        ? <textarea rows={name === 'description' ? 4 : 5} maxLength={10000} value={data[name] ?? ''} onChange={event => setData(previous => ({ ...previous, [name]: event.target.value }))} />
        : <input type={name.endsWith('_url') ? 'url' : 'text'} required={required}
            maxLength={name === 'name' ? 120 : name === 'summary' ? 500 : 2048}
            value={data[name] ?? ''} onChange={event => setData(previous => ({ ...previous, [name]: event.target.value }))} />}
      {fieldErrors[name] && <small className="ah-field-error">{fieldErrors[name].join(' ')}</small>}
    </label>
  );

  return <form onSubmit={event => void submit(event)} className="ah-form ah-panel">
    {initial?.status === 'rejected' && <div className="ah-alert ah-alert-error" role="alert">
      <strong>Предложението е отказано. Можеш да го редактираш и изпратиш отново.</strong>
      <p>Причина: {initial.rejection_reason || 'Няма посочена причина. Свържи се с администратор.'}</p>
      <p>След запазване статусът ще стане „Чака одобрение“.</p>
    </div>}
    {initial?.status === 'approved' && <div className="ah-alert">Редакцията на одобрен инструмент го връща за ново одобрение.</div>}
    {error && <p className="ah-alert ah-alert-error" role="alert">{error}</p>}
    {text('name', 'Име на инструмента', true)}
    {text('summary', 'Кратко описание', true)}
    {text('website_url', 'Официален уебсайт (https://...)', true)}
    {text('documentation_url', 'Документация')}
    {text('description', 'Подробно описание')}
    {text('usage_instructions', 'Как се използва - основни стъпки')}
    {text('practical_examples', 'Практически примери от реална работа')}
    <label className="ah-field"><span>Ниво на трудност</span>
      <select value={data.difficulty} onChange={event => setData(previous => ({ ...previous, difficulty: event.target.value as ToolPayload['difficulty'] }))}>
        <option value="beginner">Начинаещ</option><option value="intermediate">Средно</option><option value="advanced">Напреднал</option>
      </select>
    </label>
    <fieldset className="ah-checkset"><legend>Категории *</legend>
      {options ? options.categories.map(category => <label key={category.id}><input type="checkbox" checked={data.category_ids.includes(category.id)} onChange={() => toggle('category_ids', category.id)} />{category.name}</label>) : <span>Зареждане...</span>}
      <div className="ah-category-create">
        <label htmlFor="ah-new-category">Нова категория</label>
        <input id="ah-new-category" maxLength={80} placeholder="Например Automation" value={newCategory} onChange={event => setNewCategory(event.target.value)} />
        <button type="button" className="ah-secondary" disabled={addingCategory || !newCategory.trim()} onClick={() => void createCategory()}>{addingCategory ? 'Добавяне...' : '+ Създай категория'}</button>
      </div>
      {fieldErrors.category_ids && <small className="ah-field-error">{fieldErrors.category_ids.join(' ')}</small>}
    </fieldset>
    <fieldset className="ah-checkset"><legend>Подходящ за роли *</legend>
      {options ? options.audience_roles.map(role => <label key={role.id}><input type="checkbox" checked={data.audience_role_ids.includes(role.id)} onChange={() => toggle('audience_role_ids', role.id)} />{role.label}</label>) : <span>Зареждане...</span>}
      {fieldErrors.audience_role_ids && <small className="ah-field-error">{fieldErrors.audience_role_ids.join(' ')}</small>}
    </fieldset>
    <label className="ah-field"><span>Тагове - разделени със запетая (до 12)</span>
      <input value={tagsText} maxLength={650} onChange={event => setTagsText(event.target.value)} placeholder="AI, Productivity, Research" />
      <small className="ah-muted">Пример: Chatbot, Code Review, Research</small>
      {fieldErrors.tags && <small className="ah-field-error">{fieldErrors.tags.join(' ')}</small>}
    </label>
    <div className="ah-field"><span>Снимки от екрана (до 4, PNG/JPG/WEBP, 2 MB всяка)</span>
      {screenshots.length > 0 && <div className="ah-screenshot-grid">{screenshots.map(item => <figure key={item.id}>
        <img src={item.url} alt={`Снимка: ${item.name}`} loading="lazy" />
        <figcaption>{item.name} <button type="button" className="ah-danger-link" onClick={() => void removeScreenshot(item)}>Премахни</button></figcaption>
      </figure>)}</div>}
      {screenshots.length < 4 && <input type="file" accept="image/png,image/jpeg,image/webp" multiple onChange={event => selectFiles(event.target.files)} />}
      {files.length > 0 && <small>{files.length} избрани снимки</small>}
    </div>
    <button disabled={saving || !options || data.category_ids.length === 0 || data.audience_role_ids.length === 0} className="ah-primary ah-submit" type="submit">
      {saving ? 'Запазване...' : initial?.status === 'rejected' ? 'Изпрати отново за одобрение' : savedId ? 'Запази промените' : 'Добави инструмент'}
    </button>
  </form>;
}
