# Notate

## Overview

Notate is a real-time collaborative whiteboard and meeting room application designed for fast, reliable, and intuitive teamwork. It allows multiple users to join a shared room and interact on the same canvas simultaneously, with instant synchronization and a strong emphasis on correctness, low latency, and usability.

The project intentionally focuses on core collaboration features without unnecessary complexity.

---

## Real-Time Collaborative Whiteboard & Meeting Rooms

Notate satisfies the following requirements for a modern collaborative whiteboard system.

### Room-Based Collaboration

- Users can create or join a shared whiteboard room (In the app, i have called it as an Organisation) using a unique invite link sent to them by their organisation admin.
- Each Organisation maintains an isolated environment with any number of whiteboards they want to work on in groups.
- New users joining a room instantly receive the current canvas state.

### Real-Time Synchronization

- All interactions are synchronized in real time across connected clients.
- Changes made by one user are reflected instantly for all other users in the same room.
- WebSockets are used to ensure persistent connections and low-latency updates.

### Whiteboard Interactions

The whiteboard supports essential collaboration tools:

- Freehand drawing
- Erasing (by using the delete option which comes just by clicking on the object you want to remove)
- Adding simple text
- Adding simple shapes of rectangle and ellipse

### Single Consistent State

- Each room maintains multiple authoritative whiteboards with consistent state across each whiteboard.
- All connected clients remain synchronized to the state.
- State updates are applied deterministically to avoid conflicts or inconsistencies.

### User Roles

Basic roles are supported to keep collaboration simple:

- Host
- Participants

No advanced permission systems are implemented by design.

### Performance & User Experience

- Optimized for smooth performance during concurrent interactions.
- Designed to handle multiple users drawing or editing simultaneously.
- Clean, intuitive, and responsive user interface focused on usability.

---
## Tech Stack

- **Framework:** Next.js
- **Database:** Convex
- **Authentication:** Clerk
- **Real-time Collaboration:** Liveblocks
- **Styling:** Tailwind CSS
- **UI Components:** Shadcn UI (Radix UI)

## Getting Started

### Prerequisites

Ensure you have Node.js installed on your machine.

### Installation

1. Clone the repository:
   ```bash
   git clone <repository-url>
   cd notate
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

### Environment Setup

1. Create a `.env.local` file by copying the example:
   ```bash
   cp .env.example .env.local
   ```

2. Fill in the required environment variables in `.env.local`:
   - **Convex:** Run `npx convex dev` to set up Convex and get the deployment URL.
   - **Clerk:** Create a Clerk application and get the Publishable Key and Secret Key.
   - **Liveblocks:** Create a Liveblocks project and get the Public and Secret Keys.

### Running the App

Run the development server:

```bash
npm run dev
```

Run convex in separate terminal.

```bash
npx convex dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

## Project Structure

- `/app`: Next.js app router pages and API routes.
- `/convex`: Convex backend functions and schema.
- `/components`: React components.
- `/liveblocks.config.ts`: Liveblocks configuration.

### Images of UI

![alt text](<Screenshot (147).png>) ![alt text](<Screenshot (146).png>) ![alt text](<Screenshot (145).png>) ![alt text](<Screenshot (144).png>)![alt text](<Screenshot (149).png>)