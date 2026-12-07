# Prept – AI-Powered Interview Preparation Platform

Prept is a full-stack interview preparation platform designed to connect interviewers and candidates. Users can explore interviewers, book interview sessions, and conduct mock interviews through video calls.

## Features

- User authentication and account management
- Separate Interviewer and Interviewee roles
- Explore and discover interviewers
- Interviewer profiles and availability
- Book interview sessions using credits
- Video interviews with Stream
- Appointment and dashboard management
- Credit balance and earnings tracking
- Payout management

## Tech Stack

- **Frontend:** Next.js, React.js, Tailwind CSS
- **Authentication:** Clerk
- **Database:** PostgreSQL
- **ORM:** Prisma
- **Video Calls:** Stream
- **Security:** Arcjet
- **UI Components:** shadcn/ui

## Getting Started

### 1. Clone the repository

```bash
git clone https://github.com/Naveen2326/prept-interview-platform.git
cd prept-interview-platform
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Create a `.env` file in the project root and add the required environment variables:

```env
DATABASE_URL=
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=
CLERK_SECRET_KEY=
NEXT_PUBLIC_STREAM_API_KEY=
STREAM_SECRET_KEY=
ARCJET_KEY=
```

Add your own credentials. Never commit secret keys or environment files to GitHub.

### 4. Generate Prisma Client

```bash
npx prisma generate
```

### 5. Start the development server

```bash
npm run dev
```

Open http://localhost:3000 in your browser.

## Author

**Naveen Kumar**

GitHub: https://github.com/Naveen2326

---

*Built to make interview preparation and mock interviews easier.*

Made with ❤️ by Naveen Kumar