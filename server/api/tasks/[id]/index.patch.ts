import { taskUpdateSchema } from '#shared/schemas'
import { defineApiHandler, parseBody, readIfMatch, routeId, withEtag } from '../../../http/handler'
import { useService } from '../../../http/service'

export default defineApiHandler(async (event) => {
  const id = routeId(event)
  const input = await parseBody(event, taskUpdateSchema)
  const task = await (await useService()).updateTask(id, readIfMatch(event), input)
  return withEtag(event, task)
})
