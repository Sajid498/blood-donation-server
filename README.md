# Lifeline — Blood Donation Application (Server)

Express 5 + TypeScript + MongoDB REST API.

## Features
- Email/password registration and login; bcrypt password hashing.
- Signed JWT stored in an HTTP-only cookie; private API middleware and role checks.
- Donor profile management and admin user management.
- Donation request creation, listing, claiming, status changes and ownership enforcement.
- Public pending request feed and donor search.
- Admin/volunteer dashboard statistics.
- SSLCommerz hosted checkout with server-side transaction validation and IPN.
- Blood donation chatbot with curated answers and optional OpenAI API enhancement.
- Contact message storage, rate limiting, Helmet, CORS and centralized errors.

## Setup
1. Copy `.env.example` to `.env` and configure MongoDB Atlas.
2. Set a random JWT secret of at least 32 characters.
3. Set `CLIENT_URL` to your frontend origin.
4. `npm install`
5. `npm run dev`

API default: http://localhost:5000/api
Health check: http://localhost:5000/api/health

## Admin account
Configure `ADMIN_EMAIL`, `ADMIN_PASSWORD` (12+ characters), and `ADMIN_NAME`, then run:
`npm run seed:admin`

The script creates an admin or promotes an existing account. Never commit `.env`.

## Stripe
Set `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, success and cancel URLs. Configure the Stripe webhook endpoint as `/api/webhooks/stripe` and subscribe to `checkout.session.completed`. Use test keys during development.

## Deployment
- Render: build `npm install && npm run build`; start `npm start`.
- Add all environment variables in the Render dashboard.
- Configure `CLIENT_URL` to the deployed frontend origin.
- Use HTTPS and set `COOKIE_SECURE=true`. If frontend/backend are on different registrable domains, use `COOKIE_SAME_SITE=none` and `COOKIE_SECURE=true`; verify third-party cookie restrictions in the target browser.

## Authentication note
The assignment's suggested stack names Better Auth. This code uses a custom Express JWT cookie flow to protect the required APIs. Do not describe it as Better Auth. If Better Auth is strictly required by the evaluator, integrate it and test session/JWT interoperability before submission.

## Main npm packages
- Runtime: `express`, `mongoose`, `bcryptjs`, `jsonwebtoken`, `cors`, `helmet`, `cookie-parser`, `compression`, `morgan`, `express-rate-limit`, `dotenv`, `zod`.
- Development: `typescript`, `tsx`, and the corresponding Express/Node type packages.

