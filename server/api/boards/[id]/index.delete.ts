import { defineApiHandler, noContent, readIfMatch, routeId } from '../../../http/handler'
import { useService } from '../../../http/service'

export default defineApiHandler(async (event) => {
  const id = routeId(event)
  await (await useService()).deleteBoard(id, readIfMatch(event))
  return noContent(event)
})
