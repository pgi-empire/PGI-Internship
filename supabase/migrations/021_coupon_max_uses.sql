-- =====================================================================
-- Migration 021: Add max_uses and times_used to scholarship_coupons
-- Supports multi-member usage limits and usage tracking for custom coupons
-- =====================================================================

ALTER TABLE public.scholarship_coupons
  ADD COLUMN IF NOT EXISTS max_uses integer DEFAULT 1,
  ADD COLUMN IF NOT EXISTS times_used integer DEFAULT 0;

COMMENT ON COLUMN public.scholarship_coupons.max_uses IS 'Maximum number of distinct candidates who can redeem this coupon (NULL for unlimited)';
COMMENT ON COLUMN public.scholarship_coupons.times_used IS 'Number of times this coupon has been redeemed by enrolled candidates';
