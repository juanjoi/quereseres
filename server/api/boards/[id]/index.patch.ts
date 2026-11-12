import { boardUpdateSchema } from '#shared/schemas'
import { defineApiHandler, parseBody, readIfMatch, routeId, withEtag } from '../../../http/handler'
import { useService } from '../../../http/service'

export default defineApiHandler(async (event) => {
  const id = routeId(event)
  const input = await parseBody(event, boardUpdateSchema)
  const board = await (await useService()).updateBoard(id, readIfMatch(event), input)
  return withEtag(event, board)
})
