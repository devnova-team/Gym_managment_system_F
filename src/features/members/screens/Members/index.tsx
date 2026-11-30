import { useState, useMemo, useRef, useCallback } from "react";
import { useTranslation } from "react-i18next";
import { Skeleton, Button } from "@mantine/core";
import { useDebouncedValue } from "@mantine/hooks";
import { HiOutlinePlus } from "react-icons/hi2";

import { memberValidationSchema } from "@/features/members/screens/Members/validation/MemberValidation";
import { getMemberFields } from "@/features/members/screens/Members/validation/memberFields";
import {
  useMembersQuery,
  useCreateMemberMutation,
  useUpdateMemberMutation,
  useDeleteMemberMutation,
} from "@/features/members/api/membersQueries";
import { useSubscriptionsQuery } from "@/features/subscriptions/api/subscriptionsQueries";
import { getSubscriptionStatus } from "@/features/subscriptions/utils/subscriptionStatus";
import { useToast } from "@/shared/providers/ToastContext";
import { getApiErrorMessage } from "@/shared/utils/apiErrors";

import MembersFilter from "@/features/members/screens/Members/MembersFilter";
import MembersTable from "@/features/members/screens/Members/MembersTable";
import DynamicFormModal from "@/shared/components/ui/DynamicForm/DynamicFormModal";
import DeleteConfirmModal from "@/features/members/screens/Members/modals/DeleteConfirmModal";

const ITEMS_PER_PAGE = 25;

const getTodayDate = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const pickLatestSubscription = (current, candidate) => {
  if (!current) return candidate;
  const currentEnd = String(current.end_date ?? "").slice(0, 10);
  const candidateEnd = String(candidate.end_date ?? "").slice(0, 10);
  if (candidateEnd > currentEnd) return candidate;
  if (candidateEnd === currentEnd && Number(candidate.id) > Number(current.id)) {
    return candidate;
  }
  return current;
};

const Members = () => {
  const { t } = useTranslation();
  const { toast } = useToast();

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [planFilter, setPlanFilter] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);

  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingMember, setEditingMember] = useState(null);

  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deletingMember, setDeletingMember] = useState(null);

  // Synchronous locks prevent duplicate requests from rapid multi-clicks before React re-renders.
  const isSubmittingRef = useRef(false);
  const isDeletingRef = useRef(false);

  const [debouncedSearch] = useDebouncedValue(searchQuery.trim().toLowerCase(), 250);

  const {
    data: rawMembers = [],
    isLoading,
    isError,
    refetch,
  } = useMembersQuery();

  const { data: subscriptions = [] } = useSubscriptionsQuery({
    staleTime: Infinity,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

  const createMemberMutation = useCreateMemberMutation();
  const updateMemberMutation = useUpdateMemberMutation();
  const deleteMemberMutation = useDeleteMemberMutation();

  const isSaving = createMemberMutation.isPending || updateMemberMutation.isPending;
  const isDeleting = deleteMemberMutation.isPending;

  const { enrichedMembers, planOptions } = useMemo(() => {
    const latestSubByMember = new Map();
    const plansMap = new Map();

    for (const sub of subscriptions) {
      const memberId = sub?.member?.id;
      if (memberId !== undefined && memberId !== null) {
        const key = String(memberId);
        latestSubByMember.set(key, pickLatestSubscription(latestSubByMember.get(key), sub));
      }
      if (sub?.plan?.id !== undefined && sub?.plan?.name) {
        plansMap.set(String(sub.plan.id), sub.plan.name);
      }
    }

    const enriched = rawMembers.map((member) => {
      const latestSub = latestSubByMember.get(String(member.id));
      if (!latestSub) {
        return {
          ...member,
          status: "no_subscription",
          planId: null,
          planName: null,
          planType: null,
        };
      }

      const subStatus = getSubscriptionStatus(latestSub.end_date);
      return {
        ...member,
        status: subStatus === "expired" ? "expired" : "active",
        planId: latestSub.plan?.id != null ? String(latestSub.plan.id) : null,
        planName: latestSub.plan?.name ?? null,
        planType: latestSub.plan?.type ?? null,
      };
    });

    const options = Array.from(plansMap.entries())
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label));

    return { enrichedMembers: enriched, planOptions: options };
  }, [rawMembers, subscriptions]);

  const { paginatedMembers, totalCount, totalPages, safePage } = useMemo(() => {
    const filtered = enrichedMembers.filter((member) => {
      const matchesSearch =
        !debouncedSearch ||
        member.name?.toLowerCase().includes(debouncedSearch) ||
        member.phone?.includes(debouncedSearch);

      const matchesStatus =
        statusFilter === "all" || member.status === statusFilter;

      const matchesPlan =
        planFilter === "all" || member.planId === planFilter;

      return matchesSearch && matchesStatus && matchesPlan;
    });

    const pages = Math.max(1, Math.ceil(filtered.length / ITEMS_PER_PAGE));
    const page = Math.min(currentPage, pages);
    const start = (page - 1) * ITEMS_PER_PAGE;

    return {
      paginatedMembers: filtered.slice(start, start + ITEMS_PER_PAGE),
      totalCount: filtered.length,
      totalPages: pages,
      safePage: page,
    };
  }, [enrichedMembers, debouncedSearch, statusFilter, planFilter, currentPage]);

  const handleSearchChange = useCallback((value) => {
    setSearchQuery(value);
    setCurrentPage(1);
  }, []);

  const handleStatusChange = useCallback((value) => {
    setStatusFilter(value || "all");
    setCurrentPage(1);
  }, []);

  const handlePlanChange = useCallback((value) => {
    setPlanFilter(value || "all");
    setCurrentPage(1);
  }, []);

  const handleAddClick = useCallback(() => {
    setEditingMember(null);
    setIsFormModalOpen(true);
  }, []);

  const handleEditClick = useCallback((member) => {
    setEditingMember(member);
    setIsFormModalOpen(true);
  }, []);

  const handleCloseModal = useCallback(() => {
    if (isSubmittingRef.current) return;
    setIsFormModalOpen(false);
    setEditingMember(null);
  }, []);

  const defaultValues = useMemo(
    () =>
      editingMember
        ? {
            id: editingMember.id,
            name: editingMember.name || "",
            phone: editingMember.phone || "",
            join_date: String(editingMember.join_date || "").slice(0, 10),
          }
        : {
            name: "",
            phone: "",
            join_date: getTodayDate(),
          },
    [editingMember],
  );

  const fields = useMemo(() => getMemberFields(t), [t]);

  const handleFormSubmit = async (formData) => {
    if (isSubmittingRef.current || isSaving) return;
    isSubmittingRef.current = true;

    const payload = {
      name: formData.name.trim(),
      phone: formData.phone.trim(),
      join_date: String(formData.join_date).slice(0, 10),
    };

    try {
      if (editingMember) {
        const patch: Record<string, string> = {};
        if (payload.name !== editingMember.name) patch.name = payload.name;
        if (payload.phone !== editingMember.phone) patch.phone = payload.phone;
        if (payload.join_date !== String(editingMember.join_date || "").slice(0, 10)) {
          patch.join_date = payload.join_date;
        }

        if (Object.keys(patch).length === 0) {
          setIsFormModalOpen(false);
          setEditingMember(null);
          return;
        }

        await updateMemberMutation.mutateAsync({ id: editingMember.id, ...patch });
        toast.success(t("members.updateSuccess", "Member updated successfully."));
      } else {
        await createMemberMutation.mutateAsync(payload);
        toast.success(t("members.createSuccess", "Member added successfully."));
      }

      setIsFormModalOpen(false);
      setEditingMember(null);
    } catch (err) {
      toast.error(getApiErrorMessage(err, t));
    } finally {
      isSubmittingRef.current = false;
    }
  };

  const handleDeleteClick = useCallback((member) => {
    setDeletingMember(member);
    setIsDeleteModalOpen(true);
  }, []);

  const handleCloseDeleteModal = useCallback(() => {
    if (isDeletingRef.current) return;
    setIsDeleteModalOpen(false);
    setDeletingMember(null);
  }, []);

  const handleConfirmDelete = async () => {
    if (!deletingMember || isDeletingRef.current || isDeleting) return;
    isDeletingRef.current = true;

    try {
      await deleteMemberMutation.mutateAsync(deletingMember.id);
      toast.success(t("members.deleteSuccess", "Member deleted successfully."));
      setIsDeleteModalOpen(false);
      setDeletingMember(null);
    } catch (err) {
      toast.error(getApiErrorMessage(err, t));
    } finally {
      isDeletingRef.current = false;
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <h2 className="text-xl font-bold text-slate-800 dark:text-white">
          {t("members.title", "Members & Subscriptions Management")}
        </h2>
        <div className="p-4 rounded-2xl bg-white dark:bg-[#0e1517] border border-slate-200 dark:border-slate-800/80">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} height={40} mt="sm" radius="md" />
          ))}
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="space-y-4">
        <h2 className="text-xl font-bold text-slate-800 dark:text-white">
          {t("members.title", "Members & Subscriptions Management")}
        </h2>
        <div className="p-8 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-center space-y-3">
          <p className="text-sm text-rose-600 dark:text-rose-400 font-semibold">
            {t(
              "members.loadError",
              "Failed to load members. Please try again.",
            )}
          </p>
          <Button
            variant="light"
            color="red"
            radius="md"
            onClick={() => refetch()}
          >
            {t("common.retry", "Retry")}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-slate-800 dark:text-white">
          {t("members.title", "Members & Subscriptions Management")}
        </h2>
        <div className="flex items-center gap-3">
          <p className="text-xs md:text-sm text-slate-500 dark:text-slate-400">
            {totalCount} {t("members.count", "members")}
          </p>
          <Button
            onClick={handleAddClick}
            leftSection={<HiOutlinePlus size={18} />}
            radius="md"
            className="bg-linear-to-r from-[#85F40F] to-[#6CC80A] hover:from-[#95E913] hover:to-[#79BE0D] text-brand-950 font-bold transition-all shadow-[0_0_15px_rgba(133,244,15,0.35)]"
          >
            {t("members.addMember", "Add Member")}
          </Button>
        </div>
      </div>

      <MembersFilter
        searchQuery={searchQuery}
        setSearchQuery={handleSearchChange}
        statusFilter={statusFilter}
        setStatusFilter={handleStatusChange}
        planFilter={planFilter}
        setPlanFilter={handlePlanChange}
        planOptions={planOptions}
      />

      <MembersTable
        members={paginatedMembers}
        pagination={{ currentPage: safePage, totalPages }}
        currentPage={safePage}
        setCurrentPage={setCurrentPage}
        onEditClick={handleEditClick}
        onDeleteClick={handleDeleteClick}
      />

      <DynamicFormModal
        opened={isFormModalOpen}
        onClose={handleCloseModal}
        title={
          editingMember
            ? t("members.editMemberTitle", "Edit Member")
            : t("members.addMemberTitle", "Add New Member")
        }
        subtitle={
          editingMember
            ? t("members.editMemberSubtitle", "Update member information")
            : t(
                "members.addMemberSubtitle",
                "Enter the new member's information",
              )
        }
        fields={fields}
        validationSchema={memberValidationSchema}
        onSubmit={handleFormSubmit}
        isLoading={isSaving}
        defaultValues={defaultValues}
        submitText={
          editingMember
            ? t("common.saveChanges", "Save Changes")
            : t("members.addMember", "Add Member")
        }
        size="lg"
      />

      <DeleteConfirmModal
        opened={isDeleteModalOpen}
        onClose={handleCloseDeleteModal}
        onConfirm={handleConfirmDelete}
        memberName={deletingMember?.name || ""}
        isLoading={isDeleting}
      />
    </div>
  );
};

export default Members;
