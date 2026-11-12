import { labelCreateSchema } from '#shared/schemas'
import { created, defineApiHandler, parseBody } from '../../http/handler'
import { useService } from '../../http/service'

export default defineApiHandler(async (event) => {
  const input = await parseBody(event, labelCreateSchema)
  const item = await (await useService()).createLabel(input)
  return created(event, `/api/labels/${item.id}`, item)
})
