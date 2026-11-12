import { taskMoveSchema } from '#shared/schemas'
import { defineApiHandler, parseBody, readIfMatch, routeId, withEtag } from '../../../http/handler'
import { useService } from '../../../http/service'

export default defineApiHandler(async (event) => {
  const id = routeId(event)
  const input = await parseBody(event, taskMoveSchema)
  const result = await (await useService()).moveTask(id, readIfMatch(event), input)
  withEtag(event, result.task)
  return result
})
