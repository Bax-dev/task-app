'use client';

import { use } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { useGetProjectQuery } from '@/store/api';
import CreateTaskForm from '@/components/tasks/CreateTaskForm';

export default function NewTaskPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: projectId } = use(params);
  const router = useRouter();
  const { data: project } = useGetProjectQuery(projectId);
  const back = () => router.push(`/projects/${projectId}`);

  return (
    <div className="p-4 sm:p-6 md:p-8 max-w-2xl mx-auto">
      <Link href={`/projects/${projectId}`} className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-6 transition-colors">
        <ArrowLeft className="w-4 h-4" />
        Back to Project
      </Link>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">New task</h1>
        {project && <p className="text-sm text-muted-foreground mt-1">in {project.name}</p>}
      </div>
      <CreateTaskForm projectId={projectId} onCreated={back} onCancel={back} />
    </div>
  );
}
