import React from 'react';
import {
  Clock,
  CheckCircle2,
  AlertCircle,
  FileSearch,
  UploadCloud,
  Sparkles,
  HelpCircle,
  FolderOpen,
  BookOpen,
  Trash2,
} from 'lucide-react';
import type { Document, Subject, DocumentFileType } from '@/types';
import { DocumentCard } from './DocumentCard';
import { EmptyState } from '../common/EmptyState';

interface DocumentListProps {
  documents: Document[];
  subjects: Subject[];
  viewMode: 'grid' | 'list';
  selectedDocumentId?: string | null;
  onOpenUpload: () => void;
  onOpenCreateSubject: () => void;
  onSelectDocument?: (doc: Document) => void;
  onOpenWorkspace?: (doc: Document) => void;
  onStartQuiz?: (doc: Document) => void;
  onOpenSummary?: (doc: Document) => void;
  onDeleteDocument?: (doc: Document) => void;
  hasSubjects: boolean;
}

const fileBadgeClasses: Record<DocumentFileType, string> = {
  pdf: 'badge-pdf',
  docx: 'badge-doc',
  pptx: 'badge-ppt',
  txt: 'badge-code',
  md: 'badge-code',
  image: 'badge-img',
};

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

export const DocumentList: React.FC<DocumentListProps> = ({
  documents,
  subjects,
  viewMode,
  selectedDocumentId,
  onOpenUpload,
  onOpenCreateSubject,
  onSelectDocument,
  onOpenWorkspace,
  onStartQuiz,
  onOpenSummary,
  onDeleteDocument,
  hasSubjects,
}) => {
  const getSubjectName = (subjectId: string) => {
    const sub = subjects.find((s) => s.id === subjectId);
    return sub ? sub.title : undefined;
  };

  // 1. Empty State if no subjects exist yet
  if (!hasSubjects) {
    return (
      <EmptyState
        icon={FolderOpen}
        title="Chưa có môn học nào được tạo"
        description="Hãy tạo môn học đầu tiên (ví dụ: 'Cấu trúc dữ liệu', 'Toán rời rạc') để bắt đầu tải lên tài liệu bài giảng và ôn tập."
        actionLabel="Tạo môn học mới"
        onAction={onOpenCreateSubject}
      />
    );
  }

  // 2. Empty State if subjects exist but no documents match
  if (documents.length === 0) {
    return (
      <EmptyState
        icon={FileSearch}
        title="Không tìm thấy tài liệu phù hợp"
        description="Chưa có tài liệu nào trong danh mục này hoặc không khớp với từ khóa tìm kiếm. Bạn có thể tải lên tệp bài giảng PDF, DOCX, PPTX mới."
        actionLabel="Tải lên tài liệu ngay"
        onAction={onOpenUpload}
        actionIcon={UploadCloud}
      />
    );
  }

  // 3. Grid Mode
  if (viewMode === 'grid') {
    return (
      <div className="dms-file-grid">
        {documents.map((doc) => (
          <DocumentCard
            key={doc.id}
            document={doc}
            subjectName={getSubjectName(doc.subjectId)}
            isSelected={selectedDocumentId === doc.id}
            onOpenDetails={onSelectDocument}
            onOpenWorkspace={onOpenWorkspace}
            onStartQuiz={onStartQuiz}
            onOpenSummary={onOpenSummary}
            onDeleteDocument={onDeleteDocument}
          />
        ))}
      </div>
    );
  }

  // 4. Table / List Mode
  return (
    <div className="dms-table-container">
      <table className="dms-file-table">
        <thead>
          <tr>
            <th className="w-12 text-center">Định dạng</th>
            <th>Tên tài liệu</th>
            <th>Môn học</th>
            <th>Dung lượng</th>
            <th>Trạng thái AI</th>
            <th className="text-right">Hành động</th>
          </tr>
        </thead>
        <tbody>
          {documents.map((doc) => {
            const subjectName = getSubjectName(doc.subjectId) || 'Chung';
            const badgeClass = fileBadgeClasses[doc.fileType] || 'badge-pdf';
            const isSelected = selectedDocumentId === doc.id;

            return (
              <tr
                key={doc.id}
                onClick={() => onSelectDocument?.(doc)}
                className={`group cursor-pointer ${isSelected ? 'bg-primary-subtle/50' : ''}`}
              >
                {/* Format Badge */}
                <td className="text-center">
                  <span className={`file-badge ${badgeClass}`}>
                    {doc.fileType.toUpperCase()}
                  </span>
                </td>

                {/* Title */}
                <td>
                  <div className="font-semibold text-text-primary text-sm line-clamp-1">
                    {doc.title || doc.originalName}
                  </div>
                  <div className="text-[11px] text-text-muted">
                    {doc.metadata?.pageCount ? `${doc.metadata.pageCount} trang • ` : ''}
                    Cập nhật {new Date(doc.createdAt).toLocaleDateString('vi-VN')}
                  </div>
                </td>

                {/* Subject Name */}
                <td>
                  <span className="text-xs font-medium text-text-secondary">
                    {subjectName}
                  </span>
                </td>

                {/* File Size */}
                <td className="font-mono text-xs text-text-muted">
                  {formatBytes(doc.fileSize)}
                </td>

                {/* AI Status */}
                <td>
                  {doc.aiStatus === 'ready' && (
                    <span className="inline-flex items-center gap-1 text-xs text-emerald-600 font-medium">
                      <CheckCircle2 size={13} /> Sẵn sàng
                    </span>
                  )}
                  {doc.aiStatus !== 'ready' && doc.aiStatus !== 'error' && (
                    <span className="inline-flex items-center gap-1 text-xs text-cta font-medium">
                      <Clock size={13} className="animate-spin" /> {doc.processingProgress}%
                    </span>
                  )}
                  {doc.aiStatus === 'error' && (
                    <span className="inline-flex items-center gap-1 text-xs text-status-danger font-medium">
                      <AlertCircle size={13} /> Lỗi
                    </span>
                  )}
                </td>

                {/* Actions */}
                <td className="text-right" onClick={(e) => e.stopPropagation()}>
                  <div className="flex items-center justify-end gap-1">
                    {onOpenWorkspace && (
                      <button
                        type="button"
                        onClick={() => onOpenWorkspace(doc)}
                        className="btn-icon p-1.5 text-text-secondary hover:text-primary hover:bg-primary-subtle"
                        title="Mở không gian học tập"
                      >
                        <BookOpen size={14} />
                      </button>
                    )}
                    {doc.aiStatus === 'ready' && (
                      <>
                        <button
                          type="button"
                          onClick={() => onOpenSummary?.(doc)}
                          className="btn-icon p-1.5 text-primary hover:bg-primary-subtle"
                          title="Xem tóm tắt AI"
                        >
                          <Sparkles size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => onStartQuiz?.(doc)}
                          className="btn-icon p-1.5 text-cta hover:bg-cta-subtle"
                          title="Làm trắc nghiệm"
                        >
                          <HelpCircle size={14} />
                        </button>
                      </>
                    )}
                    {onDeleteDocument && (
                      <button
                        type="button"
                        onClick={() => onDeleteDocument(doc)}
                        className="btn-icon p-1.5 text-text-muted hover:text-status-danger hover:bg-status-danger-bg"
                        title="Xóa tài liệu"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};
