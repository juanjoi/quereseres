import { personCreateSchema } from '#shared/schemas'
import { created, defineApiHandler, parseBody } from '../../http/handler'
import { useService } from '../../http/service'

export default defineApiHandler(async (event) => {
  const input = await parseBody(event, personCreateSchema)
  const item = await (await useService()).createPerson(input)
  return created(event, `/api/people/${item.id}`, item)
})
