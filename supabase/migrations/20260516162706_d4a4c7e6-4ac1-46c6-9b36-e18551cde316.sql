-- 1. Add 'channel' to conversation type enum
ALTER TYPE conversation_type ADD VALUE IF NOT EXISTS 'channel';
