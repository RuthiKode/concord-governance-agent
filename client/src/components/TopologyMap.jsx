import { useMemo } from 'react';
import ReactFlow, { Background, Handle, Position } from 'reactflow';
import 'reactflow/dist/style.css';
import { useGovernanceStore } from '../store/governanceStore.js';
import socket from '../socket.js';

const CLUSTER_W = 150, CLUSTER_H = 90;
const THREAT_W  = 150, THREAT_H  = 60;
const WEATHER_W = 150, WEATHER_H = 55;
const REGION_LABEL_W = 150, REGION_LABEL_H = 20;

function ClusterNode({ data }) {
  const { id, status, services } = data;
  const isHalted   = status === 'halted';
  const isIsolated = status === 'isolated';
  const borderClr  = isHalted ? '#dc2626' : isIsolated ? '#d97706' : '#16a34a';
  const textClr    = isHalted ? '#f87171' : isIsolated ? '#fbbf24' : '#4ade80';
  const glow       = isHalted || isIsolated ? `0 0 10px ${borderClr}50` : undefined;

  return (
    <div
      style={{ border: `2px solid ${borderClr}`, boxShadow: glow, width: CLUSTER_W, height: CLUSTER_H }}
      className="bg-gray-900 rounded-lg p-2.5 cursor-pointer text-xs overflow-hidden"
      onClick={() => socket.emit('user_command', { text: `Status check for cluster ${id}` })}
    >
      <Handle type="target" position={Position.Top}   style={{ opacity: 0 }} />
      <Handle type="source" position={Position.Right} style={{ opacity: 0 }} />
      <div className="font-mono font-bold" style={{ color: textClr }}>{id}</div>
      <div className="text-[10px] mt-0.5" style={{ color: textClr }}>● {status}</div>
      {services?.map(s => (
        <div key={s} className="text-[10px] text-indigo-400 bg-indigo-950/70 rounded px-1 mt-1 truncate">{s}</div>
      ))}
    </div>
  );
}

function ThreatNode({ data }) {
  const { id, severity, description } = data;
  const clr = severity === 'critical' ? '#ef4444' : severity === 'high' ? '#f97316' : '#eab308';
  return (
    <div
      style={{ border: `1.5px solid ${clr}50`, boxShadow: `0 0 8px ${clr}25`, width: THREAT_W, height: THREAT_H }}
      className="bg-gray-900 rounded-lg p-2 text-[11px] overflow-hidden"
    >
      <Handle type="target" position={Position.Left} style={{ opacity: 0 }} />
      <div className="font-mono font-semibold" style={{ color: clr }}>⚠ {id}</div>
      <div className="text-gray-500 mt-0.5 leading-tight">{description?.slice(0, 40)}{description?.length > 40 ? '…' : ''}</div>
    </div>
  );
}

function WeatherNode({ data }) {
  const elevated = data.risk_signal === 'elevated';
  return (
    <div
      className={`bg-gray-900 rounded-lg p-2 border text-[11px] overflow-hidden ${elevated ? 'border-amber-700/60' : 'border-gray-700'}`}
      style={{ width: WEATHER_W, height: WEATHER_H }}
    >
      <Handle type="source" position={Position.Bottom} style={{ opacity: 0 }} />
      <div className="text-sky-400 font-semibold">Chennai DC Weather</div>
      <div className={`mt-0.5 ${elevated ? 'text-amber-400' : 'text-green-400'}`}>
        ● {elevated ? 'ELEVATED' : 'NORMAL'}{data.condition ? ` — ${data.condition}` : ''}
      </div>
    </div>
  );
}

function RegionLabelNode({ data }) {
  return (
    <div
      className="text-[10px] text-gray-600 uppercase tracking-widest font-semibold"
      style={{ width: REGION_LABEL_W, height: REGION_LABEL_H }}
    >
      {data.label}
    </div>
  );
}

const NODE_TYPES = { cluster: ClusterNode, threat: ThreatNode, weather: WeatherNode, regionLabel: RegionLabelNode };

const REGION_X = { 'Chennai DC': 0, 'Mumbai DC': 320, 'Frankfurt DC': 640 };
const REGION_LABEL_Y = 70;
const CLUSTER_Y_START = 130;
const CLUSTER_Y_STEP  = 110;
const THREAT_X_OFFSET = 170;
const THREAT_Y_STEP   = 55;

function buildGraph(serverState) {
  if (!serverState) return { nodes: [], edges: [] };
  const { devops, secops, weather } = serverState;
  const nodes = [], edges = [];
  const weatherElevated = weather?.risk_signal === 'elevated';

  // Weather node — only affects Chennai DC, sits above that column
  nodes.push({
    id: 'weather', type: 'weather',
    position: { x: REGION_X['Chennai DC'], y: 10 },
    width: WEATHER_W, height: WEATHER_H,
    style: { width: WEATHER_W, height: WEATHER_H },
    data: { condition: weather?.condition, risk_signal: weather?.risk_signal },
    draggable: false
  });

  // Group clusters by region, preserving declaration order within each region
  const byRegion = {};
  devops.clusters.forEach(c => {
    const region = c.region || 'Chennai DC';
    if (!byRegion[region]) byRegion[region] = [];
    byRegion[region].push(c);
  });

  const threatCountByCluster = {};

  Object.entries(byRegion).forEach(([region, clusters]) => {
    const colX = REGION_X[region] ?? 0;

    nodes.push({
      id: `region-${region.replace(/\s+/g, '-').toLowerCase()}`, type: 'regionLabel',
      position: { x: colX, y: REGION_LABEL_Y },
      width: REGION_LABEL_W, height: REGION_LABEL_H,
      style: { width: REGION_LABEL_W, height: REGION_LABEL_H },
      data: { label: region },
      draggable: false, selectable: false
    });

    clusters.forEach((c, i) => {
      const clusterY = CLUSTER_Y_START + i * CLUSTER_Y_STEP;
      nodes.push({
        id: c.id, type: 'cluster',
        position: { x: colX, y: clusterY },
        width: CLUSTER_W, height: CLUSTER_H,
        style: { width: CLUSTER_W, height: CLUSTER_H },
        data: { id: c.id, status: c.status, services: c.active_deployments },
        draggable: false
      });

      // Weather edge only for Chennai DC clusters
      if (region === 'Chennai DC') {
        edges.push({
          id: `w-${c.id}`, source: 'weather', target: c.id, type: 'straight',
          style: { stroke: weatherElevated ? '#d97706' : '#374151', strokeWidth: 1 },
          animated: weatherElevated
        });
      }

      // Threats affecting this cluster, stacked to its right
      const clusterThreats = secops.threats.filter(t => t.affected_node === c.id);
      clusterThreats.forEach((t) => {
        const idx = threatCountByCluster[c.id] || 0;
        threatCountByCluster[c.id] = idx + 1;
        const isCritical = t.severity === 'critical';
        nodes.push({
          id: t.id, type: 'threat',
          position: { x: colX + THREAT_X_OFFSET, y: clusterY + idx * THREAT_Y_STEP - (idx > 0 ? 10 : 0) },
          width: THREAT_W, height: THREAT_H,
          style: { width: THREAT_W, height: THREAT_H },
          data: t,
          draggable: false
        });
        edges.push({
          id: `${t.id}-${c.id}`, source: c.id, target: t.id, type: 'straight',
          style: { stroke: isCritical ? '#ef4444' : '#f59e0b', strokeWidth: isCritical ? 2 : 1 },
          animated: isCritical
        });
      });
    });
  });

  return { nodes, edges };
}

export default function TopologyMap() {
  const serverState = useGovernanceStore(s => s.serverState);
  const { nodes, edges } = useMemo(() => buildGraph(serverState), [serverState]);

  return (
    <div style={{ height: 420 }} className="w-full rounded-lg overflow-hidden border border-gray-800 bg-gray-950 relative">
      <ReactFlow
        nodes={nodes} edges={edges}
        nodeTypes={NODE_TYPES}
        fitView fitViewOptions={{ padding: 0.2 }}
        nodesDraggable={false} nodesConnectable={false} elementsSelectable={false}
        panOnDrag zoomOnScroll={false} preventScrolling={false}
      >
        <Background color="#1f2937" gap={20} size={1} />
      </ReactFlow>
      <div className="absolute bottom-1.5 left-2 text-[9px] text-gray-700 leading-tight pointer-events-none select-none">
        <span className="text-green-500">● healthy</span>{'  '}
        <span className="text-red-500">● halted</span>{'  '}
        <span className="text-amber-500">● isolated</span>{'  '}
        <span className="text-gray-600">— weather (Chennai only)</span>{'  '}
        <span className="text-red-500">— threat</span>
      </div>
    </div>
  );
}
