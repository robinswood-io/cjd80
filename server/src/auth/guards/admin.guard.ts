import { Injectable, CanActivate, ExecutionContext, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { ADMIN_ROLES } from '../../../../shared/schema';
import { attachDemoUser, isDemoModeEnabled } from '../demo-user';

/**
 * Guard pour vérifier que l'utilisateur est un administrateur
 * Combine authentification + vérification du rôle admin
 */
@Injectable()
export class AdminGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<{
      user?: { role?: unknown };
      isAuthenticated?: () => boolean;
    }>();

    if (isDemoModeEnabled()) {
      attachDemoUser(request);
      return true;
    }

    const user = request.user;

    // Vérifier l'authentification
    const isAuthenticated = typeof request.isAuthenticated === 'function'
      ? request.isAuthenticated()
      : !!user;

    if (!isAuthenticated || !user) {
      throw new UnauthorizedException('Authentication required');
    }

    // Vérifier le rôle admin
    const validRoles: readonly string[] = Object.values(ADMIN_ROLES);
    const isAdmin = typeof user.role === 'string' && validRoles.includes(user.role);

    if (!isAdmin) {
      throw new ForbiddenException('Admin access required');
    }

    return true;
  }
}
