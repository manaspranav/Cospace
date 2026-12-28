import { apiRequest, jsonRequest } from "./http";

export function chatThreadUrl(roomId: string, peerId?: string | null) {
  return peerId
    ? `/api/rooms/${roomId}/chat?with=${encodeURIComponent(peerId)}`
    : `/api/rooms/${roomId}/chat`;
}

export function fetchChatThread(
  roomId: string,
  peerId?: string | null,
  init?: RequestInit
) {
  return apiRequest(chatThreadUrl(roomId, peerId), init);
}

export function markChatThreadRead(
  roomId: string,
  lastId: number,
  peerId?: string | null
) {
  return jsonRequest(chatThreadUrl(roomId, peerId), "PATCH", { lastId });
}

export function sendChatMessage(
  roomId: string,
  payload: Record<string, unknown>,
  peerId?: string | null
) {
  return jsonRequest(chatThreadUrl(roomId, peerId), "POST", payload);
}

export function chatAttachmentUrl(
  roomId: string,
  messageId: number,
  peerId?: string | null
) {
  const qs = peerId ? `&with=${encodeURIComponent(peerId)}` : "";
  return `/api/rooms/${roomId}/chat/file?id=${messageId}${qs}`;
}

export function uploadChatAttachment(
  roomId: string,
  file: File,
  peerId?: string | null
) {
  const qs = peerId ? `&with=${encodeURIComponent(peerId)}` : "";
  return apiRequest(
    `/api/rooms/${roomId}/chat/file?name=${encodeURIComponent(file.name)}${qs}`,
    {
      method: "POST",
      body: file,
    }
  );
}
