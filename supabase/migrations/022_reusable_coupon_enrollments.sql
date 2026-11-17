-- =====================================================================
-- Migration 022: Drop single-use coupon unique index on enrollments
-- Supports multi-member coupons (max_uses > 1) and reusable coupons
-- =====================================================================

-- 1. Drop the single-use index that prevented multiple enrollments with the same coupon_id
DROP INDEX IF EXISTS public.enrollments_single_use_coupon_idx;

-- 2. Prevent the same student from redeeming the same coupon multiple times
CREATE UNIQUE INDEX IF NOT EXISTS enrollments_user_coupon_uq
  ON public.enrollments(user_id, coupon_id)
  WHERE coupon_id IS NOT NULL;
