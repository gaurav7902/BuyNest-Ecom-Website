// Defense in depth for cookie authentication. Browsers will not let another
// site add a custom header to a cross-origin request unless CORS allows it, and
// CORS only allows FRONTEND_URL. Requiring this header on every state-changing
// request therefore blocks CSRF even if the cookie is sent with SameSite=None.
const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

export const csrfGuard = (req, res, next) => {
    if (SAFE_METHODS.has(req.method)) return next();

    if (req.get("X-Requested-With") !== "XMLHttpRequest") {
        return res.status(403).json({message: "Invalid request origin"});
    }
    next();
};
