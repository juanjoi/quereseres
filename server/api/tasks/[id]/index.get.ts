import { defineApiHandler, routeId, withEtag } from '../../../http/handler'
import { useService } from '../../../http/service'

export default defineApiHandler(async (event) => {
  return withEtag(event, (await useService()).getTask(routeId(event)))
})
