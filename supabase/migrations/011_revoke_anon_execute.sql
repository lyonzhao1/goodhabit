-- ============================================================
-- 迁移 011：显式收回 anon 对全部业务 RPC 的执行权限
--
-- 背景：Supabase 项目带有「默认权限」，新建函数会自动授予 anon /
--       authenticated 执行权。仅 REVOKE FROM PUBLIC 不够——anon 拿到的
--       是默认权限里的显式授予，必须再 REVOKE FROM anon 才真正收口。
--       体检曾发现 child_dashboard 仍可被 anon 执行，即此原因。
--
-- 幂等：可重复执行。
-- ============================================================

REVOKE EXECUTE ON FUNCTION complete_task(UUID, UUID, TEXT) FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION complete_task(UUID, UUID, TEXT) TO authenticated;

REVOKE EXECUTE ON FUNCTION adjust_points(UUID, UUID, INTEGER, TEXT) FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION adjust_points(UUID, UUID, INTEGER, TEXT) TO authenticated;

REVOKE EXECUTE ON FUNCTION request_redemption(UUID, UUID) FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION request_redemption(UUID, UUID) TO authenticated;

REVOKE EXECUTE ON FUNCTION confirm_redemption(UUID) FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION confirm_redemption(UUID) TO authenticated;

REVOKE EXECUTE ON FUNCTION cancel_redemption(UUID) FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION cancel_redemption(UUID) TO authenticated;

REVOKE EXECUTE ON FUNCTION child_dashboard(UUID, TEXT, BOOLEAN) FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION child_dashboard(UUID, TEXT, BOOLEAN) TO authenticated;

REVOKE EXECUTE ON FUNCTION mark_fulfilled(UUID) FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION mark_fulfilled(UUID) TO authenticated;

REVOKE EXECUTE ON FUNCTION undo_redemption(UUID) FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION undo_redemption(UUID) TO authenticated;

REVOKE EXECUTE ON FUNCTION set_pin(TEXT) FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION set_pin(TEXT) TO authenticated;

REVOKE EXECUTE ON FUNCTION verify_pin(TEXT) FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION verify_pin(TEXT) TO authenticated;

REVOKE EXECUTE ON FUNCTION pin_status() FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION pin_status() TO authenticated;