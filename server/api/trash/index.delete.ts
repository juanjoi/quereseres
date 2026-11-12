import { defineApiHandler, noContent } from '../../http/handler'
import { useService } from '../../http/service'

export default defineApiHandler(async (event) => {
  await (await useService()).emptyTrash()
  return noContent(event)
})
