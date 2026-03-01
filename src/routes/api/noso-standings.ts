import { createFileRoute } from '@tanstack/react-router'
import { getNosoStandings } from '#/lib/noso'

export const Route = createFileRoute('/api/noso-standings')({
  server: {
    handlers: {
      GET: async ({ request }: { request: Request }) => {
        try {
          const url = new URL(request.url)
          const competitionId = url.searchParams.get('competitionId') ?? undefined
          const division = url.searchParams.get('division') ?? undefined

          const standings = await getNosoStandings({
            competitionId,
            division,
          })

          return Response.json(standings, {
            headers: {
              'Cache-Control': 'no-store',
            },
          })
        } catch (error) {
          const message =
            error instanceof Error
              ? error.message
              : 'Failed to fetch NOSO standings.'

          return Response.json(
            {
              message,
            },
            {
              status: 500,
              headers: {
                'Cache-Control': 'no-store',
              },
            },
          )
        }
      },
    },
  },
})
