import React, { useState, useEffect } from 'react';
import { 
  X, 
  ShieldCheck, 
  UserCheck, 
  UserX, 
  Users, 
  Home, 
  Check, 
  Clock, 
  Phone, 
  MapPin, 
  RefreshCw, 
  MessageCircle,
  Building2,
  Lock,
  Trash2,
  AlertTriangle,
  ShieldAlert,
  AlertOctagon,
  Search,
  CheckCircle2,
  Cloud,
  HardDrive,
  ExternalLink,
  BarChart3,
  Database,
  Edit3,
  KeyRound,
  Eye,
  EyeOff,
  Headphones,
  HeartHandshake,
  FileCheck2,
  HelpCircle,
  Save
} from 'lucide-react';
import EditRoomModal from './EditRoomModal';
import CountryPhoneInput from './CountryPhoneInput';
import ModalPortal from './ModalPortal';
import { useAdminSession, useSessionCountdown } from '../context/AuthContext';
import { invalidateListingsCache } from '../utils/cacheInvalidation';

// Isolated countdown badge so ticking every second NEVER re-renders the entire AdminPanelModal tree
function AdminSessionTimerBadge() {
  const remainingMs = useSessionCountdown();
  if (remainingMs <= 0) return null;

  const totalSeconds = Math.max(0, Math.ceil(remainingMs / 1000));
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  const formatted = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9.5px] sm:text-[10px] font-mono font-bold border shrink-0 whitespace-nowrap ${
        remainingMs <= 120000
          ? 'bg-rose-500/20 text-rose-200 border-rose-400/40 animate-pulse'
          : 'bg-white/10 text-slate-200 border-white/15'
      }`}
      title="Remaining admin session time"
    >
      <Clock className="w-2.5 h-2.5 shrink-0" />
      {formatted}
    </span>
  );
}

export default function AdminPanelModal({ 
  isOpen, 
  onClose, 
  listings, 
  onUpdateRoomStatus, 
  onRefreshListings,
  onRoomUpdated,
  onListingDeleted,
  onShowToast
}) {
  const {
    user,
    isAdmin,
    adminActiveTab: activeTab,
    setAdminActiveTab: setActiveTab,
    updateSessionCredentials
  } = useAdminSession();

  const [editingRoom, setEditingRoom] = useState(null);

  // Admin Credentials (Change Phone Number & Password) widget state
  const [credCurrentPassword, setCredCurrentPassword] = useState('');
  const [credNewPhone, setCredNewPhone] = useState(user?.phone || '');
  const [credNewPassword, setCredNewPassword] = useState('');
  const [credConfirmPassword, setCredConfirmPassword] = useState('');
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [savingCredentials, setSavingCredentials] = useState(false);
  const [credError, setCredError] = useState('');
  const [credSuccess, setCredSuccess] = useState('');

  useEffect(() => {
    if (user?.phone) {
      setCredNewPhone(user.phone);
    }
  }, [user?.phone]);

  const handleUpdateAdminCredentials = async (e) => {
    e.preventDefault();
    setCredError('');
    setCredSuccess('');

    if (!credCurrentPassword) {
      setCredError('Please enter your current password to confirm changes.');
      return;
    }

    if (credNewPassword && credNewPassword.length < 6) {
      setCredError('New password must be at least 6 characters long.');
      return;
    }

    if (credNewPassword && credNewPassword !== credConfirmPassword) {
      setCredError('New password and confirmation do not match.');
      return;
    }

    setSavingCredentials(true);
    try {
      const res = await fetch('/api/admin/credentials', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentPassword: credCurrentPassword,
          newPhone: credNewPhone.trim(),
          newPassword: credNewPassword || undefined
        })
      });
      const data = await res.json();
      if (data.success && data.user) {
        updateSessionCredentials({
          user: data.user,
          token: data.token,
          expiresAt: data.expiresAt
        });
        setCredCurrentPassword('');
        setCredNewPassword('');
        setCredConfirmPassword('');
        setCredSuccess(data.message || 'Admin credentials updated successfully!');
      } else {
        setCredError(data.message || 'Could not update credentials.');
      }
    } catch (err) {
      console.error('Credential update failed:', err);
      setCredError('Server connection error. Please try again.');
    } finally {
      setSavingCredentials(false);
    }
  };
  const [applications, setApplications] = useState([]);
  const [loadingApps, setLoadingApps] = useState(false);
  const [appError, setAppError] = useState('');
  const [actionInProgress, setActionInProgress] = useState(null);

  // Listing Deletion Requests state
  const [deleteRequests, setDeleteRequests] = useState([]);
  const [loadingDelRequests, setLoadingDelRequests] = useState(false);
  const [delReqActionInProgress, setDelReqActionInProgress] = useState(null);

  // Registered Agents Management state
  const [agents, setAgents] = useState([]);
  const [loadingAgents, setLoadingAgents] = useState(false);
  const [agentSearch, setAgentSearch] = useState('');
  const [agentFilter, setAgentFilter] = useState('all'); // 'all' | 'active' | 'suspended'
  const [suspendModalAgent, setSuspendModalAgent] = useState(null);
  const [suspendDuration, setSuspendDuration] = useState('24'); // '12' | '24' | '72' | '168' | '720' | 'custom'
  const [customSuspendHours, setCustomSuspendHours] = useState('');
  const [suspendReason, setSuspendReason] = useState('');
  const [agentActionLoading, setAgentActionLoading] = useState(null);
  const [deleteConfirmAgent, setDeleteConfirmAgent] = useState(null);
  const [deleteListingConfirm, setDeleteListingConfirm] = useState(null); // { listingId, title, requestId?: string }
  const [deletingListingNow, setDeletingListingNow] = useState(false);

  // Neon Postgres read-only health check state
  const [neonHealth, setNeonHealth] = useState({
    status: 'checking', // 'checking' | 'connected' | 'unreachable'
    checkedAt: null,
    database: null,
    error: ''
  });
  const [checkingNeon, setCheckingNeon] = useState(false);

  // Agent Credential Change Notifications (flagged to delete previous account records)
  const [credentialAlerts, setCredentialAlerts] = useState([]);
  const [alertActionLoading, setAlertActionLoading] = useState(null);

  // Disputes, Parent Checkups & Support Tickets (Neon Postgres)
  const [supportTickets, setSupportTickets] = useState([]);
  const [flaggedLandlords, setFlaggedLandlords] = useState([]);
  const [loadingSupport, setLoadingSupport] = useState(false);
  const [supportCategoryFilter, setSupportCategoryFilter] = useState('all'); // 'all' | 'dispute' | 'parent' | 'frro' | 'general'
  const [supportStatusFilter, setSupportStatusFilter] = useState('all'); // 'all' | 'open' | 'in_progress' | 'resolved' | 'dismissed'
  const [supportSearch, setSupportSearch] = useState('');
  const [supportNotesDraft, setSupportNotesDraft] = useState({});
  const [supportActionLoading, setSupportActionLoading] = useState(null);

  const fetchSupportTickets = async () => {
    setLoadingSupport(true);
    try {
      const res = await fetch('/api/admin/support-tickets', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      if (data.success) {
        const list = Array.isArray(data.data) ? data.data : [];
        setSupportTickets(list);
        setFlaggedLandlords(Array.isArray(data.flaggedLandlords) ? data.flaggedLandlords : []);
        setSupportNotesDraft((prev) => {
          const next = { ...prev };
          list.forEach((t) => {
            if (next[t.id] === undefined) {
              next[t.id] = t.adminNotes || '';
            }
          });
          return next;
        });
      }
    } catch (err) {
      console.error('Error fetching support tickets:', err);
    } finally {
      setLoadingSupport(false);
    }
  };

  const handleUpdateSupportTicket = async (ticketId, updates) => {
    setSupportActionLoading(ticketId);
    try {
      const res = await fetch(`/api/admin/support-tickets/${ticketId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates)
      });
      const data = await res.json();
      if (data.success && data.data) {
        setSupportTickets((prev) =>
          prev.map((t) => (t.id === ticketId ? data.data : t))
        );
        setSupportNotesDraft((prev) => ({ ...prev, [ticketId]: data.data.adminNotes || '' }));
        if (onShowToast) {
          onShowToast({
            type: 'success',
            title: 'Support Ticket Updated',
            message: `Ticket ${ticketId} saved to Neon Postgres.`
          });
        }
        fetchSupportTickets();
      } else if (onShowToast) {
        onShowToast({ type: 'error', title: 'Update Failed', message: data.message || 'Could not update ticket.' });
      }
    } catch (err) {
      if (onShowToast) {
        onShowToast({ type: 'error', title: 'Update Failed', message: 'Error reaching server.' });
      }
    } finally {
      setSupportActionLoading(null);
    }
  };

  const handleDeleteSupportTicket = async (ticketId) => {
    setSupportActionLoading(ticketId);
    try {
      const res = await fetch(`/api/admin/support-tickets/${ticketId}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        setSupportTickets((prev) => prev.filter((t) => t.id !== ticketId));
        if (onShowToast) {
          onShowToast({
            type: 'success',
            title: 'Ticket Removed',
            message: `Ticket ${ticketId} deleted from Neon Postgres.`
          });
        }
        fetchSupportTickets();
      }
    } catch (err) {
      console.error('Delete support ticket failed:', err);
    } finally {
      setSupportActionLoading(null);
    }
  };

  const fetchCredentialAlerts = async () => {
    try {
      const res = await fetch('/api/admin/credential-alerts');
      if (!res.ok) return;
      const data = await res.json();
      if (data.success && Array.isArray(data.data)) {
        setCredentialAlerts(data.data);
      }
    } catch (err) {
      console.error('Error fetching credential alerts:', err);
    }
  };

  const handleResolveCredentialAlert = async (alertId, action) => {
    setAlertActionLoading(alertId);
    try {
      const res = await fetch(`/api/admin/credential-alerts/${alertId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action })
      });
      const data = await res.json();
      if (data.success && data.data) {
        setCredentialAlerts((prev) =>
          prev.map((al) => (al.id === alertId ? data.data : al))
        );
        if (action === 'delete_previous') {
          fetchAgents();
          fetchApplications();
        }
      } else {
        alert(data.message || 'Could not update alert');
      }
    } catch (err) {
      alert('Error resolving alert: ' + err.message);
    } finally {
      setAlertActionLoading(null);
    }
  };

  // Check live Neon Postgres connectivity via read-only GET /healthz (runs SELECT 1)
  const checkNeonHealth = async () => {
    setCheckingNeon(true);
    try {
      const res = await fetch('/healthz', { cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      const isHealthy = res.ok && (data.ok === true || data.status === 'ok');
      setNeonHealth({
        status: isHealthy ? 'connected' : 'unreachable',
        checkedAt: data.timestamp || new Date().toISOString(),
        database: data.database || 'neon-postgres',
        error: isHealthy ? '' : (data.message || `HTTP ${res.status}`)
      });
    } catch (err) {
      setNeonHealth({
        status: 'unreachable',
        checkedAt: new Date().toISOString(),
        database: 'disconnected',
        error: err?.message || 'Unable to reach /healthz'
      });
    } finally {
      setCheckingNeon(false);
    }
  };

  // Fetch applications
  const fetchApplications = async () => {
    setLoadingApps(true);
    setAppError('');
    try {
      const res = await fetch('/api/agent-applications');
      const data = await res.json();
      if (data.success) {
        setApplications(data.data || []);
      } else {
        setAppError('Failed to fetch applications.');
      }
    } catch (err) {
      setAppError('Server connection error.');
    } finally {
      setLoadingApps(false);
    }
  };

  // Fetch registered agents
  const fetchAgents = async () => {
    setLoadingAgents(true);
    try {
      const res = await fetch('/api/admin/agents');
      const data = await res.json();
      if (data.success) {
        setAgents(data.data || []);
      }
    } catch (err) {
      console.error('Error fetching agents:', err);
    } finally {
      setLoadingAgents(false);
    }
  };

  // Fetch deletion requests
  const fetchDeleteRequests = async () => {
    setLoadingDelRequests(true);
    try {
      const res = await fetch('/api/delete-requests');
      const data = await res.json();
      if (data.success) {
        setDeleteRequests(data.data || []);
      }
    } catch (err) {
      console.error('Error fetching deletion requests:', err);
    } finally {
      setLoadingDelRequests(false);
    }
  };

  // Live Cloudinary Storage Usage state (populated dynamically from /api/admin/cloudinary/usage)
  const [cloudinaryUsage, setCloudinaryUsage] = useState(null);
  const [loadingUsage, setLoadingUsage] = useState(false);
  const [usageError, setUsageError] = useState('');

  // Fetch live Cloudinary usage metrics only (read-only)
  const fetchCloudinaryUsage = async () => {
    setLoadingUsage(true);
    setUsageError('');
    try {
      const res = await fetch('/api/admin/cloudinary/usage', { cache: 'no-store' });
      const data = await res.json();
      if (data.success && data.data) {
        setCloudinaryUsage(data.data);
      } else if (data.message) {
        setUsageError(data.message);
      }
    } catch (err) {
      console.warn('Could not connect to Cloudinary monitoring service:', err);
      setUsageError('Could not connect to Cloudinary usage service.');
    } finally {
      setLoadingUsage(false);
    }
  };

  useEffect(() => {
    if (isOpen && isAdmin) {
      fetchApplications();
      fetchDeleteRequests();
      fetchAgents();
      fetchCloudinaryUsage();
      fetchCredentialAlerts();
      fetchSupportTickets();
      checkNeonHealth();
    }
  }, [isOpen, isAdmin]);

  useEffect(() => {
    if (isOpen && isAdmin && activeTab === 'cloudinary') {
      checkNeonHealth();
    }
    if (isOpen && isAdmin && activeTab === 'support') {
      fetchSupportTickets();
    }
  }, [isOpen, isAdmin, activeTab]);

  // Immediately wipe nested admin sub-modals if session expires or admin access is revoked
  useEffect(() => {
    if (!isOpen || !isAdmin) {
      setEditingRoom(null);
      setSuspendModalAgent(null);
      setDeleteConfirmAgent(null);
      setDeleteListingConfirm(null);
    }
  }, [isOpen, isAdmin]);

  if (!isOpen || !isAdmin) return null;

  // Handle Approve or Reject for Agent Application
  const handleApplicationAction = async (appId, action) => {
    setActionInProgress(appId);
    try {
      const res = await fetch(`/api/agent-applications/${appId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action })
      });
      const data = await res.json();
      if (data.success) {
        setApplications(prev =>
          prev.map(app => (app.id === appId ? data.data : app))
        );
        if (action === 'approve') {
          fetchAgents();
        }
      } else {
        alert(data.message || 'Action failed');
      }
    } catch (err) {
      alert('Error updating application');
    } finally {
      setActionInProgress(null);
    }
  };

  // Handle Approve (wired to strict DELETE /api/listings/:id cascade) or Reject for Listing Deletion Request
  const handleDeleteRequestAction = async (reqObj, action) => {
    const reqId = typeof reqObj === 'string' ? reqObj : reqObj.id;

    if (action === 'approve' && typeof reqObj === 'object' && reqObj) {
      setDeleteListingConfirm({
        listingId: reqObj.listingId,
        title: reqObj.listingTitle || reqObj.listingId,
        requestId: reqObj.id
      });
      return;
    }

    setDelReqActionInProgress(reqId);
    try {
      const res = await fetch(`/api/delete-requests/${reqId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action })
      });
      const data = await res.json();
      if (data.success) {
        setDeleteRequests(prev =>
          prev.map(r => (r.id === reqId ? data.data : r))
        );
        if (onShowToast) {
          onShowToast({
            type: 'success',
            title: 'Request Rejected',
            message: 'Deletion request was rejected and the listing remains active.'
          });
        }
      } else if (onShowToast) {
        onShowToast({ type: 'error', title: 'Action Failed', message: data.message || 'Could not reject deletion request.' });
      }
    } catch (err) {
      if (onShowToast) {
        onShowToast({ type: 'error', title: 'Action Failed', message: 'Error updating deletion request.' });
      }
    } finally {
      setDelReqActionInProgress(null);
    }
  };

  // Execute confirmed permanent listing deletion via DELETE /api/listings/:id (strict Cloudinary + Neon Postgres cascade)
  const executeAdminDeleteListing = async () => {
    if (!deleteListingConfirm || deletingListingNow) return;
    const { listingId, title, requestId } = deleteListingConfirm;
    setDeletingListingNow(true);
    if (requestId) setDelReqActionInProgress(requestId);

    try {
      const res = await fetch(`/api/listings/${listingId}`, {
        method: 'DELETE',
        cache: 'no-store'
      });

      // If listing was already removed earlier while a deletion request remained pending, resolve the request cleanly
      if (res.status === 404 && requestId) {
        const patchRes = await fetch(`/api/delete-requests/${requestId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'approve' })
        });
        const patchData = await patchRes.json().catch(() => ({}));
        if (patchRes.ok && patchData.success) {
          setDeleteRequests(prev =>
            prev.map(r => (r.id === requestId ? patchData.data : r))
          );
          setDeleteListingConfirm(null);
          await invalidateListingsCache();
          if (onListingDeleted) await onListingDeleted(listingId);
          if (onShowToast) {
            onShowToast({
              type: 'success',
              title: 'Deletion Request Resolved',
              message: `"${title}" was already removed and the request has been marked approved.`
            });
          }
          return;
        }
      }

      if (res.status === 204) {
        const nowIso = new Date().toISOString();
        setDeleteRequests(prev =>
          prev.map(r => (r.listingId === listingId && r.status === 'pending' ? { ...r, status: 'approved', reviewedAt: nowIso } : r))
        );
        setDeleteListingConfirm(null);
        await invalidateListingsCache();
        if (onListingDeleted) await onListingDeleted(listingId);
        fetchCloudinaryUsage();
        if (onShowToast) {
          onShowToast({
            type: 'success',
            title: 'Listing Permanently Deleted',
            message: `"${title}", its 3-part video walkthrough, and photos were removed from Neon Postgres and Cloudinary.`
          });
        }
        return;
      }

      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        const nowIso = new Date().toISOString();
        setDeleteRequests(prev =>
          prev.map(r => (r.listingId === listingId && r.status === 'pending' ? { ...r, status: 'approved', reviewedAt: nowIso } : r))
        );
        setDeleteListingConfirm(null);
        await invalidateListingsCache();
        if (onListingDeleted) await onListingDeleted(listingId);
        fetchCloudinaryUsage();
        if (onShowToast) {
          onShowToast({
            type: 'success',
            title: 'Listing Permanently Deleted',
            message: data.message || `"${title}", its 3-part video walkthrough, and photos were removed from Neon Postgres and Cloudinary.`
          });
        }
      } else if (onShowToast) {
        onShowToast({
          type: 'error',
          title: 'Deletion Failed',
          message: data.message || data.error || `Failed to delete "${title}" (HTTP ${res.status}).`
        });
      }
    } catch (err) {
      console.error('Admin delete listing error:', err);
      if (onShowToast) {
        onShowToast({
          type: 'error',
          title: 'Deletion Failed',
          message: 'Could not reach the backend server to complete Cloudinary and Neon Postgres deletion.'
        });
      }
    } finally {
      setDeletingListingNow(false);
      setDelReqActionInProgress(null);
    }
  };

  // Handle Suspend Agent
  const handleSuspendAgent = async (e) => {
    e.preventDefault();
    if (!suspendModalAgent) return;

    const hours = parseFloat(suspendDuration === 'custom' ? customSuspendHours : suspendDuration);
    if (isNaN(hours) || hours <= 0) {
      alert('Please enter a valid number of hours for suspension.');
      return;
    }

    setAgentActionLoading(suspendModalAgent.id);
    try {
      const res = await fetch(`/api/admin/agents/${suspendModalAgent.id}/suspend`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          durationHours: hours,
          reason: suspendReason.trim() || 'Misconduct or violation of housing guidelines'
        })
      });
      const data = await res.json();
      if (data.success) {
        setAgents(prev => prev.map(a => a.id === suspendModalAgent.id ? data.data : a));
        setSuspendModalAgent(null);
        setSuspendReason('');
        setCustomSuspendHours('');
      } else {
        alert(data.message || 'Failed to suspend agent');
      }
    } catch (err) {
      alert('Error suspending agent');
    } finally {
      setAgentActionLoading(null);
    }
  };

  // Handle Lift Suspension (Unsuspend)
  const handleUnsuspendAgent = async (agentId) => {
    setAgentActionLoading(agentId);
    try {
      const res = await fetch(`/api/admin/agents/${agentId}/unsuspend`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' }
      });
      const data = await res.json();
      if (data.success) {
        setAgents(prev => prev.map(a => a.id === agentId ? data.data : a));
      } else {
        alert(data.message || 'Failed to unsuspend agent');
      }
    } catch (err) {
      alert('Error lifting suspension');
    } finally {
      setAgentActionLoading(null);
    }
  };

  // Handle Delete Agent Account
  const handleDeleteAgent = async (agentId) => {
    setAgentActionLoading(agentId);
    try {
      const res = await fetch(`/api/admin/agents/${agentId}`, {
        method: 'DELETE'
      });
      const data = await res.json();
      if (data.success) {
        setAgents(prev => prev.filter(a => a.id !== agentId));
        setDeleteConfirmAgent(null);
        fetchApplications();
      } else {
        alert(data.message || 'Failed to delete agent');
      }
    } catch (err) {
      alert('Error deleting agent');
    } finally {
      setAgentActionLoading(null);
    }
  };

  // Format WhatsApp message to send to Agent upon approval
  const getAgentApprovalWhatsAppUrl = (app) => {
    if (!app?.phone) return '#';
    const cleanDigits = app.phone.replace(/[^\d]/g, '');
    const message = encodeURIComponent(
      `Hello ${app.fullName}! 🎉\n\nYour House Agent application for Off-Campus has been APPROVED by the Main Admin. Your account credentials are now active.\n\nYou can now sign in at the portal with your phone number (${app.phone}) to list student PG rooms and manage walkthrough video tours.`
    );
    return `https://wa.me/${cleanDigits}?text=${message}`;
  };

  // Format WhatsApp message for managing agent (suspension notice / general)
  const getAgentWhatsAppUrl = (agent, actionType = 'general') => {
    if (!agent?.phone) return '#';
    const cleanDigits = agent.phone.replace(/[^\d]/g, '');
    let msg = '';
    if (actionType === 'suspend') {
      msg = `Hello ${agent.name}. Notice: Your Off-Campus House Agent account has been temporarily suspended until ${agent.suspendedUntil ? new Date(agent.suspendedUntil).toLocaleString() : ''} for: "${agent.suspensionReason || 'Violation of portal guidelines'}". Please contact Main Admin (+91 9041543868) if you wish to appeal.`;
    } else {
      msg = `Hello ${agent.name}, this is the Main Admin from Off-Campus regarding your House Agent account.`;
    }
    return `https://wa.me/${cleanDigits}?text=${encodeURIComponent(msg)}`;
  };

  const pendingAppsCount = applications.filter(a => a.status === 'pending').length;
  const activeAgentsCount = agents.filter(a => a.status !== 'suspended').length;
  const suspendedAgentsCount = agents.filter(a => a.status === 'suspended').length;
  const pendingDelReqCount = deleteRequests.filter(r => r.status === 'pending').length;
  const pendingCredentialAlerts = credentialAlerts.filter(al => al.status === 'pending');
  const openSupportTicketsCount = supportTickets.filter(t => t.status === 'open' || t.status === 'in_progress').length;
  const openDisputesCount = supportTickets.filter(t => t.category === 'dispute' && (t.status === 'open' || t.status === 'in_progress')).length;
  const availableCount = listings.filter(l => l.status === 'available' || !l.status).length;
  const occupiedCount = listings.filter(l => l.status === 'occupied').length;

  const filteredSupportTickets = supportTickets.filter((ticket) => {
    if (supportCategoryFilter !== 'all' && ticket.category !== supportCategoryFilter) return false;
    if (supportStatusFilter !== 'all' && ticket.status !== supportStatusFilter) return false;
    const q = supportSearch.toLowerCase().trim();
    if (!q) return true;
    return (
      ticket.id?.toLowerCase().includes(q) ||
      ticket.senderName?.toLowerCase().includes(q) ||
      ticket.contactPhone?.toLowerCase().includes(q) ||
      ticket.pgRoomName?.toLowerCase().includes(q) ||
      ticket.landlordName?.toLowerCase().includes(q) ||
      ticket.details?.toLowerCase().includes(q)
    );
  });

  const getSupportReplyWhatsAppUrl = (ticket) => {
    if (!ticket?.contactPhone) return '#';
    const digits = ticket.contactPhone.replace(/[^\d]/g, '');
    const msg = `Hello ${ticket.senderName}, this is the Off-Campus Support & Dispute Desk following up on your ticket (${ticket.id})${ticket.pgRoomName ? ` regarding ${ticket.pgRoomName}` : ''}.`;
    return `https://wa.me/${digits}?text=${encodeURIComponent(msg)}`;
  };

  const filteredAgents = agents.filter(agent => {
    const q = agentSearch.toLowerCase().trim();
    const matchesSearch = !q || 
      agent.name?.toLowerCase().includes(q) ||
      agent.phone?.includes(q) ||
      agent.area?.toLowerCase().includes(q);
    const matchesFilter = agentFilter === 'all' || 
      (agentFilter === 'active' && agent.status !== 'suspended') ||
      (agentFilter === 'suspended' && agent.status === 'suspended');
    return matchesSearch && matchesFilter;
  });

  return (
    <>
      <ModalPortal
        isOpen={isOpen && isAdmin}
        tier="base"
        onClose={onClose}
        closeOnEscape={!editingRoom && !suspendModalAgent && !deleteConfirmAgent}
      >
        <div
          style={{ colorScheme: 'light' }}
          onClick={(e) => {
            if (e.target === e.currentTarget && !editingRoom && !suspendModalAgent && !deleteConfirmAgent) {
              onClose();
            }
          }}
          role="dialog"
          aria-modal="true"
          aria-label="Main Admin Control Center"
          className="fixed inset-0 overflow-y-auto overflow-x-hidden bg-slate-950/65 backdrop-blur-xs flex items-start sm:items-center justify-center p-2 sm:p-6 pt-[calc(0.5rem+env(safe-area-inset-top))] pb-[calc(0.5rem+env(safe-area-inset-bottom))]"
        >
          <div className="bg-white text-slate-900 rounded-2xl sm:rounded-3xl shadow-2xl w-full min-w-0 max-w-5xl my-auto overflow-hidden overflow-x-hidden border border-slate-200 animate-in fade-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-3.5 py-3.5 sm:px-6 sm:py-5 border-b border-slate-100 bg-slate-900 text-white min-w-0">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
            <div className="h-9 w-9 sm:h-10 sm:w-10 rounded-xl sm:rounded-2xl bg-gradient-to-tr from-amber-400 to-orange-500 flex items-center justify-center text-slate-950 font-black shadow-md shadow-amber-500/20 shrink-0">
              <ShieldCheck className="w-5 h-5 sm:w-6 sm:h-6" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <h2 className="text-sm sm:text-base font-extrabold text-white leading-tight truncate">Main Admin Control Center</h2>
                <span className="px-2 py-0.5 rounded-full text-[9.5px] sm:text-[10px] font-bold uppercase tracking-wider bg-amber-400/20 text-amber-300 border border-amber-400/30 shrink-0 whitespace-nowrap">
                  Super Admin
                </span>
                <AdminSessionTimerBadge />
              </div>
              <p className="text-[11px] sm:text-xs text-slate-400 truncate mt-0.5">Manage Landlord contacts, agent requests & room statuses</p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close Admin Panel"
            className="p-1.5 rounded-full text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Quick KPI Stat Strip (Responsive 2 -> 3 -> 6 col grid, with 1-click Disputes & Support quick access) */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 sm:gap-2.5 p-3 sm:p-4 bg-slate-50 border-b border-slate-200 text-xs min-w-0 max-w-full">
          <div className="p-2.5 sm:p-3 bg-white rounded-xl border border-slate-200 min-w-0">
            <span className="text-[11px] sm:text-xs text-slate-500 font-medium block leading-tight truncate">Pending Join Requests</span>
            <div className="text-base sm:text-lg font-black text-amber-600 flex items-center gap-1.5 mt-0.5">
              <Clock className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" /> {pendingAppsCount}
            </div>
          </div>
          <div className="p-2.5 sm:p-3 bg-white rounded-xl border border-slate-200 min-w-0">
            <span className="text-[11px] sm:text-xs text-slate-500 font-medium block leading-tight truncate">Registered Agents</span>
            <div className="text-base sm:text-lg font-black text-indigo-600 flex items-center gap-1.5 mt-0.5">
              <UserCheck className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" /> {agents.length}
            </div>
            <div className="text-[10px] text-slate-400 mt-0.5 truncate">
              {activeAgentsCount} active • {suspendedAgentsCount} suspended
            </div>
          </div>
          <div className="p-2.5 sm:p-3 bg-white rounded-xl border border-slate-200 min-w-0">
            <span className="text-[11px] sm:text-xs text-slate-500 font-medium block leading-tight truncate">Pending Delete Req.</span>
            <div className="text-base sm:text-lg font-black text-rose-600 flex items-center gap-1.5 mt-0.5">
              <Trash2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" /> {pendingDelReqCount}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('support')}
            className={`p-2.5 sm:p-3 rounded-xl border text-left transition-all cursor-pointer min-w-0 ${
              activeTab === 'support'
                ? 'bg-emerald-50 border-emerald-400 ring-1 ring-emerald-400/40'
                : openSupportTicketsCount > 0
                ? 'bg-rose-50/70 border-rose-300 hover:border-rose-400'
                : 'bg-white border-slate-200 hover:border-emerald-300'
            }`}
            title="Jump directly to Disputes, Checkups & Support Desk (Neon Postgres)"
          >
            <span className="text-[11px] sm:text-xs text-slate-600 font-semibold block leading-tight truncate">Disputes &amp; Support</span>
            <div className={`text-base sm:text-lg font-black flex items-center gap-1.5 mt-0.5 ${openDisputesCount > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
              <Headphones className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" /> {openSupportTicketsCount}
            </div>
            <div className="text-[10px] text-slate-500 mt-0.5 truncate">
              {openDisputesCount} dispute{openDisputesCount === 1 ? '' : 's'} • {supportTickets.length} total
            </div>
          </button>
          <div className="p-2.5 sm:p-3 bg-white rounded-xl border border-slate-200 min-w-0">
            <span className="text-[11px] sm:text-xs text-slate-500 font-medium block leading-tight truncate">Available Rooms</span>
            <div className="text-base sm:text-lg font-black text-emerald-600 flex items-center gap-1.5 mt-0.5">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 shrink-0" /> {availableCount}
            </div>
          </div>
          <div className="p-2.5 sm:p-3 bg-white rounded-xl border border-slate-200 min-w-0">
            <span className="text-[11px] sm:text-xs text-slate-500 font-medium block leading-tight truncate">Booked / Occupied</span>
            <div className="text-base sm:text-lg font-black text-slate-700 flex items-center gap-1.5 mt-0.5">
              <span className="h-2.5 w-2.5 rounded-full bg-slate-500 shrink-0" /> {occupiedCount}
            </div>
          </div>
        </div>

        {/* Horizontally Scrollable Compact Admin Tab Bar / Navigation Pills (Clean white surface) */}
        <div className="border-b border-slate-200 bg-white min-w-0 max-w-full">
          <div className="flex flex-nowrap items-center gap-1.5 sm:gap-2 px-3 sm:px-6 py-2.5 overflow-x-auto scrollbar-none carousel-track">
            <button
              type="button"
              onClick={() => setActiveTab('applications')}
              className={`inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-bold px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-xl border shrink-0 whitespace-nowrap transition-all cursor-pointer ${
                activeTab === 'applications'
                  ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Users className="w-3.5 h-3.5 shrink-0" />
              <span className="sm:hidden">Join Req</span>
              <span className="hidden sm:inline">Agent Join Requests</span>
              {pendingAppsCount > 0 && (
                <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold leading-none ${
                  activeTab === 'applications'
                    ? 'bg-white/25 text-white'
                    : 'bg-red-500 text-white animate-pulse'
                }`}>
                  {pendingAppsCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('manage_agents')}
              className={`inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-bold px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-xl border shrink-0 whitespace-nowrap transition-all cursor-pointer ${
                activeTab === 'manage_agents'
                  ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5 shrink-0" />
              <span className="sm:hidden">Agents</span>
              <span className="hidden sm:inline">Manage Agents</span>
              <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold leading-none ${
                activeTab === 'manage_agents'
                  ? 'bg-white/25 text-white'
                  : 'bg-slate-200/80 text-slate-700'
              }`}>
                {agents.length}
              </span>
              {suspendedAgentsCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-500 text-white leading-none" title={`${suspendedAgentsCount} suspended`}>
                  {suspendedAgentsCount}<span className="hidden sm:inline"> susp.</span>
                </span>
              )}
              {pendingCredentialAlerts.length > 0 && (
                <span
                  className="px-1.5 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-600 text-white leading-none animate-pulse"
                  title={`${pendingCredentialAlerts.length} agent credential change alert(s)`}
                >
                  {pendingCredentialAlerts.length} flag
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('del_requests')}
              className={`inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-bold px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-xl border shrink-0 whitespace-nowrap transition-all cursor-pointer ${
                activeTab === 'del_requests'
                  ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Trash2 className="w-3.5 h-3.5 shrink-0" />
              <span className="sm:hidden">Delete Req</span>
              <span className="hidden sm:inline">Deletion Requests</span>
              {pendingDelReqCount > 0 && (
                <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold leading-none ${
                  activeTab === 'del_requests'
                    ? 'bg-white/25 text-white'
                    : 'bg-red-500 text-white animate-pulse'
                }`}>
                  {pendingDelReqCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('support')}
              className={`inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-bold px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-xl border shrink-0 whitespace-nowrap transition-all cursor-pointer ${
                activeTab === 'support'
                  ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Headphones className="w-3.5 h-3.5 shrink-0" />
              <span className="sm:hidden">Disputes</span>
              <span className="hidden sm:inline">Disputes &amp; Support</span>
              {openSupportTicketsCount > 0 && (
                <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold leading-none ${
                  activeTab === 'support'
                    ? 'bg-white/25 text-white'
                    : 'bg-rose-600 text-white animate-pulse'
                }`}>
                  {openSupportTicketsCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('rooms')}
              className={`inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-bold px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-xl border shrink-0 whitespace-nowrap transition-all cursor-pointer ${
                activeTab === 'rooms'
                  ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Home className="w-3.5 h-3.5 shrink-0" />
              <span className="sm:hidden">Rooms</span>
              <span className="hidden sm:inline">Rooms & Landlords</span>
              <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold leading-none ${
                activeTab === 'rooms'
                  ? 'bg-white/25 text-white'
                  : 'bg-slate-200/80 text-slate-700'
              }`}>
                {listings.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('cloudinary')}
              className={`inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-bold px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-xl border shrink-0 whitespace-nowrap transition-all cursor-pointer ${
                activeTab === 'cloudinary'
                  ? 'bg-sky-600 text-white border-sky-600 shadow-xs'
                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Cloud className="w-3.5 h-3.5 shrink-0" />
              <span className="sm:hidden">Cloud</span>
              <span className="hidden sm:inline">Cloud Storage</span>
              {cloudinaryUsage ? (
                <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold leading-none ${
                  activeTab === 'cloudinary'
                    ? 'bg-white/25 text-white'
                    : 'bg-sky-100 text-sky-700'
                }`}>
                  {cloudinaryUsage.credits.usage}/{cloudinaryUsage.credits.limit}
                  <span className="hidden sm:inline"> Credits</span>
                </span>
              ) : (
                <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 leading-none">
                  Cloudinary
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('credentials')}
              className={`inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-bold px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-xl border shrink-0 whitespace-nowrap transition-all cursor-pointer ${
                activeTab === 'credentials'
                  ? 'bg-amber-500 text-slate-950 border-amber-500 shadow-xs'
                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <KeyRound className="w-3.5 h-3.5 shrink-0" />
              <span className="sm:hidden">Credentials</span>
              <span className="hidden sm:inline">Admin Credentials</span>
            </button>
          </div>
        </div>

        {/* Tab Content (Explicit clean white surface) */}
        <div className="bg-white text-slate-900 p-3 sm:p-6 pb-[calc(1.25rem+env(safe-area-inset-bottom))] max-h-[65dvh] overflow-y-auto overflow-x-hidden min-w-0 max-w-full">
          
          {/* TAB 1: AGENT JOIN REQUESTS */}
          {activeTab === 'applications' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-xs text-slate-600 font-medium">
                  Review agent candidates. You must accept their application to activate their account.
                </p>
                <button
                  onClick={fetchApplications}
                  className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
                  title="Refresh"
                >
                  <RefreshCw className={`w-4 h-4 ${loadingApps ? 'animate-spin' : ''}`} />
                </button>
              </div>

              {loadingApps ? (
                <div className="text-center py-12 text-slate-400 text-xs">
                  <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-blue-600" />
                  Loading agent applications...
                </div>
              ) : applications.length === 0 ? (
                <div className="text-center py-12 bg-slate-50 rounded-2xl border border-slate-200 text-xs text-slate-500">
                  No agent applications received yet.
                </div>
              ) : (
                <div className="space-y-3">
                  {applications.map((app) => (
                    <div
                      key={app.id}
                      className={`p-4 rounded-2xl border transition-all ${
                        app.status === 'pending'
                          ? 'bg-amber-50/40 border-amber-200 shadow-xs'
                          : app.status === 'approved'
                          ? 'bg-emerald-50/30 border-emerald-200'
                          : 'bg-slate-50 border-slate-200 opacity-70'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <h4 className="text-sm font-bold text-slate-900">{app.fullName}</h4>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                              app.status === 'pending'
                                ? 'bg-amber-100 text-amber-800'
                                : app.status === 'approved'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-red-100 text-red-800'
                            }`}>
                              {app.status === 'pending' ? 'Needs Your Approval' : app.status}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 font-mono">
                            <span className="flex items-center gap-1 font-bold text-slate-800">
                              <Phone className="w-3.5 h-3.5 text-slate-500" /> {app.phone}
                            </span>
                            {app.area && (
                              <span className="flex items-center gap-1 font-sans text-slate-600">
                                <MapPin className="w-3.5 h-3.5 text-slate-400" /> {app.area}
                              </span>
                            )}
                          </div>

                          {app.experience && (
                            <p className="text-xs text-slate-600 mt-1 italic bg-white/70 p-2 rounded-xl border border-slate-200/60">
                              "{app.experience}"
                            </p>
                          )}
                        </div>

                        {/* Action Buttons for Pending */}
                        <div className="flex flex-wrap items-center gap-2 self-start sm:self-center shrink-0">
                          {app.status === 'pending' ? (
                            <>
                              <button
                                onClick={() => handleApplicationAction(app.id, 'approve')}
                                disabled={actionInProgress === app.id}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs sm:px-3.5 sm:py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-sm shadow-emerald-600/30 transition-all cursor-pointer disabled:opacity-50 whitespace-nowrap"
                              >
                                <UserCheck className="w-3.5 h-3.5 shrink-0" />
                                <span>Accept Agent</span>
                              </button>
                              <button
                                onClick={() => handleApplicationAction(app.id, 'reject')}
                                disabled={actionInProgress === app.id}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs sm:px-3 sm:py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 font-semibold transition-all cursor-pointer disabled:opacity-50 whitespace-nowrap"
                              >
                                <UserX className="w-3.5 h-3.5 shrink-0" />
                                <span>Reject</span>
                              </button>
                            </>
                          ) : app.status === 'approved' ? (
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 bg-emerald-100 px-2.5 py-1.5 rounded-xl whitespace-nowrap">
                                <Check className="w-3.5 h-3.5 shrink-0" /> Account Activated
                              </span>
                              <a
                                href={getAgentApprovalWhatsAppUrl(app)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs sm:px-3 sm:py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-xs transition-all cursor-pointer whitespace-nowrap"
                                title="Send approval WhatsApp notification to agent"
                              >
                                <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                                <span>Send Approval WhatsApp</span>
                              </a>
                            </div>
                          ) : (
                            <span className="text-xs font-semibold text-slate-500 bg-slate-200 px-2.5 py-1 rounded-xl whitespace-nowrap">
                              Rejected
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: MANAGE REGISTERED AGENTS */}
          {activeTab === 'manage_agents' && (
            <div className="space-y-4">

              {/* Flagged Agent Credential Changes (Notifies Main Admin to delete previous account records) */}
              {pendingCredentialAlerts.length > 0 && (
                <div className="p-3.5 sm:p-4 rounded-2xl bg-amber-50 border-2 border-amber-300 space-y-3 shadow-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-amber-950 font-extrabold text-xs sm:text-sm">
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 animate-pulse" />
                      <span>Agent Credential Change Alerts ({pendingCredentialAlerts.length} Flagged)</span>
                    </div>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-rose-600 text-white whitespace-nowrap">
                      Delete Previous Account Review
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    {pendingCredentialAlerts.map((al) => {
                      const matchedAgent = agents.find((ag) => ag.id === al.agentId);
                      const isBusy = alertActionLoading === al.id;
                      return (
                        <div
                          key={al.id}
                          className="p-3 bg-white rounded-xl border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="space-y-1 min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-xs font-extrabold text-slate-900">{al.agentName}</span>
                              {al.changedPhone && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-200">
                                  Phone Changed
                                </span>
                              )}
                              {al.changedPassword && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-100 text-indigo-800 border border-indigo-200">
                                  Password Changed
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-600 break-words">
                              Previous Number: <strong className="font-mono text-rose-700">{al.previousPhone}</strong>
                              {al.changedPhone && (
                                <>
                                  {' → '}New Number: <strong className="font-mono text-emerald-700">{al.newPhone}</strong>
                                </>
                              )}
                            </p>
                            <p className="text-[10px] text-slate-400 font-mono">
                              Flagged on {new Date(al.createdAt).toLocaleString()}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleResolveCredentialAlert(al.id, 'delete_previous')}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold shadow-xs transition-all cursor-pointer disabled:opacity-50 whitespace-nowrap"
                              title="Purge previous phone/account records and mark alert resolved"
                            >
                              <Trash2 className="w-3.5 h-3.5 shrink-0" />
                              <span>{isBusy ? 'Cleaning...' : 'Delete Previous Account'}</span>
                            </button>
                            {matchedAgent && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => setDeleteConfirmAgent(matchedAgent)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap"
                                title="Permanently delete this agent account"
                              >
                                <span>Delete Agent</span>
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleResolveCredentialAlert(al.id, 'dismiss')}
                              className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold transition-all cursor-pointer disabled:opacity-50 whitespace-nowrap"
                            >
                              Dismiss
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
              
              {/* Header info & filters */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-indigo-50/60 p-4 rounded-2xl border border-indigo-100">
                <div>
                  <h3 className="text-sm font-bold text-indigo-950 flex items-center gap-2">
                    <UserCheck className="w-4 h-4 text-indigo-600" />
                    <span>Agent Management & Wrong-Doing Control</span>
                  </h3>
                  <p className="text-xs text-indigo-700/80 mt-0.5">
                    Suspend agents for misconduct for a specified time or permanently delete their account.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                  <div className="relative flex-1 min-w-[130px] sm:flex-none">
                    <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Search agent..."
                      value={agentSearch}
                      onChange={(e) => setAgentSearch(e.target.value)}
                      className="pl-8 pr-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs text-slate-800 outline-none focus:border-indigo-500 w-full sm:w-44"
                    />
                  </div>
                  
                  <select
                    value={agentFilter}
                    onChange={(e) => setAgentFilter(e.target.value)}
                    className="py-1.5 px-2.5 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 outline-none cursor-pointer shrink-0"
                  >
                    <option value="all">All ({agents.length})</option>
                    <option value="active">Active ({activeAgentsCount})</option>
                    <option value="suspended">Suspended ({suspendedAgentsCount})</option>
                  </select>

                  <button
                    onClick={fetchAgents}
                    className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer hover:bg-white transition-colors shrink-0"
                    title="Refresh agents"
                  >
                    <RefreshCw className={`w-4 h-4 ${loadingAgents ? 'animate-spin' : ''}`} />
                  </button>
                </div>
              </div>

              {/* Agent Cards List */}
              {loadingAgents ? (
                <div className="text-center py-12 text-slate-400 text-xs">
                  <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-indigo-600" />
                  Loading registered agents...
                </div>
              ) : filteredAgents.length === 0 ? (
                <div className="text-center py-12 bg-slate-50 rounded-2xl border border-slate-200 text-xs text-slate-500">
                  {agentSearch ? 'No agents match your search query.' : 'No registered house agents found.'}
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredAgents.map((agent) => {
                    const isSuspended = agent.status === 'suspended';
                    const suspendedDate = agent.suspendedUntil ? new Date(agent.suspendedUntil) : null;
                    const isActionBusy = agentActionLoading === agent.id;

                    return (
                      <div
                        key={agent.id}
                        className={`p-4 rounded-2xl border transition-all ${
                          isSuspended 
                            ? 'bg-rose-50/40 border-rose-300 shadow-xs' 
                            : 'bg-white border-slate-200 shadow-xs hover:border-slate-300'
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                          
                          {/* Left: Agent Info */}
                          <div className="space-y-2 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h4 className="text-sm font-bold text-slate-900">{agent.name}</h4>
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600">
                                House Agent
                              </span>
                              {isSuspended ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-rose-100 text-rose-800 border border-rose-200 animate-pulse">
                                  <Clock className="w-3 h-3 text-rose-600" />
                                  Suspended
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-100 text-emerald-800">
                                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                  Active
                                </span>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                              <span className="flex items-center gap-1 font-mono font-bold text-slate-800">
                                <Phone className="w-3.5 h-3.5 text-slate-400" /> {agent.phone}
                              </span>
                              {agent.area && (
                                <span className="flex items-center gap-1 text-slate-600">
                                  <MapPin className="w-3.5 h-3.5 text-slate-400" /> {agent.area}
                                </span>
                              )}
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-blue-50 text-blue-700 text-[11px] font-semibold">
                                <Building2 className="w-3 h-3 text-blue-500" />
                                {agent.roomCount || 0} Room{agent.roomCount === 1 ? '' : 's'} Listed
                              </span>
                            </div>

                            {/* Suspended Details Card if Suspended */}
                            {isSuspended && (
                              <div className="p-3 bg-white rounded-xl border border-rose-200 space-y-1.5 text-xs text-rose-950 shadow-inner">
                                <div className="flex items-center justify-between text-rose-800 font-bold">
                                  <span className="flex items-center gap-1.5">
                                    <AlertTriangle className="w-4 h-4 text-rose-600" />
                                    Suspended until: {suspendedDate ? suspendedDate.toLocaleString() : 'Indefinite'}
                                  </span>
                                </div>
                                {agent.suspensionReason && (
                                  <p className="text-[11px] text-rose-900 bg-rose-50/80 p-2 rounded-lg font-mono">
                                    <strong>Wrong-doing / Reason:</strong> {agent.suspensionReason}
                                  </p>
                                )}
                              </div>
                            )}
                          </div>

                          {/* Right: Action Buttons */}
                          <div className="flex flex-wrap items-center gap-2 self-start sm:self-center shrink-0">
                            
                            {/* WhatsApp Direct */}
                            <a
                              href={getAgentWhatsAppUrl(agent, isSuspended ? 'suspend' : 'general')}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold rounded-xl border border-emerald-200 transition-colors cursor-pointer"
                              title="Chat with agent on WhatsApp"
                            >
                              <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
                              <span className="hidden sm:inline">WhatsApp</span>
                            </a>

                            {/* Suspend or Lift Suspension */}
                            {isSuspended ? (
                              <button
                                onClick={() => handleUnsuspendAgent(agent.id)}
                                disabled={isActionBusy}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition-all cursor-pointer disabled:opacity-50"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Lift Suspension</span>
                              </button>
                            ) : (
                              <button
                                onClick={() => {
                                  setSuspendModalAgent(agent);
                                  setSuspendDuration('24');
                                  setCustomSuspendHours('');
                                  setSuspendReason('');
                                }}
                                disabled={isActionBusy}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold shadow-xs transition-all cursor-pointer disabled:opacity-50"
                              >
                                <Clock className="w-3.5 h-3.5" />
                                <span>Suspend Agent</span>
                              </button>
                            )}

                            {/* Permanent Deletion Button */}
                            <button
                              onClick={() => setDeleteConfirmAgent(agent)}
                              disabled={isActionBusy}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-rose-700 hover:bg-rose-50 border border-transparent hover:border-rose-200 text-xs font-semibold transition-all cursor-pointer disabled:opacity-50"
                              title="Permanently remove agent account"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span className="hidden sm:inline">Delete</span>
                            </button>

                          </div>

                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

            </div>
          )}

          {/* TAB 3: LISTING DELETION REQUESTS */}
          {activeTab === 'del_requests' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-xs text-slate-600 font-medium">
                  Review deletion requests from house agents. Agents cannot delete listings directly without your approval.
                </p>
                <button
                  onClick={fetchDeleteRequests}
                  className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
                  title="Refresh"
                >
                  <RefreshCw className={`w-4 h-4 ${loadingDelRequests ? 'animate-spin' : ''}`} />
                </button>
              </div>

              {loadingDelRequests ? (
                <div className="text-center py-12 text-slate-400 text-xs">
                  <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-blue-600" />
                  Loading deletion requests...
                </div>
              ) : deleteRequests.length === 0 ? (
                <div className="text-center py-12 bg-slate-50 rounded-2xl border border-slate-200 text-xs text-slate-500">
                  No listing deletion requests received yet.
                </div>
              ) : (
                <div className="space-y-3">
                  {deleteRequests.map((req) => (
                    <div
                      key={req.id}
                      className={`p-4 rounded-2xl border transition-all ${
                        req.status === 'pending'
                          ? 'bg-rose-50/40 border-rose-200 shadow-xs'
                          : req.status === 'approved'
                          ? 'bg-emerald-50/30 border-emerald-200'
                          : 'bg-slate-50 border-slate-200 opacity-70'
                      }`}
                    >
                      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                        {/* Left: Thumbnail & Info */}
                        <div className="flex items-start gap-3 flex-1">
                          {req.listingImage ? (
                            <img
                              src={req.listingImage}
                              alt={req.listingTitle}
                              className="w-16 h-16 rounded-xl object-cover shrink-0 border border-slate-200"
                            />
                          ) : (
                            <div className="w-16 h-16 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400 text-[10px] shrink-0 font-bold">
                              No Image
                            </div>
                          )}

                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <h4 className="text-sm font-bold text-slate-900">{req.listingTitle}</h4>
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                                req.status === 'pending'
                                  ? 'bg-rose-100 text-rose-800'
                                  : req.status === 'approved'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-slate-200 text-slate-700'
                              }`}>
                                {req.status === 'pending' ? 'Needs Your Approval' : req.status === 'approved' ? 'Approved & Deleted' : 'Rejected'}
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                              {req.listingRent && <span className="font-bold text-slate-800">₹{req.listingRent?.toLocaleString()}/mo</span>}
                              {req.listingAddress && (
                                <>
                                  <span>•</span>
                                  <span className="flex items-center gap-0.5 text-slate-600">
                                    <MapPin className="w-3 h-3 text-blue-500" /> {req.listingAddress}
                                  </span>
                                </>
                              )}
                              <span>•</span>
                              <span>Agent: <strong className="text-slate-700">{req.agentName}</strong> {req.agentPhone && `(${req.agentPhone})`}</span>
                            </div>

                            {/* Required Reason Text Box Content */}
                            <div className="mt-2 p-2.5 bg-white/90 rounded-xl border border-rose-200/70 text-xs">
                              <div className="text-[10px] font-bold uppercase tracking-wider text-rose-700 flex items-center gap-1 mb-0.5">
                                <AlertTriangle className="w-3 h-3 text-rose-600" /> Agent's Reason for Deletion:
                              </div>
                              <p className="text-slate-800 font-medium italic">
                                "{req.reason}"
                              </p>
                            </div>

                            <p className="text-[10px] text-slate-400 font-mono mt-1">
                              Requested on: {new Date(req.createdAt).toLocaleString()}
                            </p>
                          </div>
                        </div>

                        {/* Right: Actions */}
                        <div className="flex flex-wrap items-center gap-2 self-start md:self-center shrink-0">
                          {req.status === 'pending' ? (
                            <>
                              <button
                                onClick={() => handleDeleteRequestAction(req, 'approve')}
                                disabled={delReqActionInProgress === req.id}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs sm:px-3.5 sm:py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold shadow-sm shadow-red-600/30 transition-all cursor-pointer disabled:opacity-50 whitespace-nowrap"
                              >
                                <Trash2 className="w-3.5 h-3.5 shrink-0" />
                                <span>Approve &amp; Delete</span>
                              </button>
                              <button
                                onClick={() => handleDeleteRequestAction(req, 'reject')}
                                disabled={delReqActionInProgress === req.id}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs sm:px-3 sm:py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold transition-all cursor-pointer disabled:opacity-50 whitespace-nowrap"
                              >
                                <span>Reject</span>
                              </button>
                            </>
                          ) : req.status === 'approved' ? (
                            <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 bg-emerald-100 px-2.5 py-1.5 rounded-xl whitespace-nowrap">
                              <Check className="w-3.5 h-3.5 shrink-0" /> Listing Deleted
                            </span>
                          ) : (
                            <span className="text-xs font-semibold text-slate-500 bg-slate-200 px-2.5 py-1 rounded-xl whitespace-nowrap">
                              Rejected
                            </span>
                          )}
                        </div>

                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 4: ROOM STATUS & LANDLORD MANAGEMENT */}
          {activeTab === 'rooms' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50 p-3.5 rounded-2xl border border-slate-200">
                <div>
                  <p className="text-xs text-slate-800 font-bold flex items-center gap-1.5">
                    <Database className="w-4 h-4 text-blue-600" />
                    <span>Live Properties Database ({listings.length} Active Rooms)</span>
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Direct Landlord contact directory and live room availability management.
                  </p>
                </div>
                {onRefreshListings && (
                  <button
                    type="button"
                    onClick={onRefreshListings}
                    className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs sm:px-3.5 sm:py-2 sm:text-sm rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 font-bold transition-all cursor-pointer shadow-2xs shrink-0 whitespace-nowrap self-start sm:self-auto"
                    title="Refresh live rooms list from Neon Postgres"
                  >
                    <RefreshCw className="w-3.5 h-3.5 shrink-0" />
                    <span>Refresh</span>
                  </button>
                )}
              </div>

              <div className="divide-y divide-slate-100 border border-slate-200/80 rounded-2xl overflow-hidden bg-white shadow-xs">
                {listings.map((room) => {
                  const currentStatus = room.status || 'available';
                  return (
                    <div
                      key={room.id}
                      className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-slate-50/80 transition-colors"
                    >
                      {/* Left: Room & Landlord Info */}
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="h-12 w-12 rounded-xl bg-slate-100 overflow-hidden shrink-0 border border-slate-200">
                          {room.images && room.images[0] ? (
                            <img
                              src={room.images[0]}
                              alt={room.title}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="h-full w-full flex items-center justify-center text-slate-400">
                              <Building2 className="w-5 h-5" />
                            </div>
                          )}
                        </div>

                        <div className="min-w-0">
                          <h4 className="text-xs font-bold text-slate-900 truncate">
                            {room.title}
                          </h4>
                          <p className="text-[11px] text-slate-500 font-mono truncate">
                            {room.address || 'Address Hidden (Admin Only)'}
                          </p>

                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-[11px] text-slate-600">
                            <span className="font-extrabold text-blue-700">
                              ₹{room.rentAmount} <span className="font-normal text-slate-400">/mo</span>
                            </span>
                            <span>•</span>
                            <div className="flex items-center gap-1 font-semibold text-slate-800">
                              <Lock className="w-3 h-3 text-amber-600" />
                              <span>Landlord: {room.landlordName || 'N/A'} ({room.landlordPhone || 'No Phone'})</span>
                              {room.landlordPhone && (
                                <a
                                  href={`tel:${room.landlordPhone}`}
                                  className="ml-1 text-blue-600 hover:underline font-bold"
                                >
                                  Call
                                </a>
                              )}
                            </div>
                          </div>

                        </div>
                      </div>

                      {/* Right: Actions (Edit Details & Change Status Dropdown) */}
                      <div className="flex flex-wrap items-center gap-2 self-start md:self-center shrink-0">
                        <button
                          type="button"
                          onClick={() => setEditingRoom(room)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold transition-all cursor-pointer border border-blue-200"
                          title="Edit room title, rent, location, and landlord details"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Edit Details</span>
                        </button>

                        <div className="flex items-center gap-1.5">
                          <span className="text-[11px] font-semibold text-slate-500">Status:</span>
                          <select
                            value={currentStatus}
                            onChange={(e) => onUpdateRoomStatus(room.id, e.target.value)}
                            className={`text-xs font-bold rounded-xl px-2.5 py-1.5 border outline-none cursor-pointer transition-all ${
                              currentStatus === 'available'
                                ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                                : currentStatus === 'occupied'
                                ? 'bg-rose-50 border-rose-300 text-rose-800'
                                : 'bg-amber-50 border-amber-300 text-amber-800'
                            }`}
                          >
                            <option value="available">🟢 Available</option>
                            <option value="occupied">🔴 Booked</option>
                            <option value="reserved">🟡 Reserved</option>
                          </select>
                        </div>

                        <button
                          type="button"
                          onClick={() => setDeleteListingConfirm({ listingId: room.id, title: room.title })}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold transition-all cursor-pointer border border-rose-200"
                          title="Permanently delete room listing and Cloudinary media"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete</span>
                        </button>
                      </div>

                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 5: CLOUDINARY CLOUD STORAGE MONITORING */}
          {activeTab === 'cloudinary' && (
            <div className="space-y-4 sm:space-y-6 min-w-0 max-w-full">
              {/* Header Strip with Compact Responsive Action Buttons */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 sm:p-4 bg-gradient-to-r from-sky-900 via-blue-900 to-indigo-950 text-white rounded-2xl sm:rounded-3xl shadow-md border border-sky-800/40 min-w-0">
                <div className="flex items-start sm:items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
                  <div className="h-9 w-9 sm:h-11 sm:w-11 rounded-xl sm:rounded-2xl bg-sky-500/20 border border-sky-400/30 flex items-center justify-center text-sky-300 shadow-inner shrink-0">
                    <Cloud className="w-5 h-5 sm:w-6 sm:h-6 animate-pulse" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                      <h3 className="text-xs sm:text-sm font-extrabold text-white leading-tight">Cloudinary Media Storage</h3>
                      <span className="px-2 py-0.5 rounded-full text-[9.5px] sm:text-[10px] font-black uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shrink-0 whitespace-nowrap">
                        Live Connected
                      </span>
                    </div>
                    <p className="text-[11px] sm:text-xs text-sky-200 mt-0.5 break-words">
                      Cloud: <span className="font-mono font-bold text-white">{cloudinaryUsage?.cloudName || 'Connecting...'}</span> • Plan: <span className="font-bold text-amber-300">{cloudinaryUsage?.plan || 'Free'} ({cloudinaryUsage?.credits?.limit ?? 25} Credits)</span>
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto sm:justify-end shrink-0">
                  <button
                    type="button"
                    onClick={fetchCloudinaryUsage}
                    disabled={loadingUsage}
                    className="px-2.5 py-1.5 text-xs sm:px-3.5 sm:py-2 sm:text-sm rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold border border-white/20 inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-50 whitespace-nowrap"
                    title="Fetch latest usage metrics from Cloudinary"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${loadingUsage ? 'animate-spin' : ''}`} />
                    <span>Refresh</span>
                  </button>

                  <a
                    href="https://console.cloudinary.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-2.5 py-1.5 text-xs sm:px-3.5 sm:py-2 sm:text-sm rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-black inline-flex items-center justify-center gap-1.5 shadow-sm transition-all cursor-pointer whitespace-nowrap"
                  >
                    <span>Open Cloudinary</span>
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                  </a>
                </div>
              </div>

              {/* Compact Neon Postgres Status Strip (Read-only diagnostic health check) */}
              <div
                className="px-3.5 py-3 sm:px-4 sm:py-3.5 rounded-2xl text-white shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 min-w-0 max-w-full"
                style={{
                  backgroundColor: '#141D2F',
                  border: '1px solid rgba(255, 255, 255, 0.08)'
                }}
              >
                <div className="flex items-start sm:items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
                  <div
                    className="h-9 w-9 rounded-xl flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor:
                        neonHealth.status === 'unreachable'
                          ? 'rgba(239, 68, 68, 0.14)'
                          : 'rgba(16, 185, 129, 0.14)',
                      border:
                        neonHealth.status === 'unreachable'
                          ? '1px solid rgba(239, 68, 68, 0.35)'
                          : '1px solid rgba(16, 185, 129, 0.35)',
                      color: neonHealth.status === 'unreachable' ? '#F87171' : '#10B981'
                    }}
                  >
                    <Database className="w-4 h-4 shrink-0" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                      <h4 className="text-xs sm:text-sm font-extrabold text-white leading-tight">
                        Neon Postgres
                      </h4>
                      <span className="text-slate-500 text-xs" aria-hidden="true">•</span>
                      {neonHealth.status === 'connected' ? (
                        <span
                          className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[9.5px] sm:text-[10px] font-black uppercase tracking-wider shrink-0 whitespace-nowrap"
                          style={{
                            backgroundColor: 'rgba(16, 185, 129, 0.16)',
                            color: '#34D399',
                            border: '1px solid rgba(16, 185, 129, 0.35)'
                          }}
                        >
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                          LIVE CONNECTED
                        </span>
                      ) : neonHealth.status === 'unreachable' ? (
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[9.5px] sm:text-[10px] font-black uppercase tracking-wider bg-red-500/15 text-red-400 border border-red-500/35 shrink-0 whitespace-nowrap">
                          <span className="h-1.5 w-1.5 rounded-full bg-red-400" />
                          UNREACHABLE
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[9.5px] sm:text-[10px] font-black uppercase tracking-wider bg-slate-500/20 text-slate-300 border border-slate-500/35 shrink-0 whitespace-nowrap">
                          CHECKING...
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-400 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span>Primary database ({listings.length} active {listings.length === 1 ? 'listing' : 'listings'})</span>
                      <span className="text-slate-600">•</span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3 text-slate-400 shrink-0" />
                        <span>
                          Checked:{' '}
                          <strong className="font-mono text-slate-200 font-semibold">
                            {neonHealth.checkedAt
                              ? new Date(neonHealth.checkedAt).toLocaleTimeString([], {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                  second: '2-digit'
                                })
                              : 'Checking...'}
                          </strong>
                        </span>
                      </span>
                      {neonHealth.status === 'unreachable' && neonHealth.error && (
                        <>
                          <span className="text-slate-600">•</span>
                          <span className="text-red-300 font-medium">{neonHealth.error}</span>
                        </>
                      )}
                    </p>
                  </div>
                </div>

                <div className="flex items-center w-full sm:w-auto sm:justify-end shrink-0">
                  <button
                    type="button"
                    onClick={checkNeonHealth}
                    disabled={checkingNeon}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3 py-1.5 sm:px-3.5 sm:py-2 text-xs rounded-xl font-bold transition-all cursor-pointer disabled:opacity-50 whitespace-nowrap hover:brightness-110"
                    style={{
                      backgroundColor: 'rgba(16, 185, 129, 0.14)',
                      color: '#34D399',
                      border: '1px solid rgba(16, 185, 129, 0.35)'
                    }}
                    title="Verify live Neon Postgres connection (read-only SELECT 1 via GET /healthz)"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${checkingNeon ? 'animate-spin' : ''}`} />
                    <span>{checkingNeon ? 'Checking...' : 'Check DB Health'}</span>
                  </button>
                </div>
              </div>

              {/* Loading State */}
              {loadingUsage && !cloudinaryUsage && (
                <div className="flex flex-col items-center justify-center py-12 text-slate-500 gap-2">
                  <RefreshCw className="w-7 h-7 animate-spin text-sky-600" />
                  <p className="text-xs font-semibold">Connecting to Cloudinary API...</p>
                </div>
              )}

              {/* Error State */}
              {usageError && (
                <div className="p-3 sm:p-4 bg-red-50 border border-red-200 rounded-2xl text-xs text-red-700 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
                    <span className="break-words">{usageError}</span>
                  </div>
                  <button
                    onClick={fetchCloudinaryUsage}
                    className="px-2.5 py-1.5 bg-red-600 text-white rounded-lg font-bold text-xs hover:bg-red-700 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Retry
                  </button>
                </div>
              )}

              {/* Metric KPI Cards */}
              {cloudinaryUsage && (
                <>
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4 min-w-0">
                    {/* Card 1: Total Credits / Quota */}
                    <div className="p-3 sm:p-4 bg-slate-50 rounded-2xl border border-slate-200/80 space-y-1.5 sm:space-y-2 min-w-0">
                      <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs text-slate-500 font-semibold">
                        <span className="truncate">Total Credits</span>
                        <BarChart3 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-sky-600 shrink-0" />
                      </div>
                      <div className="flex items-baseline gap-1 flex-wrap">
                        <span className="text-lg sm:text-2xl font-black text-slate-900">
                          {cloudinaryUsage.credits.usage.toFixed(2)}
                        </span>
                        <span className="text-[10px] sm:text-xs font-bold text-slate-400">
                          / {cloudinaryUsage.credits.limit}
                        </span>
                      </div>
                      {/* Progress bar */}
                      <div className="w-full bg-slate-200 h-1.5 sm:h-2 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            cloudinaryUsage.credits.usedPercent > 80
                              ? 'bg-red-500'
                              : cloudinaryUsage.credits.usedPercent > 50
                              ? 'bg-amber-500'
                              : 'bg-emerald-500'
                          }`}
                          style={{ width: `${Math.min(cloudinaryUsage.credits.usedPercent, 100)}%` }}
                        />
                      </div>
                      <p className="text-[10px] sm:text-[11px] text-slate-500 font-medium flex flex-wrap items-center justify-between gap-1">
                        <span>Used: <strong>{cloudinaryUsage.credits.usedPercent}%</strong></span>
                        <span className="text-emerald-700 font-bold">{(cloudinaryUsage.credits.limit - cloudinaryUsage.credits.usage).toFixed(2)} free</span>
                      </p>
                    </div>

                    {/* Card 2: Cloud Storage Used */}
                    <div className="p-3 sm:p-4 bg-slate-50 rounded-2xl border border-slate-200/80 space-y-1.5 sm:space-y-2 min-w-0">
                      <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs text-slate-500 font-semibold">
                        <span className="truncate">Storage Used</span>
                        <HardDrive className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-blue-600 shrink-0" />
                      </div>
                      <div className="flex items-baseline gap-1">
                        <span className="text-lg sm:text-2xl font-black text-blue-700">
                          {(cloudinaryUsage.storage.bytes / (1024 * 1024)).toFixed(1)}
                        </span>
                        <span className="text-[10px] sm:text-xs font-bold text-slate-500">MB</span>
                      </div>
                      <p className="text-[10px] sm:text-[11px] text-slate-500 leading-tight">
                        Cloud storage holding room video tours & cover photos.
                      </p>
                    </div>

                    {/* Card 3: Bandwidth Delivered */}
                    <div className="p-3 sm:p-4 bg-slate-50 rounded-2xl border border-slate-200/80 space-y-1.5 sm:space-y-2 min-w-0">
                      <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs text-slate-500 font-semibold">
                        <span className="truncate">Bandwidth</span>
                        <Cloud className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-indigo-600 shrink-0" />
                      </div>
                      <div className="flex items-baseline gap-1 flex-wrap">
                        <span className="text-lg sm:text-2xl font-black text-indigo-700">
                          {(cloudinaryUsage.bandwidth.bytes / (1024 * 1024)).toFixed(1)}
                        </span>
                        <span className="text-[10px] sm:text-xs font-bold text-slate-500">MB</span>
                      </div>
                      <p className="text-[10px] sm:text-[11px] text-slate-500 leading-tight">
                        Video tour data streamed this billing cycle.
                      </p>
                    </div>

                    {/* Card 4: Total Stored Assets */}
                    <div className="p-3 sm:p-4 bg-slate-50 rounded-2xl border border-slate-200/80 space-y-1.5 sm:space-y-2 min-w-0">
                      <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs text-slate-500 font-semibold">
                        <span className="truncate">Media Assets</span>
                        <Database className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-600 shrink-0" />
                      </div>
                      <div className="flex items-baseline gap-1">
                        <span className="text-lg sm:text-2xl font-black text-emerald-700">
                          {cloudinaryUsage.resources}
                        </span>
                        <span className="text-[10px] sm:text-xs font-bold text-slate-500">files</span>
                      </div>
                      <p className="text-[10px] sm:text-[11px] text-slate-500 leading-tight">
                        Active videos & images in Cloudinary.
                      </p>
                    </div>
                  </div>

                  {/* Auto-Optimization & Limits Info Box */}
                  <div className="p-3.5 sm:p-4 bg-emerald-50/80 border border-emerald-200/80 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-emerald-900 min-w-0">
                    <div className="flex items-start gap-2.5 sm:gap-3 min-w-0 flex-1">
                      <div className="h-8 w-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-sm mt-0.5 sm:mt-0">
                        <CheckCircle2 className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <h4 className="font-extrabold text-emerald-950">Automatic Cloud Storage Cleanup Active</h4>
                        <p className="text-[11px] text-emerald-800 leading-relaxed mt-0.5 break-words">
                          When you or an authorized agent deletes a room listing, the backend automatically calls the Cloudinary API to permanently purge the video tour and photos, freeing up your free tier quota immediately.
                        </p>
                      </div>
                    </div>

                    <div className="shrink-0 text-left sm:text-right pl-10 sm:pl-0">
                      <span className="font-mono text-[10px] text-emerald-700 block">
                        API Rate Limit: {cloudinaryUsage.rateLimitRemaining} / {cloudinaryUsage.rateLimitAllowed} calls left
                      </span>
                      <span className="text-[10px] text-emerald-600">
                        Updated: {cloudinaryUsage.lastUpdated || 'Today'}
                      </span>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* TAB 5B: DISPUTES, CHECKUPS & SUPPORT DESK (NEON POSTGRES) */}
          {activeTab === 'support' && (
            <div className="space-y-4 min-w-0 max-w-full">
              {/* Top Neon Postgres Banner & Live Summary */}
              <div className="p-3.5 sm:p-4 rounded-2xl bg-gradient-to-r from-slate-900 via-slate-800 to-emerald-950 text-white border border-emerald-500/30 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start sm:items-center gap-3 min-w-0">
                  <div className="h-10 w-10 rounded-xl bg-emerald-500/20 border border-emerald-400/35 text-emerald-300 flex items-center justify-center shrink-0">
                    <Headphones className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-extrabold text-white leading-tight">
                        Disputes, Checkups &amp; Support Desk
                      </h3>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-400/35 whitespace-nowrap">
                        Neon Postgres Live
                      </span>
                    </div>
                    <p className="text-[11px] sm:text-xs text-slate-300 mt-0.5">
                      Review repeat-dispute landlords, parent safety check-ins, FRRO/Form C help, and monthly checkup requests.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={fetchSupportTickets}
                  disabled={loadingSupport}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/15 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50 shrink-0 self-start sm:self-auto"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingSupport ? 'animate-spin' : ''}`} />
                  <span>Refresh DB</span>
                </button>
              </div>

              {/* Repeat-Dispute Landlords Review Widget */}
              {flaggedLandlords.length > 0 && (
                <div className="p-3.5 sm:p-4 rounded-2xl bg-rose-50/75 border border-rose-200 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-rose-950 font-extrabold text-xs sm:text-sm">
                      <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                      <span>Landlords / PGs With Disputes ({flaggedLandlords.length})</span>
                    </div>
                    <span className="text-[11px] font-semibold text-rose-700">
                      Click any landlord to filter their cases
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                    {flaggedLandlords.map((ll) => (
                      <button
                        key={ll.label}
                        type="button"
                        onClick={() => {
                          setSupportCategoryFilter('dispute');
                          setSupportSearch(ll.landlordName || ll.pgRoomName || ll.label);
                        }}
                        className="p-2.5 rounded-xl bg-white hover:bg-rose-50 border border-rose-200/90 text-left transition-colors cursor-pointer flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold text-slate-900 truncate">{ll.label}</p>
                          <p className="text-[10px] text-slate-500 truncate mt-0.5">
                            {ll.pgRoomName && ll.pgRoomName !== ll.label ? ll.pgRoomName : (ll.landlordPhone || `${ll.totalTickets} total tickets`)}
                          </p>
                        </div>
                        <div className="flex flex-col items-end gap-0.5 shrink-0">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-black whitespace-nowrap ${
                            ll.disputeCount >= 2 ? 'bg-rose-600 text-white' : 'bg-rose-100 text-rose-800'
                          }`}>
                            {ll.disputeCount} {ll.disputeCount === 1 ? 'Dispute' : 'Disputes'}
                          </span>
                          {ll.activeCount > 0 && (
                            <span className="text-[10px] font-bold text-amber-700">
                              {ll.activeCount} open
                            </span>
                          )}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Category Filter Pills + Status Dropdown + Search */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 bg-slate-50 p-3 rounded-2xl border border-slate-200">
                <div className="flex flex-wrap items-center gap-1.5">
                  {[
                    { id: 'all', label: `All (${supportTickets.length})` },
                    { id: 'dispute', label: `Disputes (${supportTickets.filter(t => t.category === 'dispute').length})` },
                    { id: 'parent', label: `Parents / Checkups (${supportTickets.filter(t => t.category === 'parent').length})` },
                    { id: 'frro', label: `FRRO / Form C (${supportTickets.filter(t => t.category === 'frro').length})` },
                    { id: 'general', label: `General (${supportTickets.filter(t => t.category === 'general').length})` }
                  ].map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setSupportCategoryFilter(cat.id)}
                      className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                        supportCategoryFilter === cat.id
                          ? 'bg-slate-900 text-white'
                          : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative flex-1 min-w-[150px] sm:flex-none">
                    <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={supportSearch}
                      onChange={(e) => setSupportSearch(e.target.value)}
                      placeholder="Search landlord, student, PG..."
                      className="pl-8 pr-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs text-slate-800 outline-none focus:border-emerald-500 w-full sm:w-48"
                    />
                  </div>
                  <select
                    value={supportStatusFilter}
                    onChange={(e) => setSupportStatusFilter(e.target.value)}
                    className="py-1.5 px-2.5 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 outline-none cursor-pointer"
                  >
                    <option value="all">All Status</option>
                    <option value="open">Open</option>
                    <option value="in_progress">In Progress</option>
                    <option value="resolved">Resolved</option>
                    <option value="dismissed">Dismissed</option>
                  </select>
                </div>
              </div>

              {/* Ticket List */}
              {loadingSupport && supportTickets.length === 0 ? (
                <div className="text-center py-12 text-slate-400 text-xs">
                  <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-emerald-600" />
                  Loading support &amp; dispute records from Neon Postgres...
                </div>
              ) : filteredSupportTickets.length === 0 ? (
                <div className="text-center py-12 bg-slate-50 rounded-2xl border border-slate-200 text-xs text-slate-500 space-y-1">
                  <Headphones className="w-6 h-6 text-slate-400 mx-auto mb-1" />
                  <p className="font-bold text-slate-700">No support tickets match this filter</p>
                  <p>New student disputes, parent check-ins, and FRRO requests submitted via Contact Support will appear here automatically.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredSupportTickets.map((ticket) => {
                    const isBusy = supportActionLoading === ticket.id;
                    const categoryMeta =
                      ticket.category === 'dispute'
                        ? { label: 'Landlord / Deposit Dispute', cls: 'bg-rose-100 text-rose-800 border-rose-200', icon: ShieldAlert }
                        : ticket.category === 'parent'
                        ? { label: 'Parents Safety Net / Checkup', cls: 'bg-emerald-100 text-emerald-800 border-emerald-200', icon: HeartHandshake }
                        : ticket.category === 'frro'
                        ? { label: 'FRRO & Form C', cls: 'bg-blue-100 text-blue-800 border-blue-200', icon: FileCheck2 }
                        : { label: 'General Support', cls: 'bg-slate-100 text-slate-700 border-slate-200', icon: HelpCircle };
                    const CatIcon = categoryMeta.icon;
                    const noteDraft = supportNotesDraft[ticket.id] ?? ticket.adminNotes ?? '';
                    const noteChanged = noteDraft !== (ticket.adminNotes || '');

                    return (
                      <div
                        key={ticket.id}
                        className={`p-4 rounded-2xl border transition-all space-y-3 ${
                          ticket.status === 'open' && ticket.category === 'dispute'
                            ? 'bg-rose-50/35 border-rose-200 shadow-xs'
                            : ticket.status === 'open' || ticket.status === 'in_progress'
                            ? 'bg-white border-slate-200 shadow-xs'
                            : 'bg-slate-50/80 border-slate-200 opacity-80'
                        }`}
                      >
                        <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                          <div className="space-y-1.5 min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${categoryMeta.cls}`}>
                                <CatIcon className="w-3 h-3 shrink-0" />
                                {categoryMeta.label}
                              </span>
                              <span className="font-mono text-[10px] font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md">
                                {ticket.id}
                              </span>
                              <span className="text-[10px] text-slate-400">
                                {ticket.createdAt ? new Date(ticket.createdAt).toLocaleString() : ''}
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                              <span className="font-extrabold text-slate-900">{ticket.senderName}</span>
                              <span className="font-mono font-bold text-emerald-700 flex items-center gap-1">
                                <Phone className="w-3 h-3 text-emerald-600" />
                                {ticket.contactPhone}
                              </span>
                              {ticket.pgRoomName && (
                                <span className="inline-flex items-center gap-1 text-slate-600 font-semibold">
                                  <Building2 className="w-3 h-3 text-slate-400" />
                                  {ticket.pgRoomName}
                                </span>
                              )}
                              {ticket.landlordName && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-amber-900 font-bold text-[11px]">
                                  Landlord: {ticket.landlordName}
                                  {ticket.landlordPhone ? ` (${ticket.landlordPhone})` : ''}
                                </span>
                              )}
                            </div>

                            {ticket.details && (
                              <p className="text-xs text-slate-700 bg-white/90 p-2.5 rounded-xl border border-slate-200/80 leading-relaxed whitespace-pre-wrap">
                                {ticket.details}
                              </p>
                            )}
                          </div>

                          {/* Right Actions: Status + WhatsApp Reply + Delete */}
                          <div className="flex flex-wrap items-center gap-2 self-start shrink-0">
                            <a
                              href={getSupportReplyWhatsAppUrl(ticket)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors whitespace-nowrap"
                              title="Reply to student/parent directly on WhatsApp"
                            >
                              <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                              <span>WhatsApp Reply</span>
                            </a>

                            <select
                              value={ticket.status}
                              disabled={isBusy}
                              onChange={(e) => handleUpdateSupportTicket(ticket.id, { status: e.target.value })}
                              className={`text-xs font-bold rounded-xl px-2.5 py-1.5 border outline-none cursor-pointer disabled:opacity-50 ${
                                ticket.status === 'open'
                                  ? 'bg-rose-50 border-rose-300 text-rose-800'
                                  : ticket.status === 'in_progress'
                                  ? 'bg-amber-50 border-amber-300 text-amber-800'
                                  : ticket.status === 'resolved'
                                  ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                                  : 'bg-slate-100 border-slate-300 text-slate-600'
                              }`}
                            >
                              <option value="open">🔴 Open</option>
                              <option value="in_progress">🟡 In Progress</option>
                              <option value="resolved">🟢 Resolved</option>
                              <option value="dismissed">⚪ Dismissed</option>
                            </select>

                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleDeleteSupportTicket(ticket.id)}
                              className="p-1.5 rounded-xl text-rose-600 hover:bg-rose-50 border border-transparent hover:border-rose-200 transition-colors cursor-pointer disabled:opacity-50"
                              title="Delete support ticket permanently"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        {/* Inline Admin Notes (saved to Neon Postgres) */}
                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-2 border-t border-slate-200/70">
                          <input
                            type="text"
                            value={noteDraft}
                            onChange={(e) =>
                              setSupportNotesDraft((prev) => ({ ...prev, [ticket.id]: e.target.value }))
                            }
                            placeholder="Add internal admin resolution notes (e.g. landlord warned, deposit refunded, monthly checkup scheduled)..."
                            className="flex-1 px-3 py-1.5 rounded-xl bg-white border border-slate-200 focus:border-emerald-500 outline-none text-xs text-slate-700 placeholder-slate-400"
                          />
                          <button
                            type="button"
                            disabled={isBusy || !noteChanged}
                            onClick={() => handleUpdateSupportTicket(ticket.id, { adminNotes: noteDraft })}
                            className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-white text-xs font-bold transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                          >
                            <Save className="w-3.5 h-3.5 shrink-0" />
                            <span>Save Note</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 6: ADMIN CREDENTIALS (CHANGE PHONE NUMBER & PASSWORD) */}
          {activeTab === 'credentials' && (
            <div className="space-y-4 max-w-2xl mx-auto min-w-0">
              {/* Current Admin Account Banner */}
              <div className="p-3.5 sm:p-4 bg-gradient-to-r from-slate-900 to-slate-800 text-white rounded-2xl border border-slate-700/80 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="h-10 w-10 rounded-xl bg-amber-400/20 border border-amber-400/40 text-amber-300 flex items-center justify-center shrink-0">
                    <KeyRound className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-extrabold text-white truncate">
                      Main Admin Login Credentials
                    </h3>
                    <p className="text-xs text-slate-300 mt-0.5 truncate">
                      Active Number: <span className="font-mono font-bold text-amber-300">{user?.phone || 'Not set'}</span>
                    </p>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-500/35 shrink-0 whitespace-nowrap">
                  Cloud Synced
                </span>
              </div>

              {/* Update Phone Number & Password Form Card */}
              <form
                onSubmit={handleUpdateAdminCredentials}
                className="p-4 sm:p-5 bg-slate-50 rounded-2xl border border-slate-200 space-y-4"
              >
                <div className="space-y-1">
                  <h4 className="text-xs sm:text-sm font-extrabold text-slate-900">
                    Update Phone Number or Password
                  </h4>
                  <p className="text-[11px] sm:text-xs text-slate-500 leading-relaxed">
                    Change your Main Admin sign-in phone number, set a new password, or update both at once. Other active admin sessions will automatically be logged out for security.
                  </p>
                </div>

                {credError && (
                  <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
                    <span>{credError}</span>
                  </div>
                )}

                {credSuccess && (
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>{credSuccess}</span>
                  </div>
                )}

                {/* Current Password (Required) */}
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Current Password <span className="text-rose-600">*</span>
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                      <Lock className="w-4 h-4" />
                    </div>
                    <input
                      type={showCurrentPw ? 'text' : 'password'}
                      required
                      value={credCurrentPassword}
                      onChange={(e) => setCredCurrentPassword(e.target.value)}
                      placeholder="Enter your current admin password"
                      className="w-full pl-10 pr-10 py-2.5 bg-white border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowCurrentPw((prev) => !prev)}
                      aria-label={showCurrentPw ? 'Hide current password' : 'Show current password'}
                      className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      {showCurrentPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* New Login Phone Number */}
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Admin Login Phone Number
                  </label>
                  <CountryPhoneInput
                    id="admin-new-phone"
                    value={credNewPhone}
                    onChange={setCredNewPhone}
                    placeholder="Enter new phone number"
                    required={false}
                    forceLight={true}
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    Leave unchanged if you only want to update your password.
                  </p>
                </div>

                {/* New Password + Confirm Password */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                      New Password
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                        <KeyRound className="w-4 h-4" />
                      </div>
                      <input
                        type={showNewPw ? 'text' : 'password'}
                        value={credNewPassword}
                        onChange={(e) => setCredNewPassword(e.target.value)}
                        placeholder="Min 6 characters (optional)"
                        className="w-full pl-10 pr-10 py-2.5 bg-white border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPw((prev) => !prev)}
                        aria-label={showNewPw ? 'Hide new password' : 'Show new password'}
                        className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-700 cursor-pointer"
                      >
                        {showNewPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                      Confirm New Password
                    </label>
                    <input
                      type={showNewPw ? 'text' : 'password'}
                      value={credConfirmPassword}
                      onChange={(e) => setCredConfirmPassword(e.target.value)}
                      placeholder="Re-enter new password"
                      disabled={!credNewPassword}
                      className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none disabled:bg-slate-100 disabled:text-slate-400"
                    />
                  </div>
                </div>

                {/* Actions */}
                <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-200/80">
                  <button
                    type="button"
                    onClick={() => {
                      setCredCurrentPassword('');
                      setCredNewPhone(user?.phone || '');
                      setCredNewPassword('');
                      setCredConfirmPassword('');
                      setCredError('');
                      setCredSuccess('');
                    }}
                    className="px-3 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Reset Form
                  </button>
                  <button
                    type="submit"
                    disabled={savingCredentials}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-95 disabled:opacity-50 text-white text-xs sm:text-sm font-bold shadow-md shadow-blue-600/25 transition-all cursor-pointer whitespace-nowrap"
                  >
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    <span>{savingCredentials ? 'Saving...' : 'Save Admin Credentials'}</span>
                  </button>
                </div>
              </form>
            </div>
          )}

        </div>

      </div>
      </div>
      </ModalPortal>

      {/* Nested Modal: Suspend Agent (Portal Tier: nested -> sits cleanly above AdminPanelModal without resetting parent) */}
      <ModalPortal
        isOpen={Boolean(suspendModalAgent)}
        tier="nested"
        onClose={() => setSuspendModalAgent(null)}
      >
        {suspendModalAgent && (
        <div
          style={{ colorScheme: 'light' }}
          onClick={(e) => {
            e.stopPropagation();
            if (e.target === e.currentTarget) setSuspendModalAgent(null);
          }}
          role="dialog"
          aria-modal="true"
          aria-label="Suspend Agent"
          className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
        >
          <div className="bg-white text-slate-900 rounded-3xl shadow-2xl max-w-md w-full p-6 border border-slate-200 animate-in fade-in zoom-in-95 duration-150 my-auto">
            <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-100">
              <div>
                <div className="flex items-center gap-2 text-amber-600 font-extrabold text-sm">
                  <Clock className="w-5 h-5 text-amber-500" />
                  <span>Suspend Agent for Wrong-Doing</span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  {suspendModalAgent.name} ({suspendModalAgent.phone})
                </p>
              </div>
              <button
                onClick={() => setSuspendModalAgent(null)}
                className="p-1.5 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSuspendAgent} className="pt-4 space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 uppercase tracking-wider mb-2">
                  Suspension Duration
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: '12', label: '12 Hours' },
                    { id: '24', label: '24 Hours (1 Day)' },
                    { id: '72', label: '3 Days' },
                    { id: '168', label: '7 Days' },
                    { id: '720', label: '30 Days' },
                    { id: 'custom', label: 'Custom' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setSuspendDuration(opt.id)}
                      className={`py-2 px-2.5 rounded-xl border font-bold text-center transition-all cursor-pointer ${
                        suspendDuration === opt.id
                          ? 'bg-amber-500 text-white border-amber-500 shadow-xs'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {suspendDuration === 'custom' && (
                  <div className="mt-2.5 flex items-center gap-2">
                    <input
                      type="number"
                      min="1"
                      placeholder="Enter hours (e.g. 48)"
                      value={customSuspendHours}
                      onChange={(e) => setCustomSuspendHours(e.target.value)}
                      className="flex-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-amber-500 text-xs font-semibold"
                      required
                    />
                    <span className="text-slate-500 font-semibold">Hours</span>
                  </div>
                )}
              </div>

              <div>
                <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Reason for Wrong-Doing / Suspension Note
                </label>
                <textarea
                  rows={3}
                  required
                  placeholder="Specify wrong-doing (e.g., misrepresenting room prices, posting false photographs, unverified landlord contact, student misconduct)..."
                  value={suspendReason}
                  onChange={(e) => setSuspendReason(e.target.value)}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-amber-500 text-xs text-slate-800"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  This note will be shown directly to the agent if they attempt to sign in during their suspension.
                </p>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setSuspendModalAgent(null)}
                  className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={agentActionLoading === suspendModalAgent.id}
                  className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold shadow-md shadow-amber-500/25 transition-all cursor-pointer disabled:opacity-50"
                >
                  {agentActionLoading === suspendModalAgent.id ? 'Suspending...' : 'Confirm Suspension'}
                </button>
              </div>
            </form>
          </div>
        </div>
        )}
      </ModalPortal>

      {/* Nested Modal: Permanent Listing Deletion Confirmation (Admin Panel Rooms & Deletion Requests) */}
      <ModalPortal
        isOpen={Boolean(deleteListingConfirm)}
        tier="nested"
        onClose={() => {
          if (!deletingListingNow) setDeleteListingConfirm(null);
        }}
        closeOnEscape={!deletingListingNow}
      >
        {deleteListingConfirm && (
          <div
            style={{ colorScheme: 'light' }}
            onClick={(e) => {
              e.stopPropagation();
              if (!deletingListingNow && e.target === e.currentTarget) {
                setDeleteListingConfirm(null);
              }
            }}
            role="alertdialog"
            aria-modal="true"
            aria-label="Confirm Permanent Listing Deletion"
            className="fixed inset-0 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          >
            <div className="bg-white text-slate-900 rounded-3xl shadow-2xl max-w-md w-full p-6 border border-rose-200 animate-in fade-in zoom-in-95 duration-150 space-y-4 my-auto">
              <div className="flex items-start gap-3">
                <div className="h-11 w-11 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                  <Trash2 className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-black text-slate-900 leading-tight">
                    Permanently Delete Room Listing?
                  </h3>
                  <p className="text-xs text-slate-600 mt-0.5 truncate">
                    {deleteListingConfirm.title}
                  </p>
                </div>
              </div>

              <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-2xl text-xs text-rose-900 leading-relaxed space-y-1">
                <p className="font-bold">This action cannot be undone.</p>
                <p>
                  The room listing, its <strong>3-part video walkthrough (Sleeping Room, Kitchen, Washing Room)</strong>, and all <strong>photos</strong> will be permanently deleted from <strong>Neon PostgreSQL</strong> and <strong>Cloudinary</strong>.
                </p>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setDeleteListingConfirm(null)}
                  disabled={deletingListingNow}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={executeAdminDeleteListing}
                  disabled={deletingListingNow}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-xs shadow-md shadow-rose-600/25 cursor-pointer disabled:opacity-50"
                >
                  {deletingListingNow ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Deleting Media &amp; DB...</span>
                    </>
                  ) : (
                    <>
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Permanently Delete</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </ModalPortal>

      {/* Nested Modal: Delete Confirmation (Portal Tier: nested -> independent dismiss) */}
      <ModalPortal
        isOpen={Boolean(deleteConfirmAgent)}
        tier="nested"
        onClose={() => setDeleteConfirmAgent(null)}
      >
        {deleteConfirmAgent && (
        <div
          style={{ colorScheme: 'light' }}
          onClick={(e) => {
            e.stopPropagation();
            if (e.target === e.currentTarget) setDeleteConfirmAgent(null);
          }}
          role="dialog"
          aria-modal="true"
          aria-label="Confirm Delete Agent"
          className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
        >
          <div className="bg-white text-slate-900 rounded-3xl shadow-2xl max-w-sm w-full p-6 border border-slate-200 animate-in fade-in zoom-in-95 duration-150 text-center space-y-3 my-auto">
            <div className="h-12 w-12 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mx-auto shadow-inner">
              <AlertOctagon className="w-6 h-6" />
            </div>

            <h3 className="text-sm font-extrabold text-slate-900">
              Permanently Delete Agent?
            </h3>

            <p className="text-xs text-slate-600 leading-relaxed">
              Are you sure you want to permanently delete agent <strong>{deleteConfirmAgent.name}</strong> ({deleteConfirmAgent.phone})?
            </p>

            <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-xl text-[11px] text-rose-800 text-left leading-tight font-medium">
              ⚠️ This will permanently remove their credentials and access from Off-Campus. They will no longer be able to log in or manage listings.
            </div>

            <div className="flex items-center justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmAgent(null)}
                className="w-1/2 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleDeleteAgent(deleteConfirmAgent.id)}
                disabled={agentActionLoading === deleteConfirmAgent.id}
                className="w-1/2 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-md shadow-rose-600/25 cursor-pointer disabled:opacity-50"
              >
                {agentActionLoading === deleteConfirmAgent.id ? 'Deleting...' : 'Yes, Delete'}
              </button>
            </div>
          </div>
        </div>
        )}
      </ModalPortal>

      {/* Nested Modal: Edit Room Details (Portal Tier: nested -> layers cleanly above AdminPanelModal) */}
      {editingRoom && (
        <EditRoomModal
          isOpen={Boolean(editingRoom)}
          tier="nested"
          room={editingRoom}
          onClose={() => setEditingRoom(null)}
          onRoomUpdated={(updatedRoom) => {
            setEditingRoom(null);
            if (onRoomUpdated && updatedRoom) {
              onRoomUpdated(updatedRoom);
            } else if (onRefreshListings) {
              onRefreshListings();
            }
          }}
        />
      )}

    </>
  );
}
