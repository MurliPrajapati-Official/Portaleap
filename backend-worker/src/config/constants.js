export const PLAN_FILE_SIZE_LIMITS = {
    Free: 10 * 1024 * 1024, // 10 MB
    Starter: 50 * 1024 * 1024, // 50 MB
    Agency: 50 * 1024 * 1024, // 50 MB
    Business: 50 * 1024 * 1024 // 50 MB
};
export const PLAN_PAGE_LIMITS = {
    Free: 10,
    Starter: 20,
    Agency: 50,
    Business: 100
};
export const ALLOWED_FILE_EXTENSIONS = ['.pdf', '.png', '.jpg', '.jpeg', '.webp'];
export const PLAN_PRIORITY = {
    Business: 3,
    Agency: 2,
    Starter: 1,
    Free: 0
};
export const PLAN_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes TTL
