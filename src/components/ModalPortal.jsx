import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { PORTAL_TIER_Z } from '../constants/zIndex';

const PORTAL_ROOT_ID = 'offcampus-portal-root';

// Module-level stack of active blocking modals for deterministic Escape, scroll-lock, and background inertness
const activeBlockingStack = [];
let savedBodyOverflow = null;
let keydownListenerAttached = false;

function getOrCreatePortalRoot() {
  if (typeof document === 'undefined') return null;
  let el = document.getElementById(PORTAL_ROOT_ID);
  if (!el) {
    el = document.createElement('div');
    el.id = PORTAL_ROOT_ID;
    document.body.appendChild(el);
  }
  return el;
}

function handleGlobalKeyDown(e) {
  if (e.key !== 'Escape' || activeBlockingStack.length === 0) return;
  const topModal = activeBlockingStack[activeBlockingStack.length - 1];
  if (topModal && topModal.closeOnEscape && typeof topModal.onClose === 'function') {
    e.preventDefault();
    e.stopPropagation();
    topModal.onClose();
  }
}

function syncBackgroundLock() {
  if (typeof document === 'undefined') return;
  const appRoot = document.getElementById('root');
  const hasBlockingModal = activeBlockingStack.length > 0;

  if (hasBlockingModal) {
    if (savedBodyOverflow === null) {
      savedBodyOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
    }
    if (appRoot) {
      appRoot.inert = true;
      appRoot.setAttribute('aria-hidden', 'true');
    }
    if (!keydownListenerAttached) {
      window.addEventListener('keydown', handleGlobalKeyDown);
      keydownListenerAttached = true;
    }
  } else {
    if (savedBodyOverflow !== null) {
      document.body.style.overflow = savedBodyOverflow;
      savedBodyOverflow = null;
    }
    if (appRoot) {
      appRoot.inert = false;
      appRoot.removeAttribute('aria-hidden');
    }
    if (keydownListenerAttached) {
      window.removeEventListener('keydown', handleGlobalKeyDown);
      keydownListenerAttached = false;
    }
  }
}

/**
 * ModalPortal renders modals/overlays outside `#root` into `#offcampus-portal-root`
 * with deterministic z-index tiers, body scroll locking, background `#root` `inert`
 * pointer/focus blocking, and topmost-only Escape key handling for nested modals.
 */
export default function ModalPortal({
  isOpen = true,
  tier = 'base',
  blockBackground = true,
  closeOnEscape = true,
  onClose,
  children
}) {
  const entryRef = useRef({
    id: Symbol('modal-portal'),
    onClose,
    closeOnEscape
  });

  // Always keep latest callbacks on the stack entry without re-pushing
  entryRef.current.onClose = onClose;
  entryRef.current.closeOnEscape = closeOnEscape;

  useEffect(() => {
    if (!isOpen || !blockBackground) return;

    const entry = entryRef.current;
    activeBlockingStack.push(entry);
    syncBackgroundLock();

    return () => {
      const idx = activeBlockingStack.indexOf(entry);
      if (idx !== -1) {
        activeBlockingStack.splice(idx, 1);
      }
      syncBackgroundLock();
    };
  }, [isOpen, blockBackground]);

  if (!isOpen) return null;

  const portalRoot = getOrCreatePortalRoot();
  if (!portalRoot) return null;

  const zIndex = PORTAL_TIER_Z[tier] ?? PORTAL_TIER_Z.base;

  return createPortal(
    <div
      data-portal-tier={tier}
      style={{ zIndex }}
      className={blockBackground ? 'fixed inset-0 isolate' : 'contents'}
    >
      {children}
    </div>,
    portalRoot
  );
}
