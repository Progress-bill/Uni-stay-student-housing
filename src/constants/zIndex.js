/**
 * Canonical Z-Index Layer Scale for Off-Campus Portal.
 *
 * Stacking order (lowest -> highest):
 *   BASE_CONTENT (0)   : Page canvas, room carousels, isolated MapView (`isolate z-0`)
 *   STICKY_FILTER (10) : Natural-scroll FilterBar & card overlays
 *   STICKY_HEADER (30) : Sticky frosted top Navbar
 *   FLOATING_UI (40)   : FloatingAgentWidget map switcher, WhatsApp FAB, InstallAppBanner, Video PiP
 *   MODAL_BASE (100)   : Primary modals via React Portal (AdminPanelModal, AddRoomModal, BecomeAgentModal, DeleteRequestModal, VideoPlayerModal)
 *   MODAL_NESTED (120) : Nested/stacked sub-modals via React Portal (EditRoomModal inside AdminPanel, SuspendAgentModal, DeleteConfirmModal)
 *   MODAL_AUTH (140)   : Sign-In overlay (AuthModal) — always layers above standard & nested modals on session expiry
 *   MODAL_CRITICAL (160): VideoPlayerModal CSS Fullscreen & Session Revocation modal
 *   TOAST_POPOVER (180): Top-level toasts & notifications
 */
export const Z_INDEX = {
  BASE_CONTENT: 0,
  STICKY_FILTER: 10,
  STICKY_HEADER: 30,
  FLOATING_UI: 40,
  MODAL_BASE: 100,
  MODAL_NESTED: 120,
  MODAL_AUTH: 140,
  MODAL_CRITICAL: 160,
  TOAST_POPOVER: 180
};

export const PORTAL_TIER_Z = {
  floating: Z_INDEX.FLOATING_UI,
  base: Z_INDEX.MODAL_BASE,
  nested: Z_INDEX.MODAL_NESTED,
  auth: Z_INDEX.MODAL_AUTH,
  critical: Z_INDEX.MODAL_CRITICAL,
  toast: Z_INDEX.TOAST_POPOVER
};
