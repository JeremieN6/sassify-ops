// Seuils modifiables des regles d'alerte : noms, libelles et bornes. Fonctions PURES (aucun acces base) : testables seules.
// Les bornes evitent les valeurs absurdes (une fenetre plus longue que les mesures conservees, un seuil a 0 qui alerterait en permanence).
// Les fenetres de mesures serveur sont limitees a 40 min : l'evaluation ne relit que les 45 dernieres minutes (serverAlertsRuntime.ts).

export type RuleParamSpec = { name: string; label: string; unit: string; min: number; max: number }

export const RULE_PARAM_SPECS: Record<string, RuleParamSpec[]> = {
  latency_high: [
    { name: 'thresholdMs', label: 'Seuil de latence p95', unit: 'ms', min: 100, max: 10000 },
    { name: 'windowMin', label: 'Fenêtre', unit: 'min', min: 1, max: 60 }
  ],
  cert_expiry: [{ name: 'days', label: 'Alerter à moins de', unit: 'jours', min: 1, max: 60 }],
  budget_threshold: [{ name: 'pct', label: 'Seuil du plafond', unit: '%', min: 1, max: 100 }],
  server_cpu: [
    { name: 'pct', label: 'Seuil de CPU', unit: '%', min: 50, max: 100 },
    { name: 'windowMin', label: 'Fenêtre', unit: 'min', min: 5, max: 40 }
  ],
  server_memory: [
    { name: 'pct', label: 'Seuil de mémoire', unit: '%', min: 50, max: 100 },
    { name: 'windowMin', label: 'Fenêtre', unit: 'min', min: 5, max: 40 }
  ],
  server_disk: [{ name: 'pct', label: 'Seuil du disque', unit: '%', min: 50, max: 99 }],
  pm2_unhealthy: [
    { name: 'restarts', label: 'Redémarrages tolérés', unit: '', min: 2, max: 50 },
    { name: 'windowMin', label: 'Fenêtre', unit: 'min', min: 5, max: 40 }
  ],
  agent_silent: [{ name: 'minutes', label: 'Silence maximal', unit: 'min', min: 5, max: 120 }]
}

export type ParamsResult = { ok: true; params: Record<string, number> } | { ok: false; error: string }

// Toutes les valeurs du modele doivent etre presentes, entieres et dans les bornes ; un nom inconnu est refuse.
export function validateRuleParams(key: string, input: unknown): ParamsResult {
  const specs = RULE_PARAM_SPECS[key]
  if (!specs) {
    return { ok: false, error: 'Cette règle n’a pas de seuil modifiable' }
  }
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { ok: false, error: 'Seuils invalides' }
  }
  const record = input as Record<string, unknown>
  const known = new Set(specs.map((spec) => spec.name))
  if (Object.keys(record).some((name) => !known.has(name))) {
    return { ok: false, error: 'Seuil inconnu' }
  }
  const params: Record<string, number> = {}
  for (const spec of specs) {
    const value = record[spec.name]
    if (typeof value !== 'number' || !Number.isInteger(value) || value < spec.min || value > spec.max) {
      return { ok: false, error: `${spec.label} : un nombre entier entre ${spec.min} et ${spec.max}${spec.unit ? ` ${spec.unit}` : ''} est attendu` }
    }
    params[spec.name] = value
  }
  return { ok: true, params }
}
