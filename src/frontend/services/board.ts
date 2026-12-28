import type { BoardElement } from "@/shared/validation/board";
import { apiRequest, jsonRequest } from "./http";

export function fetchBoardSince(roomId: string, since: number) {
  return apiRequest(`/api/rooms/${roomId}/board?since=${since}`, {
    cache: "no-store",
  });
}

export function saveBoardElements(
  roomId: string,
  elements: BoardElement[],
  version: number
) {
  return jsonRequest(`/api/rooms/${roomId}/board`, "PUT", { elements, version });
}

export function saveBoardBackground(roomId: string, background: string) {
  return jsonRequest(`/api/rooms/${roomId}/board`, "PATCH", { background });
}

export function uploadBoardImage(roomId: string, file: File) {
  return apiRequest(`/api/rooms/${roomId}/images`, {
    method: "POST",
    body: file,
  });
}

export function fetchBoardDeletions(roomId: string) {
  return apiRequest(`/api/rooms/${roomId}/deleted`);
}
