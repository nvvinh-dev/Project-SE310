"use client";

import { useEffect, useMemo, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import {
  Button,
  Checkbox,
  EmptyState,
  ErrorAlert,
  Icons,
  Input,
  LoadingSpinner,
  Pagination,
  Select,
  Table,
  TableBody,
  TableCell,
  TableEmpty,
  TableError,
  TableHead,
  TableHeader,
  TableLoading,
  TableRow,
} from "@/components";
import { toApiError } from "@/lib/axios";
import { BATCH_MAX_ITEMS } from "@/lib/batch";
import { normalizeForSearch } from "@/lib/text";
import type { ClassPlacementResponse, ClassResponse } from "@/types/class";
import { isTestName } from "../users/_lib/user-rules";
import { useClassPlacements, useClasses } from "./_lib/classes-api";
import { compareVietnameseName, formatDateOnly } from "./_lib/class-rules";
import { PlacementClassBadge } from "./_components/ClassBadges";
import { ClassCards } from "./_components/ClassCards";
import { ArchiveClassDialog, ClassFormModal } from "./_components/ClassFormModal";
import { AssistantTeachersModal } from "./_components/AssistantTeachersModal";
import { BatchAssignClassModal } from "./_components/BatchAssignClassModal";
import { AssignClassModal, RemoveFromClassDialog } from "./_components/ClassPlacementModal";
import { HomeroomTeacherModal, RemoveHomeroomTeacherDialog } from "./_components/HomeroomTeacherModal";

// Cỡ trang mặc định của frontend-conventions.md §3.4; SCR-ADM-03 không ghi cỡ riêng
const PAGE_SIZE = 20;
const TABLE_COLUMNS = 5;
const UNASSIGNED_FILTER = "unassigned";

interface FilterValues {
  search: string;
  // "" = tất cả, UNASSIGNED_FILTER = chưa xếp lớp, còn lại là id lớp
  classFilter: string;
}

const EMPTY_FILTERS: FilterValues = { search: "", classFilter: "" };

// Mỗi lúc chỉ mở một hộp thoại
type DialogState =
  | { type: "createClass" }
  | { type: "editClass"; cls: ClassResponse }
  | { type: "archiveClass"; cls: ClassResponse }
  | { type: "assignTeacher"; cls: ClassResponse }
  | { type: "removeTeacher"; cls: ClassResponse }
  | { type: "assistantTeachers"; cls: ClassResponse }
  | { type: "assignClass"; placement: ClassPlacementResponse }
  | { type: "removeFromClass"; placement: ClassPlacementResponse }
  | { type: "batchAssign"; childIds: string[] }
  | null;

export default function ClassesPage() {
  const classesQuery = useClasses();
  const placementsQuery = useClassPlacements();
  const [dialog, setDialog] = useState<DialogState>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const { register, control, reset } = useForm<FilterValues>({ defaultValues: EMPTY_FILTERS });
  const [search, classFilter] = useWatch({ control, name: ["search", "classFilter"] });
  const hasFilter = search.trim() !== "" || classFilter !== "";

  // Đổi bộ lọc (kể cả xóa bộ lọc) thì quay về trang 1, đặt lại ngay trong lúc render như SCR-ADM-02
  const filterKey = `${search}|${classFilter}`;
  const [page, setPage] = useState(1);
  const [pageFilterKey, setPageFilterKey] = useState(filterKey);
  if (pageFilterKey !== filterKey) {
    setPageFilterKey(filterKey);
    setPage(1);
  }

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 6000);
    return () => clearTimeout(timer);
  }, [notice]);

  const classFilterOptions = [
    { value: "", label: "Tất cả" },
    { value: UNASSIGNED_FILTER, label: "Chưa xếp lớp" },
    ...(classesQuery.data ?? []).map((cls) => ({ value: cls.id, label: cls.name })),
  ];

  // Ẩn trẻ test của nhóm (họ tên bắt đầu bằng "[TEST]"); sĩ số trên thẻ lớp vẫn đếm theo backend.
  // Sắp theo tên từ A đến Z trước khi lọc và phân trang
  const placements = useMemo(
    () =>
      placementsQuery.data
        ?.filter((placement) => !isTestName(placement.fullName))
        .sort((a, b) => compareVietnameseName(a.fullName, b.fullName)),
    [placementsQuery.data]
  );

  // Trẻ đã chọn để xếp nhiều trẻ vào một lớp (D39 mục 21). Giữ qua đổi trang và đổi bộ lọc. Trẻ không còn
  // trong danh sách sau khi tải lại thì tự rời lựa chọn, vì lựa chọn luôn lấy lại từ danh sách hiện có
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const selectedPlacements = useMemo(() => {
    const selected = new Set(selectedIds);
    return (placements ?? []).filter((placement) => selected.has(placement.childId));
  }, [placements, selectedIds]);
  const selectedIdSet = new Set(selectedPlacements.map((placement) => placement.childId));
  const selectedCount = selectedPlacements.length;
  const isSelectionFull = selectedCount >= BATCH_MAX_ITEMS;

  const toggleSelected = (childId: string) =>
    setSelectedIds((ids) => (ids.includes(childId) ? ids.filter((id) => id !== childId) : [...ids, childId]));
  const clearSelection = () => setSelectedIds([]);

  // Tìm và lọc ở client trên toàn bộ danh sách rồi mới cắt trang; giữ thứ tự backend trả về
  const filteredPlacements = useMemo(() => {
    if (!placements) return [];
    const keyword = normalizeForSearch(search);

    return placements.filter(
      (placement) =>
        (keyword === "" || normalizeForSearch(placement.fullName).includes(keyword)) &&
        (classFilter === "" ||
          (classFilter === UNASSIGNED_FILTER ? placement.classId === null : placement.classId === classFilter))
    );
  }, [placements, search, classFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredPlacements.length / PAGE_SIZE));
  // Danh sách ngắn lại sau khi lọc hay tải lại thì không đứng ở trang đã hết dữ liệu
  const currentPage = Math.min(page, totalPages);
  const pagePlacements = filteredPlacements.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  // Ô chọn cả trang: bỏ chọn khi cả trang đã chọn, ngược lại chọn thêm các trẻ chưa chọn của trang. Khóa
  // khi chọn thêm cả trang sẽ quá giới hạn mỗi lần xếp
  const pageChildIds = pagePlacements.map((placement) => placement.childId);
  const isPageAllSelected = pageChildIds.length > 0 && pageChildIds.every((id) => selectedIdSet.has(id));
  const pageUnselectedCount = pageChildIds.filter((id) => !selectedIdSet.has(id)).length;
  const canSelectPage = isPageAllSelected || selectedCount + pageUnselectedCount <= BATCH_MAX_ITEMS;
  const togglePage = () => {
    const currentIds = selectedPlacements.map((placement) => placement.childId);
    if (isPageAllSelected) {
      const pageIds = new Set(pageChildIds);
      setSelectedIds(currentIds.filter((id) => !pageIds.has(id)));
    } else {
      setSelectedIds([...currentIds, ...pageChildIds.filter((id) => !selectedIdSet.has(id))]);
    }
  };

  const selectionProps: SelectionProps = {
    isSelected: (childId) => selectedIdSet.has(childId),
    // Đủ giới hạn thì khóa ô của trẻ chưa chọn, ô của trẻ đã chọn vẫn bỏ chọn được
    isDisabled: (childId) => isSelectionFull && !selectedIdSet.has(childId),
    onToggle: toggleSelected,
  };

  const closeDialog = () => setDialog(null);

  const finish = (message: string) => {
    setDialog(null);
    setNotice(message);
  };

  const placementActions: PlacementActionHandlers = {
    onAssign: (placement) => setDialog({ type: "assignClass", placement }),
    onRemove: (placement) => setDialog({ type: "removeFromClass", placement }),
  };

  const isInitialLoading = placementsQuery.isPending;
  // Lỗi khi chưa có dữ liệu thì thay cả danh sách; lỗi lúc tải lại thì giữ danh sách cũ và báo ở trên
  const loadError = placementsQuery.isError ? toApiError(placementsQuery.error).message : null;
  const showFullError = loadError !== null && !placements;
  const retryPlacements = () => void placementsQuery.refetch();
  // Trẻ chỉ có trong danh sách khi Kế toán đã lập hồ sơ nhập học (ui-screens.md §2.3, BR-CLASS-02)
  const emptyTitle = hasFilter ? "Không tìm thấy trẻ" : "Chưa có trẻ nào";
  const emptyMessage = hasFilter
    ? "Không có trẻ nào khớp với bộ lọc đang chọn."
    : "Trẻ hiện ở đây sau khi Kế toán lập hồ sơ nhập học.";
  const emptyActionText = hasFilter ? "Xóa bộ lọc" : undefined;
  const clearFilters = () => reset(EMPTY_FILTERS);

  return (
    <div className="py-8 space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold text-on-surface">Lớp và giáo viên</h1>
          <p className="text-sm text-on-surface-variant">
            Tạo, sửa, lưu trữ lớp trong ba khối, đặt sĩ số, gán giáo viên chủ nhiệm và giáo viên phụ, và xếp,
            chuyển, gỡ trẻ khỏi lớp theo nhóm tuổi.
          </p>
        </div>
        <Button
          onClick={() => setDialog({ type: "createClass" })}
          className="self-start sm:self-auto shrink-0 min-h-11 sm:min-h-0"
        >
          Tạo lớp
        </Button>
      </div>

      {notice && (
        <div
          role="status"
          className="rounded-2xl border border-primary/20 bg-primary-fixed/30 p-4 flex items-start justify-between gap-3"
        >
          <div className="flex items-start gap-3">
            <span className="text-primary shrink-0">
              <Icons.Check />
            </span>
            <p className="text-sm font-semibold text-on-surface">{notice}</p>
          </div>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="Đóng thông báo"
            className="shrink-0 p-1 rounded-full text-outline hover:bg-surface-container-low hover:text-on-surface transition-colors cursor-pointer"
          >
            <Icons.Close />
          </button>
        </div>
      )}

      <section aria-labelledby="classes-heading" className="space-y-3">
        <h2 id="classes-heading" className="text-base font-bold text-on-surface">
          Lớp
        </h2>
        <ClassCards
          onEditClass={(cls) => setDialog({ type: "editClass", cls })}
          onArchiveClass={(cls) => setDialog({ type: "archiveClass", cls })}
          onAssignTeacher={(cls) => setDialog({ type: "assignTeacher", cls })}
          onRemoveTeacher={(cls) => setDialog({ type: "removeTeacher", cls })}
          onEditAssistants={(cls) => setDialog({ type: "assistantTeachers", cls })}
        />
      </section>

      <section aria-labelledby="placements-heading" className="space-y-3">
        <h2 id="placements-heading" className="text-base font-bold text-on-surface">
          Xếp lớp
        </h2>

        <form
          role="search"
          onSubmit={(e) => e.preventDefault()}
          className="rounded-3xl border border-slate-200/90 bg-surface-container-lowest p-4 shadow-sm grid gap-3 sm:grid-cols-[minmax(0,1fr)_13rem]"
        >
          <Input
            type="search"
            aria-label="Tìm theo họ tên"
            placeholder="Tìm theo họ tên"
            autoComplete="off"
            {...register("search")}
          />
          <Select aria-label="Lọc theo lớp" options={classFilterOptions} {...register("classFilter")} />
        </form>

        {loadError && placements && (
          <ErrorAlert title="Không tải lại được danh sách trẻ" message={loadError} onRetry={retryPlacements} />
        )}

        <div className="space-y-2">
          {/* Màn hình rộng (từ 1280px): bảng */}
          <div className="hidden xl:block">
            <Table>
              <TableHeader>
                <tr>
                  <TableHead className="w-12">
                    <Checkbox
                      aria-label="Chọn tất cả trẻ ở trang này"
                      checked={isPageAllSelected}
                      disabled={isInitialLoading || pageChildIds.length === 0 || !canSelectPage}
                      title={canSelectPage ? undefined : `Mỗi lần xếp tối đa ${BATCH_MAX_ITEMS} trẻ`}
                      onChange={togglePage}
                    />
                  </TableHead>
                  <TableHead>Họ tên</TableHead>
                  <TableHead>Ngày sinh</TableHead>
                  <TableHead>Lớp hiện tại</TableHead>
                  <TableHead>Thao tác</TableHead>
                </tr>
              </TableHeader>
              <TableBody>
                {isInitialLoading ? (
                  <TableLoading colSpan={TABLE_COLUMNS} />
                ) : showFullError ? (
                  <TableError colSpan={TABLE_COLUMNS} message={loadError} onRetry={retryPlacements} />
                ) : pagePlacements.length === 0 ? (
                  <TableEmpty
                    colSpan={TABLE_COLUMNS}
                    title={emptyTitle}
                    message={emptyMessage}
                    actionText={emptyActionText}
                    onAction={clearFilters}
                  />
                ) : (
                  pagePlacements.map((placement) => (
                    <TableRow key={placement.childId}>
                      <TableCell>
                        <Checkbox
                          aria-label={`Chọn ${placement.fullName}`}
                          checked={selectionProps.isSelected(placement.childId)}
                          disabled={selectionProps.isDisabled(placement.childId)}
                          onChange={() => selectionProps.onToggle(placement.childId)}
                        />
                      </TableCell>
                      <TableCell className="font-semibold break-words">{placement.fullName}</TableCell>
                      <TableCell className="text-on-surface-variant whitespace-nowrap">
                        {formatDateOnly(placement.dateOfBirth)}
                      </TableCell>
                      <TableCell>
                        <PlacementClassBadge name={placement.className} />
                      </TableCell>
                      <TableCell>
                        <PlacementActions placement={placement} handlers={placementActions} />
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          {/* Dưới 1280px (tablet, điện thoại, laptop nhỏ có sidebar): mỗi trẻ một thẻ */}
          <div className="xl:hidden">
            {isInitialLoading ? (
              <LoadingSpinner label="Đang tải danh sách trẻ..." />
            ) : showFullError ? (
              <ErrorAlert message={loadError} onRetry={retryPlacements} />
            ) : pagePlacements.length === 0 ? (
              <EmptyState
                title={emptyTitle}
                message={emptyMessage}
                actionText={emptyActionText}
                onAction={clearFilters}
              />
            ) : (
              <ul className="grid gap-3 md:grid-cols-2">
                {pagePlacements.map((placement) => (
                  <li
                    key={placement.childId}
                    className="rounded-3xl border border-slate-200/90 bg-surface-container-lowest p-4 shadow-sm space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      {/* Cả họ tên và ngày sinh là nhãn của ô chọn, nên vùng chạm đủ lớn trên điện thoại */}
                      <div className="min-w-0">
                        <Checkbox
                          label={<span className="font-semibold break-words">{placement.fullName}</span>}
                          description={`Ngày sinh ${formatDateOnly(placement.dateOfBirth)}`}
                          checked={selectionProps.isSelected(placement.childId)}
                          disabled={selectionProps.isDisabled(placement.childId)}
                          onChange={() => selectionProps.onToggle(placement.childId)}
                        />
                      </div>
                      <PlacementClassBadge name={placement.className} />
                    </div>
                    <PlacementActions
                      placement={placement}
                      handlers={placementActions}
                      buttonClassName="min-h-11 sm:min-h-0"
                      className="border-t border-slate-100 pt-3"
                    />
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Chỉ hiện khi có hơn một trang và đã có dữ liệu (frontend-conventions.md §3.4) */}
          {!isInitialLoading && !showFullError && totalPages > 1 && (
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              totalItems={filteredPlacements.length}
              pageSize={PAGE_SIZE}
              onPageChange={setPage}
            />
          )}

          {/* Thanh lựa chọn đứng sau danh sách để sticky giữ nó ở đáy màn hình trong lúc cuộn danh sách */}
          {selectedCount > 0 && (
            <div
              role="region"
              aria-label="Trẻ đã chọn"
              className="sticky bottom-4 z-10 rounded-2xl border border-primary/20 bg-surface-container-lowest p-4 shadow-md flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="space-y-0.5">
                <p className="text-sm font-semibold text-on-surface" aria-live="polite">
                  Đã chọn {selectedCount} trẻ
                </p>
                {isSelectionFull && (
                  <p className="text-xs text-on-surface-variant">Mỗi lần xếp tối đa {BATCH_MAX_ITEMS} trẻ.</p>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  onClick={() => setDialog({ type: "batchAssign", childIds: Array.from(selectedIdSet) })}
                  className="min-h-11 sm:min-h-0"
                >
                  Xếp vào lớp
                </Button>
                <Button size="sm" variant="ghost" onClick={clearSelection} className="min-h-11 sm:min-h-0">
                  Bỏ chọn
                </Button>
              </div>
            </div>
          )}
        </div>
      </section>

      {dialog?.type === "createClass" && (
        <ClassFormModal onClose={closeDialog} onSuccess={(cls) => finish(`Đã tạo lớp ${cls.name}.`)} />
      )}

      {dialog?.type === "editClass" && (
        <ClassFormModal
          cls={dialog.cls}
          onClose={closeDialog}
          onSuccess={(cls) => finish(`Đã cập nhật lớp ${cls.name}.`)}
        />
      )}

      {dialog?.type === "archiveClass" && (
        <ArchiveClassDialog
          cls={dialog.cls}
          onClose={closeDialog}
          onSuccess={(cls) => finish(`Đã lưu trữ lớp ${cls.name}.`)}
        />
      )}

      {dialog?.type === "assignTeacher" && (
        <HomeroomTeacherModal
          cls={dialog.cls}
          onClose={closeDialog}
          onSuccess={(cls) =>
            finish(
              cls.homeroomTeacher
                ? `Đã phân công ${cls.homeroomTeacher.fullName} làm giáo viên chủ nhiệm ${cls.name}.`
                : `Đã cập nhật giáo viên chủ nhiệm ${cls.name}.`
            )
          }
        />
      )}

      {dialog?.type === "removeTeacher" && (
        <RemoveHomeroomTeacherDialog
          cls={dialog.cls}
          onClose={closeDialog}
          onSuccess={(cls) => finish(`Đã bỏ giáo viên chủ nhiệm của ${cls.name}.`)}
        />
      )}

      {dialog?.type === "assistantTeachers" && (
        <AssistantTeachersModal
          cls={dialog.cls}
          onClose={closeDialog}
          onSuccess={(cls) => finish(`Đã cập nhật giáo viên phụ ${cls.name}.`)}
        />
      )}

      {dialog?.type === "assignClass" && (
        <AssignClassModal
          placement={dialog.placement}
          onClose={closeDialog}
          onSuccess={(placement) =>
            finish(
              dialog.placement.classId === null
                ? `Đã xếp ${placement.fullName} vào ${placement.className}.`
                : `Đã chuyển ${placement.fullName} sang ${placement.className}.`
            )
          }
        />
      )}

      {dialog?.type === "batchAssign" && (
        <BatchAssignClassModal
          childIds={dialog.childIds}
          onClose={closeDialog}
          onSuccess={(updated, cls) => {
            clearSelection();
            finish(`Đã xếp ${updated.length} trẻ vào ${cls.name}.`);
          }}
        />
      )}

      {dialog?.type === "removeFromClass" && (
        <RemoveFromClassDialog
          placement={dialog.placement}
          onClose={closeDialog}
          onSuccess={(placement) =>
            finish(`Đã gỡ ${placement.fullName} khỏi ${dialog.placement.className}.`)
          }
        />
      )}
    </div>
  );
}

interface SelectionProps {
  isSelected: (childId: string) => boolean;
  isDisabled: (childId: string) => boolean;
  onToggle: (childId: string) => void;
}

interface PlacementActionHandlers {
  onAssign: (placement: ClassPlacementResponse) => void;
  onRemove: (placement: ClassPlacementResponse) => void;
}

// Trẻ chưa xếp lớp chỉ có "Xếp lớp"; trẻ đã có lớp có "Chuyển lớp" và "Gỡ lớp". Chữ sr-only nêu tên
// trẻ, vì mọi dòng có nút cùng chữ
function PlacementActions({
  placement,
  handlers,
  className = "",
  buttonClassName = "",
}: {
  placement: ClassPlacementResponse;
  handlers: PlacementActionHandlers;
  className?: string;
  buttonClassName?: string;
}) {
  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`}>
      {placement.classId === null ? (
        <Button size="sm" variant="outline" onClick={() => handlers.onAssign(placement)} className={buttonClassName}>
          Xếp lớp<span className="sr-only"> cho {placement.fullName}</span>
        </Button>
      ) : (
        <>
          <Button size="sm" variant="outline" onClick={() => handlers.onAssign(placement)} className={buttonClassName}>
            Chuyển lớp<span className="sr-only"> cho {placement.fullName}</span>
          </Button>
          <Button size="sm" variant="ghost" onClick={() => handlers.onRemove(placement)} className={buttonClassName}>
            Gỡ lớp<span className="sr-only"> của {placement.fullName}</span>
          </Button>
        </>
      )}
    </div>
  );
}
