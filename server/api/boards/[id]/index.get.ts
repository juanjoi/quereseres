import { z } from 'zod'
import { dateSchema } from '#shared/schemas'
import { defineApiHandler, parseQuery, routeId } from '../../../http/handler'
import { useService } from '../../../http/service'

const query = z.object({ doneSince: dateSchema.optional() })

export default defineApiHandler(async (event) => {
  const id = routeId(event)
  const { doneSince } = parseQuery(event, query)
  return (await useService()).getBoardView(id, doneSince)
})
