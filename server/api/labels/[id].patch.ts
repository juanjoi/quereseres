import { labelUpdateSchema } from '#shared/schemas'
import { defineApiHandler, parseBody, routeId } from '../../http/handler'
import { useService } from '../../http/service'

export default defineApiHandler(async (event) => {
  const id = routeId(event)
  const input = await parseBody(event, labelUpdateSchema)
  return (await useService()).updateLabel(id, input)
})
