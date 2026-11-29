import User from "../models/User.js";
import sendEmail from "../utils/sendEmail.js";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import {setAuthCookie, clearAuthCookie} from "../utils/authCookie.js";
import {
    OTP_TTL_MS,
    OTP_MAX_ATTEMPTS,
    OTP_RESEND_COOLDOWN_MS,
    generateOtp,
    hashOtp,
    otpMatches,
} from "../utils/otp.js";

const generateToken = (id) => {
    return jwt.sign({id}, process.env.JWT_SECRET, {
        algorithm: "HS256",
        expiresIn: "7d",
    });
};

const publicUser = (user) => ({
    _id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
});

// Creates a fresh OTP, stores only its hash with an expiry, and emails it.
// Returns false (and sends nothing) if one was sent less than a minute ago, so
// the endpoints that trigger it cannot be used to spam an inbox.
const sendOtp = async (user, subject) => {
    if (user.otpHash && user.otpExpires) {
        const sentAt = user.otpExpires.getTime() - OTP_TTL_MS;
        if (Date.now() - sentAt < OTP_RESEND_COOLDOWN_MS) return false;
    }

    const otp = generateOtp();
    user.otpHash = hashOtp(user.email, otp);
    user.otpExpires = new Date(Date.now() + OTP_TTL_MS);
    user.otpAttempts = 0;
    await user.save();

    const minutes = OTP_TTL_MS / 60000;
    const message = `
        <p>Your BuyNest verification code is:</p>
        <h2 style="letter-spacing:4px">${otp}</h2>
        <p>It expires in ${minutes} minutes. If you did not request it, ignore this email.</p>`;
    try {
        await sendEmail(user.email, subject, message);
    } catch (mailError) {
        console.error("Email sending failed:", mailError);
    }
    return true;
};

const verifyEmail = async (req, res) => {
    const {email, otp} = req.body; // already validated and normalized

    try {
        // Atomically spend one attempt before checking the code, so parallel
        // guesses cannot exceed the limit. This only matches an unverified user
        // with a live, unexpired OTP and attempts remaining.
        const user = await User.findOneAndUpdate(
            {
                email,
                verified: false,
                otpHash: {$exists: true, $ne: null},
                otpExpires: {$gt: new Date()},
                otpAttempts: {$lt: OTP_MAX_ATTEMPTS},
            },
            {$inc: {otpAttempts: 1}},
            {new: true},
        );

        // One generic answer for every failure so the endpoint does not reveal
        // whether an account exists, is verified, or has expired.
        if (!user) {
            return res.status(400).json({
                message:
                    "OTP is invalid or expired. Log in again to get a new code.",
            });
        }

        if (!otpMatches(user.otpHash, user.email, otp)) {
            const attemptsLeft = OTP_MAX_ATTEMPTS - user.otpAttempts;
            if (attemptsLeft <= 0) {
                await User.updateOne(
                    {_id: user._id},
                    {$unset: {otpHash: 1, otpExpires: 1}},
                );
                return res.status(400).json({
                    message:
                        "Too many incorrect attempts. Log in again to get a new code.",
                });
            }
            return res.status(400).json({
                message: `Invalid OTP. ${attemptsLeft} attempt(s) left.`,
            });
        }

        await User.updateOne(
            {_id: user._id},
            {
                $set: {verified: true, otpAttempts: 0},
                $unset: {otpHash: 1, otpExpires: 1},
            },
        );

        res.status(200).json({message: "Email verified successfully"});
    } catch (error) {
        console.error(error);
        res.status(500).json({message: "Server error"});
    }
};

const registerUser = async (req, res) => {
    const {name, email, password} = req.body; // already validated

    try {
        const existingUser = await User.findOne({email});

        if (existingUser) {
            if (existingUser.verified) {
                return res.status(409).json({message: "User already exists"});
            }

            // Registered earlier but never verified: send a fresh OTP.
            await sendOtp(existingUser, "Verify your BuyNest account");
            return res.status(403).json({
                message:
                    "Account already exists but is not verified. Check your email for a new OTP.",
                verified: false,
                email: existingUser.email,
            });
        }

        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        const newUser = new User({name, email, password: hashedPassword});
        await sendOtp(newUser, "Welcome to BuyNest, your OTP for registration");

        // No session is created here: the user must verify their email and
        // then log in.
        res.status(201).json({
            message: "Registered. Check your email for the verification OTP.",
            verified: false,
            email: newUser.email,
        });
    } catch (error) {
        // Two simultaneous registrations for the same email: unique index.
        if (error.code === 11000) {
            return res.status(409).json({message: "User already exists"});
        }
        console.error(error);
        res.status(500).json({message: "Server error"});
    }
};

// login
const loginUser = async (req, res) => {
    const {email, password} = req.body; // already validated

    try {
        const user = await User.findOne({email});

        if (!user) {
            return res.status(401).json({message: "Invalid email or password"});
        }

        const isPasswordValid = await bcrypt.compare(password, user.password);

        if (!isPasswordValid) {
            return res.status(401).json({message: "Invalid email or password"});
        }

        if (!user.verified) {
            await sendOtp(user, "Verify your BuyNest account");

            return res.status(403).json({
                message: "Please verify your email first",
                verified: false,
                email: user.email,
            });
        }

        // The token travels only in an httpOnly cookie, never in the response
        // body, so frontend JavaScript cannot read or leak it.
        setAuthCookie(res, generateToken(user._id));
        res.status(200).json(publicUser(user));
    } catch (error) {
        console.error(error);
        res.status(500).json({message: "Server error"});
    }
};

// current session (lets the frontend confirm the cookie is still valid)
const getMe = (req, res) => {
    res.status(200).json(publicUser(req.user));
};

// logout
const logoutUser = (req, res) => {
    clearAuthCookie(res);
    res.status(200).json({message: "User logged out successfully"});
};

const getUsers = async (req, res) => {
    try {
        const users = await User.find({}).select(
            "-password -otpHash -otpExpires -otpAttempts",
        );
        res.json(users);
    } catch (error) {
        console.error(error);
        res.status(500).json({message: "Server error"});
    }
};

export {registerUser, verifyEmail, loginUser, logoutUser, getMe, getUsers};
