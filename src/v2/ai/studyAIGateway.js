import { supabase } from '../../supabase.js'
import { createAIGateway } from './aiGateway.js'

export const aiGateway = createAIGateway(supabase)
