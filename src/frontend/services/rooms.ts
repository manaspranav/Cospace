import { apiRequest, jsonRequest } from "./http";

export function createRoom(roomName: string, visibility: "private" | "public") {
  return jsonRequest("/api/rooms", "POST", { roomName, visibility });
}

export function renameRoom(roomId: string, roomName: string) {
  return jsonRequest(`/api/rooms/${roomId}`, "PATCH", { roomName });
}

export function archiveRoom(roomId: string) {
  return apiRequest(`/api/rooms/${roomId}/archive`, { method: "POST" });
}

export function restoreRoom(roomId: string) {
  return apiRequest(`/api/rooms/${roomId}/archive`, { method: "DELETE" });
}

export function deleteRoom(roomId: string, confirmName: string) {
  return jsonRequest(`/api/rooms/${roomId}`, "DELETE", { confirmName });
}

export function leaveRoom(roomId: string) {
  return apiRequest(`/api/rooms/${roomId}/leave`, { method: "DELETE" });
}

export function fetchAccessSettings(roomId: string) {
  return apiRequest(`/api/rooms/${roomId}/access`);
}

export function updateAccessSettings(roomId: string, payload: Record<string, unknown>) {
  return jsonRequest(`/api/rooms/${roomId}/access`, "PATCH", payload);
}

export function callRoomSubpath(roomId: string, subpath: string, init: RequestInit) {
  return apiRequest(`/api/rooms/${roomId}/${subpath}`, init);
}

export function fetchJoinRequests(roomId: string) {
  return apiRequest(`/api/rooms/${roomId}/join-requests`);
}

export function respondToJoinRequest(
  roomId: string,
  userId: string,
  admit: boolean
) {
  return jsonRequest(`/api/rooms/${roomId}/join-requests`, "POST", {
    userId,
    admit,
  });
}

export function fetchMyJoinRequestStatus(roomId: string) {
  return apiRequest(`/api/rooms/${roomId}/join-requests/me`);
}
