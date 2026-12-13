"use client";

import { Button, EmptyState, ErrorAlert, LoadingSpinner } from "@/components";
import { toApiError } from "@/lib/axios";
import type { ClassResponse, GradeLevelResponse } from "@/types/class";
import { isTestName } from "../../users/_lib/user-rules";
import { useClasses, useGradeLevels } from "../_lib/classes-api";
import { formatAgeRange, formatCapacity, isBelowMinCapacity, isFull } from "../_lib/class-rules";
import { BelowMinCapacityBadge, MissingBadge } from "./ClassBadges";

interface ClassCardsProps {
  onEditClass: (cls: ClassResponse) => void;
  onArchiveClass: (cls: ClassResponse) => void;
  onAssignTeacher: (cls: ClassResponse) => void;
  onRemoveTeacher: (cls: ClassResponse) => void;
  onEditAssistants: (cls: ClassResponse) => void;
}

// Vùng 1: 3 khối theo thứ tự Mầm, Chồi, Lá kèm khoảng tuổi, kể cả khối chưa có lớp; mỗi lớp đang hoạt
// động kèm số trẻ, sĩ số, giáo viên chủ nhiệm và giáo viên phụ. Không có nút xóa lớp hay sửa khối (D39 mục 3)
export function ClassCards(props: ClassCardsProps) {
  const gradeLevelsQuery = useGradeLevels();
  const classesQuery = useClasses();
  const gradeLevels = gradeLevelsQuery.data;
  const classes = classesQuery.data;

  const gradeLevelsError = gradeLevelsQuery.isError ? toApiError(gradeLevelsQuery.error).message : null;
  const classesError = classesQuery.isError ? toApiError(classesQuery.error).message : null;
  const retry = () => {
    if (gradeLevelsQuery.isError) void gradeLevelsQuery.refetch();
    void classesQuery.refetch();
  };

  if (gradeLevelsQuery.isPending || classesQuery.isPending) {
    return <LoadingSpinner label="Đang tải danh sách lớp..." />;
  }

  // Lỗi khi chưa có dữ liệu thì thay cả vùng; lỗi lúc tải lại thì giữ dữ liệu cũ và báo ở trên
  if (!gradeLevels || !classes) {
    return (
      <ErrorAlert
        title="Không tải được danh sách lớp"
        message={gradeLevelsError ?? classesError ?? ""}
        onRetry={retry}
      />
    );
  }

  if (gradeLevels.length === 0) {
    return <EmptyState title="Chưa có khối nào" message="Hệ thống chưa có khối lớp nào để tạo lớp." />;
  }

  return (
    <div className="space-y-5">
      {classesError && (
        <ErrorAlert title="Không tải lại được danh sách lớp" message={classesError} onRetry={retry} />
      )}

      {gradeLevels.map((gradeLevel) => (
        <GradeLevelGroup
          key={gradeLevel.id}
          gradeLevel={gradeLevel}
          classes={classes.filter((cls) => cls.gradeLevel.id === gradeLevel.id)}
          {...props}
        />
      ))}
    </div>
  );
}

function GradeLevelGroup({
  gradeLevel,
  classes,
  ...handlers
}: { gradeLevel: GradeLevelResponse; classes: ClassResponse[] } & ClassCardsProps) {
  const headingId = `grade-level-${gradeLevel.id}`;

  return (
    <section aria-labelledby={headingId} className="space-y-2">
      <h3 id={headingId} className="text-sm font-bold text-on-surface">
        Khối {gradeLevel.name}
        <span className="font-normal text-on-surface-variant"> · {formatAgeRange(gradeLevel)}</span>
      </h3>

      {classes.length === 0 ? (
        <p className="rounded-3xl border border-dashed border-slate-300 bg-surface-container-lowest px-4 py-3 text-sm text-on-surface-variant">
          Khối này chưa có lớp nào. Bấm “Tạo lớp” để thêm lớp.
        </p>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {classes.map((cls) => (
            <ClassCard key={cls.id} cls={cls} {...handlers} />
          ))}
        </ul>
      )}
    </section>
  );
}

function ClassCard({
  cls,
  onEditClass,
  onArchiveClass,
  onAssignTeacher,
  onRemoveTeacher,
  onEditAssistants,
}: { cls: ClassResponse } & ClassCardsProps) {
  // Giáo viên là tài khoản [TEST] thì hiện như chưa có (chỉ ẩn trên giao diện, DB giữ nguyên)
  const teacher = cls.homeroomTeacher && !isTestName(cls.homeroomTeacher.fullName) ? cls.homeroomTeacher : null;
  const assistants = cls.assistantTeachers.filter((assistant) => !isTestName(assistant.fullName));
  // Lưu trữ chỉ bật khi lớp không còn trẻ (SCR-ADM-03 hành vi 10, BR-CLASS-05)
  const hasChildren = cls.childCount > 0;

  return (
    <li className="rounded-3xl border border-slate-200/90 bg-surface-container-lowest p-4 shadow-sm flex flex-col gap-3">
      <div className="space-y-1.5">
        <p className="text-base font-bold text-on-surface break-words">{cls.name}</p>
        <p className="text-xs text-on-surface-variant">
          {cls.childCount} trẻ · {formatCapacity(cls)}
          {isFull(cls) && <span className="font-semibold text-on-surface"> (đã đủ)</span>}
        </p>
        {isBelowMinCapacity(cls) && <BelowMinCapacityBadge />}
      </div>

      <div className="space-y-1">
        <p className="text-xs text-on-surface-variant">Giáo viên chủ nhiệm</p>
        {teacher ? (
          <p className="text-sm font-semibold text-on-surface break-words">{teacher.fullName}</p>
        ) : (
          <MissingBadge label="Chưa có" />
        )}
      </div>

      {/* Theo thứ tự backend trả (SCR-ADM-03 vùng 1) */}
      <div className="space-y-1">
        <p className="text-xs text-on-surface-variant">Giáo viên phụ</p>
        {assistants.length > 0 ? (
          <ul className="space-y-0.5">
            {assistants.map((assistant) => (
              <li key={assistant.userId} className="text-sm font-semibold text-on-surface break-words">
                {assistant.fullName}
              </li>
            ))}
          </ul>
        ) : (
          <MissingBadge label="Chưa có" />
        )}
      </div>

      {/* Chữ sr-only nêu tên lớp, vì mọi thẻ có nút cùng chữ */}
      <div className="mt-auto space-y-2 border-t border-slate-100 pt-3">
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => onEditClass(cls)} className="min-h-11 sm:min-h-0">
            Sửa lớp<span className="sr-only"> {cls.name}</span>
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => onArchiveClass(cls)}
            disabled={hasChildren}
            aria-describedby={hasChildren ? `archive-hint-${cls.id}` : undefined}
            className="min-h-11 sm:min-h-0"
          >
            Lưu trữ<span className="sr-only"> {cls.name}</span>
          </Button>
          {teacher ? (
            <>
              <Button size="sm" variant="outline" onClick={() => onAssignTeacher(cls)} className="min-h-11 sm:min-h-0">
                Đổi GVCN<span className="sr-only"> {cls.name}</span>
              </Button>
              <Button size="sm" variant="ghost" onClick={() => onRemoveTeacher(cls)} className="min-h-11 sm:min-h-0">
                Bỏ GVCN<span className="sr-only"> {cls.name}</span>
              </Button>
            </>
          ) : (
            <Button size="sm" variant="outline" onClick={() => onAssignTeacher(cls)} className="min-h-11 sm:min-h-0">
              Gán GVCN<span className="sr-only"> {cls.name}</span>
            </Button>
          )}
          <Button size="sm" variant="outline" onClick={() => onEditAssistants(cls)} className="min-h-11 sm:min-h-0">
            Sửa giáo viên phụ<span className="sr-only"> {cls.name}</span>
          </Button>
        </div>
        {hasChildren && (
          <p id={`archive-hint-${cls.id}`} className="text-xs text-on-surface-variant">
            Lưu trữ được khi lớp không còn trẻ.
          </p>
        )}
      </div>
    </li>
  );
}
