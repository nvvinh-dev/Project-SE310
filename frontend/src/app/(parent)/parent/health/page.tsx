"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { EmptyState, ErrorAlert, LoadingSpinner } from "@/components";
import { toApiError } from "@/lib/axios";
import {
  useChildHealth,
  useChildIncidents,
  useMyChildren,
} from "./_lib/parent-health-api";
import { ChildSelectHeader } from "../attendance/_components/ChildSelectHeader";
import { HealthNotesCard } from "./_components/HealthNotesCard";
import { QuickHealthTab } from "./_components/QuickHealthTab";
import { GrowthMeasurementTab } from "./_components/GrowthMeasurementTab";
import { IncidentTab } from "./_components/IncidentTab";
import { ChildAllergensCard } from "./_components/ChildAllergensCard";
import { useChildAllergens } from "@/lib/allergens-api";

type HealthTab = "quickHealth" | "growth" | "incidents";

const TABS: { id: HealthTab; label: string }[] = [
  { id: "quickHealth", label: "Sức khỏe hằng ngày" },
  { id: "growth", label: "Chiều cao, cân nặng" },
  { id: "incidents", label: "Sự cố" },
];

export default function ParentHealthPage() {
  const [selectedChildId, setSelectedChildId] = useState<string>("");
  const [activeTab, setActiveTab] = useState<HealthTab>("quickHealth");
  const [childErrorMessage, setChildErrorMessage] = useState<string | null>(null);

  // 1. Tải danh sách con liên kết (FR-ATT-02, D45)
  const childrenQuery = useMyChildren();
  const childrenList = useMemo(
    () => childrenQuery.data ?? [],
    [childrenQuery.data]
  );

  const activeChildId = useMemo(() => {
    if (selectedChildId && childrenList.some((c) => c.id === selectedChildId)) {
      return selectedChildId;
    }
    return childrenList[0]?.id ?? "";
  }, [selectedChildId, childrenList]);

  // 2. Tải sức khỏe và sự cố của con đang chọn (FR-HEALTH-05, FR-INCIDENT-03)
  const healthQuery = useChildHealth(activeChildId);
  const incidentsQuery = useChildIncidents(activeChildId);
  // Dị nguyên Y tế đã ghi của con (FR-HEALTH-08)
  const allergensQuery = useChildAllergens(activeChildId || null);

  const healthData = healthQuery.data;
  const incidentItems = useMemo(
    () => incidentsQuery.data ?? [],
    [incidentsQuery.data]
  );

  // Thao tác làm mới thủ công / Thử lại trên ErrorAlert: tải lại danh sách con trước,
  // nếu con bị gỡ liên kết (404) thì chuyển sang con hợp lệ khác (ui-screens.md §10, frontend-conventions.md §5)
  const handleRefresh = async () => {
    setChildErrorMessage(null);
    const childrenRes = await childrenQuery.refetch();
    if (childrenRes.isSuccess && childrenRes.data) {
      const latestChildren = childrenRes.data;
      if (activeChildId && !latestChildren.some((c) => c.id === activeChildId)) {
        setSelectedChildId(latestChildren[0]?.id ?? "");
        return;
      }
    }
    if (activeChildId) {
      void healthQuery.refetch();
      void incidentsQuery.refetch();
      void allergensQuery.refetch();
    }
  };

  // Khi query của trẻ gặp lỗi (ví dụ trẻ bị gỡ liên kết hoặc lỗi hệ thống),
  // tự động tải lại danh sách con để đồng bộ và lưu thông báo lỗi để hiển thị kể cả sau khi chuyển trẻ
  // (frontend-conventions.md §5: không rẽ nhánh theo mã HTTP, ui-screens.md §10: hiện message và tải lại danh sách con)
  const handledErrorChildIdRef = useRef<string | null>(null);

  useEffect(() => {
    const hasError = healthQuery.isError || incidentsQuery.isError || allergensQuery.isError;

    if (hasError && activeChildId && handledErrorChildIdRef.current !== activeChildId) {
      handledErrorChildIdRef.current = activeChildId;
      const err = healthQuery.error
        ? toApiError(healthQuery.error)
        : incidentsQuery.error
        ? toApiError(incidentsQuery.error)
        : allergensQuery.error
        ? toApiError(allergensQuery.error)
        : null;
      const msg = err?.message ?? null;
      void childrenQuery.refetch().then((res) => {
        const latestChildren = res.data ?? [];
        // Chỉ lưu message khi trẻ đang xem không còn trong danh sách sau khi tải lại (ví dụ bị gỡ liên kết theo ui-screens.md §10)
        if (msg && !latestChildren.some((c) => c.id === activeChildId)) {
          setChildErrorMessage(msg);
        }
      });
    }
  }, [
    healthQuery.isError,
    healthQuery.error,
    incidentsQuery.isError,
    incidentsQuery.error,
    allergensQuery.isError,
    allergensQuery.error,
    activeChildId,
    childrenQuery,
  ]);

  const isChildrenInitialLoading =
    childrenQuery.isPending && childrenQuery.data === undefined;
  const isChildrenInitialError =
    childrenQuery.isError && childrenQuery.data === undefined;
  const childrenErrorMessage = childrenQuery.error
    ? toApiError(childrenQuery.error).message
    : null;

  const hasHealthData = healthQuery.data !== undefined;
  const isHealthInitialLoading = healthQuery.isPending && !hasHealthData;
  const isHealthInitialError = healthQuery.isError && !hasHealthData;
  const healthErrorMessage = healthQuery.error
    ? toApiError(healthQuery.error).message
    : null;

  const hasIncidentData = incidentsQuery.data !== undefined;
  const isIncidentInitialLoading =
    incidentsQuery.isPending && !hasIncidentData;
  const isIncidentInitialError =
    incidentsQuery.isError && !hasIncidentData;
  const incidentErrorMessage = incidentsQuery.error
    ? toApiError(incidentsQuery.error).message
    : null;

  if (isChildrenInitialLoading) {
    return (
      <div className="py-8">
        <LoadingSpinner label="Đang tải danh sách trẻ..." />
      </div>
    );
  }

  if (isChildrenInitialError) {
    return (
      <div className="py-8">
        <ErrorAlert
          title="Không thể tải danh sách trẻ"
          message={childrenErrorMessage ?? ""}
          onRetry={handleRefresh}
        />
      </div>
    );
  }

  if (childrenList.length === 0) {
    return (
      <div className="py-8 space-y-6">
        {childErrorMessage && (
          <ErrorAlert
            title="Thông báo"
            message={childErrorMessage}
            onRetry={handleRefresh}
          />
        )}
        <EmptyState
          title="Chưa liên kết trẻ"
          message="Tài khoản chưa được liên kết với trẻ nào. Liên hệ văn phòng nhà trường."
        />
      </div>
    );
  }

  return (
    <div className="py-8 space-y-6">
      {/* Vùng [1]: Tiêu đề trang và Chọn con */}
      <ChildSelectHeader
        title="Sức khỏe và sự cố của con"
        childrenList={childrenList}
        selectedChildId={activeChildId}
        onSelectChild={(childId) => {
          setSelectedChildId(childId);
          setChildErrorMessage(null);
        }}
      />

      {/* Thông báo lỗi khi tải dữ liệu của trẻ (kể cả sau khi tự động chuyển sang trẻ khác) */}
      {childErrorMessage && (
        <ErrorAlert
          title="Thông báo"
          message={childErrorMessage}
          onRetry={handleRefresh}
        />
      )}

      {/* Cảnh báo lỗi làm mới danh sách trẻ ở chế độ nền */}
      {!isChildrenInitialError && childrenErrorMessage && (
        <ErrorAlert
          title="Không thể làm mới danh sách trẻ"
          message={childrenErrorMessage}
          onRetry={handleRefresh}
        />
      )}

      {/* Cảnh báo lỗi làm mới sức khỏe khi vẫn giữ dữ liệu cũ trong cache (luôn hiển thị vì Vùng [2] ở trên cùng) */}
      {hasHealthData && healthQuery.isError && healthErrorMessage && (
        <ErrorAlert
          title="Không thể làm mới dữ liệu sức khỏe"
          message={healthErrorMessage}
          onRetry={handleRefresh}
        />
      )}

      {/* Cảnh báo lỗi làm mới sự cố khi vẫn giữ dữ liệu cũ trong cache (chỉ hiển thị ở tab Sự cố) */}
      {activeTab === "incidents" &&
        hasIncidentData &&
        incidentsQuery.isError &&
        incidentErrorMessage && (
          <ErrorAlert
            title="Không thể làm mới dữ liệu sự cố"
            message={incidentErrorMessage}
            onRetry={handleRefresh}
          />
        )}

      {/* Vùng [2]: Lưu ý sức khỏe - đầy đủ 3 trạng thái theo đặc tả ui-screens.md §4.2 */}
      {isHealthInitialLoading ? (
        <LoadingSpinner label="Đang tải lưu ý sức khỏe..." />
      ) : isHealthInitialError ? (
        <ErrorAlert
          title="Không thể tải thông tin sức khỏe"
          message={healthErrorMessage ?? ""}
          onRetry={handleRefresh}
        />
      ) : (
        <HealthNotesCard healthNotes={healthData?.healthNotes} />
      )}

      {/* Dị nguyên của con, dưới lưu ý sức khỏe (SCR-PAR-03, FR-HEALTH-08). Đã có dữ liệu mà tải lại lỗi thì
          giữ danh sách cũ và báo phía trên */}
      {allergensQuery.data !== undefined && allergensQuery.isError && (
        <ErrorAlert
          title="Không thể làm mới dị nguyên của con"
          message={toApiError(allergensQuery.error).message}
          onRetry={handleRefresh}
        />
      )}
      <ChildAllergensCard
        allergens={allergensQuery.data}
        isLoading={allergensQuery.isPending}
        errorMessage={
          allergensQuery.isError && allergensQuery.data === undefined
            ? toApiError(allergensQuery.error).message
            : null
        }
        onRetry={handleRefresh}
      />

      {/* Vùng [3]: Tách biệt thanh Tab độc lập để sự cố không bị che khuất khi API sức khỏe lỗi */}
      <div className="space-y-4">
        <div
          className="flex flex-wrap gap-2"
          role="tablist"
          aria-label="Các mục sức khỏe của trẻ"
        >
          {TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                id={`tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-controls={isActive ? `panel-${tab.id}` : undefined}
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[44px] inline-flex items-center justify-center rounded-full px-4 py-2 text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                  isActive
                    ? "bg-primary text-on-primary shadow-xs"
                    : "border border-slate-200/90 bg-surface-container-lowest text-on-surface-variant hover:bg-slate-100 hover:text-on-surface"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div
          role="tabpanel"
          id={`panel-${activeTab}`}
          aria-labelledby={`tab-${activeTab}`}
        >
          {/* Tab 1: Sức khỏe hằng ngày */}
          {activeTab === "quickHealth" &&
            !isHealthInitialLoading &&
            !isHealthInitialError && (
              <QuickHealthTab items={healthData?.quickHealthStatuses ?? []} />
            )}

          {/* Tab 2: Chiều cao, cân nặng */}
          {activeTab === "growth" &&
            !isHealthInitialLoading &&
            !isHealthInitialError && (
              <GrowthMeasurementTab
                items={healthData?.growthMeasurements ?? []}
              />
            )}

          {/* Tab 3: Sự cố (độc lập hoàn toàn với healthQuery, gắn key để reset modal khi đổi con) */}
          {activeTab === "incidents" &&
            (isIncidentInitialLoading ? (
              <LoadingSpinner label="Đang tải dữ liệu sự cố..." />
            ) : isIncidentInitialError ? (
              <ErrorAlert
                title="Không thể tải dữ liệu sự cố"
                message={incidentErrorMessage ?? ""}
                onRetry={handleRefresh}
              />
            ) : (
              <IncidentTab
                key={activeChildId}
                childId={activeChildId}
                items={incidentItems}
              />
            ))}
        </div>
      </div>
    </div>
  );
}
