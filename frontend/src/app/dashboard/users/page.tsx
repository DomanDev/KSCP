"use client";

import { useEffect, useMemo, useState } from "react";

import { apiClient } from "@/lib/apiClient";

type ManagedRole = "GUARDIAN" | "CAREGIVER" | "ADMIN";

type AdminUser = {
  id: string;
  email: string;
  name: string | null;
  phone: string | null;
  role: ManagedRole;
  is_active: boolean;
  is_verified: boolean;
  patient_count: number;
  assignment_count: number;
  last_login_at: string | null;
  created_at: string;
  updated_at: string;
};

type AdminUserCreateResult = {
  user: AdminUser;
  temporary_password: string | null;
};

type UserFormState = {
  email: string;
  name: string;
  phone: string;
  role: ManagedRole;
  password: string;
};

type EditFormState = {
  email: string;
  name: string;
  phone: string;
  role: ManagedRole;
  is_active: boolean;
};

const roleOptions: { label: string; value: ManagedRole }[] = [
  { label: "보호자", value: "GUARDIAN" },
  { label: "간병인", value: "CAREGIVER" },
  { label: "관리자", value: "ADMIN" },
];

const roleLabel: Record<string, string> = {
  GUARDIAN: "보호자",
  CAREGIVER: "간병인",
  ADMIN: "관리자",
};

const emptyCreateForm: UserFormState = {
  email: "",
  name: "",
  phone: "",
  role: "GUARDIAN",
  password: "",
};

function buildUsersQuery({
  search,
  role,
  status,
}: {
  search: string;
  role: string;
  status: string;
}) {
  const query = new URLSearchParams({ limit: "100" });

  if (search.trim()) {
    query.set("search", search.trim());
  }
  if (role) {
    query.set("role", role);
  }
  if (status) {
    query.set("is_active", status === "ACTIVE" ? "true" : "false");
  }

  return query.toString();
}

function formatDateTime(value: string | null) {
  if (!value) {
    return "-";
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("ko-KR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function roleBadgeClass(role: string) {
  if (role === "ADMIN") {
    return "border-red-200 bg-red-50 text-red-700";
  }
  if (role === "CAREGIVER") {
    return "border-emerald-200 bg-emerald-50 text-emerald-700";
  }
  return "border-blue-200 bg-blue-50 text-blue-700";
}

export default function AdminUsersPage() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState<UserFormState>(emptyCreateForm);
  const [editingUser, setEditingUser] = useState<AdminUser | null>(null);
  const [editForm, setEditForm] = useState<EditFormState | null>(null);
  const [temporaryPassword, setTemporaryPassword] = useState("");
  const [showTemporaryPassword, setShowTemporaryPassword] = useState(false);
  const [passwordResetUser, setPasswordResetUser] = useState<AdminUser | null>(null);

  const query = useMemo(
    () => buildUsersQuery({ search, role: roleFilter, status: statusFilter }),
    [search, roleFilter, statusFilter]
  );

  async function loadUsers(nextQuery = query) {
    try {
      setIsLoading(true);
      setErrorMessage("");
      const result = await apiClient<AdminUser[]>(`/api/admin/users?${nextQuery}`);
      setUsers(result);
    } catch (error) {
      console.error(error);
      setErrorMessage("사용자 목록을 불러오지 못했습니다. 관리자 권한과 서버 상태를 확인해 주세요.");
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadUsers(query);
    }, 250);

    return () => window.clearTimeout(timer);
    // 검색어/필터가 바뀔 때마다 서버 필터를 다시 적용합니다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  function openCreateModal() {
    setCreateForm(emptyCreateForm);
    setErrorMessage("");
    setCreateOpen(true);
  }

  function openEditModal(user: AdminUser) {
    setEditingUser(user);
    setEditForm({
      email: user.email,
      name: user.name ?? "",
      phone: user.phone ?? "",
      role: user.role,
      is_active: user.is_active,
    });
    setErrorMessage("");
  }

  function closeModals() {
    if (isSaving) {
      return;
    }
    setCreateOpen(false);
    setEditingUser(null);
    setEditForm(null);
    setPasswordResetUser(null);
    setTemporaryPassword("");
    setShowTemporaryPassword(false);
  }

  async function createUser() {
    try {
      setIsSaving(true);
      setErrorMessage("");
      const result = await apiClient<AdminUserCreateResult>("/api/admin/users", {
        method: "POST",
        body: JSON.stringify({
          email: createForm.email,
          name: createForm.name,
          phone: createForm.phone || null,
          role: createForm.role,
          ...(createForm.password ? { password: createForm.password } : {}),
        }),
      });
      setCreateOpen(false);
      setCreateForm(emptyCreateForm);
      if (result.temporary_password) {
        setTemporaryPassword(result.temporary_password);
        setShowTemporaryPassword(false);
      }
      await loadUsers();
    } catch (error) {
      console.error(error);
      setErrorMessage("사용자 추가에 실패했습니다. 이메일 중복 또는 입력값을 확인해 주세요.");
    } finally {
      setIsSaving(false);
    }
  }

  async function updateUser() {
    if (!editingUser || !editForm) {
      return;
    }

    try {
      setIsSaving(true);
      setErrorMessage("");
      await apiClient<AdminUser>(`/api/admin/users/${editingUser.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          email: editForm.email,
          name: editForm.name,
          phone: editForm.phone || null,
          is_active: editForm.is_active,
        }),
      });
      setEditingUser(null);
      setEditForm(null);
      await loadUsers();
    } catch (error) {
      console.error(error);
      setErrorMessage("사용자 수정에 실패했습니다. 현재 관리자 계정 비활성화 여부와 입력값을 확인해 주세요.");
    } finally {
      setIsSaving(false);
    }
  }

  async function toggleActive(user: AdminUser) {
    try {
      setErrorMessage("");
      await apiClient<AdminUser>(`/api/admin/users/${user.id}`, {
        method: "PATCH",
        body: JSON.stringify({ is_active: !user.is_active }),
      });
      await loadUsers();
    } catch (error) {
      console.error(error);
      setErrorMessage("상태 변경에 실패했습니다. 현재 관리자 본인 계정은 비활성화할 수 없습니다.");
    }
  }

  async function resetPassword() {
    if (!passwordResetUser) {
      return;
    }

    try {
      setIsSaving(true);
      setErrorMessage("");
      const result = await apiClient<{ user_id: string; temporary_password: string }>(
        `/api/admin/users/${passwordResetUser.id}/reset-password`,
        { method: "POST" }
      );
      setPasswordResetUser(null);
      setTemporaryPassword(result.temporary_password);
      setShowTemporaryPassword(false);
    } catch (error) {
      console.error(error);
      setErrorMessage("비밀번호 재설정에 실패했습니다.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <>
      <header className="mb-4">
        <h1 className="text-2xl font-bold text-slate-900">사용자 관리</h1>
      </header>

      <section className="rounded-lg border border-[#ead7c8] bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
          <label className="relative block w-full xl:max-w-xs">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">⌕</span>
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="이름 / 이메일 / 전화"
              className="w-full rounded-lg border border-[#ddcdbd] bg-white py-2.5 pl-9 pr-3 text-sm outline-none transition focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/15"
            />
          </label>

          <select
            value={roleFilter}
            onChange={(event) => setRoleFilter(event.target.value)}
            className="min-w-[140px] rounded-lg border border-[#ddcdbd] bg-white px-3 py-2.5 text-sm text-slate-600 outline-none transition focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/15"
          >
            <option value="">역할</option>
            {roleOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            className="min-w-[140px] rounded-lg border border-[#ddcdbd] bg-white px-3 py-2.5 text-sm text-slate-600 outline-none transition focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/15"
          >
            <option value="">상태</option>
            <option value="ACTIVE">활성</option>
            <option value="INACTIVE">비활성</option>
          </select>

          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center justify-center rounded-lg bg-[#b85c3d] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#a64f34]"
          >
            <span className="mr-2 text-lg leading-none">+</span>
            사용자 추가
          </button>
        </div>
      </section>

      <section className="mt-4 overflow-hidden rounded-lg border border-[#ead7c8] bg-white shadow-sm">
        {errorMessage && (
          <div className="m-5 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-600">
            {errorMessage}
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] table-auto border-collapse text-left text-sm lg:min-w-[820px] 2xl:min-w-[1180px]">
          <thead>
            <tr className="border-b border-[#ead7c8] bg-[#fbfaf8] text-slate-700">
              <th className="px-4 py-3 font-bold">이름</th>
              <th className="hidden px-4 py-3 font-bold lg:table-cell">이메일</th>
              <th className="hidden px-4 py-3 font-bold 2xl:table-cell">전화</th>
              <th className="min-w-[76px] whitespace-nowrap px-4 py-3 font-bold">
                역할
              </th>
              <th className="min-w-[68px] whitespace-nowrap px-4 py-3 font-bold">
                상태
              </th>
              <th className="hidden px-4 py-3 font-bold 2xl:table-cell">환자/배정</th>
              <th className="hidden px-4 py-3 font-bold 2xl:table-cell">최근 로그인</th>
              <th className="sticky right-0 z-10 min-w-[184px] bg-[#fbfaf8] px-4 py-3 font-bold">
                액션
              </th>
            </tr>
          </thead>

          <tbody>
            {isLoading ? (
              <tr>
                <td colSpan={8} className="px-4 py-12 text-center text-slate-500">
                  사용자 목록을 불러오는 중입니다.
                </td>
              </tr>
            ) : users.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-12 text-center text-slate-500">
                  조건에 맞는 사용자가 없습니다.
                </td>
              </tr>
            ) : (
              users.map((user) => (
                <tr
                  key={user.id}
                  className="group border-b border-[#ead7c8] text-slate-700 last:border-b-0 hover:bg-[#fffaf6]"
                >
                  <td className="px-4 py-4 font-semibold text-slate-900">
                    {user.name ?? "-"}
                  </td>
                  <td className="hidden truncate px-4 py-4 lg:table-cell">
                    {user.email}
                  </td>
                  <td className="hidden px-4 py-4 2xl:table-cell">
                    {user.phone ?? "-"}
                  </td>
                  <td className="min-w-[76px] whitespace-nowrap px-4 py-4">
                    <span
                      className={`inline-flex whitespace-nowrap rounded-md border px-2 py-1 text-xs font-semibold ${roleBadgeClass(
                        user.role
                      )}`}
                    >
                      {roleLabel[user.role] ?? user.role}
                    </span>
                  </td>
                  <td className="min-w-[68px] whitespace-nowrap px-4 py-4">
                    <span
                      className={`inline-flex whitespace-nowrap rounded-md border px-2 py-1 text-xs font-semibold ${
                        user.is_active
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                          : "border-slate-200 bg-slate-50 text-slate-600"
                      }`}
                    >
                      {user.is_active ? "활성" : "비활성"}
                    </span>
                  </td>
                  <td className="hidden px-4 py-4 2xl:table-cell">
                    {user.patient_count} / {user.assignment_count}
                  </td>
                  <td className="hidden px-4 py-4 2xl:table-cell">
                    {formatDateTime(user.last_login_at)}
                  </td>
                  <td className="sticky right-0 z-10 bg-white px-4 py-4 group-hover:bg-[#fffaf6]">
                    <div className="flex flex-wrap justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => openEditModal(user)}
                        className="whitespace-nowrap rounded-md border border-[#ddcdbd] bg-white px-2.5 py-1.5 text-sm font-semibold text-slate-700 transition hover:border-[#b85c3d] hover:text-[#b85c3d]"
                      >
                        편집
                      </button>
                      <button
                        type="button"
                        onClick={() => setPasswordResetUser(user)}
                        className="whitespace-nowrap rounded-md border border-[#ddcdbd] bg-white px-2.5 py-1.5 text-sm font-semibold text-slate-700 transition hover:border-[#b85c3d] hover:text-[#b85c3d]"
                      >
                        비번 재설정
                      </button>
                      <button
                        type="button"
                        onClick={() => void toggleActive(user)}
                        className="whitespace-nowrap rounded-md border border-[#ddcdbd] bg-white px-2.5 py-1.5 text-sm font-semibold text-slate-700 transition hover:border-red-300 hover:text-red-600"
                      >
                        {user.is_active ? "비활성" : "활성"}
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
          </table>
        </div>
      </section>

      {createOpen && (
        <Modal title="사용자 추가" onClose={closeModals}>
          <div className="space-y-4">
            <TextInput
              label="* 이름"
              value={createForm.name}
              onChange={(value) => setCreateForm((form) => ({ ...form, name: value }))}
            />
            <TextInput
              label="* 이메일"
              type="email"
              value={createForm.email}
              onChange={(value) => setCreateForm((form) => ({ ...form, email: value }))}
            />
            <TextInput
              label="전화"
              value={createForm.phone}
              onChange={(value) => setCreateForm((form) => ({ ...form, phone: value }))}
            />
            <RoleSelect
              label="* 역할"
              value={createForm.role}
              onChange={(value) => setCreateForm((form) => ({ ...form, role: value }))}
            />
            <TextInput
              label="초기 비밀번호 (미입력 시 안전한 임시 비밀번호 자동 생성)"
              type="password"
              value={createForm.password}
              onChange={(value) => setCreateForm((form) => ({ ...form, password: value }))}
            />
          </div>

          <ModalActions
            onCancel={closeModals}
            onConfirm={() => void createUser()}
            disabled={isSaving || !createForm.name || !createForm.email}
          />
        </Modal>
      )}

      {editingUser && editForm && (
        <Modal title="사용자 편집" onClose={closeModals}>
          <div className="space-y-4">
            <TextInput
              label="이름"
              value={editForm.name}
              onChange={(value) => setEditForm((form) => (form ? { ...form, name: value } : form))}
            />
            <TextInput
              label="이메일"
              type="email"
              value={editForm.email}
              onChange={(value) =>
                setEditForm((form) => (form ? { ...form, email: value } : form))
              }
            />
            <TextInput
              label="전화"
              value={editForm.phone}
              onChange={(value) =>
                setEditForm((form) => (form ? { ...form, phone: value } : form))
              }
            />
            <RoleSelect
              label="역할"
              value={editForm.role}
              onChange={() => undefined}
              disabled
            />
            <label className="block">
              <span className="text-sm font-semibold text-slate-700">활성 상태</span>
              <select
                value={editForm.is_active ? "ACTIVE" : "INACTIVE"}
                onChange={(event) =>
                  setEditForm((form) =>
                    form ? { ...form, is_active: event.target.value === "ACTIVE" } : form
                  )
                }
                className="mt-2 w-full rounded-lg border border-[#ddcdbd] bg-white px-3 py-2.5 text-sm text-slate-700 outline-none transition focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/15"
              >
                <option value="ACTIVE">활성</option>
                <option value="INACTIVE">비활성</option>
              </select>
            </label>
          </div>

          <ModalActions
            onCancel={closeModals}
            onConfirm={() => void updateUser()}
            disabled={isSaving || !editForm.name || !editForm.email}
          />
        </Modal>
      )}

      {temporaryPassword && (
        <Modal title="임시 비밀번호 생성됨" onClose={closeModals} compact>
          <div className="flex items-start gap-3">
            <span className="mt-1 inline-flex size-6 items-center justify-center rounded-full bg-green-500 text-sm font-bold text-white">
              ✓
            </span>
            <div className="flex-1">
              <p className="text-sm leading-6 text-slate-700">
                사용자에게 다음 비밀번호를 전달하고 로그인 후 변경하도록 안내하세요.
              </p>
              <div className="mt-4 flex items-center gap-2 rounded-lg border border-[#ddcdbd] bg-white px-3 py-2">
                <input
                  readOnly
                  type={showTemporaryPassword ? "text" : "password"}
                  value={temporaryPassword}
                  className="min-w-0 flex-1 bg-transparent text-sm outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowTemporaryPassword((value) => !value)}
                  className="text-sm font-semibold text-slate-500 hover:text-slate-900"
                >
                  {showTemporaryPassword ? "숨김" : "보기"}
                </button>
              </div>
              <div className="mt-5 flex justify-end">
                <button
                  type="button"
                  onClick={closeModals}
                  className="rounded-lg bg-[#b85c3d] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#a64f34]"
                >
                  확인
                </button>
              </div>
            </div>
          </div>
        </Modal>
      )}

      {passwordResetUser && (
        <Modal title="비밀번호 재설정" onClose={closeModals} compact>
          <p className="text-sm leading-6 text-slate-700">
            <strong>{passwordResetUser.name ?? passwordResetUser.email}</strong> 사용자의 기존
            비밀번호는 즉시 사용할 수 없게 됩니다. 임시 비밀번호를 새로 생성하시겠습니까?
          </p>
          <ModalActions
            onCancel={closeModals}
            onConfirm={() => void resetPassword()}
            disabled={isSaving}
          />
        </Modal>
      )}
    </>
  );
}

function Modal({
  title,
  onClose,
  children,
  compact = false,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  compact?: boolean;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 px-4">
      <div className={`w-full rounded-xl bg-white p-6 shadow-xl ${compact ? "max-w-md" : "max-w-xl"}`}>
        <div className="mb-5 flex items-center justify-between gap-4">
          <h2 className="text-lg font-bold text-slate-900">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="text-2xl leading-none text-slate-400 hover:text-slate-700"
            aria-label="닫기"
          >
            ×
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function TextInput({
  label,
  value,
  onChange,
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
}) {
  return (
    <label className="block">
      <span className="text-sm font-semibold text-slate-700">{label}</span>
      <input
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="mt-2 w-full rounded-lg border border-[#ddcdbd] bg-white px-3 py-2.5 text-sm text-slate-700 outline-none transition focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/15"
      />
    </label>
  );
}

function RoleSelect({
  label,
  value,
  onChange,
  disabled = false,
}: {
  label: string;
  value: ManagedRole;
  onChange: (value: ManagedRole) => void;
  disabled?: boolean;
}) {
  return (
    <label className="block">
      <span className="text-sm font-semibold text-slate-700">{label}</span>
      <select
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value as ManagedRole)}
        className="mt-2 w-full rounded-lg border border-[#ddcdbd] bg-white px-3 py-2.5 text-sm text-slate-700 outline-none transition focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/15 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
      >
        {roleOptions.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function ModalActions({
  onCancel,
  onConfirm,
  disabled,
}: {
  onCancel: () => void;
  onConfirm: () => void;
  disabled: boolean;
}) {
  return (
    <div className="mt-6 flex justify-end gap-2">
      <button
        type="button"
        onClick={onCancel}
        className="rounded-lg border border-[#ddcdbd] bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-[#b85c3d] hover:text-[#b85c3d] disabled:cursor-not-allowed disabled:opacity-50"
      >
        취소
      </button>
      <button
        type="button"
        onClick={onConfirm}
        disabled={disabled}
        className="rounded-lg bg-[#b85c3d] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#a64f34] disabled:cursor-not-allowed disabled:opacity-50"
      >
        확인
      </button>
    </div>
  );
}
