import { create } from 'zustand';
import socket from '../socket.js';

function decodeJwt(token) {
  try {
    return JSON.parse(atob(token.split('.')[1]));
  } catch {
    return null;
  }
}

export const useGovernanceStore = create((set, get) => ({
  connected:     false,
  serverState:   null,
  activityLog:   [],
  actionHistory: [],
  pendingQueue:  [],
  currentUser:   null,
  pipelineStage: null,
  pipelineDetail: '',

  // Called on App mount — restores session from localStorage token if still valid
  checkAuth: () => {
    const token = localStorage.getItem('concord_token');
    if (!token) return;
    const payload = decodeJwt(token);
    if (!payload || payload.exp * 1000 < Date.now()) {
      localStorage.removeItem('concord_token');
      return;
    }
    set({ currentUser: { role: payload.role, name: payload.name } });
    socket.connect();
  },

  login: async (username, password) => {
    const res = await fetch('/api/auth/login', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ username, password })
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: 'Login failed' }));
      throw new Error(err.error || 'Invalid credentials');
    }
    const data = await res.json();
    localStorage.setItem('concord_token', data.token);
    set({ currentUser: { role: data.role, name: data.name } });
    socket.connect();
  },

  logout: () => {
    localStorage.removeItem('concord_token');
    socket.disconnect();
    set({
      currentUser:   null,
      connected:     false,
      serverState:   null,
      activityLog:   [],
      actionHistory: [],
      pendingQueue:  []
    });
  },

  // Registers all socket event listeners — returns cleanup function
  initSocketListeners: () => {
    const onConnect    = () => set({ connected: true });
    const onDisconnect = () => set({ connected: false });
    const onStateUpdated = (s) => set({ serverState: s });
    const onAgentMessage = (entry) =>
      set((state) => ({ activityLog: [...state.activityLog, entry] }));
    const onPendingAction = (action) =>
      set((state) => ({
        activityLog: [
          ...state.activityLog,
          { type: 'agent', text: `Approval required for: ${action.tool_name}`, ts: new Date().toISOString() }
        ],
        pendingQueue: [...state.pendingQueue, action]
      }));
    const onActionLogged = (entry) =>
      set((state) => ({ actionHistory: [...state.actionHistory, entry] }));
    const onPipelineStage = ({ stage, detail }) =>
      set({ pipelineStage: stage, pipelineDetail: detail || '' });
    const onConnectError = (err) => {
      if (err.message === 'AUTH_REQUIRED' || err.message === 'AUTH_INVALID') {
        get().logout();
      }
    };

    socket.on('connect',       onConnect);
    socket.on('disconnect',    onDisconnect);
    socket.on('state_updated', onStateUpdated);
    socket.on('agent_message', onAgentMessage);
    socket.on('pending_action', onPendingAction);
    socket.on('action_logged', onActionLogged);
    socket.on('pipeline_stage', onPipelineStage);
    socket.on('connect_error', onConnectError);

    return () => {
      socket.off('connect',       onConnect);
      socket.off('disconnect',    onDisconnect);
      socket.off('state_updated', onStateUpdated);
      socket.off('agent_message', onAgentMessage);
      socket.off('pending_action', onPendingAction);
      socket.off('action_logged', onActionLogged);
      socket.off('pipeline_stage', onPipelineStage);
      socket.off('connect_error', onConnectError);
    };
  },

  handleDecision: (id, decision) => {
    socket.emit('action_decision', { id, decision });
    set((state) => ({ pendingQueue: state.pendingQueue.slice(1) }));
  }
}));
