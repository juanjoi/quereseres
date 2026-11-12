import { defineApiHandler, noContent, readIfMatch, routeId } from '../../../http/handler'
import { useService } from '../../../http/service'

export default defineApiHandler(async (event) => {
  await (await useService()).deleteTask(routeId(event), readIfMatch(event))
  return noContent(event)
})
