import { z } from 'zod'
import { defineApiHandler, parseQuery } from '../../http/handler'
import { useService } from '../../http/service'

const query = z.object({ includeArchived: z.enum(['true', 'false']).optional() })

export default defineApiHandler(async (event) => {
  const { includeArchived } = parseQuery(event, query)
  return (await useService()).listBoards(includeArchived === 'true')
})
