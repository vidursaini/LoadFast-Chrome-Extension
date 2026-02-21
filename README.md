# LoadFast Chrome Extension + Desktop Notes

## Subscription Enforcement Matrix

- `GET` snippets/categories: allowed for authenticated users (including expired).
- `POST/PUT/DELETE/PATCH` snippets/categories: blocked when entitlement is inactive.
- Blocked writes redirect users to `https://loadfast.store/dashboard` so they can pick a plan.

## Entitlement Contract

`/api/token` is treated as the source of truth and now includes:

- `userId`
- `email`
- `hasAccess`
- `planType`
- `isSubscribed`
- `subscriptionStatus`
- `subscriptionPeriodEnd`
- `isTrialing`
- `trialEndsAt`
- `billingStartsAt`
- `entitlementReason`

## Local Verification Checklist

1. Sign in with active subscription:
   - Add/edit/delete/favorite/category write should succeed.
2. Expire a user in DB (`isSubscribed=false`, `subscriptionStatus=expired`, past `subscriptionPeriodEnd`):
   - Snippets still load.
   - Any write action should show subscription message and open dashboard plan picker.
3. Lifetime user:
   - Writes should remain enabled.
