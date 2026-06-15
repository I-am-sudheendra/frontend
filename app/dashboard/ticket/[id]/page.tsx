'use client';

import { useState, useEffect, use } from 'react';
import { useAuth } from '@/lib/auth';
import api from '@/lib/api';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

interface Ticket {
  id: string;
  ticketNumber: string;
  title: string;
  description: string;
  status: string;
  priority: string;
  department: string;
  isBlocked: boolean;
  blockedReason?: string;
  resolutionNote?: string;
  createdAt: string;
  resolvedAt?: string;
  raisedBy: { id: string; name: string; email: string };
  assignedTo?: { id: string; name: string; email: string };
  comments: Comment[];
  auditLogs: AuditLog[];
}

interface Comment {
  id: string;
  message: string;
  isEdited: boolean;
  createdAt: string;
  author: { id: string; name: string; role: string; department?: string };
}

interface AuditLog {
  id: string;
  field: string;
  oldValue?: string;
  newValue?: string;
  changedByType: string;
  changedAt: string;
  changedBy?: { name: string; role: string };
}

const statusColors: Record<string, string> = {
  OPEN: 'bg-gray-100 text-gray-700',
  ASSIGNED: 'bg-blue-100 text-blue-700',
  IN_PROGRESS: 'bg-yellow-100 text-yellow-700',
  RESOLVED: 'bg-green-100 text-green-700',
  CLOSED: 'bg-gray-100 text-gray-500',
  REOPENED: 'bg-red-100 text-red-700',
};

const priorityColors: Record<string, string> = {
  LOW: 'bg-gray-100 text-gray-600',
  MEDIUM: 'bg-blue-100 text-blue-600',
  HIGH: 'bg-orange-100 text-orange-600',
  CRITICAL: 'bg-red-100 text-red-600',
};

export default function TicketDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { user } = useAuth();
  const router = useRouter();
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [loading, setLoading] = useState(true);
  const [comment, setComment] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [blockedReason, setBlockedReason] = useState('');
  const [showBlockForm, setShowBlockForm] = useState(false);
  const [resolutionNote, setResolutionNote] = useState('');
  const [showResolveForm, setShowResolveForm] = useState(false);

  useEffect(() => {
    fetchTicket();
  }, [id]);

  const fetchTicket = async () => {
    try {
      const response = await api.get(`/tickets/${id}`);
      setTicket(response.data);
    } catch (error) {
      console.error('Failed to fetch ticket:', error);
    } finally {
      setLoading(false);
    }
  };

  const submitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!comment.trim()) return;
    setSubmittingComment(true);
    try {
      await api.post(`/tickets/${id}/comments`, { message: comment });
      setComment('');
      fetchTicket();
    } catch (error) {
      console.error('Failed to submit comment:', error);
    } finally {
      setSubmittingComment(false);
    }
  };

  const updateStatus = async (status: string, extra?: object) => {
    setUpdatingStatus(true);
    try {
      await api.patch(`/tickets/${id}`, { status, ...extra });
      fetchTicket();
      setShowBlockForm(false);
      setShowResolveForm(false);
    } catch (error: any) {
      alert(error.response?.data?.message || 'Failed to update status');
    } finally {
      setUpdatingStatus(false);
    }
  };

  if (loading) {
    return <div className="text-center py-12 text-gray-500">Loading ticket...</div>;
  }

  if (!ticket) {
    return <div className="text-center py-12 text-gray-500">Ticket not found</div>;
  }

  const isAgent = user?.role === 'AGENT' || user?.role === 'ADMIN';
  const isOwner = user?.id === ticket.raisedBy.id;

  return (
    <div className="max-w-4xl">
      {/* Back button */}
      <div className="mb-4">
        <button
          onClick={() => router.back()}
          className="text-sm text-gray-500 hover:text-gray-700"
        >
          ← Back
        </button>
      </div>

      <div className="grid grid-cols-3 gap-6">
        {/* Main content */}
        <div className="col-span-2 space-y-4">

          {/* Ticket header */}
          <div className="bg-white rounded-xl border border-gray-200 p-6">
            <div className="flex items-start justify-between mb-3">
              <span className="text-xs font-mono text-gray-400">{ticket.ticketNumber}</span>
              <div className="flex gap-2">
                <span className={`text-xs px-2 py-1 rounded-full font-medium ${statusColors[ticket.status]}`}>
                  {ticket.status.replace('_', ' ')}
                </span>
                <span className={`text-xs px-2 py-1 rounded-full font-medium ${priorityColors[ticket.priority]}`}>
                  {ticket.priority}
                </span>
                {ticket.isBlocked && (
                  <span className="text-xs px-2 py-1 rounded-full font-medium bg-orange-100 text-orange-700">
                    BLOCKED
                  </span>
                )}
              </div>
            </div>
            <h2 className="text-xl font-semibold text-gray-900 mb-3">{ticket.title}</h2>
            <p className="text-gray-600 whitespace-pre-wrap">{ticket.description}</p>

            {ticket.isBlocked && ticket.blockedReason && (
              <div className="mt-4 p-3 bg-orange-50 border border-orange-200 rounded-lg">
                <p className="text-sm font-medium text-orange-700">Blocked reason:</p>
                <p className="text-sm text-orange-600 mt-1">{ticket.blockedReason}</p>
              </div>
            )}

            {ticket.resolutionNote && (
              <div className="mt-4 p-3 bg-green-50 border border-green-200 rounded-lg">
                <p className="text-sm font-medium text-green-700">Resolution note:</p>
                <p className="text-sm text-green-600 mt-1">{ticket.resolutionNote}</p>
              </div>
            )}
          </div>

          {/* Agent actions */}
          {isAgent && ticket.status !== 'CLOSED' && ticket.status !== 'RESOLVED' && (
            <div className="bg-white rounded-xl border border-gray-200 p-4">
              <p className="text-sm font-medium text-gray-700 mb-3">Agent actions</p>
              <div className="flex flex-wrap gap-2">
                {(ticket.status === 'ASSIGNED' || ticket.status === 'REOPENED') && (
                  <button
                    onClick={() => updateStatus('IN_PROGRESS')}
                    disabled={updatingStatus}
                    className="px-3 py-1.5 bg-yellow-500 text-white rounded-lg text-sm font-medium hover:bg-yellow-600 disabled:opacity-50"
                  >
                    {ticket.status === 'REOPENED' ? 'Resume working' : 'Start working'}
                  </button>
                )}
                {ticket.status === 'IN_PROGRESS' && (
                  <>
                    <button
                      onClick={() => {
                        setShowResolveForm(!showResolveForm);
                        setShowBlockForm(false);
                      }}
                      className="px-3 py-1.5 bg-green-600 text-white rounded-lg text-sm font-medium hover:bg-green-700"
                    >
                      Mark resolved
                    </button>
                    <button
                      onClick={() => {
                        if (ticket.isBlocked) {
                          updateStatus('IN_PROGRESS', { blockedReason: '' });
                        } else {
                          setShowBlockForm(!showBlockForm);
                          setShowResolveForm(false);
                        }
                      }}
                      className="px-3 py-1.5 bg-orange-500 text-white rounded-lg text-sm font-medium hover:bg-orange-600 cursor-pointer"
                    >
                      {ticket.isBlocked ? 'Unblock' : 'Mark blocked'}
                    </button>
                  </>
                )}
              </div>

              {/* Resolve form */}
              {showResolveForm && (
                <div className="mt-3 space-y-2">
                  <textarea
                    value={resolutionNote}
                    onChange={(e) => setResolutionNote(e.target.value)}
                    placeholder="Describe what you did to resolve this..."
                    rows={3}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500 resize-none text-gray-900"
                  />
                  <button
                    onClick={() => updateStatus('RESOLVED', { resolutionNote })}
                    disabled={updatingStatus}
                    className="px-4 py-2 bg-blue-900 hover:bg-blue-800 text-white rounded-lg text-sm font-medium hover:opacity-90 disabled:opacity-50"
                  >
                    Confirm resolution
                  </button>
                </div>
              )}

              {/* Block form */}
              {showBlockForm && !ticket.isBlocked && (
                <div className="mt-3 space-y-2">
                  <input
                    value={blockedReason}
                    onChange={(e) => setBlockedReason(e.target.value)}
                    placeholder="Why is this ticket blocked?"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-500 text-gray-900"
                  />
                  <button
                    onClick={() => updateStatus('IN_PROGRESS', { blockedReason })}
                    disabled={updatingStatus}
                    className="px-4 py-2 bg-blue-900 hover:bg-blue-800 text-white rounded-lg text-sm font-medium hover:opacity-90 disabled:opacity-50"
                  >
                    Confirm block
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Employee actions */}
          {isOwner && ticket.status === 'RESOLVED' && (
            <div className="bg-white rounded-xl border border-green-200 p-4">
              <p className="text-sm font-medium text-gray-700 mb-3">
                Your ticket has been resolved. Was your issue fixed?
              </p>
              <div className="flex gap-2">
                <button
                  onClick={() => updateStatus('CLOSED')}
                  disabled={updatingStatus}
                  className="px-4 py-2 bg-blue-900 hover:bg-blue-800 text-white rounded-lg text-sm font-medium hover:opacity-90 disabled:opacity-50"
                >
                  Yes, close ticket
                </button>
                <button
                  onClick={() => updateStatus('REOPENED')}
                  disabled={updatingStatus}
                  className="px-4 py-2 bg-blue-900 hover:bg-blue-800 text-white rounded-lg text-sm font-medium hover:opacity-90 disabled:opacity-50"
                >
                  No, reopen it
                </button>
              </div>
            </div>
          )}

          {/* Comments */}
          <div className="bg-white rounded-xl border border-gray-200 p-6">
            <h3 className="font-medium text-gray-900 mb-4">
              Comments ({ticket.comments.length})
            </h3>

            {ticket.comments.length === 0 ? (
              <p className="text-gray-500 text-sm mb-4">No comments yet</p>
            ) : (
              <div className="space-y-4 mb-6">
                {ticket.comments.map((c) => (
                  <div key={c.id} className="flex gap-3">
                    <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center flex-shrink-0">
                      <span className="text-xs font-medium text-blue-700">
                        {c.author.name.charAt(0)}
                      </span>
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-sm font-medium text-gray-900">{c.author.name}</span>
                        <span className="text-xs text-gray-400">
                          {c.author.role} {c.author.department ? `· ${c.author.department}` : ''}
                        </span>
                        <span className="text-xs text-gray-400">
                          {new Date(c.createdAt).toLocaleString()}
                        </span>
                        {c.isEdited && <span className="text-xs text-gray-400">(edited)</span>}
                      </div>
                      <p className="text-sm text-gray-700 whitespace-pre-wrap">{c.message}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Add comment */}
            {ticket.status !== 'CLOSED' && (
              <form onSubmit={submitComment} className="space-y-3">
                <textarea
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      if (comment.trim()) {
                        submitComment(e as any);
                      }
                    }
                  }}
                  placeholder="Add a comment... (Enter to send, Shift+Enter for new line)"
                  rows={3}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none text-gray-900"
                />
                <button
                  type="submit"
                  disabled={submittingComment || !comment.trim()}
                  className="px-4 py-2 bg-blue-900 hover:bg-blue-800 text-white rounded-lg text-sm font-medium hover:opacity-90 disabled:opacity-50"
                >
                  {submittingComment ? 'Posting...' : 'Post comment'}
                </button>
              </form>
            )}
          </div>
        </div>

        {/* Sidebar */}
        <div className="space-y-4">
          {/* Ticket info */}
          <div className="bg-white rounded-xl border border-gray-200 p-4">
            <h3 className="font-medium text-gray-900 mb-3">Details</h3>
            <div className="space-y-3 text-sm">
              <div>
                <p className="text-gray-500">Department</p>
                <p className="font-medium text-gray-900">{ticket.department}</p>
              </div>
              <div>
                <p className="text-gray-500">Raised by</p>
                <p className="font-medium text-gray-900">{ticket.raisedBy.name}</p>
              </div>
              <div>
                <p className="text-gray-500">Claimed by</p>
                <p className="font-medium text-gray-900">
                  {ticket.assignedTo?.name ?? 'Unclaimed'}
                </p>
              </div>
              <div>
                <p className="text-gray-500">Created</p>
                <p className="font-medium text-gray-900">
                  {new Date(ticket.createdAt).toLocaleDateString()}
                </p>
              </div>
              {ticket.resolvedAt && (
                <div>
                  <p className="text-gray-500">Resolved</p>
                  <p className="font-medium text-gray-900">
                    {new Date(ticket.resolvedAt).toLocaleDateString()}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Audit trail */}
          {user?.role === 'ADMIN' && (
            <div className="bg-white rounded-xl border border-gray-200 p-4">
              <h3 className="font-medium text-gray-900 mb-3">History</h3>
              <div className="space-y-3">
                {ticket.auditLogs.map((log) => (
                  <div key={log.id} className="text-xs text-gray-500">
                    <p className="font-medium text-gray-700">
                      {log.changedBy?.name ?? 'System'} changed {log.field}
                    </p>
                    <p>
                      {log.oldValue ?? 'none'} → {log.newValue ?? 'none'}
                    </p>
                    <p>{new Date(log.changedAt).toLocaleString()}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}