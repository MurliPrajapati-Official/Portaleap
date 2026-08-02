export class AppError extends Error {
    statusCode;
    constructor(message, statusCode = 400) {
        super(message);
        this.name = 'AppError';
        this.statusCode = statusCode;
    }
}
export class UnauthorizedError extends AppError {
    constructor(message = 'Unauthorized: Invalid credentials or session token') {
        super(message, 401);
        this.name = 'UnauthorizedError';
    }
}
export class ForbiddenError extends AppError {
    constructor(message = 'Forbidden: Access denied for this resource') {
        super(message, 403);
        this.name = 'ForbiddenError';
    }
}
export class NotFoundError extends AppError {
    constructor(message = 'Resource not found') {
        super(message, 404);
        this.name = 'NotFoundError';
    }
}
