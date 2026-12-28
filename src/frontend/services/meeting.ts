import { apiRequest, jsonRequest } from "./http";

export function pingPresence(roomId: string) {
  return apiRequest(`/api/rooms/${roomId}/presence`, { method: "POST" });
}

export function sendReaction(roomId: string, reaction: string) {
  return jsonRequest(`/api/rooms/${roomId}/presence`, "PUT", { reaction });
}

export function pingMeeting(roomId: string) {
  return apiRequest(`/api/rooms/${roomId}/meeting`, { method: "POST" });
}

export function fetchMeetingState(roomId: string) {
  return apiRequest(`/api/rooms/${roomId}/meeting`);
}

export function declineMeeting(roomId: string) {
  return apiRequest(`/api/rooms/${roomId}/meeting`, { method: "PUT" });
}

export function leaveMeeting(roomId: string) {
  return apiRequest(`/api/rooms/${roomId}/meeting`, { method: "DELETE" });
}

export function updateMeetingRules(roomId: string, rule: object) {
  return jsonRequest(`/api/rooms/${roomId}/meeting`, "PATCH", rule);
}

export function requestMeetingToken(roomId: string) {
  return apiRequest(`/api/rooms/${roomId}/meeting-token`, { method: "POST" });
}
