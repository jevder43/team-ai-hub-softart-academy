"use client";

import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { ApiError, addCategory, getOptions, saveTool } from '@/lib/aihub-api';
import type { AiTool, CatalogOptions, ToolPayload } from '@/lib/aihub-api';

const EMPTY: ToolPayload = {
  name: '', summary: '', description: null, website_url: '', documentation_url: null,
  difficulty: 'beginner', category_ids: [], audience_role_ids: [],
};

export function ToolForm({ initial }: { initial?: AiTool }) {
  const router = useRouter();
  const [data, setData] = useState<ToolPayload>(() => initial ? {
    name: initial.name,
    summary: initial.summary,
    description: initial.description,
    website_url: initial.website_url,
    documentation_url: initial.documentation_url,
    difficulty: initial.difficulty,
    category_ids: initial.categories.map((c) => c.id),
    audience_role_ids: initial.audience_roles.map((r) => r.id),
  } : EMPTY);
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
    setData((previous) => ({
      ...previous,
      [key]: previous[key].includes(id)
        ? previous[key].filter((x) => x !== id)
        : [...previous[key], id],
    }));
  }

  async function createCategory() {
    if (!newCategory.trim() || !options) return;
    setAddingCategory(true);
    setError('');
    try {
      const category = await addCategory(newCategory.trim());
      setOptions((previous) => previous ? {
        ...previous,
        categories: [...previous.categories, category].sort((a, b) => a.name.localeCompare(b.name)),
      } : previous);
      setData((previous) => ({ ...previous, category_ids: [...previous.category_ids, category.id] }));
      setNewCategory('');
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Неуспешно добавяне на категория.');
    } finally { setAddingCategory(false); }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError('');
    setFieldErrors({});
    try {
      await saveTool(data, initial?.id);
      router.push('/tools');
      router.refresh();
    } catch (e: unknown) {
      const issue = e instanceof ApiError ? e : new ApiError(0, 'Възникна неочаквана грешка.');
      setError(issue.message);
      setFieldErrors(issue.errors ?? {});
    } finally { setSaving(false); }
  }

  const text = (name: 'name' | 'summary' | 'website_url' | 'description' | 'documentation_url', label: string, required = false) => (
    <label className="ah-field" key={name}>
      <span>{label}{required ? ' *' : ''}</span>
      {name === 'description'
        ? <textarea rows={4} value={data.description ?? ''} onChange={(e) => setData((p) => ({ ...p, description: e.target.value }))} />
        : <input type={name.endsWith('_url') ? 'url' : 'text'} required={required} maxLength={name === 'name' ? 120 : name === 'summary' ? 500 : 2048} value={data[name] ?? ''} onChange={(e) => setData((p) => ({ ...p, [name]: e.target.value }))} />}
      {fieldErrors[name] && <small className="ah-field-error">{fieldErrors[name].join(' ')}</small>}
    </label>
  );

  return (
    <form onSubmit={submit} className="ah-form ah-panel">
      {error && <p className="ah-alert ah-alert-error" role="alert">{error}</p>}
      {text('name', 'Име на инструмента', true)}
      {text('summary', 'Кратко описание', true)}
      {text('website_url', 'Официален уебсайт (https://...)', true)}
      {text('documentation_url', 'Документация')}
      {text('description', 'Подробно описание')}
      <label className="ah-field"><span>Ниво на трудност</span>
        <select value={data.difficulty} onChange={(e) => setData((p) => ({ ...p, difficulty: e.target.value as ToolPayload['difficulty'] }))}>
          <option value="beginner">Начинаещ</option><option value="intermediate">Средно</option><option value="advanced">Напреднал</option>
        </select>
      </label>
      <fieldset className="ah-checkset"><legend>Категории *</legend>
        {options ? options.categories.map((category) => <label key={category.id}><input type="checkbox" checked={data.category_ids.includes(category.id)} onChange={() => toggle('category_ids', category.id)} />{category.name}</label>) : <span>Зареждане...</span>}
        <div className="ah-category-create">
          <label htmlFor="ah-new-category">Нова категория</label>
          <input id="ah-new-category" type="text" maxLength={80} placeholder="Например Automation" value={newCategory} onChange={(e) => setNewCategory(e.target.value)} />
          <button type="button" className="ah-secondary" disabled={addingCategory || !newCategory.trim()} onClick={() => void createCategory()}>{addingCategory ? 'Добавяне...' : '+ Създай категория'}</button>
        </div>
        {fieldErrors.category_ids && <small className="ah-field-error">{fieldErrors.category_ids.join(' ')}</small>}
      </fieldset>
      <fieldset className="ah-checkset"><legend>Подходящ за роли *</legend>
        {options ? options.audience_roles.map((role) => <label key={role.id}><input type="checkbox" checked={data.audience_role_ids.includes(role.id)} onChange={() => toggle('audience_role_ids', role.id)} />{role.label}</label>) : <span>Зареждане...</span>}
        {fieldErrors.audience_role_ids && <small className="ah-field-error">{fieldErrors.audience_role_ids.join(' ')}</small>}
      </fieldset>
      <button disabled={saving || !options || data.category_ids.length === 0 || data.audience_role_ids.length === 0} className="ah-primary ah-submit" type="submit">
        {saving ? 'Запазване...' : initial ? 'Запази промените' : 'Добави инструмент'}
      </button>
    </form>
  );
}
