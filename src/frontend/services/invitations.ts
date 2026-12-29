import { apiRequest, jsonRequest } from "./http";

export function listInvitationLinks(roomId: string) {
  return apiRequest(`/api/rooms/${roomId}/invitations`);
}

export function createInvitationLink(roomId: string) {
  return apiRequest(`/api/rooms/${roomId}/invitations`, { method: "POST" });
}

export function revokeInvitationLink(roomId: string, invitationId: string) {
  return apiRequest(`/api/rooms/${roomId}/invitations/${invitationId}`, {
    method: "DELETE",
  });
}

export function acceptInvitation(token: string) {
  return jsonRequest("/api/invitations/accept", "POST", { token });
}
