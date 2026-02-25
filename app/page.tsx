'use client'

import React, { useState, useEffect, useCallback } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { listSchedules, getScheduleLogs, pauseSchedule, resumeSchedule, cronToHuman, triggerScheduleNow, updateScheduleMessage } from '@/lib/scheduler'
import type { Schedule, ExecutionLog } from '@/lib/scheduler'
import { FiCalendar, FiClock, FiUsers, FiSend, FiRefreshCw, FiExternalLink, FiCheckCircle, FiAlertCircle, FiPlay, FiPause, FiActivity, FiSearch, FiEdit3, FiSave, FiX, FiMail, FiMessageSquare, FiHash, FiLink, FiCode, FiGitPullRequest, FiTarget, FiZap, FiLayers, FiHome, FiArchive, FiSliders, FiTrendingUp, FiCheck, FiToggleLeft, FiToggleRight, FiMenu } from 'react-icons/fi'

// ============================================================================
// CONSTANTS
// ============================================================================

const MANAGER_AGENT_ID = '699ee9a673ca8c4bf2878916'
const DISTRIBUTION_AGENT_ID = '699ee9bb265fe97f46dd32a2'
const SCHEDULE_ID = '699ee9bb399dfadeac397ace'

const AGENTS = [
  { id: MANAGER_AGENT_ID, name: 'Meeting Intelligence Manager', purpose: 'Orchestrates digest generation', icon: FiLayers },
  { id: '699ee98f8c35cfd5b5590ddb', name: 'Teams Data Agent', purpose: 'Fetches Teams channel data', icon: FiMessageSquare },
  { id: '699ee99028faeef293503a03', name: 'Calendar Data Agent', purpose: 'Fetches calendar events', icon: FiCalendar },
  { id: '699ee9904aaf7365c1a3d830', name: 'Summary Generator Agent', purpose: 'Creates structured summaries', icon: FiEdit3 },
  { id: DISTRIBUTION_AGENT_ID, name: 'Distribution Agent', purpose: 'Distributes via Teams & Email', icon: FiSend },
]

const THEME = {
  bg: '#1e1f2e',
  fg: '#f8f8f2',
  card: '#282a3a',
  cardFg: '#f8f8f2',
  primary: '#bd93f9',
  primaryFg: '#ffffff',
  secondary: '#363848',
  accent: '#50fa7b',
  accentFg: '#171824',
  destructive: '#ff5555',
  muted: '#3e4155',
  mutedFg: '#9496a8',
  border: '#3e4155',
  input: '#464a61',
  ring: '#bd93f9',
  cyan: '#8be9fd',
  pink: '#ff79c6',
  orange: '#ffb86c',
  yellow: '#f1fa8c',
  sidebarBg: '#1a1b29',
  sidebarBorder: '#303246',
  sidebarAccent: '#2b2d3e',
}

// ============================================================================
// SAMPLE DATA
// ============================================================================

const SAMPLE_DIGEST = {
  digest_date: '2026-02-25',
  summary: 'Today\'s engineering standup covered 4 key meetings across the platform team. Major topics included the new authentication microservice migration, performance optimization for the dashboard API, and sprint planning for Q1 deliverables. Three critical action items were identified with deadlines this week.',
  action_items: [
    { item: 'Complete OAuth2 token refresh implementation', owner: 'Sarah Chen', deadline: '2026-02-27', source_meeting: 'Auth Service Standup', priority: 'high' },
    { item: 'Review and merge PR #482 for caching layer', owner: 'Marcus Johnson', deadline: '2026-02-26', source_meeting: 'Backend Sync', priority: 'high' },
    { item: 'Update API documentation for v3 endpoints', owner: 'Emily Park', deadline: '2026-02-28', source_meeting: 'API Review', priority: 'medium' },
    { item: 'Set up staging environment for load testing', owner: 'David Lee', deadline: '2026-03-01', source_meeting: 'Sprint Planning', priority: 'low' },
  ],
  technical_decisions: [
    { decision: 'Migrate from JWT to opaque tokens for session management', context: 'Current JWT implementation has token size issues affecting mobile performance', rationale: 'Opaque tokens reduce payload size by 60% and allow server-side revocation', impact_area: 'Authentication' },
    { decision: 'Adopt Redis Cluster for distributed caching', context: 'Single Redis instance reaching memory limits at peak load', rationale: 'Cluster mode provides horizontal scaling and automatic failover', impact_area: 'Infrastructure' },
  ],
  code_review_notes: [
    { file_or_pr: 'PR #482 - Cache invalidation refactor', reviewer: 'Sarah Chen', comment: 'Consider using write-through pattern instead of write-behind for consistency', status: 'changes_requested' },
    { file_or_pr: 'PR #491 - Auth middleware update', reviewer: 'Marcus Johnson', comment: 'LGTM - Clean implementation of rate limiting', status: 'approved' },
    { file_or_pr: 'src/services/analytics.ts', reviewer: 'Emily Park', comment: 'Memory leak in event listener cleanup - needs fix before merge', status: 'changes_requested' },
  ],
  shared_resources: [
    { url: 'https://redis.io/docs/management/scaling/', description: 'Redis Cluster scaling guide', shared_by: 'David Lee', relevance: 'Reference for cache migration' },
    { url: 'https://oauth.net/2.1/', description: 'OAuth 2.1 specification draft', shared_by: 'Sarah Chen', relevance: 'Auth service modernization' },
  ],
  sprint_updates: [
    { update_type: 'completed', description: 'User profile API v3 endpoints deployed to production', related_item: 'PLAT-1234' },
    { update_type: 'in_progress', description: 'Dashboard performance optimization - 40% improvement achieved', related_item: 'PLAT-1256' },
    { update_type: 'blocked', description: 'Third-party webhook integration waiting on vendor API access', related_item: 'PLAT-1278' },
  ],
  meetings_processed: 4,
  data_sources_used: ['Microsoft Teams - #engineering', 'Microsoft Teams - #backend', 'Google Calendar - Engineering Team'],
  generation_timestamp: '2026-02-25T17:00:00Z',
  status: 'completed',
}

// ============================================================================
// INTERFACES
// ============================================================================

interface DigestData {
  digest_date: string
  summary: string
  action_items: Array<{ item: string; owner: string; deadline: string; source_meeting: string; priority: string }>
  technical_decisions: Array<{ decision: string; context: string; rationale: string; impact_area: string }>
  code_review_notes: Array<{ file_or_pr: string; reviewer: string; comment: string; status: string }>
  shared_resources: Array<{ url: string; description: string; shared_by: string; relevance: string }>
  sprint_updates: Array<{ update_type: string; description: string; related_item: string }>
  meetings_processed: number
  data_sources_used: string[]
  generation_timestamp: string
  status: string
}

interface DistributionData {
  distribution_status: string
  teams_delivery: { channel: string; status: string; message_id: string }
  email_delivery: Array<{ recipient: string; status: string; message_id: string }>
  digest_date: string
  summary: string
}

interface HistoryEntry extends DigestData {
  distributionStatus: string
  distributionResult?: DistributionData
}

interface SettingsState {
  teamsName: string
  channelNames: string
  calendarName: string
  timeWindow: string
  defaultEmails: string
  defaultTeamsChannel: string
  emailSubject: string
  showActionItems: boolean
  showTechDecisions: boolean
  showCodeReview: boolean
  showResources: boolean
  showSprintUpdates: boolean
}

// ============================================================================
// ERROR BOUNDARY
// ============================================================================

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: THEME.bg, color: THEME.fg }}>
          <div style={{ textAlign: 'center', padding: 32, maxWidth: 400 }}>
            <h2 style={{ fontSize: 20, fontWeight: 600, marginBottom: 8 }}>Something went wrong</h2>
            <p style={{ color: THEME.mutedFg, marginBottom: 16, fontSize: 14 }}>{this.state.error}</p>
            <button
              onClick={() => this.setState({ hasError: false, error: '' })}
              style={{ padding: '8px 16px', background: THEME.primary, color: '#fff', borderRadius: 8, border: 'none', cursor: 'pointer', fontSize: 14 }}
            >
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ============================================================================
// MARKDOWN RENDERER
// ============================================================================

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} style={{ fontWeight: 600 }}>{part}</strong>
    ) : (
      <span key={i}>{part}</span>
    )
  )
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### ')) return <h4 key={i} style={{ fontWeight: 600, fontSize: 14, marginTop: 12, marginBottom: 4 }}>{line.slice(4)}</h4>
        if (line.startsWith('## ')) return <h3 key={i} style={{ fontWeight: 600, fontSize: 16, marginTop: 12, marginBottom: 4 }}>{line.slice(3)}</h3>
        if (line.startsWith('# ')) return <h2 key={i} style={{ fontWeight: 700, fontSize: 18, marginTop: 16, marginBottom: 8 }}>{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* ')) return <li key={i} style={{ marginLeft: 16, listStyleType: 'disc', fontSize: 14 }}>{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line)) return <li key={i} style={{ marginLeft: 16, listStyleType: 'decimal', fontSize: 14 }}>{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} style={{ height: 4 }} />
        return <p key={i} style={{ fontSize: 14, lineHeight: 1.6 }}>{formatInline(line)}</p>
      })}
    </div>
  )
}

// ============================================================================
// HELPER COMPONENTS
// ============================================================================

function PriorityBadge({ priority }: { priority: string }) {
  const p = (priority || '').toLowerCase()
  let bg = THEME.muted
  let color = THEME.mutedFg
  if (p === 'high') { bg = THEME.destructive + '30'; color = THEME.destructive }
  else if (p === 'medium') { bg = THEME.orange + '30'; color = THEME.orange }
  else if (p === 'low') { bg = THEME.accent + '30'; color = THEME.accent }
  return (
    <span style={{ padding: '2px 10px', borderRadius: 999, fontSize: 11, fontWeight: 600, textTransform: 'uppercase', background: bg, color, letterSpacing: 0.5 }}>
      {priority || 'N/A'}
    </span>
  )
}

function StatusBadge({ status }: { status: string }) {
  const s = (status || '').toLowerCase()
  let bg = THEME.muted
  let color = THEME.mutedFg
  if (s === 'approved' || s === 'completed' || s === 'sent' || s === 'success' || s === 'active') { bg = THEME.accent + '30'; color = THEME.accent }
  else if (s === 'changes_requested' || s === 'blocked' || s === 'failed' || s === 'paused') { bg = THEME.destructive + '30'; color = THEME.destructive }
  else if (s === 'in_progress' || s === 'pending' || s === 'in_review') { bg = THEME.orange + '30'; color = THEME.orange }
  return (
    <span style={{ padding: '2px 10px', borderRadius: 999, fontSize: 11, fontWeight: 600, textTransform: 'uppercase', background: bg, color, letterSpacing: 0.5 }}>
      {(status || 'unknown').replace(/_/g, ' ')}
    </span>
  )
}

function UpdateTypeBadge({ type }: { type: string }) {
  const t = (type || '').toLowerCase()
  let bg = THEME.cyan + '30'
  let color = THEME.cyan
  if (t === 'completed') { bg = THEME.accent + '30'; color = THEME.accent }
  else if (t === 'blocked') { bg = THEME.destructive + '30'; color = THEME.destructive }
  else if (t === 'in_progress') { bg = THEME.orange + '30'; color = THEME.orange }
  return (
    <span style={{ padding: '2px 10px', borderRadius: 999, fontSize: 11, fontWeight: 600, textTransform: 'uppercase', background: bg, color, letterSpacing: 0.5 }}>
      {(type || 'update').replace(/_/g, ' ')}
    </span>
  )
}

function MetricCard({ icon: Icon, label, value, sub }: { icon: React.ElementType; label: string; value: string; sub?: string }) {
  return (
    <div style={{ background: THEME.card, borderRadius: 14, padding: '20px 24px', border: `1px solid ${THEME.border}`, boxShadow: '0 4px 24px rgba(0,0,0,0.4)', flex: 1, minWidth: 180 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
        <div style={{ width: 36, height: 36, borderRadius: 10, background: THEME.primary + '20', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Icon size={18} color={THEME.primary} />
        </div>
        <span style={{ fontSize: 12, color: THEME.mutedFg, textTransform: 'uppercase', letterSpacing: 0.8, fontWeight: 500 }}>{label}</span>
      </div>
      <div style={{ fontSize: 20, fontWeight: 700, color: THEME.fg }}>{value}</div>
      {sub && <div style={{ fontSize: 12, color: THEME.mutedFg, marginTop: 4 }}>{sub}</div>}
    </div>
  )
}

function SectionCard({ title, icon: Icon, children, count, accentColor }: { title: string; icon: React.ElementType; children: React.ReactNode; count?: number; accentColor?: string }) {
  const accent = accentColor || THEME.primary
  return (
    <div style={{ background: THEME.card, borderRadius: 14, border: `1px solid ${THEME.border}`, boxShadow: '0 4px 24px rgba(0,0,0,0.4)', overflow: 'hidden' }}>
      <div style={{ padding: '16px 24px', borderBottom: `1px solid ${THEME.border}`, display: 'flex', alignItems: 'center', gap: 10 }}>
        <div style={{ width: 32, height: 32, borderRadius: 8, background: accent + '20', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Icon size={16} color={accent} />
        </div>
        <span style={{ fontSize: 15, fontWeight: 600, color: THEME.fg }}>{title}</span>
        {typeof count === 'number' && (
          <span style={{ marginLeft: 'auto', background: accent + '20', color: accent, fontSize: 12, fontWeight: 600, padding: '2px 10px', borderRadius: 999 }}>
            {count}
          </span>
        )}
      </div>
      <div style={{ padding: 24 }}>{children}</div>
    </div>
  )
}

function LoadingSpinner({ text }: { text?: string }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16, padding: 40 }}>
      <div style={{ width: 40, height: 40, border: `3px solid ${THEME.muted}`, borderTopColor: THEME.primary, borderRadius: '50%', animation: 'spin 1s linear infinite' }} />
      {text && <span style={{ fontSize: 14, color: THEME.mutedFg }}>{text}</span>}
    </div>
  )
}

function EmptyState({ icon: Icon, title, description }: { icon: React.ElementType; title: string; description: string }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 60, gap: 12 }}>
      <div style={{ width: 56, height: 56, borderRadius: 14, background: THEME.primary + '15', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Icon size={24} color={THEME.primary} />
      </div>
      <h3 style={{ fontSize: 16, fontWeight: 600, color: THEME.fg }}>{title}</h3>
      <p style={{ fontSize: 14, color: THEME.mutedFg, textAlign: 'center', maxWidth: 320 }}>{description}</p>
    </div>
  )
}

// ============================================================================
// SCREEN COMPONENTS
// ============================================================================

function DashboardScreen({
  currentDigest,
  isGenerating,
  onGenerate,
  onNavigate,
  scheduleData,
  scheduleLogs,
  isTogglingSchedule,
  onToggleSchedule,
  onTriggerNow,
  onRefreshSchedule,
  activeAgentId,
  sampleMode,
  error,
}: {
  currentDigest: DigestData | null
  isGenerating: boolean
  onGenerate: () => void
  onNavigate: (s: 'dashboard' | 'review' | 'history' | 'settings') => void
  scheduleData: Schedule | null
  scheduleLogs: ExecutionLog[]
  isTogglingSchedule: boolean
  onToggleSchedule: () => void
  onTriggerNow: () => void
  onRefreshSchedule: () => void
  activeAgentId: string | null
  sampleMode: boolean
  error: string | null
}) {
  const digest = sampleMode ? SAMPLE_DIGEST : currentDigest
  const scheduleActive = scheduleData?.is_active ?? false
  const nextRun = scheduleData?.next_run_time ? new Date(scheduleData.next_run_time).toLocaleString() : 'Not scheduled'
  const cronHuman = scheduleData?.cron_expression ? cronToHuman(scheduleData.cron_expression) : 'Daily at 17:00'

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* Status Metrics */}
      <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
        <MetricCard icon={FiClock} label="Next Digest" value={scheduleActive ? cronHuman : 'Paused'} sub={scheduleActive ? `Next: ${nextRun}` : 'Schedule is inactive'} />
        <MetricCard icon={FiActivity} label="Schedule Status" value={scheduleActive ? 'Active' : 'Paused'} sub={scheduleData?.timezone || 'America/New_York'} />
        <MetricCard icon={FiUsers} label="Meetings Today" value={digest ? String(digest.meetings_processed) : '0'} sub={digest ? `Sources: ${(Array.isArray(digest.data_sources_used) ? digest.data_sources_used : []).length}` : 'No digest yet'} />
      </div>

      {/* Generate Digest */}
      <div style={{ background: THEME.card, borderRadius: 14, border: `1px solid ${THEME.border}`, boxShadow: '0 4px 24px rgba(0,0,0,0.4)', padding: 32 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
          <div>
            <h2 style={{ fontSize: 20, fontWeight: 700, color: THEME.fg, marginBottom: 4 }}>Generate Meeting Digest</h2>
            <p style={{ fontSize: 14, color: THEME.mutedFg }}>Fetch all Teams conversations and Calendar events, then create a structured developer digest.</p>
          </div>
          <button
            onClick={onGenerate}
            disabled={isGenerating}
            style={{
              padding: '14px 32px',
              background: isGenerating ? THEME.muted : `linear-gradient(135deg, ${THEME.primary}, ${THEME.pink})`,
              color: '#fff',
              border: 'none',
              borderRadius: 12,
              fontSize: 15,
              fontWeight: 600,
              cursor: isGenerating ? 'not-allowed' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              boxShadow: isGenerating ? 'none' : `0 4px 20px ${THEME.primary}40`,
              transition: 'all 0.2s ease',
              whiteSpace: 'nowrap',
            }}
          >
            {isGenerating ? (
              <>
                <div style={{ width: 18, height: 18, border: `2px solid ${THEME.mutedFg}`, borderTopColor: '#fff', borderRadius: '50%', animation: 'spin 1s linear infinite' }} />
                Generating...
              </>
            ) : (
              <>
                <FiZap size={18} />
                Generate Digest
              </>
            )}
          </button>
        </div>
        {activeAgentId && isGenerating && (
          <div style={{ marginTop: 16, padding: 12, background: THEME.primary + '10', borderRadius: 8, border: `1px solid ${THEME.primary}30`, display: 'flex', alignItems: 'center', gap: 8 }}>
            <div style={{ width: 8, height: 8, borderRadius: '50%', background: THEME.primary, animation: 'pulse 1.5s ease-in-out infinite' }} />
            <span style={{ fontSize: 13, color: THEME.primary }}>Manager agent is orchestrating sub-agents...</span>
          </div>
        )}
        {error && (
          <div style={{ marginTop: 16, padding: 12, background: THEME.destructive + '15', borderRadius: 8, border: `1px solid ${THEME.destructive}30`, display: 'flex', alignItems: 'center', gap: 8 }}>
            <FiAlertCircle size={16} color={THEME.destructive} />
            <span style={{ fontSize: 13, color: THEME.destructive }}>{error}</span>
          </div>
        )}
      </div>

      {/* Latest Digest Preview */}
      {digest && (
        <div style={{ background: THEME.card, borderRadius: 14, border: `1px solid ${THEME.border}`, boxShadow: '0 4px 24px rgba(0,0,0,0.4)', padding: 24 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{ width: 32, height: 32, borderRadius: 8, background: THEME.accent + '20', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <FiCheckCircle size={16} color={THEME.accent} />
              </div>
              <div>
                <h3 style={{ fontSize: 15, fontWeight: 600, color: THEME.fg }}>Latest Digest</h3>
                <span style={{ fontSize: 12, color: THEME.mutedFg }}>{digest.digest_date} - {digest.meetings_processed} meetings processed</span>
              </div>
            </div>
            <button
              onClick={() => onNavigate('review')}
              style={{ padding: '8px 16px', background: THEME.secondary, color: THEME.fg, border: `1px solid ${THEME.border}`, borderRadius: 8, fontSize: 13, fontWeight: 500, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6, transition: 'all 0.2s ease' }}
            >
              View Full Digest
              <FiExternalLink size={14} />
            </button>
          </div>
          <p style={{ fontSize: 14, color: THEME.mutedFg, lineHeight: 1.6 }}>{digest.summary}</p>
          <div style={{ display: 'flex', gap: 12, marginTop: 16, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 12, color: THEME.cyan, background: THEME.cyan + '15', padding: '4px 10px', borderRadius: 6 }}>
              {(Array.isArray(digest.action_items) ? digest.action_items : []).length} Action Items
            </span>
            <span style={{ fontSize: 12, color: THEME.pink, background: THEME.pink + '15', padding: '4px 10px', borderRadius: 6 }}>
              {(Array.isArray(digest.technical_decisions) ? digest.technical_decisions : []).length} Decisions
            </span>
            <span style={{ fontSize: 12, color: THEME.orange, background: THEME.orange + '15', padding: '4px 10px', borderRadius: 6 }}>
              {(Array.isArray(digest.code_review_notes) ? digest.code_review_notes : []).length} Code Reviews
            </span>
          </div>
        </div>
      )}

      {/* Schedule Management */}
      <div style={{ background: THEME.card, borderRadius: 14, border: `1px solid ${THEME.border}`, boxShadow: '0 4px 24px rgba(0,0,0,0.4)', padding: 24 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 32, height: 32, borderRadius: 8, background: THEME.primary + '20', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <FiCalendar size={16} color={THEME.primary} />
            </div>
            <h3 style={{ fontSize: 15, fontWeight: 600, color: THEME.fg }}>Automated Schedule</h3>
          </div>
          <button onClick={onRefreshSchedule} style={{ background: 'none', border: 'none', cursor: 'pointer', color: THEME.mutedFg, padding: 4 }}>
            <FiRefreshCw size={16} />
          </button>
        </div>
        <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginBottom: 20 }}>
          <div style={{ flex: 1, minWidth: 200, padding: 16, background: THEME.secondary, borderRadius: 10 }}>
            <span style={{ fontSize: 11, color: THEME.mutedFg, textTransform: 'uppercase', letterSpacing: 0.8 }}>Schedule</span>
            <div style={{ fontSize: 14, fontWeight: 600, color: THEME.fg, marginTop: 4 }}>{cronHuman}</div>
            <div style={{ fontSize: 12, color: THEME.mutedFg, marginTop: 2 }}>Cron: {scheduleData?.cron_expression || '0 17 * * *'}</div>
          </div>
          <div style={{ flex: 1, minWidth: 200, padding: 16, background: THEME.secondary, borderRadius: 10 }}>
            <span style={{ fontSize: 11, color: THEME.mutedFg, textTransform: 'uppercase', letterSpacing: 0.8 }}>Timezone</span>
            <div style={{ fontSize: 14, fontWeight: 600, color: THEME.fg, marginTop: 4 }}>{scheduleData?.timezone || 'America/New_York'}</div>
          </div>
          <div style={{ flex: 1, minWidth: 200, padding: 16, background: THEME.secondary, borderRadius: 10 }}>
            <span style={{ fontSize: 11, color: THEME.mutedFg, textTransform: 'uppercase', letterSpacing: 0.8 }}>Status</span>
            <div style={{ marginTop: 4 }}>
              <StatusBadge status={scheduleActive ? 'active' : 'paused'} />
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          <button
            onClick={onToggleSchedule}
            disabled={isTogglingSchedule}
            style={{
              padding: '10px 20px',
              background: scheduleActive ? THEME.destructive + '20' : THEME.accent + '20',
              color: scheduleActive ? THEME.destructive : THEME.accent,
              border: `1px solid ${scheduleActive ? THEME.destructive + '40' : THEME.accent + '40'}`,
              borderRadius: 10,
              fontSize: 13,
              fontWeight: 600,
              cursor: isTogglingSchedule ? 'not-allowed' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              transition: 'all 0.2s ease',
            }}
          >
            {isTogglingSchedule ? (
              <div style={{ width: 14, height: 14, border: `2px solid currentColor`, borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 1s linear infinite' }} />
            ) : scheduleActive ? (
              <FiPause size={14} />
            ) : (
              <FiPlay size={14} />
            )}
            {scheduleActive ? 'Pause Schedule' : 'Activate Schedule'}
          </button>
          <button
            onClick={onTriggerNow}
            style={{
              padding: '10px 20px',
              background: THEME.secondary,
              color: THEME.fg,
              border: `1px solid ${THEME.border}`,
              borderRadius: 10,
              fontSize: 13,
              fontWeight: 500,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              transition: 'all 0.2s ease',
            }}
          >
            <FiPlay size={14} />
            Run Now
          </button>
        </div>

        {/* Execution Logs */}
        {(Array.isArray(scheduleLogs) ? scheduleLogs : []).length > 0 && (
          <div style={{ marginTop: 20, borderTop: `1px solid ${THEME.border}`, paddingTop: 16 }}>
            <h4 style={{ fontSize: 13, fontWeight: 600, color: THEME.mutedFg, marginBottom: 12, textTransform: 'uppercase', letterSpacing: 0.8 }}>Recent Executions</h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {(Array.isArray(scheduleLogs) ? scheduleLogs : []).slice(0, 5).map((log) => (
                <div key={log.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 12px', background: THEME.secondary, borderRadius: 8, fontSize: 13 }}>
                  {log.success ? <FiCheckCircle size={14} color={THEME.accent} /> : <FiAlertCircle size={14} color={THEME.destructive} />}
                  <span style={{ color: THEME.fg, flex: 1 }}>{new Date(log.executed_at).toLocaleString()}</span>
                  <span style={{ color: THEME.mutedFg, fontSize: 12 }}>Attempt {log.attempt}/{log.max_attempts}</span>
                  <StatusBadge status={log.success ? 'success' : 'failed'} />
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Agent Status Panel */}
      <div style={{ background: THEME.card, borderRadius: 14, border: `1px solid ${THEME.border}`, boxShadow: '0 4px 24px rgba(0,0,0,0.4)', padding: 20 }}>
        <h3 style={{ fontSize: 13, fontWeight: 600, color: THEME.mutedFg, marginBottom: 12, textTransform: 'uppercase', letterSpacing: 0.8 }}>Agent Pipeline</h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {AGENTS.map((agent) => (
            <div key={agent.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 12px', background: activeAgentId === agent.id ? THEME.primary + '15' : 'transparent', borderRadius: 8, transition: 'all 0.2s ease' }}>
              <div style={{ width: 8, height: 8, borderRadius: '50%', background: activeAgentId === agent.id ? THEME.primary : THEME.muted, boxShadow: activeAgentId === agent.id ? `0 0 8px ${THEME.primary}` : 'none', transition: 'all 0.2s ease' }} />
              <agent.icon size={14} color={activeAgentId === agent.id ? THEME.primary : THEME.mutedFg} />
              <span style={{ fontSize: 13, fontWeight: 500, color: activeAgentId === agent.id ? THEME.fg : THEME.mutedFg, flex: 1 }}>{agent.name}</span>
              <span style={{ fontSize: 11, color: THEME.mutedFg }}>{agent.purpose}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function ReviewScreen({
  digest,
  isDistributing,
  distributionResult,
  teamsChannel,
  setTeamsChannel,
  recipientEmails,
  setRecipientEmails,
  onDistribute,
  settings,
  sampleMode,
}: {
  digest: DigestData | null
  isDistributing: boolean
  distributionResult: DistributionData | null
  teamsChannel: string
  setTeamsChannel: (v: string) => void
  recipientEmails: string
  setRecipientEmails: (v: string) => void
  onDistribute: () => void
  settings: SettingsState
  sampleMode: boolean
}) {
  const data = sampleMode ? SAMPLE_DIGEST : digest

  if (!data) {
    return <EmptyState icon={FiEdit3} title="No Digest Available" description="Generate a digest from the Dashboard to review and distribute it here." />
  }

  const actionItems = Array.isArray(data.action_items) ? data.action_items : []
  const techDecisions = Array.isArray(data.technical_decisions) ? data.technical_decisions : []
  const codeReviews = Array.isArray(data.code_review_notes) ? data.code_review_notes : []
  const resources = Array.isArray(data.shared_resources) ? data.shared_resources : []
  const sprintUpdates = Array.isArray(data.sprint_updates) ? data.sprint_updates : []
  const dataSources = Array.isArray(data.data_sources_used) ? data.data_sources_used : []

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20, paddingBottom: 120 }}>
      {/* Header Summary */}
      <div style={{ background: `linear-gradient(135deg, ${THEME.primary}15, ${THEME.pink}15)`, borderRadius: 14, border: `1px solid ${THEME.primary}30`, padding: 24, boxShadow: '0 4px 24px rgba(0,0,0,0.4)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16, flexWrap: 'wrap' }}>
          <h2 style={{ fontSize: 22, fontWeight: 700, color: THEME.fg }}>Daily Digest</h2>
          <span style={{ fontSize: 14, color: THEME.primary, background: THEME.primary + '20', padding: '4px 12px', borderRadius: 8, fontWeight: 500 }}>{data.digest_date}</span>
          <span style={{ fontSize: 13, color: THEME.mutedFg, marginLeft: 'auto' }}>{data.meetings_processed} meetings processed</span>
        </div>
        <div style={{ color: THEME.fg }}>{renderMarkdown(data.summary || '')}</div>
        {dataSources.length > 0 && (
          <div style={{ display: 'flex', gap: 8, marginTop: 16, flexWrap: 'wrap' }}>
            {dataSources.map((src, i) => (
              <span key={i} style={{ fontSize: 11, color: THEME.cyan, background: THEME.cyan + '15', padding: '3px 10px', borderRadius: 6, fontFamily: 'monospace' }}>{src}</span>
            ))}
          </div>
        )}
      </div>

      {/* Action Items */}
      {settings.showActionItems && (
        <SectionCard title="Action Items" icon={FiTarget} count={actionItems.length} accentColor={THEME.destructive}>
          {actionItems.length === 0 ? (
            <p style={{ fontSize: 14, color: THEME.mutedFg }}>No action items in this digest.</p>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                <thead>
                  <tr style={{ borderBottom: `1px solid ${THEME.border}` }}>
                    {['Item', 'Owner', 'Deadline', 'Source Meeting', 'Priority'].map((h) => (
                      <th key={h} style={{ textAlign: 'left', padding: '8px 12px', color: THEME.mutedFg, fontWeight: 600, fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.8 }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {actionItems.map((item, i) => (
                    <tr key={i} style={{ borderBottom: `1px solid ${THEME.border}20` }}>
                      <td style={{ padding: '10px 12px', color: THEME.fg, maxWidth: 280 }}>{item.item || ''}</td>
                      <td style={{ padding: '10px 12px', color: THEME.cyan, fontWeight: 500 }}>{item.owner || ''}</td>
                      <td style={{ padding: '10px 12px', color: THEME.mutedFg, fontFamily: 'monospace', fontSize: 12 }}>{item.deadline || ''}</td>
                      <td style={{ padding: '10px 12px', color: THEME.mutedFg }}>{item.source_meeting || ''}</td>
                      <td style={{ padding: '10px 12px' }}><PriorityBadge priority={item.priority || ''} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </SectionCard>
      )}

      {/* Technical Decisions */}
      {settings.showTechDecisions && (
        <SectionCard title="Technical Decisions" icon={FiCode} count={techDecisions.length} accentColor={THEME.cyan}>
          {techDecisions.length === 0 ? (
            <p style={{ fontSize: 14, color: THEME.mutedFg }}>No technical decisions recorded.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {techDecisions.map((d, i) => (
                <div key={i} style={{ padding: 16, background: THEME.secondary, borderRadius: 10, borderLeft: `3px solid ${THEME.cyan}` }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8, flexWrap: 'wrap', gap: 8 }}>
                    <h4 style={{ fontSize: 14, fontWeight: 600, color: THEME.fg }}>{d.decision || ''}</h4>
                    <span style={{ fontSize: 11, color: THEME.pink, background: THEME.pink + '20', padding: '2px 10px', borderRadius: 999, fontWeight: 500 }}>{d.impact_area || ''}</span>
                  </div>
                  <p style={{ fontSize: 13, color: THEME.mutedFg, marginBottom: 6 }}><strong style={{ color: THEME.fg }}>Context:</strong> {d.context || ''}</p>
                  <p style={{ fontSize: 13, color: THEME.mutedFg }}><strong style={{ color: THEME.fg }}>Rationale:</strong> {d.rationale || ''}</p>
                </div>
              ))}
            </div>
          )}
        </SectionCard>
      )}

      {/* Code Review Notes */}
      {settings.showCodeReview && (
        <SectionCard title="Code Review Notes" icon={FiGitPullRequest} count={codeReviews.length} accentColor={THEME.orange}>
          {codeReviews.length === 0 ? (
            <p style={{ fontSize: 14, color: THEME.mutedFg }}>No code review notes.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {codeReviews.map((cr, i) => (
                <div key={i} style={{ padding: 14, background: THEME.secondary, borderRadius: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                    <span style={{ fontSize: 13, fontWeight: 600, color: THEME.orange, fontFamily: 'monospace' }}>{cr.file_or_pr || ''}</span>
                    <StatusBadge status={cr.status || ''} />
                  </div>
                  <p style={{ fontSize: 13, color: THEME.fg }}>{cr.comment || ''}</p>
                  <span style={{ fontSize: 12, color: THEME.mutedFg }}>Reviewer: {cr.reviewer || ''}</span>
                </div>
              ))}
            </div>
          )}
        </SectionCard>
      )}

      {/* Shared Resources */}
      {settings.showResources && (
        <SectionCard title="Shared Resources" icon={FiLink} count={resources.length} accentColor={THEME.accent}>
          {resources.length === 0 ? (
            <p style={{ fontSize: 14, color: THEME.mutedFg }}>No shared resources.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {resources.map((r, i) => (
                <div key={i} style={{ padding: 14, background: THEME.secondary, borderRadius: 10, display: 'flex', alignItems: 'flex-start', gap: 12 }}>
                  <div style={{ width: 32, height: 32, borderRadius: 8, background: THEME.accent + '20', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginTop: 2 }}>
                    <FiExternalLink size={14} color={THEME.accent} />
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <a href={r.url || '#'} target="_blank" rel="noopener noreferrer" style={{ fontSize: 13, fontWeight: 600, color: THEME.accent, textDecoration: 'none', wordBreak: 'break-all' }}>
                      {r.description || r.url || 'Resource'}
                    </a>
                    <div style={{ display: 'flex', gap: 12, marginTop: 4, fontSize: 12, color: THEME.mutedFg }}>
                      <span>Shared by: {r.shared_by || ''}</span>
                      <span>Relevance: {r.relevance || ''}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </SectionCard>
      )}

      {/* Sprint Updates */}
      {settings.showSprintUpdates && (
        <SectionCard title="Sprint Updates" icon={FiTrendingUp} count={sprintUpdates.length} accentColor={THEME.pink}>
          {sprintUpdates.length === 0 ? (
            <p style={{ fontSize: 14, color: THEME.mutedFg }}>No sprint updates.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {sprintUpdates.map((su, i) => (
                <div key={i} style={{ padding: 14, background: THEME.secondary, borderRadius: 10, display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                  <UpdateTypeBadge type={su.update_type || ''} />
                  <span style={{ fontSize: 13, color: THEME.fg, flex: 1, minWidth: 200 }}>{su.description || ''}</span>
                  {su.related_item && (
                    <span style={{ fontSize: 12, color: THEME.primary, background: THEME.primary + '15', padding: '2px 8px', borderRadius: 6, fontFamily: 'monospace' }}>{su.related_item}</span>
                  )}
                </div>
              ))}
            </div>
          )}
        </SectionCard>
      )}

      {/* Distribution Result */}
      {distributionResult && (
        <div style={{ background: THEME.accent + '10', borderRadius: 14, border: `1px solid ${THEME.accent}30`, padding: 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <FiCheckCircle size={18} color={THEME.accent} />
            <h3 style={{ fontSize: 15, fontWeight: 600, color: THEME.accent }}>Distribution Complete</h3>
          </div>
          <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
            <div style={{ padding: 12, background: THEME.card, borderRadius: 8, flex: 1, minWidth: 200 }}>
              <div style={{ fontSize: 12, color: THEME.mutedFg, marginBottom: 4 }}>Teams Delivery</div>
              <div style={{ fontSize: 13, color: THEME.fg }}>{distributionResult.teams_delivery?.channel || 'N/A'}</div>
              <StatusBadge status={distributionResult.teams_delivery?.status || ''} />
            </div>
            <div style={{ padding: 12, background: THEME.card, borderRadius: 8, flex: 1, minWidth: 200 }}>
              <div style={{ fontSize: 12, color: THEME.mutedFg, marginBottom: 4 }}>Email Delivery</div>
              {(Array.isArray(distributionResult.email_delivery) ? distributionResult.email_delivery : []).map((ed, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 4 }}>
                  <span style={{ fontSize: 13, color: THEME.fg }}>{ed.recipient || ''}</span>
                  <StatusBadge status={ed.status || ''} />
                </div>
              ))}
            </div>
          </div>
          {distributionResult.summary && (
            <p style={{ fontSize: 13, color: THEME.mutedFg, marginTop: 12 }}>{distributionResult.summary}</p>
          )}
        </div>
      )}

      {/* Sticky Distribution Bar */}
      <div style={{ position: 'fixed', bottom: 0, left: 0, right: 0, background: THEME.sidebarBg, borderTop: `1px solid ${THEME.border}`, padding: '16px 24px', display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', zIndex: 100, backdropFilter: 'blur(12px)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flex: 1, minWidth: 200 }}>
          <FiHash size={14} color={THEME.mutedFg} />
          <input
            type="text"
            placeholder="Teams channel (e.g. #engineering)"
            value={teamsChannel}
            onChange={(e) => setTeamsChannel(e.target.value)}
            style={{ flex: 1, padding: '8px 12px', background: THEME.input, color: THEME.fg, border: `1px solid ${THEME.border}`, borderRadius: 8, fontSize: 13, outline: 'none' }}
          />
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flex: 1, minWidth: 200 }}>
          <FiMail size={14} color={THEME.mutedFg} />
          <input
            type="text"
            placeholder="Email recipients (comma-separated)"
            value={recipientEmails}
            onChange={(e) => setRecipientEmails(e.target.value)}
            style={{ flex: 1, padding: '8px 12px', background: THEME.input, color: THEME.fg, border: `1px solid ${THEME.border}`, borderRadius: 8, fontSize: 13, outline: 'none' }}
          />
        </div>
        <button
          onClick={onDistribute}
          disabled={isDistributing}
          style={{
            padding: '10px 24px',
            background: isDistributing ? THEME.muted : THEME.accent,
            color: isDistributing ? THEME.mutedFg : THEME.accentFg,
            border: 'none',
            borderRadius: 10,
            fontSize: 14,
            fontWeight: 600,
            cursor: isDistributing ? 'not-allowed' : 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            whiteSpace: 'nowrap',
          }}
        >
          {isDistributing ? (
            <>
              <div style={{ width: 14, height: 14, border: '2px solid currentColor', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 1s linear infinite' }} />
              Distributing...
            </>
          ) : (
            <>
              <FiSend size={14} />
              Distribute Summary
            </>
          )}
        </button>
      </div>
    </div>
  )
}

function HistoryScreen({
  history,
  sampleMode,
  onViewDigest,
}: {
  history: HistoryEntry[]
  sampleMode: boolean
  onViewDigest: (digest: DigestData) => void
}) {
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedDigest, setSelectedDigest] = useState<DigestData | null>(null)

  const items = sampleMode ? [{ ...SAMPLE_DIGEST, distributionStatus: 'distributed' } as HistoryEntry] : history
  const filtered = items.filter((d) => {
    if (!searchTerm) return true
    const s = searchTerm.toLowerCase()
    return (d.summary || '').toLowerCase().includes(s) || (d.digest_date || '').toLowerCase().includes(s)
  })

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <h2 style={{ fontSize: 20, fontWeight: 700, color: THEME.fg }}>Digest History</h2>
        <div style={{ flex: 1, minWidth: 200, maxWidth: 400, position: 'relative' }}>
          <FiSearch size={14} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: THEME.mutedFg }} />
          <input
            type="text"
            placeholder="Search digests..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{ width: '100%', padding: '8px 12px 8px 34px', background: THEME.input, color: THEME.fg, border: `1px solid ${THEME.border}`, borderRadius: 8, fontSize: 13, outline: 'none' }}
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon={FiArchive} title="No Digests Generated Yet" description="Generate your first digest from the Dashboard. All digests will appear here for reference." />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {filtered.map((d, i) => (
            <div
              key={i}
              onClick={() => setSelectedDigest(d)}
              style={{ background: THEME.card, borderRadius: 14, border: `1px solid ${THEME.border}`, padding: '16px 20px', cursor: 'pointer', transition: 'all 0.2s ease', boxShadow: '0 2px 12px rgba(0,0,0,0.3)' }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 14, fontWeight: 600, color: THEME.primary }}>{d.digest_date || 'Unknown date'}</span>
                <span style={{ fontSize: 12, color: THEME.mutedFg }}>{d.meetings_processed || 0} meetings</span>
                <div style={{ marginLeft: 'auto' }}>
                  <StatusBadge status={d.distributionStatus || 'pending'} />
                </div>
              </div>
              <p style={{ fontSize: 13, color: THEME.mutedFg, lineHeight: 1.5, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' as const }}>
                {d.summary || 'No summary available'}
              </p>
              <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                <span style={{ fontSize: 11, color: THEME.cyan, background: THEME.cyan + '15', padding: '2px 8px', borderRadius: 4 }}>
                  {(Array.isArray(d.action_items) ? d.action_items : []).length} actions
                </span>
                <span style={{ fontSize: 11, color: THEME.pink, background: THEME.pink + '15', padding: '2px 8px', borderRadius: 4 }}>
                  {(Array.isArray(d.technical_decisions) ? d.technical_decisions : []).length} decisions
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Detail Modal */}
      {selectedDigest && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }} onClick={() => setSelectedDigest(null)}>
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ background: THEME.card, borderRadius: 14, border: `1px solid ${THEME.border}`, maxWidth: 700, width: '100%', maxHeight: '80vh', overflow: 'auto', padding: 24, boxShadow: '0 8px 48px rgba(0,0,0,0.6)' }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
              <h3 style={{ fontSize: 18, fontWeight: 700, color: THEME.fg }}>Digest - {selectedDigest.digest_date}</h3>
              <button onClick={() => setSelectedDigest(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: THEME.mutedFg, padding: 4 }}>
                <FiX size={20} />
              </button>
            </div>
            <div style={{ color: THEME.fg, marginBottom: 16 }}>{renderMarkdown(selectedDigest.summary || '')}</div>

            <h4 style={{ fontSize: 14, fontWeight: 600, color: THEME.primary, marginTop: 16, marginBottom: 8 }}>Action Items</h4>
            {(Array.isArray(selectedDigest.action_items) ? selectedDigest.action_items : []).map((item, idx) => (
              <div key={idx} style={{ padding: 10, background: THEME.secondary, borderRadius: 8, marginBottom: 6, fontSize: 13 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 4 }}>
                  <span style={{ color: THEME.fg }}>{item.item || ''}</span>
                  <PriorityBadge priority={item.priority || ''} />
                </div>
                <div style={{ color: THEME.mutedFg, fontSize: 12, marginTop: 4 }}>{item.owner || ''} - Due: {item.deadline || ''}</div>
              </div>
            ))}

            <h4 style={{ fontSize: 14, fontWeight: 600, color: THEME.cyan, marginTop: 16, marginBottom: 8 }}>Technical Decisions</h4>
            {(Array.isArray(selectedDigest.technical_decisions) ? selectedDigest.technical_decisions : []).map((td, idx) => (
              <div key={idx} style={{ padding: 10, background: THEME.secondary, borderRadius: 8, marginBottom: 6, fontSize: 13 }}>
                <div style={{ color: THEME.fg, fontWeight: 500 }}>{td.decision || ''}</div>
                <div style={{ color: THEME.mutedFg, fontSize: 12, marginTop: 4 }}>{td.context || ''}</div>
              </div>
            ))}

            <button
              onClick={() => { onViewDigest(selectedDigest); setSelectedDigest(null) }}
              style={{ marginTop: 16, padding: '10px 20px', background: THEME.primary, color: '#fff', border: 'none', borderRadius: 8, fontSize: 14, fontWeight: 500, cursor: 'pointer' }}
            >
              Open in Review
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function SettingsScreen({
  settings,
  setSettings,
  scheduleData,
  isTogglingSchedule,
  onToggleSchedule,
  onSaveScheduleMessage,
}: {
  settings: SettingsState
  setSettings: React.Dispatch<React.SetStateAction<SettingsState>>
  scheduleData: Schedule | null
  isTogglingSchedule: boolean
  onToggleSchedule: () => void
  onSaveScheduleMessage: (msg: string) => void
}) {
  const [saved, setSaved] = useState(false)
  const [recipientEmail, setRecipientEmail] = useState('')
  const [isSavingEmail, setIsSavingEmail] = useState(false)

  const handleSave = () => {
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  const handleSaveRecipient = async () => {
    if (!recipientEmail.trim()) return
    setIsSavingEmail(true)
    const baseMsg = 'Generate the daily meeting digest. Fetch all Teams channel conversations and Google Calendar events for today, then create a structured developer digest.'
    onSaveScheduleMessage(`${baseMsg}\n\nRecipient email: ${recipientEmail}`)
    setIsSavingEmail(false)
  }

  const update = (key: keyof SettingsState, value: string | boolean) => {
    setSettings(prev => ({ ...prev, [key]: value }))
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <h2 style={{ fontSize: 20, fontWeight: 700, color: THEME.fg }}>Settings</h2>

      {/* Teams Config */}
      <div style={{ background: THEME.card, borderRadius: 14, border: `1px solid ${THEME.border}`, boxShadow: '0 4px 24px rgba(0,0,0,0.4)', padding: 24 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20 }}>
          <FiMessageSquare size={18} color={THEME.primary} />
          <h3 style={{ fontSize: 16, fontWeight: 600, color: THEME.fg }}>Teams Configuration</h3>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <label style={{ fontSize: 12, color: THEME.mutedFg, marginBottom: 4, display: 'block', textTransform: 'uppercase', letterSpacing: 0.8 }}>Team Name</label>
            <input
              type="text"
              value={settings.teamsName}
              onChange={(e) => update('teamsName', e.target.value)}
              placeholder="e.g. Engineering"
              style={{ width: '100%', padding: '10px 14px', background: THEME.input, color: THEME.fg, border: `1px solid ${THEME.border}`, borderRadius: 8, fontSize: 14, outline: 'none', boxSizing: 'border-box' }}
            />
          </div>
          <div>
            <label style={{ fontSize: 12, color: THEME.mutedFg, marginBottom: 4, display: 'block', textTransform: 'uppercase', letterSpacing: 0.8 }}>Channel Names (comma-separated)</label>
            <input
              type="text"
              value={settings.channelNames}
              onChange={(e) => update('channelNames', e.target.value)}
              placeholder="e.g. #engineering, #backend, #frontend"
              style={{ width: '100%', padding: '10px 14px', background: THEME.input, color: THEME.fg, border: `1px solid ${THEME.border}`, borderRadius: 8, fontSize: 14, outline: 'none', boxSizing: 'border-box' }}
            />
          </div>
        </div>
      </div>

      {/* Calendar Config */}
      <div style={{ background: THEME.card, borderRadius: 14, border: `1px solid ${THEME.border}`, boxShadow: '0 4px 24px rgba(0,0,0,0.4)', padding: 24 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20 }}>
          <FiCalendar size={18} color={THEME.cyan} />
          <h3 style={{ fontSize: 16, fontWeight: 600, color: THEME.fg }}>Calendar Configuration</h3>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <label style={{ fontSize: 12, color: THEME.mutedFg, marginBottom: 4, display: 'block', textTransform: 'uppercase', letterSpacing: 0.8 }}>Calendar Name</label>
            <input
              type="text"
              value={settings.calendarName}
              onChange={(e) => update('calendarName', e.target.value)}
              placeholder="e.g. Engineering Team"
              style={{ width: '100%', padding: '10px 14px', background: THEME.input, color: THEME.fg, border: `1px solid ${THEME.border}`, borderRadius: 8, fontSize: 14, outline: 'none', boxSizing: 'border-box' }}
            />
          </div>
          <div>
            <label style={{ fontSize: 12, color: THEME.mutedFg, marginBottom: 4, display: 'block', textTransform: 'uppercase', letterSpacing: 0.8 }}>Time Window</label>
            <select
              value={settings.timeWindow}
              onChange={(e) => update('timeWindow', e.target.value)}
              style={{ width: '100%', padding: '10px 14px', background: THEME.input, color: THEME.fg, border: `1px solid ${THEME.border}`, borderRadius: 8, fontSize: 14, outline: 'none', boxSizing: 'border-box' }}
            >
              <option value="today">Today</option>
              <option value="24h">Last 24 Hours</option>
              <option value="48h">Last 48 Hours</option>
            </select>
          </div>
        </div>
      </div>

      {/* Distribution Settings */}
      <div style={{ background: THEME.card, borderRadius: 14, border: `1px solid ${THEME.border}`, boxShadow: '0 4px 24px rgba(0,0,0,0.4)', padding: 24 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20 }}>
          <FiSend size={18} color={THEME.accent} />
          <h3 style={{ fontSize: 16, fontWeight: 600, color: THEME.fg }}>Distribution Settings</h3>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <label style={{ fontSize: 12, color: THEME.mutedFg, marginBottom: 4, display: 'block', textTransform: 'uppercase', letterSpacing: 0.8 }}>Default Recipient Emails</label>
            <input
              type="text"
              value={settings.defaultEmails}
              onChange={(e) => update('defaultEmails', e.target.value)}
              placeholder="e.g. team@company.com, lead@company.com"
              style={{ width: '100%', padding: '10px 14px', background: THEME.input, color: THEME.fg, border: `1px solid ${THEME.border}`, borderRadius: 8, fontSize: 14, outline: 'none', boxSizing: 'border-box' }}
            />
          </div>
          <div>
            <label style={{ fontSize: 12, color: THEME.mutedFg, marginBottom: 4, display: 'block', textTransform: 'uppercase', letterSpacing: 0.8 }}>Default Teams Channel</label>
            <input
              type="text"
              value={settings.defaultTeamsChannel}
              onChange={(e) => update('defaultTeamsChannel', e.target.value)}
              placeholder="e.g. #daily-digest"
              style={{ width: '100%', padding: '10px 14px', background: THEME.input, color: THEME.fg, border: `1px solid ${THEME.border}`, borderRadius: 8, fontSize: 14, outline: 'none', boxSizing: 'border-box' }}
            />
          </div>
          <div>
            <label style={{ fontSize: 12, color: THEME.mutedFg, marginBottom: 4, display: 'block', textTransform: 'uppercase', letterSpacing: 0.8 }}>Email Subject Template</label>
            <input
              type="text"
              value={settings.emailSubject}
              onChange={(e) => update('emailSubject', e.target.value)}
              placeholder="e.g. DevSync Daily Digest - {DATE}"
              style={{ width: '100%', padding: '10px 14px', background: THEME.input, color: THEME.fg, border: `1px solid ${THEME.border}`, borderRadius: 8, fontSize: 14, outline: 'none', boxSizing: 'border-box' }}
            />
          </div>
        </div>
      </div>

      {/* Schedule Settings */}
      <div style={{ background: THEME.card, borderRadius: 14, border: `1px solid ${THEME.border}`, boxShadow: '0 4px 24px rgba(0,0,0,0.4)', padding: 24 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20 }}>
          <FiClock size={18} color={THEME.orange} />
          <h3 style={{ fontSize: 16, fontWeight: 600, color: THEME.fg }}>Schedule Settings</h3>
        </div>
        <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginBottom: 16 }}>
          <div style={{ flex: 1, minWidth: 200, padding: 14, background: THEME.secondary, borderRadius: 10 }}>
            <span style={{ fontSize: 11, color: THEME.mutedFg, textTransform: 'uppercase', letterSpacing: 0.8 }}>Current Schedule</span>
            <div style={{ fontSize: 14, fontWeight: 600, color: THEME.fg, marginTop: 4 }}>
              {scheduleData?.cron_expression ? cronToHuman(scheduleData.cron_expression) : 'Daily at 17:00'}
            </div>
            <div style={{ fontSize: 12, color: THEME.mutedFg, marginTop: 2 }}>
              Cron: {scheduleData?.cron_expression || '0 17 * * *'}
            </div>
          </div>
          <div style={{ flex: 1, minWidth: 200, padding: 14, background: THEME.secondary, borderRadius: 10 }}>
            <span style={{ fontSize: 11, color: THEME.mutedFg, textTransform: 'uppercase', letterSpacing: 0.8 }}>Timezone</span>
            <div style={{ fontSize: 14, fontWeight: 600, color: THEME.fg, marginTop: 4 }}>{scheduleData?.timezone || 'America/New_York'}</div>
          </div>
          <div style={{ flex: 1, minWidth: 200, padding: 14, background: THEME.secondary, borderRadius: 10 }}>
            <span style={{ fontSize: 11, color: THEME.mutedFg, textTransform: 'uppercase', letterSpacing: 0.8 }}>Status</span>
            <div style={{ marginTop: 4 }}><StatusBadge status={scheduleData?.is_active ? 'active' : 'paused'} /></div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
          <button
            onClick={onToggleSchedule}
            disabled={isTogglingSchedule}
            style={{
              padding: '10px 20px',
              background: scheduleData?.is_active ? THEME.destructive + '20' : THEME.accent + '20',
              color: scheduleData?.is_active ? THEME.destructive : THEME.accent,
              border: `1px solid ${scheduleData?.is_active ? THEME.destructive + '40' : THEME.accent + '40'}`,
              borderRadius: 10,
              fontSize: 13,
              fontWeight: 600,
              cursor: isTogglingSchedule ? 'not-allowed' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            {scheduleData?.is_active ? <FiPause size={14} /> : <FiPlay size={14} />}
            {scheduleData?.is_active ? 'Pause Schedule' : 'Activate Schedule'}
          </button>
        </div>

        {/* Recipient Email for Schedule */}
        <div style={{ marginTop: 20, borderTop: `1px solid ${THEME.border}`, paddingTop: 16 }}>
          <label style={{ fontSize: 12, color: THEME.mutedFg, marginBottom: 4, display: 'block', textTransform: 'uppercase', letterSpacing: 0.8 }}>Schedule Recipient Email</label>
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              type="email"
              value={recipientEmail}
              onChange={(e) => setRecipientEmail(e.target.value)}
              placeholder="Recipient for scheduled digests"
              style={{ flex: 1, padding: '10px 14px', background: THEME.input, color: THEME.fg, border: `1px solid ${THEME.border}`, borderRadius: 8, fontSize: 14, outline: 'none' }}
            />
            <button
              onClick={handleSaveRecipient}
              disabled={!recipientEmail.trim() || isSavingEmail}
              style={{ padding: '10px 20px', background: THEME.primary, color: '#fff', border: 'none', borderRadius: 8, fontSize: 13, fontWeight: 600, cursor: !recipientEmail.trim() ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', gap: 6, opacity: !recipientEmail.trim() ? 0.5 : 1 }}
            >
              <FiSave size={14} />
              Save
            </button>
          </div>
          <p style={{ fontSize: 12, color: THEME.mutedFg, marginTop: 6 }}>This email will receive automated digests when the schedule runs.</p>
        </div>
      </div>

      {/* Summary Preferences */}
      <div style={{ background: THEME.card, borderRadius: 14, border: `1px solid ${THEME.border}`, boxShadow: '0 4px 24px rgba(0,0,0,0.4)', padding: 24 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20 }}>
          <FiSliders size={18} color={THEME.pink} />
          <h3 style={{ fontSize: 16, fontWeight: 600, color: THEME.fg }}>Summary Preferences</h3>
        </div>
        <p style={{ fontSize: 13, color: THEME.mutedFg, marginBottom: 16 }}>Toggle which sections are displayed in the digest review.</p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {([
            { key: 'showActionItems' as const, label: 'Action Items', icon: FiTarget, color: THEME.destructive },
            { key: 'showTechDecisions' as const, label: 'Technical Decisions', icon: FiCode, color: THEME.cyan },
            { key: 'showCodeReview' as const, label: 'Code Review Notes', icon: FiGitPullRequest, color: THEME.orange },
            { key: 'showResources' as const, label: 'Shared Resources', icon: FiLink, color: THEME.accent },
            { key: 'showSprintUpdates' as const, label: 'Sprint Updates', icon: FiTrendingUp, color: THEME.pink },
          ]).map(({ key, label, icon: Icon, color }) => (
            <div key={key} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px', background: THEME.secondary, borderRadius: 10, cursor: 'pointer', transition: 'all 0.2s ease' }} onClick={() => update(key, !settings[key])}>
              <Icon size={16} color={color} />
              <span style={{ flex: 1, fontSize: 14, color: THEME.fg }}>{label}</span>
              {settings[key] ? (
                <FiToggleRight size={24} color={THEME.accent} />
              ) : (
                <FiToggleLeft size={24} color={THEME.muted} />
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Save Button */}
      <button
        onClick={handleSave}
        style={{ padding: '12px 24px', background: THEME.primary, color: '#fff', border: 'none', borderRadius: 10, fontSize: 14, fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, alignSelf: 'flex-start', boxShadow: `0 4px 16px ${THEME.primary}40` }}
      >
        {saved ? <><FiCheck size={16} /> Saved</> : <><FiSave size={16} /> Save Settings</>}
      </button>
    </div>
  )
}

// ============================================================================
// MAIN PAGE COMPONENT
// ============================================================================

export default function Page() {
  // Navigation
  const [activeScreen, setActiveScreen] = useState<'dashboard' | 'review' | 'history' | 'settings'>('dashboard')
  const [sidebarOpen, setSidebarOpen] = useState(false)

  // Sample data toggle
  const [sampleMode, setSampleMode] = useState(false)

  // Digest data
  const [currentDigest, setCurrentDigest] = useState<DigestData | null>(null)
  const [digestHistory, setDigestHistory] = useState<HistoryEntry[]>([])
  const [isGenerating, setIsGenerating] = useState(false)
  const [isDistributing, setIsDistributing] = useState(false)
  const [generateError, setGenerateError] = useState<string | null>(null)

  // Distribution
  const [distributionResult, setDistributionResult] = useState<DistributionData | null>(null)
  const [teamsChannel, setTeamsChannel] = useState('')
  const [recipientEmails, setRecipientEmails] = useState('')

  // Settings
  const [settings, setSettings] = useState<SettingsState>({
    teamsName: '',
    channelNames: '',
    calendarName: '',
    timeWindow: 'today',
    defaultEmails: '',
    defaultTeamsChannel: '',
    emailSubject: 'DevSync Daily Digest - {DATE}',
    showActionItems: true,
    showTechDecisions: true,
    showCodeReview: true,
    showResources: true,
    showSprintUpdates: true,
  })

  // Schedule
  const [scheduleData, setScheduleData] = useState<Schedule | null>(null)
  const [scheduleLogs, setScheduleLogs] = useState<ExecutionLog[]>([])
  const [isTogglingSchedule, setIsTogglingSchedule] = useState(false)
  const [scheduleId, setScheduleId] = useState(SCHEDULE_ID)

  // Agent status
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)

  // Load schedule on mount
  const loadSchedules = useCallback(async () => {
    try {
      const result = await listSchedules({ agentId: MANAGER_AGENT_ID })
      if (result.success && Array.isArray(result.schedules) && result.schedules.length > 0) {
        setScheduleData(result.schedules[0])
        setScheduleId(result.schedules[0].id)
      }
    } catch (err) {
      console.error('Failed to load schedules:', err)
    }
  }, [])

  const loadScheduleLogs = useCallback(async () => {
    try {
      const result = await getScheduleLogs(scheduleId, { limit: 5 })
      if (result.success && Array.isArray(result.executions)) {
        setScheduleLogs(result.executions)
      }
    } catch (err) {
      console.error('Failed to load schedule logs:', err)
    }
  }, [scheduleId])

  useEffect(() => {
    loadSchedules()
    loadScheduleLogs()
  }, [loadSchedules, loadScheduleLogs])

  // Generate Digest Handler
  const handleGenerateDigest = useCallback(async () => {
    setIsGenerating(true)
    setGenerateError(null)
    setActiveAgentId(MANAGER_AGENT_ID)
    try {
      const result = await callAIAgent(
        'Generate the daily meeting digest. Fetch all Teams channel conversations and Google Calendar events for today, then create a structured developer digest with action items, technical decisions, code review notes, shared resources, and sprint updates.',
        MANAGER_AGENT_ID
      )

      if (result.success) {
        const data = result?.response?.result || {}

        const digest: DigestData = {
          digest_date: data.digest_date || new Date().toISOString().split('T')[0],
          summary: data.summary || data.text || result?.response?.message || 'Digest generated successfully',
          action_items: Array.isArray(data.action_items) ? data.action_items : [],
          technical_decisions: Array.isArray(data.technical_decisions) ? data.technical_decisions : [],
          code_review_notes: Array.isArray(data.code_review_notes) ? data.code_review_notes : [],
          shared_resources: Array.isArray(data.shared_resources) ? data.shared_resources : [],
          sprint_updates: Array.isArray(data.sprint_updates) ? data.sprint_updates : [],
          meetings_processed: typeof data.meetings_processed === 'number' ? data.meetings_processed : 0,
          data_sources_used: Array.isArray(data.data_sources_used) ? data.data_sources_used : [],
          generation_timestamp: data.generation_timestamp || new Date().toISOString(),
          status: data.status || 'completed',
        }

        setCurrentDigest(digest)
        setDistributionResult(null)
        setDigestHistory(prev => [{ ...digest, distributionStatus: 'pending' }, ...prev])
        setActiveScreen('review')
      } else {
        setGenerateError(result?.error || result?.response?.message || 'Failed to generate digest')
      }
    } catch (err) {
      setGenerateError(err instanceof Error ? err.message : 'An unexpected error occurred')
    } finally {
      setIsGenerating(false)
      setActiveAgentId(null)
    }
  }, [])

  // Distribute Handler
  const handleDistribute = useCallback(async () => {
    const digestData = sampleMode ? SAMPLE_DIGEST : currentDigest
    if (!digestData) return
    setIsDistributing(true)
    setActiveAgentId(DISTRIBUTION_AGENT_ID)
    try {
      const channel = teamsChannel || settings.defaultTeamsChannel || '#general'
      const emails = recipientEmails || settings.defaultEmails || ''
      const subject = (settings.emailSubject || 'DevSync Daily Digest - {DATE}').replace('{DATE}', digestData.digest_date)

      const message = `Distribute the following daily digest summary. Send to Teams channel: ${channel} and email recipients: ${emails}. The email subject should be: ${subject}. Here is the digest content: ${JSON.stringify(digestData)}`

      const result = await callAIAgent(message, DISTRIBUTION_AGENT_ID)

      if (result.success) {
        const distData = result?.response?.result || {}
        const distributionRes: DistributionData = {
          distribution_status: distData.distribution_status || 'completed',
          teams_delivery: distData.teams_delivery || { channel, status: 'sent', message_id: '' },
          email_delivery: Array.isArray(distData.email_delivery) ? distData.email_delivery : [],
          digest_date: distData.digest_date || digestData.digest_date,
          summary: distData.summary || 'Digest distributed successfully',
        }
        setDistributionResult(distributionRes)

        setDigestHistory(prev => prev.map((d, i) =>
          i === 0 ? { ...d, distributionStatus: 'distributed', distributionResult: distributionRes } : d
        ))
      }
    } catch (err) {
      console.error('Distribution failed:', err)
    } finally {
      setIsDistributing(false)
      setActiveAgentId(null)
    }
  }, [currentDigest, sampleMode, teamsChannel, recipientEmails, settings])

  // Schedule Toggle Handler
  const handleToggleSchedule = useCallback(async () => {
    if (!scheduleData) return
    setIsTogglingSchedule(true)
    try {
      if (scheduleData.is_active) {
        await pauseSchedule(scheduleData.id)
      } else {
        await resumeSchedule(scheduleData.id)
      }
      await loadSchedules()
    } catch (err) {
      console.error('Failed to toggle schedule:', err)
    } finally {
      setIsTogglingSchedule(false)
    }
  }, [scheduleData, loadSchedules])

  // Trigger Now Handler
  const handleTriggerNow = useCallback(async () => {
    if (!scheduleId) return
    try {
      await triggerScheduleNow(scheduleId)
      await loadScheduleLogs()
    } catch (err) {
      console.error('Failed to trigger schedule:', err)
    }
  }, [scheduleId, loadScheduleLogs])

  // Save Schedule Message Handler
  const handleSaveScheduleMessage = useCallback(async (newMessage: string) => {
    if (!scheduleId) return
    try {
      const result = await updateScheduleMessage(scheduleId, newMessage)
      if (result.success && result.newScheduleId) {
        setScheduleId(result.newScheduleId)
        await loadSchedules()
      }
    } catch (err) {
      console.error('Failed to update schedule message:', err)
    }
  }, [scheduleId, loadSchedules])

  // View digest from history
  const handleViewDigest = useCallback((digest: DigestData) => {
    setCurrentDigest(digest)
    setDistributionResult(null)
    setActiveScreen('review')
  }, [])

  const navItems = [
    { key: 'dashboard' as const, label: 'Dashboard', icon: FiHome },
    { key: 'review' as const, label: 'Review & Distribute', icon: FiEdit3 },
    { key: 'history' as const, label: 'Digest History', icon: FiArchive },
    { key: 'settings' as const, label: 'Settings', icon: FiSliders },
  ]

  return (
    <ErrorBoundary>
      <div style={{ minHeight: '100vh', background: THEME.bg, color: THEME.fg, fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif', display: 'flex', position: 'relative' }}>
        {/* CSS Animation Keyframes */}
        <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } } @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.4; } }`}</style>

        {/* Mobile overlay */}
        {sidebarOpen && (
          <div
            onClick={() => setSidebarOpen(false)}
            style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 40 }}
          />
        )}

        {/* Sidebar */}
        <aside style={{
          width: 260,
          background: THEME.sidebarBg,
          borderRight: `1px solid ${THEME.sidebarBorder}`,
          display: 'flex',
          flexDirection: 'column',
          flexShrink: 0,
          position: 'fixed',
          top: 0,
          bottom: 0,
          left: sidebarOpen ? 0 : -260,
          zIndex: 50,
          transition: 'left 0.3s ease',
        }}>
          {/* Logo */}
          <div style={{ padding: '24px 20px', borderBottom: `1px solid ${THEME.sidebarBorder}` }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{ width: 36, height: 36, borderRadius: 10, background: `linear-gradient(135deg, ${THEME.primary}, ${THEME.pink})`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <FiLayers size={18} color="#fff" />
              </div>
              <div>
                <h1 style={{ fontSize: 18, fontWeight: 700, color: THEME.fg, lineHeight: 1 }}>DevSync</h1>
                <span style={{ fontSize: 11, color: THEME.mutedFg }}>Meeting Intelligence</span>
              </div>
            </div>
          </div>

          {/* Nav */}
          <nav style={{ flex: 1, padding: '12px 10px' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              {navItems.map(({ key, label, icon: Icon }) => {
                const isActive = activeScreen === key
                return (
                  <button
                    key={key}
                    onClick={() => { setActiveScreen(key); setSidebarOpen(false) }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      padding: '10px 14px',
                      background: isActive ? THEME.primary + '18' : 'transparent',
                      color: isActive ? THEME.primary : THEME.mutedFg,
                      border: 'none',
                      borderRadius: 8,
                      cursor: 'pointer',
                      fontSize: 14,
                      fontWeight: isActive ? 600 : 400,
                      textAlign: 'left',
                      width: '100%',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    <Icon size={18} />
                    {label}
                  </button>
                )
              })}
            </div>
          </nav>

          {/* Schedule Quick Status */}
          <div style={{ padding: '16px 20px', borderTop: `1px solid ${THEME.sidebarBorder}` }}>
            <div style={{ fontSize: 11, color: THEME.mutedFg, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 6 }}>Auto-Schedule</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div style={{ width: 8, height: 8, borderRadius: '50%', background: scheduleData?.is_active ? THEME.accent : THEME.destructive, boxShadow: scheduleData?.is_active ? `0 0 8px ${THEME.accent}` : 'none' }} />
              <span style={{ fontSize: 13, color: THEME.fg }}>{scheduleData?.is_active ? 'Active' : 'Paused'}</span>
            </div>
            <div style={{ fontSize: 12, color: THEME.mutedFg, marginTop: 4 }}>
              {scheduleData?.cron_expression ? cronToHuman(scheduleData.cron_expression) : 'Daily at 17:00'}
            </div>
          </div>
        </aside>

        {/* Desktop sidebar spacer */}
        <div style={{ width: 260, flexShrink: 0 }} className="hidden md:block" />

        {/* Main Content */}
        <main style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
          {/* Top Bar */}
          <header style={{ padding: '14px 24px', borderBottom: `1px solid ${THEME.border}`, display: 'flex', alignItems: 'center', gap: 12, background: THEME.bg, position: 'sticky', top: 0, zIndex: 30 }}>
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              style={{ background: 'none', border: 'none', cursor: 'pointer', color: THEME.fg, padding: 4 }}
              className="md:hidden"
            >
              <FiMenu size={20} />
            </button>
            <h2 style={{ fontSize: 16, fontWeight: 600, color: THEME.fg, flex: 1 }}>
              {navItems.find(n => n.key === activeScreen)?.label || 'Dashboard'}
            </h2>

            {/* Sample Data Toggle */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 12, color: THEME.mutedFg }}>Sample Data</span>
              <button
                onClick={() => setSampleMode(!sampleMode)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: sampleMode ? THEME.accent : THEME.muted, transition: 'color 0.2s ease' }}
              >
                {sampleMode ? <FiToggleRight size={24} /> : <FiToggleLeft size={24} />}
              </button>
            </div>
          </header>

          {/* Content Area */}
          <div style={{ flex: 1, padding: 24, overflowY: 'auto' }}>
            {activeScreen === 'dashboard' && (
              <DashboardScreen
                currentDigest={currentDigest}
                isGenerating={isGenerating}
                onGenerate={handleGenerateDigest}
                onNavigate={setActiveScreen}
                scheduleData={scheduleData}
                scheduleLogs={scheduleLogs}
                isTogglingSchedule={isTogglingSchedule}
                onToggleSchedule={handleToggleSchedule}
                onTriggerNow={handleTriggerNow}
                onRefreshSchedule={() => { loadSchedules(); loadScheduleLogs() }}
                activeAgentId={activeAgentId}
                sampleMode={sampleMode}
                error={generateError}
              />
            )}

            {activeScreen === 'review' && (
              <ReviewScreen
                digest={currentDigest}
                isDistributing={isDistributing}
                distributionResult={distributionResult}
                teamsChannel={teamsChannel}
                setTeamsChannel={setTeamsChannel}
                recipientEmails={recipientEmails}
                setRecipientEmails={setRecipientEmails}
                onDistribute={handleDistribute}
                settings={settings}
                sampleMode={sampleMode}
              />
            )}

            {activeScreen === 'history' && (
              <HistoryScreen
                history={digestHistory}
                sampleMode={sampleMode}
                onViewDigest={handleViewDigest}
              />
            )}

            {activeScreen === 'settings' && (
              <SettingsScreen
                settings={settings}
                setSettings={setSettings}
                scheduleData={scheduleData}
                isTogglingSchedule={isTogglingSchedule}
                onToggleSchedule={handleToggleSchedule}
                onSaveScheduleMessage={handleSaveScheduleMessage}
              />
            )}
          </div>
        </main>

        {/* Responsive CSS */}
        <style>{`
          .hidden { display: none; }
          @media (min-width: 768px) {
            .md\\:block { display: block !important; }
            .md\\:hidden { display: none !important; }
          }
          @media (max-width: 767px) {
            .md\\:block { display: none !important; }
          }
          aside {
            transition: left 0.3s ease;
          }
          @media (min-width: 768px) {
            aside {
              left: 0 !important;
            }
          }
          input::placeholder, textarea::placeholder {
            color: ${THEME.mutedFg};
          }
          select option {
            background: ${THEME.input};
            color: ${THEME.fg};
          }
          ::-webkit-scrollbar {
            width: 6px;
          }
          ::-webkit-scrollbar-track {
            background: transparent;
          }
          ::-webkit-scrollbar-thumb {
            background: ${THEME.muted};
            border-radius: 3px;
          }
          ::-webkit-scrollbar-thumb:hover {
            background: ${THEME.mutedFg};
          }
        `}</style>
      </div>
    </ErrorBoundary>
  )
}
