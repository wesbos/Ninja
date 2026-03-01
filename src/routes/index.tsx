import { createFileRoute } from '@tanstack/react-router'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

export const Route = createFileRoute('/')({ component: App })

type EventOption = {
  id: string
  label: string
}

type StandingsRow = {
  id: string
  values: string[]
}

type StandingsResponse = {
  events: EventOption[]
  selectedCompetitionId: string
  selectedCompetitionName: string
  competitionTitle: string
  categories: string[]
  selectedDivision: string
  leaderboardName: string
  columns: string[]
  rows: StandingsRow[]
  sourceUrl: string
  lastUpdated: string
  refreshIntervalSeconds: number
}

const FALLBACK_REFRESH_SECONDS = 10

function App() {
  const [selectedCompetitionId, setSelectedCompetitionId] = useState('')
  const [selectedDivision, setSelectedDivision] = useState('')
  const [data, setData] = useState<StandingsResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const requestIdRef = useRef(0)

  const refreshSeconds = data?.refreshIntervalSeconds ?? FALLBACK_REFRESH_SECONDS
  const selectedCompetitionValue =
    selectedCompetitionId || data?.selectedCompetitionId || ''
  const selectedDivisionValue = selectedDivision || data?.selectedDivision || ''

  const fetchStandings = useCallback(
    async ({ silent = false }: { silent?: boolean } = {}) => {
      const requestId = ++requestIdRef.current

      if (silent) {
        setIsRefreshing(true)
      } else {
        setIsLoading(true)
      }

      try {
        const searchParams = new URLSearchParams()
        if (selectedCompetitionId) {
          searchParams.set('competitionId', selectedCompetitionId)
        }
        if (selectedDivision) {
          searchParams.set('division', selectedDivision)
        }

        const queryString = searchParams.toString()
        const response = await fetch(
          queryString
            ? `/api/noso-standings?${queryString}`
            : '/api/noso-standings',
        )
        if (!response.ok) {
          throw new Error(`Request failed with status ${response.status}`)
        }

        const payload = (await response.json()) as StandingsResponse | {
          message?: string
        }

        if ('message' in payload) {
          throw new Error(payload.message ?? 'Failed to load standings.')
        }

        if (requestId !== requestIdRef.current) {
          return
        }

        setData(payload)
        setError(null)
      } catch (fetchError) {
        if (requestId !== requestIdRef.current) {
          return
        }

        const message =
          fetchError instanceof Error
            ? fetchError.message
            : 'Unable to load standings right now.'
        setError(message)
      } finally {
        if (requestId === requestIdRef.current) {
          setIsLoading(false)
          setIsRefreshing(false)
        }
      }
    },
    [selectedCompetitionId, selectedDivision],
  )

  useEffect(() => {
    void fetchStandings()
  }, [fetchStandings])

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      void fetchStandings({ silent: true })
    }, refreshSeconds * 1000)

    return () => {
      window.clearInterval(intervalId)
    }
  }, [fetchStandings, refreshSeconds])

  const lastUpdatedLabel = useMemo(() => {
    if (!data?.lastUpdated) {
      return '—'
    }

    const date = new Date(data.lastUpdated)
    return date.toLocaleTimeString([], {
      hour: 'numeric',
      minute: '2-digit',
      second: '2-digit',
    })
  }, [data?.lastUpdated])

  return (
    <main className="page-wrap px-4 pb-10 pt-12">
      <section className="island-shell rise-in relative overflow-hidden rounded-[2rem] px-6 py-8 sm:px-10">
        <div className="pointer-events-none absolute -left-20 -top-24 h-56 w-56 rounded-full bg-[radial-gradient(circle,rgba(79,184,178,0.32),transparent_66%)]" />
        <div className="pointer-events-none absolute -bottom-20 -right-20 h-56 w-56 rounded-full bg-[radial-gradient(circle,rgba(47,106,74,0.18),transparent_66%)]" />

        <div className="relative z-10">
          <p className="island-kicker mb-2">NOSO live standings</p>
          <h1 className="display-title mb-3 text-3xl leading-tight font-bold tracking-tight text-[var(--sea-ink)] sm:text-5xl">
            Steel Peak Dashboard
          </h1>
          <p className="mb-6 max-w-3xl text-sm text-[var(--sea-ink-soft)] sm:text-base">
            Scraped from the official NinjaWorks embed and auto-refreshing every{' '}
            {refreshSeconds} seconds.
          </p>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[1fr_280px_auto]">
            <label className="flex flex-col gap-1.5 text-sm font-semibold text-[var(--sea-ink)]">
              Event
              <select
                className="rounded-xl border border-[var(--line)] bg-[var(--surface-strong)] px-3 py-2 text-sm font-medium text-[var(--sea-ink)] outline-none ring-[rgba(79,184,178,0.3)] transition focus:ring-2"
                value={selectedCompetitionValue}
                onChange={(event) => {
                  setSelectedCompetitionId(event.target.value)
                  setSelectedDivision('')
                }}
              >
                {(data?.events ?? []).map((eventOption) => (
                  <option key={eventOption.id} value={eventOption.id}>
                    {eventOption.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1.5 text-sm font-semibold text-[var(--sea-ink)]">
              Category
              <select
                className="rounded-xl border border-[var(--line)] bg-[var(--surface-strong)] px-3 py-2 text-sm font-medium text-[var(--sea-ink)] outline-none ring-[rgba(79,184,178,0.3)] transition focus:ring-2"
                value={selectedDivisionValue}
                onChange={(event) => {
                  setSelectedDivision(event.target.value)
                }}
              >
                {(data?.categories ?? []).map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              className="h-fit self-end rounded-xl border border-[rgba(50,143,151,0.4)] bg-[rgba(79,184,178,0.18)] px-4 py-2 text-sm font-semibold text-[var(--lagoon-deep)] transition hover:-translate-y-0.5 hover:bg-[rgba(79,184,178,0.3)] disabled:cursor-not-allowed disabled:opacity-70"
              onClick={() => {
                void fetchStandings({ silent: true })
              }}
              disabled={isLoading || isRefreshing}
            >
              {isRefreshing ? 'Refreshing...' : 'Refresh now'}
            </button>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-[var(--sea-ink-soft)]">
            <p className="m-0">
              Last updated: <strong>{lastUpdatedLabel}</strong>
            </p>
            <p className="m-0">
              Mode: <strong>{data?.leaderboardName ?? 'Overall'}</strong>
            </p>
            <p className="m-0">
              Athletes: <strong>{data?.rows.length ?? 0}</strong>
            </p>
          </div>
        </div>
      </section>

      <section className="island-shell mt-6 overflow-hidden rounded-2xl">
        <div className="overflow-x-auto">
          <table className="min-w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-[var(--line)] bg-[rgba(79,184,178,0.08)] text-left text-[var(--sea-ink)]">
                {(data?.columns ?? ['#', 'Name', 'Place Total', 'Time']).map(
                  (columnName) => (
                    <th
                      key={columnName}
                      className="px-3 py-2 text-xs font-bold tracking-wide uppercase sm:px-4"
                    >
                      {columnName}
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {data?.rows.map((row, rowIndex) => (
                <tr
                  key={row.id}
                  className="border-b border-[var(--line)] text-[var(--sea-ink)] odd:bg-[rgba(255,255,255,0.32)]"
                >
                  {row.values.map((value, valueIndex) => (
                    <td
                      key={`${row.id}-${valueIndex.toString()}`}
                      className={`px-3 py-2 align-top sm:px-4 ${
                        rowIndex < 3 && valueIndex === 0
                          ? 'font-bold text-[var(--lagoon-deep)]'
                          : ''
                      }`}
                    >
                      {value}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {!isLoading && !error && (data?.rows.length ?? 0) === 0 ? (
          <p className="m-0 px-4 py-6 text-sm text-[var(--sea-ink-soft)]">
            No standings are available for this event/category right now.
          </p>
        ) : null}
      </section>

      {isLoading ? (
        <p className="mt-4 text-sm text-[var(--sea-ink-soft)]">Loading standings...</p>
      ) : null}

      {error ? (
        <p className="island-shell mt-4 rounded-xl px-4 py-3 text-sm font-semibold text-red-700 dark:text-red-300">
          Unable to refresh standings: {error}
        </p>
      ) : null}

      {data ? (
        <p className="mt-3 text-xs text-[var(--sea-ink-soft)]">
          Source: {data.competitionTitle} via{' '}
          <a href={data.sourceUrl} target="_blank" rel="noreferrer">
            NinjaWorks embed
          </a>
        </p>
      ) : null}
    </main>
  )
}
