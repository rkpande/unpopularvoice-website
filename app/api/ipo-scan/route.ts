import { handleSchedule } from '@vercel/schedules'
import { revalidatePath, revalidateTag } from 'next/cache'
import { runScan, PIPELINE_TAG } from '@/lib/ipo-scan'

// Scheduled (vercel.json `ipo-scan`): reads new SEBI offer documents and NSE's
// list of equities, stores the VC-backed startup list in Redis, refreshes /ipo.
// Private: only Vercel's scheduler can invoke a schedule/v1beta function.
export const maxDuration = 300

export const POST = handleSchedule(async (metadata) => {
  if (!process.env.KV_REST_API_URL || !process.env.KV_REST_API_TOKEN) {
    console.error('ipo-scan: Redis is not configured')
    return
  }
  const result = await runScan({ budgetMs: 250_000 })
  revalidateTag(PIPELINE_TAG)
  revalidatePath('/ipo')
  console.log(`ipo-scan ${metadata.executionId}: ${result.ms} ms; ${result.log.join('; ')}`)
})
