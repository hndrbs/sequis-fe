import { apiFetch } from './auth'

export const APPLICATION_STATUSES = [
  'Submitted',
  'Underwriting',
  'Approved',
  'Rejected',
] as const

export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number]

export const APPLICATION_SORTS = ['CreatedAtDesc', 'CreatedAtAsc'] as const

export type ApplicationSort = (typeof APPLICATION_SORTS)[number]

export interface Application {
  id: string
  applicationNumber: string
  customerName: string
  productCode: string
  premium: number
  status: ApplicationStatus
  createdAt: string
}

export interface ApplicationPagination {
  page: number
  pageSize: number
  totalItems: number
  totalPages: number
  status: string | null
  sort: string
}

export interface ApplicationListResult {
  items: Array<Application>
  pagination: ApplicationPagination
}

export interface GetApplicationsParams {
  page: number
  pageSize: number
  status?: ApplicationStatus
  sort: ApplicationSort
}

export interface DashboardSummary {
  total: number
  submitted: number
  underwriting: number
  approved: number
  rejected: number
}

interface ApplicationListEnvelope {
  data?: Array<Application>
  pagination?: Partial<ApplicationPagination>
}

interface ApplicationSummaryEnvelope {
  data?: {
    totalCount?: unknown
    approvedCount?: unknown
    submittedCount?: unknown
    rejectedCount?: unknown
    underwritingCount?: unknown
  }
}

function toFiniteNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

export async function getApplications(
  params: GetApplicationsParams,
): Promise<ApplicationListResult> {
  const search = new URLSearchParams({
    page: String(params.page),
    pageSize: String(params.pageSize),
    sort: params.sort,
  })
  if (params.status) {
    search.set('status', params.status)
  }

  const payload = await apiFetch<ApplicationListEnvelope | null>(
    `/api/applications?${search.toString()}`,
  )

  const items = Array.isArray(payload?.data) ? payload.data : []
  const rawPagination = payload?.pagination
  const totalItems = toFiniteNumber(rawPagination?.totalItems, items.length)
  const pageSize = toFiniteNumber(rawPagination?.pageSize, params.pageSize)
  const totalPages = toFiniteNumber(
    rawPagination?.totalPages,
    totalItems === 0 ? 0 : Math.ceil(totalItems / pageSize),
  )

  return {
    items,
    pagination: {
      page: toFiniteNumber(rawPagination?.page, params.page),
      pageSize,
      totalItems,
      totalPages,
      status: rawPagination?.status ?? params.status ?? null,
      sort: rawPagination?.sort ?? params.sort,
    },
  }
}

export async function getDashboardSummary(): Promise<DashboardSummary> {
  const payload = await apiFetch<ApplicationSummaryEnvelope | null>(
    '/api/applications/summary',
  )
  const data = payload?.data

  const total = toFiniteNumber(data?.totalCount, 0)
  const submitted = toFiniteNumber(data?.submittedCount, 0)
  const approved = toFiniteNumber(data?.approvedCount, 0)
  const rejected = toFiniteNumber(data?.rejectedCount, 0)

  // The summary endpoint currently omits the underwriting count, so derive it
  // from the remaining statuses unless the API starts returning it directly.
  const underwriting =
    typeof data?.underwritingCount === 'number' &&
    Number.isFinite(data.underwritingCount)
      ? data.underwritingCount
      : Math.max(0, total - submitted - approved - rejected)

  return { total, submitted, underwriting, approved, rejected }
}
