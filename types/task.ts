export interface Task {
  id: string;
  taskNumber?: number;
  title: string;
  description: string | null;
  status: string;
  priority: string;
  assignToSpace?: boolean;
  dueDate: string | null;
  rejectionReason?: string | null;
  issueTypeId?: string | null;
  boardColumnId?: string | null;
  boardPosition?: number | null;
  projectId: string;
  createdById: string;
  createdAt: string;
  createdBy?: { id: string; name: string | null; email: string };
  assignments?: { user: { id: string; name: string | null; email: string } }[];
  project?: { id: string; name: string; spaceId: string; space?: { id: string; name: string; organizationId: string; organization?: { slug: string } } };
  attachments?: { id: string; fileName: string; fileUrl: string; fileSize: number; mimeType: string }[];
  issueType?: { id: string; name: string; icon: string; color: string } | null;
  parentId?: string | null;
  parent?: { id: string; title: string; taskNumber: number; projectId: string; status: string } | null;
  _count?: { children: number };
  /** Only on the single-task endpoint. */
  children?: { id: string; title: string; taskNumber: number; status: string; priority: string; projectId: string }[];
}

export interface CreateTaskDTO {
  title: string;
  description?: string;
  status?: string;
  priority?: string;
  assignToSpace?: boolean;
  dueDate?: string | null;
  projectId: string;
}

export interface UpdateTaskDTO {
  title?: string;
  description?: string | null;
  status?: string;
  priority?: string;
  assignToSpace?: boolean;
  dueDate?: string | null;
  rejectionReason?: string | null;
}
