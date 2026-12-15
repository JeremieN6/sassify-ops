import { z } from 'zod'

// Active / desactive une regle, et/ou modifie ses seuils (valides par `validateRuleParams` : entiers bornes).
const bodySchema = z.object({ enabled: z.boolean().optional(), params: z.record(z.unknown()).optional() })

export default defineEventHandler(async (event) => {
  const key = getRouterParam(event, 'key')
  const parsed = bodySchema.safeParse(await readBody(event))
  if (!key || !parsed.success || (parsed.data.enabled === undefined && parsed.data.params === undefined)) {
    throw createError({ statusCode: 400, statusMessage: 'Requete invalide' })
  }

  const data: { enabled?: boolean; params?: Record<string, number> } = {}
  if (parsed.data.enabled !== undefined) {
    data.enabled = parsed.data.enabled
  }
  if (parsed.data.params !== undefined) {
    const checked = validateRuleParams(key, parsed.data.params)
    if (!checked.ok) {
      throw createError({ statusCode: 400, statusMessage: checked.error })
    }
    data.params = checked.params
  }

  const result = await prisma.alertRule.updateMany({ where: { key }, data })
  if (result.count === 0) {
    throw createError({ statusCode: 404, statusMessage: 'Regle inconnue' })
  }

  invalidateRules()
  // Une regle desactivee ferme ses alertes au prochain tour ; le budget est reevalue tout de suite.
  if (key === 'budget_threshold') {
    void checkBudget(true).catch(() => undefined)
  }
  return { ok: true }
})
