'use client';

import { Activity, ChevronRight, Code2, RefreshCw } from 'lucide-react';
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import type { IAboutCopy, IAboutTeamPayload } from '@/lib/about/team-data';
import { getRuntimeApiUrl, getRuntimeAppUrl } from '@/lib/runtime-config';
import { cn } from '@/lib/utils';

/* ============================================================================
 * Lab 3 Component: Hieu Code & Cafe Live Stack Inspector & Health Probe
 * ========================================================================== */

type ProbeStatus = 'idle' | 'checking' | 'healthy' | 'degraded' | 'offline';
type FlowKey = keyof IAboutCopy['labs']['hieu']['flows'];

interface EndpointProbeState {
  status: ProbeStatus;
  httpStatus: number | null;
  rttMs: number | null;
  historyMs: number[];
  uptimeSec: number | null;
  body: Record<string, unknown> | null;
  errorNote: string | null;
}

const INITIAL_PROBE: EndpointProbeState = {
  status: 'idle',
  httpStatus: null,
  rttMs: null,
  historyMs: [],
  uptimeSec: null,
  body: null,
  errorNote: null,
};

function sanitizePublicPayload(raw: unknown): Record<string, unknown> | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const allowedKeys = ['status', 'uptime', 'name', 'timestamp', 'error'];
  const clean: Record<string, unknown> = {};
  for (const key of allowedKeys) {
    const val = (raw as Record<string, unknown>)[key];
    if (
      typeof val === 'string' ||
      typeof val === 'number' ||
      typeof val === 'boolean'
    ) {
      clean[key] = val;
    }
  }
  return clean;
}

function formatDurationSec(secs: number | null): string {
  if (secs === null || !Number.isFinite(secs)) return '-';
  const whole = Math.max(0, Math.floor(secs));
  const days = Math.floor(whole / 86400);
  const hours = Math.floor((whole % 86400) / 3600);
  const mins = Math.floor((whole % 3600) / 60);
  const rem = whole % 60;
  if (days > 0) return `${days}d ${hours}h ${mins}m`;
  if (hours > 0) return `${hours}h ${mins}m ${rem}s`;
  return `${mins}m ${rem}s`;
}

function summarizeRtt(list: number[]): string {
  if (list.length === 0) return '-';
  const sorted = [...list].sort((a, b) => a - b);
  const min = sorted[0];
  const p50 = sorted[Math.floor((sorted.length - 1) * 0.5)];
  const max = sorted[sorted.length - 1];
  return `${Math.round(min)} / ${Math.round(p50)} / ${Math.round(max)} ms`;
}

function renderSparklinePath(list: number[]): string {
  if (list.length === 0) return '';
  const maxVal = Math.max(20, ...list);
  const w = 136;
  const h = 30;
  return list
    .map((val, idx) => {
      const x = list.length === 1 ? w : (idx / (list.length - 1)) * (w - 6) + 3;
      const y = h - 4 - (Math.min(val, maxVal) / maxVal) * (h - 8);
      return `${idx === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}

export const HieuLiveStackProbeLab = React.memo(function HieuLiveStackProbeLab({
  copy,
  teamCv,
}: {
  copy: IAboutCopy['labs']['hieu'];
  teamCv: IAboutTeamPayload;
}) {
  const probeRootRef = useRef<HTMLDivElement | null>(null);
  const isVisibleRef = useRef<boolean>(true);
  const [webProbe, setWebProbe] = useState<EndpointProbeState>(INITIAL_PROBE);
  const [apiProbe, setApiProbe] = useState<EndpointProbeState>(INITIAL_PROBE);
  const [isProbing, setIsProbing] = useState(false);
  const [autoPoll, setAutoPoll] = useState(false);
  const [activeFlow, setActiveFlow] = useState<FlowKey>('ssrBlog');
  const [activeHop, setActiveHop] = useState<number>(0);
  const [showPayload, setShowPayload] = useState(false);
  const [lastProbeTime, setLastProbeTime] = useState<string | null>(null);

  const probeEndpoint = useCallback(
    async (
      url: string | null,
      prevHistory: number[],
    ): Promise<EndpointProbeState> => {
      if (!url) {
        return {
          status: 'offline',
          httpStatus: null,
          rttMs: null,
          historyMs: prevHistory,
          uptimeSec: null,
          body: null,
          errorNote: 'API URL not configured',
        };
      }

      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 5500);
      const t0 = performance.now();

      try {
        const res = await fetch(url, {
          method: 'GET',
          cache: 'no-store',
          signal: controller.signal,
        });
        const rttMs = Math.max(1, Math.round(performance.now() - t0));
        let parsed: Record<string, unknown> | null = null;
        try {
          parsed = sanitizePublicPayload(await res.json());
        } catch {
          parsed = null;
        }

        const nextHist = [...prevHistory.slice(-15), rttMs];
        const uptimeSec =
          parsed && typeof parsed.uptime === 'number' ? parsed.uptime : null;
        const ok = res.ok && parsed?.status !== 'unhealthy';

        return {
          status: ok ? 'healthy' : 'degraded',
          httpStatus: res.status,
          rttMs,
          historyMs: nextHist,
          uptimeSec,
          body: parsed,
          errorNote: ok ? null : `HTTP ${res.status}`,
        };
      } catch {
        return {
          status: 'offline',
          httpStatus: null,
          rttMs: null,
          historyMs: prevHistory,
          uptimeSec: null,
          body: null,
          errorNote: 'Network unreachable or CORS blocked',
        };
      } finally {
        window.clearTimeout(timeoutId);
      }
    },
    [],
  );

  const webHistRef = useRef<number[]>([]);
  const apiHistRef = useRef<number[]>([]);
  webHistRef.current = webProbe.historyMs;
  apiHistRef.current = apiProbe.historyMs;

  const runLivePing = useCallback(async () => {
    setIsProbing(true);
    setWebProbe((prev) => ({ ...prev, status: 'checking' }));
    setApiProbe((prev) => ({ ...prev, status: 'checking' }));

    const apiBase = getRuntimeApiUrl();
    const apiHealthUrl = apiBase ? `${apiBase}/health` : null;

    const [nextWeb, nextApi] = await Promise.all([
      probeEndpoint('/api/health', webHistRef.current),
      probeEndpoint(apiHealthUrl, apiHistRef.current),
    ]);

    setWebProbe(nextWeb);
    setApiProbe(nextApi);
    setLastProbeTime(new Date().toLocaleTimeString());
    setIsProbing(false);
  }, [probeEndpoint]);

  useEffect(() => {
    const root = probeRootRef.current;
    if (!root || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        isVisibleRef.current = Boolean(entries[0]?.isIntersecting);
      },
      { threshold: 0.02 },
    );
    observer.observe(root);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!autoPoll) return;
    if (!document.hidden && isVisibleRef.current) {
      void runLivePing();
    }
    const timer = window.setInterval(() => {
      if (!document.hidden && isVisibleRef.current) {
        void runLivePing();
      }
    }, 5000);
    return () => window.clearInterval(timer);
  }, [autoPoll, runLivePing]);

  const flowDef = copy.flows[activeFlow];
  const apiOriginDisplay = useMemo(() => {
    const raw = getRuntimeApiUrl();
    if (!raw) return 'Unconfigured';
    try {
      const u = new URL(raw);
      return `${u.origin}/health`;
    } catch {
      return '/health';
    }
  }, []);

  const sanitizedSnapshot = useMemo(() => {
    const appUrl = getRuntimeAppUrl();
    let appHost = 'window.location.origin';
    if (appUrl) {
      try {
        appHost = new URL(appUrl).host;
      } catch {
        appHost = 'configured';
      }
    }
    return JSON.stringify(
      {
        checkedAt: lastProbeTime,
        runtime: {
          appHost,
          apiEndpoint: apiOriginDisplay,
          hydratedPublicCvs: [
            teamCv.phuoc.hasPublicCv ? teamCv.phuoc.username : null,
            teamCv.nguyen.hasPublicCv ? teamCv.nguyen.username : null,
            teamCv.hieu.hasPublicCv ? teamCv.hieu.username : null,
          ].filter(Boolean),
        },
        webHealth: {
          status: webProbe.status,
          httpStatus: webProbe.httpStatus,
          rttMs: webProbe.rttMs,
          payload: webProbe.body,
        },
        goApiHealth: {
          status: apiProbe.status,
          httpStatus: apiProbe.httpStatus,
          rttMs: apiProbe.rttMs,
          uptimeSec: apiProbe.uptimeSec,
          payload: apiProbe.body,
        },
      },
      null,
      2,
    );
  }, [apiOriginDisplay, apiProbe, lastProbeTime, teamCv, webProbe]);

  const statusClass = (st: ProbeStatus) =>
    st === 'healthy'
      ? 'is-ok'
      : st === 'degraded'
        ? 'is-degraded'
        : st === 'offline'
          ? 'is-offline'
          : 'is-idle';

  return (
    <div ref={probeRootRef} className="about-lab-probe">
      {/* Live Probe Toolbar */}
      <div className="about-lab-probe__toolbar">
        <button
          type="button"
          className="about-lab__action-btn is-primary"
          disabled={isProbing}
          onClick={() => void runLivePing()}
        >
          <RefreshCw
            size={14}
            className={isProbing ? 'animate-spin' : undefined}
            aria-hidden="true"
          />
          <span>{isProbing ? copy.pingingLabel : copy.pingButtonLabel}</span>
        </button>

        <button
          type="button"
          role="switch"
          aria-checked={autoPoll}
          className={cn('about-lab__action-btn', autoPoll && 'is-active')}
          onClick={() => setAutoPoll((v) => !v)}
        >
          <Activity size={14} aria-hidden="true" />
          <span>{copy.autoPollLabel}</span>
        </button>

        <button
          type="button"
          className={cn('about-lab__action-btn', showPayload && 'is-active')}
          onClick={() => setShowPayload((v) => !v)}
        >
          <Code2 size={14} aria-hidden="true" />
          <span>{copy.metrics.payloadToggle}</span>
        </button>

        {lastProbeTime && (
          <span className="about-lab-probe__timestamp about-tabular">
            {lastProbeTime}
          </span>
        )}
      </div>

      {/* Real Health Probe Cards */}
      <div className="about-lab-probe__endpoints">
        {/* Card 1: TanStack Start Web Health */}
        <div
          className={cn('about-lab-probe__card', statusClass(webProbe.status))}
        >
          <div className="about-lab-probe__card-head">
            <div>
              <span
                className="about-lab-probe__status-dot"
                aria-hidden="true"
              />
              <strong>{copy.endpoints.webHealthLabel}</strong>
            </div>
            <span className="about-lab-probe__status-label">
              {copy.statusLabels[webProbe.status]}
            </span>
          </div>
          <code className="about-lab-probe__url">GET /api/health</code>

          <div className="about-lab-probe__stats">
            <div>
              <span>{copy.metrics.rtt}</span>
              <strong className="about-tabular">
                {webProbe.rttMs !== null ? `${webProbe.rttMs} ms` : '-'}
              </strong>
            </div>
            <div>
              <span>{copy.metrics.httpStatus}</span>
              <strong className="about-tabular">
                {webProbe.httpStatus ?? '-'}
              </strong>
            </div>
            <div>
              <span>{copy.metrics.minP50Max}</span>
              <strong className="about-tabular">
                {summarizeRtt(webProbe.historyMs)}
              </strong>
            </div>
          </div>

          {webProbe.historyMs.length > 0 ? (
            <svg
              viewBox="0 0 136 30"
              className="about-lab-probe__sparkline"
              aria-hidden="true"
            >
              <path
                d={renderSparklinePath(webProbe.historyMs)}
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </svg>
          ) : (
            <p className="about-lab-probe__empty">
              {copy.metrics.emptyProbeHint}
            </p>
          )}
        </div>

        {/* Card 2: Go 1.26 Backend Health */}
        <div
          className={cn('about-lab-probe__card', statusClass(apiProbe.status))}
        >
          <div className="about-lab-probe__card-head">
            <div>
              <span
                className="about-lab-probe__status-dot"
                aria-hidden="true"
              />
              <strong>{copy.endpoints.apiHealthLabel}</strong>
            </div>
            <span className="about-lab-probe__status-label">
              {copy.statusLabels[apiProbe.status]}
            </span>
          </div>
          <code className="about-lab-probe__url">GET {apiOriginDisplay}</code>

          <div className="about-lab-probe__stats">
            <div>
              <span>{copy.metrics.rtt}</span>
              <strong className="about-tabular">
                {apiProbe.rttMs !== null ? `${apiProbe.rttMs} ms` : '-'}
              </strong>
            </div>
            <div>
              <span>{copy.metrics.httpStatus}</span>
              <strong className="about-tabular">
                {apiProbe.httpStatus ?? (apiProbe.errorNote ? 'ERR' : '-')}
              </strong>
            </div>
            <div>
              <span>{copy.metrics.uptime}</span>
              <strong className="about-tabular">
                {formatDurationSec(apiProbe.uptimeSec)}
              </strong>
            </div>
          </div>

          {apiProbe.historyMs.length > 0 ? (
            <svg
              viewBox="0 0 136 30"
              className="about-lab-probe__sparkline"
              aria-hidden="true"
            >
              <path
                d={renderSparklinePath(apiProbe.historyMs)}
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </svg>
          ) : (
            <p className="about-lab-probe__empty">
              {apiProbe.errorNote || copy.metrics.emptyProbeHint}
            </p>
          )}
        </div>
      </div>

      {/* Interactive Request Flow Tracer */}
      <div className="about-lab-probe__tracer">
        <span className="about-arch3d__block-label">{copy.flowsLabel}</span>
        <div className="about-lab-probe__flow-tabs" role="tablist">
          {(
            ['ssrBlog', 'sseMessenger', 'oidcPkce', 'lynxAndroid'] as FlowKey[]
          ).map((key) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={activeFlow === key}
              className={cn(
                'about-lab-probe__flow-btn',
                activeFlow === key && 'is-active',
              )}
              onClick={() => {
                setActiveFlow(key);
                setActiveHop(0);
              }}
            >
              {copy.flows[key].label}
            </button>
          ))}
        </div>

        <p className="about-lab-probe__flow-summary">{flowDef.summary}</p>

        <div className="about-lab-probe__hops">
          {flowDef.hops.map((hop, idx) => (
            <React.Fragment key={hop}>
              <button
                type="button"
                className={cn(
                  'about-lab-probe__hop',
                  activeHop === idx && 'is-active',
                )}
                onClick={() => setActiveHop(idx)}
              >
                <span className="about-tabular">0{idx + 1}</span>
                <span>{hop}</span>
              </button>
              {idx < flowDef.hops.length - 1 && (
                <ChevronRight
                  size={15}
                  className="about-lab-probe__hop-arrow"
                  aria-hidden="true"
                />
              )}
            </React.Fragment>
          ))}
        </div>
      </div>

      {/* Sanitized Runtime & Health JSON Inspector */}
      {showPayload && (
        <pre className="about-lab-probe__json">{sanitizedSnapshot}</pre>
      )}
    </div>
  );
});
