import { createParamDecorator, ExecutionContext } from '@nestjs/common';

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

/**
 * Décorateur pour récupérer l'utilisateur depuis la requête
 * Usage: @User() user ou @User('email') email
 */
export const User = createParamDecorator(
  (data: string | undefined, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp()?.getRequest<{ user?: unknown } | undefined>();
    const user = request?.user;

    if (!data) {
      return user;
    }

    if (!isPlainRecord(user)) {
      return undefined;
    }

    return user[data];
  },
);
