import { taskRestoreSchema } from '#shared/schemas'
import { defineApiHandler, parseBody, routeId, withEtag } from '../../../http/handler'
import { useService } from '../../../http/service'

export default defineApiHandler(async (event) => {
  const id = routeId(event)
  const input = await parseBody(event, taskRestoreSchema)
  return withEtag(event, await (await useService()).restoreTask(id, input))
})
