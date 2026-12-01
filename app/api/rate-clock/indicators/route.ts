import { extraResponse } from "@/lib/http/extraResponse";

export async function GET(request: Request) {
  return extraResponse(request, "indicators");
}
