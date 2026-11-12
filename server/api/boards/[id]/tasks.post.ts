import { taskCreateSchema } from '#shared/schemas'
import { created, defineApiHandler, parseBody, routeId, withEtag } from '../../../http/handler'
import { useService } from '../../../http/service'

export default defineApiHandler(async (event) => {
  const boardId = routeId(event)
  const input = await parseBody(event, taskCreateSchema)
  const task = await (await useService()).createTask(boardId, input)
  return created(event, `/api/tasks/${task.id}`, withEtag(event, task))
})
