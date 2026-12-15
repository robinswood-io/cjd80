import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { hasPermission } from '../../../../shared/schema';
import { PERMISSION_KEY } from '../decorators/permissions.decorator';

/**
 * Guard pour vérifier les permissions de l'utilisateur
 * Remplace requirePermission de Express
 */
@Injectable()
export class PermissionGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredPermission = this.reflector.get<string>(PERMISSION_KEY, context.getHandler());
    
    if (!requiredPermission) {
      return true; // Pas de permission requise
    }

    const request = context.switchToHttp().getRequest<{ user?: { role?: unknown } }>();
    const user = request.user;

    if (!user || typeof user.role !== 'string') {
      throw new ForbiddenException('Authentication required');
    }

    // Vérifier la permission
    const hasAccess = hasPermission(user.role, requiredPermission);
    
    if (!hasAccess) {
      throw new ForbiddenException(`Permission '${requiredPermission}' required`);
    }

    return true;
  }
}

