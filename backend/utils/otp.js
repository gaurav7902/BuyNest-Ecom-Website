import crypto from "crypto";

export const OTP_TTL_MS = 10 * 60 * 1000; // an OTP is valid for 10 minutes
export const OTP_MAX_ATTEMPTS = 5; // wrong guesses allowed per OTP
export const OTP_RESEND_COOLDOWN_MS = 60 * 1000; // minimum gap between emails

// crypto.randomInt is cryptographically secure; Math.random is predictable.
export const generateOtp = () => String(crypto.randomInt(100000, 1000000));

// Only a keyed hash of the OTP is stored. A 6-digit code is trivial to brute
// force from a plain hash, so the hash is keyed with a server secret (HMAC) and
// bound to the email; a leaked database alone is not enough to recover codes.
export const hashOtp = (email, otp) =>
    crypto
        .createHmac("sha256", process.env.JWT_SECRET)
        .update(`otp:${email}:${otp}`)
        .digest("hex");

export const otpMatches = (storedHash, email, otp) => {
    if (typeof storedHash !== "string") return false;
    const candidate = hashOtp(email, otp);
    const a = Buffer.from(candidate);
    const b = Buffer.from(storedHash);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
};
