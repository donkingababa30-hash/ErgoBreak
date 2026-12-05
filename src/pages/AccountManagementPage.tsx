import { useEffect, useState } from 'react';
import {
  Eye,
  Loader2,
  Pencil,
  Plus,
  Search,
  Trash2,
  UserCheck,
  UserX,
  Users,
  X,
} from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { DataOriginTag } from '../components/DataOriginTag';
import { EmptyState } from '../components/EmptyState';
import { PageHeader } from '../components/PageHeader';
import { UserAccount, UserRole } from '../types/ergobreak';

interface AccountManagementPageProps {
  accounts: UserAccount[];
  currentAdminName: string;
  onAddAccount: (
    account: Omit<UserAccount, 'id' | 'joinedDate' | 'origin'>
  ) => Promise<void>;
  onUpdateAccount: (
    id: string,
    patch: Partial<Pick<UserAccount, 'fullName' | 'email' | 'role' | 'department' | 'status'>>
  ) => Promise<void>;
  onDeleteAccount: (id: string) => Promise<void>;
}

export function AccountManagementPage({
  accounts,
  currentAdminName,
  onAddAccount,
  onUpdateAccount,
  onDeleteAccount,
}: AccountManagementPageProps) {
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'Active' | 'Inactive'>('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<UserAccount | null>(null);
  const [detailAccount, setDetailAccount] = useState<UserAccount | null>(null);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<UserRole>('student');
  const [department, setDepartment] = useState('');
  const [status, setStatus] = useState<'Active' | 'Inactive'>('Active');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [confirmState, setConfirmState] = useState<{
    type: 'disable' | 'delete';
    account: UserAccount;
  } | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [confirmError, setConfirmError] = useState<string | null>(null);

  useEffect(() => {
    if (!detailAccount && !modalOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (confirmState) return;
      if (modalOpen && !saving) setModalOpen(false);
      else if (detailAccount) setDetailAccount(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [detailAccount, modalOpen, saving, confirmState]);

  const filtered = accounts.filter((acc) => {
    const matchesRole = roleFilter === 'all' || acc.role === roleFilter;
    const matchesStatus = statusFilter === 'all' || acc.status === statusFilter;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      acc.fullName.toLowerCase().includes(q) ||
      acc.email.toLowerCase().includes(q) ||
      acc.department.toLowerCase().includes(q);
    return matchesRole && matchesStatus && matchesSearch;
  });

  const openCreateModal = () => {
    setEditingAccount(null);
    setFullName('');
    setEmail('');
    setRole('student');
    setDepartment('');
    setStatus('Active');
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (acc: UserAccount) => {
    setEditingAccount(acc);
    setFullName(acc.fullName);
    setEmail(acc.email);
    setRole(acc.role);
    setDepartment(acc.department);
    setStatus(acc.status);
    setFormError(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!fullName.trim() || !email.trim() || !department.trim()) {
      setFormError('Full name, campus email, and department/program are required.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setFormError('Please enter a valid campus email address.');
      return;
    }

    setSaving(true);
    try {
      if (editingAccount) {
        await onUpdateAccount(editingAccount.id, {
          fullName: fullName.trim(),
          email: email.trim(),
          role,
          department: department.trim(),
          status,
        });
      } else {
        await onAddAccount({
          fullName: fullName.trim(),
          email: email.trim(),
          role,
          department: department.trim(),
          status,
        });
      }
      setModalOpen(false);
    } catch (err: unknown) {
      setFormError(
        err instanceof Error ? err.message : 'Unable to save account changes.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatusClick = async (acc: UserAccount) => {
    if (acc.status === 'Active') {
      setConfirmError(null);
      setConfirmState({ type: 'disable', account: acc });
      return;
    }
    try {
      await onUpdateAccount(acc.id, { status: 'Active' });
      if (detailAccount?.id === acc.id) {
        setDetailAccount({ ...acc, status: 'Active' });
      }
    } catch (err: unknown) {
      setConfirmError(err instanceof Error ? err.message : 'Unable to enable account.');
      setConfirmState({ type: 'disable', account: acc });
    }
  };

  const handleConfirmAction = async () => {
    if (!confirmState) return;
    setConfirmBusy(true);
    setConfirmError(null);
    try {
      if (confirmState.type === 'disable') {
        await onUpdateAccount(confirmState.account.id, { status: 'Inactive' });
        if (detailAccount?.id === confirmState.account.id) {
          setDetailAccount({ ...confirmState.account, status: 'Inactive' });
        }
      } else {
        await onDeleteAccount(confirmState.account.id);
        if (detailAccount?.id === confirmState.account.id) {
          setDetailAccount(null);
        }
      }
      setConfirmState(null);
    } catch (err: unknown) {
      setConfirmError(
        err instanceof Error ? err.message : 'Unable to complete requested action.'
      );
    } finally {
      setConfirmBusy(false);
    }
  };

  return (
    <div className="space-y-7">
      <PageHeader
        title="Account Management"
        description="View registered campus accounts, filter by role or status, inspect user details, and create, edit, disable, or remove accounts."
        actions={
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#2E7D5B] hover:bg-[#24664A] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Create Account
          </button>
        }
      />

      {/* Search & Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#EEF2F0] rounded-lg">
            {(['all', 'student', 'faculty', 'administrator'] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRoleFilter(r)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  roleFilter === r
                    ? 'bg-white text-[#141F1A] shadow-xs'
                    : 'text-[#526059] hover:text-[#141F1A]'
                }`}
              >
                {r === 'all' ? 'All Roles' : r.charAt(0).toUpperCase() + r.slice(1)}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#EEF2F0] rounded-lg">
            {(['all', 'Active', 'Inactive'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  statusFilter === st
                    ? 'bg-white text-[#141F1A] shadow-xs'
                    : 'text-[#526059] hover:text-[#141F1A]'
                }`}
              >
                {st === 'all' ? 'All Statuses' : st === 'Active' ? 'Active' : 'Disabled'}
              </button>
            ))}
          </div>
        </div>

        <label className="relative block w-full lg:w-72">
          <Search className="w-4 h-4 text-[#6B7770] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, email, or unit..."
            className="input-field pl-10 pr-4 py-2"
          />
        </label>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No matching accounts"
          description="Adjust your role, status, or search filter, or create a new campus account."
          actionLabel={
            search.trim() || roleFilter !== 'all' || statusFilter !== 'all'
              ? 'Clear Filters'
              : 'Create Account'
          }
          onAction={() => {
            if (search.trim() || roleFilter !== 'all' || statusFilter !== 'all') {
              setSearch('');
              setRoleFilter('all');
              setStatusFilter('all');
            } else {
              openCreateModal();
            }
          }}
        />
      ) : (
        <div className="surface-card overflow-hidden">
          <div className="px-5 py-3 border-b border-[#E3E9E5] bg-[#FAFBF9] flex items-center justify-between text-xs text-[#5A6861]">
            <span>
              Showing <strong className="text-[#141F1A] font-mono tabular-nums">{filtered.length}</strong> of{' '}
              <span className="font-mono tabular-nums">{accounts.length}</span> registered accounts
            </span>
            <span>Signed in as {currentAdminName}</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E3E9E5] bg-[#FAFBF9] text-xs font-medium text-[#5A6861]">
                  <th className="py-3 px-5">User</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Program / Department</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Joined</th>
                  <th className="py-3 px-4">Origin</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2F0] text-sm">
                {filtered.map((acc) => (
                  <tr key={acc.id} className="hover:bg-[#FAFBF9]">
                    <td className="py-3.5 px-5">
                      <button
                        type="button"
                        onClick={() => setDetailAccount(acc)}
                        className="text-left group cursor-pointer"
                      >
                        <div className="font-medium text-[#141F1A] group-hover:text-[#2E7D5B] transition-colors">
                          {acc.fullName}
                        </div>
                        <div className="text-xs text-[#5A6861]">{acc.email}</div>
                      </button>
                    </td>
                    <td className="py-3.5 px-4 text-xs capitalize text-[#37433D] whitespace-nowrap">
                      {acc.role}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#43524A]">{acc.department}</td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleToggleStatusClick(acc)}
                        title={acc.status === 'Active' ? 'Disable account access' : 'Re-enable account access'}
                        className={`inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer ${
                          acc.status === 'Active'
                            ? 'text-[#2E7D5B] hover:text-[#236347]'
                            : 'text-[#6B7770] hover:text-[#141F1A]'
                        }`}
                      >
                        {acc.status === 'Active' ? (
                          <>
                            <UserCheck className="w-3.5 h-3.5" />
                            Active
                          </>
                        ) : (
                          <>
                            <UserX className="w-3.5 h-3.5" />
                            Disabled
                          </>
                        )}
                      </button>
                    </td>
                    <td className="py-3.5 px-4 text-xs font-mono tabular-nums text-[#5A6861] whitespace-nowrap">
                      {acc.joinedDate}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <DataOriginTag origin={acc.origin} />
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setDetailAccount(acc)}
                          aria-label={`View details for ${acc.fullName}`}
                          title="View account details"
                          className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-[#526059] hover:bg-[#F1F5F3] cursor-pointer"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(acc)}
                          aria-label={`Edit ${acc.fullName}`}
                          title="Edit account"
                          className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-[#526059] hover:bg-[#F1F5F3] cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmError(null);
                            setConfirmState({ type: 'delete', account: acc });
                          }}
                          aria-label={`Remove ${acc.fullName}`}
                          title="Delete account"
                          className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-[#6B7770] hover:text-[#B91C1C] hover:bg-[#FEE2E2] cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Account Detail Modal */}
      {detailAccount && (
        <div
          className="fixed inset-0 z-50 bg-[#141F1A]/40 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="account-detail-title"
        >
          <div className="bg-white border border-[#E3E9E5] rounded-2xl w-full max-w-md overflow-hidden shadow-lg">
            <div className="px-6 py-4 border-b border-[#E3E9E5] flex items-center justify-between">
              <h2 id="account-detail-title" className="text-base font-semibold text-[#141F1A]">
                Account Details
              </h2>
              <button
                type="button"
                onClick={() => setDetailAccount(null)}
                aria-label="Close account details"
                className="w-9 h-9 rounded-lg flex items-center justify-center text-[#526059] hover:bg-[#F1F5F3] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="space-y-1">
                <p className="text-lg font-semibold text-[#141F1A]">{detailAccount.fullName}</p>
                <p className="text-sm text-[#5A6861]">{detailAccount.email}</p>
              </div>

              <dl className="grid grid-cols-2 gap-3 text-xs border-t border-[#EEF2F0] pt-4">
                <div>
                  <dt className="text-[#6B7770]">Role</dt>
                  <dd className="font-semibold text-[#141F1A] capitalize mt-0.5">
                    {detailAccount.role}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#6B7770]">Account Status</dt>
                  <dd
                    className={`font-semibold mt-0.5 ${
                      detailAccount.status === 'Active' ? 'text-[#236347]' : 'text-[#6B7770]'
                    }`}
                  >
                    {detailAccount.status === 'Active' ? 'Active' : 'Disabled'}
                  </dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-[#6B7770]">Program / Department</dt>
                  <dd className="font-medium text-[#141F1A] mt-0.5">
                    {detailAccount.department}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#6B7770]">Registered Date</dt>
                  <dd className="font-mono tabular-nums text-[#141F1A] mt-0.5">
                    {detailAccount.joinedDate}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#6B7770]">Record Origin</dt>
                  <dd className="mt-0.5">
                    <DataOriginTag origin={detailAccount.origin} />
                  </dd>
                </div>
              </dl>
            </div>

            <div className="px-6 py-4 bg-[#FAFBF9] border-t border-[#E3E9E5] flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => handleToggleStatusClick(detailAccount)}
                className="px-3.5 py-2 text-xs font-medium text-[#37433D] bg-white border border-[#D4DDD8] hover:bg-[#F1F5F3] rounded-lg cursor-pointer"
              >
                {detailAccount.status === 'Active' ? 'Disable Account' : 'Enable Account'}
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const target = detailAccount;
                    setDetailAccount(null);
                    openEditModal(target);
                  }}
                  className="px-4 py-2 text-xs font-medium text-white bg-[#2E7D5B] hover:bg-[#24664A] rounded-lg cursor-pointer"
                >
                  Edit Account
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#141F1A]/40 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSave}
            className="bg-white border border-[#E3E9E5] rounded-2xl w-full max-w-lg overflow-hidden shadow-lg"
          >
            <div className="px-6 py-4 border-b border-[#E3E9E5] flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#141F1A]">
                {editingAccount ? 'Edit User Account' : 'Create User Account'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                disabled={saving}
                className="w-9 h-9 rounded-lg flex items-center justify-center text-[#526059] hover:bg-[#F1F5F3] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              {formError && (
                <p className="text-xs text-[#B91C1C] bg-[#FEE2E2] px-3 py-2 rounded-lg">
                  {formError}
                </p>
              )}

              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#37433D]">
                  Full name <span className="text-[#B91C1C]" aria-hidden="true">*</span>
                </span>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  maxLength={60}
                  placeholder="e.g. Jordan Rivera"
                  className="input-field px-3.5 py-2"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#37433D]">
                  Campus email <span className="text-[#B91C1C]" aria-hidden="true">*</span>
                </span>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  maxLength={80}
                  placeholder="j.rivera@campus.edu"
                  className="input-field px-3.5 py-2"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#37433D]">Role</span>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as UserRole)}
                    className="input-field px-3 py-2"
                  >
                    <option value="student">Student</option>
                    <option value="faculty">Faculty</option>
                    <option value="administrator">Administrator</option>
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#37433D]">Account status</span>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as 'Active' | 'Inactive')}
                    className="input-field px-3 py-2"
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Disabled</option>
                  </select>
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#37433D]">
                  Program / Department <span className="text-[#B91C1C]" aria-hidden="true">*</span>
                </span>
                <input
                  type="text"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  maxLength={80}
                  placeholder="e.g. Department of Computer Science"
                  className="input-field px-3.5 py-2"
                />
              </label>
            </div>

            <div className="px-6 py-4 bg-[#FAFBF9] border-t border-[#E3E9E5] flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                disabled={saving}
                className="px-4 py-2 text-sm font-medium text-[#37433D] bg-white border border-[#D4DDD8] hover:bg-[#F1F5F3] rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#2E7D5B] hover:bg-[#24664A] rounded-lg cursor-pointer disabled:opacity-60"
              >
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {editingAccount ? 'Save Changes' : 'Create Account'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Confirmation Dialog for Disabling or Deleting Account */}
      <ConfirmDialog
        open={confirmState !== null}
        title={
          confirmState?.type === 'disable'
            ? `Disable ${confirmState.account.fullName}?`
            : `Delete ${confirmState?.account.fullName ?? 'account'}?`
        }
        description={
          confirmState?.type === 'disable'
            ? `Disabling "${confirmState.account.fullName}" (${confirmState.account.role}) prevents them from starting new workspace sessions until re-enabled by an administrator.`
            : `Removing "${confirmState?.account.fullName}" (${confirmState?.account.email}) permanently deletes this account from the active campus directory.`
        }
        confirmLabel={confirmState?.type === 'disable' ? 'Disable Account' : 'Delete Account'}
        tone={confirmState?.type === 'disable' ? 'warning' : 'danger'}
        busy={confirmBusy}
        errorMessage={confirmError}
        onConfirm={handleConfirmAction}
        onCancel={() => {
          setConfirmState(null);
          setConfirmError(null);
        }}
      />
    </div>
  );
}
