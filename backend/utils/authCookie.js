// The JWT lives in an httpOnly cookie, so injected JavaScript (XSS) can never
// read it. These helpers keep the cookie options identical when setting and
// clearing it, which browsers require for the cookie to actually be removed.
export const AUTH_COOKIE = "token";
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

const sameSiteOption = () => {
    const value = (process.env.COOKIE_SAMESITE || "lax").toLowerCase();
    return ["lax", "strict", "none"].includes(value) ? value : "lax";
};

const baseOptions = () => {
    const sameSite = sameSiteOption();
    return {
        httpOnly: true,
        // Browsers reject SameSite=None cookies that are not Secure.
        secure: process.env.NODE_ENV === "production" || sameSite === "none",
        sameSite,
        path: "/",
    };
};

export const setAuthCookie = (res, token) => {
    res.cookie(AUTH_COOKIE, token, {...baseOptions(), maxAge: SEVEN_DAYS_MS});
};

export const clearAuthCookie = (res) => {
    res.clearCookie(AUTH_COOKIE, baseOptions());
};
