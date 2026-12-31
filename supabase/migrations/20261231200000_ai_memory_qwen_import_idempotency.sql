-- Make Qwen draft import idempotent under concurrent admin submissions.
-- Existing duplicate provenance was checked before adding this constraint.
create unique index if not exists ai_memory_qwen_curation_source_reference_uidx
  on public.ai_memory(source_reference)
  where source_type = 'qwen_knowledge_curation' and source_reference is not null;
