import { defineApiHandler } from '../../http/handler'
import { useService } from '../../http/service'

export default defineApiHandler(async () => (await useService()).listBoards())
