import type { AuthUser } from '../users/user.types.js';

// Tells @nestjs/authentication which user type @CurrentUser() and the providers return.
declare module '@nestjs/authentication' {
  interface AuthenticationTypes {
    user: AuthUser;
  }
}
