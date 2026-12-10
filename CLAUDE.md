# AirCourier: notes for AI assistants

- Read README.md first. The product plan: https://claude.ai/artifact/9axerMYYvN1n99PYa2GYgW
- Money is integer cents everywhere.
- Business rules live in `packages/core`. Fee tiers and order transitions are mirrored in SQL in
  `supabase/migrations/*_baseline.sql`; change both and run `pnpm test`.
- Apps must never update `orders`, privileged `profiles` columns, reviews or verification directly.
  Add a SQL function (security definer, `set search_path = ''`) or an Edge Function instead.
- Never market or build features around avoiding customs duty. Carried items are declared as goods
  carried for others; the buyer pays any duty.
- Expo: `api.expo.dev` may be unreachable in sandboxes; pin native module versions from
  `node_modules/expo/bundledNativeModules.json` instead of `expo install`.
- Next.js 16 uses Cache Components: wrap request-time data (`params`, cookies) in `<Suspense>`.
