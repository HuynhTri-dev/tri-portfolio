/**
 * @name wall.ts (/api/graduation/wall)
 * @description Public read-only endpoint returning confirmed 'go' passengers and their wishes
 *              for the Airport Departure Board (Passenger Wall).
 */

import type { APIRoute } from "astro";
import { GraduationService } from "../../../lib/services/graduation.service";

export const prerender = false;

export const GET: APIRoute = async () => {
  try {
    const service = new GraduationService();
    const data = await service.listPublicWall(36);
    return new Response(JSON.stringify({ success: true, ...data }), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "public, max-age=15, s-maxage=30, stale-while-revalidate=60",
      },
    });
  } catch (error) {
    console.error("[API /api/graduation/wall] Error:", error);
    return new Response(
      JSON.stringify({ success: false, error: "Không thể tải bảng chuyến bay." }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
};
