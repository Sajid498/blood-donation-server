# Lifeline — Blood Donation Application (Server)

Express 5 + TypeScript + MongoDB REST API for the Lifeline blood donation platform.

## Features

- Email/password registration and login with bcrypt password hashing.
- Signed JWT authentication using HTTP-only cookies.
- Role-based authorization for donors, volunteers, and administrators.
- Donor profile management and admin user management.
- Donation request creation, listing, claiming, status updates, and ownership enforcement.
- Public pending donation request feed and donor search.
- Admin and volunteer dashboard statistics.
- Stripe-hosted checkout with server-side payment validation and webhook handling.
- Blood donation chatbot powered by Google Gemini, with a curated local knowledge fallback.
- Contact message storage.
- Security features including Helmet, CORS, rate limiting, request validation, and centralized error handling.

## Setup

1. Copy `.env.example` to `.env`.
2. Configure your MongoDB Atlas connection.
3. Set a secure JWT secret of at least 32 characters.
4. Set `CLIENT_URL` to your frontend origin.
5. Configure the required environment variables.
6. Install dependencies:

   ```bash
   npm install
   ```

7. Start the development server:

   ```bash
   npm run dev
   ```

API default: `http://localhost:5000/api`

Health check: `http://localhost:5000/api/health`

## Admin Account

Configure the following environment variables:

- `ADMIN_EMAIL`
- `ADMIN_PASSWORD`
- `ADMIN_NAME`

Then run:

```bash
npm run seed:admin
```

The script creates an admin account or promotes an existing account.

Never commit `.env` or expose database credentials, passwords, or API keys.

## Stripe Payment Integration

Lifeline uses Stripe Checkout for payment processing.

Configure these environment variables:

- `STRIPE_SECRET_KEY`
- `STRIPE_WEBHOOK_SECRET`

Use Stripe Test Mode credentials during development and testing.

Configure the Stripe webhook endpoint:

```text
https://your-server-domain/api/funding/webhook
```

Subscribe to the following event:

```text
checkout.session.completed
```

The backend verifies webhook signatures and validates transaction information before marking a funding record as paid.

## Gemini Chatbot

The chatbot uses Google's Gemini API when configured.

Environment variables:

```env
GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=your_supported_gemini_model
```

If the Gemini API is unavailable or not configured, the chatbot can use its curated local knowledge base as a fallback.

The chatbot provides general blood donation information and includes a disclaimer encouraging users to consult healthcare professionals for personal medical advice.

## Deployment

The backend is deployed on Render.

- Build command:

  ```bash
  npm ci --include=dev && npm run build
  ```

- Start command:

  ```bash
  npm start
  ```

Configure all required environment variables through the Render dashboard.

Set `CLIENT_URL` to the deployed frontend origin.

For production:

- Use HTTPS.
- Set `NODE_ENV=production`.
- Set `COOKIE_SECURE=true`.
- When frontend and backend are on different registrable domains, use `COOKIE_SAME_SITE=none` and `COOKIE_SECURE=true`.
- Verify authentication cookies in the target browser.

## Authentication Note

The assignment's suggested technology stack mentions Better Auth. This implementation uses a custom Express JWT authentication flow with HTTP-only cookies and role-based authorization.

It should not be described as Better Auth. If Better Auth is strictly required by the evaluator, it would need separate integration and testing.

## Main npm Packages

**Runtime dependencies**

- `express`
- `mongoose`
- `bcryptjs`
- `jsonwebtoken`
- `cors`
- `helmet`
- `cookie-parser`
- `compression`
- `morgan`
- `express-rate-limit`
- `dotenv`
- `zod`
- `stripe`
- `@google/genai`

**Development dependencies**

- `typescript`
- `tsx`
- Express and Node.js TypeScript type packages

## Repository

GitHub: https://github.com/Sajid498/blood-donation-server

## Live API

- Backend: https://blood-donation-server-sa9f.onrender.com
- Health check: https://blood-donation-server-sa9f.onrender.com/api/health