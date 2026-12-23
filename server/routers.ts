import { COOKIE_NAME } from "@shared/const";
import { z } from "zod";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, router } from "./_core/trpc";
import * as db from "./db";

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),
  hydro: router({
    saveRun: publicProcedure
      .input(z.object({
        reservoirId: z.string(), modelSpec: z.string(), horizon: z.number().int(),
        rmse: z.number().nullable(), mae: z.number().nullable(), mape: z.number().nullable(),
        droughtScore: z.number().nullable(), notes: z.string().nullable(),
      }))
      .mutation(async ({ input }) => {
        try { const id = await db.saveForecastRun(input); return { ok: true, id }; }
        catch (e) { return { ok: false, error: String(e) }; }
      }),
    listRuns: publicProcedure.query(async () => {
      try { return await db.listForecastRuns(); } catch { return []; }
    }),
    saveScenario: publicProcedure
      .input(z.object({
        name: z.string(), reservoirId: z.string(),
        rainfallShock: z.number(), snowpackShock: z.number(), soilShock: z.number(),
        resultInflowChange: z.number().nullable(), droughtScore: z.number().nullable(),
      }))
      .mutation(async ({ input }) => {
        try { const id = await db.saveScenario(input); return { ok: true, id }; }
        catch (e) { return { ok: false, error: String(e) }; }
      }),
    listScenarios: publicProcedure.query(async () => {
      try { return await db.listScenarios(); } catch { return []; }
    }),
    deleteScenario: publicProcedure
      .input(z.object({ id: z.number().int() }))
      .mutation(async ({ input }) => {
        try { await db.deleteScenario(input.id); return { ok: true }; }
        catch (e) { return { ok: false, error: String(e) }; }
      }),
    saveAlert: publicProcedure
      .input(z.object({ reservoirId: z.string(), metric: z.string(), threshold: z.number(), condition: z.string(), channel: z.string() }))
      .mutation(async ({ input }) => {
        try { const id = await db.saveAlert(input); return { ok: true, id }; }
        catch (e) { return { ok: false, error: String(e) }; }
      }),
    listAlerts: publicProcedure.query(async () => {
      try { return await db.listAlerts(); } catch { return []; }
    }),
    deleteAlert: publicProcedure
      .input(z.object({ id: z.number().int() }))
      .mutation(async ({ input }) => {
        try { await db.deleteAlert(input.id); return { ok: true }; }
        catch (e) { return { ok: false, error: String(e) }; }
      }),
    /** Scheduled-refresh hook: invoked by Manus schedules / cron to log a fresh run heartbeat. */
    scheduledRefresh: publicProcedure
      .input(z.object({ reservoirId: z.string().default("tehri") }))
      .mutation(async ({ input }) => {
        try {
          await db.saveForecastRun({
            reservoirId: input.reservoirId, modelSpec: "SARIMA(1,1,1)(1,1,1)₁₂ (scheduled)",
            horizon: 12, rmse: null, mae: null, mape: null, droughtScore: null,
            notes: "Auto-refresh heartbeat from scheduled job — connect IMD/CWC/Open-Meteo feed here.",
          });
          return { ok: true, at: new Date().toISOString() };
        } catch (e) { return { ok: false, error: String(e) }; }
      }),
  }),
});

export type AppRouter = typeof appRouter;
