import { setResponseHeader } from 'h3'
import { defineApiHandler } from '../http/handler'
import { useService } from '../http/service'

export default defineApiHandler(async (event) => {
  const date = new Date().toISOString().slice(0, 10)
  setResponseHeader(event, 'content-disposition', `attachment; filename="quereseres-${date}.json"`)
  return (await useService()).exportData()
})
