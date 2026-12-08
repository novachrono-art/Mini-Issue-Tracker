import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowDown,
  CheckCircle2,
  Circle,
  Clock,
  LogOut,
  Menu,
  Minus,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { apiClient } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useDebounce } from '../hooks/useDebounce.js';

const PRIORITY_OPTIONS = ['Low', 'Medium', 'High'];
const STATUS_OPTIONS = ['Open', 'In Progress', 'Resolved'];

const STATUS_META = {
  Open: {
    label: 'Open',
    icon: Circle,
    textClass: 'text-slate-700',
    iconClass: 'text-slate-500',
  },
  'In Progress': {
    label: 'In Progress',
    icon: Clock,
    textClass: 'text-amber-700',
    iconClass: 'text-amber-600',
  },
  Resolved: {
    label: 'Resolved',
    icon: CheckCircle2,
    textClass: 'text-emerald-700',
    iconClass: 'text-emerald-600',
  },
};

const PRIORITY_META = {
  Low: {
    label: 'Low',
    icon: ArrowDown,
    textClass: 'text-slate-600',
    iconClass: 'text-slate-400',
  },
  Medium: {
    label: 'Medium',
    icon: Minus,
    textClass: 'text-amber-700',
    iconClass: 'text-amber-600',
  },
  High: {
    label: 'High',
    icon: AlertTriangle,
    textClass: 'text-red-700',
    iconClass: 'text-red-600',
  },
};

function formatDate(isoString) {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export default function Dashboard() {
  const { user, logout } = useAuth();

  // Issue list & async states
  const [issues, setIssues] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');

  // Search & filter controls
  const [searchInput, setSearchInput] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [priorityFilter, setPriorityFilter] = useState('All');
  const debouncedSearch = useDebounce(searchInput, 300);

  // Mobile sidebar drawer
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  // Create / Edit Issue Modal state
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingIssue, setEditingIssue] = useState(null);
  const [formState, setFormState] = useState({
    title: '',
    description: '',
    priority: 'Medium',
    status: 'Open',
  });
  const [formError, setFormError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // Delete Confirmation Modal state
  const [deletingIssue, setDeletingIssue] = useState(null);
  const [deleteError, setDeleteError] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);

  const loadIssues = useCallback(
    async (signal) => {
      setIsLoading(true);
      setFetchError('');
      try {
        const res = await apiClient.getIssues(
          {
            search: debouncedSearch,
            status: statusFilter === 'All' ? '' : statusFilter,
            priority: priorityFilter === 'All' ? '' : priorityFilter,
          },
          signal
        );
        setIssues(res?.data?.issues ?? []);
      } catch (error) {
        if (error?.name === 'AbortError') return;
        setFetchError(error.message || 'Failed to load issues.');
      } finally {
        if (!signal?.aborted) {
          setIsLoading(false);
        }
      }
    },
    [debouncedSearch, statusFilter, priorityFilter]
  );

  useEffect(() => {
    const controller = new AbortController();
    loadIssues(controller.signal);
    return () => {
      controller.abort();
    };
  }, [loadIssues]);

  // Escape key closes open dialogs
  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key !== 'Escape') return;
      if (isFormModalOpen && !isSaving) {
        setIsFormModalOpen(false);
      } else if (deletingIssue && !isDeleting) {
        setDeletingIssue(null);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isFormModalOpen, isSaving, deletingIssue, isDeleting]);

  const counts = useMemo(() => {
    return issues.reduce(
      (acc, issue) => {
        acc.total += 1;
        if (issue.status === 'Open') acc.open += 1;
        else if (issue.status === 'In Progress') acc.inProgress += 1;
        else if (issue.status === 'Resolved') acc.resolved += 1;
        return acc;
      },
      { total: 0, open: 0, inProgress: 0, resolved: 0 }
    );
  }, [issues]);

  const hasActiveFilters =
    searchInput.trim() !== '' || statusFilter !== 'All' || priorityFilter !== 'All';

  function resetFilters() {
    setSearchInput('');
    setStatusFilter('All');
    setPriorityFilter('All');
  }

  function openCreateModal() {
    setEditingIssue(null);
    setFormState({
      title: '',
      description: '',
      priority: 'Medium',
      status: 'Open',
    });
    setFormError('');
    setIsFormModalOpen(true);
  }

  function openEditModal(issue) {
    setEditingIssue(issue);
    setFormState({
      title: issue.title || '',
      description: issue.description || '',
      priority: issue.priority || 'Medium',
      status: issue.status || 'Open',
    });
    setFormError('');
    setIsFormModalOpen(true);
  }

  function closeFormModal() {
    if (isSaving) return;
    setIsFormModalOpen(false);
    setEditingIssue(null);
    setFormError('');
  }

  async function handleSaveIssue(event) {
    event.preventDefault();
    const cleanTitle = formState.title.trim();
    const cleanDescription = formState.description.trim();

    if (cleanTitle.length < 3 || cleanTitle.length > 150) {
      setFormError('Title must be between 3 and 150 characters.');
      return;
    }
    if (cleanDescription.length < 1 || cleanDescription.length > 5000) {
      setFormError('Description cannot be empty.');
      return;
    }

    setIsSaving(true);
    setFormError('');

    try {
      const payload = {
        title: cleanTitle,
        description: cleanDescription,
        priority: formState.priority,
        status: formState.status,
      };

      if (editingIssue) {
        await apiClient.updateIssue(editingIssue.id, payload);
      } else {
        await apiClient.createIssue(payload);
      }

      setIsFormModalOpen(false);
      setEditingIssue(null);
      await loadIssues();
    } catch (error) {
      setFormError(error.message || 'Unable to save issue.');
    } finally {
      setIsSaving(false);
    }
  }

  function openDeleteDialog(issue) {
    setDeletingIssue(issue);
    setDeleteError('');
  }

  function closeDeleteDialog() {
    if (isDeleting) return;
    setDeletingIssue(null);
    setDeleteError('');
  }

  async function handleConfirmDelete() {
    if (!deletingIssue) return;
    setIsDeleting(true);
    setDeleteError('');

    try {
      await apiClient.deleteIssue(deletingIssue.id);
      setDeletingIssue(null);
      await loadIssues();
    } catch (error) {
      setDeleteError(error.message || 'Unable to delete issue.');
    } finally {
      setIsDeleting(false);
    }
  }

  const sidebarNavItems = [
    { label: 'All Issues', value: 'All' },
    { label: 'Open', value: 'Open' },
    { label: 'In Progress', value: 'In Progress' },
    { label: 'Resolved', value: 'Resolved' },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Mobile Sidebar Backdrop */}
      {isSidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/30 lg:hidden"
          onClick={() => setIsSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Left Sidebar Navigation */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-white border-r border-slate-200 flex flex-col justify-between transition-transform duration-200 lg:static lg:translate-x-0 ${
          isSidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div>
          <div className="h-16 px-6 border-b border-slate-200 flex items-center justify-between">
            <span className="text-base font-semibold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
              Mini Issue Tracker
            </span>
            <button
              type="button"
              onClick={() => setIsSidebarOpen(false)}
              aria-label="Close navigation"
              className="lg:hidden p-2 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <nav aria-label="Issue views" className="p-4 space-y-1">
            {sidebarNavItems.map((item) => {
              const isActive = statusFilter === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => {
                    setStatusFilter(item.value);
                    setIsSidebarOpen(false);
                  }}
                  className={`w-full text-left px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 ${
                    isActive
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Account Footer */}
        <div className="p-4 border-t border-slate-200 space-y-3">
          <div className="px-2">
            <p className="text-sm font-medium text-slate-900 truncate">
              {user?.name || 'User'}
            </p>
            <p className="text-xs text-slate-500 truncate">{user?.email}</p>
          </div>
          <button
            type="button"
            onClick={logout}
            className="w-full h-10 px-3.5 rounded-lg border border-slate-200 text-sm font-medium text-slate-700 hover:text-slate-900 hover:bg-slate-100 transition-colors flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Header Bar */}
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setIsSidebarOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden h-10 w-10 flex items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 cursor-pointer shrink-0"
            >
              <Menu className="w-4 h-4" aria-hidden="true" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-500 whitespace-nowrap">Workspace</span>
              <span className="text-slate-300" aria-hidden="true">/</span>
              <span className="font-semibold text-slate-900 truncate">
                {statusFilter === 'All' ? 'All Issues' : `${statusFilter} Issues`}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            className="h-10 px-4 bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium rounded-lg transition-colors flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-slate-900"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>New Issue</span>
          </button>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-6xl w-full mx-auto space-y-6">
          {/* Summary Strip (Single-level hairline grid with tabular numerals) */}
          <section
            aria-label="Issue summary"
            className="bg-white border border-slate-200 rounded-xl grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200"
          >
            <div className="p-4 sm:px-6">
              <p className="text-xs font-medium text-slate-500">Visible Issues</p>
              <p className="mt-1 text-2xl font-semibold text-slate-900 font-mono tabular-nums">
                {counts.total}
              </p>
            </div>
            <div className="p-4 sm:px-6">
              <p className="text-xs font-medium text-slate-500">Open</p>
              <p className="mt-1 text-2xl font-semibold text-slate-900 font-mono tabular-nums">
                {counts.open}
              </p>
            </div>
            <div className="p-4 sm:px-6">
              <p className="text-xs font-medium text-slate-500">In Progress</p>
              <p className="mt-1 text-2xl font-semibold text-amber-700 font-mono tabular-nums">
                {counts.inProgress}
              </p>
            </div>
            <div className="p-4 sm:px-6">
              <p className="text-xs font-medium text-slate-500">Resolved</p>
              <p className="mt-1 text-2xl font-semibold text-emerald-700 font-mono tabular-nums">
                {counts.resolved}
              </p>
            </div>
          </section>

          {/* Search & Filter Toolbar */}
          <section
            aria-label="Search and filters"
            className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row items-stretch md:items-center gap-3"
          >
            <div className="relative flex-1 min-w-0">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search issues by title..."
                aria-label="Search issues by title"
                className="w-full h-10 pl-10 pr-9 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-slate-900"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => setSearchInput('')}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap sm:flex-nowrap items-center gap-3">
              <div className="flex items-center gap-2 flex-1 sm:flex-initial">
                <label htmlFor="filter-status" className="text-xs font-medium text-slate-500 whitespace-nowrap">
                  Status
                </label>
                <select
                  id="filter-status"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="h-10 px-3 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900 cursor-pointer"
                >
                  <option value="All">All Statuses</option>
                  {STATUS_OPTIONS.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2 flex-1 sm:flex-initial">
                <label htmlFor="filter-priority" className="text-xs font-medium text-slate-500 whitespace-nowrap">
                  Priority
                </label>
                <select
                  id="filter-priority"
                  value={priorityFilter}
                  onChange={(e) => setPriorityFilter(e.target.value)}
                  className="h-10 px-3 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900 cursor-pointer"
                >
                  <option value="All">All Priorities</option>
                  {PRIORITY_OPTIONS.map((priority) => (
                    <option key={priority} value={priority}>
                      {priority}
                    </option>
                  ))}
                </select>
              </div>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="h-10 px-3.5 text-sm font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Reset
                </button>
              )}
            </div>
          </section>

          {/* Error Banner */}
          {fetchError && (
            <div
              role="alert"
              className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-center justify-between gap-4 text-sm text-red-800"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0" aria-hidden="true" />
                <span className="truncate">{fetchError}</span>
              </div>
              <button
                type="button"
                onClick={() => loadIssues()}
                className="px-3 py-1.5 text-xs font-medium bg-white border border-red-200 rounded-md hover:bg-red-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Retry
              </button>
            </div>
          )}

          {/* Issue List Container */}
          <section
            aria-label="Issue list"
            className="bg-white border border-slate-200 rounded-xl overflow-hidden"
          >
            {isLoading ? (
              <div className="divide-y divide-slate-200" aria-busy="true" aria-label="Loading issues">
                {[1, 2, 3, 4].map((row) => (
                  <div key={row} className="p-4 sm:px-6 flex items-center justify-between gap-4">
                    <div className="space-y-2 flex-1">
                      <div className="h-4 w-56 bg-slate-200 rounded animate-pulse" />
                      <div className="h-3 w-80 max-w-full bg-slate-100 rounded animate-pulse" />
                    </div>
                    <div className="h-4 w-24 bg-slate-100 rounded animate-pulse hidden sm:block" />
                    <div className="h-8 w-20 bg-slate-100 rounded animate-pulse" />
                  </div>
                ))}
              </div>
            ) : issues.length === 0 ? (
              <div className="py-16 px-6 text-center max-w-md mx-auto">
                <h3 className="text-base font-semibold text-slate-900">
                  {hasActiveFilters ? 'No matching issues found' : 'No issues tracked yet'}
                </h3>
                <p className="text-sm text-slate-500 mt-1.5">
                  {hasActiveFilters
                    ? 'Try adjusting your search query or status and priority filters.'
                    : 'Create your first issue to begin organizing tasks and tracking progress.'}
                </p>
                <div className="mt-5">
                  {hasActiveFilters ? (
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="h-10 px-4 border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-sm font-medium rounded-lg transition-colors cursor-pointer"
                    >
                      Clear filters
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={openCreateModal}
                      className="h-10 px-4 bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium rounded-lg transition-colors inline-flex items-center gap-2 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" aria-hidden="true" />
                      <span>Create first issue</span>
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                      <th className="py-3 px-4 sm:px-6">Issue</th>
                      <th className="py-3 px-4 whitespace-nowrap">Status</th>
                      <th className="py-3 px-4 whitespace-nowrap">Priority</th>
                      <th className="py-3 px-4 whitespace-nowrap hidden md:table-cell">Created</th>
                      <th className="py-3 px-4 sm:px-6 text-right whitespace-nowrap">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-sm">
                    {issues.map((issue) => {
                      const statusInfo = STATUS_META[issue.status] || STATUS_META.Open;
                      const priorityInfo = PRIORITY_META[issue.priority] || PRIORITY_META.Medium;
                      const StatusIcon = statusInfo.icon;
                      const PriorityIcon = priorityInfo.icon;

                      return (
                        <tr
                          key={issue.id}
                          className="hover:bg-slate-50/80 transition-colors align-middle"
                        >
                          <td className="py-3.5 px-4 sm:px-6 max-w-md">
                            <p className="font-medium text-slate-900 truncate">
                              {issue.title}
                            </p>
                            <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">
                              {issue.description}
                            </p>
                          </td>

                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span className={`inline-flex items-center gap-1.5 font-medium ${statusInfo.textClass}`}>
                              <StatusIcon className={`w-3.5 h-3.5 ${statusInfo.iconClass}`} aria-hidden="true" />
                              <span>{statusInfo.label}</span>
                            </span>
                          </td>

                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span className={`inline-flex items-center gap-1.5 font-medium ${priorityInfo.textClass}`}>
                              <PriorityIcon className={`w-3.5 h-3.5 ${priorityInfo.iconClass}`} aria-hidden="true" />
                              <span>{priorityInfo.label}</span>
                            </span>
                          </td>

                          <td className="py-3.5 px-4 whitespace-nowrap hidden md:table-cell font-mono text-xs text-slate-500 tabular-nums">
                            {formatDate(issue.createdAt)}
                          </td>

                          <td className="py-3.5 px-4 sm:px-6 text-right whitespace-nowrap">
                            <div className="inline-flex items-center justify-end gap-1">
                              <button
                                type="button"
                                onClick={() => openEditModal(issue)}
                                aria-label={`Edit ${issue.title}`}
                                className="h-9 w-9 inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
                              >
                                <Pencil className="w-4 h-4" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => openDeleteDialog(issue)}
                                aria-label={`Delete ${issue.title}`}
                                className="h-9 w-9 inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-red-700 hover:bg-red-50 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
                              >
                                <Trash2 className="w-4 h-4" aria-hidden="true" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </main>
      </div>

      {/* Create / Edit Issue Modal */}
      {isFormModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40"
          onClick={closeFormModal}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="issue-modal-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 id="issue-modal-title" className="text-lg font-semibold text-slate-900">
                {editingIssue ? 'Edit Issue' : 'Create New Issue'}
              </h2>
              <button
                type="button"
                onClick={closeFormModal}
                disabled={isSaving}
                aria-label="Close modal"
                className="h-8 w-8 flex items-center justify-center rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSaveIssue} noValidate className="p-6 space-y-4">
              {formError && (
                <div
                  role="alert"
                  className="p-3 rounded-lg border border-red-200 bg-red-50 text-red-800 text-sm flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-red-600" aria-hidden="true" />
                  <span>{formError}</span>
                </div>
              )}

              <div>
                <label htmlFor="issue-title" className="block text-sm font-medium text-slate-700 mb-1.5">
                  Title
                </label>
                <input
                  id="issue-title"
                  type="text"
                  required
                  maxLength={150}
                  value={formState.title}
                  onChange={(e) => setFormState((prev) => ({ ...prev, title: e.target.value }))}
                  placeholder="Short summary of the issue"
                  className="w-full h-10 px-3.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-slate-900"
                />
              </div>

              <div>
                <label htmlFor="issue-description" className="block text-sm font-medium text-slate-700 mb-1.5">
                  Description
                </label>
                <textarea
                  id="issue-description"
                  rows={4}
                  required
                  maxLength={5000}
                  value={formState.description}
                  onChange={(e) => setFormState((prev) => ({ ...prev, description: e.target.value }))}
                  placeholder="Steps to reproduce, context, or expected behavior..."
                  className="w-full p-3.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-slate-900 resize-y"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="issue-priority" className="block text-sm font-medium text-slate-700 mb-1.5">
                    Priority
                  </label>
                  <select
                    id="issue-priority"
                    value={formState.priority}
                    onChange={(e) => setFormState((prev) => ({ ...prev, priority: e.target.value }))}
                    className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-slate-900 cursor-pointer"
                  >
                    {PRIORITY_OPTIONS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="issue-status" className="block text-sm font-medium text-slate-700 mb-1.5">
                    Status
                  </label>
                  <select
                    id="issue-status"
                    value={formState.status}
                    onChange={(e) => setFormState((prev) => ({ ...prev, status: e.target.value }))}
                    className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-slate-900 cursor-pointer"
                  >
                    {STATUS_OPTIONS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={closeFormModal}
                  disabled={isSaving}
                  className="h-10 px-4 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-medium rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="h-10 px-5 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 text-white text-sm font-medium rounded-lg transition-colors cursor-pointer disabled:cursor-not-allowed"
                >
                  {isSaving
                    ? 'Saving...'
                    : editingIssue
                      ? 'Save Changes'
                      : 'Create Issue'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      {deletingIssue && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40"
          onClick={closeDeleteDialog}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-dialog-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white border border-slate-200 rounded-xl shadow-xl p-6 space-y-4"
          >
            <div>
              <h2 id="delete-dialog-title" className="text-lg font-semibold text-slate-900">
                Delete Issue
              </h2>
              <p className="text-sm text-slate-600 mt-1.5">
                Are you sure you want to permanently delete{' '}
                <span className="font-medium text-slate-900">“{deletingIssue.title}”</span>? This
                action cannot be undone.
              </p>
            </div>

            {deleteError && (
              <div
                role="alert"
                className="p-3 rounded-lg border border-red-200 bg-red-50 text-red-800 text-sm"
              >
                {deleteError}
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-1">
              <button
                type="button"
                onClick={closeDeleteDialog}
                disabled={isDeleting}
                className="h-10 px-4 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-medium rounded-lg transition-colors cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={isDeleting}
                className="h-10 px-4 bg-red-600 hover:bg-red-700 disabled:bg-red-400 text-white text-sm font-medium rounded-lg transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                {isDeleting ? 'Deleting...' : 'Delete Issue'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
