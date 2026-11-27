import { WorkspaceShell } from '@/components/aihub/WorkspaceShell';
import { ToolForm } from '@/components/aihub/ToolForm';

export default function NewToolPage() {
  return <WorkspaceShell><div className="ah-pagehead"><div><span className="ah-eyebrow">SHARE KNOWLEDGE</span><h1>Добави AI инструмент</h1><p>Помогни на колегите да открият полезни решения.</p></div></div><ToolForm /></WorkspaceShell>;
}
