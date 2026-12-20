# TrustLayer frontend

Premium dark-metallic React + Vite frontend prototype.

## Run locally
1. Install Node.js 18+
2. Open this folder in a terminal
3. Run `npm install`
4. Run `npm run dev`
5. Open the local URL printed by Vite

## Included
- Signup, password-only demo login, role selection
- Separate client and freelancer dashboards
- Search users by six-digit ID and send/receive connection requests
- Client projects, freelancer project views and activity updates
- Profile card with copyable user ID
- Browser-local persistence using localStorage
- Responsive black, silver and gold interface

## Important prototype limitations
This is a frontend-only demo. Data is stored in the current browser's localStorage, so different devices/users do not share data. Password-only login is a deliberately simplified demo flow and is not secure: passwords are hashed in the browser, but a production system needs server-side authentication, unique account identifiers, rate limiting, recovery and secure sessions. The downloaded credential note is optional and should never contain a plaintext password in a real product. No AI, escrow, real notifications, backend or payment processing is connected.
