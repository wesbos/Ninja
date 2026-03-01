import * as cheerio from 'cheerio'

const EMBED_URL = 'https://timing.ninjaworks.com/embed/101/20749/1377/'
const RESULTS_REFERER = 'https://ninjaobstaclesportsontario.ca/results/'
const DEFAULT_DIVISION = '9U Female'

export type NosoEventOption = {
  id: string
  label: string
}

export type NosoStandingRow = {
  id: string
  values: string[]
}

export type NosoStandingsSnapshot = {
  events: NosoEventOption[]
  selectedCompetitionId: string
  selectedCompetitionName: string
  competitionTitle: string
  categories: string[]
  selectedDivision: string
  leaderboardName: string
  columns: string[]
  rows: NosoStandingRow[]
  sourceUrl: string
  lastUpdated: string
  refreshIntervalSeconds: number
}

type QueryParams = {
  competitionId?: string
  division?: string
}

type ParsedCompetitionPage = {
  title: string
  categories: string[]
  activeDivision: string
  activeLeaderboardId: string
  activeLeaderboardName: string
  columns: string[]
  rows: NosoStandingRow[]
}

function normalizeText(value: string): string {
  return value.replaceAll('\u00a0', ' ').replace(/\s+/g, ' ').trim()
}

function formatHeaderLabel(value: string): string {
  return normalizeText(value.replace(/([a-z])([A-Z])/g, '$1 $2'))
}

function parseQueryParam(
  href: string | undefined,
  param: 'competition_id' | 'division' | 'lb_gm_id',
): string {
  if (!href) {
    return ''
  }

  try {
    const url = new URL(href, EMBED_URL)
    return normalizeText(url.searchParams.get(param) ?? '')
  } catch {
    return ''
  }
}

function chooseDefaultEvent(events: NosoEventOption[]): NosoEventOption {
  const steelPeak = events.find((event) => {
    const label = event.label.toLowerCase()
    return (
      label.includes('steel peak ninja') &&
      label.includes('feb 28') &&
      label.includes('mar 1')
    )
  })

  return steelPeak ?? events[0]
}

function resolveDesiredDivision(
  requestedDivision: string | undefined,
  categories: string[],
  activeDivision: string,
): string {
  if (requestedDivision && categories.includes(requestedDivision)) {
    return requestedDivision
  }

  if (categories.includes(DEFAULT_DIVISION)) {
    return DEFAULT_DIVISION
  }

  if (activeDivision && categories.includes(activeDivision)) {
    return activeDivision
  }

  return categories[0] ?? ''
}

async function fetchEmbedPage(query: Record<string, string | undefined> = {}) {
  const searchParams = new URLSearchParams()
  Object.entries(query).forEach(([key, value]) => {
    if (value) {
      searchParams.set(key, value)
    }
  })

  const url = new URL(EMBED_URL)
  if (searchParams.size > 0) {
    url.search = searchParams.toString()
  }

  const response = await fetch(url, {
    headers: {
      referer: RESULTS_REFERER,
      'accept-language': 'en-US,en;q=0.9',
      'user-agent':
        'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36',
    },
  })

  if (!response.ok) {
    throw new Error(`NinjaWorks request failed with status ${response.status}.`)
  }

  const html = await response.text()
  if (html.includes('Not Authorized')) {
    throw new Error('NinjaWorks rejected the request as not authorized.')
  }

  return {
    html,
    sourceUrl: url.toString(),
  }
}

function parseEvents(html: string): NosoEventOption[] {
  const $ = cheerio.load(html)
  const seen = new Set<string>()
  const events: NosoEventOption[] = []

  $('table tbody a[href*="competition_id="]').each((_, link) => {
    const href = $(link).attr('href')
    const id = parseQueryParam(href, 'competition_id')
    if (!id || seen.has(id)) {
      return
    }

    const label = normalizeText($(link).text())
    if (!label) {
      return
    }

    seen.add(id)
    events.push({
      id,
      label,
    })
  })

  return events
}

function parseCompetitionPage(html: string): ParsedCompetitionPage {
  const $ = cheerio.load(html)

  const title =
    normalizeText($('.page-header h1').first().text()) || 'NOSO Live Results'

  let activeLeaderboardId = ''
  let activeLeaderboardName = ''

  $('li.active a[href*="lb_gm_id="]').each((_, link) => {
    const anchor = $(link)
    if (anchor.find('large').length === 0) {
      return
    }

    if (!activeLeaderboardId) {
      activeLeaderboardId = parseQueryParam(anchor.attr('href'), 'lb_gm_id')
      activeLeaderboardName = normalizeText(anchor.text())
    }
  })

  if (!activeLeaderboardId) {
    $('a[href*="lb_gm_id="] large').each((_, textNode) => {
      if (activeLeaderboardId) {
        return
      }

      const anchor = $(textNode).closest('a')
      activeLeaderboardId = parseQueryParam(anchor.attr('href'), 'lb_gm_id')
      activeLeaderboardName = normalizeText($(textNode).text())
    })
  }

  const categories: string[] = []
  $('a[href*="division="]').each((_, link) => {
    const anchor = $(link)
    if (anchor.find('large').length > 0) {
      return
    }

    const division = parseQueryParam(anchor.attr('href'), 'division')
    if (!division || categories.includes(division)) {
      return
    }

    categories.push(division)
  })

  let activeDivision = ''
  $('li.active a[href*="division="]').each((_, link) => {
    const anchor = $(link)
    if (anchor.find('large').length > 0 || activeDivision) {
      return
    }

    activeDivision = parseQueryParam(anchor.attr('href'), 'division')
  })

  if (!activeDivision) {
    activeDivision = categories[0] ?? ''
  }

  const table = $('table.table').first()
  const headerCells = table
    .find('thead tr')
    .first()
    .find('th')
    .toArray()
    .map((cell) => normalizeText($(cell).text()))

  const columnIndices = headerCells.reduce<number[]>((indices, header, index) => {
    if (header) {
      indices.push(index)
    }
    return indices
  }, [])

  const columns = columnIndices.map((index) =>
    formatHeaderLabel(headerCells[index]),
  )
  const rows: NosoStandingRow[] = []

  table.find('tbody tr').each((rowIndex, row) => {
    const rowElement = $(row)
    const className = rowElement.attr('class') ?? ''

    if (className.includes('collapse')) {
      return
    }

    const cells = rowElement
      .find('td')
      .toArray()
      .map((cell) => normalizeText($(cell).text()))

    if (cells.length === 0) {
      return
    }

    const rankText = cells[0] ?? ''
    if (!/^\d+$/.test(rankText)) {
      return
    }

    const values = columnIndices.map((columnIndex) => {
      const value = cells[columnIndex] ?? ''
      return value || '—'
    })

    rows.push({
      id: `${values[0]}-${values[1] ?? rowIndex.toString()}`,
      values,
    })
  })

  return {
    title,
    categories,
    activeDivision,
    activeLeaderboardId,
    activeLeaderboardName: activeLeaderboardName || 'Overall',
    columns,
    rows,
  }
}

export async function getNosoStandings(
  params: QueryParams = {},
): Promise<NosoStandingsSnapshot> {
  const listingPage = await fetchEmbedPage()
  const events = parseEvents(listingPage.html)

  if (events.length === 0) {
    throw new Error('No NOSO competitions were found in the embedded source.')
  }

  const selectedEvent =
    events.find((event) => event.id === params.competitionId) ??
    chooseDefaultEvent(events)

  const initialCompetitionPage = await fetchEmbedPage({
    competition_id: selectedEvent.id,
  })
  const initialParsed = parseCompetitionPage(initialCompetitionPage.html)

  const desiredDivision = resolveDesiredDivision(
    params.division,
    initialParsed.categories,
    initialParsed.activeDivision,
  )

  let parsed = initialParsed
  let sourceUrl = initialCompetitionPage.sourceUrl

  if (desiredDivision && desiredDivision !== initialParsed.activeDivision) {
    const filteredCompetitionPage = await fetchEmbedPage({
      competition_id: selectedEvent.id,
      lb_gm_id: initialParsed.activeLeaderboardId,
      division: desiredDivision,
    })

    parsed = parseCompetitionPage(filteredCompetitionPage.html)
    sourceUrl = filteredCompetitionPage.sourceUrl
  }

  return {
    events,
    selectedCompetitionId: selectedEvent.id,
    selectedCompetitionName: selectedEvent.label,
    competitionTitle: parsed.title,
    categories: parsed.categories,
    selectedDivision: parsed.activeDivision || desiredDivision,
    leaderboardName: parsed.activeLeaderboardName,
    columns: parsed.columns,
    rows: parsed.rows,
    sourceUrl,
    lastUpdated: new Date().toISOString(),
    refreshIntervalSeconds: 10,
  }
}
