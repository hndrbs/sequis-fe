import { useState } from 'react'
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { Link, useNavigate } from '@tanstack/react-router'

import { ApiError, getSession, logout } from '#/lib/auth'
import {
  APPLICATION_STATUSES,
  getApplications,
  getDashboardSummary,
} from '#/lib/applications'
import type {
  Application,
  ApplicationSort,
  ApplicationStatus,
  DashboardSummary,
} from '#/lib/applications'

interface SummaryCard {
  key: keyof DashboardSummary
  label: string
  testId: string
  valueClassName: string
  accentClassName: string
}

const summaryCards: Array<SummaryCard> = [
  {
    key: 'total',
    label: 'Total Applications',
    testId: 'dashboard-total',
    valueClassName: 'text-base-content',
    accentClassName: 'border-t-primary',
  },
  {
    key: 'submitted',
    label: 'Submitted',
    testId: 'dashboard-submitted',
    valueClassName: 'text-info',
    accentClassName: 'border-t-info',
  },
  {
    key: 'underwriting',
    label: 'Underwriting',
    testId: 'dashboard-underwriting',
    valueClassName: 'text-warning',
    accentClassName: 'border-t-warning',
  },
  {
    key: 'approved',
    label: 'Approved',
    testId: 'dashboard-approved',
    valueClassName: 'text-success',
    accentClassName: 'border-t-success',
  },
  {
    key: 'rejected',
    label: 'Rejected',
    testId: 'dashboard-rejected',
    valueClassName: 'text-error',
    accentClassName: 'border-t-error',
  },
]

const emptySummary: DashboardSummary = {
  total: 0,
  submitted: 0,
  underwriting: 0,
  approved: 0,
  rejected: 0,
}

const PAGE_SIZE_OPTIONS = [10, 20, 50]

const statusBadgeClassName: Partial<Record<ApplicationStatus, string>> = {
  Submitted: 'badge-info',
  Underwriting: 'badge-warning',
  Approved: 'badge-success',
  Rejected: 'badge-error',
}

function SummaryCardView({
  card,
  value,
  isLoading,
}: {
  card: SummaryCard
  value: number
  isLoading: boolean
}) {
  return (
    <div
      className={`stat rounded-box border border-base-300 border-t-4 bg-base-100 shadow-sm ${card.accentClassName}`}
      data-testid={card.testId}
    >
      <div className="stat-title">{card.label}</div>
      {isLoading ? (
        <div aria-hidden="true" className="skeleton mt-1 h-9 w-16" />
      ) : (
        <div
          className={`stat-value ${card.valueClassName}`}
          data-testid={`${card.testId}-value`}
        >
          {value.toLocaleString()}
        </div>
      )}
    </div>
  )
}

function formatPremium(premium: number): string {
  if (!Number.isFinite(premium)) {
    return String(premium)
  }
  return premium.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

function formatDate(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return value
  }
  return date.toLocaleString()
}

function ApplicationStatusBadge({ status }: { status: string }) {
  const badgeClassName =
    statusBadgeClassName[status as ApplicationStatus] ?? 'badge-ghost'

  return (
    <span className={`badge badge-sm ${badgeClassName}`}>{status}</span>
  )
}

function ApplicationRows({ items }: { items: Array<Application> }) {
  return (
    <>
      {items.map((application) => (
        <tr key={application.id} data-testid="application-row" className="hover">
          <td className="font-medium whitespace-nowrap">
            {application.applicationNumber}
          </td>
          <td>{application.customerName}</td>
          <td className="whitespace-nowrap">{application.productCode}</td>
          <td className="text-right tabular-nums">
            {formatPremium(application.premium)}
          </td>
          <td>
            <ApplicationStatusBadge status={application.status} />
          </td>
          <td className="whitespace-nowrap">
            {formatDate(application.createdAt)}
          </td>
        </tr>
      ))}
    </>
  )
}

export function DashboardPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const session = getSession()

  const logoutMutation = useMutation({
    mutationFn: logout,
    onSuccess: async () => {
      queryClient.clear()
      await navigate({ to: '/login' })
    },
  })

  const summaryQuery = useQuery({
    queryKey: ['dashboard', 'summary'],
    queryFn: getDashboardSummary,
    staleTime: 15_000,
    retry: false,
  })

  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [statusFilter, setStatusFilter] = useState<ApplicationStatus | ''>('')
  const [sort, setSort] = useState<ApplicationSort>('CreatedAtDesc')

  const applicationsQuery = useQuery({
    queryKey: [
      'applications',
      { page, pageSize, status: statusFilter, sort },
    ],
    queryFn: () =>
      getApplications({
        page,
        pageSize,
        sort,
        status: statusFilter || undefined,
      }),
    placeholderData: keepPreviousData,
    retry: false,
  })

  const summary = summaryQuery.data ?? emptySummary
  const summaryAuthError =
    summaryQuery.error instanceof ApiError && summaryQuery.error.status === 401

  const applications = applicationsQuery.data?.items ?? []
  const pagination = applicationsQuery.data?.pagination
  const currentPage = pagination?.page ?? page
  const effectivePageSize = pagination?.pageSize ?? pageSize
  const totalItems = pagination?.totalItems ?? 0
  const totalPages = pagination?.totalPages ?? 0
  const firstRecord =
    totalItems === 0 ? 0 : (currentPage - 1) * effectivePageSize + 1
  const lastRecord = Math.min(currentPage * effectivePageSize, totalItems)
  const applicationsAuthError =
    applicationsQuery.error instanceof ApiError &&
    applicationsQuery.error.status === 401

  const pageNumbers = Array.from({ length: totalPages }, (_, index) => index + 1)

  const handleStatusChange = (value: string) => {
    setStatusFilter(value as ApplicationStatus | '')
    setPage(1)
  }

  const handlePageSizeChange = (value: string) => {
    setPageSize(Number(value))
    setPage(1)
  }

  const toggleSort = () => {
    setSort((current) =>
      current === 'CreatedAtDesc' ? 'CreatedAtAsc' : 'CreatedAtDesc',
    )
    setPage(1)
  }

  const isRefreshing =
    summaryQuery.isFetching || applicationsQuery.isFetching

  return (
    <main className="min-h-screen bg-base-200 px-4 py-10">
      <div className="mx-auto max-w-6xl">
        <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold">Application Dashboard</h1>
            <p className="mt-1 text-sm opacity-70">
              Summary of insurance applications.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {session?.user?.userName && (
              <span className="mr-2 text-sm opacity-70">
                Signed in as{' '}
                <span className="font-medium">
                  {session.user.userName}
                </span>
              </span>
            )}
            <button
              type="button"
              onClick={() => {
                void summaryQuery.refetch()
                void applicationsQuery.refetch()
              }}
              disabled={isRefreshing}
              className="btn btn-outline btn-sm"
            >
              {isRefreshing && (
                <span className="loading loading-spinner loading-xs" />
              )}
              {isRefreshing ? 'Refreshing…' : 'Refresh'}
            </button>
            <button
              type="button"
              data-testid="logout-button"
              onClick={() => logoutMutation.mutate()}
              disabled={logoutMutation.isPending}
              className="btn btn-outline btn-error btn-sm"
            >
              {logoutMutation.isPending && (
                <span className="loading loading-spinner loading-xs" />
              )}
              {logoutMutation.isPending ? 'Logging out…' : 'Logout'}
            </button>
          </div>
        </header>

        {summaryQuery.isError && (
          <div role="alert" className="alert alert-error mb-6 text-sm">
            <span>
              {summaryQuery.error instanceof Error
                ? summaryQuery.error.message
                : 'Failed to load dashboard summary.'}
            </span>
            {summaryAuthError ? (
              <Link to="/login" className="btn btn-sm">
                Sign in again
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => void summaryQuery.refetch()}
                className="btn btn-sm"
              >
                Try again
              </button>
            )}
          </div>
        )}

        <section
          aria-label="Application summary"
          aria-busy={summaryQuery.isPending}
          className="space-y-4"
        >
          {summaryQuery.isPending && (
            <p
              role="status"
              data-testid="summary-loading"
              className="flex items-center gap-2 text-sm opacity-70"
            >
              <span className="loading loading-spinner loading-sm" />
              Loading dashboard summary…
            </p>
          )}

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {summaryCards.map((card) => (
              <SummaryCardView
                key={card.key}
                card={card}
                value={summary[card.key]}
                isLoading={summaryQuery.isPending}
              />
            ))}
          </div>

          {!summaryQuery.isPending &&
            !summaryQuery.isError &&
            summary.total === 0 && (
              <p className="text-center text-sm opacity-70">
                No applications yet. Summary counts are zero.
              </p>
            )}
        </section>

        <section
          aria-label="Applications"
          className="card mt-10 bg-base-100 shadow-sm"
        >
          <div className="card-body gap-0 p-0">
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-base-300 p-4">
              <div>
                <h2 className="card-title text-lg">Applications</h2>
                <p className="mt-0.5 text-sm opacity-70">
                  Browse, filter, and sort insurance applications.
                </p>
              </div>

              <div className="flex flex-wrap items-end gap-3">
                <label className="flex flex-col gap-1">
                  <span className="text-xs font-medium opacity-70">Status</span>
                  <select
                    data-testid="status-filter"
                    className="select select-sm"
                    value={statusFilter}
                    onChange={(event) => handleStatusChange(event.target.value)}
                  >
                    <option value="">All statuses</option>
                    {APPLICATION_STATUSES.map((status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1">
                  <span className="text-xs font-medium opacity-70">
                    Page size
                  </span>
                  <select
                    data-testid="page-size-select"
                    className="select select-sm"
                    value={pageSize}
                    onChange={(event) =>
                      handlePageSizeChange(event.target.value)
                    }
                  >
                    {PAGE_SIZE_OPTIONS.map((size) => (
                      <option key={size} value={size}>
                        {size}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>

            {applicationsQuery.isError && (
              <div
                role="alert"
                className="alert alert-error m-4 mb-0 text-sm"
              >
                <span>
                  {applicationsQuery.error instanceof Error
                    ? applicationsQuery.error.message
                    : 'Failed to load applications.'}
                </span>
                {applicationsAuthError ? (
                  <Link to="/login" className="btn btn-sm">
                    Sign in again
                  </Link>
                ) : (
                  <button
                    type="button"
                    onClick={() => void applicationsQuery.refetch()}
                    className="btn btn-sm"
                  >
                    Try again
                  </button>
                )}
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="table table-zebra">
                <thead>
                  <tr>
                    <th scope="col">Application Number</th>
                    <th scope="col">Customer Name</th>
                    <th scope="col">Product Code</th>
                    <th scope="col" className="text-right">
                      Premium
                    </th>
                    <th scope="col">Status</th>
                    <th
                      scope="col"
                      aria-sort={
                        sort === 'CreatedAtDesc' ? 'descending' : 'ascending'
                      }
                    >
                      <button
                        type="button"
                        data-testid="sort-created-date"
                        onClick={toggleSort}
                        title={
                          sort === 'CreatedAtDesc'
                            ? 'Sorted newest first, click to sort oldest first'
                            : 'Sorted oldest first, click to sort newest first'
                        }
                        className="inline-flex items-center gap-1 font-semibold transition hover:text-primary"
                      >
                        Created Date
                        <span aria-hidden="true">
                          {sort === 'CreatedAtDesc' ? '↓' : '↑'}
                        </span>
                      </button>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {applicationsQuery.isPending && (
                    <tr>
                      <td colSpan={6} className="py-10 text-center">
                        <span
                          role="status"
                          data-testid="applications-loading"
                          className="inline-flex items-center gap-2 opacity-70"
                        >
                          <span className="loading loading-spinner loading-sm" />
                          Loading applications…
                        </span>
                      </td>
                    </tr>
                  )}

                  {!applicationsQuery.isPending &&
                    !applicationsQuery.isError && (
                      <>
                        {applications.length === 0 ? (
                          <tr>
                            <td
                              colSpan={6}
                              data-testid="empty-results"
                              className="py-10 text-center opacity-70"
                            >
                              No applications match the selected filter.
                            </td>
                          </tr>
                        ) : (
                          <ApplicationRows items={applications} />
                        )}
                      </>
                    )}
                </tbody>
              </table>
            </div>

            {applicationsQuery.data && (
              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-base-300 p-4">
                <div className="text-sm">
                  <p>
                    Showing{' '}
                    <span className="font-semibold">
                      {firstRecord}–{lastRecord}
                    </span>{' '}
                    of <span className="font-semibold">{totalItems}</span>{' '}
                    applications
                  </p>
                  <div className="mt-1 flex flex-wrap gap-x-4 text-xs opacity-70">
                    <span data-testid="total-records">
                      Total records: {totalItems}
                    </span>
                    <span data-testid="total-pages">
                      Total pages: {totalPages}
                    </span>
                  </div>
                </div>

                <nav aria-label="Pagination" className="join">
                  <button
                    type="button"
                    data-testid="prev-page"
                    disabled={currentPage <= 1}
                    onClick={() =>
                      setPage((current) => Math.max(1, current - 1))
                    }
                    className="btn join-item btn-sm"
                  >
                    Previous
                  </button>

                  {pageNumbers.map((pageNumber) => (
                    <button
                      key={pageNumber}
                      type="button"
                      data-testid={`page-${pageNumber}`}
                      aria-current={
                        pageNumber === currentPage ? 'page' : undefined
                      }
                      onClick={() => setPage(pageNumber)}
                      className={`btn join-item btn-sm btn-outline ${
                        pageNumber === currentPage ? 'btn-primary' : ''
                      }`}
                    >
                      {pageNumber}
                    </button>
                  ))}

                  <button
                    type="button"
                    data-testid="next-page"
                    disabled={currentPage >= totalPages}
                    onClick={() =>
                      setPage((current) =>
                        Math.min(Math.max(1, totalPages), current + 1),
                      )
                    }
                    className="btn join-item btn-sm"
                  >
                    Next
                  </button>
                </nav>
              </div>
            )}
          </div>
        </section>
      </div>
    </main>
  )
}
