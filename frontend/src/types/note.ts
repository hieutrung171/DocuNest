export interface Note {
  id: string;
  userId: string;
  documentId?: string | null;
  documentTitle?: string | null;
  subjectId?: string | null;
  subjectTitle?: string | null;
  subjectColor?: string | null;
  title: string;
  content: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateNoteDTO {
  title?: string | null;
  content: string;
  documentId?: string | null;
  upsertByDocument?: boolean;
  subjectId?: string | null;
}

export interface UpdateNoteDTO {
  title?: string | null;
  content?: string | null;
}
