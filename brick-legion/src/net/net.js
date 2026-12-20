// Online play stub. Local split-screen is the shipped multiplayer; this module defines the seam
// a future WebRTC/WebSocket transport would plug into (input frames in, snapshots out).
export const net = {
  online: false,
  connect(/* url */) { return Promise.reject(new Error('Online play is not available yet')); },
  sendInput(/* frame */) {},
  onSnapshot(/* cb */) {},
};
