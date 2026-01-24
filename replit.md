# FloGaming Bot

## Overview

A Discord bot with YouTube subscription verification functionality. The bot verifies that Discord users are subscribed to a specific YouTube channel (@flogaminggg) and assigns them a "Verified" role. The project includes a React-based status dashboard for monitoring bot health and operational status.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: React with TypeScript, bundled via Vite
- **Routing**: Wouter for lightweight client-side routing
- **State Management**: TanStack Query (React Query) for server state and caching
- **UI Components**: shadcn/ui component library with Radix UI primitives
- **Styling**: Tailwind CSS with CSS variables for theming (light/dark mode support)
- **Animations**: Framer Motion for smooth UI transitions
- **Purpose**: Single-page status dashboard displaying bot health and connection status

### Backend Architecture
- **Runtime**: Node.js with Express.js
- **Language**: TypeScript (ESM modules)
- **Bot Framework**: discord.js for Discord API integration
- **Authentication**: Passport.js with Google OAuth 2.0 strategy for YouTube API access
- **Session Management**: express-session with MemoryStore
- **API Structure**: RESTful endpoints under `/api/` prefix
- **Build System**: esbuild for server bundling, Vite for client

### Data Storage
- **Database**: PostgreSQL with Drizzle ORM
- **Schema Location**: `shared/schema.ts`
- **Migrations**: Drizzle Kit (`drizzle-kit push` for schema sync)
- **Tables**: Users table tracking Discord ID, YouTube channel ID, subscription status, and verification timestamp

### Key Design Patterns
- **Shared Code**: Common schemas and route definitions in `shared/` directory, imported by both client and server
- **Path Aliases**: `@/` for client source, `@shared/` for shared code
- **Type Safety**: Zod schemas for API response validation, Drizzle-Zod for database schema types
- **Storage Abstraction**: `IStorage` interface in `server/storage.ts` for database operations

## External Dependencies

### Discord Integration
- **Library**: discord.js v14
- **Required**: `DISCORD_TOKEN` environment variable
- **Features**: Guild member management, button interactions, embed messages, role assignment

### YouTube/Google APIs
- **Library**: googleapis
- **Authentication**: OAuth 2.0 via Passport.js
- **Required Environment Variables**: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`
- **Scope**: `youtube.readonly` for subscription verification

### Database
- **Provider**: PostgreSQL
- **Required**: `DATABASE_URL` environment variable
- **ORM**: Drizzle with node-postgres driver

### Session Management
- **Required**: `SESSION_SECRET` environment variable (falls back to default if not set)