import { boardCreateSchema } from '#shared/schemas'
import { created, defineApiHandler, parseBody, withEtag } from '../../http/handler'
import { useService } from '../../http/service'

export default defineApiHandler(async (event) => {
  const input = await parseBody(event, boardCreateSchema)
  const board = await (await useService()).createBoard(input)
  return created(event, `/api/boards/${board.id}`, withEtag(event, board))
})
