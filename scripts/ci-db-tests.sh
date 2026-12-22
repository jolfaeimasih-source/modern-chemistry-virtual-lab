#!/usr/bin/env bash
set -euo pipefail

# Use an isolated local stack and replay the tracked migrations in the same
# dependency order recorded by the deployed Supabase project. The filenames
# stay untouched; this manifest is only for clean-database CI bootstrap.
migrations=(
  supabase/migrations/20261221142850_auth_profiles_and_default_roles.sql
  supabase/migrations/20261221142920_lock_auth_trigger_functions.sql
  supabase/migrations/20261222163000_organization_accounts_and_memberships.sql
  supabase/migrations/20261222140000_organization_member_invitations.sql
  supabase/migrations/20261222140100_lock_membership_identity_columns.sql
  supabase/migrations/20261222150000_harden_invitation_rpc_execution.sql
  supabase/migrations/20261222170000_central_intelligence_foundation.sql
  supabase/migrations/20261222170500_optimize_ai_control_plane_rls_policies.sql
  supabase/migrations/20261222154908_global_admin_organization_review.sql
  supabase/migrations/20261222154951_guard_organization_status_changes.sql
  supabase/migrations/20261222180000_organization_access_hardening.sql
  supabase/migrations/20261223090000_secure_ai_task_enqueue.sql
  supabase/migrations/20261223110000_local_model_task_processing.sql
  supabase/migrations/20261223110000_local_model_task_processing.sql
)

for migration in "${migrations[@]}"; do
  echo "Applying CI fixture SQL: $migration"
  PGPASSWORD=postgres psql --host 127.0.0.1 --port 54352 --username postgres --dbname postgres --set ON_ERROR_STOP=1 --file "$migration"
done

mkdir -p .ci/supabase/tests
cp supabase/tests/organization_access_hardening.test.sql .ci/supabase/tests/
supabase --workdir .ci test db
