import { defineApiHandler, routeId } from '../../../http/handler'
import { useService } from '../../../http/service'

export default defineApiHandler(async (event) => {
  return (await useService()).listEvents(routeId(event))
})
