# Backend Test & Verification Report

## Summary

- **Test Runner:** Jest + Supertest (`npx jest --runInBand --coverage --verbose`)
- **Database:** MongoDB (real persistent MongoDB instance via Mongoose, no in-memory database)
- **Test Suites:** 5 passed, 5 total
- **Tests:** 46 passed, 46 total
- **Execution Time:** 19.417 s

## Test Suite Breakdown

### 1. `tests/integration/events.test.js` (18 passed)
- `POST /api/events`
  - Returns `401` when unauthenticated
  - Returns `403` when authenticated user is not an `admin`
  - Creates an event as `admin` and returns `201`
  - Returns `409` when creating an event with a duplicate `eventCode`
  - Returns `400` for invalid fields (negative price, negative seats, invalid category, or past date)
- `GET /api/events`
  - Returns `401` when unauthenticated
  - Returns only upcoming events sorted by date ascending
- `GET /api/events/search`
  - Returns `401` when unauthenticated
  - Filters events by `name`, `venue`, `category`, date range (`startDate`/`endDate`), and price range (`minPrice`/`maxPrice`)
  - Returns `400` when `minPrice > maxPrice` or `startDate > endDate`
- `GET /api/events/:id`
  - Returns `401` when unauthenticated
  - Returns a single event with `200` when found
  - Returns `404` when event does not exist and `400` for invalid ObjectId
- `PUT /api/events/:id`
  - Returns `403` for non-admin and updates event for `admin`
  - Returns `409` when updating `eventCode` to an existing event's code
- `DELETE /api/events/:id`
  - Returns `401` when unauthenticated and `403` when non-admin
  - Deletes an event as `admin` and returns `200`
  - Returns `409` when deleting an event with confirmed bookings, and allows deletion when bookings are `cancelled`

### 2. `tests/integration/bookings.test.js` (13 passed)
- `POST /api/events/:id/book`
  - Returns `401` when unauthenticated
  - Books tickets, decreases `availableSeats` atomically, snapshots `totalPrice`, and returns `201`
  - Rejects invalid ticket counts (overbooking, `0`, decimal `1.5`, boolean) without modifying `availableSeats`
  - Rejects booking tickets for an event whose date and time have already passed (`400`)
  - Returns `404` when event does not exist
- `POST /api/events/:id/add-seats`
  - Returns `401` when unauthenticated and `403` for non-admin users
  - Adds seats as `admin` and returns `200` with updated `availableSeats`
  - Returns `400` when `seats` is not a positive integer
- `GET /api/bookings/me`
  - Returns only the logged-in user's bookings with populated event details
- `POST /api/bookings/:id/cancel`
  - Cancels a booking made by the logged-in user and restores `availableSeats`
  - Rejects cancelling a booking twice without adding seats twice (`400`)
  - Rejects cancelling a booking after the event has already started (`400`)
  - Returns `403` when another user tries to cancel the booking

### 3. `tests/integration/auth.register.test.js` (5 passed)
- Registers a new user with default role `user` and omits password (`201`)
- Registers an `admin` user when `role` is `admin` (`201`)
- Returns `400` when `role` is invalid
- Returns `400` when required fields are missing
- Returns `409` when registering a duplicate email (case-insensitive)

### 4. `tests/integration/auth.login.test.js` (4 passed)
- Authenticates valid credentials, returns `200` with a valid JWT token, and omits password
- Returns `401` when password is incorrect
- Returns `401` when email does not exist
- Returns `400` when email or password is missing

### 5. `tests/integration/auth.middleware.test.js` (6 passed)
- Returns `401` when `Authorization` header is missing
- Returns `401` when token format is not Bearer or token is invalid
- Returns `401` when token is expired
- Attaches decoded user payload and returns `200` for a valid Bearer token
- Returns `403` when authenticated user role is not allowed
- Allows access and returns `200` when user role matches authorized role

## Code Coverage

| File | % Stmts | % Branch | % Funcs | % Lines |
| --- | ---: | ---: | ---: | ---: |
| **All files** | **88.43** | **75.58** | **97.56** | **88.59** |
| `src/app.js` | 92.85 | 100 | 0 | 92.85 |
| `src/controllers/authController.js` | 93.75 | 50 | 100 | 93.75 |
| `src/controllers/bookingController.js` | 90.90 | 50 | 100 | 90.90 |
| `src/controllers/eventController.js` | 95.34 | 60 | 100 | 95.34 |
| `src/middleware/auth.js` | 100 | 90 | 100 | 100 |
| `src/models/Booking.js` | 100 | 100 | 100 | 100 |
| `src/models/Event.js` | 100 | 100 | 100 | 100 |
| `src/models/User.js` | 88.88 | 50 | 100 | 100 |
| `src/routes/authRoutes.js` | 100 | 100 | 100 | 100 |
| `src/routes/bookingRoutes.js` | 100 | 100 | 100 | 100 |
| `src/routes/eventRoutes.js` | 100 | 100 | 100 | 100 |
| `src/services/authService.js` | 100 | 95.65 | 100 | 100 |
| `src/services/bookingService.js` | 92.45 | 85.36 | 100 | 92.45 |
| `src/services/eventService.js` | 78.36 | 72.22 | 100 | 78.23 |

## Frontend Verification

- `npm run lint` (`eslint .`): **0 errors, 0 warnings**
- `npm run build` (`vite build`): **Succeeded** (`dist/assets/index-CCXVBHVr.css` 24.22 kB, `dist/assets/index-CQ06DL9Q.js` 358.63 kB)
- End-to-end browser verification performed against live Backend + Frontend at `http://localhost:5173`:
  - Admin registration, login, event creation, edit modal local datetime verification, add seats, and event deletion
  - Standard user registration, login, upcoming events display, category search & reset, ticket booking with live total calculation and seat decrement
  - My Bookings display, pre-event booking cancellation, and seat restoration verification
