import { io } from 'socket.io-client';

// Dynamic auth: reads token at connection time so login works correctly
const socket = io(window.location.origin, {
  autoConnect: false,
  auth: (cb) => cb({ token: localStorage.getItem('concord_token') || '' })
});

export default socket;
