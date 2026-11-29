import jwt from "jsonwebtoken";
import User from "../models/User.js";
import {AUTH_COOKIE} from "../utils/authCookie.js";

export const protect = async (req, res, next) => {
    const token = req.cookies?.[AUTH_COOKIE];

    if (!token) {
        return res.status(401).json({message: "Not authorized, no token"});
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET, {
            algorithms: ["HS256"],
        });
        const user = await User.findById(decoded.id).select(
            "-password -otpHash -otpExpires -otpAttempts",
        );

        if (!user) {
            return res
                .status(401)
                .json({message: "Not authorized, user no longer exists"});
        }

        req.user = user;
        next();
    } catch (error) {
        return res.status(401).json({message: "Not authorized, token failed"});
    }
};
