-- =====================================================================
-- Migration 020: Reassign Diwali Batch Members (Thennarasu E & Nivas V)
-- Moves Thennarasu E and Nivas V records from Winter 2026 to Diwali batch
-- =====================================================================

DO $$
DECLARE
  v_diwali_batch_id uuid := 'a549765e-b7ef-4da8-abd4-84e4fff356dc';
  v_uids uuid[] := ARRAY[
    '26176bb6-b51e-458f-a1db-97ebd2565d0f'::uuid, -- Thennarasu E (ethennarasu29@gmail.com)
    'e7b1c687-2055-4061-a1c7-a035f385fe08'::uuid  -- Nivas V (nivasvelu54@gmail.com)
  ];
BEGIN
  -- Reassign assessment attempts
  UPDATE public.assessment_attempts
  SET batch_id = v_diwali_batch_id
  WHERE user_id = ANY(v_uids);

  -- Reassign enrollments
  UPDATE public.enrollments
  SET batch_id = v_diwali_batch_id
  WHERE user_id = ANY(v_uids);

  -- Reassign scholarship coupons
  UPDATE public.scholarship_coupons
  SET batch_id = v_diwali_batch_id
  WHERE user_id = ANY(v_uids);

  -- Reassign payment orders if any exist
  UPDATE public.payment_orders
  SET batch_id = v_diwali_batch_id
  WHERE user_id = ANY(v_uids);
END $$;
