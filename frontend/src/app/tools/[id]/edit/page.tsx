"use client";

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { WorkspaceShell } from '@/components/aihub/WorkspaceShell';
import { ToolForm } from '@/components/aihub/ToolForm';
import { getTool } from '@/lib/aihub-api';
import type { AiTool } from '@/lib/aihub-api';

export default function EditToolPage() {
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  const [tool, setTool] = useState<AiTool | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!Number.isSafeInteger(id) || id < 1) { setError('Невалиден инструмент.'); return; }
    getTool(id).then((result) => setTool(result.data)).catch((e: unknown) => setError(e instanceof Error ? e.message : 'Неуспешно зареждане.'));
  }, [id]);

  return <WorkspaceShell><div className="ah-pagehead"><div><span className="ah-eyebrow">EDIT TOOL</span><h1>Редактиране на инструмент</h1><p>Промени информацията и запази.</p></div></div>{error && <p role="alert" className="ah-alert ah-alert-error">{error}</p>}{tool ? <ToolForm key={tool.id} initial={tool} /> : !error && <p>Зареждане...</p>}</WorkspaceShell>;
}
