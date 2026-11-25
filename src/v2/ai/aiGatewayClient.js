import { supabase } from '../../supabase.js'
import { createAIGateway } from './aiGateway.js'

// Browser-facing singleton. Kept separate so the gateway factory can be
// imported by Node tests without evaluating Vite's import.meta.env.
export const aiGateway = createAIGateway(supabase)
