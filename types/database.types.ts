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
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      ai_agent_runs: {
        Row: {
          agent_slug: string
          created_at: string
          error_code: string | null
          error_message: string | null
          finished_at: string | null
          id: string
          input_snapshot: NonNullable<Json>
          model_name: string | null
          model_provider: string | null
          output_payload: NonNullable<Json>
          started_at: string | null
          status: string
          task_id: string | null
          tokens_input: number | null
          tokens_output: number | null
        }
        ComputedFields: never
        Insert: {
          agent_slug: string
          created_at?: string
          error_code?: string | null
          error_message?: string | null
          finished_at?: string | null
          id?: string
          input_snapshot?: NonNullable<Json>
          model_name?: string | null
          model_provider?: string | null
          output_payload?: NonNullable<Json>
          started_at?: string | null
          status?: string
          task_id?: string | null
          tokens_input?: number | null
          tokens_output?: number | null
        }
        Update: {
          agent_slug?: string
          created_at?: string
          error_code?: string | null
          error_message?: string | null
          finished_at?: string | null
          id?: string
          input_snapshot?: NonNullable<Json>
          model_name?: string | null
          model_provider?: string | null
          output_payload?: NonNullable<Json>
          started_at?: string | null
          status?: string
          task_id?: string | null
          tokens_input?: number | null
          tokens_output?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "ai_agent_runs_agent_slug_fkey"
            columns: ["agent_slug"]
            isOneToOne: false
            referencedRelation: "ai_agents"
            referencedColumns: ["slug"]
          },
          {
            foreignKeyName: "ai_agent_runs_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "ai_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_agents: {
        Row: {
          autonomy_level: string
          capabilities: string[]
          category: string
          configuration: NonNullable<Json>
          created_at: string
          description: string
          display_name: string
          enabled: boolean
          id: string
          slug: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          autonomy_level?: string
          capabilities?: string[]
          category: string
          configuration?: NonNullable<Json>
          created_at?: string
          description: string
          display_name: string
          enabled?: boolean
          id?: string
          slug: string
          updated_at?: string
        }
        Update: {
          autonomy_level?: string
          capabilities?: string[]
          category?: string
          configuration?: NonNullable<Json>
          created_at?: string
          description?: string
          display_name?: string
          enabled?: boolean
          id?: string
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      ai_approvals: {
        Row: {
          action_type: string
          created_at: string
          details: NonNullable<Json>
          expires_at: string | null
          id: string
          requested_by_agent: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          summary: string
          task_id: string | null
        }
        ComputedFields: never
        Insert: {
          action_type: string
          created_at?: string
          details?: NonNullable<Json>
          expires_at?: string | null
          id?: string
          requested_by_agent?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          summary: string
          task_id?: string | null
        }
        Update: {
          action_type?: string
          created_at?: string
          details?: NonNullable<Json>
          expires_at?: string | null
          id?: string
          requested_by_agent?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          summary?: string
          task_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ai_approvals_requested_by_agent_fkey"
            columns: ["requested_by_agent"]
            isOneToOne: false
            referencedRelation: "ai_agents"
            referencedColumns: ["slug"]
          },
          {
            foreignKeyName: "ai_approvals_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "ai_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_audit_logs: {
        Row: {
          action: string
          actor_agent: string | null
          actor_type: string
          actor_user_id: string | null
          created_at: string
          entity_id: string | null
          entity_type: string | null
          id: number
          metadata: NonNullable<Json>
          outcome: string
          summary: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_agent?: string | null
          actor_type: string
          actor_user_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string | null
          id?: never
          metadata?: NonNullable<Json>
          outcome?: string
          summary: string
        }
        Update: {
          action?: string
          actor_agent?: string | null
          actor_type?: string
          actor_user_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string | null
          id?: never
          metadata?: NonNullable<Json>
          outcome?: string
          summary?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_audit_logs_actor_agent_fkey"
            columns: ["actor_agent"]
            isOneToOne: false
            referencedRelation: "ai_agents"
            referencedColumns: ["slug"]
          },
        ]
      }
      ai_market_research: {
        Row: {
          confidence: number | null
          country_code: string
          created_at: string
          created_by_agent: string | null
          demand_signals: NonNullable<Json>
          entity_name: string | null
          expires_at: string | null
          findings: string
          id: string
          product_categories: string[]
          region: string | null
          researched_at: string
          source_name: string | null
          source_url: string | null
          target_segment: string
          verification_status: string
        }
        ComputedFields: never
        Insert: {
          confidence?: number | null
          country_code?: string
          created_at?: string
          created_by_agent?: string | null
          demand_signals?: NonNullable<Json>
          entity_name?: string | null
          expires_at?: string | null
          findings: string
          id?: string
          product_categories?: string[]
          region?: string | null
          researched_at?: string
          source_name?: string | null
          source_url?: string | null
          target_segment: string
          verification_status?: string
        }
        Update: {
          confidence?: number | null
          country_code?: string
          created_at?: string
          created_by_agent?: string | null
          demand_signals?: NonNullable<Json>
          entity_name?: string | null
          expires_at?: string | null
          findings?: string
          id?: string
          product_categories?: string[]
          region?: string | null
          researched_at?: string
          source_name?: string | null
          source_url?: string | null
          target_segment?: string
          verification_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_market_research_created_by_agent_fkey"
            columns: ["created_by_agent"]
            isOneToOne: false
            referencedRelation: "ai_agents"
            referencedColumns: ["slug"]
          },
        ]
      }
      ai_memory: {
        Row: {
          confidence: number | null
          content: string
          created_at: string
          created_by_agent: string | null
          expires_at: string | null
          id: string
          is_active: boolean
          memory_scope: string
          memory_type: string
          metadata: NonNullable<Json>
          organization_id: string | null
          source_reference: string | null
          source_type: string | null
          title: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          confidence?: number | null
          content: string
          created_at?: string
          created_by_agent?: string | null
          expires_at?: string | null
          id?: string
          is_active?: boolean
          memory_scope: string
          memory_type: string
          metadata?: NonNullable<Json>
          organization_id?: string | null
          source_reference?: string | null
          source_type?: string | null
          title: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          confidence?: number | null
          content?: string
          created_at?: string
          created_by_agent?: string | null
          expires_at?: string | null
          id?: string
          is_active?: boolean
          memory_scope?: string
          memory_type?: string
          metadata?: NonNullable<Json>
          organization_id?: string | null
          source_reference?: string | null
          source_type?: string | null
          title?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ai_memory_created_by_agent_fkey"
            columns: ["created_by_agent"]
            isOneToOne: false
            referencedRelation: "ai_agents"
            referencedColumns: ["slug"]
          },
          {
            foreignKeyName: "ai_memory_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_settings: {
        Row: {
          description: string
          id: string
          setting_key: string
          setting_value: NonNullable<Json>
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          description: string
          id?: string
          setting_key: string
          setting_value: NonNullable<Json>
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          description?: string
          id?: string
          setting_key?: string
          setting_value?: NonNullable<Json>
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      ai_tasks: {
        Row: {
          assigned_agent: string | null
          completed_at: string | null
          created_at: string
          created_by_agent: string | null
          description: string | null
          id: string
          input_payload: NonNullable<Json>
          organization_id: string | null
          priority: number
          requested_by: string | null
          requires_approval: boolean
          result_payload: NonNullable<Json>
          scheduled_for: string | null
          started_at: string | null
          status: string
          task_type: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assigned_agent?: string | null
          completed_at?: string | null
          created_at?: string
          created_by_agent?: string | null
          description?: string | null
          id?: string
          input_payload?: NonNullable<Json>
          organization_id?: string | null
          priority?: number
          requested_by?: string | null
          requires_approval?: boolean
          result_payload?: NonNullable<Json>
          scheduled_for?: string | null
          started_at?: string | null
          status?: string
          task_type: string
          title: string
          updated_at?: string
        }
        Update: {
          assigned_agent?: string | null
          completed_at?: string | null
          created_at?: string
          created_by_agent?: string | null
          description?: string | null
          id?: string
          input_payload?: NonNullable<Json>
          organization_id?: string | null
          priority?: number
          requested_by?: string | null
          requires_approval?: boolean
          result_payload?: NonNullable<Json>
          scheduled_for?: string | null
          started_at?: string | null
          status?: string
          task_type?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_tasks_assigned_agent_fkey"
            columns: ["assigned_agent"]
            isOneToOne: false
            referencedRelation: "ai_agents"
            referencedColumns: ["slug"]
          },
          {
            foreignKeyName: "ai_tasks_created_by_agent_fkey"
            columns: ["created_by_agent"]
            isOneToOne: false
            referencedRelation: "ai_agents"
            referencedColumns: ["slug"]
          },
          {
            foreignKeyName: "ai_tasks_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      article_collaborators: {
        Row: {
          added_by: string
          article_id: string
          collaborator_role: string
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          added_by: string
          article_id: string
          collaborator_role: string
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          added_by?: string
          article_id?: string
          collaborator_role?: string
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "article_collaborators_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "research_articles"
            referencedColumns: ["id"]
          },
        ]
      }
      article_versions: {
        Row: {
          abstract: string | null
          article_id: string
          content_markdown: string
          created_at: string
          created_by: string
          generated_by: string
          id: string
          provenance: NonNullable<Json>
          version_number: number
        }
        ComputedFields: never
        Insert: {
          abstract?: string | null
          article_id: string
          content_markdown: string
          created_at?: string
          created_by: string
          generated_by?: string
          id?: string
          provenance?: NonNullable<Json>
          version_number: number
        }
        Update: {
          abstract?: string | null
          article_id?: string
          content_markdown?: string
          created_at?: string
          created_by?: string
          generated_by?: string
          id?: string
          provenance?: NonNullable<Json>
          version_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "article_versions_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "research_articles"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_events: {
        Row: {
          actor_user_id: string | null
          created_at: string
          entity_id: string | null
          entity_type: string
          event_type: string
          id: string
          metadata: NonNullable<Json>
          organization_id: string | null
          outcome: string
          summary: string | null
        }
        ComputedFields: never
        Insert: {
          actor_user_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type: string
          event_type: string
          id?: string
          metadata?: NonNullable<Json>
          organization_id?: string | null
          outcome?: string
          summary?: string | null
        }
        Update: {
          actor_user_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string
          event_type?: string
          id?: string
          metadata?: NonNullable<Json>
          organization_id?: string | null
          outcome?: string
          summary?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_events_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      cart_items: {
        Row: {
          cart_id: string
          created_at: string
          id: string
          product_id: string
          quantity: number
        }
        ComputedFields: never
        Insert: {
          cart_id: string
          created_at?: string
          id?: string
          product_id: string
          quantity: number
        }
        Update: {
          cart_id?: string
          created_at?: string
          id?: string
          product_id?: string
          quantity?: number
        }
        Relationships: [
          {
            foreignKeyName: "cart_items_cart_id_fkey"
            columns: ["cart_id"]
            isOneToOne: false
            referencedRelation: "carts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cart_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "product_catalog"
            referencedColumns: ["id"]
          },
        ]
      }
      carts: {
        Row: {
          created_at: string
          id: string
          organization_id: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          organization_id?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          organization_id?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "carts_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      conversation_members: {
        Row: {
          added_by: string | null
          conversation_id: string
          id: string
          joined_at: string
          left_at: string | null
          member_role: string
          membership_status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          added_by?: string | null
          conversation_id: string
          id?: string
          joined_at?: string
          left_at?: string | null
          member_role?: string
          membership_status?: string
          user_id: string
        }
        Update: {
          added_by?: string | null
          conversation_id?: string
          id?: string
          joined_at?: string
          left_at?: string | null
          member_role?: string
          membership_status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversation_members_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      conversations: {
        Row: {
          conversation_type: string
          created_at: string
          created_by: string
          id: string
          organization_id: string | null
          project_id: string | null
          title: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          conversation_type: string
          created_at?: string
          created_by: string
          id?: string
          organization_id?: string | null
          project_id?: string | null
          title?: string | null
          updated_at?: string
        }
        Update: {
          conversation_type?: string
          created_at?: string
          created_by?: string
          id?: string
          organization_id?: string | null
          project_id?: string | null
          title?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversations_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      equipment_assets: {
        Row: {
          asset_type: string
          created_at: string
          equipment_id: string
          id: string
          metadata: NonNullable<Json>
          storage_path: string
          version: number
        }
        ComputedFields: never
        Insert: {
          asset_type: string
          created_at?: string
          equipment_id: string
          id?: string
          metadata?: NonNullable<Json>
          storage_path: string
          version?: number
        }
        Update: {
          asset_type?: string
          created_at?: string
          equipment_id?: string
          id?: string
          metadata?: NonNullable<Json>
          storage_path?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "equipment_assets_equipment_id_fkey"
            columns: ["equipment_id"]
            isOneToOne: false
            referencedRelation: "equipment_catalog"
            referencedColumns: ["id"]
          },
        ]
      }
      equipment_catalog: {
        Row: {
          active: boolean
          category: string
          created_at: string
          description: string | null
          id: string
          manufacturer: string | null
          model: string | null
          name: string
          simulation_class: string | null
          specifications: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          category: string
          created_at?: string
          description?: string | null
          id?: string
          manufacturer?: string | null
          model?: string | null
          name: string
          simulation_class?: string | null
          specifications?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          active?: boolean
          category?: string
          created_at?: string
          description?: string | null
          id?: string
          manufacturer?: string | null
          model?: string | null
          name?: string
          simulation_class?: string | null
          specifications?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: []
      }
      equipment_reservations: {
        Row: {
          created_at: string
          ends_at: string
          id: string
          inventory_item_id: string
          notes: string | null
          project_id: string
          reserved_by: string
          reviewed_at: string | null
          reviewed_by: string | null
          starts_at: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          ends_at: string
          id?: string
          inventory_item_id: string
          notes?: string | null
          project_id: string
          reserved_by: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          starts_at: string
          status?: string
        }
        Update: {
          created_at?: string
          ends_at?: string
          id?: string
          inventory_item_id?: string
          notes?: string | null
          project_id?: string
          reserved_by?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          starts_at?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "equipment_reservations_inventory_item_id_fkey"
            columns: ["inventory_item_id"]
            isOneToOne: false
            referencedRelation: "organization_equipment_inventory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "equipment_reservations_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "research_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      experiment_observations: {
        Row: {
          id: string
          label: string
          metadata: NonNullable<Json>
          numeric_value: number | null
          observation_type: string
          observed_at: string
          observed_by: string
          run_id: string
          text_value: string | null
          unit: string | null
        }
        ComputedFields: never
        Insert: {
          id?: string
          label: string
          metadata?: NonNullable<Json>
          numeric_value?: number | null
          observation_type?: string
          observed_at?: string
          observed_by: string
          run_id: string
          text_value?: string | null
          unit?: string | null
        }
        Update: {
          id?: string
          label?: string
          metadata?: NonNullable<Json>
          numeric_value?: number | null
          observation_type?: string
          observed_at?: string
          observed_by?: string
          run_id?: string
          text_value?: string | null
          unit?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "experiment_observations_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "experiment_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      experiment_protocols: {
        Row: {
          created_at: string
          created_by: string
          id: string
          method: NonNullable<Json>
          project_id: string
          status: string
          title: string
          version: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          id?: string
          method?: NonNullable<Json>
          project_id: string
          status?: string
          title: string
          version?: number
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          method?: NonNullable<Json>
          project_id?: string
          status?: string
          title?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "experiment_protocols_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "research_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      experiment_results: {
        Row: {
          created_at: string
          created_by: string
          id: string
          limitations: string | null
          provenance: string
          result_data: NonNullable<Json>
          run_id: string
          summary: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          id?: string
          limitations?: string | null
          provenance: string
          result_data?: NonNullable<Json>
          run_id: string
          summary?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          limitations?: string | null
          provenance?: string
          result_data?: NonNullable<Json>
          run_id?: string
          summary?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "experiment_results_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "experiment_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      experiment_runs: {
        Row: {
          completed_at: string | null
          created_at: string
          created_by: string
          execution_metadata: NonNullable<Json>
          execution_mode: string
          id: string
          input_data: NonNullable<Json>
          project_id: string
          protocol_id: string | null
          started_at: string | null
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          created_by: string
          execution_metadata?: NonNullable<Json>
          execution_mode: string
          id?: string
          input_data?: NonNullable<Json>
          project_id: string
          protocol_id?: string | null
          started_at?: string | null
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          created_by?: string
          execution_metadata?: NonNullable<Json>
          execution_mode?: string
          id?: string
          input_data?: NonNullable<Json>
          project_id?: string
          protocol_id?: string | null
          started_at?: string | null
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "experiment_runs_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "research_projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "experiment_runs_protocol_id_fkey"
            columns: ["protocol_id"]
            isOneToOne: false
            referencedRelation: "experiment_protocols"
            referencedColumns: ["id"]
          },
        ]
      }
      integration_connections: {
        Row: {
          connected_at: string | null
          connection_name: string
          connection_status: string
          created_at: string
          created_by: string
          credential_configured: boolean
          id: string
          last_error: string | null
          organization_id: string
          provider: string
          public_config: NonNullable<Json>
          secret_reference: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          connected_at?: string | null
          connection_name: string
          connection_status?: string
          created_at?: string
          created_by: string
          credential_configured?: boolean
          id?: string
          last_error?: string | null
          organization_id: string
          provider: string
          public_config?: NonNullable<Json>
          secret_reference?: string | null
          updated_at?: string
        }
        Update: {
          connected_at?: string | null
          connection_name?: string
          connection_status?: string
          created_at?: string
          created_by?: string
          credential_configured?: boolean
          id?: string
          last_error?: string | null
          organization_id?: string
          provider?: string
          public_config?: NonNullable<Json>
          secret_reference?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "integration_connections_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      integration_events: {
        Row: {
          connection_id: string
          direction: string
          error_message: string | null
          event_type: string
          external_event_id: string | null
          id: string
          idempotency_key: string
          payload_redacted: NonNullable<Json>
          processed_at: string | null
          processing_status: string
          received_at: string
        }
        ComputedFields: never
        Insert: {
          connection_id: string
          direction: string
          error_message?: string | null
          event_type: string
          external_event_id?: string | null
          id?: string
          idempotency_key: string
          payload_redacted?: NonNullable<Json>
          processed_at?: string | null
          processing_status?: string
          received_at?: string
        }
        Update: {
          connection_id?: string
          direction?: string
          error_message?: string | null
          event_type?: string
          external_event_id?: string | null
          id?: string
          idempotency_key?: string
          payload_redacted?: NonNullable<Json>
          processed_at?: string | null
          processing_status?: string
          received_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "integration_events_connection_id_fkey"
            columns: ["connection_id"]
            isOneToOne: false
            referencedRelation: "integration_connections"
            referencedColumns: ["id"]
          },
        ]
      }
      integration_webhooks: {
        Row: {
          connection_id: string
          created_at: string
          endpoint_reference: string
          event_scope: string
          id: string
          last_received_at: string | null
          secret_hash: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          connection_id: string
          created_at?: string
          endpoint_reference: string
          event_scope: string
          id?: string
          last_received_at?: string | null
          secret_hash?: string | null
          status?: string
        }
        Update: {
          connection_id?: string
          created_at?: string
          endpoint_reference?: string
          event_scope?: string
          id?: string
          last_received_at?: string | null
          secret_hash?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "integration_webhooks_connection_id_fkey"
            columns: ["connection_id"]
            isOneToOne: false
            referencedRelation: "integration_connections"
            referencedColumns: ["id"]
          },
        ]
      }
      lab_result_deliveries: {
        Row: {
          delivered_at: string
          delivered_by: string
          id: string
          order_id: string
          report_storage_path: string | null
          result_metadata: NonNullable<Json>
          summary: string | null
        }
        ComputedFields: never
        Insert: {
          delivered_at?: string
          delivered_by: string
          id?: string
          order_id: string
          report_storage_path?: string | null
          result_metadata?: NonNullable<Json>
          summary?: string | null
        }
        Update: {
          delivered_at?: string
          delivered_by?: string
          id?: string
          order_id?: string
          report_storage_path?: string | null
          result_metadata?: NonNullable<Json>
          summary?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lab_result_deliveries_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "lab_service_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      lab_service_availability: {
        Row: {
          available_from: string
          available_until: string
          capacity: number
          created_at: string
          id: string
          reserved_capacity: number
          service_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          available_from: string
          available_until: string
          capacity?: number
          created_at?: string
          id?: string
          reserved_capacity?: number
          service_id: string
          status?: string
        }
        Update: {
          available_from?: string
          available_until?: string
          capacity?: number
          created_at?: string
          id?: string
          reserved_capacity?: number
          service_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "lab_service_availability_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "lab_service_catalog"
            referencedColumns: ["id"]
          },
        ]
      }
      lab_service_catalog: {
        Row: {
          active: boolean
          created_at: string
          created_by: string
          currency: string
          description: string | null
          estimated_turnaround_hours: number | null
          id: string
          lab_organization_id: string
          price_amount: number | null
          requirements: NonNullable<Json>
          service_category: string
          service_name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          created_by: string
          currency?: string
          description?: string | null
          estimated_turnaround_hours?: number | null
          id?: string
          lab_organization_id: string
          price_amount?: number | null
          requirements?: NonNullable<Json>
          service_category: string
          service_name: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          created_by?: string
          currency?: string
          description?: string | null
          estimated_turnaround_hours?: number | null
          id?: string
          lab_organization_id?: string
          price_amount?: number | null
          requirements?: NonNullable<Json>
          service_category?: string
          service_name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lab_service_catalog_lab_organization_id_fkey"
            columns: ["lab_organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      lab_service_orders: {
        Row: {
          created_at: string
          currency: string
          id: string
          payer_organization_id: string | null
          payer_user_id: string
          quote_id: string
          request_id: string
          status: string
          total_amount: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          currency: string
          id?: string
          payer_organization_id?: string | null
          payer_user_id: string
          quote_id: string
          request_id: string
          status?: string
          total_amount: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          currency?: string
          id?: string
          payer_organization_id?: string | null
          payer_user_id?: string
          quote_id?: string
          request_id?: string
          status?: string
          total_amount?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lab_service_orders_payer_organization_id_fkey"
            columns: ["payer_organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lab_service_orders_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: true
            referencedRelation: "lab_service_quotes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lab_service_orders_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "lab_service_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      lab_service_quotes: {
        Row: {
          amount: number
          created_at: string
          currency: string
          id: string
          notes: string | null
          quoted_by: string
          request_id: string
          status: string
          valid_until: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          currency?: string
          id?: string
          notes?: string | null
          quoted_by: string
          request_id: string
          status?: string
          valid_until?: string | null
        }
        Update: {
          amount?: number
          created_at?: string
          currency?: string
          id?: string
          notes?: string | null
          quoted_by?: string
          request_id?: string
          status?: string
          valid_until?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lab_service_quotes_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "lab_service_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      lab_service_requests: {
        Row: {
          created_at: string
          id: string
          project_id: string | null
          requested_due_at: string | null
          requested_quantity: number
          requester_organization_id: string | null
          requester_user_id: string
          sample_description: string | null
          service_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          project_id?: string | null
          requested_due_at?: string | null
          requested_quantity?: number
          requester_organization_id?: string | null
          requester_user_id: string
          sample_description?: string | null
          service_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          project_id?: string | null
          requested_due_at?: string | null
          requested_quantity?: number
          requester_organization_id?: string | null
          requester_user_id?: string
          sample_description?: string | null
          service_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lab_service_requests_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "research_projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lab_service_requests_requester_organization_id_fkey"
            columns: ["requester_organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lab_service_requests_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "lab_service_catalog"
            referencedColumns: ["id"]
          },
        ]
      }
      materials_catalog: {
        Row: {
          active: boolean
          cas_number: string | null
          chemical_formula: string | null
          created_at: string
          description: string | null
          grade: string | null
          hazard_class: string | null
          id: string
          name: string
          sds_url: string | null
          specifications: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          cas_number?: string | null
          chemical_formula?: string | null
          created_at?: string
          description?: string | null
          grade?: string | null
          hazard_class?: string | null
          id?: string
          name: string
          sds_url?: string | null
          specifications?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          active?: boolean
          cas_number?: string | null
          chemical_formula?: string | null
          created_at?: string
          description?: string | null
          grade?: string | null
          hazard_class?: string | null
          id?: string
          name?: string
          sds_url?: string | null
          specifications?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: []
      }
      messages: {
        Row: {
          body: string
          conversation_id: string
          created_at: string
          deleted_at: string | null
          edited_at: string | null
          id: string
          message_type: string
          metadata: NonNullable<Json>
          sender_user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          conversation_id: string
          created_at?: string
          deleted_at?: string | null
          edited_at?: string | null
          id?: string
          message_type?: string
          metadata?: NonNullable<Json>
          sender_user_id: string
        }
        Update: {
          body?: string
          conversation_id?: string
          created_at?: string
          deleted_at?: string | null
          edited_at?: string | null
          id?: string
          message_type?: string
          metadata?: NonNullable<Json>
          sender_user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_delivery_attempts: {
        Row: {
          attempt_number: number
          attempted_at: string
          delivery_status: string
          error_message: string | null
          external_message_id: string | null
          id: string
          notification_id: string
          provider: string
        }
        ComputedFields: never
        Insert: {
          attempt_number?: number
          attempted_at?: string
          delivery_status?: string
          error_message?: string | null
          external_message_id?: string | null
          id?: string
          notification_id: string
          provider: string
        }
        Update: {
          attempt_number?: number
          attempted_at?: string
          delivery_status?: string
          error_message?: string | null
          external_message_id?: string | null
          id?: string
          notification_id?: string
          provider?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_delivery_attempts_notification_id_fkey"
            columns: ["notification_id"]
            isOneToOne: false
            referencedRelation: "notifications"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string | null
          created_at: string
          id: string
          notification_type: string
          organization_id: string | null
          read_at: string | null
          resource_path: string | null
          source_id: string | null
          source_type: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          created_at?: string
          id?: string
          notification_type: string
          organization_id?: string | null
          read_at?: string | null
          resource_path?: string | null
          source_id?: string | null
          source_type?: string | null
          title: string
          user_id: string
        }
        Update: {
          body?: string | null
          created_at?: string
          id?: string
          notification_type?: string
          organization_id?: string | null
          read_at?: string | null
          resource_path?: string | null
          source_id?: string | null
          source_type?: string | null
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      order_items: {
        Row: {
          created_at: string
          id: string
          line_total: number
          order_id: string
          product_id: string | null
          quantity: number
          sku_snapshot: string
          title_snapshot: string
          unit_price: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          line_total: number
          order_id: string
          product_id?: string | null
          quantity: number
          sku_snapshot: string
          title_snapshot: string
          unit_price: number
        }
        Update: {
          created_at?: string
          id?: string
          line_total?: number
          order_id?: string
          product_id?: string | null
          quantity?: number
          sku_snapshot?: string
          title_snapshot?: string
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "product_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "product_catalog"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_announcements: {
        Row: {
          audience_roles: string[]
          body: string
          created_at: string
          created_by: string
          id: string
          organization_id: string
          published_at: string | null
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          audience_roles?: string[]
          body: string
          created_at?: string
          created_by: string
          id?: string
          organization_id: string
          published_at?: string | null
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          audience_roles?: string[]
          body?: string
          created_at?: string
          created_by?: string
          id?: string
          organization_id?: string
          published_at?: string | null
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_announcements_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_api_clients: {
        Row: {
          client_name: string
          created_at: string
          created_by: string
          expires_at: string | null
          id: string
          key_hash: string
          key_prefix: string
          last_used_at: string | null
          organization_id: string
          revoked_at: string | null
          scopes: string[]
        }
        ComputedFields: never
        Insert: {
          client_name: string
          created_at?: string
          created_by: string
          expires_at?: string | null
          id?: string
          key_hash: string
          key_prefix: string
          last_used_at?: string | null
          organization_id: string
          revoked_at?: string | null
          scopes?: string[]
        }
        Update: {
          client_name?: string
          created_at?: string
          created_by?: string
          expires_at?: string | null
          id?: string
          key_hash?: string
          key_prefix?: string
          last_used_at?: string | null
          organization_id?: string
          revoked_at?: string | null
          scopes?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "organization_api_clients_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_equipment_inventory: {
        Row: {
          acquired_at: string | null
          added_by: string
          asset_tag: string | null
          condition_status: string
          created_at: string
          equipment_id: string
          id: string
          location: string | null
          notes: string | null
          organization_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          acquired_at?: string | null
          added_by: string
          asset_tag?: string | null
          condition_status?: string
          created_at?: string
          equipment_id: string
          id?: string
          location?: string | null
          notes?: string | null
          organization_id: string
          updated_at?: string
        }
        Update: {
          acquired_at?: string | null
          added_by?: string
          asset_tag?: string | null
          condition_status?: string
          created_at?: string
          equipment_id?: string
          id?: string
          location?: string | null
          notes?: string | null
          organization_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_equipment_inventory_equipment_id_fkey"
            columns: ["equipment_id"]
            isOneToOne: false
            referencedRelation: "equipment_catalog"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organization_equipment_inventory_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_invitations: {
        Row: {
          accepted_at: string | null
          accepted_by: string | null
          created_at: string
          expires_at: string
          id: string
          invitation_status: string
          invitation_token: string
          invited_by: string
          invited_email: string
          member_role: string
          organization_id: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          accepted_by?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          invitation_status?: string
          invitation_token?: string
          invited_by: string
          invited_email: string
          member_role: string
          organization_id: string
        }
        Update: {
          accepted_at?: string | null
          accepted_by?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          invitation_status?: string
          invitation_token?: string
          invited_by?: string
          invited_email?: string
          member_role?: string
          organization_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_invitations_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_join_requests: {
        Row: {
          created_at: string
          id: string
          organization_id: string
          request_message: string | null
          requested_role: string
          requester_user_id: string
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          organization_id: string
          request_message?: string | null
          requested_role: string
          requester_user_id: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          organization_id?: string
          request_message?: string | null
          requested_role?: string
          requester_user_id?: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_join_requests_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_material_inventory: {
        Row: {
          added_by: string
          created_at: string
          expires_on: string | null
          id: string
          lot_number: string | null
          material_id: string
          organization_id: string
          quantity: number
          storage_location: string | null
          unit: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          added_by: string
          created_at?: string
          expires_on?: string | null
          id?: string
          lot_number?: string | null
          material_id: string
          organization_id: string
          quantity?: number
          storage_location?: string | null
          unit: string
          updated_at?: string
        }
        Update: {
          added_by?: string
          created_at?: string
          expires_on?: string | null
          id?: string
          lot_number?: string | null
          material_id?: string
          organization_id?: string
          quantity?: number
          storage_location?: string | null
          unit?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_material_inventory_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "materials_catalog"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organization_material_inventory_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_member_events: {
        Row: {
          actor_user_id: string | null
          created_at: string
          event_type: string
          id: string
          member_user_id: string
          membership_id: string | null
          metadata: NonNullable<Json>
          new_role: string | null
          new_status: string | null
          organization_id: string
          previous_role: string | null
          previous_status: string | null
          reason: string | null
        }
        ComputedFields: never
        Insert: {
          actor_user_id?: string | null
          created_at?: string
          event_type: string
          id?: string
          member_user_id: string
          membership_id?: string | null
          metadata?: NonNullable<Json>
          new_role?: string | null
          new_status?: string | null
          organization_id: string
          previous_role?: string | null
          previous_status?: string | null
          reason?: string | null
        }
        Update: {
          actor_user_id?: string | null
          created_at?: string
          event_type?: string
          id?: string
          member_user_id?: string
          membership_id?: string | null
          metadata?: NonNullable<Json>
          new_role?: string | null
          new_status?: string | null
          organization_id?: string
          previous_role?: string | null
          previous_status?: string | null
          reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "organization_member_events_membership_id_fkey"
            columns: ["membership_id"]
            isOneToOne: false
            referencedRelation: "organization_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organization_member_events_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_members: {
        Row: {
          created_at: string
          end_reason: string | null
          ended_at: string | null
          ended_by: string | null
          id: string
          invited_by: string | null
          joined_at: string
          member_role: string
          membership_status: string
          organization_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          end_reason?: string | null
          ended_at?: string | null
          ended_by?: string | null
          id?: string
          invited_by?: string | null
          joined_at?: string
          member_role: string
          membership_status?: string
          organization_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          end_reason?: string | null
          ended_at?: string | null
          ended_by?: string | null
          id?: string
          invited_by?: string | null
          joined_at?: string
          member_role?: string
          membership_status?: string
          organization_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_members_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_review_events: {
        Row: {
          action: string
          actor_user_id: string
          created_at: string
          id: string
          new_status: string
          note: string | null
          organization_id: string
          previous_status: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_user_id: string
          created_at?: string
          id?: string
          new_status: string
          note?: string | null
          organization_id: string
          previous_status: string
        }
        Update: {
          action?: string
          actor_user_id?: string
          created_at?: string
          id?: string
          new_status?: string
          note?: string | null
          organization_id?: string
          previous_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_review_events_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organizations: {
        Row: {
          country_code: string | null
          created_at: string
          created_by: string
          description: string | null
          display_name: string
          id: string
          legal_name: string | null
          organization_type: string
          registration_number: string | null
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          updated_at: string
          website: string | null
        }
        ComputedFields: never
        Insert: {
          country_code?: string | null
          created_at?: string
          created_by: string
          description?: string | null
          display_name: string
          id?: string
          legal_name?: string | null
          organization_type: string
          registration_number?: string | null
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          updated_at?: string
          website?: string | null
        }
        Update: {
          country_code?: string | null
          created_at?: string
          created_by?: string
          description?: string | null
          display_name?: string
          id?: string
          legal_name?: string | null
          organization_type?: string
          registration_number?: string | null
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          updated_at?: string
          website?: string | null
        }
        Relationships: []
      }
      payment_transactions: {
        Row: {
          amount: number
          created_at: string
          currency: string
          external_reference: string | null
          id: string
          order_id: string
          order_type: string
          provider: string
          provider_metadata: NonNullable<Json>
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          currency: string
          external_reference?: string | null
          id?: string
          order_id: string
          order_type: string
          provider: string
          provider_metadata?: NonNullable<Json>
          status?: string
          updated_at?: string
        }
        Update: {
          amount?: number
          created_at?: string
          currency?: string
          external_reference?: string | null
          id?: string
          order_id?: string
          order_type?: string
          provider?: string
          provider_metadata?: NonNullable<Json>
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      physical_lab_profiles: {
        Row: {
          accreditation_details: NonNullable<Json>
          address: string | null
          capabilities: NonNullable<Json>
          contact_email: string | null
          contact_phone: string | null
          created_at: string
          id: string
          organization_id: string
          updated_at: string
          verification_status: string
          verified_at: string | null
          verified_by: string | null
        }
        ComputedFields: never
        Insert: {
          accreditation_details?: NonNullable<Json>
          address?: string | null
          capabilities?: NonNullable<Json>
          contact_email?: string | null
          contact_phone?: string | null
          created_at?: string
          id?: string
          organization_id: string
          updated_at?: string
          verification_status?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          accreditation_details?: NonNullable<Json>
          address?: string | null
          capabilities?: NonNullable<Json>
          contact_email?: string | null
          contact_phone?: string | null
          created_at?: string
          id?: string
          organization_id?: string
          updated_at?: string
          verification_status?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "physical_lab_profiles_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      product_catalog: {
        Row: {
          active: boolean
          category: string | null
          created_at: string
          currency: string
          description: string | null
          id: string
          sku: string
          specifications: NonNullable<Json>
          title: string
          unit_label: string
          unit_price: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          category?: string | null
          created_at?: string
          currency?: string
          description?: string | null
          id?: string
          sku: string
          specifications?: NonNullable<Json>
          title: string
          unit_label?: string
          unit_price: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          category?: string | null
          created_at?: string
          currency?: string
          description?: string | null
          id?: string
          sku?: string
          specifications?: NonNullable<Json>
          title?: string
          unit_label?: string
          unit_price?: number
          updated_at?: string
        }
        Relationships: []
      }
      product_order_events: {
        Row: {
          actor_user_id: string | null
          created_at: string
          event_type: string
          id: string
          metadata: NonNullable<Json>
          new_status: string | null
          note: string | null
          order_id: string
          previous_status: string | null
        }
        ComputedFields: never
        Insert: {
          actor_user_id?: string | null
          created_at?: string
          event_type: string
          id?: string
          metadata?: NonNullable<Json>
          new_status?: string | null
          note?: string | null
          order_id: string
          previous_status?: string | null
        }
        Update: {
          actor_user_id?: string | null
          created_at?: string
          event_type?: string
          id?: string
          metadata?: NonNullable<Json>
          new_status?: string | null
          note?: string | null
          order_id?: string
          previous_status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "product_order_events_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "product_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      product_orders: {
        Row: {
          created_at: string
          currency: string
          id: string
          order_number: string
          organization_id: string | null
          payment_status: string
          shipping_address: NonNullable<Json>
          shipping_amount: number
          status: string
          subtotal_amount: number
          total_amount: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          currency: string
          id?: string
          order_number: string
          organization_id?: string | null
          payment_status?: string
          shipping_address?: NonNullable<Json>
          shipping_amount?: number
          status?: string
          subtotal_amount: number
          total_amount: number
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          currency?: string
          id?: string
          order_number?: string
          organization_id?: string | null
          payment_status?: string
          shipping_address?: NonNullable<Json>
          shipping_amount?: number
          status?: string
          subtotal_amount?: number
          total_amount?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_orders_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          email: string | null
          full_name: string | null
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          full_name?: string | null
          id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      project_assets: {
        Row: {
          asset_type: string
          created_at: string
          created_by: string
          file_size_bytes: number | null
          filename: string | null
          id: string
          metadata: NonNullable<Json>
          mime_type: string | null
          project_id: string
          storage_path: string
        }
        ComputedFields: never
        Insert: {
          asset_type: string
          created_at?: string
          created_by: string
          file_size_bytes?: number | null
          filename?: string | null
          id?: string
          metadata?: NonNullable<Json>
          mime_type?: string | null
          project_id: string
          storage_path: string
        }
        Update: {
          asset_type?: string
          created_at?: string
          created_by?: string
          file_size_bytes?: number | null
          filename?: string | null
          id?: string
          metadata?: NonNullable<Json>
          mime_type?: string | null
          project_id?: string
          storage_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_assets_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "research_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      project_members: {
        Row: {
          added_by: string | null
          ended_at: string | null
          id: string
          joined_at: string
          member_role: string
          membership_status: string
          project_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          added_by?: string | null
          ended_at?: string | null
          id?: string
          joined_at?: string
          member_role: string
          membership_status?: string
          project_id: string
          user_id: string
        }
        Update: {
          added_by?: string | null
          ended_at?: string | null
          id?: string
          joined_at?: string
          member_role?: string
          membership_status?: string
          project_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_members_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "research_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      research_articles: {
        Row: {
          created_at: string
          created_by: string
          current_version: number
          id: string
          project_id: string
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          current_version?: number
          id?: string
          project_id: string
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          current_version?: number
          id?: string
          project_id?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "research_articles_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "research_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      research_citations: {
        Row: {
          article_version_id: string
          citation_text: string
          created_at: string
          doi: string | null
          id: string
          position: number
          source_url: string | null
        }
        ComputedFields: never
        Insert: {
          article_version_id: string
          citation_text: string
          created_at?: string
          doi?: string | null
          id?: string
          position?: number
          source_url?: string | null
        }
        Update: {
          article_version_id?: string
          citation_text?: string
          created_at?: string
          doi?: string | null
          id?: string
          position?: number
          source_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "research_citations_article_version_id_fkey"
            columns: ["article_version_id"]
            isOneToOne: false
            referencedRelation: "article_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      research_projects: {
        Row: {
          created_at: string
          created_by: string
          description: string | null
          id: string
          organization_id: string | null
          owner_user_id: string
          status: string
          title: string
          updated_at: string
          visibility: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          description?: string | null
          id?: string
          organization_id?: string | null
          owner_user_id: string
          status?: string
          title: string
          updated_at?: string
          visibility?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          description?: string | null
          id?: string
          organization_id?: string | null
          owner_user_id?: string
          status?: string
          title?: string
          updated_at?: string
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "research_projects_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      review_comments: {
        Row: {
          author_user_id: string
          comment: string
          created_at: string
          id: string
          resolved: boolean
          review_request_id: string
        }
        ComputedFields: never
        Insert: {
          author_user_id: string
          comment: string
          created_at?: string
          id?: string
          resolved?: boolean
          review_request_id: string
        }
        Update: {
          author_user_id?: string
          comment?: string
          created_at?: string
          id?: string
          resolved?: boolean
          review_request_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "review_comments_review_request_id_fkey"
            columns: ["review_request_id"]
            isOneToOne: false
            referencedRelation: "review_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      review_requests: {
        Row: {
          article_id: string
          created_at: string
          due_at: string | null
          id: string
          requester_user_id: string
          reviewer_user_id: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          article_id: string
          created_at?: string
          due_at?: string | null
          id?: string
          requester_user_id: string
          reviewer_user_id?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          article_id?: string
          created_at?: string
          due_at?: string | null
          id?: string
          requester_user_id?: string
          reviewer_user_id?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "review_requests_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "research_articles"
            referencedColumns: ["id"]
          },
        ]
      }
      safety_assessments: {
        Row: {
          controls: NonNullable<Json>
          created_at: string
          created_by: string
          hazard_level: string
          hazards: NonNullable<Json>
          id: string
          ppe: string | null
          project_id: string
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          run_id: string | null
          status: string
          updated_at: string
          waste_disposal: string | null
        }
        ComputedFields: never
        Insert: {
          controls?: NonNullable<Json>
          created_at?: string
          created_by: string
          hazard_level?: string
          hazards?: NonNullable<Json>
          id?: string
          ppe?: string | null
          project_id: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          run_id?: string | null
          status?: string
          updated_at?: string
          waste_disposal?: string | null
        }
        Update: {
          controls?: NonNullable<Json>
          created_at?: string
          created_by?: string
          hazard_level?: string
          hazards?: NonNullable<Json>
          id?: string
          ppe?: string | null
          project_id?: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          run_id?: string | null
          status?: string
          updated_at?: string
          waste_disposal?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "safety_assessments_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "research_projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "safety_assessments_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "experiment_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      support_tickets: {
        Row: {
          assigned_to: string | null
          created_at: string
          description: string
          id: string
          organization_id: string | null
          priority: string
          requester_user_id: string
          status: string
          subject: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          created_at?: string
          description: string
          id?: string
          organization_id?: string | null
          priority?: string
          requester_user_id: string
          status?: string
          subject: string
          updated_at?: string
        }
        Update: {
          assigned_to?: string | null
          created_at?: string
          description?: string
          id?: string
          organization_id?: string | null
          priority?: string
          requester_user_id?: string
          status?: string
          subject?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_tickets_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      system_feature_flags: {
        Row: {
          description: string | null
          enabled: boolean
          flag_key: string
          id: string
          rollout_percentage: number
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          description?: string | null
          enabled?: boolean
          flag_key: string
          id?: string
          rollout_percentage?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          description?: string | null
          enabled?: boolean
          flag_key?: string
          id?: string
          rollout_percentage?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      accept_lab_service_quote: {
        Args: { target_quote_id: string }
        Returns: string
      }
      accept_organization_invitation: {
        Args: { target_token: string }
        Returns: string
      }
      add_conversation_member: {
        Args: { target_conversation_id: string; target_user_id: string }
        Returns: undefined
      }
      add_project_member: {
        Args: {
          target_project_id: string
          target_role: string
          target_user_id: string
        }
        Returns: undefined
      }
      checkout_product_cart: {
        Args: { shipping_address?: Json; target_cart_id: string }
        Returns: string
      }
      claim_ai_task: { Args: { target_task_id: string }; Returns: Json }
      create_organization_invitation: {
        Args: {
          target_email: string
          target_organization_id: string
          target_role: string
        }
        Returns: {
          expires_at: string
          invitation_id: string
          invitation_token: string
        }[]
      }
      end_organization_membership: {
        Args: { reason?: string; target_membership_id: string }
        Returns: undefined
      }
      enqueue_ai_task: {
        Args: {
          target_agent?: string
          task_description?: string
          task_input?: Json
          task_priority?: number
          task_title: string
          task_type: string
        }
        Returns: string
      }
      finish_ai_task: {
        Args: {
          failure_code?: string
          failure_message?: string
          output?: Json
          succeeded: boolean
          target_run_id: string
          target_task_id: string
        }
        Returns: undefined
      }
      publish_research_article: {
        Args: { target_article_id: string }
        Returns: undefined
      }
      review_article_request: {
        Args: {
          comment_text?: string
          decision: string
          target_review_request_id: string
        }
        Returns: undefined
      }
      review_organization: {
        Args: {
          target_note?: string
          target_organization_id: string
          target_status: string
        }
        Returns: {
          organization_id: string
          organization_name: string
          organization_status: string
          reviewed_at: string
        }[]
      }
      review_organization_join_request: {
        Args: {
          decision: string
          review_note?: string
          target_request_id: string
        }
        Returns: undefined
      }
      review_safety_assessment: {
        Args: {
          decision: string
          review_note?: string
          target_assessment_id: string
        }
        Returns: undefined
      }
      revoke_organization_invitation: {
        Args: { target_invitation_id: string }
        Returns: undefined
      }
      submit_article_for_review: {
        Args: { target_article_id: string; target_reviewer_user_id?: string }
        Returns: string
      }
      submit_organization_join_request: {
        Args: {
          request_message?: string
          target_organization_id: string
          target_role: string
        }
        Returns: string
      }
      verify_physical_lab: {
        Args: { approved: boolean; target_profile_id: string }
        Returns: undefined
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
