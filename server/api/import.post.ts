import { readBody } from 'h3'
import { badRequest } from '../domain/errors'
import { defineApiHandler, noContent } from '../http/handler'
import { useService } from '../http/service'

export default defineApiHandler(async (event) => {
  const body = await readBody(event).catch(() => {
    throw badRequest('invalid_import', 'Body is not valid JSON')
  })
  await (await useService()).importData(body)
  return noContent(event)
})
