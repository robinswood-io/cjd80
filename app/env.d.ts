declare global {
  namespace NodeJS {
    interface ProcessEnv {
      NEXT_PUBLIC_ENABLE_DEV_LOGIN?: string;
    }
  }
}

export {};
