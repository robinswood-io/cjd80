import {
  Controller,
  Get,
  Post,
  Body,
  Query,
  Req,
  Res,
  HttpCode,
  HttpStatus,
  Inject,
  BadRequestException
} from '@nestjs/common';
import { SkipThrottle, Throttle } from '@nestjs/throttler';
import { ApiTags, ApiOperation, ApiResponse, ApiBody, ApiQuery } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { AuthService } from './auth.service';
import { PasswordResetService } from './password-reset.service';
import { logger } from '../../lib/logger';
import { z } from 'zod';
import passport from 'passport';
import type { Admin } from '@shared/schema';
import { getDemoAdminUser, isDemoModeEnabled } from './demo-user';

type PassportInfo = { message?: string } | undefined;
type PassportError = { status?: number; name?: string; response?: { statusCode?: number }; message?: string };
type PassportRequest = Request & {
  user?: Admin;
  sessionID?: string;
  logIn: (user: Admin, callback: (error?: unknown) => void) => void;
  logout: (callback: (error?: unknown) => void) => void;
  isAuthenticated?: () => boolean;
};

type PassportMiddleware = (req: Request, res: Response) => void;

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object';
}

function isPassportMiddleware(value: unknown): value is PassportMiddleware {
  return typeof value === 'function';
}

function isPassportRequest(req: Request): req is PassportRequest {
  return 'logIn' in req && typeof req.logIn === 'function' && 'logout' in req && typeof req.logout === 'function';
}

function isAdminUser(value: unknown): value is Admin {
  return isRecord(value) && typeof value['email'] === 'string' && typeof value['role'] === 'string';
}

function toPassportError(error: unknown): PassportError {
  if (!isRecord(error)) return {};
  const response = isRecord(error['response']) && typeof error['response']['statusCode'] === 'number'
    ? { statusCode: error['response']['statusCode'] }
    : undefined;
  return {
    ...(typeof error['status'] === 'number' ? { status: error['status'] } : {}),
    ...(typeof error['name'] === 'string' ? { name: error['name'] } : {}),
    ...(response ? { response } : {}),
    ...(typeof error['message'] === 'string' ? { message: error['message'] } : {}),
  };
}

function isUnauthorizedPassportError(error: PassportError): boolean {
  return error.status === 401 || error.name === 'UnauthorizedException' || error.response?.statusCode === 401;
}

// Schémas de validation
const loginSchema = z.object({
  email: z.string().email('Email invalide'),
  password: z.string().min(1, 'Mot de passe requis'),
});

const forgotPasswordSchema = z.object({
  email: z.string().email('Email invalide'),
});

const resetPasswordSchema = z.object({
  token: z.string().min(1, 'Token requis'),
  password: z.string().min(8, 'Le mot de passe doit contenir au moins 8 caractères'),
});

@ApiTags('auth')
@Controller('api/auth')
export class AuthController {
  private readonly devLoginEnabled: boolean;

  constructor(
    private authService: AuthService,
    private passwordResetService: PasswordResetService,
    @Inject('AUTH_MODE') private authMode: string,
  ) {
    // Dev login enabled only in non-production with explicit flag
    this.devLoginEnabled = process.env['ENABLE_DEV_LOGIN'] === 'true' && process.env.NODE_ENV !== 'production';
    if (this.devLoginEnabled) {
      logger.warn('[AuthController] ⚠️  Dev login enabled - password checks bypassed');
    }
  }

  // ================================
  // ROUTES LOGIN LOCAL
  // ================================

  /**
   * Route login - authentification locale
   * POST /api/auth/login
   */
  @Post('login')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Connexion utilisateur (local)' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        email: { type: 'string', format: 'email', example: 'admin@komuno.org' },
        password: { type: 'string', format: 'password', example: 'SecurePassword123' },
        returnTo: { type: 'string', example: '/admin' }
      },
      required: ['email', 'password']
    }
  })
  @ApiResponse({ status: 200, description: 'Connexion réussie', schema: { type: 'object', properties: { email: { type: 'string' }, role: { type: 'string' } } } })
  @ApiResponse({ status: 401, description: 'Identifiants invalides' })
  @ApiResponse({ status: 400, description: 'Données invalides' })
  async login(@Req() req: Request, @Res() res: Response, @Body() body: unknown) {
    try {
      const validatedData = loginSchema.parse(body);

      // Choisir la stratégie : dev-login en priorité si activé, sinon local
      const strategy = this.devLoginEnabled ? 'dev-login' : 'local';

      // Utiliser la stratégie via Passport
      return new Promise<void>((resolve) => {
        if (!isPassportRequest(req)) {
          res.status(500).json({ message: 'Erreur lors de la connexion' });
          resolve();
          return;
        }
        const passportRequest = req;
        const authenticateMiddleware: unknown = passport.authenticate(
          strategy,
          (err: unknown, user: Admin | false, info: PassportInfo) => {
            if (err) {
              const authError = toPassportError(err);
              // Gérer les UnauthorizedException de la stratégie Passport
              if (isUnauthorizedPassportError(authError)) {
                logger.warn('[Auth] Authentification échouée', { email: validatedData.email, message: authError.message });
                res.status(401).json({ message: authError.message || 'Identifiants invalides' });
                resolve();
                return;
              }
              logger.error('[Auth] Erreur authentification locale', { error: err });
              res.status(500).json({ message: 'Erreur serveur' });
              resolve();
              return;
            }

            if (!user) {
              logger.warn('[Auth] Authentification échouée', { email: validatedData.email });
              res.status(401).json({ message: info?.message || 'Identifiants invalides' });
              resolve();
              return;
            }

            passportRequest.logIn(user, (loginErr?: unknown) => {
              if (loginErr) {
                logger.error('[Auth] Erreur établissement session', { error: loginErr });
                res.status(500).json({ message: 'Erreur lors de la connexion' });
                resolve();
                return;
              }

              logger.info('[Auth] Connexion locale réussie', {
                email: user.email,
                hasSession: Boolean(passportRequest.sessionID),
              });

              res.json(this.authService.getUserWithoutPassword(user));
              resolve();
            });
          },
        );
        if (!isPassportMiddleware(authenticateMiddleware)) {
          res.status(500).json({ message: 'Erreur lors de la connexion' });
          resolve();
          return;
        }
        authenticateMiddleware(req, res);
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: error.issues[0]?.message ?? 'Données invalides' });
      }
      throw error;
    }
  }

  // ================================
  // ROUTES RESET MOT DE PASSE
  // ================================

  /**
   * Demande de réinitialisation de mot de passe
   * POST /api/auth/forgot-password
   */
  @Post('forgot-password')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Demander un lien de réinitialisation de mot de passe' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        email: { type: 'string', format: 'email', example: 'user@example.com' }
      },
      required: ['email']
    }
  })
  @ApiResponse({ status: 200, description: 'Email envoyé (si le compte existe)' })
  @ApiResponse({ status: 400, description: 'Email invalide' })
  async forgotPassword(@Body() body: unknown) {
    try {
      const validatedData = forgotPasswordSchema.parse(body);
      
      await this.passwordResetService.requestPasswordReset(validatedData.email);
      
      // Toujours retourner un succès pour ne pas révéler si l'email existe
      return { 
        message: 'Si cette adresse email est associée à un compte, vous recevrez un email de réinitialisation.' 
      };
    } catch (error) {
      if (error instanceof z.ZodError) {
        throw new BadRequestException(error.issues[0]?.message ?? 'Email invalide');
      }
      throw error;
    }
  }

  /**
   * Vérification de validité d'un token
   * GET /api/auth/reset-password/validate?token=xxx
   */
  @Get('reset-password/validate')
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @ApiOperation({ summary: 'Valider un token de réinitialisation de mot de passe' })
  @ApiQuery({ name: 'token', required: true, description: 'Token de réinitialisation', example: 'abcd1234efgh5678' })
  @ApiResponse({ status: 200, description: 'Token valide', schema: { type: 'object', properties: { valid: { type: 'boolean', example: true } } } })
  @ApiResponse({ status: 400, description: 'Token manquant ou invalide' })
  async validateResetToken(@Query('token') token: string) {
    if (!token) {
      throw new BadRequestException('Token requis');
    }

    const result = await this.passwordResetService.validateToken(token);
    return result;
  }

  /**
   * Réinitialisation du mot de passe
   * POST /api/auth/reset-password
   */
  @Post('reset-password')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Réinitialiser le mot de passe avec un token' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        token: { type: 'string', example: 'abcd1234efgh5678' },
        password: { type: 'string', format: 'password', minLength: 8, example: 'NewSecurePass123' }
      },
      required: ['token', 'password']
    }
  })
  @ApiResponse({ status: 200, description: 'Mot de passe réinitialisé avec succès' })
  @ApiResponse({ status: 400, description: 'Données invalides ou token expiré' })
  async resetPassword(@Body() body: unknown) {
    try {
      const validatedData = resetPasswordSchema.parse(body);
      
      await this.passwordResetService.resetPassword(
        validatedData.token,
        validatedData.password
      );
      
      return { message: 'Mot de passe réinitialisé avec succès' };
    } catch (error) {
      if (error instanceof z.ZodError) {
        throw new BadRequestException(error.issues[0]?.message ?? 'Données invalides');
      }
      throw error;
    }
  }

  // ================================
  // ROUTES COMMUNES
  // ================================

  /**
   * Route logout - détruit la session
   * POST /api/logout
   */
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Déconnexion utilisateur' })
  @ApiResponse({ status: 200, description: 'Déconnexion réussie' })
  @ApiResponse({ status: 500, description: 'Erreur lors de la déconnexion' })
  async logout(@Req() req: Request, @Res() res: Response) {
    return new Promise<void>((resolve) => {
      if (!isPassportRequest(req)) {
        res.status(500).json({ message: 'Erreur lors de la déconnexion' });
        resolve();
        return;
      }
      const passportRequest = req;
      passportRequest.logout((err?: unknown) => {
        if (err) {
          logger.error('[Auth] Erreur lors de la déconnexion', { error: err });
          res.status(500).json({ message: 'Erreur lors de la déconnexion' });
          resolve();
          return;
        }
        if (!req.session) {
          res.clearCookie('connect.sid');
          res.sendStatus(200);
          resolve();
          return;
        }
        req.session.destroy((destroyErr: unknown) => {
          if (destroyErr) {
            logger.error('[Auth] Erreur destruction session', { error: destroyErr });
            res.status(500).json({ message: 'Erreur lors de la destruction de session' });
            resolve();
            return;
          }
          res.clearCookie('connect.sid');
          res.sendStatus(200);
          resolve();
        });
      });
    });
  }

  /**
   * Route pour obtenir l'utilisateur actuel
   * GET /api/auth/user
   * Retourne null (200) si non authentifié (évite les 401 console sur pages publiques)
   */
  @Get('user')
  @SkipThrottle()
  @ApiOperation({ summary: 'Obtenir les informations de l\'utilisateur connecté' })
  @ApiResponse({ status: 200, description: 'Utilisateur connecté ou null si non authentifié' })
  getCurrentUser(@Req() req: Request) {
    if (isDemoModeEnabled()) {
      return this.authService.getUserWithoutPassword(getDemoAdminUser());
    }

    const rawUser: unknown = 'user' in req ? req.user : undefined;
    const user = isAdminUser(rawUser) ? rawUser : undefined;
    const isAuthenticated = 'isAuthenticated' in req && typeof req.isAuthenticated === 'function'
      ? req.isAuthenticated()
      : Boolean(user);
    if (!isAuthenticated || !user) {
      return { success: true, data: null };
    }
    return this.authService.getUserWithoutPassword(user);
  }

  /**
   * Route pour obtenir le mode d'authentification
   * GET /api/auth/mode
   */
  @Get('mode')
  @SkipThrottle()
  @ApiOperation({ summary: 'Obtenir le mode d\'authentification configuré' })
  @ApiResponse({ status: 200, description: 'Mode d\'authentification', schema: { type: 'object', properties: { mode: { type: 'string', enum: ['local', 'oauth'], example: 'oauth' } } } })
  getAuthMode() {
    return { mode: this.authMode };
  }
}
