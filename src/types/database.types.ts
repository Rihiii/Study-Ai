// Generated from the live StudyAI Supabase project on 2026-11-25.
// Source of truth for the typed Supabase client and V2 repository contracts.
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      ai_improvement_code_drafts: {
        Row: {
          created_at: string
          file_path: string
          id: string
          proposal_id: string
          proposed_code: string
          status: string
          updated_at: string
          user_id: string
          validation_report: Json
          validation_status: string
        }
        Insert: {
          created_at?: string
          file_path: string
          id?: string
          proposal_id: string
          proposed_code: string
          status?: string
          updated_at?: string
          user_id: string
          validation_report?: Json
          validation_status?: string
        }
        Update: {
          created_at?: string
          file_path?: string
          id?: string
          proposal_id?: string
          proposed_code?: string
          status?: string
          updated_at?: string
          user_id?: string
          validation_report?: Json
          validation_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_improvement_code_drafts_proposal_id_fkey"
            columns: ["proposal_id"]
            isOneToOne: false
            referencedRelation: "ai_improvement_proposals"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_improvement_observations: {
        Row: {
          created_at: string
          id: string
          metrics: Json
          priority: string
          signal_type: string
          status: string
          summary: string
          title: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          metrics?: Json
          priority?: string
          signal_type: string
          status?: string
          summary: string
          title: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          metrics?: Json
          priority?: string
          signal_type?: string
          status?: string
          summary?: string
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      ai_improvement_proposals: {
        Row: {
          code_generation_prompt: string
          confidence: string
          created_at: string
          id: string
          impact_score: number
          implementation_plan: Json
          priority: string
          risk_level: string
          risk_reason: string
          signal_type: string
          status: string
          summary: string
          target_files: Json
          test_plan: Json
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          code_generation_prompt: string
          confidence: string
          created_at?: string
          id?: string
          impact_score?: number
          implementation_plan?: Json
          priority: string
          risk_level: string
          risk_reason: string
          signal_type: string
          status?: string
          summary: string
          target_files?: Json
          test_plan?: Json
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          code_generation_prompt?: string
          confidence?: string
          created_at?: string
          id?: string
          impact_score?: number
          implementation_plan?: Json
          priority?: string
          risk_level?: string
          risk_reason?: string
          signal_type?: string
          status?: string
          summary?: string
          target_files?: Json
          test_plan?: Json
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      ai_reports: {
        Row: {
          created_at: string
          id: string
          phrase: string
          sender_email: string | null
          sender_user_id: string | null
          source: string
        }
        Insert: {
          created_at?: string
          id?: string
          phrase: string
          sender_email?: string | null
          sender_user_id?: string | null
          source?: string
        }
        Update: {
          created_at?: string
          id?: string
          phrase?: string
          sender_email?: string | null
          sender_user_id?: string | null
          source?: string
        }
        Relationships: []
      }
      chat_memories: {
        Row: {
          memory: string
          updated_at: string
          user_id: string
        }
        Insert: {
          memory?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          memory?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      chat_messages: {
        Row: {
          content: string
          created_at: string
          id: number
          metadata: Json | null
          role: string
          user_id: string
        }
        Insert: {
          content: string
          created_at?: string
          id?: number
          metadata?: Json | null
          role: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: number
          metadata?: Json | null
          role?: string
          user_id?: string
        }
        Relationships: []
      }
      cloudflare_ai_neuron_budget_reservations: {
        Row: {
          actual_neurons: number | null
          created_at: string
          feature: string
          model: string | null
          reservation_id: string
          reserved_neurons: number
          settled_at: string | null
          status: string
          user_id: string
        }
        Insert: {
          actual_neurons?: number | null
          created_at?: string
          feature: string
          model?: string | null
          reservation_id?: string
          reserved_neurons: number
          settled_at?: string | null
          status?: string
          user_id: string
        }
        Update: {
          actual_neurons?: number | null
          created_at?: string
          feature?: string
          model?: string | null
          reservation_id?: string
          reserved_neurons?: number
          settled_at?: string | null
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      cloudflare_ai_neuron_usage: {
        Row: {
          completion_tokens: number
          created_at: string
          event_id: string
          feature: string
          model: string
          neurons: number
          output_characters: number | null
          prompt_tokens: number
          source: string
          status: string
          user_id: string | null
        }
        Insert: {
          completion_tokens?: number
          created_at?: string
          event_id?: string
          feature: string
          model: string
          neurons?: number
          output_characters?: number | null
          prompt_tokens?: number
          source?: string
          status?: string
          user_id?: string | null
        }
        Update: {
          completion_tokens?: number
          created_at?: string
          event_id?: string
          feature?: string
          model?: string
          neurons?: number
          output_characters?: number | null
          prompt_tokens?: number
          source?: string
          status?: string
          user_id?: string | null
        }
        Relationships: []
      }
      gemini_api_usage_events: {
        Row: {
          completed_at: string | null
          created_at: string
          error_code: string | null
          feature: string
          model: string
          output_tokens: number
          prompt_tokens: number
          provider_status: number | null
          request_id: string
          status: string
          user_id: string | null
        }
        Insert: {
          completed_at?: string | null
          created_at?: string
          error_code?: string | null
          feature: string
          model: string
          output_tokens?: number
          prompt_tokens?: number
          provider_status?: number | null
          request_id?: string
          status?: string
          user_id?: string | null
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          error_code?: string | null
          feature?: string
          model?: string
          output_tokens?: number
          prompt_tokens?: number
          provider_status?: number | null
          request_id?: string
          status?: string
          user_id?: string | null
        }
        Relationships: []
      }
      gemini_api_usage_limits: {
        Row: {
          app_rpd_limit: number
          app_rpm_limit: number
          app_tpm_limit: number
          provider_rpd_limit: number
          provider_rpm_limit: number
          provider_tpm_limit: number
          singleton: boolean
          updated_at: string
        }
        Insert: {
          app_rpd_limit?: number
          app_rpm_limit?: number
          app_tpm_limit?: number
          provider_rpd_limit?: number
          provider_rpm_limit?: number
          provider_tpm_limit?: number
          singleton?: boolean
          updated_at?: string
        }
        Update: {
          app_rpd_limit?: number
          app_rpm_limit?: number
          app_tpm_limit?: number
          provider_rpd_limit?: number
          provider_rpm_limit?: number
          provider_tpm_limit?: number
          singleton?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      personal_knowledge: {
        Row: {
          content: string
          created_at: string
          id: string
          keywords: string[]
          knowledge_type: string
          source_type: string
          source_url: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          content: string
          created_at?: string
          id?: string
          keywords?: string[]
          knowledge_type: string
          source_type?: string
          source_url?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          keywords?: string[]
          knowledge_type?: string
          source_type?: string
          source_url?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      question_progress: {
        Row: {
          consecutive_correct: number
          created_at: string
          id: number
          last_answered_at: string | null
          last_asked_at: string | null
          manual_review: boolean
          mastered: boolean
          question_id: string
          updated_at: string
          user_id: string
          weakness_score: number
          wrong_count: number
        }
        Insert: {
          consecutive_correct?: number
          created_at?: string
          id?: number
          last_answered_at?: string | null
          last_asked_at?: string | null
          manual_review?: boolean
          mastered?: boolean
          question_id: string
          updated_at?: string
          user_id: string
          weakness_score?: number
          wrong_count?: number
        }
        Update: {
          consecutive_correct?: number
          created_at?: string
          id?: number
          last_answered_at?: string | null
          last_asked_at?: string | null
          manual_review?: boolean
          mastered?: boolean
          question_id?: string
          updated_at?: string
          user_id?: string
          weakness_score?: number
          wrong_count?: number
        }
        Relationships: []
      }
      questions: {
        Row: {
          created_at: string | null
          id: string
          question_data: Json
          user_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          question_data: Json
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          question_data?: Json
          user_id?: string
        }
        Relationships: []
      }
      shared_knowledge: {
        Row: {
          content: string
          created_at: string
          id: string
          keywords: string[]
          knowledge_type: string
          reviewed_at: string | null
          source_type: string
          source_url: string | null
          status: string
          submitted_by: string | null
        }
        Insert: {
          content: string
          created_at?: string
          id?: string
          keywords?: string[]
          knowledge_type: string
          reviewed_at?: string | null
          source_type: string
          source_url?: string | null
          status?: string
          submitted_by?: string | null
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          keywords?: string[]
          knowledge_type?: string
          reviewed_at?: string | null
          source_type?: string
          source_url?: string | null
          status?: string
          submitted_by?: string | null
        }
        Relationships: []
      }
      study_records: {
        Row: {
          created_at: string
          id: string
          is_correct: boolean
          question_id: string | null
          question_snapshot: Json | null
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_correct: boolean
          question_id?: string | null
          question_snapshot?: Json | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_correct?: boolean
          question_id?: string | null
          question_snapshot?: Json | null
          user_id?: string
        }
        Relationships: []
      }
      study_settings: {
        Row: {
          daily_goal: number
          user_id: string
        }
        Insert: {
          daily_goal?: number
          user_id: string
        }
        Update: {
          daily_goal?: number
          user_id?: string
        }
        Relationships: []
      }
      studyai_mentor_lessons: {
        Row: {
          created_at: string
          critique: string
          domain: string
          evidence: Json
          id: string
          lesson: Json
          outcome: Json
          revision: number
          status: string
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          critique?: string
          domain?: string
          evidence?: Json
          id?: string
          lesson?: Json
          outcome?: Json
          revision?: number
          status?: string
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          critique?: string
          domain?: string
          evidence?: Json
          id?: string
          lesson?: Json
          outcome?: Json
          revision?: number
          status?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      studyai_phrase_knowledge: {
        Row: {
          answer: string
          confidence: number | null
          created_at: string
          id: string
          keywords: string[]
          model_name: string | null
          normalized_phrase: string
          response_rule: string
          trigger_phrases: string[]
          updated_at: string
        }
        Insert: {
          answer: string
          confidence?: number | null
          created_at?: string
          id?: string
          keywords?: string[]
          model_name?: string | null
          normalized_phrase: string
          response_rule: string
          trigger_phrases?: string[]
          updated_at?: string
        }
        Update: {
          answer?: string
          confidence?: number | null
          created_at?: string
          id?: string
          keywords?: string[]
          model_name?: string | null
          normalized_phrase?: string
          response_rule?: string
          trigger_phrases?: string[]
          updated_at?: string
        }
        Relationships: []
      }
      studyai_skill_proposals: {
        Row: {
          created_at: string
          definition: Json
          description: string
          id: string
          proposal_type: string
          skill_key: string
          source_proposal_id: string | null
          status: string
          test_cases: Json
          title: string
          updated_at: string
          user_id: string
          validation_report: Json
        }
        Insert: {
          created_at?: string
          definition?: Json
          description?: string
          id?: string
          proposal_type?: string
          skill_key: string
          source_proposal_id?: string | null
          status?: string
          test_cases?: Json
          title: string
          updated_at?: string
          user_id: string
          validation_report?: Json
        }
        Update: {
          created_at?: string
          definition?: Json
          description?: string
          id?: string
          proposal_type?: string
          skill_key?: string
          source_proposal_id?: string | null
          status?: string
          test_cases?: Json
          title?: string
          updated_at?: string
          user_id?: string
          validation_report?: Json
        }
        Relationships: [
          {
            foreignKeyName: "studyai_skill_proposals_source_proposal_id_fkey"
            columns: ["source_proposal_id"]
            isOneToOne: false
            referencedRelation: "ai_improvement_proposals"
            referencedColumns: ["id"]
          },
        ]
      }
      studyai_skill_registry: {
        Row: {
          adopted_at: string
          adopted_by: string | null
          definition: Json
          description: string
          id: string
          is_active: boolean
          skill_key: string
          source_proposal_id: string | null
          test_report: Json
          title: string
          version: number
        }
        Insert: {
          adopted_at?: string
          adopted_by?: string | null
          definition: Json
          description?: string
          id?: string
          is_active?: boolean
          skill_key: string
          source_proposal_id?: string | null
          test_report?: Json
          title: string
          version?: number
        }
        Update: {
          adopted_at?: string
          adopted_by?: string | null
          definition?: Json
          description?: string
          id?: string
          is_active?: boolean
          skill_key?: string
          source_proposal_id?: string | null
          test_report?: Json
          title?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "studyai_skill_registry_source_proposal_id_fkey"
            columns: ["source_proposal_id"]
            isOneToOne: false
            referencedRelation: "studyai_skill_proposals"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      adopt_studyai_skill_proposal: {
        Args: { p_proposal_id: string }
        Returns: Json
      }
      complete_gemini_api_request: {
        Args: {
          p_error_code?: string
          p_output_tokens?: number
          p_prompt_tokens?: number
          p_provider_status?: number
          p_request_id: string
          p_status: string
        }
        Returns: boolean
      }
      create_studyai_skill_proposal: {
        Args: {
          p_definition: Json
          p_description: string
          p_skill_key: string
          p_test_cases: Json
          p_title: string
        }
        Returns: Json
      }
      get_cloudflare_neuron_usage_summary: { Args: never; Returns: Json }
      get_gemini_usage_history: {
        Args: never
        Returns: {
          account_email: string
          account_label: string
          completed_at: string
          created_at: string
          error_code: string
          feature: string
          model: string
          output_tokens: number
          prompt_tokens: number
          provider: string
          provider_status: number
          request_id: string
          status: string
        }[]
      }
      get_gemini_usage_summary: { Args: never; Returns: Json }
      host_adopt_studyai_skill: {
        Args: { p_proposal_id: string; p_test_report: Json }
        Returns: Json
      }
      list_active_studyai_skills: {
        Args: never
        Returns: {
          adopted_at: string
          definition: Json
          description: string
          id: string
          skill_key: string
          test_report: Json
          title: string
          version: number
        }[]
      }
      next_studyai_explanation_provider: {
        Args: { p_user_id: string }
        Returns: string
      }
      reserve_gemini_api_request: {
        Args: {
          p_estimated_input_tokens?: number
          p_feature: string
          p_model: string
          p_user_id: string
        }
        Returns: Json
      }
      reserve_studyai_evolution_neurons: {
        Args: {
          p_estimated_tokens: number
          p_feature: string
          p_user_id: string
        }
        Returns: Json
      }
      set_studyai_skill_version_active: {
        Args: { p_active: boolean; p_registry_id: string }
        Returns: Json
      }
      settle_studyai_evolution_neurons: {
        Args: {
          p_actual_neurons?: number
          p_completion_tokens?: number
          p_model: string
          p_output_characters?: number
          p_prompt_tokens?: number
          p_reservation_id: string
          p_status?: string
          p_uncertain?: boolean
          p_user_id: string
        }
        Returns: Json
      }
      test_studyai_skill_proposal: {
        Args: { p_proposal_id: string }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const

